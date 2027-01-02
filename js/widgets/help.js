// Copyright (c) 2016-20 Walter Bender
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// This widget displays help about a block or a button.

const HELP_SVG_DATA_PREFIX = "data:image/svg+xml;base64,";

/* global

   _, docById, getMacroExpansion, HELPCONTENT, announceToScreenReader
*/
/*
     Globals locations
     
     - js/utils/utils.js
        _, docById
     
     - js/macros.js
        getMacroExpansion
    
     - js/turtledefs.js
        HELPCONTENT
 */

/*exported HelpWidget*/
class HelpWidget {
    static ICONSIZE = 32;

    /**
     * @param {Activity} activity
     */
    constructor(activity, useActiveBlock, customCard, blockHelpName) {
        this.activity = activity;
        this.beginnerBlocks = [];
        this.advancedBlocks = [];
        this.appendedBlockList = [];
        this.index = 0;
        this.isOpen = true;
        this._keydownHandler = null;
        this._usesCustomCard = !!customCard || !!blockHelpName;
        this._useActiveBlock = !!useActiveBlock;
        this._standaloneBlockHelp = false;
        this._highlightedElement = null;
        this._tourOpenedAux = false;
        this._togglingAuxFromTour = false;
        this._auxToggleBtn = null;
        this._onManualAuxToggle = () => {
            if (!this._togglingAuxFromTour) {
                this._tourOpenedAux = false;
                this._detachAuxListener();
            }
        };
        this._mobileBoundsActive = false;

        const widgetWindow = window.widgetWindows.windowFor(this, "help", "help", false);
        //widgetWindow.getWidgetBody().style.overflowY = "auto";
        // const canvasHeight = docById("myCanvas").getBoundingClientRect().height;
        widgetWindow.getWidgetBody().style.maxHeight = "70vh";
        this._prepareWidgetWindow(widgetWindow);
        widgetWindow.show();
        this._syncMobileFrameBounds();
        announceToScreenReader(_("Help opened"), { source: "help-tour" });
        widgetWindow.onclose = () => {
            this.isOpen = false;
            this._markWelcomeTourSeen();
            this._clearTourHighlight();
            if (widgetWindow._helpOwner === this) {
                widgetWindow._helpOwner = null;
            }
            widgetWindow.onresize = null;
            if (this._keydownHandler) {
                document.removeEventListener("keydown", this._keydownHandler);
                this._keydownHandler = null;
            }
            announceToScreenReader(_("Help closed"), { interrupt: true, source: "help-tour" });
            widgetWindow.destroy();
            // Trigger the hint only if they were on the first page of the tour
            if (
                !this._usesCustomCard &&
                !this._useActiveBlock &&
                this.index === 0 &&
                typeof this.activity.textMsg === "function"
            ) {
                this.activity.textMsg(
                    _(
                        "Start by dragging a block from the left panel and connect it to the Start block."
                    )
                );
            }
        };

        // Position the widget and make it visible.
        this._helpDiv = document.createElement("div");
        this._helpDiv.className = "help-widget-panel";

        // Give the DOM time to create the div.
        window.requestAnimationFrame(() => {
            if (!this.isOpen) {
                return;
            }
            if (blockHelpName) {
                this._showBlockHelp(blockHelpName);
            } else if (customCard) {
                this._setupCustomCard(customCard);
            } else {
                this._setup(useActiveBlock, 0);
            }
        });

        // Position center
        // Read widgetWindow when the timer fires: the block-help path replaces it first.
        setTimeout(() => {
            this.widgetWindow.sendToCenter();
            this._syncMobileFrameBounds();
            if (
                window.innerWidth > 900 &&
                this.widgetWindow &&
                typeof this.widgetWindow.setPosition === "function"
            ) {
                const frame =
                    this.widgetWindow.getWidgetFrame && this.widgetWindow.getWidgetFrame();
                const paletteBody = document.getElementById("PaletteBody");
                const paletteRight = paletteBody ? paletteBody.getBoundingClientRect().right : 0;
                const targetX = Math.max(
                    paletteRight > 0 ? Math.ceil(paletteRight) + 12 : 420,
                    420
                );
                this.widgetWindow.setPosition(targetX, (frame && frame.offsetTop) || 80);
            }
        }, 50);
    }

    /**
     * Remembers that the welcome tour was closed so it does not reopen on
     * every page load. Custom/block help cards are not the tour, so closing
     * one does not set the flag.
     * @private
     * @returns {void}
     */
    _markWelcomeTourSeen() {
        if (this._usesCustomCard || this._useActiveBlock) {
            return;
        }
        try {
            const storage = (this.activity && this.activity.storage) || localStorage;
            if (storage && typeof storage.setItem === "function") {
                storage.setItem("welcomeTourSeen", "true");
            } else if (storage) {
                storage.welcomeTourSeen = "true";
            }
            if (this.activity) {
                this.activity.firstTimeUser = false;
            }
        } catch (e) {
            // Storage may be unavailable (e.g. private browsing); closing
            // the tour must still work, it may just show again next visit.
        }
    }

    /**
     * Applies help widget styling classes and mobile bounds synchronization to a WidgetWindow.
     * @private
     * @param {WidgetWindow} widgetWindow
     * @returns {void}
     */
    _prepareWidgetWindow(widgetWindow) {
        const previousOwner = widgetWindow._helpOwner;
        if (previousOwner && previousOwner !== this) {
            previousOwner.isOpen = false;
            if (typeof previousOwner._clearTourHighlight === "function") {
                previousOwner._clearTourHighlight();
            }
            if (previousOwner._keydownHandler) {
                document.removeEventListener("keydown", previousOwner._keydownHandler);
                previousOwner._keydownHandler = null;
            }
        }
        widgetWindow._helpOwner = this;
        this.widgetWindow = widgetWindow;
        widgetWindow.clear();
        widgetWindow.getWidgetFrame().classList.add("help-widget-frame");
        widgetWindow.getWidgetBody().classList.add("help-widget-body");
        widgetWindow.onresize = () => this._syncMobileFrameBounds();
    }

