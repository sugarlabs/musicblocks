/**
 * MusicBlocks
 *
 * @copyright 2025 Diwangshu Kakoty
 * @copyright 2026 Music Blocks contributors
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of the
 * The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

/* global _, ReflectionMatrix, announceToScreenReader */
/*
    Globals location
    - js/utils/utils.js
        _
    - js/widgets/reflection.js
        ReflectionMatrix
*/

/* exported ReflectionWindow */

/**
 * @file ReflectionWindow.js
 * @description Reflection widget window: the toolbar, the message input, closing the window and
 * switching mentors.
 *
 * The methods are moved as they were from the ReflectionMatrix class, which copies them onto
 * ReflectionMatrix.prototype (see ReflectionMatrix.installModules), so `this` is still the
 * widget.
 */
class ReflectionWindow {
    /**
     * Adds the Summary, Save, mentor and Refresh buttons to the widget toolbar.
     * @private
     * @returns {void}
     */
    _addToolbar() {
        this.summaryButton = this.widgetWindow.addButton(
            "notes_icon.svg",
            ReflectionMatrix.ICONSIZE,
            _("Summary")
        );

        this.summaryButton.onclick = () => this.getAnalysis();

        if (typeof this._syncSummaryButton === "function") {
            this._syncSummaryButton();
        }

        this.widgetWindow.addButton(
            "save-button-dark.svg",
            ReflectionMatrix.ICONSIZE,
            _("Save")
        ).onclick = () => this.downloadAsTxt(this.chatHistory); // text download

        this.metaButton = this.widgetWindow.addButton(
            "general_mentor.svg",
            ReflectionMatrix.ICONSIZE,
            _("Talk with Rohan")
        );
        this.metaButton.onclick = () => this.changeMentor("meta");

        this.codeButton = this.widgetWindow.addButton(
            "code.svg",
            ReflectionMatrix.ICONSIZE,
            _("Talk with Alan")
        );
        this.codeButton.onclick = () => this.changeMentor("code");

        this.musicButton = this.widgetWindow.addButton(
            "music.svg",
            ReflectionMatrix.ICONSIZE,
            _("Talk with Beethoven")
        );
        this.musicButton.onclick = () => this.changeMentor("music");

        this.reloadButton = this.widgetWindow.addButton(
            "reload.svg",
            ReflectionMatrix.ICONSIZE,
            _("Refresh")
        );
        this.reloadButton.onclick = () => this.updateProjectCode();

        this.changeMentor(this.AImentor);
    }

    /**
     * Adds the message input and the Send button under the chat log.
     * @private
     * @returns {void}
     */
    _makeInput() {
        // Input Container
        this.inputContainer = document.createElement("div");
        this.inputContainer.className = "inputContainer";
        this.inputContainer.style.paddingBottom = "10px";

        if (!(this.chatHistory.length > 0)) {
            this.inputContainer.style.display = "none";
        } else {
            this.inputContainer.style.display = "flex";
        }

        this.input = document.createElement("input");
        this.input.type = "text";
        this.input.className = "input-query";
        this.input.placeholder = _("Type a message");
        this.input.setAttribute("aria-label", _("Type a message"));
        this.input.style.minWidth = "0";
        this.input.style.marginLeft = "10px";
        // The server refuses longer messages. A refused message stays in the
        // history, and one over 4000 characters made every later request fail.
        this.input.maxLength = 2000;
        this.inputContainer.appendChild(this.input);

        this.input.onkeydown = e => {
            // Enter also confirms a word typed with an input method (Japanese,
            // Chinese), which must not send the half-typed message.
            if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
                this.sendMessage();
            }
        };

        const sendBtn = document.createElement("button");
        sendBtn.type = "button";
        sendBtn.className = "confirm-button";
        sendBtn.style.marginRight = "10px";
        sendBtn.style.flexShrink = "0";
        sendBtn.innerText = _("Send");
        sendBtn.onclick = () => this.sendMessage();
        this.inputContainer.appendChild(sendBtn);

        // first message
        this.chatInterface.appendChild(this.inputContainer);
    }

    /**
     * Closes the widget: stops its timers and requests and drops the queued messages.
     * @private
     * @returns {void}
     */
    _closeWindow() {
        this.isOpen = false;
        // Its request is aborted below, so the message would stay in the
        // history with no reply and no notice.
        if (this._unansweredTurn) {
            const index = this.chatHistory.indexOf(this._unansweredTurn);
            if (index !== -1) this.chatHistory.splice(index, 1);
            this._unansweredTurn = null;
        }
        // Closed before the first reply came, so the next open has to ask again.
        if (this.chatHistory.length === 0) this.triggerFirst = false;
        if (this.widgetWindow) {
            this.widgetWindow._ownsInputLock = false;
        }
        const activeEditable =
            typeof window !== "undefined" &&
            window.widgetWindows &&
            typeof window.widgetWindows.isEditableElement === "function" &&
            window.widgetWindows.isEditableElement(document.activeElement);
        const otherLockActive =
            typeof window !== "undefined" &&
            window.widgetWindows &&
            typeof window.widgetWindows.hasActiveInputLock === "function" &&
            window.widgetWindows.hasActiveInputLock(this.widgetWindow);
        if (this.activity && !activeEditable && !otherLockActive) {
            this.activity.isInputON = false;
        }
        this._endSession();
        announceToScreenReader(_("Reflection closed"));
        this.widgetWindow.destroy();
    }

    /**
     * Ends the current open of the widget: stops its timers and requests and drops the queued
     * messages. Runs when the window closes and when the block runs again while it is open,
     * since the replies the old open is waiting for are discarded either way.
     * @private
     * @returns {void}
     */
    _endSession() {
        this._lifecycle.unmount();
        this.hideTypingIndicator();
        this._clearWidgetTimers();
        this._lifecycle.abortPendingRequests();
        this.pendingMessages = [];
        this.isProcessingPendingMessage = false;
        this._isUpdatingProjectCode = false;
        // A first reply still in flight is aborted, so the next open has to ask again.
        this.triggerFirst = false;
    }

    /**
     * Changes the current mentor.
     * @param {string} mentor - The mentor to switch to.
     */
    changeMentor(mentor) {
        this.AImentor = mentor;

        const mentorButtons = {
            meta: this.metaButton,
            code: this.codeButton,
            music: this.musicButton
        };

        for (const [key, button] of Object.entries(mentorButtons)) {
            if (!button) continue;
            const isSelected = key === mentor;
            if (isSelected) {
                button.style.background = "orange";
            } else {
                button.style.removeProperty("background");
            }
            if (typeof button.setAttribute === "function") {
                button.setAttribute("aria-pressed", String(isSelected));
            }
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ReflectionWindow;
}
