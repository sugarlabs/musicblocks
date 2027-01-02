// Copyright (c) 2016-21 Walter Bender
// Copyright (c) 2026 Ashutosh Karnatak (Dependency Injection Refactoring)
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global

    docById, _, platformColor, keySignatureToMode, MUSICALMODES,
    getNote, DEFAULTVOICE, last, NOTESTABLE, wheelnav,
    normalizeNoteAccidentals, getCurrentEDO, getModePattern, DEFAULTMODE,
    numberToPitch, pitchToFrequency, MODE_PIE_MENUS, TEMPERAMENT, generateNoteNames,
    getSavedCustomModes, configureWheel, TuningFormats,
    getTemperamentSliceAngles, applySliceAngles, enforceMinSliceAngles, getModeSliceArc,
    rotateSliceAngles,
    scalePatternToEDO, isNonEDO, getNonEDOModeSteps, getNonEDOFrequency, isEquallyTempered, piemenuModes,
    isUnsafeObjectKey, ManagedTimer, readTextFile, downloadTextFile, createSharePopup,
    closeSharePopup, makeKeyboardAccessible, announceToScreenReader
 */

/*
    Dependency Injection Pattern:
    Dependencies are passed via the constructor as part of the `activity`
    object: logo, turtles, blocks, hideMsgs, textMsg, errorMsg, refreshCanvas.
*/

/*exported ModeWidget*/

/**
 * ModeWidget - A widget for creating and managing musical modes.
 *
 * Users select intervals on a circular wheel to define custom modes.
 * Supports multiple EDOs/tunings, play, save, rotate, and invert.
 */
class ModeWidget {
    static dependencies = ["widgets/modewidget"];

    static ICONSIZE = 32;
    static ROTATESPEED = 125;
    static RESET_NOTES_DELAY = 500;
    static WHEELSIZE = 400;
    // Label ring on the mode wheel, as fractions of wheelRadius. The slice
    // labels sit at its midpoint, so move these together.
    static MODE_WHEEL_MIN_RADIUS = 0.4;
    static MODE_WHEEL_MAX_RADIUS = 0.75;
    static MIN_EDO = 5;
    static MAX_EDO = 55;
    static MAX_TITLE_FONT_SIZE = 48;
    static MIN_TITLE_FONT_SIZE = 10;
    static TITLE_FONT_SCALE = 580;
    static MIN_SLICE_DEGREES = 12;

    /**
     * @param {object} activity
     * @param {object} [deps] - Optional explicit dependencies (for testing)
     */
    constructor(activity, deps) {
        this.activity = activity;
        this._deps = deps || {};

        this.logo = this._deps.logo || this.activity.logo;
        this.turtles = this._deps.turtles || this.activity.turtles;
        this.blocks = this._deps.blocks || this.activity.blocks;
        this.hideMsgs = this._deps.hideMsgs || this.activity.hideMsgs.bind(this.activity);
        this.textMsg = this._deps.textMsg || this.activity.textMsg.bind(this.activity);
        this.errorMsg = this._deps.errorMsg || this.activity.errorMsg.bind(this.activity);
        this.refreshCanvas =
            this._deps.refreshCanvas || this.activity.refreshCanvas.bind(this.activity);

        // The turtle that ran the Mode block. Turtle 0 can be an old turtle in the
        // trash (for example after New project), so it is only the fallback.
        this._turtle = this._deps.turtle || this.turtles.ithTurtle(0);

        this._modeBlock = this.logo.modeBlock;
        this._locked = false;
        this._syncPitchFromKey();
        this._noteValue = 0.333;
        this._undoStack = [];
        this._playing = false;
        this._selectedNotes = [];
        this._newPattern = null;
        this._edoNoteCache = {};
        // Non-EDO temperaments (just intonation, Pythagorean, meantone) are
        // mapped to their pitch count by getCurrentEDO. The widget operates on
        // that count, and changing the tuning below replaces the temperament.
        this._activeEDO = getCurrentEDO(this.logo.synth.inTemperament);
        this._activeTemperamentKey = this.logo.synth.inTemperament;
        this._selectedModeName = "major";
        this._modePiemenuOpen = false;
        this._customModeNames = new Set();
        this._rebuildModeIndex();

        wheelnav.cssMeter = true;

        this.widgetWindow = window.widgetWindows.windowFor(this, "custom mode");
        this.widgetWindow.clear();
        this.widgetWindow.show();
        announceToScreenReader(_("Mode opened"));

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
        this._animationTimeouts = new Set();

        // Layout: pie wheel + mode table (label row) + bottom control bar
        this.modeTableDiv = document.createElement("div");
        this.modeTableDiv.style.display = "inline";
        this.modeTableDiv.style.visibility = "visible";
        this.modeTableDiv.style.border = "0px";

        // Unique ids: "meterWheelDiv" is also used by index.html and the Meter
        // widget, so getElementById could resolve to the wrong element.
        const meterWheelDiv = document.createElement("div");
        meterWheelDiv.id = "modeWidgetWheelDiv";

        const modeTable = document.createElement("table");
        modeTable.id = "modeTable";

        this.modeTableDiv.replaceChildren(meterWheelDiv, modeTable);
        this._meterWheelDiv = meterWheelDiv;
        this.widgetWindow.getWidgetBody().append(this.modeTableDiv);

        this.widgetWindow.onclose = () => {
            this._clearWidgetTimers();
            this._playing = false;
            closeSharePopup("sclSharePopup");
            if (this.logo && this.logo.synth) {
                this.logo.synth.stop();
            }
            this._locked = false;
            this.hideMsgs();
            // Clean up an open mode piemenu so wheelDiv returns to its
            // original parent before the widget body is destroyed.
            if (this._modePiemenuOpen) {
                this._closeModePiemenu();
            }
            if (this.logo) {
                // Release the singleton reference and the in-widget flag so a
                // later run can open a fresh widget.
                this.logo.insideModeWidget = false;
                if (this.logo.modeWidget === this) {
                    this.logo.modeWidget = null;
                }
            }
            announceToScreenReader(_("Mode closed"));
            this.widgetWindow.destroy();
        };

        this.widgetWindow.onmaximize = this._scale.bind(this);

        this._playButton = this.widgetWindow.addButton(
            "play-button.svg",
            ModeWidget.ICONSIZE,
            _("Play")
        );
        this._playButton.onclick = () => {
            this.logo.resetSynth(0);
            if (this._playing) {
                this._playing = false;
                this._setPlayButtonIcon("play-button.svg", _("Play all"));
            } else {
                this._playing = true;
                this._setPlayButtonIcon("stop-button.svg", _("Stop"));
                this._playAll();
            }
        };

        this.widgetWindow.addButton("erase-button.svg", ModeWidget.ICONSIZE, _("Clear")).onclick =
            this._clear.bind(this);

        this.widgetWindow.addButton(
            "rotate-left.svg",
            ModeWidget.ICONSIZE,
            _("Rotate counter clockwise")
        ).onclick = this._rotateLeft.bind(this);

        this.widgetWindow.addButton(
            "rotate-right.svg",
            ModeWidget.ICONSIZE,
            _("Rotate clockwise")
        ).onclick = this._rotateRight.bind(this);

        this.widgetWindow.addButton("invert.svg", ModeWidget.ICONSIZE, _("Invert")).onclick =
            this._invert.bind(this);

        this.widgetWindow.addButton("restore-button.svg", ModeWidget.ICONSIZE, _("Undo")).onclick =
            this._undo.bind(this);

        const shareBtn = this.widgetWindow.addButton("share.svg", ModeWidget.ICONSIZE, _("Share"));
        shareBtn.onclick = () => {
            this._createSclSharePopup(shareBtn);
        };

        this._piemenuMode();

        const table = docById("modeTable");
        const labelRow = table.insertRow();
        const labelCell = labelRow.insertCell();
        labelCell.textContent = "\u00a0";
        labelCell.style.fontSize = "14px";
        labelCell.style.fontWeight = "bold";
        labelCell.classList.add("mb-text-center");
        labelCell.style.padding = "6px 0";
        labelCell.style.verticalAlign = "middle";
        this._modeLabelCell = labelCell;

        // Hydrate the wheel with the mode already in use (e.g., C major).
        this._setMode();

        this._buildControlBar();

        this.textMsg(_("Click in the circle to select notes for the mode."), 3000);

        if (TEMPERAMENT[this.logo.synth.inTemperament]?.isEDO === false) {
            // Non-EDO temperaments are used by their pitch count (12/19/21);
            // switching the tuning below will replace them with an equal
            // temperament. Inform, but do not block.
            this._setWidgetTimeout(
                () =>
                    this.textMsg(
                        _(
                            "Non-EDO temperament: modes use its pitch count; switching the tuning replaces the temperament."
                        ),
                        4000
                    ),
                3500
            );
        }

        window.requestAnimationFrame(() => this.widgetWindow.sendToCenter());
    }

    // ── Timeout helpers ───────────────────────────────────────────

    /**
     * Schedules a timeout owned by the widget lifecycle.
     * @private
     * @param {Function} callback - Callback to run after the delay.
     * @param {number} delay - Delay in milliseconds.
     * @returns {number} Timer ID.
     */
    _setWidgetTimeout(callback, delay) {
        if (this._timerManager !== null) {
            return this._timerManager.setTimeout(callback, delay);
        }

        let id;
        id = setTimeout(() => {
            this._activeTimeouts.delete(id);
            callback();
        }, delay);
        this._activeTimeouts.add(id);
        return id;
    }