    /**
     * Keeps the mobile help frame positioned below the toolbar and bounded to the remaining viewport height.
     * @private
     * @returns {void}
     */
    _syncMobileFrameBounds() {
        if (this.isOpen === false) {
            return;
        }
        const frame = this.widgetWindow?.getWidgetFrame?.();
        if (!frame || !frame.style) {
            return;
        }
        const isMobile =
            typeof window !== "undefined" &&
            typeof window.innerWidth === "number" &&
            window.innerWidth > 0 &&
            window.innerWidth <= 600;
        if (!isMobile) {
            frame.style.removeProperty("--help-toolbar-bottom");
            if (this._mobileBoundsActive) {
                this._mobileBoundsActive = false;
                if (!this.widgetWindow?._maximized) {
                    if (!frame.style.minWidth || frame.style.minWidth === "0px") {
                        frame.style.minWidth = "470px";
                    }
                    const fRect = frame.getBoundingClientRect?.();
                    if (
                        typeof this.widgetWindow?.setPosition === "function" &&
                        typeof window.innerHeight === "number" &&
                        window.innerHeight > 0 &&
                        fRect &&
                        fRect.width > 0 &&
                        fRect.height > 0
                    ) {
                        const navHeight = document.querySelector("nav")?.offsetHeight ?? 64;
                        this.widgetWindow.setPosition(
                            Math.max(0, (window.innerWidth - fRect.width) / 2),
                            (window.innerHeight - fRect.height + navHeight) / 2
                        );
                    } else {
                        this.widgetWindow?.sendToCenter?.();
                    }
                }
            }
            return;
        }
        const rawBottom =
            typeof window.widgetWindows?._getToolbarBottom === "function"
                ? window.widgetWindows._getToolbarBottom()
                : 64;
        const toolbarBottom = Number.isFinite(rawBottom) && rawBottom >= 0 ? rawBottom : 64;
        frame.style.setProperty("--help-toolbar-bottom", `${toolbarBottom}px`);
        frame.style.top = `${toolbarBottom}px`;
        this._mobileBoundsActive = true;
    }

    /**
     * Open a standalone help card without adding a page to the main help tour.
     *
     * @param {Activity} activity
     * @param {Object} card
     * @returns {HelpWidget}
     */
    static showCard(activity, card) {
        return new HelpWidget(activity, false, card);
    }

    /**
     * Open the existing block help for a specific block without changing the main tour.
     *
     * @param {Activity} activity
     * @param {string} blockName
     * @returns {HelpWidget}
     */
    static showBlockHelp(activity, blockName) {
        return new HelpWidget(activity, false, null, blockName);
    }

