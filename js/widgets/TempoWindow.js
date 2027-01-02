/**
 * MusicBlocks
 *
 * @copyright 2016-21 Walter Bender
 * @copyright 2016 Hemant Kasat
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

/*
   global
   _, Tempo, announceToScreenReader
 */

/* exported TempoWindow */

/**
 * @file TempoWindow.js
 * @description Tempo widget window: closing the window and its timers, the toolbar (pause/play,
 * save and tap tempo buttons), and toggling the metronome between playing and paused.
 *
 * The methods are moved as they were from the Tempo class, which copies them onto
 * Tempo.prototype (see Tempo.installModules), so `this` is still the widget.
 */
class TempoWindow {
    /**
     * Removes the keyboard handler, clears the tap timers and the metronome interval, and
     * destroys the widget window.
     * @private
     * @param {WidgetWindow} widgetWindow - The widget window being closed.
     * @returns {void}
     */
    _closeWindow(widgetWindow) {
        this._removeKeyHandler();
        if (this._tapTimeout) {
            if (widgetWindow.timerManager) {
                widgetWindow.timerManager.clearTimeout(this._tapTimeout);
            } else {
                clearTimeout(this._tapTimeout);
            }
            this._tapTimeout = null;
        }
        if (this._tapButtonTimeout) {
            if (widgetWindow.timerManager) {
                widgetWindow.timerManager.clearTimeout(this._tapButtonTimeout);
            } else {
                clearTimeout(this._tapButtonTimeout);
            }
            this._tapButtonTimeout = null;
        }
        this._tapTimes = [];
        this._lastTapIndex = null;
        if (this._intervalID !== null && this._intervalID !== undefined) {
            if (
                widgetWindow &&
                widgetWindow.timerManager &&
                typeof widgetWindow.timerManager.clearInterval === "function"
            ) {
                widgetWindow.timerManager.clearInterval(this._intervalID);
            } else {
                clearInterval(this._intervalID);
            }
            this._intervalID = null;
        }
        announceToScreenReader(_("Tempo closed"));
        widgetWindow.destroy();
    }

    /**
     * Adds the pause/play, save tempo and tap tempo buttons to the widget toolbar.
     * @private
     * @param {WidgetWindow} widgetWindow - The widget window.
     * @returns {void}
     */
    _addToolbar(widgetWindow) {
        const pauseBtn = widgetWindow.addButton("pause-button.svg", Tempo.ICONSIZE, _("Pause"));
        this.pauseBtn = pauseBtn;
        pauseBtn.onclick = () => {
            if (this.isMoving) {
                this.pause();
                this._updatePauseButton(false);
                this.isMoving = false;
            } else {
                this.resume();
                this._updatePauseButton(true);
                this.isMoving = true;
            }
        };

        this._save_lock = false;
        widgetWindow.addButton("export-chunk.svg", Tempo.ICONSIZE, _("Save tempo"), "").onclick =
            () => {
                // Debounce button
                if (!this._get_save_lock()) {
                    this._save_lock = true;
                    this._saveTempo();
                    if (this.widgetWindow && this.widgetWindow.timerManager) {
                        this.widgetWindow.timerManager.setTimeout(
                            () => (this._save_lock = false),
                            1000
                        );
                    } else {
                        setTimeout(() => (this._save_lock = false), 1000);
                    }
                }
            };

        const tapBtn = widgetWindow.addButton("tap-button.svg", Tempo.ICONSIZE, _("Tap tempo"));
        this.tapBtn = tapBtn;
        tapBtn.onclick = () => {
            const id =
                this.activeBPMIndex >= 0 && this.activeBPMIndex < this.BPMs.length
                    ? this.activeBPMIndex
                    : 0;
            this.tapTempo(id);
        };

        const countInBtn = widgetWindow.addButton("metronome.svg", Tempo.ICONSIZE, _("Count-in"));
        this.countInBtn = countInBtn;
        const syncCountInBtn = () => {
            const enabled = Boolean(this.countInEnabled);
            const title = enabled ? _("Count-in enabled") : _("Count-in disabled");
            countInBtn.title = title;
            if (typeof countInBtn.setAttribute === "function") {
                countInBtn.setAttribute("aria-pressed", enabled ? "true" : "false");
            }
            if (countInBtn.classList && typeof countInBtn.classList.toggle === "function") {
                countInBtn.classList.toggle("active", enabled);
            }
            if (countInBtn.style) {
                countInBtn.style.opacity = enabled ? "1" : "0.6";
            }
        };
        syncCountInBtn();
        countInBtn.onclick = () => {
            this.countInEnabled = !this.countInEnabled;
            syncCountInBtn();
            const statusMsg = this.countInEnabled ? _("Count-in enabled") : _("Count-in disabled");
            if (this.activity && typeof this.activity.textMsg === "function") {
                this.activity.textMsg(statusMsg, 2000);
            }
            announceToScreenReader(statusMsg);
        };
    }

    /**
     * Updates the pause/play toolbar button icon and tooltip to match the playing state.
     * @private
     * @param {boolean} isMoving - Whether the metronome is currently playing.
     * @returns {void}
     */
    _updatePauseButton(isMoving) {
        if (!this.pauseBtn || typeof document === "undefined") {
            return;
        }
        const label = isMoving ? _("Pause") : _("Play");
        const icon = isMoving ? "pause-button.svg" : "play-button.svg";
        const img = document.createElement("img");
        img.src = `header-icons/${icon}`;
        img.title = label;
        img.alt = label;
        img.height = Tempo.ICONSIZE;
        img.width = Tempo.ICONSIZE;
        img.style.verticalAlign = "middle";
        this.pauseBtn.textContent = "";
        this.pauseBtn.appendChild(img);
        if (typeof this.pauseBtn.setAttribute === "function") {
            this.pauseBtn.setAttribute("aria-label", label);
        }
    }

    /**
     * @public
     * @returns {void}
     */
    togglePlayPause() {
        if (this.pauseBtn && typeof this.pauseBtn.onclick === "function") {
            this.pauseBtn.onclick();
        } else if (this.isMoving) {
            this.pause();
            this.isMoving = false;
        } else {
            this.resume();
            this.isMoving = true;
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = TempoWindow;
}