    /**
     * Clears a timeout owned by the widget lifecycle.
     * @private
     * @param {number} id - Timer ID returned by _setWidgetTimeout.
     * @returns {boolean} Whether the timeout was tracked and cleared.
     */
    _clearWidgetTimeout(id) {
        if (id === null || id === undefined) {
            return false;
        }

        if (this._timerManager !== null && this._timerManager.clearTimeout(id)) {
            return true;
        }

        if (this._activeTimeouts.has(id)) {
            clearTimeout(id);
            this._activeTimeouts.delete(id);
            return true;
        }

        return false;
    }

    /**
     * Clears all timers owned by the widget lifecycle.
     * @private
     * @returns {number} Number of tracked timers cleared.
     */
    _clearWidgetTimers() {
        let count = 0;

        if (this._timerManager !== null) {
            count += this._timerManager.clearAll();
        }

        for (const id of this._activeTimeouts) {
            clearTimeout(id);
            count++;
        }
        this._activeTimeouts.clear();
        this._animationTimeouts.clear();

        if (Array.isArray(this._timeouts)) {
            for (const id of this._timeouts) {
                clearTimeout(id);
                count++;
            }
            this._timeouts = [];
        }

        return count;
    }

    _setAnimationTimeout(fn, delay) {
        let id;
        id = this._setWidgetTimeout(() => {
            this._animationTimeouts.delete(id);
            fn();
        }, delay);
        this._animationTimeouts.add(id);
        return id;
    }

    _cancelAnimations() {
        // Clear stale rotate/invert/play callbacks before rebuilding for a
        // new EDO; they reference old navItem indexes.
        for (const id of this._animationTimeouts) {
            this._clearWidgetTimeout(id);
        }
        this._animationTimeouts.clear();
        this._locked = false;
        this._playing = false;
        this._newPattern = null;
        this._notesToPlay = null;
        this._setPlayButtonIcon("play-button.svg", _("Play all"));
    }

    _setPlayButtonIcon(iconName, titleText) {
        const img = document.createElement("img");
        img.src = "header-icons/" + iconName;
        img.title = titleText;
        img.alt = titleText;
        img.setAttribute("height", ModeWidget.ICONSIZE);
        img.setAttribute("width", ModeWidget.ICONSIZE);
        img.style.verticalAlign = "middle";
        this._playButton.replaceChildren(
            document.createTextNode("\u00a0\u00a0"),
            img,
            document.createTextNode("\u00a0\u00a0")
        );
        this._playButton.setAttribute("aria-label", titleText);
    }

    // ── EDO helpers ───────────────────────────────────────────────

    _edoOptions() {
        const inTemperament = this.logo.synth.inTemperament;
        const builtInTemperaments = [
            { edo: 5, key: "equal5", label: "5-EDO" },
            { edo: 7, key: "equal7", label: "7-EDO" },
            { edo: 12, key: "equal", label: "12-EDO (Equal)" },
            { edo: 17, key: "equal17", label: "17-EDO" },
            { edo: 19, key: "equal19", label: "19-EDO (Equal)" },
            { edo: 31, key: "equal31", label: "31-EDO" }
        ];

        const options = builtInTemperaments.map(t => ({
            value: t.key,
            label: t.label,
            temperamentKey: t.key,
            edo: t.edo
        }));

        // Add non-EDO temperaments (ratios-based: JI, Pythagorean, meantone variants)
        for (const key of Object.keys(TEMPERAMENT)) {
            if (TEMPERAMENT[key].isEDO === false) {
                const t = TEMPERAMENT[key];
                options.push({
                    value: key,
                    label: t.name || key,
                    temperamentKey: key,
                    edo: t.pitchNumber || t.edo || 12
                });
            }
        }

        if (!options.some(o => o.temperamentKey === inTemperament)) {
            options.unshift({
                value: inTemperament,
                label: this._activeEDO + "-EDO",
                temperamentKey: inTemperament,
                edo: this._activeEDO
            });
        }

        return options;
    }

    _initEdoSelect(select) {
        const inTemperament = this.logo.synth.inTemperament;
        for (const o of this._edoOptions()) {
            const opt = document.createElement("option");
            opt.value = o.temperamentKey;
            opt.textContent = o.label;
            if (o.temperamentKey === inTemperament) {
                opt.selected = true;
            }
            select.appendChild(opt);
        }
    }
    _wireEdoSelect(select) {
        select.addEventListener("change", () => {
            const key = select.value;
            if (!key || key === this._activeTemperamentKey) {
                this._syncDropdown();
                return;
            }
            if (!this._isKnownTemperament(key)) {
                this._syncDropdown();
                return;
            }
            const newEDO = getCurrentEDO(key);
            if (!this._isValidEDO(newEDO)) {
                this._syncDropdown();
                return;
            }

            if (!isEquallyTempered(this._activeTemperamentKey)) {
                this.textMsg(_("Switching tuning replaces the current non-EDO temperament."), 3000);
            }

            this._closeModePiemenu();

            const bothEqual =
                isEquallyTempered(this._activeTemperamentKey) && isEquallyTempered(key);
            const oldEDO = this._activeEDO;

            if (bothEqual) {
                this._cacheState(oldEDO);
            }

            this._activeTemperamentKey = key;
            this.logo.synth.inTemperament = key;

            // _translateNotesToEDO() and _restoreState() must run while
            // this._activeEDO still holds the OLD EDO: _translateNotesToEDO
            // reads it to know what to rescale from, and its no-op guard
            // (newEDO === this._activeEDO) would otherwise always be true if
            // this._activeEDO were already set to newEDO here.
            let restoredFromCache = false;
            if (bothEqual) {
                if (this._edoNoteCache[newEDO] !== undefined) {
                    this._restoreState(newEDO);
                    restoredFromCache = true;
                } else {
                    this._translateNotesToEDO(newEDO);
                }
            }

            this._rebuildWheel(newEDO, select);
            const tName = TEMPERAMENT[key]?.name || key;
            this.textMsg(
                isEquallyTempered(key)
                    ? _("Switched to %s-EDO tuning.").replace(/%s/g, newEDO)
                    : _("Switched to %s.").replace(/%s/g, () => tName),
                3000
            );

            // When switching to a non-EDO temperament, reapply the current
            // mode so notes are correctly selected in the new tuning.
            // Built-in modes (major, dorian, ...) exist across all temperaments.
            if (!isEquallyTempered(key)) {
                const mode = MUSICALMODES[this._selectedModeName];
                if (mode) {
                    const pattern = this._modeStepPattern(this._selectedModeName, null);
                    this._applyModePattern(pattern);
                } else {
                    this._selectedModeName = DEFAULTMODE;
                    const defMode = MUSICALMODES[DEFAULTMODE];
                    if (defMode) {
                        this._applyModePattern(this._modeStepPattern(DEFAULTMODE, null));
                    }
                }
            }

            // Re-derive the name from the notes that are actually selected; a
            // cached restore can bring back a different mode than the one the
            // user left, so keeping the old label would misdescribe the wheel.
            this._setModeName();

            if (restoredFromCache && oldEDO !== newEDO) {
                this.textMsg(_("Restored your %s-EDO selection.").replace(/%s/g, newEDO), 3000);
            } else if (bothEqual && oldEDO > newEDO) {
                // Only warn when going to a lesser EDO, where notes can be dropped
                // by the rounding in _translateNotesToEDO. Lesser→greater only adds
                // steps, so no message is needed.
                this.textMsg(
                    //.TRANS: %1 and %2 are the old and new number of notes per octave.
                    _("Mode remapped from %1-EDO to %2-EDO. Some notes may have changed.")
                        .replace(/%1/g, oldEDO)
                        .replace(/%2/g, newEDO),
                    3000
                );
            }
        });
    }
    _rebuildWheel(edoCount, select = this._edoSelect) {
        this._cancelAnimations();
        this._undoStack = []; // Clear stale undo entries from old EDO
        // A tuning may only be shown at its own pitch count. Map to equal N
        // when the active key cannot serve this wheel; keep a matching key
        // (including user-defined temperaments) untouched.
        const key =
            this._isKnownTemperament(this._activeTemperamentKey) &&
            getCurrentEDO(this._activeTemperamentKey) === edoCount
                ? this._activeTemperamentKey
                : this._temperamentKeyForEDO(edoCount);
        this._activeTemperamentKey = key;
        this.logo.synth.inTemperament = key;
        this._activeEDO = edoCount;
        if (select) {
            const label = isEquallyTempered(key)
                ? edoCount + "-EDO"
                : TEMPERAMENT[key]?.name || key;
            // The dropdown may lack an option for an unusual value (e.g. 21
            // from 1/4 comma meantone); add it so .value sticks. Compare option
            // values instead of building a selector: `key` is a temperament key
            // from the saved project, and temperament blocks are user-renamable,
            // so it can contain characters that break a selector.
            if (![...select.options].some(option => option.value === key)) {
                const opt = document.createElement("option");
                opt.value = key;
                opt.textContent = label;
                select.appendChild(opt);
            }
            select.value = key;
        }
        this._rebuildModeIndex();
        this._piemenuMode();
    }

    /** True only for keys defined directly on TEMPERAMENT, not object built-ins. */
    _isKnownTemperament(key) {
        return typeof key === "string" && Object.prototype.hasOwnProperty.call(TEMPERAMENT, key);
    }

