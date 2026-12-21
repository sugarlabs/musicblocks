// COPYRIGHT (c) 2018,19 Austin George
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
  global _THIS_IS_MUSIC_BLOCKS_, docById, doSVG, fnBrowserDetect,
  makeKeyboardAccessible, saveButton, saveButtonAdvanced, PracticeUI, pubsub
*/

/* exported ToolbarUI */

let WRAP = true;
const $j = window.jQuery;
let play_button_debounce_timeout = null;

const safeStorageGet = key => {
    try {
        if (typeof localStorage === "undefined" || localStorage === null) {
            return undefined;
        }

        if (typeof localStorage.getItem === "function") {
            const value = localStorage.getItem(key);
            if (value !== null) {
                return value;
            }
        }

        return localStorage[key];
    } catch (e) {
        return undefined;
    }
};

const safeStorageSet = (key, value) => {
    try {
        if (typeof localStorage === "undefined" || localStorage === null) {
            return;
        }

        if (typeof localStorage.setItem === "function") {
            localStorage.setItem(key, value);
            return;
        }

        localStorage[key] = value;
    } catch (e) {
        console.debug(`Storage write skipped for ${key}:`, e);
    }
};

class ToolbarUI {
    /**
     * Constructs a new ToolbarUI instance.
     *
     * @constructor
     */
    constructor() {
        this.stopIconColorWhenPlaying = window.platformColor.stopIconcolor;
        this.language = safeStorageGet("languagePreference");
        if (this.language === undefined) {
            this.language = navigator.language;
        }
        this.tooltipsDisabled = false;
        this._recordDropdownArrowElement = null;
        this._recordDropdownArrowClickHandler = null;
        this._recordDropdownOutsideClickHandler = null;
        this._dimTimeout = null;
        this._historyChangedHandler = null;
    }

    /**
     * Removes record dropdown listeners attached by updateRecordButton.
     *
     * @returns {void}
     */
    _cleanupRecordDropdownListeners() {
        if (this._recordDropdownArrowElement && this._recordDropdownArrowClickHandler) {
            this._recordDropdownArrowElement.removeEventListener(
                "click",
                this._recordDropdownArrowClickHandler
            );
        }

        if (this._recordDropdownOutsideClickHandler) {
            document.removeEventListener("click", this._recordDropdownOutsideClickHandler);
        }

        this._recordDropdownArrowElement = null;
        this._recordDropdownArrowClickHandler = null;
        this._recordDropdownOutsideClickHandler = null;
    }

    /**
     * Disposes transient toolbar listeners.
     *
     * @returns {void}
     */
    dispose() {
        this._cleanupRecordDropdownListeners();
        if (
            this._historyChangedHandler &&
            typeof pubsub !== "undefined" &&
            pubsub &&
            typeof pubsub.off === "function"
        ) {
            pubsub.off("historyChanged", this._historyChangedHandler);
            this._historyChangedHandler = null;
        }
        if (this._dimTimeout) {
            clearTimeout(this._dimTimeout);
            this._dimTimeout = null;
        }
        if (window._focusCycleManager && typeof window._focusCycleManager.dispose === "function") {
            window._focusCycleManager.dispose();
            window._focusCycleManager = null;
        }
    }

    /**
     * Initializes the toolbar
     * @param  {boolean} mode
     * @returns {void}
     */
    init(activity) {
        this.activity = activity;
        let strings;
        if (_THIS_IS_MUSIC_BLOCKS_) {
            strings = [
                ["mb-logo", _("About Music Blocks")],
                ["play", _("Play")],
                ["stop", _("Stop")],
                ["undoButton", _("Undo")],
                ["redoButton", _("Redo")],
                ["record", _("Record")],
                ["recordDropdownArrow", _("Record options")],
                ["Full screen", _("Enter Fullscreen")],
                ["FullScreen", _("Enter Fullscreen")],
                ["Toggle Fullscreen", _("Toggle Fullscreen")],
                ["newFile", _("New project")],
                ["load", _("Load project from file")],
                ["saveButton", _("Save project")],
                ["saveButtonAdvanced", _("Save project as HTML")],
                ["planetIcon", _("Git Planet")],
                ["planetIconDisabled", _("Offline. Git Planet is unavailable")],
                ["gitProjectBtn", _("My Project")],
                ["toggleAuxBtn", _("Auxiliary menu")],
                ["helpIcon", _("Help and shortcuts")],
                ["helpGuideItem", _("Help"), true],
                ["shortcutsGuideItem", _("Keyboard shortcuts"), true],
                ["practiceLessonsItem", _("Practice levels"), true],
                ["explorerJournalItem", _("Explorer Journal"), true],
                ["runSlowlyIcon", _("Run slowly")],
                ["runStepByStepIcon", _("Run step by step")],
                ["displayStatsIcon", _("Display statistics")],
                ["loadPluginIcon", _("Load plugin")],
                ["delPluginIcon", _("Delete plugin")],
                ["enableHorizScrollIcon", _("Enable horizontal scrolling")],
                ["disableHorizScrollIcon", _("Disable horizontal scrolling")],
                ["themeSelectIcon", _("Change theme")],
                ["light", _("Light Mode")],
                ["dark", _("Dark Mode")],
                ["highcontrast", _("High-contrast Mode")],
                ["mergeWithCurrentIcon", _("Merge with current project")],
                ["chooseKeyIcon", _("Set Pitch Preview")],
                ["toggleJavaScriptIcon", _("JavaScript Editor")],
                ["codeMapIcon", _("Code Map")],
                ["restoreIcon", _("Restore")],
                ["beginnerMode", _("Switch to beginner mode")],
                ["advancedMode", _("Switch to advanced mode")],
                ["languageSelectIcon", _("Select language")],
                ["save-html-beg", _("Save project as HTML"), true],
                ["save-png-beg", _("Save mouse artwork as PNG"), true],
                ["save-html", _("Save project as HTML"), true],
                ["save-midi", _("Save project as MIDI"), true],
                ["save-svg", _("Save mouse artwork as SVG"), true],
                ["save-png", _("Save mouse artwork as PNG"), true],
                ["save-wav", _("Save music as WAV"), true],
                ["save-abc", _("Save sheet music as ABC"), true],
                ["save-ly", _("Save sheet music as Lilypond"), true],
                ["save-mxml", _("Save sheet music as MusicXML"), true],
                ["save-blockartwork-svg", _("Save block artwork as SVG"), true],
                ["save-blockartwork-png", _("Save block artwork as PNG"), true],
                ["git-create", _("Track my project"), true],
                ["git-commit", _("Mark this moment"), true],
                ["git-history", _("Time travel"), true],
                ["new-project", _("Confirm"), true],
                ["enUS", "English (United States)", true],
                ["enUK", "English (United Kingdom)", true],
                ["ja", "日本語", true],
                ["ko", "한국인", true],
                ["es", "español", true],
                ["fr", "français", true],
                ["de", "Deutsch", true],
                ["it", "italiana", true],
                ["pt", "português", true],
                ["kana", "にほんご", true],
                ["zhCN", "中文", true],
                ["th", "ภาษาไทย", true],
                ["tr", "Türkçe", true],
                ["az", "azərbaycanca", true],
                ["ayc", "aymara", true],
                ["quz", "quechua", true],
                ["gug", "guarani", true],
                ["hi", "हिंदी", true],
                ["ta", "தமிழ்", true],
                ["ibo", "igbo", true],
                ["ar", "عربى", true],
                ["te", "తెలుగు", true],
                ["bn", "বাংলা", true],
                ["he", "עִברִית", true],
                ["ur", "اردو", true]
            ];
        } else {
            strings = [
                ["mb-logo", _("About Turtle Blocks")],
                ["play", _("Play")],
                ["stop", _("Stop")],
                ["undoButton", _("Undo")],
                ["redoButton", _("Redo")],
                ["record", _("Record")],
                ["recordDropdownArrow", _("Record options")],
                ["Full screen", _("Enter Fullscreen")],
                ["FullScreen", _("Enter Fullscreen")],
                ["Toggle Fullscreen", _("Toggle Fullscreen")],
                ["newFile", _("New project")],
                ["load", _("Load project from file")],
                ["saveButton", _("Save project")],
                ["saveButtonAdvanced", _("Save project as HTML")],
                ["planetIcon", _("Git Planet")],
                ["planetIconDisabled", _("Offline. Git Planet is unavailable")],
                ["gitProjectBtn", _("My Project")],
                ["toggleAuxBtn", _("Auxiliary menu")],
                ["helpIcon", _("Help and shortcuts")],
                ["helpGuideItem", _("Help"), true],
                ["shortcutsGuideItem", _("Keyboard shortcuts"), true],
                ["practiceLessonsItem", _("Practice levels"), true],
                ["explorerJournalItem", _("Explorer Journal"), true],
                ["runSlowlyIcon", _("Run slowly")],
                ["runStepByStepIcon", _("Run step by step")],
                ["displayStatsIcon", _("Display statistics")],
                ["loadPluginIcon", _("Load plugin")],
                ["delPluginIcon", _("Delete plugin")],
                ["enableHorizScrollIcon", _("Enable horizontal scrolling")],
                ["disableHorizScrollIcon", _("Disable horizontal scrolling")],
                ["themeSelectIcon", _("Change theme")],
                ["light", _("Light Mode")],
                ["dark", _("Dark Mode")],
                ["highcontrast", _("High-contrast Mode")],
                ["mergeWithCurrentIcon", _("Merge with current project")],
                ["toggleJavaScriptIcon", _("JavaScript Editor")],
                ["codeMapIcon", _("Code Map")],
                ["restoreIcon", _("Restore")],
                ["beginnerMode", _("Switch to beginner mode")],
                ["advancedMode", _("Switch to advanced mode")],
                ["languageSelectIcon", _("Select language")],
                ["save-html-beg", _("Save project as HTML"), true],
                ["save-png-beg", _("Save turtle artwork as PNG"), true],
                ["save-html", _("Save project as HTML"), true],
                ["save-svg", _("Save turtle artwork as SVG"), true],
                ["save-png", _("Save turtle artwork as PNG"), true],
                ["save-blockartwork-svg", _("Save block artwork as SVG"), true],
                ["save-blockartwork-png", _("Save block artwork as PNG"), true],
                ["git-create", _("Track my project"), true],
                ["git-commit", _("Mark this moment"), true],
                ["git-history", _("Time travel"), true],
                ["new-project", _("Confirm"), true],
                ["enUS", "English (United States)", true],
                ["enUK", "English (United Kingdom)", true],
                ["ja", "日本語", true],
                ["ko", "한국인", true],
                ["es", "español", true],
                ["fr", "français", true],
                ["de", "Deutsch", true],
                ["it", "italiana", true],
                ["pt", "português", true],
                ["kana", "にほんご", true],
                ["zhCN", "中文", true],
                ["th", "ภาษาไทย", true],
                ["tr", "Türkçe", true],
                ["az", "azərbaycanca", true],
                ["ayc", "aymara", true],
                ["quz", "quechua", true],
                ["gug", "guarani", true],
                ["hi", "हिंदी", true],
                ["ta", "தமிழ்", true],
                ["ibo", "igbo", true],
                ["ar", "عربى", true],
                ["te", "తెలుగు", true],
                ["bn", "বাংলা", true],
                ["he", "עִברִית", true],
                ["ur", "اردو", true]
            ];
        }

        const beginnerMode = docById("beginnerMode");
        const advancedMode = docById("advancedMode");
        if (this.activity.beginnerMode) {
            // || mode === "null") {
            if (advancedMode) {
                advancedMode.style.display = "block";
            }
            if (beginnerMode) {
                beginnerMode.style.display = "none";
            }
        } else {
            if (advancedMode) {
                advancedMode.style.display = "none";
            }
            if (beginnerMode) {
                beginnerMode.style.display = "block";
            }
        }

        for (let i = 0; i < strings.length; i++) {
            const obj = strings[i];
            const trans = obj[1];
            const elem = docById(obj[0]);
            if (strings[i][2]) {
                if (elem !== undefined && elem !== null) {
                    elem.textContent = obj[1];
                }
            } else {
                if (elem !== undefined && elem !== null) {
                    elem.setAttribute("data-tooltip", trans);
                    // Screen readers don't read data-tooltip (a
                    // Materialize-only visual affordance), so mirror the
                    // same translated string as aria-label. This keeps the
                    // accessible name correctly localized on every language
                    // change, same as the visual tooltip.
                    elem.setAttribute("aria-label", trans);
                }
            }
        }

        if (!this.tooltipsDisabled) {
            $j(".tooltipped").tooltip({
                html: true,
                delay: 100
            });
        }

        // Materialize has no "close" command. Its mouseleave handler cancels
        // a pending show and hides an active tooltip without resetting options.
        $j(".tooltipped").on("click", function () {
            $j(this).trigger("mouseleave.tooltip");
        });

        const restoreWidgetFocus = () => {
            const focusedWindow = window.widgetWindows?.focused;
            if (focusedWindow?.takeFocus) {
                focusedWindow.takeFocus();
                return;
            }

            const helpWindow = window.widgetWindows?.openWindows?.help;
            if (helpWindow?.takeFocus) {
                helpWindow.takeFocus();
                return;
            }

            const shortcutsWindow = window.widgetWindows?.openWindows?.["keyboard-shortcuts"];
            if (shortcutsWindow?.takeFocus) {
                shortcutsWindow.takeFocus();
            }
        };

        $j(".materialize-iso, .dropdown-trigger").dropdown({
            constrainWidth: false,
            hover: false,
            belowOrigin: true, // Displays dropdown below the button
            onCloseEnd: restoreWidgetFocus
        });

        // Setup keyboard navigation for toolbar
        this.setupKeyboardNavigation();

        // Initialize Tab focus cycling (keyboard-only, never hijacks mouse).
        // Guard prevents double-init if toolbar is reconstructed.
        if (!window._focusCycleManager) {
            window._focusCycleManager = new ToolbarUI.FocusCycleManager();
            window._focusCycleManager.init();
        }

        this.resetStop();
        this.syncToolbarHeight();
        if (typeof window !== "undefined") {
            window.addEventListener("resize", () => this.syncToolbarHeight());
        }
    }