    /**
     * @private
     * @param {useActiveBlock} Show help for the active block.
     * @returns {void}
     */
    _setup(useActiveBlock, page) {
        if (!this.isOpen || !this.widgetWindow || !this.widgetWindow.getWidgetBody()) {
            return;
        }
        // Which help page are we on?

        this._helpDiv.style.width = 100 + "%";
        // this._helpDiv.style.backgroundColor = "#e8e8e8";

        // this._helpDiv.style.maxHeight = "100%";
        // this._helpDiv.style.overflowY = "auto";

        this._helpDiv.replaceChildren(
            (() => {
                const fragment = document.createDocumentFragment();
                const rightArrow = document.createElement("div");
                rightArrow.id = "right-arrow";
                rightArrow.className = "hover";
                rightArrow.tabIndex = 0;
                rightArrow.setAttribute("role", "button");
                rightArrow.setAttribute("aria-label", _("Next"));

                const leftArrow = document.createElement("div");
                leftArrow.id = "left-arrow";
                leftArrow.className = "hover";
                leftArrow.tabIndex = 0;
                leftArrow.setAttribute("role", "button");
                leftArrow.setAttribute("aria-label", _("Previous"));

                const helpButtonsDiv = document.createElement("div");
                helpButtonsDiv.id = "helpButtonsDiv";
                helpButtonsDiv.tabIndex = -1;

                const helpScrollWrapper = document.createElement("div");
                helpScrollWrapper.id = "helpScrollWrapper";
                helpScrollWrapper.tabIndex = 0;

                const helpBodyDiv = document.createElement("div");
                helpBodyDiv.id = "helpBodyDiv";
                helpBodyDiv.tabIndex = -1;

                helpScrollWrapper.append(helpBodyDiv);
                fragment.append(rightArrow, leftArrow, helpButtonsDiv, helpScrollWrapper);
                return fragment;
            })()
        );
        this.widgetWindow.getWidgetBody().append(this._helpDiv);

        let leftArrow, rightArrow;
        if (!useActiveBlock) {
            if (page === 0) {
                this.widgetWindow.updateTitle(_("Take a tour"));
            } else {
                this.widgetWindow.updateTitle(HELPCONTENT[page][0]);
            }
            rightArrow = document.getElementById("right-arrow");
            rightArrow.style.display = "block";
            rightArrow.classList.add("hover");
            rightArrow.setAttribute("title", _("Next"));
            rightArrow.setAttribute("aria-label", _("Next"));

            leftArrow = document.getElementById("left-arrow");
            leftArrow.style.display = "block";
            leftArrow.classList.add("hover");
            leftArrow.setAttribute("title", _("Previous"));
            leftArrow.setAttribute("aria-label", _("Previous"));

            this._setupKeyHandler(leftArrow, rightArrow);

            let cell = docById("left-arrow");
            if (page === 0) {
                leftArrow.classList.add("disabled");
            }
            cell.onclick = () => {
                if (page > 0) {
                    page = page - 1;
                    leftArrow.classList.remove("disabled");
                    if (page === 0) {
                        this.widgetWindow.updateTitle(_("Take a tour"));
                    } else {
                        this.widgetWindow.updateTitle(HELPCONTENT[page][0]);
                    }
                    this._showPage(page);
                }
                if (page === 0) {
                    leftArrow.classList.add("disabled");
                }
            };

            cell = docById("right-arrow");

            cell.onclick = () => {
                if (page >= HELPCONTENT.length - 1) {
                    return;
                }

                page = page + 1;
                leftArrow.classList.remove("disabled");

                this.widgetWindow.updateTitle(HELPCONTENT[page][0]);
                this._showPage(page);
            };
        } else {
            if (this.activity.blocks.activeBlock.name !== null) {
                const label =
                    this.activity.blocks.blockList[this.activity.blocks.activeBlock].protoblock
                        .staticLabels[0];
                this.widgetWindow.updateTitle(_(label));
            }

            rightArrow = document.getElementById("right-arrow");
            rightArrow.style.display = "none";
            rightArrow.classList.remove("hover");
            rightArrow.setAttribute("title", _("Next"));
            rightArrow.setAttribute("aria-label", _("Next"));

            leftArrow = document.getElementById("left-arrow");
            leftArrow.style.display = "none";
            leftArrow.classList.remove("hover");
            leftArrow.setAttribute("title", _("Previous"));
            leftArrow.setAttribute("aria-label", _("Previous"));
        }

        if (!useActiveBlock) {
            // display help menu
            docById("helpBodyDiv").style.minHeight = "325px";
            docById("helpBodyDiv").style.maxWidth = "345px";
            this._showPage(page);
        } else {
            // display help for this block
            if (this.activity.blocks.activeBlock.name !== null) {
                const name = this.activity.blocks.blockList[this.activity.blocks.activeBlock].name;

                // Create a new container which conatains all the icons. IT will be appnded to the helpBodyDiv
                const iconsContainer = document.createElement("div");
                iconsContainer.classList.add("icon-container");
                iconsContainer.replaceChildren(
                    (() => {
                        const findLink = document.createElement("a");
                        findLink.className = "tooltipped";
                        findLink.dataset.toggle = "tooltip";
                        findLink.title = _("Show Palette containing the block");
                        findLink.dataset.position = "bottom";
                        const findIconEl = document.createElement("i");
                        findIconEl.id = "findIcon";
                        findIconEl.className = "material-icons md-48";
                        findIconEl.style.marginRight = "10px";
                        findIconEl.textContent = "search";
                        findLink.append(findIconEl);
                        return findLink;
                    })()
                );

                // Each block's help entry contains a help string, the
                // path of the help svg, an override name for the help
                // svg file, and an optional macro name for generating
                // the help output.

                const message =
                    this.activity.blocks.blockList[this.activity.blocks.activeBlock].protoblock
                        .helpString;

                if (message) {
                    const helpBody = docById("helpBodyDiv");
                    helpBody.classList.add("help-block-card");
                    helpBody.style.removeProperty("height");

                    const bodyFragment = document.createDocumentFragment();
                    if (message.length > 1) {
                        bodyFragment.append(
                            this._makeBlockImageFigure(
                                message[1],
                                name,
                                this._blockImageAlt(
                                    this.activity.blocks.blockList[this.activity.blocks.activeBlock]
                                        .protoblock,
                                    name
                                )
                            )
                        );
                    }

                    const messageParagraph = document.createElement("p");
                    messageParagraph.classList.add("message");
                    const messageParts = message[0].split(/<br\s*\/?>/i);
                    messageParts.forEach((part, index) => {
                        messageParagraph.append(document.createTextNode(part));
                        if (index < messageParts.length - 1) {
                            messageParagraph.append(document.createElement("br"));
                        }
                    });
                    bodyFragment.append(messageParagraph);

                    const loadButton = document.createElement("i");
                    loadButton.id = "loadButton";
                    loadButton.className = "material-icons md-48";
                    loadButton.style.marginRight = "10px";
                    loadButton.dataset.toggle = "tooltip";
                    loadButton.title = _("Load this block");
                    loadButton.textContent = "get_app";
                    iconsContainer.prepend(loadButton);

                    helpBody.append(bodyFragment);

                    if (
                        !this.activity.blocks.blockList[this.activity.blocks.activeBlock].protoblock
                            .beginnerModeBlock
                    ) {
                        iconsContainer.append(
                            (() => {
                                const advLink = document.createElement("a");
                                advLink.className = "tooltipped";
                                advLink.dataset.toggle = "tooltip";
                                advLink.title = _("This block is only available in advance mode");
                                advLink.dataset.position = "bottom";
                                const advIconEl = document.createElement("i");
                                advIconEl.id = "advIconText";
                                advIconEl.className = "material-icons md-48";
                                advIconEl.textContent = "star";
                                advLink.append(advIconEl);
                                return advLink;
                            })()
                        );
                    }

                    // append the icons container to the helpBodyDiv. It contains load, find and adv icons.
                    helpBody.append(iconsContainer);

                    const object = this.activity.blocks.palettes.getProtoNameAndPalette(name);

                    if (loadButton) {
                        loadButton.onclick = () => {
                            if (message.length < 4) {
                                // If there is nothing specified, just load the block.
                                // console.debug("CLICK: " + name);

                                const protoblk = object[0];
                                const paletteName = object[1];
                                const protoName = object[2];

                                const protoResult = Object.prototype.hasOwnProperty.call(
                                    this.activity.blocks.protoBlockDict,
                                    protoName
                                );
                                if (protoResult) {
                                    this.activity.blocks.palettes.dict[
                                        paletteName
                                    ].makeBlockFromSearch(protoblk, protoName, newBlock => {
                                        this.activity.blocks.moveBlock(newBlock, 100, 100);
                                    });
                                }
                            } else if (typeof message[3] === "string") {
                                // If it is a string, load the macro
                                // assocuated with this block
                                const blocksToLoad = getMacroExpansion(
                                    this.activity,
                                    message[3],
                                    100,
                                    100
                                );
                                // console.debug("CLICK: " + blocksToLoad);
                                this.activity.blocks.loadNewBlocks(blocksToLoad);
                            } else {
                                // Load the blocks.
                                const blocksToLoad = message[3];
                                // console.debug("CLICK: " + blocksToLoad);
                                this.activity.blocks.loadNewBlocks(blocksToLoad);
                            }
                        };
                    }
                    const findIconMethod = docById("findIcon");

                    findIconMethod.onclick = () => {
                        this.activity.blocks.palettes.showPalette(object[1]);
                    };
                }
            }
        }

        this.widgetWindow.takeFocus();
    }