    /** Shows the active tuning in the dropdown without changing any state. */
    _syncDropdown() {
        if (this._edoSelect) {
            this._edoSelect.value = this._activeTemperamentKey;
        }
    }

    _clearPieMenu() {
        // Remove any leftover SVG slices from the DOM before rebuilding. All
        // three wheels share one paper, so replacing the div's children
        // detaches it; the wheel refs are then dropped.
        this._meterWheelDiv.replaceChildren();
        this._modeWheel = null;
        this._noteWheel = null;
        this._playWheel = null;
    }

    _translateNotesToEDO(newEDO) {
        const n = this._activeEDO;
        if (newEDO === n) {
            return;
        }

        // Extract the interval pattern from the current selection, rescale it
        // to the new EDO, and reconstruct _selectedNotes from the result.
        const pattern = this._calculateMode();
        const rescaled = scalePatternToEDO(pattern, newEDO);

        const newSelected = this._blankNotes(newEDO);
        let pos = 0;
        for (let i = 0; i < rescaled.length; i++) {
            pos = (pos + rescaled[i]) % newEDO;
            newSelected[pos] = true;
        }

        this._selectedNotes = newSelected;
    }

    // ── Note-state helpers ────────────────────────────────────────

    /**
     * Returns a notes array of length n with only the root (index 0) selected.
     * @param {number} n - The number of steps per octave.
     * @returns {boolean[]}
     */
    _blankNotes(n) {
        const notes = new Array(n).fill(false);
        notes[0] = true;
        return notes;
    }

    /**
     * Returns a notes array of length newEDO, preserving old notes that fit.
     * Index 0 (the root) is always selected.
     * @param {boolean[]} oldNotes
     * @param {number} newEDO
     * @returns {boolean[]}
     */
    _reconcileNotes(oldNotes, newEDO) {
        const notes = this._blankNotes(newEDO);
        if (Array.isArray(oldNotes)) {
            for (let i = 1; i < Math.min(oldNotes.length, newEDO); i++) {
                if (oldNotes[i]) {
                    notes[i] = true;
                }
            }
        }
        return notes;
    }

    // ── EDO cache helpers ─────────────────────────────────────────

    _cacheState(edo) {
        this._edoNoteCache[edo] = this._selectedNotes.slice();
    }

    _restoreState(edo) {
        this._selectedNotes = this._edoNoteCache[edo].slice();
        this._activeEDO = edo;
    }

    // ── Modes dropdown helpers ────────────────────────────────────

    _saveCustomModesList(modes) {
        try {
            localStorage.setItem("customModes", JSON.stringify(modes));
            return true;
        } catch (e) {
            this.errorMsg(
                _("Could not save the custom mode. Local storage is full or unavailable.")
            );
            return false;
        }
    }

    _saveCustomMode(
        name,
        pattern,
        edo = this._activeEDO,
        temperamentKey = this._activeTemperamentKey
    ) {
        if (!Number.isInteger(edo)) {
            this.errorMsg(_("Invalid EDO for mode."));
            return false;
        }
        if (isUnsafeObjectKey(name)) {
            this.errorMsg(_("Invalid mode name."));
            return false;
        }
        // The tonic is always selected, so a single-interval pattern means
        // nothing else is on the wheel -- the state left behind by Clear.
        // Saving it would register a note-less mode and generate a
        // meaningless single-pitch action block.
        if (pattern.length < 2) {
            this.errorMsg(_("A mode needs at least one note in addition to the tonic."));
            return false;
        }
        const modes = getSavedCustomModes();
        const existing = modes.findIndex(m => m.name === name);
        // Refuse to overwrite a built-in mode; only registered customs may be updated.
        // Check case-insensitively against built-in modes (which are all lowercase),
        // but allow case-sensitive updates to existing custom modes via `existing`.
        if (existing < 0) {
            const customNamesLower = new Set(modes.map(m => m.name.toLowerCase()));
            const isBuiltIn = Object.keys(MUSICALMODES).some(
                k =>
                    k.toLowerCase() === name.toLowerCase() && !customNamesLower.has(k.toLowerCase())
            );
            if (isBuiltIn) {
                this.errorMsg(_("Cannot overwrite built-in mode: ") + name);
                return false;
            }
        }
        // A stored key must describe the same pitch count as the pattern;
        // otherwise reopening the mode draws one tuning over another.
        const storedKey =
            this._isKnownTemperament(temperamentKey) && getCurrentEDO(temperamentKey) === edo
                ? temperamentKey
                : this._temperamentKeyForEDO(edo);
        const entry = { name, pattern, edo, temperamentKey: storedKey };
        if (existing >= 0) {
            modes[existing] = entry;
        } else {
            modes.push(entry);
        }
        if (!this._saveCustomModesList(modes)) {
            return false;
        }

        MUSICALMODES[name] = pattern;
        if (name !== name.toLowerCase()) {
            MUSICALMODES[name.toLowerCase()] = pattern;
        }
        this._rebuildModeIndex();
        return true;
    }

    _deleteCustomMode(name) {
        const modes = getSavedCustomModes();
        const filtered = modes.filter(m => m.name !== name);
        if (!this._saveCustomModesList(filtered)) {
            return false;
        }

        delete MUSICALMODES[name];
        if (name !== name.toLowerCase()) {
            delete MUSICALMODES[name.toLowerCase()];
        }
        this._rebuildModeIndex();
        return true;
    }

    _isValidEDO(edo) {
        return !isNaN(edo) && edo >= ModeWidget.MIN_EDO && edo <= ModeWidget.MAX_EDO;
    }

    // ── Bottom control bar ────────────────────────────────────────

    _buildControlBar() {
        const table = docById("modeTable");
        const barRow = table.insertRow();
        const barCell = barRow.insertCell();
        barCell.colSpan = 18;

        const bar = document.createElement("div");
        bar.style.display = "flex";
        bar.style.flexWrap = "wrap";
        bar.style.alignItems = "center";
        bar.style.justifyContent = "center";
        bar.style.gap = "8px";
        bar.style.padding = "6px 16px";

        /**
         * Creates an accessible action button, or a decorative icon when no action is provided.
         * @param {string} icon - Header icon filename.
         * @param {string} label - Translated control label.
         * @param {Function|null} onclick - Action to activate with mouse or keyboard.
         * @param {string} [imgFilter] - Optional CSS image filter.
         * @returns {HTMLDivElement} The styled control or decorative icon.
         */
        const iconButton = (icon, label, onclick, imgFilter) => {
            const btn = document.createElement("div");
            btn.className = "wfbtItem";
            btn.title = label;
            if (typeof onclick === "function") {
                makeKeyboardAccessible(btn, label);
            } else {
                btn.setAttribute("aria-hidden", "true");
            }
            btn.style.flexShrink = "0";
            btn.style.display = "flex";
            btn.style.alignItems = "center";
            btn.style.justifyContent = "center";
            btn.style.padding = "4px";
            btn.style.borderRadius = "6px";
            const img = document.createElement("img");
            img.src = `header-icons/${icon}`;
            img.alt = label;
            img.height = 24;
            img.width = 24;
            if (imgFilter) img.style.filter = imgFilter;
            btn.appendChild(img);
            btn.onclick = onclick;
            return btn;
        };

        // EDO/Tuning — transparent select overlay on top of the icon.
        // The select is full-size but invisible; it IS the click target.
        const tuningIcon = iconButton("menu-button.svg", _("temperament"), null);
        // Transparent select overlay — IS the click target; the icon behind
        // it is purely decorative.
        const edoSelect = document.createElement("select");
        edoSelect.id = "edoSelect";
        this._edoSelect = edoSelect;
        this._initEdoSelect(edoSelect);
        this._wireEdoSelect(edoSelect);
        edoSelect.title = _("temperament");
        edoSelect.setAttribute("aria-label", _("temperament"));
        Object.assign(edoSelect.style, {
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            opacity: 0,
            cursor: "pointer",
            zIndex: 1,
            border: "none",
            background: "transparent",
            appearance: "none",
            WebkitAppearance: "none",
            MozAppearance: "none",
            outline: "none",
            boxShadow: "none"
        });

        const tuningGroup = document.createElement("div");
        tuningGroup.className = "mode-temperament-control";
        tuningGroup.style.position = "relative";
        tuningGroup.style.display = "inline-flex";
        tuningGroup.style.alignItems = "center";
        tuningGroup.style.flexShrink = "0";
        tuningGroup.appendChild(tuningIcon);
        tuningGroup.appendChild(edoSelect);

        // Modes: open piemenu for consistent mode selection.
        const modeBtn = iconButton("pie-chart.svg", _("Switch mode"), () => {
            this._onModePieButtonClick();
        });
        modeBtn.id = "modeSelectBtn";

        // Mode name input (kept narrow so the row fits on one line)
        const nameInput = document.createElement("input");
        this._nameInput = nameInput;
        nameInput.id = "customModeName";
        nameInput.type = "text";
        nameInput.placeholder = _("Mode name");
        nameInput.style.width = "100px";
        nameInput.style.minWidth = "80px";
        nameInput.style.flexShrink = "1";

        // Save button
        const saveBtn = iconButton("save-button.svg", _("Save"), () => {
            const name = nameInput.value.trim();
            if (!name) {
                this.errorMsg(_("Please enter a mode name."));
                return;
            }
            const pattern = this._calculateMode();
            if (!this._saveCustomMode(name, pattern)) {
                return;
            }
            this._selectedModeName = name;
            // Export the mode to the workspace blocks so the user can use it.
            this._setModeName();
            this._save();
            this.textMsg(_("Mode saved: ") + name, 3000);
        });

        // Delete button
        const deleteBtn = iconButton("delete.svg", _("Delete"), () => {
            const name = this._selectedModeName;
            if (!name) {
                this.errorMsg(_("No mode selected."));
                return;
            }
            const customs = getSavedCustomModes();
            if (!customs.some(m => m.name === name)) {
                this.errorMsg(_("Cannot delete a built-in mode."));
                return;
            }
            if (!this._deleteCustomMode(name)) {
                return;
            }
            this._selectedModeName = DEFAULTMODE;
            // Reset a modename block still referencing the deleted mode.
            if (this._modeBlock !== null) {
                const modeBlock = this.blocks.blockList[this._modeBlock];
                if (modeBlock && modeBlock.name === "modename" && modeBlock.value === name) {
                    modeBlock.value = DEFAULTMODE;
                    modeBlock.text.text = _(DEFAULTMODE);
                    modeBlock.updateCache();
                    this.refreshCanvas();
                }
            }
            // Re-evaluate the mode name from the current pattern; if it no
            // longer matches the deleted mode, the label clears.
            this._setModeName();
            this.textMsg(_("Mode deleted: ") + name, 3000);
        });

        bar.appendChild(tuningGroup);
        bar.appendChild(modeBtn);
        bar.appendChild(nameInput);
        bar.appendChild(saveBtn);
        bar.appendChild(deleteBtn);

        barCell.appendChild(bar);
    }

