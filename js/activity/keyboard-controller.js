// Copyright (c) 2014-22 Walter Bender
// Copyright (c) Yash Khandelwal, GSoC'15
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _, platformColor, STANDARDBLOCKHEIGHT, disableHorizScrollIcon */

/* exported setupKeyboardController, KeyboardController */

/**
 * Owns keyboard shortcut dispatch for Music Blocks: modifier key handling
 * (Alt/Ctrl/Shift), arrow key navigation, space bar play/stop, copy/paste
 * shortcuts, tempo widget integration, and the current key-code state used
 * by the Keyboard Sensor block.
 *
 * Does NOT own: the DOM elements or subsystems it drives (blocks, turtles,
 * logo, toolbar, palettes) — it only calls into them via the Activity
 * instance, exactly as activity.js did before extraction.
 */
class KeyboardController {
    /**
     * @param {object} activity - The Activity instance.
     */
    constructor(activity) {
        this.activity = activity;
        this._disposed = false;
        this._handleKeyDown = event => this.__keyPressed(event);
        document.addEventListener("keydown", this._handleKeyDown);
    }

    /**
     * Checks if a specific widget window is open safely.
     * @param {string} name
     * @returns {boolean}
     */
    _isWidgetOpen(name) {
        return !!(
            typeof window !== "undefined" &&
            window.widgetWindows &&
            typeof window.widgetWindows.isOpen === "function" &&
            window.widgetWindows.isOpen(name)
        );
    }

    /**
     * Checks if any widget window is open safely.
     * @returns {boolean}
     */
    _hasOpenWidget() {
        return !!(
            typeof window !== "undefined" &&
            window.widgetWindows &&
            window.widgetWindows.openWindows &&
            Object.values(window.widgetWindows.openWindows).some(w => w)
        );
    }