    /**
     * Set up keyboard event handling for tour page navigation
     * @private
     * @param {HTMLElement} leftArrow
     * @param {HTMLElement} rightArrow
     * @returns {void}
     */
    _setupKeyHandler(leftArrow, rightArrow) {
        if (this._keydownHandler) {
            document.removeEventListener("keydown", this._keydownHandler);
            this._keydownHandler = null;
        }

        if (this._standaloneBlockHelp) {
            return;
        }

        const handleButtonKey = event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.currentTarget.click();
            }
        };

        if (leftArrow) {
            leftArrow.onkeydown = handleButtonKey;
        }
        if (rightArrow) {
            rightArrow.onkeydown = handleButtonKey;
        }

        this._keydownHandler = event => {
            if (
                typeof window === "undefined" ||
                !window.widgetWindows ||
                window.widgetWindows.focused !== this.widgetWindow
            ) {
                return;
            }

            const activeElement = document.activeElement;
            if (
                activeElement &&
                (activeElement.tagName === "INPUT" ||
                    activeElement.tagName === "TEXTAREA" ||
                    activeElement.tagName === "SELECT" ||
                    activeElement.isContentEditable ||
                    activeElement.getAttribute("contenteditable") === "true")
            ) {
                return;
            }

            if (
                this.activity &&
                this.activity.blocks &&
                this.activity.blocks.activeBlock !== null &&
                this.activity.blocks.activeBlock !== undefined
            ) {
                return;
            }

            if (event.key === "ArrowLeft" && leftArrow) {
                event.preventDefault();
                leftArrow.click();
            } else if (event.key === "ArrowRight" && rightArrow) {
                event.preventDefault();
                rightArrow.click();
            }
        };

        document.addEventListener("keydown", this._keydownHandler);
    }

    /**
     * @private
     * @param {number} page
     * @returns {void}
     */
    _showPage(page) {
        const helpBody = docById("helpBodyDiv");
        helpBody.replaceChildren();
        const totalPages = HELPCONTENT.length;
        const pageCount = `${page + 1}/${totalPages}`;
        const rightArrow = docById("right-arrow");
        const leftArrow = docById("left-arrow");
        const title = HELPCONTENT[page][0];
        // An entry may give a function when its icon depends on state that is
        // not known while the help content is built, such as the current theme.
        const image = HELPCONTENT[page][2];
        const imageSrc = typeof image === "function" ? image() : image;

        rightArrow.classList.toggle("disabled", page === HELPCONTENT.length - 1);
        rightArrow.setAttribute(
            "aria-disabled",
            page === HELPCONTENT.length - 1 ? "true" : "false"
        );
        leftArrow.classList.toggle("disabled", page === 0);
        leftArrow.setAttribute("aria-disabled", page === 0 ? "true" : "false");

        // Previous HTML content is removed, and new one is generated.
        const bodyFragment = document.createDocumentFragment();
        const imageP = document.createElement("p");
        imageP.append(document.createTextNode("\u00a0"));
        const img = document.createElement("img");
        img.src = imageSrc;
        img.alt = `${title} icon`;

        if (this._isLargeTourImage(title)) {
            img.classList.add("help-tour-image", "help-tour-large-image");
        } else if (this._isDetailedTourIcon(title)) {
            img.classList.add("help-tour-detailed-icon");
        } else {
            img.src = this._getHighContrastHelpIconSrc(imageSrc);
            img.classList.add("help-tour-icon");
            if (this._usesHighContrastWhiteFilter(imageSrc)) {
                img.classList.add("help-tour-white-icon");
            }
            img.setAttribute("width", "64px");
            img.setAttribute("height", "64px");
        }
        imageP.append(img);
        bodyFragment.append(imageP);

        const heading = document.createElement("h1");
        heading.classList.add("heading");
        heading.textContent = title;
        bodyFragment.append(heading);

        const description = document.createElement("p");
        description.classList.add("description");
        const descParts = HELPCONTENT[page][1].split(/<br\s*\/?>/i);
        descParts.forEach((part, index) => {
            description.append(document.createTextNode(part));
            if (index < descParts.length - 1) {
                description.append(document.createElement("br"));
            }
        });
        bodyFragment.append(description);

        const count = document.createElement("p");
        count.textContent = pageCount;
        bodyFragment.append(count);

        const helpButtons = docById("helpButtonsDiv");
        if (helpButtons) {
            const hadJumpFocus =
                document.activeElement && document.activeElement.id === "helpTourJump";
            helpButtons.replaceChildren();
            if (totalPages > 1) {
                const jumpSelect = document.createElement("select");
                jumpSelect.id = "helpTourJump";
                jumpSelect.className = "help-tour-jump";
                jumpSelect.setAttribute("aria-label", _("Jump to tour slide"));
                HELPCONTENT.forEach((entry, idx) => {
                    const option = document.createElement("option");
                    option.value = String(idx);
                    option.textContent = `${idx + 1}/${totalPages}: ${entry[0]}`;
                    jumpSelect.append(option);
                });
                jumpSelect.value = String(page);
                jumpSelect.onchange = () => {
                    const nextPage = Number(jumpSelect.value);
                    if (
                        !Number.isInteger(nextPage) ||
                        nextPage < 0 ||
                        nextPage >= HELPCONTENT.length
                    ) {
                        return;
                    }
                    const prevArrow = docById("left-arrow");
                    if (prevArrow) {
                        prevArrow.classList.toggle("disabled", nextPage === 0);
                    }
                    this.widgetWindow.updateTitle(
                        nextPage === 0 ? _("Take a tour") : HELPCONTENT[nextPage][0]
                    );
                    this._showPage(nextPage);
                };
                helpButtons.append(jumpSelect);
                if (hadJumpFocus && typeof jumpSelect.focus === "function") {
                    jumpSelect.focus();
                }
            }
        }

        if (HELPCONTENT[page].length > 3) {
            const link = HELPCONTENT[page][3];
            const linkParagraph = document.createElement("p");
            const anchor = document.createElement("a");
            anchor.href = link;
            anchor.target = "_blank";
            anchor.rel = "noopener noreferrer";
            anchor.textContent = HELPCONTENT[page][4];
            linkParagraph.append(anchor);
            bodyFragment.append(linkParagraph);
        }

        const rightArrowCell = docById("right-arrow");
        if ([_("Congratulations.")].includes(HELPCONTENT[page][0])) {
            rightArrowCell.onclick = () => {
                this._prepareBlockList();
            };
        } else {
            rightArrowCell.onclick = () => {
                if (page >= HELPCONTENT.length - 1) {
                    return;
                }

                page = page + 1;
                leftArrow.classList.remove("disabled");

                this.widgetWindow.updateTitle(HELPCONTENT[page][0]);
                this._showPage(page);
            };
        }
        if (page === 0) {
            leftArrow.classList.add("disabled");
        }
        leftArrow.onclick = () => {
            if (page > 0) {
                page = page - 1;
                leftArrow.classList.remove("disabled");
                if (page === 0) {
                    this.widgetWindow.updateTitle(_("Take a tour"));
                } else {
                    this.widgetWindow.updateTitle(HELPCONTENT[page][0]);
                }
                this._showPage(page);
            }
            if (page === 0) {
                leftArrow.classList.add("disabled");
            }
        };

        helpBody.append(bodyFragment);
        const highlightedTarget = this._highlightTourTarget(title, HELPCONTENT[page][1]);
        if (typeof announceToScreenReader === "function") {
            const label = highlightedTarget
                ? // TRANS: Announced by screen readers on a Take a Tour slide when a UI control is highlighted. Example: "4/37: Play, highlighted"
                  _("%1: %2, highlighted").replace("%1", pageCount).replace("%2", title)
                : // TRANS: Announced by screen readers on a Take a Tour slide without a highlighted control. Example: "1/37: Welcome to Music Blocks"
                  _("%1: %2").replace("%1", pageCount).replace("%2", title);
            announceToScreenReader(label, { interrupt: true, source: "help-tour" });
        }

        this.widgetWindow.takeFocus();
    }

    /**
     * @private
     * @param {Object} card
     * @returns {void}
     */
    _setupCustomCard(card) {
        this._clearTourHighlight();
        this._helpDiv.style.width = 100 + "%";
        this._helpDiv.replaceChildren(
            (() => {
                const fragment = document.createDocumentFragment();
                const rightArrow = document.createElement("div");
                rightArrow.id = "right-arrow";
                rightArrow.style.display = "none";

                const leftArrow = document.createElement("div");
                leftArrow.id = "left-arrow";
                leftArrow.style.display = "none";

                const helpButtonsDiv = document.createElement("div");
                helpButtonsDiv.id = "helpButtonsDiv";
                helpButtonsDiv.tabIndex = -1;

                const helpScrollWrapper = document.createElement("div");
                helpScrollWrapper.id = "helpScrollWrapper";

                const helpBodyDiv = document.createElement("div");
                helpBodyDiv.id = "helpBodyDiv";
                helpBodyDiv.tabIndex = -1;

                helpScrollWrapper.append(helpBodyDiv);
                fragment.append(rightArrow, leftArrow, helpButtonsDiv, helpScrollWrapper);
                return fragment;
            })()
        );
        this.widgetWindow.getWidgetBody().append(this._helpDiv);
        this.widgetWindow.updateTitle(card.title || _("Help"));

        const front = {
            heading: card.heading || card.title || _("Try this"),
            description: card.description || "",
            label: card.backLabel || _("What does this mean in music?")
        };
        const back = {
            heading: card.musicHeading || _("What it means in music"),
            description: card.musicDescription || "",
            label: card.frontLabel || _("How do I do it?")
        };
        const canFlip = !card.singlePage && !!card.musicDescription;
        let showingBack = false;

        const renderSide = side => {
            const helpBody = docById("helpBodyDiv");
            helpBody.replaceChildren();
            const heading =
                side.heading && side.heading !== card.title ? document.createElement("h1") : null;
            if (heading) {
                heading.classList.add("heading");
                heading.textContent = side.heading;
            }

            const description = document.createElement("p");
            description.classList.add("description");
            String(side.description)
                .split(/<br\s*\/?>/i)
                .forEach((part, index, parts) => {
                    description.append(document.createTextNode(part));
                    if (index < parts.length - 1) {
                        description.append(document.createElement("br"));
                    }
                });

            if (heading) {
                helpBody.append(heading);
            }
            helpBody.append(description);
            if (canFlip) {
                const flipButton = document.createElement("button");
                flipButton.type = "button";
                flipButton.className = "help-card-action";
                flipButton.textContent = side.label;
                flipButton.onclick = () => {
                    showingBack = !showingBack;
                    renderSide(showingBack ? back : front);
                };
                helpBody.append(flipButton);
            }
            this.widgetWindow.takeFocus();
        };

        renderSide(front);
    }

    /**
     * @private
     * @param {string} blockName
     * @returns {void}
     */
    _showBlockHelp(blockName) {
        this._clearTourHighlight();
        const block = this.activity.blocks.protoBlockDict[blockName];
        if (!block) return;
        this._standaloneBlockHelp = true;
        this.appendedBlockList = [blockName];
        this.index = 0;
        this._blockHelp(block);
    }

    /**
     * Folder of block help artwork for the current language, e.g.
     * "documentation-es". Languages without their own artwork use the
     * folder from the help string.
     * @private
     * @param {string} path - folder from the help string, e.g. "documentation"
     * @returns {string}
     */
    _localizedHelpPath(path) {
        // We need to add a case here whenever we add help artwork
        // support for a new language.
        let language = localStorage.languagePreference;
        if (language === undefined) {
            // The browser gives a regional locale such as "pt-BR" or "ja-JP".
            language = (navigator.language || "").split("-")[0];
        }

        switch (language) {
            case "ja":
                return localStorage.kanaPreference === "kana" ? path + "-kana" : path + "-ja";
            case "es":
                return path + "-es";
            case "pt":
                return path + "-pt";
            case "he":
                return path + "-he";
            default:
                return path;
        }
    }

    /**
     * Figure with the help artwork of a block. Not every language has
     * artwork for every block, so a missing localized image falls back to
     * the one in the help string's folder, and the figure is removed if
     * that is missing too, instead of showing a broken image.
     * @private
     * @param {string} path - folder from the help string, e.g. "documentation"
     * @param {string} name - block name
     * @param {string} [alt] - alt text for the image
     * @returns {HTMLElement}
     */
    _makeBlockImageFigure(path, name, alt) {
        const figure = document.createElement("figure");
        figure.classList.add("blockImage-wrapper");
        const img = document.createElement("img");
        img.classList.add("blockImage");
        if (alt) img.alt = alt;

        const defaultSrc = `Docs/${path}/${name}_block.svg`;
        const localizedSrc = `Docs/${this._localizedHelpPath(path)}/${name}_block.svg`;
        img.onerror = () => {
            if (img.getAttribute("src") !== defaultSrc) {
                img.src = defaultSrc;
            } else {
                img.onerror = null;
                figure.remove();
            }
        };
        img.src = localizedSrc;

        figure.append(img);
        return figure;
    }

    /**
     * Alt text for a block's help image: the block label, as shown in the
     * help window title, or the block name for blocks without a label.
     * @private
     * @param {Object} protoblock
     * @param {string} name - block name
     * @returns {string}
     */
    _blockImageAlt(protoblock, name) {
        const label = protoblock && protoblock.staticLabels && protoblock.staticLabels[0];
        return label ? _(label) : name;
    }

    /**
     * @private
     * @param {string} title
     * @returns {boolean}
     */
    _isLargeTourImage(title) {
        return [
            _("Welcome to Music Blocks"),
            _("Meet Mr. Mouse!"),
            _("Guide"),
            _("About"),
            _("Congratulations."),
            _("Congratulations!")
        ].includes(title);
    }

    /**
     * Checks whether a candidate element is currently rendered in the layout.
     * @private
     * @param {HTMLElement|null} el
     * @returns {boolean}
     */
    _isElementVisible(el) {
        if (!el) return false;
        let current = el;
        while (current) {
            if (current.id === "aux-toolbar") {
                // Controls inside #aux-toolbar are revealed automatically by _highlightTourTarget.
                break;
            }
            if (
                current.style &&
                (current.style.display === "none" || current.style.visibility === "hidden")
            ) {
                return false;
            }
            if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
                const computed = window.getComputedStyle(current);
                if (
                    computed &&
                    (computed.display === "none" ||
                        computed.visibility === "hidden" ||
                        computed.visibility === "collapse")
                ) {
                    return false;
                }
            }
            if (current === document.body) break;
            current = current.parentElement;
        }
        return true;
    }

    /**
     * Returns the first visible element from candidates, or null when all
     * candidates are missing or hidden.
     * @private
     * @param {...(HTMLElement|null|undefined)} candidates
     * @returns {HTMLElement|null}
     */
    _pickVisibleElement(...candidates) {
        const existing = candidates.filter(Boolean);
        if (existing.length === 0) return null;
        return existing.find(el => this._isElementVisible(el)) || null;
    }

    /**
     * Looks up a DOM element by id via docById when available.
     * @private
     * @param {string} id
     * @returns {HTMLElement|null}
     */
    _byId(id) {
        return typeof docById === "function" ? docById(id) : document.getElementById(id);
    }

    /**
     * Resolves the UI control corresponding to a Take a Tour slide title.
     * @private
     * @param {string} title
     * @param {string} [description]
     * @returns {HTMLElement|null}
     */
    _resolveTourTarget(title, description) {
        const byId = id => this._byId(id);
        const activity = this.activity;
        const turtles = activity && activity.turtles;
        const saveSelector = () =>
            this._pickVisibleElement(byId("saveButton"), byId("saveButtonAdvanced"));

        // Some locales (e.g. French "Enregistrer", Thai) translate Record and Save identically.
        if (
            title === _("Record") &&
            title === _("Save") &&
            description &&
            description !== _("Record your project as video.")
        ) {
            return saveSelector();
        }

        switch (title) {
            case _("Play"):
                return byId("play");
            case _("Stop"):
                return byId("stop");
            case _("Record"):
                return byId("record");
            case _("Toggle Fullscreen"):
                return byId("FullScreen");
            case _("New project"):
                return byId("newFile");
            case _("Load project from file"):
                return byId("load");
            case _("Save"):
            case _("Save project"):
                return saveSelector();
            case _("Load samples from server"):
                return this._pickVisibleElement(byId("planetIcon"), byId("planetIconDisabled"));
            case _("Expand/collapse option toolbar"):
                return byId("toggleAuxBtn");
            case _("Help"):
                return byId("helpIcon");
            case _("Run slowly"):
                return byId("runSlowlyIcon");
            case _("Run step by step"):
                return byId("runStepByStepIcon");
            case _("Display statistics"):
                return byId("displayStatsIcon");
            case _("Load plugin"):
                return byId("loadPluginIcon");
            case _("Delete plugin"):
                return byId("delPluginIcon");
            case _("Enable scrolling"):
                return this._pickVisibleElement(
                    byId("enableHorizScrollIcon"),
                    byId("disableHorizScrollIcon")
                );
            case _("Change theme"):
                return byId("themeSelectIcon");
            case _("Merge with current project"):
                return byId("mergeWithCurrentIcon");
            case _("Wrap Turtle"):
                return byId("wrapTurtle");
            case _("Set Pitch Preview"):
                return byId("chooseKeyIcon");
            case _("JavaScript Editor"):
                return byId("toggleJavaScriptIcon");
            case _("Restore"):
                return byId("restoreIcon");
            case _("Switch mode"):
                return this._pickVisibleElement(byId("advancedMode"), byId("beginnerMode"));
            case _("Select language"):
                return byId("languageSelectIcon");
            case _("Palette buttons"):
                return byId("palette");
            case _("Grid"):
                return (turtles && turtles.gridButton) || null;
            case _("Clear"):
                return (turtles && turtles._clearButton) || null;
            case _("Collapse"):
                return (turtles && turtles._collapseButton) || null;
            case _("Home"):
                return (activity && activity.homeButtonContainer) || null;
            case _("Show/hide blocks"):
                return (activity && activity.hideBlocksContainer) || null;
            case _("Expand/collapse blocks"):
                return (activity && activity.collapseBlocksContainer) || null;
            case _("Decrease block size"):
                return (activity && activity.smallerContainer) || null;
            case _("Increase block size"):
                return (activity && activity.largerContainer) || null;
            default:
                return null;
        }
    }

    /**
     * Detaches the manual-click listener from #toggleAuxBtn if attached.
     * @private
     * @returns {void}
     */
    _detachAuxListener() {
        if (this._auxToggleBtn) {
            this._auxToggleBtn.removeEventListener("click", this._onManualAuxToggle);
            this._auxToggleBtn = null;
        }
    }

    /**
     * Returns true if the Set Pitch Preview panel or its wheel is currently open,
     * so closing the tour does not abort an in-progress pitch-preview selection.
     * @private
     * @returns {boolean}
     */
    _isPitchPreviewOpen() {
        const chooseKeyDiv = this._byId("chooseKeyDiv");
        const movable = this._byId("movable");
        return (
            (chooseKeyDiv && chooseKeyDiv.style.display === "block") ||
            (movable && movable.style.display === "block")
        );
    }

    /**
     * Toggles the auxiliary toolbar without stealing keyboard focus or leaving
     * a focus ring on #toggleAuxBtn.
     * @private
     * @param {HTMLElement} toggleAuxBtn
     * @returns {void}
     */
    _toggleAuxToolbarSilently(toggleAuxBtn) {
        const previousActive = document.activeElement;
        this._togglingAuxFromTour = true;
        try {
            toggleAuxBtn.click();
        } finally {
            this._togglingAuxFromTour = false;
        }
        toggleAuxBtn.classList.remove("toolbar-btn-focused");
        if (
            previousActive &&
            previousActive !== toggleAuxBtn &&
            typeof previousActive.focus === "function" &&
            document.contains(previousActive)
        ) {
            previousActive.focus({ preventScroll: true });
        }
    }

    /**
     * Clears any active tour element highlight and optionally collapses the
     * auxiliary toolbar if the tour temporarily opened it.
     * @private
     * @param {boolean} [restoreAux=true]
     * @returns {void}
     */
    _clearTourHighlight(restoreAux = true) {
        if (this._highlightedElement) {
            this._highlightedElement.classList.remove("help-tour-highlighted");
            this._highlightedElement = null;
        }
        if (restoreAux && this._tourOpenedAux) {
            const auxToolbar = this._byId("aux-toolbar");
            const toggleAuxBtn = this._byId("toggleAuxBtn");
            if (
                !this._isPitchPreviewOpen() &&
                auxToolbar &&
                auxToolbar.style.display === "block" &&
                toggleAuxBtn &&
                typeof toggleAuxBtn.click === "function"
            ) {
                this._toggleAuxToolbarSilently(toggleAuxBtn);
            }
            this._tourOpenedAux = false;
            this._detachAuxListener();
        }
    }

    /**
     * Highlights the UI element associated with the active Take a Tour slide.
     * Automatically expands the auxiliary toolbar while viewing controls inside it.
     * @private
     * @param {string} title
     * @param {string} [description]
     * @returns {void}
     */
    _highlightTourTarget(title, description) {
        const resolved = this._resolveTourTarget(title, description);
        const target = resolved && this._isElementVisible(resolved) ? resolved : null;
        const auxToolbar = this._byId("aux-toolbar");
        const needsAuxToolbar = !!(target && auxToolbar && auxToolbar.contains(target));

        this._clearTourHighlight(!needsAuxToolbar);
        if (!target) return null;

        if (needsAuxToolbar && auxToolbar.style.display !== "block") {
            const toggleAuxBtn = this._byId("toggleAuxBtn");
            if (toggleAuxBtn && typeof toggleAuxBtn.click === "function") {
                this._toggleAuxToolbarSilently(toggleAuxBtn);
                this._tourOpenedAux = true;
                this._detachAuxListener();
                toggleAuxBtn.addEventListener("click", this._onManualAuxToggle);
                this._auxToggleBtn = toggleAuxBtn;
            }
        }

        target.classList.add("help-tour-highlighted");
        this._highlightedElement = target;
        return target;
    }

    /**
     * @private
     * @param {string} title
     * @returns {boolean}
     */
    _isDetailedTourIcon(title) {
        return [
            _("Tab Navigation"),
            _("Contextual Menu for Blocks"),
            _("Contextual Menu for Canvas")
        ].includes(title);
    }

    /**
     * Normalizes semi-transparent SVG icons (originally designed at 0.4 opacity
     * for toolbar button templates) to full strength (opacity 1.0) for tour display.
     *
     * @private
     * @param {string} src
     * @returns {string}
     */
    _getHighContrastHelpIconSrc(src) {
        if (!src || !src.startsWith(HELP_SVG_DATA_PREFIX)) {
            return src;
        }

        try {
            const svg = this._decodeSvgData(src.slice(HELP_SVG_DATA_PREFIX.length));
            const normalizedSvg = svg
                .replace(/fill-opacity\s*:\s*0\.[0-9]+/g, "fill-opacity:1")
                .replace(/stroke-opacity\s*:\s*0\.[0-9]+/g, "stroke-opacity:1")
                .replace(/opacity\s*:\s*0\.[0-9]+/g, "opacity:1")
                .replace(/fill-opacity="0\.[0-9]+"/g, 'fill-opacity="1"')
                .replace(/stroke-opacity="0\.[0-9]+"/g, 'stroke-opacity="1"')
                .replace(/opacity="0\.[0-9]+"/g, 'opacity="1"');
            return HELP_SVG_DATA_PREFIX + this._encodeSvgData(normalizedSvg);
        } catch (e) {
            return src;
        }
    }

    /**
     * Determines whether an SVG icon should receive the white filter for dark or
     * high contrast backgrounds, preserving icons that already have visible white details.
     *
     * @private
     * @param {string} src
     * @returns {boolean}
     */
    _usesHighContrastWhiteFilter(src) {
        const isDarkOrHighContrast =
            document.body.classList.contains("highcontrast") ||
            document.body.classList.contains("dark");
        if (!isDarkOrHighContrast || !src || !src.startsWith(HELP_SVG_DATA_PREFIX)) {
            return false;
        }

        try {
            return !this._hasVisibleWhiteSvgDetail(
                this._decodeSvgData(src.slice(HELP_SVG_DATA_PREFIX.length))
            );
        } catch (e) {
            return true;
        }
    }

    /**
     * @private
     * @param {string} svg
     * @returns {boolean}
     */
    _hasVisibleWhiteSvgDetail(svg) {
        const whiteElements =
            svg.match(/<[^>]*(?:fill|stroke)\s*[:=]\s*["']?#(?:fff|ffffff)\b[^>]*>/gi) || [];

        return whiteElements.some(
            element =>
                !/(?:opacity|fill-opacity|stroke-opacity)\s*[:=]\s*["']?0(?:[;"'\s>]|$)/i.test(
                    element
                )
        );
    }

    /**
     * @private
     * @param {string} encodedSvg
     * @returns {string}
     */
    _decodeSvgData(encodedSvg) {
        return window.atob(encodedSvg);
    }

    /**
     * @private
     * @param {string} svg
     * @returns {string}
     */
    _encodeSvgData(svg) {
        return window.btoa(svg);
    }

    /**
     * Prepare a list of beginner and advanced blocks and cycle through their help
     * @private
     * @returns {void}
     */
    _prepareBlockList() {
        this._clearTourHighlight();
        for (const key in this.activity.blocks.protoBlockDict) {
            if (
                this.activity.blocks.protoBlockDict[key].beginnerModeBlock === true &&
                this.activity.blocks.protoBlockDict[key].helpString !== undefined &&
                this.activity.blocks.protoBlockDict[key].helpString.length !== 0
            ) {
                this.beginnerBlocks.push(key);
            }
        }

        for (const key in this.activity.blocks.protoBlockDict) {
            if (
                this.activity.blocks.protoBlockDict[key].beginnerModeBlock === false &&
                this.activity.blocks.protoBlockDict[key].helpString !== undefined &&
                this.activity.blocks.protoBlockDict[key].helpString.length !== 0
            ) {
                this.advancedBlocks.push(key);
            }
        }

        // Array containing list of all blocks (Beginner blocks first)

        this.appendedBlockList.push(...this.beginnerBlocks);
        this.appendedBlockList.push(...this.advancedBlocks);

        this._blockHelp(this.activity.blocks.protoBlockDict[this.appendedBlockList[0]]);
    }

    /**
     * Function to display help related to a single block
     * called recursively to cycle through help string of all blocks (Beginner Blocks First)
     * @private
     * @param {ProtoBlock} block
     * @returns {void}
     */
    _blockHelp(block) {
        if (!block) return;
        const widgetWindow = window.widgetWindows.windowFor(this, "help", "help");
        this._prepareWidgetWindow(widgetWindow);
        this._syncMobileFrameBounds();
        this._helpDiv = document.createElement("div");
        this._helpDiv.className = "help-widget-panel";

        //this._helpDiv.style.width = "500px";
        // this._helpDiv.style.backgroundColor = "#e8e8e8";

        this._helpDiv.replaceChildren(
            (() => {
                const fragment = document.createDocumentFragment();
                const rightArrow = document.createElement("div");
                rightArrow.id = "right-arrow";
                rightArrow.className = "hover";
                rightArrow.tabIndex = 0;
                rightArrow.setAttribute("role", "button");
                rightArrow.setAttribute("aria-label", _("Next"));

                const leftArrow = document.createElement("div");
                leftArrow.id = "left-arrow";
                leftArrow.className = "hover";
                leftArrow.tabIndex = 0;
                leftArrow.setAttribute("role", "button");
                leftArrow.setAttribute("aria-label", _("Previous"));

                const helpButtonsDiv = document.createElement("div");
                helpButtonsDiv.id = "helpButtonsDiv";
                helpButtonsDiv.tabIndex = -1;

                const helpScrollWrapper = document.createElement("div");
                helpScrollWrapper.id = "helpScrollWrapper";
                helpScrollWrapper.tabIndex = 0;

                const helpBodyDiv = document.createElement("div");
                helpBodyDiv.id = "helpBodyDiv";
                helpBodyDiv.tabIndex = -1;

                helpScrollWrapper.append(helpBodyDiv);
                fragment.append(rightArrow, leftArrow, helpButtonsDiv, helpScrollWrapper);
                return fragment;
            })()
        );

        this.widgetWindow.getWidgetBody().append(this._helpDiv);
        let cell = docById("right-arrow");
        const rightArrow = docById("right-arrow");
        const leftArrow = docById("left-arrow");

        this._setupKeyHandler(leftArrow, rightArrow);

        if (this._standaloneBlockHelp) {
            rightArrow.style.display = "none";
            rightArrow.classList.remove("hover");
            leftArrow.style.display = "none";
            leftArrow.classList.remove("hover");
        } else if (this.index === this.appendedBlockList.length - 1) {
            rightArrow.classList.add("disabled");
            rightArrow.setAttribute("aria-disabled", "true");
        } else {
            rightArrow.setAttribute("aria-disabled", "false");
        }
        cell.onclick = () => {
            if (this._standaloneBlockHelp) return;
            if (this.index !== this.appendedBlockList.length - 1) {
                this.index += 1;
            }
            this._blockHelp(
                this.activity.blocks.protoBlockDict[this.appendedBlockList[this.index]]
            );
        };

        cell = docById("left-arrow");

        cell.onclick = () => {
            if (this._standaloneBlockHelp) return;
            if (this.index === 0) {
                const widgetWindow = window.widgetWindows.windowFor(this, "help", "help");
                this._prepareWidgetWindow(widgetWindow);
                this._syncMobileFrameBounds();
                this._helpDiv = document.createElement("div");
                this._helpDiv.className = "help-widget-panel";
                this._setup(false, HELPCONTENT.length - 1);
            } else {
                this.index -= 1;
                this._blockHelp(
                    this.activity.blocks.protoBlockDict[this.appendedBlockList[this.index]]
                );
            }
        };
        if (block.name !== null) {
            const label = block.staticLabels[0];
            this.widgetWindow.updateTitle(_(label));
        }

        if (block.name !== null) {
            const name = block.name;

            const iconsContainer = document.createElement("div");
            iconsContainer.classList.add("icon-container");

            const findLink = document.createElement("a");
            findLink.className = "tooltipped";
            findLink.dataset.toggle = "tooltip";
            findLink.title = _("Show Palette containing the block");
            findLink.dataset.position = "bottom";
            const findIconEl = document.createElement("i");
            findIconEl.id = "findIcon";
            findIconEl.className = "material-icons md-48";
            findIconEl.style.marginRight = "10px";
            findIconEl.textContent = "search";
            findLink.append(findIconEl);
            iconsContainer.append(findLink);

            const message = block.helpString;

            const helpBody = docById("helpBodyDiv");
            helpBody.classList.add("help-block-card");
            helpBody.style.removeProperty("height");
            // helpBody.style.backgroundColor = "#e8e8e8";
            if (message) {
                const bodyFragment = document.createDocumentFragment();
                if (message.length > 1) {
                    bodyFragment.append(
                        this._makeBlockImageFigure(
                            message[1],
                            name,
                            this._blockImageAlt(block, name)
                        )
                    );
                }

                const messageParagraph = document.createElement("p");
                messageParagraph.classList.add("message");
                const messageParts = message[0].split(/<br\s*\/?>/i);
                messageParts.forEach((part, index) => {
                    messageParagraph.append(document.createTextNode(part));
                    if (index < messageParts.length - 1) {
                        messageParagraph.append(document.createElement("br"));
                    }
                });
                bodyFragment.append(messageParagraph);
                helpBody.append(bodyFragment);

                const loadButton = document.createElement("i");
                loadButton.id = "loadButton";
                loadButton.className = "material-icons md-48";
                loadButton.style.marginRight = "10px";
                loadButton.dataset.toggle = "tooltip";
                loadButton.title = _("Load this block");
                loadButton.textContent = "get_app";
                iconsContainer.prepend(loadButton);

                if (!block.beginnerModeBlock) {
                    const advLink = document.createElement("a");
                    advLink.className = "tooltipped";
                    advLink.dataset.toggle = "tooltip";
                    advLink.title = _("This block is only available in advance mode.");
                    advLink.dataset.position = "bottom";
                    const advIconEl = document.createElement("i");
                    advIconEl.id = "advIconText";
                    advIconEl.className = "material-icons md-48";
                    advIconEl.textContent = "star";
                    advLink.append(advIconEl);
                    iconsContainer.append(advLink);
                }

                // append the iconsContainer to the helpBodyDiv
                helpBody.append(iconsContainer);

                const findIconMethod = docById("findIcon");

                findIconMethod.onclick = () => {
                    block.palette.palettes.showPalette(block.palette.name);
                };

                if (loadButton !== null) {
                    loadButton.onclick = () => {
                        if (message.length < 4) {
                            // If there is nothing specified, just
                            // load the block.
                            // console.debug("CLICK: " + name);
                            const obj = this.activity.blocks.palettes.getProtoNameAndPalette(name);
                            const protoblk = obj[0];
                            const paletteName = obj[1];
                            const protoName = obj[2];

                            const protoResult = Object.prototype.hasOwnProperty.call(
                                this.activity.blocks.protoBlockDict,
                                protoName
                            );
                            if (protoResult) {
                                this.activity.blocks.palettes.dict[paletteName].makeBlockFromSearch(
                                    protoblk,
                                    protoName,
                                    newBlock => {
                                        this.activity.blocks.moveBlock(newBlock, 100, 100);
                                    }
                                );
                            }
                        } else if (typeof message[3] === "string") {
                            // If it is a string, load the macro
                            // assocuated with this block
                            const blocksToLoad = getMacroExpansion(
                                this.activity,
                                message[3],
                                100,
                                100
                            );
                            // console.debug("CLICK: " + blocksToLoad);
                            this.activity.blocks.loadNewBlocks(blocksToLoad);
                        } else {
                            // Load the blocks.
                            const blocksToLoad = message[3];
                            // console.debug("CLICK: " + blocksToLoad);
                            this.activity.blocks.loadNewBlocks(blocksToLoad);
                        }
                    };
                }
            }
        }

        this.widgetWindow.takeFocus();
    }

    /**
     * @deprecated
     */
    showPageByName(pageName) {
        for (let i = 0; i < HELPCONTENT.length; i++) {
            if (HELPCONTENT[i].includes(pageName)) {
                this._showPage(i);
            }
        }
    }
}

if (typeof window !== "undefined") {
    window.HelpWidget = HelpWidget;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = HelpWidget;
}