    // ── Scaling ───────────────────────────────────────────────────

    _scale() {
        if (!this.widgetWindow) {
            return;
        }
        const windowHeight =
            this.widgetWindow.getWidgetFrame().offsetHeight -
            this.widgetWindow.getDragElement().offsetHeight;
        const widgetBody = this.widgetWindow.getWidgetBody();
        if (!widgetBody || !widgetBody.style) {
            return;
        }
        const scale = this.widgetWindow.isMaximized() ? windowHeight / widgetBody.offsetHeight : 1;
        widgetBody.style.display = "flex";
        widgetBody.style.flexDirection = "column";
        widgetBody.style.alignItems = "center";
        if (widgetBody.children && widgetBody.children[0] && widgetBody.children[0].style) {
            widgetBody.children[0].style.display = "flex";
            widgetBody.children[0].style.flexDirection = "column";
            widgetBody.children[0].style.alignItems = "center";
        }

        // When the mode piemenu is open, scale the global wheelDiv SVG;
        // otherwise scale the note-wheel SVG.
        const svgContainer = this._modePiemenuOpen ? docById("wheelDiv") : this._meterWheelDiv;
        if (!svgContainer) {
            return;
        }
        const svg = svgContainer.querySelector("svg");
        if (!svg) {
            return;
        }
        svg.style.pointerEvents = "none";
        svg.setAttribute("height", `${ModeWidget.WHEELSIZE * scale}px`);
        svg.setAttribute("width", `${ModeWidget.WHEELSIZE * scale}px`);
        this._setWidgetTimeout(() => {
            svg.style.pointerEvents = "auto";
        }, 100);
    }

    // ── Mode step resolver (Task 4) ───────────────────────────────

    /**
     * Single source of truth for wheel geometry: which integer step pattern
     * represents `modeName` on this widget right now. Custom modes win
     * (as-authored), then ratio-derived steps under a non-EDO temperament,
     * then the standard EDO-rescaled pattern.
     * @param {String} modeName - mode name in MUSICALMODES
     * @param {Array} nativePattern - as-authored pattern for saved custom modes
     * @returns {Array} integer step counts
     */
    _modeStepPattern(modeName, nativePattern) {
        if (Array.isArray(nativePattern)) {
            return nativePattern;
        }
        if (isNonEDO(this._activeTemperamentKey)) {
            const steps = getNonEDOModeSteps(modeName, this._activeTemperamentKey);
            if (steps) {
                return steps;
            }
        }
        return getModePattern(modeName, this._activeEDO);
    }

    _rebuildModeIndex() {
        this._customModeNames = new Set(getSavedCustomModes().map(m => m.name));
    }

    // ── Mode display ──────────────────────────────────────────────

    /**
     * Read the tonic of the turtle's current key into _pitch.
     */
    _syncPitchFromKey() {
        const keySignature = this._turtle.singer.keySignature;
        this._pitch = Array.isArray(keySignature)
            ? keySignature[0]
            : String(keySignature).split(" ")[0];
    }

    /**
     * Point an open widget at the turtle that ran the Mode block again.
     * A different turtle loads its own key and mode; the same turtle only
     * refreshes the tonic, so edits to the mode are kept.
     * @param {object} turtle - The turtle that ran the Mode block.
     */
    useTurtle(turtle) {
        if (turtle && turtle !== this._turtle) {
            // Drop the previous turtle's pending rotation and Undo history so
            // neither can write its pattern into the new turtle's blocks.
            // _cancelAnimations() does not stop the shared synth.
            this._cancelAnimations();
            this._undoStack = [];
            this._turtle = turtle;
            this._modeBlock = this.logo.modeBlock;
            this._syncPitchFromKey();
            this._setMode();
            return;
        }
        // Same turtle: its key may have changed. Follow the Set key block that
        // just ran, and refresh the tonic and the label only. Writing the
        // widget's selection back here would overwrite edits the user made to
        // the blocks (for example major changed to dorian).
        this._modeBlock = this.logo.modeBlock;
        this._syncPitchFromKey();
        this._setModeName(false);
    }

    _setMode() {
        // Read in the current mode to start.
        const currentModeName = keySignatureToMode(this._turtle.singer.keySignature);
        const currentMode = MUSICALMODES[currentModeName[1]];
        if (!currentMode) {
            return;
        }

        // _loadMode covers a different native EDO and a same-EDO temperament drift.
        // Pass the tuning dropdown once it exists, so it follows a tuning change.
        this._loadMode(currentModeName[1], currentMode, this._edoSelect || null);
    }

    _loadMode(modeName, mode, edoSelect) {
        const custom = getSavedCustomModes().find(m => m.name === modeName);
        const nativeEDO = custom && custom.edo ? custom.edo : null;
        const modeEDO = nativeEDO || this._activeEDO;
        const savedKey = custom && custom.temperamentKey ? custom.temperamentKey : null;
        // A mode carries its tuning. Adopt the saved key when it serves the
        // mode's pitch count, otherwise equal N; never draw one tuning's ring
        // over another tuning's playback.
        const savedKeyMatches =
            savedKey &&
            this._isKnownTemperament(savedKey) &&
            this._isValidEDO(modeEDO) &&
            getCurrentEDO(savedKey) === modeEDO;
        if (nativeEDO && nativeEDO !== this._activeEDO) {
            const oldEDO = this._activeEDO;
            this._cacheState(oldEDO);
            this._activeTemperamentKey = savedKeyMatches
                ? savedKey
                : this._temperamentKeyForEDO(nativeEDO);
            this._rebuildWheel(nativeEDO, edoSelect);
            this.textMsg(
                //.TRANS: %1 is the mode name, %2 and %3 are the new and old number of notes per octave.
                _("Mode %1 is %2-EDO; tuning switched from %3-EDO to %2-EDO.")
                    .replace(/%2/g, nativeEDO)
                    .replace(/%3/g, oldEDO)
                    .replace(/%1/g, () => modeName),
                3000
            );
        } else if (
            savedKeyMatches &&
            (savedKey !== this._activeTemperamentKey || savedKey !== this.logo.synth.inTemperament)
        ) {
            const savedName = TEMPERAMENT[savedKey]?.name || savedKey;
            this._activeTemperamentKey = savedKey;
            this._rebuildWheel(modeEDO, edoSelect);
            this.textMsg(
                //.TRANS: %1 is the mode name, %2 is the temperament name.
                _("Mode %1 restored temperament %2.").replace(/%[12]/g, match =>
                    match === "%1" ? modeName : savedName
                ),
                3000
            );
        }
        // Built-in mode patterns are resolved via _modeStepPattern so
        // non-EDO temperaments use ratio-derived steps. Custom modes carry
        // EDO-specific patterns already, so use the passed mode directly.
        const isCustom = !MUSICALMODES[modeName];
        const pattern = isCustom ? mode : nativeEDO ? mode : this._modeStepPattern(modeName, null);
        this._applyModePattern(pattern);
        // Cache under the active EDO: a restore may have rebuilt to a different pitch count.
        if (nativeEDO) {
            this._cacheState(this._activeEDO);
        }
        this._setModeName();
    }

    /** Applies a step-count pattern to _selectedNotes and the note wheel. */
    _applyModePattern(pattern) {
        const n = this._activeEDO;
        this._selectedNotes = this._blankNotes(n);

        let pos = 0;
        for (let k = 0; k < pattern.length && pos < n; k++) {
            this._selectedNotes[pos] = true;
            pos += pattern[k];
        }

        for (let i = 0; i < n; i++) {
            if (this._selectedNotes[i]) {
                this._noteWheel.navItems[i].navItem.show();
            } else {
                this._noteWheel.navItems[i].navItem.hide();
            }
        }
    }