    /**
     * Synchronizes current rendered toolbar height to CSS variable --toolbar-total-height
     * and notifies open panels (Explorer Journal / Practice) to adjust.
     *
     * @public
     * @returns {void}
     */
    syncToolbarHeight() {
        if (typeof document === "undefined" || !document.documentElement) return;
        const toolbars = document.getElementById("toolbars");
        const height = toolbars?.offsetHeight || 64;
        document.documentElement.style.setProperty("--toolbar-total-height", `${height}px`);
        const practiceUI =
            typeof PracticeUI !== "undefined"
                ? PracticeUI
                : typeof window !== "undefined"
                  ? window.PracticeUI
                  : null;
        if (practiceUI && typeof practiceUI.refreshOnToolbarChange === "function") {
            practiceUI.refreshOnToolbarChange();
        }
    }

    /**
     * @public
     * @param {Function} onclick
     * @returns {void}
     */
    renderLogoIcon(onclick) {
        const logoIcon = docById("mb-logo");
        if (this.language === "ja") {
            logoIcon.textContent = "";
            const logoImg = document.createElement("img");
            logoImg.classList.add("mb-w-full");
            logoImg.style.transform = "scale(0.85)";
            logoImg.src = "images/logo-ja.svg";
            logoIcon.appendChild(logoImg);
        }

        logoIcon.onmouseenter = () => {
            document.body.style.cursor = "pointer";
        };

        logoIcon.onmouseleave = () => {
            document.body.style.cursor = "default";
        };

        logoIcon.onclick = () => {
            onclick(this.activity);
        };

        logoIcon.setAttribute("role", "button");
        logoIcon.setAttribute("tabindex", "0");
        logoIcon.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                logoIcon.click();
            }
        });
    }

    /**
     * Renders the play icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the play icon.
     * @returns {void}
     */
    renderPlayIcon(onclick) {
        const playIcon = docById("play");
        const stopIcon = docById("stop");
        const recordButton = docById("record");
        playIcon.setAttribute("role", "button");
        playIcon.setAttribute("aria-label", _("Play project"));
        playIcon.setAttribute("tabindex", "0");
        playIcon.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                playIcon.click();
            }
        });
        let isPlayIconRunning = false;

        function handleClick() {
            if (!isPlayIconRunning) {
                playIcon.onclick = null;
            } else {
                playIcon.onclick = tempClick;
                isPlayIconRunning = false;
            }
        }

        // Named handler to prevent memory leak from duplicate listeners
        const stopClickHandler = () => {
            clearTimeout(play_button_debounce_timeout);
            isPlayIconRunning = true;
            this.activity.hideMsgs();
            handleClick();
        };

        var tempClick = (playIcon.onclick = () => {
            const hideMsgs = () => {
                this.activity.hideMsgs();
            };
            isPlayIconRunning = false;
            onclick(this.activity);
            handleClick();
            stopIcon.style.color = this.stopIconColorWhenPlaying;
            saveButton.disabled = true;
            saveButtonAdvanced.disabled = true;
            saveButton.className = "grey-text inactiveLink";
            saveButtonAdvanced.className = "grey-text inactiveLink";
            recordButton.classList.add("grey-text", "inactiveLink");
            isPlayIconRunning = true;
            play_button_debounce_timeout = setTimeout(function () {
                handleClick();
            }, 2000);

            // Remove existing listener before adding to prevent accumulation
            stopIcon.removeEventListener("click", stopClickHandler);
            stopIcon.addEventListener("click", stopClickHandler);
        });
    }

    /**
     * Renders the stop icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the stop icon.
     * @returns {void}
     */
    renderStopIcon(onclick) {
        const stopIcon = docById("stop");
        const recordButton = docById("record");
        stopIcon.setAttribute("role", "button");
        stopIcon.setAttribute("aria-label", _("Stop project"));
        stopIcon.setAttribute("tabindex", "0");
        stopIcon.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                stopIcon.click();
            }
        });
        stopIcon.onclick = () => {
            onclick(this.activity);
            stopIcon.style.color = "white";
            saveButton.disabled = false;
            saveButtonAdvanced.disabled = false;
            saveButton.className = "";
            saveButtonAdvanced.className = "";
            recordButton.classList.remove("grey-text", "inactiveLink");
        };
    }

    /**
     * Renders the undo and redo buttons and keeps them in sync with the
     * workspace history.
     *
     * A click runs the same Blocks methods the Ctrl+Z / Ctrl+Y shortcuts run,
     * so there is a single undo and redo implementation behind both.
     *
     * @public
     * @returns {void}
     */
    renderUndoRedoIcons() {
        const undoButton = docById("undoButton");
        const redoButton = docById("redoButton");
        if (!undoButton || !redoButton) return;

        const runHistoryAction = methodName => {
            const blocks = this.activity?.blocks;
            if (!blocks || typeof blocks[methodName] !== "function") return;

            const result = blocks[methodName]();
            if (result && typeof result.then === "function") {
                // Undo and redo run through a queue; refresh once the step
                // has actually moved the stacks.
                result.then(
                    () => this.updateUndoRedoState(),
                    () => this.updateUndoRedoState()
                );
            } else {
                this.updateUndoRedoState();
            }
        };

        const wireButton = (button, methodName) => {
            button.setAttribute("role", "button");
            button.addEventListener("click", event => {
                event.preventDefault();
                if (button.getAttribute("aria-disabled") === "true") return;
                runHistoryAction(methodName);
            });
        };

        wireButton(undoButton, "undoAction");
        wireButton(redoButton, "redoAction");

        // History changes from many places (palette drags, block moves, value
        // edits, undo and redo), so Blocks announces each change rather than
        // every caller updating the buttons itself.
        if (
            typeof pubsub !== "undefined" &&
            pubsub &&
            typeof pubsub.on === "function" &&
            !this._historyChangedHandler
        ) {
            this._historyChangedHandler = () => this.updateUndoRedoState();
            pubsub.on("historyChanged", this._historyChangedHandler);
        }

        this.updateUndoRedoState();
    }

    /**
     * Matches the undo and redo buttons to the current workspace history.
     * A button is disabled when the stack behind it is empty, so it never
     * offers an action that would do nothing.
     *
     * @public
     * @returns {void}
     */
    updateUndoRedoState() {
        const blocks = this.activity?.blocks;
        const canUndo = Array.isArray(blocks?.actionHistory) && blocks.actionHistory.length > 0;
        const canRedo =
            Array.isArray(blocks?.redoActionHistory) && blocks.redoActionHistory.length > 0;

        const undoButton = docById("undoButton");
        const redoButton = docById("redoButton");

        this._setHistoryButtonEnabled(undoButton, canUndo);
        this._setHistoryButtonEnabled(redoButton, canRedo);
        this._reconcileHistoryFocus(undoButton, redoButton);
    }

    /**
     * Keeps keyboard focus on a button that can still act. Arrow-key
     * navigation skips disabled buttons, so focus left on one would strand
     * the user; it moves to the other history button, or is dropped.
     *
     * @private
     * @param {HTMLElement} undoButton - The undo button.
     * @param {HTMLElement} redoButton - The redo button.
     * @returns {void}
     */
    _reconcileHistoryFocus(undoButton, redoButton) {
        if (typeof document === "undefined") return;

        const focused = document.activeElement;
        if (!focused || (focused !== undoButton && focused !== redoButton)) return;
        if (focused.getAttribute("aria-disabled") !== "true") return;

        const other = focused === undoButton ? redoButton : undoButton;
        if (other && other.getAttribute("aria-disabled") !== "true") {
            other.focus();
        } else if (typeof focused.blur === "function") {
            focused.blur();
        }
    }

    /**
     * Applies the enabled or disabled look and semantics to one history button.
     *
     * @private
     * @param {HTMLElement} button - The undo or redo button.
     * @param {boolean} enabled - Whether the button can run its action.
     * @returns {void}
     */
    _setHistoryButtonEnabled(button, enabled) {
        if (!button || typeof button.setAttribute !== "function") return;

        button.setAttribute("aria-disabled", enabled ? "false" : "true");
        button.setAttribute("tabindex", enabled ? "0" : "-1");
        if (button.classList && typeof button.classList.toggle === "function") {
            button.classList.toggle("history-button-disabled", !enabled);
        }
    }

    /**
     * Renders the new project icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the new project icon.
     * @returns {void}
     */
    renderNewProjectIcon(onclick) {
        const modalContainer = docById("modal-container");
        const newDropdown = docById("newdropdown");

        // Cleanup any existing modal listeners from previous opens
        // Prevents listener accumulation when renderNewProjectIcon is called multiple times
        this._cleanupModalListeners?.();

        newDropdown.textContent = "";
        const title = document.createElement("div");
        title.classList.add("new-project-title");
        title.textContent = _("New project");
        newDropdown.appendChild(title);

        const confirmationMessage = document.createElement("div");
        confirmationMessage.id = "confirmation-message";
        confirmationMessage.textContent = _("Are you sure you want to create a new project?");
        newDropdown.appendChild(confirmationMessage);

        const buttonRowLi = document.createElement("li");
        buttonRowLi.classList.add("button-row");

        const confirmationButton = document.createElement("div");
        confirmationButton.classList.add("confirm-button");
        confirmationButton.id = "new-project";
        confirmationButton.setAttribute("tabindex", "0"); // Make focusable
        confirmationButton.setAttribute("role", "button");
        confirmationButton.setAttribute("aria-label", _("Confirm"));
        // The label alone ("Confirm") doesn't say what's being confirmed;
        // point screen readers at the actual question being asked.
        confirmationButton.setAttribute("aria-describedby", "confirmation-message");
        confirmationButton.textContent = _("Confirm");

        const cancelButton = document.createElement("div");
        cancelButton.classList.add("cancel-button");
        cancelButton.id = "cancel-project";
        cancelButton.setAttribute("role", "button");
        cancelButton.setAttribute("aria-label", _("Cancel"));
        cancelButton.setAttribute("aria-describedby", "confirmation-message");
        cancelButton.textContent = _("Cancel");

        buttonRowLi.appendChild(confirmationButton);
        buttonRowLi.appendChild(cancelButton);
        newDropdown.appendChild(buttonRowLi);

        modalContainer.style.display = "flex";

        // Add tabindex for accessibility
        cancelButton.setAttribute("tabindex", "0"); // Make focusable

        // Make modal container focusable
        modalContainer.setAttribute("tabindex", "-1");

        // Screen reader semantics: identify this as a modal dialog with an
        // accessible name, matching the pattern used by the other modals
        // in the app (clear-workspace confirmation, LilyPond save dialog).
        modalContainer.setAttribute("role", "dialog");
        modalContainer.setAttribute("aria-modal", "true");
        modalContainer.setAttribute("aria-label", _("New project confirmation"));

        // Setup keyboard navigation for modal
        const modalButtons = [confirmationButton, cancelButton];
        let currentModalFocusIndex = 0;

        // Store handler references and focus handler map for proper cleanup
        let modalKeyHandler = null;
        const focusHandlerMap = new Map();

        /**
         * Clean up all modal event listeners to prevent accumulation.
         * Called defensively at the start of renderNewProjectIcon and when modal closes.
         */
        const cleanupModalListeners = () => {
            // Remove keyboard handlers
            if (modalKeyHandler) {
                modalButtons.forEach(btn => {
                    if (btn) {
                        btn.removeEventListener("keydown", modalKeyHandler);
                    }
                });
                if (modalContainer) {
                    modalContainer.removeEventListener("keydown", modalKeyHandler);
                }
                modalKeyHandler = null;
            }

            // Remove previously stored focus handlers
            focusHandlerMap.forEach((handler, btn) => {
                if (btn) {
                    btn.removeEventListener("focus", handler);
                }
            });
            focusHandlerMap.clear();

            // Clear focus styles
            modalButtons.forEach(btn => {
                if (btn) {
                    btn.classList.remove("modal-btn-focused");
                }
            });
        };

        // Store cleanup function for access from other calls
        this._cleanupModalListeners = cleanupModalListeners;

        // Handle keyboard events for modal
        modalKeyHandler = e => {
            if (modalButtons.length === 0) return; // Guard clause

            switch (e.key) {
                case "ArrowDown":
                    e.preventDefault();
                    e.stopPropagation();
                    // Move to next button (Cancel)
                    modalButtons[currentModalFocusIndex].classList.remove("modal-btn-focused");
                    currentModalFocusIndex = (currentModalFocusIndex + 1) % modalButtons.length;
                    modalButtons[currentModalFocusIndex].focus();
                    modalButtons[currentModalFocusIndex].classList.add("modal-btn-focused");
                    break;
                case "ArrowUp":
                    e.preventDefault();
                    e.stopPropagation();
                    // Move to previous button (Confirm)
                    modalButtons[currentModalFocusIndex].classList.remove("modal-btn-focused");
                    currentModalFocusIndex =
                        (currentModalFocusIndex - 1 + modalButtons.length) % modalButtons.length;
                    modalButtons[currentModalFocusIndex].focus();
                    modalButtons[currentModalFocusIndex].classList.add("modal-btn-focused");
                    break;
                case "Enter":
                    e.preventDefault();
                    e.stopPropagation();
                    // Trigger click on currently focused button
                    modalButtons[currentModalFocusIndex].click();
                    break;
                case "Escape":
                    e.preventDefault();
                    e.stopPropagation();
                    // Close modal
                    modalContainer.style.display = "none";
                    break;
            }
        };

        // Add keyboard handlers to each button AND the modal container
        modalButtons.forEach(btn => {
            btn.addEventListener("keydown", modalKeyHandler);
        });
        modalContainer.addEventListener("keydown", modalKeyHandler);

        // Add focus handlers with proper tracking for cleanup
        modalButtons.forEach(btn => {
            const focusHandler = () => {
                const index = modalButtons.indexOf(btn);
                if (index >= 0) {
                    currentModalFocusIndex = index;
                    modalButtons.forEach(b => b.classList.remove("modal-btn-focused"));
                    btn.classList.add("modal-btn-focused");
                }
            };
            btn.addEventListener("focus", focusHandler);
            focusHandlerMap.set(btn, focusHandler); // Store for cleanup
        });

        // Auto-focus the Confirm button when modal opens
        setTimeout(() => {
            confirmationButton.focus();
            confirmationButton.classList.add("modal-btn-focused");
        }, 150);

        // Setup onclick handlers with proper cleanup on close
        confirmationButton.onclick = () => {
            cleanupModalListeners();
            modalContainer.style.display = "none";
            onclick(this.activity);
        };

        cancelButton.onclick = () => {
            cleanupModalListeners();
            modalContainer.style.display = "none";
        };
    }

    /**
     * Renders the load icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the load icon.
     * @returns {void}
     */
    renderLoadIcon(onclick) {
        const loadIcon = docById("load");

        loadIcon.onclick = () => {
            onclick(this.activity);
        };
    }

    renderThemeSelectIcon(themeBox, themes) {
        const icon = docById("themeSelectIcon");
        if (!icon) return;

        const updateThemeIcon = theme => {
            const option = docById(theme);
            if (!option) return;

            icon.textContent = "";
            Array.from(option.childNodes).forEach(node => icon.appendChild(node.cloneNode(true)));
        };

        const updateThemeOptions = () => {
            themes.forEach(theme => {
                const option = docById(theme);
                if (!option) return;

                const listItem = option.parentElement;
                if (listItem) {
                    listItem.style.display = theme === themeBox._theme ? "none" : "";
                }
            });
        };

        themes.forEach(theme => {
            const option = docById(theme);
            if (!option) return;

            if (themeBox._theme === theme || safeStorageGet("themePreference") === theme) {
                updateThemeIcon(theme);
            }

            option.onclick = () => {
                themeBox[`${theme}_onclick`](this.activity);
                updateThemeIcon(theme);
                updateThemeOptions();
                $j(icon).dropdown("close");
            };
        });

        updateThemeOptions();
        icon.onclick = updateThemeOptions;
    }

    /**
     * Renders the wrap icon.
     *
     * @public
     * @returns {void}
     */
    renderWrapIcon() {
        const wrapIcon = docById("wrapTurtle");
        let wrapButtonTooltipData = _("Turtle Wrap Off");

        wrapIcon.setAttribute("data-tooltip", wrapButtonTooltipData);
        wrapIcon.setAttribute("aria-label", wrapButtonTooltipData);
        $j(".tooltipped").tooltip({
            html: true,
            delay: 100
        });

        wrapIcon.onclick = () => {
            WRAP = !WRAP;
            if (WRAP) {
                wrapButtonTooltipData = _("Turtle Wrap Off");
                this.activity.textMsg(_("Turtle Wrap On"), 3000);
                this.activity.helpfulWheelItems.forEach(ele => {
                    if (ele.label === "Turtle Wrap Off") {
                        ele.display = true;
                    } else if (ele.label === "Turtle Wrap On") {
                        ele.display = false;
                    }
                });
            } else {
                wrapButtonTooltipData = _("Turtle Wrap On");
                this.activity.textMsg(_("Turtle Wrap Off"), 3000);
                this.activity.helpfulWheelItems.forEach(ele => {
                    if (ele.label === "Turtle Wrap Off") {
                        ele.display = false;
                    } else if (ele.label === "Turtle Wrap On") {
                        ele.display = true;
                    }
                });
            }

            wrapIcon.setAttribute("data-tooltip", wrapButtonTooltipData);
            wrapIcon.setAttribute("aria-label", wrapButtonTooltipData);
            $j(".tooltipped").tooltip({
                html: true,
                delay: 100
            });
        };
    }

    /**
     * Toggles the turtle wrap functionality.
     *
     * @public
     * @param  {Object} activity - The activity object containing details of the current activity.
     * @returns {void}
     */
    changeWrap(activity) {
        const wrapIcon = docById("wrapTurtle");
        let wrapButtonTooltipData = "";

        WRAP = !WRAP;
        if (WRAP) {
            wrapButtonTooltipData = _("Turtle Wrap Off");
            activity.textMsg(_("Turtle Wrap On"), 3000);
            activity.helpfulWheelItems.forEach(ele => {
                if (ele.label === "Turtle Wrap Off") {
                    ele.display = true;
                } else if (ele.label === "Turtle Wrap On") {
                    ele.display = false;
                }
            });
        } else {
            wrapButtonTooltipData = _("Turtle Wrap On");
            activity.textMsg(_("Turtle Wrap Off"), 3000);
            activity.helpfulWheelItems.forEach(ele => {
                if (ele.label === "Turtle Wrap Off") {
                    ele.display = false;
                } else if (ele.label === "Turtle Wrap On") {
                    ele.display = true;
                }
            });
        }

        wrapIcon.setAttribute("data-tooltip", wrapButtonTooltipData);
        $j(".tooltipped").tooltip({
            html: true,
            delay: 100
        });

        activity.closeHelpfulWheel();
    }

    /**
     * Renders the save icons based on the provided onclick handlers.
     *
     * @public
     * @param  {Function} html_onclick - The onclick handler for HTML.
     * @param  {Function} midi_onclick - The onclick handler for MIDI.
     * @param  {Function} doSVG_onclick - The onclick handler for SVG.
     * @param  {Function} svg_onclick - The onclick handler for SVG.
     * @param  {Function} png_onclick - The onclick handler for PNG.
     * @param  {Function} wave_onclick - The onclick handler for Wave.
     * @param  {Function} ly_onclick - The onclick handler for LY.
     * @param  {Function} abc_onclick - The onclick handler for ABC.
     * @param  {Function} mxml_onclick - The onclick handler for MXML.
     * @param  {Function} blockartworksvg_onclick - The onclick handler for Block Artwork SVG.
     * @returns {void}
     */
    renderSaveIcons(
        html_onclick,
        doSVG_onclick,
        svg_onclick,
        midi_onclick,
        png_onclick,
        wave_onclick,
        ly_onclick,
        abc_onclick,
        mxml_onclick,
        blockartworksvg_onclick,
        blockartworkpng_onclick
    ) {
        const saveButton = docById("saveButton");
        const saveButtonAdvanced = docById("saveButtonAdvanced");
        if (this.activity.beginnerMode) {
            if (this.language === "ja") {
                saveButton.onclick = () => {
                    html_onclick(this.activity);
                };
            } else {
                saveButton.style.display = "block";
                saveButtonAdvanced.style.display = "none";
                saveButton.onclick = () => {
                    const saveHTML = docById("save-html-beg");
                    saveHTML.onclick = () => {
                        html_onclick(this.activity);
                    };

                    const savePNG = docById("save-png-beg");
                    const svgData = doSVG_onclick(
                        this.activity.canvas,
                        this.activity.logo,
                        this.activity.turtles,
                        this.activity.canvas.width / this.activity.turtleBlocksScale,
                        this.activity.canvas.height / this.activity.turtleBlocksScale,
                        1.0
                    );

                    if (svgData === "") {
                        savePNG.disabled = true;
                        savePNG.className = "grey-text inactiveLink";
                    } else {
                        savePNG.disabled = false;
                        savePNG.className = "";
                        savePNG.onclick = () => {
                            png_onclick(this.activity);
                        };
                    }
                };
            }
        } else {
            saveButton.style.display = "none";
            saveButtonAdvanced.style.display = "block";
            saveButtonAdvanced.onclick = () => {
                const saveHTML = docById("save-html");
                //console.debug(saveHTML);

                saveHTML.onclick = () => {
                    html_onclick(this.activity);
                };
                const saveSVG = docById("save-svg");
                const savePNG = docById("save-png");
                const svgData = doSVG_onclick(
                    this.activity.canvas,
                    this.activity.logo,
                    this.activity.turtles,
                    this.activity.canvas.width / this.activity.turtleBlocksScale,
                    this.activity.canvas.height / this.activity.turtleBlocksScale,
                    1.0
                );

                // if there is no mouse artwork to save then grey out
                if (svgData === "") {
                    saveSVG.disabled = true;
                    savePNG.disabled = true;
                    saveSVG.className = "grey-text inactiveLink";
                    savePNG.className = "grey-text inactiveLink";
                } else {
                    saveSVG.disabled = false;
                    savePNG.disabled = false;
                    saveSVG.className = "";
                    savePNG.className = "";

                    saveSVG.onclick = () => {
                        svg_onclick(this.activity);
                    };

                    savePNG.onclick = () => {
                        png_onclick(this.activity);
                    };
                }

                if (_THIS_IS_MUSIC_BLOCKS_) {
                    const saveMIDI = docById("save-midi");
                    saveMIDI.onclick = () => {
                        midi_onclick(this.activity);
                    };

                    const saveWAV = docById("save-wav");
                    saveWAV.onclick = () => {
                        wave_onclick(this.activity);
                    };

                    const saveLY = docById("save-ly");
                    saveLY.onclick = () => {
                        ly_onclick(this.activity);
                    };
                    const saveABC = docById("save-abc");
                    saveABC.onclick = () => {
                        abc_onclick(this.activity);
                    };
                    const saveMXML = docById("save-mxml");
                    saveMXML.onclick = () => {
                        mxml_onclick(this.activity);
                    };
                }
                const saveArtworkSVG = docById("save-blockartwork-svg");
                saveArtworkSVG.onclick = () => {
                    blockartworksvg_onclick(this.activity);
                };
                const saveArtworkPNG = docById("save-blockartwork-png");
                saveArtworkPNG.onclick = () => {
                    blockartworkpng_onclick(this.activity);
                };
            };
        }
    }

    /**
     * Renders Record button style
     *
     * @public
     * @param {Function} rec_onclick
     * @returns {void}
     */
    updateRecordButton(rec_onclick) {
        const Record = docById("record");
        const RecordDropdownArrow = docById("recordDropdownArrow");
        const browser =
            typeof fnBrowserDetect === "function"
                ? fnBrowserDetect()
                : typeof window !== "undefined" && typeof window.fnBrowserDetect === "function"
                  ? window.fnBrowserDetect()
                  : "unknown";
        const hideIn = ["firefox", "safari"];

        this._cleanupRecordDropdownListeners();

        if (hideIn.includes(browser)) {
            Record.classList.add("hide");
            if (RecordDropdownArrow) RecordDropdownArrow.classList.add("hide");
            return;
        }

        if (!Record) {
            return;
        }

        // Check beginner mode before showing buttons
        if (!this.activity.beginnerMode) {
            Record.classList.remove("hide");
            Record.style.display = "block";
        }

        // Remove any existing onclick handler
        Record.onclick = null;

        // Set the onclick handler
        Record.onclick = function () {
            const savedMode = safeStorageGet("musicBlocksRecordMode") || "screen";
            rec_onclick();
        };

        if (RecordDropdownArrow) {
            // Check beginner mode before showing buttons
            if (!this.activity.beginnerMode) {
                RecordDropdownArrow.classList.remove("hide");
                RecordDropdownArrow.style.display = "block";
            }
            RecordDropdownArrow.textContent = "";
            const arrowIcon = document.createElement("i");
            arrowIcon.className = "material-icons main";
            arrowIcon.style.fontSize = "28px";
            arrowIcon.textContent = "arrow_drop_down";
            RecordDropdownArrow.appendChild(arrowIcon);

            // Create handler function for arrow click
            const arrowClickHandler = () => {
                setTimeout(() => {
                    const dropdown = docById("recorddropdown");
                    const arrowIcon = RecordDropdownArrow.querySelector("i");
                    if (
                        dropdown &&
                        dropdown.style.display !== "none" &&
                        dropdown.offsetParent !== null
                    ) {
                        arrowIcon.textContent = "arrow_drop_up";
                    } else {
                        arrowIcon.textContent = "arrow_drop_down";
                    }
                }, 50);
            };

            this._recordDropdownArrowElement = RecordDropdownArrow;
            this._recordDropdownArrowClickHandler = arrowClickHandler;
            RecordDropdownArrow.addEventListener("click", arrowClickHandler);

            // Reset arrow when clicking outside (close dropdown)
            const outsideClickHandler = e => {
                const dropdown = docById("recorddropdown");
                const arrowIcon = RecordDropdownArrow.querySelector("i");

                if (!arrowIcon || !dropdown) {
                    return;
                }

                if (!RecordDropdownArrow.contains(e.target) && !dropdown.contains(e.target)) {
                    arrowIcon.textContent = "arrow_drop_down";
                }
            };

            this._recordDropdownOutsideClickHandler = outsideClickHandler;
            document.addEventListener("click", outsideClickHandler);
        }

        // Set up click handlers for dropdown options
        const recordWithMenus = docById("record-with-menus");
        const recordCanvasOnly = docById("record-canvas-only");

        // Function to update highlighting based on current mode
        const updateModeHighlight = () => {
            const currentMode = safeStorageGet("musicBlocksRecordMode") || "screen";

            // Remove highlight from both
            if (recordWithMenus) {
                recordWithMenus.style.backgroundColor = "";
                recordWithMenus.style.fontWeight = "";
            }
            if (recordCanvasOnly) {
                recordCanvasOnly.style.backgroundColor = "";
                recordCanvasOnly.style.fontWeight = "";
            }

            // Add highlight to current mode
            if (currentMode === "screen" && recordWithMenus) {
                recordWithMenus.style.backgroundColor = "#e3f2fd";
                recordWithMenus.style.fontWeight = "bold";
            } else if (currentMode === "canvas" && recordCanvasOnly) {
                recordCanvasOnly.style.backgroundColor = "#e3f2fd";
                recordCanvasOnly.style.fontWeight = "bold";
            }
        };

        // Initialize highlighting on page load
        updateModeHighlight();

        if (recordWithMenus) {
            recordWithMenus.onclick = e => {
                e.preventDefault();
                safeStorageSet("musicBlocksRecordMode", "screen");
                updateModeHighlight();
                // Reset arrow after selection
                const arrowIcon = RecordDropdownArrow.querySelector("i");
                if (arrowIcon) arrowIcon.textContent = "arrow_drop_down";
            };
        }

        if (recordCanvasOnly) {
            recordCanvasOnly.onclick = e => {
                e.preventDefault();
                safeStorageSet("musicBlocksRecordMode", "canvas");
                if (typeof this.activity.releaseSharedDisplayStream === "function") {
                    this.activity.releaseSharedDisplayStream();
                }
                updateModeHighlight();

                // Reset arrow after selection
                const arrowIcon = RecordDropdownArrow.querySelector("i");
                if (arrowIcon) arrowIcon.textContent = "arrow_drop_down";
            };
        }
    }

    /**
     * @public
     * @param  {Object} planet
     * @param  {Function} onclick
     * @returns {void}
     */
    renderPlanetIcon(planet, onclick) {
        const planetIcon = docById("planetIcon");
        const planetIconDisabled = docById("planetIconDisabled");
        if (planet) {
            planetIcon.onclick = () => {
                docById("toolbars").style.display = "none";
                docById("wheelDiv").style.display = "none";
                docById("contextWheelDiv").style.display = "none";
                onclick(this.activity);
            };
        } else {
            planetIcon.style.display = "none";
            planetIconDisabled.style.display = "block";
        }
    }

    /**
     * @public
     * @param {Function} onclick
     * @returns {void}
     */
    renderMenuIcon(onclick) {
        const menuIcon = docById("menu");
        const toggleAuxBtn = docById("toggleAuxBtn");
        const auxToolbar = docById("aux-toolbar");

        toggleAuxBtn.onclick = () => {
            const searchBar = docById("search");
            searchBar.classList.toggle("open");
            if (auxToolbar.style.display === "" || auxToolbar.style.display === "none") {
                onclick(this.activity, false);
                auxToolbar.style.display = "block";
                menuIcon.textContent = "more_vert";
                this._setAuxToolbarButtonState(true);
            } else {
                onclick(this.activity, true);
                auxToolbar.style.display = "none";
                menuIcon.textContent = "menu";
                this._setAuxToolbarButtonState(false);
                docById("chooseKeyDiv").style.display = "none";
                docById("movable").style.display = "none";
            }
            this.syncToolbarHeight();

            if (window.widgetWindows && typeof window.widgetWindows._handleResize === "function") {
                window.widgetWindows._handleResize();
            }
        };
    }

    /**
     * @public
     * @param {Function} onclick
     * @returns {void}
     */
    renderRunSlowlyIcon(onclick) {
        const runSlowlyIcon = docById("runSlowlyIcon");
        if (this.activity.beginnerMode && this.language === "ja") {
            runSlowlyIcon.style.display = "none";
        }

        runSlowlyIcon.onclick = () => {
            onclick(this.activity);
            docById("stop").style.color = this.stopIconColorWhenPlaying;
        };
    }

    /**
     * Renders the help icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the help icon.
     * @returns {void}
     */
    renderHelpIcon(onclick, shortcutsOnclick) {
        const helpIcon = docById("helpIcon");
        const helpGuideItem = docById("helpGuideItem");
        const shortcutsGuideItem = docById("shortcutsGuideItem");
        const practiceLessonsItem = docById("practiceLessonsItem");
        const explorerJournalItem = docById("explorerJournalItem");
        const gitTutorialItem = docById("gitTutorialItem");
        const hasDropdownMenu =
            !!helpGuideItem ||
            !!shortcutsGuideItem ||
            !!practiceLessonsItem ||
            !!explorerJournalItem ||
            !!gitTutorialItem;

        const closeHelpDropdown = () => {
            if (helpIcon) {
                $j(helpIcon).dropdown("close");
            }
        };

        if (helpGuideItem) {
            helpGuideItem.onclick = event => {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                closeHelpDropdown();
                onclick(this.activity);
            };
        }

        if (shortcutsGuideItem) {
            shortcutsGuideItem.onclick = event => {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                closeHelpDropdown();
                if (shortcutsOnclick) {
                    shortcutsOnclick(this.activity);
                }
            };
        }

        if (practiceLessonsItem) {
            practiceLessonsItem.onclick = event => {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                closeHelpDropdown();
                if (typeof window.startPracticeMode === "function") {
                    window.startPracticeMode();
                }
            };
        }

        if (explorerJournalItem) {
            explorerJournalItem.onclick = event => {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                closeHelpDropdown();
                if (typeof window.openExplorerJournal === "function") {
                    window.openExplorerJournal();
                }
            };
        }

        if (gitTutorialItem) {
            gitTutorialItem.onclick = event => {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                closeHelpDropdown();
                if (typeof GitTutorial !== "undefined" && typeof GitTutorial.open === "function") {
                    GitTutorial.open(this.activity);
                }
            };
        }

        if (helpIcon) {
            helpIcon.onclick = hasDropdownMenu
                ? null
                : () => {
                      onclick(this.activity);
                  };
        }
    }

    /**
     * Renders the mode changes with the provided onclick handler.
     *
     * @public
     * @param  {Function} rec_onclick - The onclick handler for the record icon.
     * @param  {Function} analytics_onclick - The onclick handler for the analytics icon.
     * @param  {Function} openPlugin_onclick - The onclick handler for the open plugin icon.
     * @param  {Function} delPlugin_onclick - The onclick handler for the delete plugin icon.
     * @param  {Function} setScroller - The function to set the scroller.
     * @returns {void}
     */
    renderModeSelectIcon(
        onclick,
        rec_onclick,
        analytics_onclick,
        openPlugin_onclick,
        delPlugin_onclick,
        setScroller
    ) {
        const begIcon = docById("beginnerMode");
        const advIcon = docById("advancedMode");

        // Update UI based on current mode
        const updateUIForMode = () => {
            begIcon.style.display = this.activity.beginnerMode ? "none" : "block";
            advIcon.style.display = this.activity.beginnerMode ? "block" : "none";

            // Update record button
            const recordButton = docById("record");
            const recordDropdownArrow = docById("recordDropdownArrow");
            const recordDropdown = docById("recorddropdown");
            if (recordButton) {
                if (!this.activity.beginnerMode) {
                    recordButton.style.display = "block";
                    if (recordButton.classList) recordButton.classList.remove("hide");
                    if (recordDropdownArrow) {
                        recordDropdownArrow.style.display = "block";
                        if (recordDropdownArrow.classList)
                            recordDropdownArrow.classList.remove("hide");
                    }
                    if (recordDropdown) {
                        if (recordDropdown.classList) recordDropdown.classList.remove("hide");
                        // Let Materialize handle the display, don't force it
                    }
                    this.updateRecordButton(rec_onclick);
                } else {
                    recordButton.style.display = "none";
                    if (recordButton.classList) recordButton.classList.add("hide");
                    if (recordDropdownArrow) {
                        recordDropdownArrow.style.display = "none";
                        if (recordDropdownArrow.classList)
                            recordDropdownArrow.classList.add("hide");
                    }
                    if (recordDropdown) {
                        recordDropdown.style.display = "none";
                        if (recordDropdown.classList) recordDropdown.classList.add("hide");
                    }
                }
            }

            if (!this.activity.beginnerMode) {
                // Display Stats
                const displayStatsIcon = docById("displayStatsIcon");
                if (displayStatsIcon) {
                    displayStatsIcon.style.display = "block";
                    displayStatsIcon.onclick = () => analytics_onclick(this.activity);
                }

                // Load Plugin
                const loadPluginIcon = docById("loadPluginIcon");
                if (loadPluginIcon) {
                    loadPluginIcon.style.display = "block";
                    loadPluginIcon.onclick = () => openPlugin_onclick(this.activity);
                }

                // Delete Plugin
                const delPluginIcon = docById("delPluginIcon");
                if (delPluginIcon) {
                    delPluginIcon.style.display = "block";
                    delPluginIcon.onclick = () => delPlugin_onclick(this.activity);
                }

                // Horizontal Scroll - sync icon state with current scroll setting
                const enableHorizScrollIcon = docById("enableHorizScrollIcon");
                const disableHorizScrollIcon = docById("disableHorizScrollIcon");

                if (enableHorizScrollIcon && disableHorizScrollIcon) {
                    // Show correct icon based on current scroll state
                    if (this.activity.scrollBlockContainer) {
                        enableHorizScrollIcon.style.display = "none";
                        disableHorizScrollIcon.style.display = "block";
                    } else {
                        enableHorizScrollIcon.style.display = "block";
                        disableHorizScrollIcon.style.display = "none";
                    }
                    enableHorizScrollIcon.onclick = () => {
                        setScroller(this.activity);
                    };
                    disableHorizScrollIcon.onclick = () => {
                        setScroller(this.activity);
                    };
                }

                // JavaScript Toggle
                const toggleJavaScriptIcon = docById("toggleJavaScriptIcon");
                if (toggleJavaScriptIcon) {
                    toggleJavaScriptIcon.style.display = "block";
                }

                // Code Map Toggle
                const codeMapIcon = docById("codeMapIcon");
                if (codeMapIcon) {
                    codeMapIcon.style.display = "block";
                }

                // Update helpful wheel items visibility for advanced mode
                if (this.activity.helpfulWheelItems) {
                    this.activity.helpfulWheelItems.forEach(item => {
                        if (item.label === "Enable horizontal scrolling") {
                            item.display = true;
                        }
                    });
                }
            } else {
                // Hide all advanced icons in beginner mode
                const advancedIcons = [
                    "displayStatsIcon",
                    "loadPluginIcon",
                    "delPluginIcon",
                    "enableHorizScrollIcon",
                    "disableHorizScrollIcon",
                    "toggleJavaScriptIcon",
                    "codeMapIcon"
                ];

                advancedIcons.forEach(iconId => {
                    const icon = docById(iconId);
                    if (icon) {
                        icon.style.display = "none";
                    }
                });

                // Update helpful wheel items visibility for beginner mode
                if (this.activity.helpfulWheelItems) {
                    this.activity.helpfulWheelItems.forEach(item => {
                        if (item.label === "Enable horizontal scrolling") {
                            item.display = false;
                        }
                    });
                }
            }

            // Update save buttons
            const saveButton = docById("saveButton");
            const saveButtonAdvanced = docById("saveButtonAdvanced");
            if (saveButton)
                saveButton.style.display = this.activity.beginnerMode ? "block" : "none";
            if (saveButtonAdvanced)
                saveButtonAdvanced.style.display = this.activity.beginnerMode ? "none" : "block";
            this.activity.toolbar.renderSaveIcons(
                this.activity.save.saveHTML.bind(this.activity.save),
                doSVG,
                this.activity.save.saveSVG.bind(this.activity.save),
                this.activity.save.saveMIDI.bind(this.activity.save),
                this.activity.save.savePNG.bind(this.activity.save),
                this.activity.save.saveWAV.bind(this.activity.save),
                this.activity.save.saveLilypond.bind(this.activity.save),
                this.activity.save.saveAbc.bind(this.activity.save),
                this.activity.save.saveMxml.bind(this.activity.save),
                this.activity.save.saveBlockArtwork.bind(this.activity.save),
                this.activity.save.saveBlockArtworkPNG.bind(this.activity.save)
            );
        };

        // Handle mode switching
        const handleModeSwitch = event => {
            this.activity.beginnerMode = !this.activity.beginnerMode;

            try {
                safeStorageSet("beginnerMode", this.activity.beginnerMode.toString());
            } catch (e) {
                console.error(e);
            }

            // Disable horizontal scrolling when switching to beginner mode
            if (this.activity.beginnerMode && this.activity.scrollBlockContainer) {
                setScroller(this.activity);
            }

            updateUIForMode();

            // Reinitialize tooltips after mode switch
            if (!this.tooltipsDisabled) {
                $j(".tooltipped").tooltip({
                    html: true,
                    delay: 100
                });
            }

            // Reinitialize dropdowns
            const restoreWidgetFocus = () => {
                const focusedWindow = window.widgetWindows?.focused;
                if (focusedWindow?.takeFocus) {
                    focusedWindow.takeFocus();
                    return;
                }

                const helpWindow = window.widgetWindows?.openWindows?.help;
                if (helpWindow?.takeFocus) {
                    helpWindow.takeFocus();
                    return;
                }

                const shortcutsWindow = window.widgetWindows?.openWindows?.["keyboard-shortcuts"];
                if (shortcutsWindow?.takeFocus) {
                    shortcutsWindow.takeFocus();
                }
            };

            $j(".materialize-iso, .dropdown-trigger").dropdown({
                constrainWidth: false,
                hover: false,
                belowOrigin: true,
                onCloseEnd: restoreWidgetFocus
            });

            if (onclick) {
                onclick(this.activity);
            }

            if (this.activity.palettes?.updatePalettes) {
                this.activity.palettes.updatePalettes();
            }

            if (this.activity.refreshCanvas) {
                this.activity.refreshCanvas();
            }
        };

        begIcon.onclick = null;
        advIcon.onclick = null;

        begIcon.onclick = handleModeSwitch;
        advIcon.onclick = handleModeSwitch;

        updateUIForMode();
    }

    /**
     * Renders the run step-by-step icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the run step-by-step icon.
     * @returns {void}
     */
    renderRunStepIcon(onclick) {
        const runStepByStepIcon = docById("runStepByStepIcon");
        if (this.activity.beginnerMode && this.language === "ja") {
            runStepByStepIcon.style.display = "none";
        }

        runStepByStepIcon.onclick = () => {
            onclick(this.activity);
        };
    }

    /**
     * Renders the merge icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the merge icon.
     * @returns {void}
     */
    renderMergeIcon(onclick) {
        const mergeWithCurrentIcon = docById("mergeWithCurrentIcon");

        mergeWithCurrentIcon.onclick = () => {
            onclick(this.activity);
        };
    }

    /**
     * Renders the restore icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the restore icon.
     * @returns {void}
     */
    renderRestoreIcon(onclick) {
        const restoreIcon = docById("restoreIcon");

        restoreIcon.onclick = () => {
            onclick(this.activity);
        };
    }

    /**
     * Renders the keyboard shortcuts icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the keyboard shortcuts icon.
     * @returns {void}
     */
    renderKeyboardShortcutsIcon(onclick) {
        const keyboardShortcutsIcon = docById("keyboardShortcutsIcon");

        if (!keyboardShortcutsIcon) {
            return;
        }

        keyboardShortcutsIcon.onclick = () => {
            onclick(this.activity);
        };
    }

    /**
     * Renders the choose key icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the choose key icon.
     * @returns {void}
     */
    renderChooseKeyIcon(onclick) {
        if (_THIS_IS_MUSIC_BLOCKS_) {
            const chooseKeyIcon = docById("chooseKeyIcon");
            docById("chooseKeyDiv").style.display = "none";
            chooseKeyIcon.onclick = () => {
                onclick(this.activity);
            };
        }
    }

    /**
     * Renders the JavaScript icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the JavaScript icon.
     * @returns {void}
     */
    renderJavaScriptIcon(onclick) {
        docById("toggleJavaScriptIcon").onclick = () => onclick(this.activity);
    }

    /**
     * Renders the Code Map icon with the provided onclick handler.
     *
     * @public
     * @param {Function} onclick - The onclick handler for the Code Map icon.
     * @returns {void}
     */
    renderCodeMapIcon(onclick) {
        const icon = docById("codeMapIcon");
        if (icon) {
            icon.onclick = () => onclick(this.activity);
        }
    }

    /**
     * Renders the language select icon with the provided languageBox object.
     *
     * @public
     * @param  {Object} languageBox - The languageBox object containing language options.
     * @returns {void}
     */
    renderLanguageSelectIcon(languageBox) {
        const languageSelectIcon = docById("languageSelectIcon");
        const languages = [
            "enUS",
            "enUK",
            "es",
            "pt",
            "fr",
            "it",
            "de",
            "ja",
            "kana",
            "ko",
            "zhCN",
            "th",
            "ayc",
            "quz",
            "gug",
            "hi",
            "ta",
            "te",
            "ibo",
            "tr",
            "az",
            "ar",
            "bn",
            "ur",
            "he"
        ];

        /**
         * Updates the selected-language class to highlight the currently selected language.
         * @param {string} selectedLang - The language code to highlight.
         */
        const updateSelectedLanguageHighlight = selectedLang => {
            // Remove existing selection from all language items
            languages.forEach(lang => {
                const langElem = docById(lang);
                if (langElem) {
                    langElem.classList.remove("selected-language");
                }
            });

            // Handle special cases for language preference storage values and browser language codes
            let langToHighlight = selectedLang;

            // Map browser language codes to dropdown IDs
            const browserLangMap = {
                "en-US": "enUS",
                "en-GB": "enUK",
                "en-UK": "enUK",
                "zh-CN": "zhCN",
                "zh": "zhCN"
            };

            // Check if it's a browser language code that needs mapping
            if (selectedLang && browserLangMap[selectedLang]) {
                langToHighlight = browserLangMap[selectedLang];
            }

            // Handle Japanese variants (ja-kanji, ja-kana stored vs ja/kana displayed)
            if (selectedLang && selectedLang.startsWith("ja")) {
                if (selectedLang === "ja-kana" || safeStorageGet("kanaPreference") === "kana") {
                    langToHighlight = "kana";
                } else {
                    langToHighlight = "ja";
                }
            }

            // Handle zh_CN to zhCN mapping (stored preference format)
            if (selectedLang === "zh_CN") {
                langToHighlight = "zhCN";
            }

            // Fallback: if language starts with "en" but not mapped, default to enUS
            if (
                selectedLang &&
                selectedLang.startsWith("en") &&
                !languages.includes(langToHighlight)
            ) {
                langToHighlight = "enUS";
            }

            const selectedElem = docById(langToHighlight);
            if (selectedElem) {
                selectedElem.classList.add("selected-language");
            }
        };

        languageSelectIcon.onclick = () => {
            // Get current language preference
            const currentLang = safeStorageGet("languagePreference") || navigator.language;

            // Highlight the currently selected language
            updateSelectedLanguageHighlight(currentLang);

            // Set up click handlers for each language
            languages.forEach(lang => {
                const langElem = docById(lang);
                if (!langElem) {
                    console.warn(`No entry for "${lang}" in #languagedropdown`);
                    return;
                }

                langElem.onclick = () => {
                    // Update highlight to newly selected language
                    updateSelectedLanguageHighlight(lang);

                    // Call the original language change handler
                    languageBox[`${lang}_onclick`](this.activity);
                };
            });
        };
    }

    /**
     * @public
     * @param  {Object} jquery
     * @returns {void}
     */
    disableTooltips = jquery => {
        jquery(".tooltipped").tooltip("remove");
        this.tooltipsDisabled = true;
    };

    /**
     * @public
     * @param {Function} onclick
     * @returns {void}
     */
    /**
     * Sets up keyboard navigation for the toolbar.
     * Allows users to navigate toolbar buttons using arrow keys (left/right),
     * activate buttons with Enter, and provides visual feedback for focused buttons.
     *
     * @public
     * @returns {void}
     */
    setupKeyboardNavigation() {
        const toolbars = docById("toolbars");
        if (!toolbars) return;

        toolbars.setAttribute("tabindex", "0");

        // STATE MANAGEMENT
        let currentFocusIndex = -1;
        let buttons = { mainButtons: [], auxButtons: [], allButtons: [] };

        // BUTTON SELECTION
        /**
         * Gets all navigable buttons from both main and auxiliary toolbars
         * @returns {{mainButtons: HTMLElement[], auxButtons: HTMLElement[], allButtons: HTMLElement[]}}
         */
        const getNavigableButtons = () => {
            // Main toolbar button selectors
            const mainSelectors =
                "#undoButton, #redoButton, #play, #stop, #record, #recordDropdownArrow, " +
                "#gitProjectBtn, #newFile, #load, #saveButton, #saveButtonAdvanced, " +
                "#planetIcon, #FullScreen, #helpIcon, #installButton, #toggleAuxBtn";

            // Aux toolbar button selectors (Option A: Playback & Inspection, Workspace & Tools, Preferences & Modes)
            const auxSelectors =
                "#runSlowlyIcon, #runStepByStepIcon, #displayStatsIcon, #toggleJavaScriptIcon, #codeMapIcon, " +
                "#wrapTurtle, #enableHorizScrollIcon, #disableHorizScrollIcon, #restoreIcon, " +
                "#chooseKeyIcon, #mergeWithCurrentIcon, #loadPluginIcon, #delPluginIcon, " +
                "#beginnerMode, #advancedMode, #themeSelectIcon, #languageSelectIcon";

            const isVisible = btn => {
                const style = window.getComputedStyle(btn);
                // Undo and redo stay in the toolbar when disabled, but arrow-key
                // navigation skips them until there is history to move through.
                if (btn.getAttribute("aria-disabled") === "true") return false;
                return style.display !== "none" && style.visibility !== "hidden";
            };

            const mainButtons = Array.from(toolbars.querySelectorAll(mainSelectors)).filter(
                isVisible
            );

            let auxButtons = [];
            const auxToolbar = docById("aux-toolbar");
            if (auxToolbar && auxToolbar.style.display !== "none") {
                auxButtons = Array.from(auxToolbar.querySelectorAll(auxSelectors)).filter(
                    isVisible
                );
            }

            return { mainButtons, auxButtons, allButtons: [...mainButtons, ...auxButtons] };
        };

        /**
         * Updates the buttons list and attaches click handlers for mouse support
         */
        const updateButtonsList = () => {
            buttons = getNavigableButtons();

            // Add click handlers for mouse support - clicking a button sets keyboard focus
            buttons.allButtons.forEach(btn => {
                makeKeyboardAccessible(btn, undefined, activateFocusedButton);

                // Avoid adding duplicate listeners
                if (!btn.hasAttribute("data-kb-nav-listener")) {
                    btn.setAttribute("data-kb-nav-listener", "true");
                    btn.addEventListener("focus", () => {
                        const focusedIndex = buttons.allButtons.indexOf(btn);
                        if (focusedIndex < 0) return;

                        currentFocusIndex = focusedIndex;
                        clearFocus();
                        btn.classList.add("toolbar-btn-focused");
                    });
                    btn.addEventListener("click", () => {
                        // Check if this is a mode toggle button
                        const isModeToggle = btn.id === "beginnerMode" || btn.id === "advancedMode";

                        if (isModeToggle) {
                            // After mode switch, refocus on the new mode button
                            setTimeout(() => {
                                updateButtonsList();
                                // Find the new mode button (it will be the opposite one)
                                const newModeBtn =
                                    docById("beginnerMode") || docById("advancedMode");
                                if (newModeBtn) {
                                    const newIndex = buttons.allButtons.indexOf(newModeBtn);
                                    if (newIndex >= 0) {
                                        setFocus(newIndex);
                                    }
                                }
                            }, 100);
                        } else {
                            currentFocusIndex = buttons.allButtons.indexOf(btn);
                            clearFocus();
                            setFocus(currentFocusIndex);
                        }
                    });
                }
            });

            // Clamp currentFocusIndex to valid range
            if (currentFocusIndex >= buttons.allButtons.length) {
                currentFocusIndex = buttons.allButtons.length - 1;
            }
        };

        // FOCUS MANAGEMENT
        /**
         * Removes focus class from all buttons
         */
        const clearFocus = () => {
            buttons.allButtons.forEach(btn => btn.classList.remove("toolbar-btn-focused"));
        };

        /**
         * Sets focus on a specific button by index
         * @param {number} index - The index in allButtons array
         */
        const setFocus = index => {
            clearFocus();
            if (index >= 0 && index < buttons.allButtons.length) {
                currentFocusIndex = index;
                const targetButton = buttons.allButtons[currentFocusIndex];
                targetButton.classList.add("toolbar-btn-focused");
                // Also set actual DOM focus
                targetButton.focus();
            }
        };

        //  NAVIGATION HELPERS
        /**
         * Closes all open dropdown menus
         */
        const closeAllDropdowns = () => {
            // Find all open Materialize dropdowns and close them
            const openDropdowns = document.querySelectorAll(".dropdown-content");
            openDropdowns.forEach(dropdown => {
                // Materialize dropdowns use 'display: block' when open
                if (dropdown.style.display === "block" || dropdown.classList.contains("active")) {
                    dropdown.style.display = "none";
                    dropdown.classList.remove("active");
                }
            });
        };

        /**
         * Leaves toolbar keyboard navigation and returns focus to the page.
         */
        const leaveKeyboardNavigation = () => {
            closeAllDropdowns();
            clearFocus();
            currentFocusIndex = -1;

            if (
                window._focusCycleManager &&
                typeof window._focusCycleManager.exitKeyboardNavigation === "function"
            ) {
                window._focusCycleManager.exitKeyboardNavigation();
            }

            const activeElement = document.activeElement;
            if (activeElement && typeof activeElement.blur === "function") {
                activeElement.blur();
            }
            if (typeof toolbars.blur === "function") {
                toolbars.blur();
            }
        };

        /**
         * Navigates horizontally within the current toolbar (main or aux)
         * @param {number} direction - 1 for right, -1 for left
         */
        const navigateHorizontal = direction => {
            // Close any open dropdowns when navigating
            closeAllDropdowns();

            if (currentFocusIndex < 0) {
                setFocus(direction > 0 ? 0 : buttons.allButtons.length - 1);
                return;
            }

            const isOnMainToolbar = currentFocusIndex < buttons.mainButtons.length;

            if (isOnMainToolbar) {
                // Loop within main toolbar only
                const newIndex =
                    (currentFocusIndex + direction + buttons.mainButtons.length) %
                    buttons.mainButtons.length;
                setFocus(newIndex);
            } else {
                // Loop within aux toolbar only
                const auxIndex = currentFocusIndex - buttons.mainButtons.length;
                const newAuxIndex =
                    (auxIndex + direction + buttons.auxButtons.length) % buttons.auxButtons.length;
                setFocus(buttons.mainButtons.length + newAuxIndex);
            }
        };

        /**
         * Finds the button with the closest horizontal position (spatial mapping)
         * @param {HTMLElement[]} targetButtons - Array of buttons to search
         * @param {HTMLElement} currentButton - Current focused button
         * @returns {number} Index in targetButtons array
         */
        const findNearestButtonHorizontally = (targetButtons, currentButton) => {
            const currentRect = currentButton.getBoundingClientRect();
            const currentCenter = currentRect.left + currentRect.width / 2;

            let closestIndex = 0;
            let closestDistance = Infinity;

            targetButtons.forEach((btn, idx) => {
                const btnRect = btn.getBoundingClientRect();
                const btnCenter = btnRect.left + btnRect.width / 2;
                const distance = Math.abs(btnCenter - currentCenter);

                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestIndex = idx;
                }
            });

            return closestIndex;
        };

        /**
         * Navigates vertically between main and aux toolbars
         * @param {boolean} goingDown - true for down (main→aux), false for up (aux→main)
         */
        const navigateVertical = goingDown => {
            // Close any open dropdowns when navigating
            closeAllDropdowns();

            if (goingDown) {
                // From main toolbar to aux toolbar
                const isOnMainToolbar = currentFocusIndex < buttons.mainButtons.length;
                if (isOnMainToolbar && buttons.auxButtons.length > 0) {
                    const currentButton = buttons.allButtons[currentFocusIndex];
                    const nearestAuxIndex = findNearestButtonHorizontally(
                        buttons.auxButtons,
                        currentButton
                    );
                    setFocus(buttons.mainButtons.length + nearestAuxIndex);
                }
            } else {
                // From aux toolbar to main toolbar
                const isOnAuxToolbar = currentFocusIndex >= buttons.mainButtons.length;
                if (isOnAuxToolbar) {
                    const currentButton = buttons.allButtons[currentFocusIndex];
                    const nearestMainIndex = findNearestButtonHorizontally(
                        buttons.mainButtons,
                        currentButton
                    );
                    setFocus(nearestMainIndex);
                }
            }
        };

        /**
         * Activates the currently focused button and handles special cases
         */
        const activateFocusedButton = event => {
            if (currentFocusIndex < 0 || currentFocusIndex >= buttons.allButtons.length) return;

            const button = buttons.allButtons[currentFocusIndex];
            const toggleAuxBtn = docById("toggleAuxBtn");
            const isTogglingAux = button === toggleAuxBtn;

            // Check if button is a Materialize dropdown trigger or has a target
            const dropdownId = button.getAttribute("data-activates");
            // If it has a target ID, we treat it as a dropdown even if class is missing (defensive)
            const isValidDropdown = !!dropdownId;

            // Check if this is a mode toggle button
            const isModeToggle = button.id === "beginnerMode" || button.id === "advancedMode";

            if (isValidDropdown) {
                // For Materialize dropdowns, manually trigger the dropdown
                if (dropdownId) {
                    // Defensive: If class is missing, add it and re-init (Materialize depends on this class)
                    if (!button.classList.contains("dropdown-trigger")) {
                        button.classList.add("dropdown-trigger");
                        if (typeof $j !== "undefined") {
                            // Use the same options as the original initialization
                            $j(button).dropdown({
                                constrainWidth: false,
                                hover: false,
                                belowOrigin: true
                            });
                        }
                    }

                    // Trigger click to open dropdown using jQuery to ensure Materialize listeners capture it
                    if (typeof $j !== "undefined") {
                        $j(button).trigger("click");
                    } else {
                        button.click();
                    }

                    // After dropdown opens, focus first menu item
                    setTimeout(() => {
                        const dropdownMenu = docById(dropdownId);
                        if (dropdownMenu) {
                            const menuItems = Array.from(dropdownMenu.querySelectorAll("li a"));
                            if (menuItems.length > 0) {
                                // Enable keyboard navigation in dropdown
                                enableDropdownNavigation(dropdownMenu, menuItems, button);
                                // Focus first item
                                menuItems[0].focus();
                                menuItems[0].classList.add("dropdown-item-focused");
                            }
                        }
                    }, 50);
                }
            } else if (isModeToggle) {
                // Special handling for mode toggle - activate and refocus on star
                button.click();
                setTimeout(() => {
                    updateButtonsList();
                    // Find the new mode button (whichever is visible)
                    const newModeBtn = docById("beginnerMode") || docById("advancedMode");
                    if (newModeBtn) {
                        const newIndex = buttons.allButtons.indexOf(newModeBtn);
                        if (newIndex >= 0) {
                            setFocus(newIndex);
                        }
                    }
                }, 150);
            } else {
                // Trigger onclick handler (supports both direct onclick and child onclick)
                if (button.onclick) {
                    button.onclick.call(button, event);
                } else {
                    const childWithOnclick = button.querySelector('[onclick], [id="menu"]');
                    if (childWithOnclick && childWithOnclick.onclick) {
                        childWithOnclick.onclick.call(childWithOnclick, event);
                    } else {
                        button.click();
                    }
                }
            }

            // Special handling: When opening aux toolbar, auto-focus the star button
            if (isTogglingAux) {
                setTimeout(() => {
                    updateButtonsList();
                    if (buttons.auxButtons.length > 0) {
                        // Find the visible mode button (either beginnerMode or advancedMode)
                        const starBtn = docById("beginnerMode") || docById("advancedMode");
                        if (starBtn) {
                            const starIndex = buttons.allButtons.indexOf(starBtn);
                            if (starIndex >= 0) {
                                setFocus(starIndex);
                            }
                        }
                    }
                }, 100);
            }
        };

        /**
         * Enables keyboard navigation within a dropdown menu
         */
        const enableDropdownNavigation = (dropdownMenu, menuItems, triggerButton) => {
            let currentMenuIndex = 0;

            // Make all menu items focusable
            menuItems.forEach((item, idx) => {
                item.setAttribute("tabindex", "0");
            });

            const clearMenuFocus = () => {
                menuItems.forEach(item => item.classList.remove("dropdown-item-focused"));
            };

            const setMenuFocus = index => {
                clearMenuFocus();
                if (index >= 0 && index < menuItems.length) {
                    currentMenuIndex = index;
                    menuItems[currentMenuIndex].classList.add("dropdown-item-focused");
                    menuItems[currentMenuIndex].focus();
                }
            };

            // Add keydown handler to each menu item (handles focus better)
            const dropdownKeyHandler = e => {
                switch (e.key) {
                    case "ArrowDown":
                        e.preventDefault();
                        e.stopPropagation();
                        setMenuFocus((currentMenuIndex + 1) % menuItems.length);
                        break;
                    case "ArrowUp":
                        e.preventDefault();
                        e.stopPropagation();
                        setMenuFocus((currentMenuIndex - 1 + menuItems.length) % menuItems.length);
                        break;
                    case "Enter":
                    case " ":
                        e.preventDefault();
                        e.stopPropagation();
                        if (currentMenuIndex >= 0 && currentMenuIndex < menuItems.length) {
                            menuItems[currentMenuIndex].click();
                        }
                        break;
                    case "Escape":
                        e.preventDefault();
                        e.stopPropagation();
                        closeAllDropdowns();
                        clearMenuFocus();
                        if (triggerButton) {
                            const triggerIndex = buttons.allButtons.indexOf(triggerButton);
                            if (triggerIndex >= 0) {
                                setFocus(triggerIndex);
                                break;
                            }
                        }
                        toolbars.focus();
                        break;
                }
            };

            // Add listener to each menu item
            menuItems.forEach((item, idx) => {
                item.addEventListener("keydown", dropdownKeyHandler);
                // Track which item has focus
                item.addEventListener("focus", () => {
                    currentMenuIndex = idx;
                    clearMenuFocus();
                    item.classList.add("dropdown-item-focused");
                });
            });

            // Also add to dropdown menu itself as fallback
            dropdownMenu.addEventListener("keydown", dropdownKeyHandler);

            // Clean up listeners when dropdown closes
            const cleanup = () => {
                menuItems.forEach(item => {
                    item.removeEventListener("keydown", dropdownKeyHandler);
                    item.classList.remove("dropdown-item-focused");
                });
                dropdownMenu.removeEventListener("keydown", dropdownKeyHandler);
            };

            // Watch for dropdown close
            const observer = new MutationObserver(() => {
                if (
                    dropdownMenu.style.display === "none" ||
                    !dropdownMenu.classList.contains("active")
                ) {
                    cleanup();
                    observer.disconnect();
                }
            });

            observer.observe(dropdownMenu, {
                attributes: true,
                attributeFilter: ["style", "class"]
            });
        };

        //  EVENT HANDLERS
        /**
         * Handles keyboard navigation
         */
        toolbars.addEventListener("keydown", event => {
            updateButtonsList();
            if (buttons.allButtons.length === 0) return;

            switch (event.key) {
                case "ArrowRight":
                    event.preventDefault();
                    event.stopPropagation();
                    navigateHorizontal(1);
                    break;

                case "ArrowLeft":
                    event.preventDefault();
                    event.stopPropagation();
                    navigateHorizontal(-1);
                    break;

                case "ArrowDown":
                    event.preventDefault();
                    event.stopPropagation();
                    navigateVertical(true);
                    break;

                case "ArrowUp":
                    event.preventDefault();
                    event.stopPropagation();
                    navigateVertical(false);
                    break;

                case "Enter":
                    event.preventDefault();
                    event.stopPropagation();
                    activateFocusedButton(event);
                    break;

                case "Escape":
                    event.preventDefault();
                    event.stopPropagation();
                    leaveKeyboardNavigation();
                    break;
            }
        });

        /**
         * Restores focus when toolbar receives focus (Tab or click)
         */
        toolbars.addEventListener("focus", () => {
            updateButtonsList();
            if (buttons.allButtons.length > 0) {
                // Restore to last focused button if valid
                if (currentFocusIndex >= 0 && currentFocusIndex < buttons.allButtons.length) {
                    setFocus(currentFocusIndex);
                } else if (
                    currentFocusIndex >= buttons.allButtons.length &&
                    buttons.allButtons.length > 0
                ) {
                    // Index out of bounds (e.g., aux closed) - go to last available
                    setFocus(buttons.allButtons.length - 1);
                } else {
                    // First time - start at first button
                    setFocus(0);
                }
            }
        });

        /**
         * Clears visual focus but remembers position when toolbar loses focus
         */
        toolbars.addEventListener("blur", () => {
            clearFocus();
            // Keep currentFocusIndex for memory
        });

        /**
         * Allows clicking on toolbar background to focus it
         */
        toolbars.addEventListener("click", event => {
            if (event.target === toolbars || event.target.closest("nav")) {
                toolbars.focus();
            }
        });

        /**
         * Exits focus mode when clicking outside toolbar
         */
        document.addEventListener("click", event => {
            if (!toolbars.contains(event.target)) {
                clearFocus();
                toolbars.blur(); // Fully exit focus mode
                // Keep currentFocusIndex for memory
            }
        });

        // Apply semantics and keyboard activation before the first Tab keypress.
        updateButtonsList();
    }

    /**
     * Closes the auxiliary toolbar and updates dependent widget layouts.
     *
     * @param {Function} onclick - Callback invoked when the toolbar visibility changes.
     * @returns {void}
     */
    closeAuxToolbar = onclick => {
        const auxToolbar = docById("aux-toolbar");
        if (auxToolbar.style.display === "block") {
            onclick(this.activity, false);
            const menuIcon = docById("menu");
            auxToolbar.style.display = "none";
            menuIcon.textContent = "menu";
            this._setAuxToolbarButtonState(false);
            this.syncToolbarHeight();

            if (window.widgetWindows && typeof window.widgetWindows._handleResize === "function") {
                window.widgetWindows._handleResize();
            }
        }
    };

    /**
     * Updates the auxiliary menu button highlight without corrupting its existing classes.
     *
     * @param {boolean} isActive - Whether the auxiliary toolbar is currently open.
     * @returns {void}
     */
    _setAuxToolbarButtonState(isActive) {
        const toggleAuxBtn = docById("toggleAuxBtn");
        if (!toggleAuxBtn) return;

        if (toggleAuxBtn.classList) {
            if (isActive) {
                toggleAuxBtn.classList.add("blue", "darken-1");
            } else {
                toggleAuxBtn.classList.remove("blue", "darken-1");
            }
            return;
        }

        const classNames = new Set((toggleAuxBtn.className || "").split(/\s+/).filter(Boolean));
        if (isActive) {
            classNames.add("blue");
            classNames.add("darken-1");
        } else {
            classNames.delete("blue");
            classNames.delete("darken-1");
        }

        toggleAuxBtn.className = Array.from(classNames).join(" ");
    }

    /**
     * Updates the stop button color and visibility after a run starts.
     * @param {string} color - CSS color value for the stop icon.
     */
    highlightStop(color) {
        const stopBtn = document.getElementById("stop");
        if (stopBtn) {
            stopBtn.style.display = "inline-block";
            stopBtn.style.color = color;
        }
    }

    /**
     * Resets the stop button after execution ends.
     * Also cancels any pending dimThenRestoreStop timer so a stale color
     * restore cannot overwrite the hidden state.
     */
    resetStop() {
        if (this._dimTimeout) {
            clearTimeout(this._dimTimeout);
            this._dimTimeout = null;
        }
        const stopBtn = document.getElementById("stop");
        if (stopBtn) {
            stopBtn.style.display = "none";
            stopBtn.style.color = "white";
        }
    }

    /**
     * Temporarily dims the stop button then restores its color (used when restarting a run).
     * @param {string} color - Final color to restore.
     */
    dimThenRestoreStop(color) {
        const stopBtn = document.getElementById("stop");
        if (!stopBtn) return;
        if (this._dimTimeout) {
            clearTimeout(this._dimTimeout);
            this._dimTimeout = null;
        }
        stopBtn.style.color = "white";
        this._dimTimeout = setTimeout(() => {
            const btn = document.getElementById("stop");
            if (btn) btn.style.color = color;
            this._dimTimeout = null;
        }, 500);
    }

    /**
     * Renders the "My Project" Git dropdown icon and wires up the Materialize
     * dropdown trigger. The menu item visibility is managed by GitDropdownUI.
     *
     * @public
     * @param {GitDropdownUI} gitDropdownUI - The GitDropdownUI instance.
     * @returns {void}
     */
    renderGitDropdownIcon(gitDropdownUI) {
        const btn = docById("gitProjectBtn");
        if (!btn) return;

        const sync = () => {
            if (gitDropdownUI && typeof gitDropdownUI._syncMenuState === "function") {
                gitDropdownUI._syncMenuState();
            }
        };

        btn.addEventListener("click", sync);
        btn.addEventListener("mouseenter", sync);
        btn.addEventListener("focus", sync);
    }
}

// FocusCycleManager lives in focus-cycle-manager.js; it stays attached to
// ToolbarUI so existing consumers (toolbar.js shim, tests, plugins) keep
// working unchanged.
if (typeof define === "function" && define.amd) {
    define(["activity/focus-cycle-manager", "utils/utils", "utils/dom-helpers"], function (
        FocusCycleManager
    ) {
        // Expose under the legacy Toolbar name so that
        // instance.constructor.name === "Toolbar" continues to work for
        // any downstream plugin that checks it.
        ToolbarUI.FocusCycleManager = FocusCycleManager;
        window.Toolbar = ToolbarUI;
        window.ToolbarUI = ToolbarUI;
        window.FocusCycleManager = FocusCycleManager;
        return ToolbarUI;
    });
} else if (typeof module !== "undefined" && module.exports) {
    ToolbarUI.FocusCycleManager = require("./focus-cycle-manager");
    module.exports = ToolbarUI;
    module.exports.FocusCycleManager = ToolbarUI.FocusCycleManager;
}