    /*
     * Handles keyboard shortcuts in MB
     */
    __keyPressed(event) {
        const activity = this.activity;

        // Alt+S (Option+S) must be able to stop a running program regardless
        // of any other UI state. It is checked here, before every other
        // early-return guard in this function (widget-open checks,
        // keyboardEnableFlag, the hasKeyboard-class check, and critically
        // the guard further down that returns early whenever
        // activity.printText has the "show" class). That guard matters
        // because activity.textMsg() — called by Alt+R when starting
        // playback — keeps the printText message visible for a full 60
        // seconds (AlertController.MSG_TIMEOUT), so pressing Alt+S anytime
        // in that window was previously swallowed before ever reaching the
        // Alt+S handling further below, and the browser handled the raw
        // keydown instead of MB. preventDefault() here ensures MB — not
        // the browser — owns this keystroke.
        if (event.altKey && event.keyCode === 83 && activity.turtles.running()) {
            event.preventDefault();
            activity.textMsg("Alt-S " + _("Stop"));
            activity.logo.doStopTurtles();
            activity.currentKeyCode = event.keyCode;
            return;
        }

        // First, check if the pitch slider is open
        if (this._isWidgetOpen("slider")) {
            // If the event is an arrow key, let the PitchSlider handle it
            if (
                event.keyCode === 37 ||
                event.keyCode === 38 ||
                event.keyCode === 39 ||
                event.keyCode === 40
            ) {
                // Simply prevent default behavior here
                // The actual pitch slider handling is done in the PitchSlider class
                event.preventDefault();
                event.stopPropagation();
                return false;
            }
        }

        if (this._isWidgetOpen("JavaScript Editor")) return;
        if (!activity.keyboardEnableFlag) {
            return;
        }
        if (document.getElementById("labelDiv").classList.contains("hasKeyboard")) {
            return;
        }
        // Skip hotkeys when the screen-dimension block value bar is visible
        // (prevents accidental block creation, #4931). This used to check
        // activity.printText's shared "show" class, but that class is set by
        // every textMsg() call in the app (Alt-R "Play", scroll toggles,
        // etc.), not just the value bar - which meant any status message
        // silently blocked every hotkey for up to 60s (AlertController.
        // MSG_TIMEOUT). valueBarVisible is a dedicated flag set only by the
        // value-bar display itself (js/logo.js), scoped to a short window.
        if (activity.valueBarVisible) {
            return;
        }

        if (activity.keyboardEnableFlag) {
            if (
                document.getElementById("BPMInput") !== null &&
                document.getElementById("BPMInput").classList.contains("hasKeyboard")
            ) {
                return;
            }
            if (
                document.getElementById("musicratio1") !== null &&
                document.getElementById("musicratio1").classList.contains("hasKeyboard")
            ) {
                return;
            }
            if (
                document.getElementById("musicratio2") !== null &&
                document.getElementById("musicratio2").classList.contains("hasKeyboard")
            ) {
                return;
            }
            if (
                document.getElementById("dissectNumber") !== null &&
                document.getElementById("dissectNumber").classList.contains("hasKeyboard")
            ) {
                return;
            }
            if (
                document.getElementById("timbreName") !== null &&
                document.getElementById("timbreName").classList.contains("hasKeyboard")
            ) {
                return;
            }
        }
        // const BACKSPACE = 8;
        const TAB = 9;
        if (event.keyCode === TAB) {
            // FocusCycleManager owns Tab navigation when it is active. The
            // legacy body/canvas guard would otherwise swallow the first Tab
            // after toolbar Escape blurs the active control.
            if (
                typeof window !== "undefined" &&
                window._focusCycleManager &&
                window._focusCycleManager._initialized
            ) {
                return;
            }

            const active = document.activeElement;
            const isCanvasOrBody =
                active === document.body ||
                active === document.getElementById("canvas") ||
                active === document.getElementById("myCanvas");
            if (isCanvasOrBody) {
                event.preventDefault();
                return false;
            }
            return;
        }
        const ESC = 27;
        const RETURN = 13;
        const SPACE = 32;
        const HOME = 36;
        const END = 35;
        const PAGE_UP = 33;
        const PAGE_DOWN = 34;
        const KEYCODE_LEFT = 37;
        const KEYCODE_RIGHT = 39;
        const KEYCODE_UP = 38;
        const KEYCODE_DOWN = 40;
        const DEL = 46;
        const F = 70;
        const V = 86;
        const lilypondModal = document.getElementById("lilypondModal");
        const samplerPrompt = document.getElementById("samplerPrompt");
        const planetIframe = document.getElementById("planet-iframe");
        const pasteEl = activity.paste;
        const wheelDiv = document.getElementById("wheelDiv");
        const searchVisible = activity.searchWidget.style.visibility === "visible";
        const disableWorkspaceKeys =
            lilypondModal.style.display === "block" ||
            activity.helpfulSearchWidget.style.visibility === "visible" ||
            activity.isInputON ||
            samplerPrompt ||
            planetIframe.style.display === "" ||
            pasteEl.style.visibility === "visible" ||
            wheelDiv.style.display === "" ||
            activity.turtles.running() ||
            activity.blocks?.isLoading?.();
        const disableKeys = searchVisible || disableWorkspaceKeys;
        activity.inTempoWidget = this._isWidgetOpen("tempo");
        if (event.keyCode === RETURN) {
            if (activity.isInputON) return;

            if (activity.searchWidget.style.visibility === "visible") {
                return;
            }
            if (pasteEl.style.visibility === "visible") {
                if (activity.blocks?.isLoading?.()) {
                    event.preventDefault();
                    return;
                }
                if (pasteEl.value.length > 0) {
                    activity.pasted();
                }
                pasteEl.style.visibility = "hidden";
                return;
            }

            // Check if any widget window is open
            const hasOpenWidget = this._hasOpenWidget();
            if (activity.turtles.running()) {
                event.preventDefault();
                activity._doHardStopButton();
            } else if (!disableKeys && !hasOpenWidget) {
                event.preventDefault();
                activity.toolbar.highlightStop(platformColor.stopIconcolor);
                activity._doFastButton();
            }
        } else if ((event.altKey && !disableKeys) || event.key === "/" || event.key === "\\") {
            switch (event.keyCode) {
                case 66: // 'B'
                    activity.textMsg("Alt-B " + _("Saving block artwork"));
                    activity.save.saveBlockArtwork();
                    break;
                case 67: // 'C'
                    activity.textMsg("Alt-C " + _("Copy"));
                    activity.blocks.prepareStackForCopy();
                    break;
                case 69: // 'E'
                    activity.textMsg("Alt-E " + _("Erase"));
                    activity._allClear(false);
                    break;
                case 82: {
                    // 'R'
                    activity.textMsg("Alt-R " + _("Play"));
                    activity.toolbar.highlightStop(platformColor.stopIconcolor);
                    activity._doFastButton();
                    break;
                }
                case 83: // 'S'
                    activity.textMsg("Alt-S " + _("Stop"));
                    activity.logo.doStopTurtles();
                    break;
                case 86: // 'V'
                    // activity.textMsg("Alt-V " + _("Paste"));
                    activity.blocks.pasteStack();
                    break;
                case 72: // 'H' save block help
                    activity.textMsg("Alt-H " + _("Save block help"));
                    activity._saveHelpBlocks();
                    break;
                case 191:
                    if (
                        event.key === "/" &&
                        !activity.beginnerMode &&
                        disableHorizScrollIcon.style.display === "block"
                    ) {
                        activity.blocksContainer.x +=
                            activity.canvas.width / activity.turtleBlocksScale / 10;
                        if (typeof activity.markStageDirty === "function") {
                            activity.markStageDirty();
                        } else {
                            activity.stageDirty = true;
                        }
                    }
                // fall through
                case 220:
                    if (
                        event.key === "\\" &&
                        !activity.beginnerMode &&
                        disableHorizScrollIcon.style.display === "block"
                    ) {
                        activity.blocksContainer.x -=
                            activity.canvas.width / activity.turtleBlocksScale / 10;
                        if (typeof activity.markStageDirty === "function") {
                            activity.markStageDirty();
                        } else {
                            activity.stageDirty = true;
                        }
                    }
            }
        } else if (
            (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            !event.shiftKey &&
            event.keyCode === F
        ) {
            if (!disableWorkspaceKeys && !this._hasOpenWidget()) {
                event.preventDefault();
                if (searchVisible) {
                    activity.searchWidget.focus();
                } else if (
                    activity.searchController &&
                    typeof activity.searchController.showSearchWidget === "function"
                ) {
                    activity.searchController.showSearchWidget();
                }
            }
        } else if (
            (event.ctrlKey &&
                (!disableKeys ||
                    (event.keyCode !== 90 && event.keyCode !== 89 && event.keyCode !== V))) ||
            (event.metaKey &&
                !disableKeys &&
                (event.keyCode === 90 || event.keyCode === 89 || event.keyCode === V))
        ) {
            switch (event.keyCode) {
                case 90: // 'Z'
                    event.preventDefault();
                    if (event.shiftKey) {
                        activity.blocks.redoAction();
                    } else {
                        activity.blocks.undoAction();
                    }
                    break;
                case 89: // 'Y'
                    event.preventDefault();
                    activity.blocks.redoAction();
                    break;
                case V:
                    // activity.textMsg("Ctl-V " + _("Paste"));
                    activity.pasteBox.createBox(activity.turtleBlocksScale, 200, 200);
                    activity.pasteBox.show();
                    pasteEl.style.left =
                        (activity.pasteBox.getPos()[0] + 10) * activity.getStageScale() + "px";
                    pasteEl.style.top =
                        (activity.pasteBox.getPos()[1] + 10) * activity.getStageScale() + "px";
                    pasteEl.focus();
                    pasteEl.style.visibility = "visible";
                    activity.update = true;
                    break;
            }
        } else if (event.shiftKey && !disableKeys) {
            switch (event.keyCode) {
                case SPACE:
                    event.preventDefault();
                    if (activity.turtleContainer.scaleX === 1) {
                        activity.turtles.setStageScale(0.5);
                    } else {
                        activity.turtles.setStageScale(1);
                    }
                    break;
            }
        } else {
            if (event.keyCode === SPACE) {
                // Check if any widget window is open
                const hasOpenWidget = this._hasOpenWidget();
                if (activity.turtles.running()) {
                    event.preventDefault();
                    activity._doHardStopButton();
                } else if (!disableKeys && !hasOpenWidget) {
                    event.preventDefault();
                    activity.toolbar.highlightStop(platformColor.stopIconcolor);
                    activity._doFastButton();
                }
            } else if (!disableKeys) {
                // palettes.activePalette holds the open palette's *name*
                // (see Palettes.showPalette); resolve it to the object.
                const activePalette =
                    activity.palettes.activePalette !== null &&
                    activity.palettes.dict &&
                    activity.palettes.dict[activity.palettes.activePalette]
                        ? activity.palettes.dict[activity.palettes.activePalette]
                        : null;
                // A BPM input being edited keeps Up and Down, so a tempo step
                // cannot replace what was typed there.
                const editingBPM =
                    activity.inTempoWidget &&
                    activity.logo.tempo.BPMInputs.includes(document.activeElement);
                switch (event.keyCode) {
                    case END:
                        activity.textMsg("END " + _("Jumping to the bottom of the page."));
                        activity.blocksContainer.y =
                            -activity.blocks.bottomMostBlock() +
                            activity.canvas.height / activity.turtleBlocksScale / 2;
                        if (typeof activity.markStageDirty === "function") {
                            activity.markStageDirty();
                        } else {
                            activity.stageDirty = true;
                        }
                        break;
                    case PAGE_UP:
                        activity.textMsg("PAGE_UP " + _("Scrolling up."));
                        activity.blocksContainer.y +=
                            activity.canvas.height / activity.turtleBlocksScale / 2;
                        if (typeof activity.markStageDirty === "function") {
                            activity.markStageDirty();
                        } else {
                            activity.stageDirty = true;
                        }
                        break;
                    case PAGE_DOWN:
                        activity.textMsg("PAGE_DOWN " + _("Scrolling down."));
                        activity.blocksContainer.y -=
                            activity.canvas.height / activity.turtleBlocksScale / 2;
                        if (typeof activity.markStageDirty === "function") {
                            activity.markStageDirty();
                        } else {
                            activity.stageDirty = true;
                        }
                        break;
                    case DEL:
                        activity.textMsg("DEL " + _("Extracting block"));
                        activity.blocks.extract();
                        break;
                    case KEYCODE_UP:
                        if (activity.inTempoWidget) {
                            if (editingBPM) {
                                break;
                            }
                            activity.logo.tempo.speedUp(activity.logo.tempo.activeBPMIndex, 1);
                        } else {
                            if (activity.blocks.activeBlock !== null) {
                                activity.textMsg("UP ARROW " + _("Moving block up."));
                                activity.blocks.moveStackRelative(
                                    activity.blocks.activeBlock,
                                    0,
                                    -STANDARDBLOCKHEIGHT / 2
                                );
                                activity.blocks.blockMoved(activity.blocks.activeBlock);
                                activity.blocks.adjustDocks(activity.blocks.activeBlock, true);
                            } else if (activePalette !== null) {
                                activePalette.scrollEvent(STANDARDBLOCKHEIGHT, 1);
                            } else {
                                activity.blocksContainer.y += 20;
                            }
                            if (typeof activity.markStageDirty === "function") {
                                activity.markStageDirty();
                            } else {
                                activity.stageDirty = true;
                            }
                        }
                        break;
                    case KEYCODE_DOWN:
                        if (activity.inTempoWidget) {
                            if (editingBPM) {
                                break;
                            }
                            activity.logo.tempo.slowDown(activity.logo.tempo.activeBPMIndex, 1);
                        } else {
                            if (activity.blocks.activeBlock !== null) {
                                activity.textMsg(`DOWN ARROW ${_("Moving block down.")}`);
                                activity.blocks.moveStackRelative(
                                    activity.blocks.activeBlock,
                                    0,
                                    STANDARDBLOCKHEIGHT / 2
                                );
                                activity.blocks.blockMoved(activity.blocks.activeBlock);
                                activity.blocks.adjustDocks(activity.blocks.activeBlock, true);
                            } else if (activePalette !== null) {
                                activePalette.scrollEvent(-STANDARDBLOCKHEIGHT, 1);
                            } else {
                                activity.blocksContainer.y -= 20;
                            }
                            if (typeof activity.markStageDirty === "function") {
                                activity.markStageDirty();
                            } else {
                                activity.stageDirty = true;
                            }
                        }
                        break;
                    case KEYCODE_LEFT:
                        if (!activity.inTempoWidget) {
                            if (activity.blocks.activeBlock !== null) {
                                activity.textMsg(`LEFT ARROW ${_("Moving block left.")}`);
                                activity.blocks.moveStackRelative(
                                    activity.blocks.activeBlock,
                                    -STANDARDBLOCKHEIGHT / 2,
                                    0
                                );
                                activity.blocks.blockMoved(activity.blocks.activeBlock);
                                activity.blocks.adjustDocks(activity.blocks.activeBlock, true);
                            } else if (activity.scrollBlockContainer) {
                                activity.blocksContainer.x += 20;
                            }
                            if (typeof activity.markStageDirty === "function") {
                                activity.markStageDirty();
                            } else {
                                activity.stageDirty = true;
                            }
                        }
                        break;
                    case KEYCODE_RIGHT:
                        if (!activity.inTempoWidget) {
                            if (activity.blocks.activeBlock !== null) {
                                activity.textMsg(`RIGHT ARROW ${_("Moving block right.")}`);
                                activity.blocks.moveStackRelative(
                                    activity.blocks.activeBlock,
                                    STANDARDBLOCKHEIGHT / 2,
                                    0
                                );
                                activity.blocks.blockMoved(activity.blocks.activeBlock);
                                activity.blocks.adjustDocks(activity.blocks.activeBlock, true);
                            } else if (activity.scrollBlockContainer) {
                                activity.blocksContainer.x -= 20;
                            }
                            if (typeof activity.markStageDirty === "function") {
                                activity.markStageDirty();
                            } else {
                                activity.stageDirty = true;
                            }
                        }
                        break;
                    case HOME:
                        activity.textMsg(`HOME ${_("Jump to home position.")}`);
                        if (activity.palettes.mouseOver) {
                            const dy = Math.max(55 - activity.palettes.buttons["rhythm"].y, 0);
                            activity.palettes.menuScrollEvent(1, dy);
                            activity.palettes.hidePaletteIconCircles();
                        } else if (activePalette !== null) {
                            activePalette.scrollEvent(-activePalette.scrollDiff, 1);
                        } else {
                            // Bring all the blocks "home".
                            activity.workspaceLayoutController._findBlocks();
                        }
                        if (typeof activity.markStageDirty === "function") {
                            activity.markStageDirty();
                        } else {
                            activity.stageDirty = true;
                        }
                        break;
                    case TAB:
                        break;
                    case ESC:
                        if (activity.searchWidget.style.visibility === "visible") {
                            activity.textMsg(`ESC ${_("Hide blocks")}`);
                            activity.searchWidget.style.visibility = "hidden";
                        }
                        break;
                    default:
                        break;
                }
            }
        }

        // Always store current key so as not to mask it from
        // the keyboard block.
        activity.currentKeyCode = event.keyCode;
    }

    /**
     * @returns currentKeyCode
     */
    getCurrentKeyCode() {
        return this.activity.currentKeyCode;
    }

    /*
     * Sets current key code to 0
     */
    clearCurrentKeyCode() {
        this.activity.currentKey = "";
        this.activity.currentKeyCode = 0;
    }

    /**
     * Removes the keyboard listener. Safe to call more than once.
     */
    dispose() {
        if (this._disposed) return;
        this._disposed = true;
        document.removeEventListener("keydown", this._handleKeyDown);
    }
}

const setupKeyboardController = activity => {
    const controller = new KeyboardController(activity);
    activity.keyboardController = controller;
    return controller;
};

if (typeof define === "function" && define.amd) {
    define(function () {
        window.setupKeyboardController = setupKeyboardController;
        return { setupKeyboardController, KeyboardController };
    });
} else if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupKeyboardController, KeyboardController };
}