    // ── Invert ────────────────────────────────────────────────────

    _invert() {
        if (this._locked) {
            return;
        }

        this._locked = true;
        this._saveState();
        this.__invertOnePair(1);
    }

    __invertOnePair(i) {
        const n = this._activeEDO;
        const tmp = this._selectedNotes[i];
        this._selectedNotes[i] = this._selectedNotes[n - i];
        this._selectedNotes[n - i] = tmp;

        if (this._selectedNotes[i]) {
            this._noteWheel.navItems[i].navItem.show();
        } else {
            this._noteWheel.navItems[i].navItem.hide();
        }

        if (this._selectedNotes[n - i]) {
            this._noteWheel.navItems[n - i].navItem.show();
        } else {
            this._noteWheel.navItems[n - i].navItem.hide();
        }

        if (i === Math.floor((n - 1) / 2)) {
            this._setModeName();
            this._locked = false;
        } else {
            this._setAnimationTimeout(() => {
                this.__invertOnePair(i + 1);
            }, ModeWidget.ROTATESPEED);
        }
    }

    // ── Reset ─────────────────────────────────────────────────────

    /**
     * Resets the note wheel to a blank custom mode (only the root note
     * selected) so the user can define a new mode by clicking notes.
     * @returns {void}
     */
    _resetToCustom() {
        this._saveState();
        this._selectedNotes = this._blankNotes(this._activeEDO);
        this._selectedModeName = "";
        this._resetNotes();
        this._updateModeDisplay("");
        this._syncModeBlockName();
    }

    _resetNotes() {
        for (let i = 0; i < this._selectedNotes.length; i++) {
            if (this._selectedNotes[i]) {
                this._noteWheel.navItems[i].navItem.show();
            } else {
                this._noteWheel.navItems[i].navItem.hide();
            }
            this._playWheel.navItems[i].navItem.hide();
        }
    }

    // ── Rotate ────────────────────────────────────────────────────
    _finishRotation() {
        if (this._selectedNotes[0]) {
            this._setModeName();
            this._locked = false;
            this._rotationTries = 0;
        } else if ((this._rotationTries || 0) < this._activeEDO - 1) {
            this._rotationTries = (this._rotationTries || 0) + 1;
            // Preserve the rotated interval pattern and try the next
            // root-selected rotation; leave endpoints unchanged and bound
            // retries to activeEDO steps to avoid infinite loops.
            if (this._rotationDir === "left") {
                this._performLeftRotation();
            } else {
                this._performRightRotation();
            }
        } else {
            this._setModeName();
            this._locked = false;
            this._rotationTries = 0;
        }
    }

    _performRightRotation() {
        const n = this._activeEDO;
        this._newPattern = [];
        this._newPattern.push(this._selectedNotes[n - 1]);
        for (let i = 0; i < n - 1; i++) {
            this._newPattern.push(this._selectedNotes[i]);
        }
        this.__rotateRightOneCell(1);
    }

    _performLeftRotation() {
        const n = this._activeEDO;
        this._newPattern = [];
        for (let i = 1; i < n; i++) {
            this._newPattern.push(this._selectedNotes[i]);
        }
        this._newPattern.push(this._selectedNotes[0]);
        this.__rotateLeftOneCell(n - 1);
    }

    _rotateRight() {
        if (this._locked) {
            return;
        }

        this._locked = true;
        this._saveState();
        this._rotationDir = "right";
        this._rotationTries = 0;
        this._performRightRotation();
    }

    __rotateRightOneCell(i) {
        this._selectedNotes[i] = this._newPattern[i];
        if (this._selectedNotes[i]) {
            this._noteWheel.navItems[i].navItem.show();
        } else {
            this._noteWheel.navItems[i].navItem.hide();
        }

        if (i === 0) {
            this._setAnimationTimeout(() => {
                this._finishRotation();
            }, ModeWidget.ROTATESPEED);
        } else {
            this._setAnimationTimeout(() => {
                this.__rotateRightOneCell((i + 1) % this._activeEDO);
            }, ModeWidget.ROTATESPEED);
        }
    }

    _rotateLeft() {
        if (this._locked) {
            return;
        }

        this._locked = true;
        this._saveState();
        this._rotationDir = "left";
        this._rotationTries = 0;
        this._performLeftRotation();
    }

    __rotateLeftOneCell(i) {
        this._selectedNotes[i] = this._newPattern[i];
        if (this._selectedNotes[i]) {
            this._noteWheel.navItems[i].navItem.show();
        } else {
            this._noteWheel.navItems[i].navItem.hide();
        }

        if (i === 0) {
            this._setAnimationTimeout(() => {
                this._finishRotation();
            }, ModeWidget.ROTATESPEED);
        } else {
            this._setAnimationTimeout(() => {
                this.__rotateLeftOneCell(i - 1);
            }, ModeWidget.ROTATESPEED);
        }
    }

    // ── Play ──────────────────────────────────────────────────────

    _playAll() {
        if (this._locked) {
            return;
        }

        this.logo.synth.stop();
        this._locked = true;

        const n = this._activeEDO;
        this._notesToPlay = [];
        for (let i = 0; i < n; i++) {
            if (this._selectedNotes[i]) {
                this._notesToPlay.push(i);
            }
        }

        this._notesToPlay.push(n);
        for (let i = n - 1; i > -1; i--) {
            if (this._selectedNotes[i]) {
                this._notesToPlay.push(i);
            }
        }

        this._lastNotePlayed = null;
        if (this._playing) {
            this.__playNextNote(0);
        }
    }

    __playNextNote(i) {
        const n = this._activeEDO;
        const time = this._noteValue + 0.125;

        if (i > this._notesToPlay.length - 1) {
            this._setAnimationTimeout(() => {
                this._playing = false;
                this._setPlayButtonIcon("play-button.svg", _("Play all"));
                this._resetNotes();
                this._locked = false;
            }, 1000 * time);
            return;
        }

        this._setAnimationTimeout(() => {
            if (this._lastNotePlayed !== null) {
                this._playWheel.navItems[this._lastNotePlayed % n].navItem.hide();
            }

            const note = this._notesToPlay[i];
            this._playWheel.navItems[note % n].navItem.show();
            this._lastNotePlayed = note;

            this._triggerNote(note, n);
            if (this._playing) {
                this.__playNextNote(i + 1);
            } else {
                this._locked = false;
                this._setAnimationTimeout(() => this._resetNotes(), ModeWidget.RESET_NOTES_DELAY);
            }
        }, 1000 * time);
    }

    _triggerNote(note, edo) {
        const ks = this._turtle.singer.keySignature;

        const result = getNonEDOFrequency(note, 4, this._activeTemperamentKey, ks);
        if (result) {
            this.logo.synth.trigger(0, result.freq, this._noteValue, DEFAULTVOICE, null, null);
            return;
        }

        if (edo === 12) {
            const noteToPlay = getNote(this._pitch, 4, note, ks, false, null, this.errorMsg);
            this.logo.synth.trigger(
                0,
                normalizeNoteAccidentals(noteToPlay[0]) + noteToPlay[1],
                this._noteValue,
                DEFAULTVOICE,
                null,
                null
            );
        } else {
            // Use the active temperament directly: _temperamentKeyForEDO maps a
            // non-EDO pitch count to an EQUAL temperament (19 -> equal19), which
            // would play the wrong tuning. _activeTemperamentKey always
            // holds the real temperament (equal or ratio-based).
            const freq = pitchToFrequency(
                this._pitch,
                4,
                Math.round(note * (1200 / edo)),
                ks,
                this._activeTemperamentKey
            );
            this.logo.synth.trigger(0, freq, this._noteValue, DEFAULTVOICE, null, null);
        }
    }

    _playNote(i) {
        this._triggerNote(i, this._activeEDO);
    }

    // ── Undo / Clear ──────────────────────────────────────────────

    _saveState() {
        const state = JSON.stringify(this._selectedNotes);
        if (state !== last(this._undoStack)) {
            this._undoStack.push(state);
        }
    }

    _undo() {
        if (this._undoStack.length > 0) {
            if (this._playing) {
                this.logo.synth.stop();
            }
            this._cancelAnimations();
            this._setPlayButtonIcon("play-button.svg", _("Play all"));
            const prevState = JSON.parse(this._undoStack.pop());
            for (let i = 0; i < this._activeEDO; i++) {
                this._selectedNotes[i] = prevState[i];
            }
            this._selectedNotes[0] = true;
            this._resetNotes();
            this._setModeName();
        }
    }

    _clear() {
        this._saveState();
        if (this._playing) {
            this.logo.synth.stop();
        }
        this._cancelAnimations();
        this._setPlayButtonIcon("play-button.svg", _("Play all"));
        this._selectedNotes[0] = true;
        for (let i = 1; i < this._activeEDO; i++) {
            this._selectedNotes[i] = false;
        }
        this._resetNotes();
        this._setModeName();
    }

    // ── Mode calculation ──────────────────────────────────────────

    _calculateMode() {
        const n = this._activeEDO;
        const currentMode = [];
        let j = 1;
        for (let i = 1; i < n; i++) {
            if (this._selectedNotes[i]) {
                currentMode.push(j);
                j = 1;
            } else {
                j += 1;
            }
        }
        currentMode.push(j);
        return currentMode;
    }

    _findModeNameForPattern(pattern) {
        const patternKey = pattern.join(",");

        // Check custom modes first — they take priority over built-in modes
        // when patterns match, since they are EDO-specific.
        const savedByName = new Map(getSavedCustomModes().map(m => [m.name, m]));
        for (const mode of this._customModeNames) {
            if (!(mode in MUSICALMODES)) {
                continue;
            }
            // Customs are EDO-specific: a rescaled cross-EDO pattern can
            // collapse onto a built-in (e.g. 41-EDO major onto 12-EDO major),
            // so only match customs authored at the active EDO. Entries
            // without edo predate that field and keep matching as before.
            const nativeEDO = savedByName.get(mode)?.edo;
            if (nativeEDO && nativeEDO !== this._activeEDO) {
                continue;
            }
            const modePattern = this._modeStepPattern(mode, null);
            if (modePattern && modePattern.join(",") === patternKey) {
                return mode;
            }
        }

        // If no custom mode matched, check built-in modes.
        for (const mode in MUSICALMODES) {
            if (this._customModeNames.has(mode)) {
                continue;
            }
            const modePattern = this._modeStepPattern(mode, null);
            if (modePattern && modePattern.join(",") === patternKey) {
                return mode;
            }
        }

        return null;
    }

    /**
     * Show the mode name for the current selection and, by default, write it
     * into the Set key block the widget edits.
     * @param {boolean} [writeBlocks=true] - false only refreshes the label.
     */
    _setModeName(writeBlocks = true) {
        const currentMode = this._calculateMode();
        const currentKey = keySignatureToMode(this._turtle.singer.keySignature)[0];
        const matchedMode = this._findModeNameForPattern(currentMode);

        if (matchedMode) {
            this._selectedModeName = matchedMode;
            if (writeBlocks && this._modeBlock !== null) {
                const modeBlock = this.blocks.blockList[this._modeBlock];
                if (modeBlock && modeBlock.name === "modename") {
                    modeBlock.value = matchedMode;
                    modeBlock.text.text = _(matchedMode);
                    modeBlock.updateCache();

                    const parent = this.blocks.blockList[modeBlock.connections[0]];
                    const notenameBlock =
                        parent?.name === "setkey2" && this.blocks.blockList[parent.connections[1]];
                    if (notenameBlock?.name === "notename") {
                        notenameBlock.value = currentKey;
                        notenameBlock.text.text = _(currentKey);
                        notenameBlock.updateCache();
                    }
                }
                this.refreshCanvas();
            }

            const name = currentKey + " " + _(matchedMode);
            if (this._nameInput) {
                this._nameInput.value = _(matchedMode);
            }
            this._updateModeDisplay(name);
            return;
        }

        this._updateModeDisplay("");
        if (this._nameInput) {
            this._nameInput.value = "";
        }
    }

    // ── Block sync ────────────────────────────────────────────────

    /**
     * Sync the modename block in the workspace with the stored mode name.
     * Called after EDO switches to keep the block value consistent with
     * the widget display, without re-deriving the name from the (possibly
     * translated) note pattern.
     */
    _syncModeBlockName() {
        if (this._modeBlock === null) {
            return;
        }
        const modeBlock = this.blocks.blockList[this._modeBlock];
        if (modeBlock && modeBlock.name === "modename") {
            modeBlock.value = this._selectedModeName;
            modeBlock.text.text = _(this._selectedModeName);
            modeBlock.updateCache();
        }
        this.refreshCanvas();
    }

    // Only the mode table's label cell shows the current mode name; the window
    // title stays "custom mode" (set once in the constructor). Updating it here
    // used to overwrite that title, which also broke isReinitWidgetTitle()'s
    // title === "custom mode" check once any mode had been displayed, silently
    // disabling reinitialization when the connected block changes.
    _updateModeDisplay(name) {
        this._modeLabelCell.textContent = name;
    }

    // ── Save / export ─────────────────────────────────────────────

    /**
     * Register a dynamic equal-temperament entry for an EDO that has no
     * built-in TEMPERAMENT entry, so getCurrentEDO() returns the correct
     * pitch count during playback.
     * @param {number} edo - Equal divisions of the octave
     * @returns {string} The temperament key (e.g. "equal41")
     */
    _ensureTempKey(edo) {
        const key = "equal" + edo;
        if (!TEMPERAMENT[key]) {
            TEMPERAMENT[key] = {
                isEDO: true,
                edo,
                name: edo + "-EDO Equal",
                description: edo + " Equal Divisions of the Octave",
                ratios: Array.from({ length: edo + 1 }, (_, i) => Math.pow(2, i / edo)),
                octaveRatio: 2,
                generator: null,
                pitchNumber: edo
            };
        }
        return key;
    }

    _temperamentKeyForEDO(edo) {
        const map = {
            5: "equal5",
            7: "equal7",
            12: "equal",
            17: "equal17",
            19: "equal19",
            31: "equal31"
        };
        if (map[edo]) {
            return map[edo];
        }
        return this._ensureTempKey(edo);
    }

    _pitchNameAndOctave(j) {
        if (this._activeEDO === 12) {
            // Movable-do solfege relative to the key signature (matches playback).
            return [NOTESTABLE[(j + 1) % 12], 4];
        }
        const [name, octave] = numberToPitch(j, this._activeTemperamentKey, "A", 0, this.activity);
        // numberToPitch can return [undefined, NaN] when the temperament's
        // per-note data is incomplete (e.g. the built-in "custom" entry or a
        // saved custom temperament without octave digits). Fall back to the
        // deterministic name/octave used by numberToPitch's true-EDO branch.
        if (typeof octave !== "number" || isNaN(octave) || !name) {
            const edoNames = generateNoteNames(this._activeEDO);
            let aIndex = edoNames.indexOf("A");
            if (aIndex === -1) {
                aIndex = Math.round((9 / 12) * this._activeEDO);
            }
            const nameIndex =
                (((j + aIndex) % this._activeEDO) + this._activeEDO) % this._activeEDO;
            return [edoNames[nameIndex], Math.floor((j + aIndex) / this._activeEDO) + 4];
        }
        return [name, octave + 4];
    }

    _createSclSharePopup(anchor) {
        createSharePopup(
            "sclSharePopup",
            [
                [_("Export .scl"), () => this._exportScl()],
                [_("Export JSON"), () => this._exportJson()],
                [_("Import"), () => this._importFile()]
            ],
            anchor
        );
    }

    /**
     * Find the equal division of the octave an imported .scl mode sits on.
     * A mode on n-EDO also fits every multiple of n, so the search can't
     * just take the finest grid that fits: that read a 12-EDO major scale
     * back as 48-EDO and switched the project's temperament with it. The
     * wheel's current EDO wins when the file fits it; otherwise the
     * coarsest grid that holds every pitch.
     * @param {Array<{cents: number}>} pitches - The .scl pitches above 1/1
     * @returns {{edo: number, pattern: number[]}|null}
     */
    _findEdoSteps(pitches) {
        const candidates = [];
        for (let edo = TuningFormats.EDO_MIN; edo <= TuningFormats.EDO_MAX; edo++) {
            candidates.push(edo);
        }
        if (candidates.includes(this._activeEDO)) {
            candidates.splice(candidates.indexOf(this._activeEDO), 1);
            candidates.unshift(this._activeEDO);
        }

        for (const edo of candidates) {
            const step = 1200 / edo;
            const steps = [];
            let prevStepCount = 0;
            for (const pitch of pitches) {
                const stepCount = Math.round(pitch.cents / step);
                const deviation = Math.abs(pitch.cents - stepCount * step);
                if (deviation > 0.5 || stepCount <= prevStepCount) break;
                steps.push(stepCount - prevStepCount);
                prevStepCount = stepCount;
            }
            if (steps.length === pitches.length && prevStepCount === edo) {
                return { edo, pattern: steps };
            }
        }
        return null;
    }

    _modeExportData() {
        const pattern = this._calculateMode();
        const edo = this._activeEDO;
        if (!pattern || pattern.length === 0) {
            this.errorMsg(_("No mode to export."));
            return null;
        }
        // Same rule as _saveCustomMode(): import refuses a tonic-only
        // pattern, so exporting one would write a file that can't be read back.
        if (pattern.length < 2) {
            this.errorMsg(_("A mode needs at least one note in addition to the tonic."));
            return null;
        }
        return { pattern, edo };
    }

    _exportScl() {
        const data = this._modeExportData();
        if (!data) return;
        const { pattern, edo } = data;

        const name = this._findModeNameForPattern(pattern) || "custom";
        const lines = [];
        lines.push("! mode.scl");
        lines.push("!");
        lines.push(name);
        lines.push(String(pattern.length));

        let cumulativeCents = 0;
        for (let i = 0; i < pattern.length; i++) {
            cumulativeCents += pattern[i] * (1200 / edo);
            lines.push(cumulativeCents.toFixed(2));
        }

        const content = lines.join("\n") + "\n";
        downloadTextFile(content, "mode-" + edo + "edo.scl");
    }

    _exportJson() {
        const data = this._modeExportData();
        if (!data) return;
        const { pattern, edo } = data;

        const name = this._findModeNameForPattern(pattern) || "custom";
        const content = JSON.stringify({ name, edo, pattern }, null, 2);
        downloadTextFile(content, "mode-" + edo + "edo.json");
    }

    _resolveBuiltInCollision(name, edo) {
        const customLower = new Set(getSavedCustomModes().map(m => m.name.toLowerCase()));
        if (
            Object.keys(MUSICALMODES).some(
                k => k.toLowerCase() === name.toLowerCase() && !customLower.has(k.toLowerCase())
            )
        ) {
            return name + " (" + edo + " EDO)";
        }
        return name;
    }

    _parseImportText(parseFn, text, errorPrefix) {
        try {
            return parseFn(text);
        } catch (e) {
            this.errorMsg(errorPrefix + e.message);
            return null;
        }
    }

    _parseImportFile(data) {
        const ext = (data.file.name || "").toLowerCase();
        if (ext.endsWith(".json")) {
            const def = this._parseImportText(
                TuningFormats.parseModeJson,
                data.text,
                _("Error reading JSON file: ")
            );
            if (!def) return null;
            return {
                edo: def.edo,
                pattern: def.pattern,
                name: def.name || data.file.name.replace(/\.json$/i, "")
            };
        }
        if (ext.endsWith(".scl")) {
            const result = this._parseImportText(
                TuningFormats.parseSclFile,
                data.text,
                _("Error reading .scl file: ")
            );
            if (!result) return null;
            const edoResult = this._findEdoSteps(result.pitches);
            if (!edoResult) {
                // Ratio tunings (just intonation, meantone) fail here by design;
                // say where they do import. A second string, so the first keeps
                // its existing translations.
                this.errorMsg(
                    _(
                        "Not a valid EDO mode. Import requires a mode that fits an equal division of the octave."
                    ) +
                        " " +
                        _("For a ratio-based tuning, import the file in the temperament widget.")
                );
                return null;
            }
            return {
                edo: edoResult.edo,
                pattern: edoResult.pattern,
                name: result.description || data.file.name.replace(/\.scl$/i, "")
            };
        }
        this.errorMsg(_("Unsupported file type. Use .json or .scl."));
        return null;
    }

    _applyImportedMode(foundEdo, foundPattern, name) {
        const key = this._temperamentKeyForEDO(foundEdo);
        this._cacheState(this._activeEDO);
        this.logo.synth.inTemperament = key;
        this._activeTemperamentKey = key;
        this._rebuildWheel(foundEdo);
        this._applyModePattern(foundPattern);
        this._selectedModeName = name;
        // A .scl file doesn't say which EDO it was written on, so the import
        // picks one (the current wheel when the file fits it, otherwise the
        // coarsest grid that does); name it, so a 12-EDO file landing on a
        // 24-EDO wheel, or whole tone becoming 6-EDO, isn't a surprise.
        this.textMsg(_("Mode imported: ") + name + " (" + foundEdo + "-EDO)", 3000);
        this._updateModeDisplay(name);
        if (this._modeBlock !== null) {
            const modeBlock = this.blocks.blockList[this._modeBlock];
            if (modeBlock && modeBlock.name === "modename") {
                modeBlock.value = name;
                modeBlock.text.text = _(name);
                modeBlock.updateCache();
            }
            this.refreshCanvas();
        }
    }

    _importFile() {
        readTextFile("myModeSclFile", (err, data) => {
            if (err) {
                this.errorMsg(err.message);
                return;
            }
            if (!data) {
                return;
            }
            const parsed = this._parseImportFile(data);
            if (!parsed) return;
            const name = this._resolveBuiltInCollision(parsed.name, parsed.edo);
            // The import retunes to _temperamentKeyForEDO(parsed.edo) in
            // _applyImportedMode below; store that target key, not the
            // still-previous _activeTemperamentKey.
            if (
                !this._saveCustomMode(
                    name,
                    parsed.pattern,
                    parsed.edo,
                    this._temperamentKeyForEDO(parsed.edo)
                )
            ) {
                return;
            }
            this._applyImportedMode(parsed.edo, parsed.pattern, name);
        });
    }

    _save() {
        const n = this._activeEDO;
        const label = this._modeLabelCell.textContent;
        const modeName = label && label !== "\u00a0" ? label : _("custom");

        // Save a stack of pitches to be used with the matrix.
        let newStack = [
            [0, ["action", { collapsed: true }], 150, 100, [null, 1, 2, null]],
            [1, ["text", { value: modeName }], 0, 0, [0]]
        ];
        let previousBlock = 0;
        const modeLength = this._calculateMode().length;
        let p = 0;

        for (let i = 0; i < n; i++) {
            // Reverse the order so that Do is last.
            const j = n - 1 - i;
            if (!this._selectedNotes[j]) {
                continue;
            }
            p += 1;
            const [pitch, octave] = this._pitchNameAndOctave(j);
            const pitchidx = newStack.length;
            const notenameidx = pitchidx + 1;
            const octaveidx = pitchidx + 2;

            if (p === modeLength) {
                newStack.push([
                    pitchidx,
                    "pitch",
                    0,
                    0,
                    [previousBlock, notenameidx, octaveidx, null]
                ]);
            } else {
                newStack.push([
                    pitchidx,
                    "pitch",
                    0,
                    0,
                    [previousBlock, notenameidx, octaveidx, pitchidx + 3]
                ]);
            }
            newStack.push([notenameidx, ["solfege", { value: pitch }], 0, 0, [pitchidx]]);
            newStack.push([octaveidx, ["number", { value: octave }], 0, 0, [pitchidx]]);
            previousBlock = pitchidx;
        }

        this.blocks.loadNewBlocks(newStack);
        this.textMsg(_("New action block generated."), 3000);

        // And save a stack of pitchnumbers to be used with the define mode.
        newStack = [
            [0, ["definemode", { collapsed: true }], 150, 150, [null, 1, 3, 2]],
            [1, ["text", { value: modeName }], 0, 0, [0]],
            [2, "hidden", 0, 0, [0, null]]
        ];
        previousBlock = 0;
        p = 0;

        for (let i = 0; i < n; i++) {
            if (!this._selectedNotes[i]) {
                continue;
            }
            p += 1;
            const idx = newStack.length;
            if (p === modeLength) {
                newStack.push([idx, "pitchnumber", 0, 0, [previousBlock, idx + 1, null]]);
            } else {
                newStack.push([idx, "pitchnumber", 0, 0, [previousBlock, idx + 1, idx + 2]]);
            }
            newStack.push([idx + 1, ["number", { value: i }], 0, 0, [idx]]);
            previousBlock = idx;
        }

        // This only adds blocks to the workspace, so it is not a widget timer:
        // closing the widget right after Save must not drop the Define Mode block.
        // It is skipped if the workspace was cleared for another project meanwhile.
        // runAfterLoad() waits for any load in progress, so the check is made
        // right before these blocks are loaded, not while they sit in the queue.
        // A failed load drops the waiting callback, so wait again after it
        // (on the next tick, once the loader has moved on to any queued load).
        const workspaceClears = this.activity.workspaceClears;
        const loadDefineMode = () => {
            if (this.activity.workspaceClears !== workspaceClears) return;
            // Another waiting callback may have started a load first.
            if (this.blocks.isLoading()) {
                waitForLoads();
                return;
            }
            this.blocks.loadNewBlocks(newStack);
        };
        const waitForLoads = () => {
            this.blocks.runAfterLoad(loadDefineMode, () => setTimeout(waitForLoads, 0));
        };
        setTimeout(waitForLoads, 2000);
    }

    /** Title font size for a wheel of `count` slices, clamped to the widget's limits. */
    _titleFontSize(count) {
        return Math.min(
            ModeWidget.MAX_TITLE_FONT_SIZE,
            Math.max(
                ModeWidget.MIN_TITLE_FONT_SIZE,
                Math.floor(ModeWidget.TITLE_FONT_SCALE / count)
            )
        );
    }

    /**
     * Hides labels on slices too narrow to hold them. A hidden label is not
     * lost: hovering its slice reveals it, and selecting the slice keeps it
     * shown (see `_syncNarrowLabels`).
     */
    _hideNarrowLabels(wheel) {
        if (!Array.isArray(wheel.navItems)) {
            return;
        }
        const labelRadius =
            (ModeWidget.MODE_WHEEL_MIN_RADIUS + ModeWidget.MODE_WHEEL_MAX_RADIUS) / 2;
        const fontSize = this._titleFontSize(wheel.navItems.length);
        for (const item of wheel.navItems) {
            const title = typeof item.title === "string" ? item.title.trim() : "";
            if (
                !Number.isFinite(item.sliceAngle) ||
                title.length === 0 ||
                !item.navTitle ||
                !item.navItem
            ) {
                continue;
            }
            const available = getModeSliceArc(wheel.wheelRadius, item.sliceAngle, labelRadius);
            // Roughly 0.6em per character is the usual sans-serif advance width.
            item._narrow = available < fontSize * 0.6 * title.length;
            if (item._narrow) {
                item.navItem.mouseover(() => item.navTitle.show());
                item.navItem.mouseout(() => {
                    if (!item.selected) {
                        item.navTitle.hide();
                    }
                });
            } else {
                item.navTitle.show();
            }
        }
        // createWheel() force-selects the root slice, so honour any selection
        // already in place instead of hiding labels unconditionally.
        this._syncNarrowLabels(wheel);
    }

    /** Keeps the selected narrow slice's label visible; hides the rest. */
    _syncNarrowLabels(wheel) {
        if (!Array.isArray(wheel.navItems)) {
            return;
        }
        for (const item of wheel.navItems) {
            if (!item._narrow || !item.navTitle) {
                continue;
            }
            item.navTitle[item.selected ? "show" : "hide"]();
        }
    }

    _piemenuMode() {
        const n = this._activeEDO;
        // One floored array feeds all three rings, so they stay aligned.
        const proportional = enforceMinSliceAngles(
            getTemperamentSliceAngles(this._activeTemperamentKey, n),
            ModeWidget.MIN_SLICE_DEGREES
        );
        // Slice i spans pitch i..i+1; the helper's slice 0 held the wrap gap.
        const sliceAngles = rotateSliceAngles(proportional);
        const navAngle = Array.isArray(sliceAngles) ? -90 + sliceAngles[0] / 2 : -90;

        // Explicitly clear any existing wheels and leftover SVG slices before
        // rendering with the current EDO count.
        this._clearPieMenu();

        // Only the piemenu open/close methods toggle these divs; a rebuild must
        // not re-show the note wheel while the mode piemenu is open.
        if (!this._modePiemenuOpen) {
            this._meterWheelDiv.style.display = "";
        }

        this._modeWheel = new wheelnav(
            "modeWidgetWheelDiv",
            null,
            ModeWidget.WHEELSIZE,
            ModeWidget.WHEELSIZE
        );
        this._noteWheel = new wheelnav("_noteWheel", this._modeWheel.raphael);
        this._playWheel = new wheelnav("_playWheel", this._modeWheel.raphael);

        this._createModeWheel(n, sliceAngles, navAngle);
        this._createNoteWheel(n, sliceAngles, navAngle);
        this._createPlayWheel(n, sliceAngles, navAngle);
        this._wireWheelEvents(n);
    }

    _createModeWheel(n, sliceAngles, navAngle) {
        const titleFontSize = this._titleFontSize(n);
        configureWheel(this._modeWheel, {
            colors: platformColor.modeWheelcolors,
            minRadius: ModeWidget.MODE_WHEEL_MIN_RADIUS,
            maxRadius: ModeWidget.MODE_WHEEL_MAX_RADIUS,
            clickModeRotate: false,
            selectionPaths: true,
            titleFont: "400 " + titleFontSize + "px sans-serif",
            navAngle: navAngle,
            animatetime: 0
        });
        this._modeWheel.initWheel(Array.from({ length: n }, (_, i) => String(i)));
        applySliceAngles(this._modeWheel, sliceAngles);
        this._modeWheel.createWheel();
        this._hideNarrowLabels(this._modeWheel);
    }

    _createNoteWheel(n, sliceAngles, navAngle) {
        configureWheel(this._noteWheel, {
            colors: platformColor.noteValueWheelcolors,
            minRadius: 0.75,
            maxRadius: 0.9,
            clickModeRotate: false,
            selectionPaths: true,
            titleRotateAngle: 90,
            navAngle: navAngle,
            animatetime: 0
        });

        // Reconcile selectedNotes: preserve existing, ensure index 0 is always true
        this._selectedNotes = this._reconcileNotes(this._selectedNotes, n);

        // Slice 0: blank (no X toggle — root is always selected)
        // Slices 1..n-1: "x" toggle (dynamic EDO layout)
        this._noteWheel.initWheel([" ", ...new Array(n - 1).fill("x")]);
        applySliceAngles(this._noteWheel, sliceAngles);
        this._noteWheel.createWheel();
    }

    _createPlayWheel(n, sliceAngles, navAngle) {
        configureWheel(this._playWheel, {
            colors: [platformColor.orange],
            minRadius: 0.3,
            maxRadius: 0.4,
            clickModeRotate: false,
            selectionPaths: true,
            titleRotateAngle: 90,
            navAngle: navAngle,
            animatetime: 0
        });

        this._playWheel.initWheel(new Array(n).fill(" "));
        applySliceAngles(this._playWheel, sliceAngles);
        this._playWheel.createWheel();

        for (let i = 0; i < n; i++) {
            this._playWheel.navItems[i].navItem.hide();
        }
    }

    _wireWheelEvents(n) {
        const __setNote = () => {
            this._syncNarrowLabels(this._modeWheel);
            const i = this._modeWheel.selectedNavItemIndex;
            if (i === 0) {
                return;
            }
            this._saveState();
            this._selectedNotes[i] = true;
            this._noteWheel.navItems[i].navItem.show();
            this._playNote(i);
            this._setModeName();
        };

        const __clearNote = () => {
            const i = this._noteWheel.selectedNavItemIndex;
            if (i === 0) {
                return; // Root note cannot be deselected
            }
            this._noteWheel.navItems[i].navItem.hide();
            this._saveState();
            this._selectedNotes[i] = false;
            this._setModeName();
        };

        for (let i = 0; i < n; i++) {
            this._modeWheel.navItems[i].navigateFunction = __setNote;
            this._noteWheel.navItems[i].navigateFunction = __clearNote;
            if (!this._selectedNotes[i]) {
                this._noteWheel.navItems[i].navItem.hide();
            }
        }
    }

    _onModePieButtonClick() {
        if (this._modePiemenuOpen) {
            this._closeModePiemenu();
            return;
        }
        this._piemenuModes();
    }

    /**
     * Opens the standard mode piemenu (same as the modeName block piemenu)
     * via piemenus.js piemenuModes on the global wheelDiv. The onSelect
     * callback applies the selected mode to the scalar builder via _loadMode.
     * @returns {void}
     */
    _piemenuModes() {
        if (this._modePiemenuOpen) return;
        this._modePiemenuOpen = true;

        // Hide the note wheel while the mode piemenu is visible.
        this._meterWheelDiv.style.display = "none";

        // Reparent wheelDiv into the widget body so the pie menu opens
        // inside the ModeWidget, not floating over the canvas.
        const wheelDiv = docById("wheelDiv");
        if (wheelDiv && this.widgetWindow) {
            this._wheelDivOriginalParent = wheelDiv.parentNode;
            const body = this.widgetWindow.getWidgetBody();
            if (body) {
                body.appendChild(wheelDiv);
                wheelDiv.style.position = "absolute";
                wheelDiv.style.left = "0";
                wheelDiv.style.top = "0";
            }
        }

        const widget = this;
        const mockBlock = {
            value: this._selectedModeName,
            text: { text: "" },
            container: {
                x: 200,
                y: 200,
                setChildIndex: () => {},
                children: { length: 1 }
            },
            updateCache: () => {},
            blocks: {
                stageClick: false,
                blockScale: 1,
                turtles: this.turtles,
                blockList: {}
            },
            activity: this.activity,
            connections: [null]
        };
        this._mockBlock = mockBlock;

        // Delegate to the standard piemenu with a direct callback — no monkey-patch.
        piemenuModes(mockBlock, this._selectedModeName, modeName => {
            if (modeName) {
                widget._selectedModeName = modeName;
                const mode = MUSICALMODES[modeName];
                const custom = getSavedCustomModes().find(m => m.name === modeName);
                const pattern = mode || (custom && custom.pattern);
                if (pattern) {
                    widget._closeModePiemenu();
                    widget._loadMode(modeName, pattern, widget._edoSelect);
                }
            }
        });

        // Scale the 600px pie menu to fit inside the ~350px widget body.
        if (wheelDiv) {
            const body = this.widgetWindow && this.widgetWindow.getWidgetBody();
            const bodyW = body ? body.offsetWidth || 350 : 350;
            const bodyH = body ? body.offsetHeight || 300 : 300;
            const scale = Math.min(bodyW / 600, bodyH / 600, 0.6);
            wheelDiv.style.transform = "scale(" + scale + ")";
            wheelDiv.style.transformOrigin = "top left";
            wheelDiv.style.left = Math.round((bodyW - 600 * scale) / 2) + "px";
            wheelDiv.style.top = "0px";
        }

        // Disable opening animation on all wheels.
        for (const k of ["_modeWheel", "_modeGroupWheel", "_modeNameWheel", "_exitWheel"]) {
            if (mockBlock[k]) {
                mockBlock[k].animatetime = 0;
            }
        }

        // Override × exit to clean up all wheels and restore the note wheel.
        if (mockBlock._exitWheel && mockBlock._exitWheel.navItems[0]) {
            mockBlock._exitWheel.navItems[0].navigateFunction = () => {
                widget._closeModePiemenu();
            };
        }
    }

    /**
     * Closes the mode piemenu and restores the note-edit wheel.
     * @returns {void}
     */
    _closeModePiemenu() {
        if (this._mockBlock) {
            for (const k of ["_modeWheel", "_modeGroupWheel", "_modeNameWheel", "_exitWheel"]) {
                if (this._mockBlock[k] && typeof this._mockBlock[k].removeWheel === "function") {
                    this._mockBlock[k].removeWheel();
                }
            }
        }

        const wheelDiv = docById("wheelDiv");
        if (wheelDiv) {
            wheelDiv.style.display = "none";
            wheelDiv.style.transform = "";
            wheelDiv.style.transformOrigin = "";
            // Restore wheelDiv to its original parent so other piemenus work.
            if (this._wheelDivOriginalParent) {
                this._wheelDivOriginalParent.appendChild(wheelDiv);
                this._wheelDivOriginalParent = null;
            }
        }

        this._meterWheelDiv.style.display = "";
        this._modePiemenuOpen = false;
        this._mockBlock = null;
    }
}

if (typeof module !== "undefined") {
    module.exports = ModeWidget;
}
