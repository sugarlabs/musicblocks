// Copyright (c) 2026 Music Blocks contributors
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
   _, announceToScreenReader, JustLatticeMath, JustLatticeAudio, JustLatticeSave
*/

/* exported JustKeyboardWidget */

/**
 * @file justkeyboard.js
 * @description Interactive 2D Just Intonation Harmonic Lattice Keyboard widget (Issue #1354).
 * Maps pure perfect fifths (×3/2) horizontally and pure major thirds (×5/4) vertically,
 * with optional 7-limit septimal exploration, chord-hold latching, live integer chord ratio
 * readout, wolf-vs-pure comparison overlays, and block stack export.
 */
class JustKeyboardWidget {
    static dependencies = [
        "widgets/JustLatticeMath",
        "widgets/JustLatticeAudio",
        "widgets/JustLatticeSave",
        "widgets/justkeyboard"
    ];

    static DEFAULT_COLS = 7;
    static DEFAULT_ROWS = 5;
    static STARTER_COLS = 3;
    static STARTER_ROWS = 3;
    static MIN_OCTAVE_SHIFT = -2;
    static MAX_OCTAVE_SHIFT = 2;

    /**
     * @param {object} activity - Main MusicBlocks Activity instance.
     * @param {object} [deps={}] - Optional dependency overrides for unit testing.
     */
    constructor(activity, deps = {}) {
        this.activity = activity;
        this._deps = deps;
        this.logo = deps.logo || (activity && activity.logo) || null;
        this.blocks = deps.blocks || (activity && activity.blocks) || null;
        this.turtles = deps.turtles || (activity && activity.turtles) || null;
        this.turtleIndex = deps.turtle !== undefined ? deps.turtle : 0;

        this.hideMsgs =
            deps.hideMsgs ||
            (activity && activity.hideMsgs ? activity.hideMsgs.bind(activity) : () => {});
        this.textMsg =
            deps.textMsg ||
            (activity && activity.textMsg ? activity.textMsg.bind(activity) : () => {});
        this.errorMsg =
            deps.errorMsg ||
            (activity && activity.errorMsg ? activity.errorMsg.bind(activity) : () => {});

        this.MathEngine =
            deps.JustLatticeMath ||
            (typeof JustLatticeMath !== "undefined" ? JustLatticeMath : null) ||
            (typeof require !== "undefined" ? require("./JustLatticeMath") : null);
        this.SaveEngine =
            deps.JustLatticeSave ||
            (typeof JustLatticeSave !== "undefined" ? JustLatticeSave : null) ||
            (typeof require !== "undefined" ? require("./JustLatticeSave") : null);
        const AudioClass =
            deps.JustLatticeAudio ||
            (typeof JustLatticeAudio !== "undefined" ? JustLatticeAudio : null) ||
            (typeof require !== "undefined" ? require("./JustLatticeAudio") : null);
        this.audio = AudioClass ? new AudioClass(activity, deps) : null;

        this.advancedMode =
            typeof deps.advancedMode === "boolean"
                ? deps.advancedMode
                : deps.cols !== undefined || deps.rows !== undefined;
        this.cols =
            deps.cols ||
            (this.advancedMode ? JustKeyboardWidget.DEFAULT_COLS : JustKeyboardWidget.STARTER_COLS);
        this.rows =
            deps.rows ||
            (this.advancedMode ? JustKeyboardWidget.DEFAULT_ROWS : JustKeyboardWidget.STARTER_ROWS);
        this.centerA = 0;
        this.centerB = 0;
        this.septimalC = 0;
        this.octaveShift = 0;

        const initialRoot = this._resolveInitialRootAndFreq();
        this.rootName = initialRoot.rootName;
        this.baseFreq = initialRoot.baseFreq;

        this.latchMode = false;
        this.triadMode = false;
        this.triadType = "major";
        this.triadAnchor = { a: 0, b: 0, c: 0 };
        this.isRecording = false;
        this.activePreset = "";
        this.heldCells = new Map();
        this.recordedSteps = [];
        this.focusedRow = Math.floor(this.rows / 2);
        this.focusedCol = Math.floor(this.cols / 2);
        this.lastInspectedCell = null;
        this._saveLock = false;
        this._saveLockTimer = null;
        this._closed = false;

        this._cellElements = new Map();
        this._gridData = [];

        this._onWindowBlur = () => {
            if (!this.latchMode) {
                this.releaseAllVoices();
            }
        };
        this._onVisibilityChange = () => {
            if (typeof document !== "undefined" && document.hidden && !this.latchMode) {
                this.releaseAllVoices();
            }
        };
        this._onDocumentKeyDown = e => {
            if (e.key === "Escape" && !this._closed) {
                this.releaseAllVoices();
                if (this.audio && this.audio.isPlaying) {
                    this.audio.stopSequence();
                }
            }
        };

        if (typeof window !== "undefined") {
            window.addEventListener("blur", this._onWindowBlur);
        }
        if (typeof document !== "undefined") {
            document.addEventListener("keydown", this._onDocumentKeyDown);
            document.addEventListener("visibilitychange", this._onVisibilityChange);
        }

        if (typeof window !== "undefined" && window.widgetWindows) {
            this.widgetWindow = window.widgetWindows.windowFor(
                this,
                "just keyboard",
                "just keyboard",
                true
            );
            this.widgetWindow.clear();
            this.widgetWindow.show();

            if (typeof announceToScreenReader === "function") {
                announceToScreenReader(_("Just Intonation Keyboard opened"));
            }

            this.widgetWindow.onclose = () => {
                this._handleClose();
            };

            this._createUI();
            if (typeof this.widgetWindow.sendToCenter === "function") {
                this.widgetWindow.sendToCenter();
            }
        }
    }

    /**
     * Resolves initial tonic name and base frequency from turtle/block context or defaults.
     * @private
     * @returns {{ rootName: string, baseFreq: number }}
     */
    _resolveInitialRootAndFreq() {
        const MathLib = this.MathEngine;
        let rootName = "C";
        let baseFreq = MathLib ? MathLib.DEFAULT_BASE_FREQ : 261.6255653005986;
        this.octaveShift = 0;

        if (this.logo && Number.isFinite(this.logo._pendingJustBaseFreq)) {
            baseFreq = this.logo._pendingJustBaseFreq;
            if (this.logo._pendingJustRoot) {
                rootName = MathLib
                    ? MathLib.normalizeRootName(this.logo._pendingJustRoot)
                    : this.logo._pendingJustRoot;
            } else if (MathLib) {
                rootName = MathLib.rootNameFromFrequency(baseFreq);
            }
            return { rootName, baseFreq };
        }

        if (this.logo && this.logo._pendingJustRoot && MathLib) {
            rootName = MathLib.normalizeRootName(this.logo._pendingJustRoot);
            baseFreq = MathLib.getRootFrequency(rootName);
            const oct = Number.isFinite(this.logo._pendingJustOctave)
                ? this.logo._pendingJustOctave
                : 4;
            this.octaveShift = Math.max(
                JustKeyboardWidget.MIN_OCTAVE_SHIFT,
                Math.min(JustKeyboardWidget.MAX_OCTAVE_SHIFT, Math.trunc(oct - 4))
            );
            return { rootName, baseFreq };
        }

        const turtle =
            this.turtles && typeof this.turtles.ithTurtle === "function"
                ? this.turtles.ithTurtle(this.turtleIndex)
                : null;
        const singer = turtle && turtle.singer;
        let sigRoot = null;
        if (singer && singer.keySignature) {
            if (Array.isArray(singer.keySignature)) {
                sigRoot = singer.keySignature[0];
            } else if (typeof singer.keySignature === "string") {
                sigRoot = singer.keySignature.trim().split(/\s+/)[0];
            }
        }
        if (sigRoot) {
            if (MathLib) {
                rootName = MathLib.normalizeRootName(sigRoot);
                baseFreq = MathLib.getRootFrequency(rootName);
            }
        } else if (this.logo && this.logo.synth && Number.isFinite(this.logo.synth.startingPitch)) {
            const freq = this.logo.synth.startingPitch;
            if (MathLib && freq >= MathLib.MIN_FREQUENCY && freq <= MathLib.MAX_FREQUENCY) {
                baseFreq = freq;
            }
        }

        return { rootName, baseFreq };
    }

    /**
     * Syncs tonic/base frequency when the block stack is re-run while already open.
     * @param {number} [turtleIdx]
     * @returns {void}
     */
    syncFromTurtle(turtleIdx) {
        this.releaseAllVoices();
        if (turtleIdx !== undefined) {
            this.turtleIndex = turtleIdx;
            if (this.audio) {
                this.audio.turtle = turtleIdx;
            }
        }
        const resolved = this._resolveInitialRootAndFreq();
        this.rootName = resolved.rootName;
        this.baseFreq = resolved.baseFreq;
        this._syncControlsFromState();
        this._renderGrid();
        this._updateInspector();
    }

    /**
     * Handles cleanup when widgetWindow closes.
     * @private
     * @returns {void}
     */
    _handleClose() {
        this._closed = true;
        if (this._saveLockTimer) {
            clearTimeout(this._saveLockTimer);
            this._saveLockTimer = null;
            this._saveLock = false;
        }
        this.releaseAllVoices();
        if (this.audio) {
            this.audio.dispose();
        }
        if (typeof window !== "undefined") {
            window.removeEventListener("blur", this._onWindowBlur);
        }
        if (typeof document !== "undefined") {
            document.removeEventListener("keydown", this._onDocumentKeyDown);
            document.removeEventListener("visibilitychange", this._onVisibilityChange);
        }
        if (this.logo) {
            this.logo.insideJustKeyboard = false;
            if (this.logo.justKeyboard === this) {
                this.logo.justKeyboard = null;
            }
        }
        if (typeof announceToScreenReader === "function") {
            announceToScreenReader(_("Just Intonation Keyboard closed"));
        }
        this.hideMsgs();
        if (this.widgetWindow && typeof this.widgetWindow.destroy === "function") {
            this.widgetWindow.destroy();
        }
    }

    /**
     * Releases all currently held/latched audio voices and updates UI state.
     * @returns {void}
     */
    releaseAllVoices() {
        if (this.audio) {
            this.audio.releaseAll();
        }
        this.heldCells.clear();
        for (const el of this._cellElements.values()) {
            el.classList.remove("just-lattice-cell-active");
            el.setAttribute("aria-pressed", "false");
        }
        this._updateInspector();
    }

    /**
     * Returns the 3 coordinates of the active movable triad anchored at `this.triadAnchor`.
     * @returns {Array<[number, number, number]>}
     */
    _getTriadCoords() {
        const { a, b, c } = this.triadAnchor || { a: 0, b: 0, c: 0 };
        if (this.triadType === "minor") {
            return [
                [a, b, c],
                [a + 1, b - 1, c],
                [a + 1, b, c]
            ];
        }
        return [
            [a, b, c],
            [a, b + 1, c],
            [a + 1, b, c]
        ];
    }

    /**
     * Toggles interactive movable 4:5:6 Triad mode on or off.
     * @returns {void}
     */
    toggleTriadMode() {
        if (this.triadMode) {
            this.triadMode = false;
            this.activePreset = "";
            this.releaseAllVoices();
            if (this._presetSelect) this._presetSelect.value = "";
            this._syncTriadUi();
            this._renderGrid();
            this._updateInspector();
            return;
        }
        this.triadType = "major";
        this.moveTriadTo(this.triadAnchor?.a ?? 0, this.triadAnchor?.b ?? 0, this.septimalC || 0);
    }

    /**
     * Shifts the movable triad by `(da, db)` steps along the lattice axes.
     * @param {number} da
     * @param {number} db
     * @returns {void}
     */
    shiftTriad(da, db) {
        const nextA = (this.triadAnchor?.a ?? 0) + (da || 0);
        const nextB = (this.triadAnchor?.b ?? 0) + (db || 0);
        this.moveTriadTo(nextA, nextB, this.septimalC || 0);
    }

    /**
     * Moves the 4:5:6 (or 10:12:15) triad onto `(anchorA, anchorB, anchorC)`, adjusts the
     * visible viewport if needed so all 3 triad tiles remain visible, highlights them, and
     * auditions the triad.
     * @param {number} anchorA
     * @param {number} anchorB
     * @param {number} [anchorC]
     * @returns {Promise<void>}
     */
    async moveTriadTo(anchorA, anchorB, anchorC = this.septimalC || 0) {
        if (!this.MathEngine) return;
        this.triadMode = true;
        this.triadAnchor = { a: anchorA, b: anchorB, c: anchorC };
        this.activePreset = this.triadType === "minor" ? "minor-triad" : "major-triad";

        const coords = this._getTriadCoords();
        const halfCol = Math.floor(this.cols / 2);
        const halfRow = Math.floor(this.rows / 2);
        const as = coords.map(([a]) => a);
        const bs = coords.map(([, b]) => b);
        const minA = Math.min(...as);
        const maxA = Math.max(...as);
        const minB = Math.min(...bs);
        const maxB = Math.max(...bs);

        if (maxA > this.centerA + halfCol) {
            this.centerA = maxA - halfCol;
        } else if (minA < this.centerA - halfCol) {
            this.centerA = minA + halfCol;
        }
        if (maxB > this.centerB + halfRow) {
            this.centerB = maxB - halfRow;
        } else if (minB < this.centerB - halfRow) {
            this.centerB = minB + halfRow;
        }

        const cells = coords.map(([a, b, c]) =>
            this.MathEngine.computeCell(a, b, c, {
                baseFreq: this.baseFreq,
                octaveShift: this.octaveShift,
                rootName: this.rootName
            })
        );
        this.lastInspectedCell = cells[0];
        this.releaseAllVoices();
        this._syncTriadUi();
        this._renderGrid();

        if (this.isRecording) {
            this._appendRecordedChord(cells);
        }

        const ratioText = this.triadType === "minor" ? "10 : 12 : 15" : "4 : 5 : 6";
        const kindLabel = this.triadType === "minor" ? _("Minor Triad") : _("Major Triad");
        const chordText = cells.map(c => `${c.noteLabel} (${c.ratioText})`).join(" + ");
        this._updateInspector({
            label: `${kindLabel} on ${cells[0].noteLabel}`,
            ratioText,
            description: `${chordText} · ${_("Click any tile or ←↓↑→ to move")}`
        });

        if (this.audio) {
            if (this.latchMode) {
                for (const cell of cells) {
                    this.heldCells.set(cell.key, cell);
                    this._setCellActiveState(cell.key, true);
                }
                for (const cell of cells) {
                    await this.audio.startNote(cell.key, cell.freqHz);
                }
            } else {
                await this.audio.playChord(
                    cells.map(c => c.freqHz),
                    1.2
                );
            }
        }
    }

    /**
     * Starts or toggles a lattice cell depending on Triad / Latch mode.
     * @param {object} cell
     * @param {{ fromKeyboard?: boolean }} [opts={}]
     * @returns {Promise<void>}
     */
    async activateCell(cell, opts = {}) {
        if (!cell) return;

        if (this.triadMode) {
            await this.moveTriadTo(cell.a, cell.b, cell.c);
            return;
        }

        this.lastInspectedCell = cell;

        if (this.latchMode) {
            if (this.heldCells.has(cell.key)) {
                this.heldCells.delete(cell.key);
                if (this.audio) {
                    this.audio.stopNote(cell.key);
                }
                this._setCellActiveState(cell.key, false);
            } else {
                this.heldCells.set(cell.key, cell);
                this._setCellActiveState(cell.key, true);
                if (this.isRecording) {
                    this._appendRecordedChord(Array.from(this.heldCells.values()));
                }
                this._updateInspector();
                if (this.audio) {
                    await this.audio.startNote(cell.key, cell.freqHz);
                }
            }
            return;
        }

        if (!this.heldCells.has(cell.key)) {
            this.heldCells.set(cell.key, cell);
            this._setCellActiveState(cell.key, true);
            if (this.isRecording) {
                this._appendRecordedChord([cell]);
            }
            this._updateInspector();
            if (this.audio) {
                await this.audio.startNote(cell.key, cell.freqHz);
            }
        }

        if (opts.fromKeyboard && !this.latchMode) {
            // Keyboard Space/Enter will release on keyup; visual update already applied.
        }
    }

    /**
     * Releases a single lattice cell (when not in Latch mode).
     * @param {object} cell
     * @returns {void}
     */
    deactivateCell(cell) {
        if (!cell || this.latchMode || this.triadMode) return;
        if (!this.heldCells.has(cell.key)) return;

        this.heldCells.delete(cell.key);
        if (this.audio) {
            this.audio.stopNote(cell.key);
        }
        this._setCellActiveState(cell.key, false);
        this._updateInspector();
    }

    /**
     * Records a note or chord snapshot into recordedSteps.
     * @private
     */
    _appendRecordedChord(cells) {
        if (!Array.isArray(cells) || cells.length === 0) return;
        this.recordedSteps.push({
            notes: cells.map(c => ({
                key: c.key,
                num: c.num,
                den: c.den,
                octaveShift: c.octaveShift,
                baseFreq: this.baseFreq,
                ratioText: c.ratioText,
                noteLabel: c.noteLabel,
                freqHz: c.freqHz
            })),
            freqs: cells.map(c => c.freqHz),
            beats: 1,
            durationDenominator: 4
        });
        this._updateRecorderStatus();
    }

    /**
     * Updates active CSS class & ARIA pressed state for a cell element.
     * @private
     */
    _setCellActiveState(cellKey, isActive) {
        const el = this._cellElements.get(cellKey);
        if (!el) return;
        el.classList.toggle("just-lattice-cell-active", isActive);
        el.setAttribute("aria-pressed", isActive ? "true" : "false");
    }

    /**
     * Applies a pedagogical harmony overlay preset and auditions its sound.
     * @param {string} presetId
     * @returns {void}
     */
    applyPreset(presetId) {
        this.activePreset = presetId || "";
        if (!this.MathEngine || !presetId) {
            this.triadMode = false;
            this._syncTriadUi();
            this._renderGrid();
            this._updateInspector();
            return;
        }

        if (presetId === "major-triad" || presetId === "minor-triad") {
            this.triadMode = false;
            this.triadType = presetId === "minor-triad" ? "minor" : "major";
            this.triadAnchor = { a: 0, b: 0, c: 0 };
            this._syncTriadUi();
        } else {
            this.triadMode = false;
            this._syncTriadUi();
        }

        if (
            !this.advancedMode &&
            (presetId === "harmonic-seventh" || presetId === "wolf-vs-pure")
        ) {
            this.setMode(true);
        }
        const preset = this.MathEngine.getHarmonyPreset(presetId, this.rootName);
        if (!preset) {
            this._renderGrid();
            this._updateInspector();
            return;
        }

        this.releaseAllVoices();

        if (preset.recommendedC !== undefined && this.septimalC !== preset.recommendedC) {
            this.septimalC = preset.recommendedC;
            if (this._limitSelect) {
                this._limitSelect.value = String(this.septimalC);
            }
        }

        this.centerA = 0;
        this.centerB = 0;
        this._renderGrid();

        if (this.audio) {
            if (presetId === "wolf-vs-pure") {
                const dWolf = this.MathEngine.computeCell(2, 0, 0, {
                    baseFreq: this.baseFreq,
                    octaveShift: this.octaveShift,
                    rootName: this.rootName
                });
                const aJust = this.MathEngine.computeCell(-1, 1, 0, {
                    baseFreq: this.baseFreq,
                    octaveShift: this.octaveShift,
                    rootName: this.rootName
                });
                const dComma = this.MathEngine.computeCell(-2, 1, 0, {
                    baseFreq: this.baseFreq,
                    octaveShift: this.octaveShift,
                    rootName: this.rootName
                });
                this.audio.playSequence(
                    [
                        { freqs: [dWolf.freqHz, aJust.freqHz], beats: 1.5 },
                        { freqs: [dComma.freqHz, aJust.freqHz], beats: 1.5 }
                    ],
                    100
                );
            } else {
                const cells = preset.coords.map(([a, b, c]) =>
                    this.MathEngine.computeCell(a, b, c, {
                        baseFreq: this.baseFreq,
                        octaveShift: this.octaveShift,
                        rootName: this.rootName
                    })
                );
                this.audio.playChord(
                    cells.map(c => c.freqHz),
                    1.2
                );
            }
        }

        this._updateInspector(preset);
    }

    /**
     * Toggles recording of played lattice cells/chords.
     * @returns {void}
     */
    toggleRecording() {
        this.isRecording = !this.isRecording;
        this._updateRecorderStatus();
    }

    /**
     * Plays back the recorded Just Intonation sequence.
     * @returns {void}
     */
    playRecordedSequence() {
        if (!this.audio) return;
        if (this.audio.isPlaying) {
            this.audio.stopSequence();
            this._updateRecorderStatus();
            return;
        }
        if (this.recordedSteps.length === 0) {
            this.errorMsg(_("Record notes first, or select a Harmony Preset to audition."));
            return;
        }
        this.releaseAllVoices();
        this.audio.playSequence(
            this.recordedSteps,
            120,
            (_idx, step) => {
                if (step && Array.isArray(step.notes)) {
                    for (const key of this._cellElements.keys()) {
                        this._setCellActiveState(key, false);
                    }
                    for (const note of step.notes) {
                        this._setCellActiveState(note.key, true);
                    }
                }
            },
            () => {
                for (const key of this._cellElements.keys()) {
                    this._setCellActiveState(key, false);
                }
                this._updateRecorderStatus();
                this._updateInspector();
            }
        );
        this._updateRecorderStatus();
    }

    /**
     * Clears all recorded steps and active highlights.
     * @returns {void}
     */
    clearAll() {
        this.recordedSteps = [];
        this.activePreset = "";
        this.triadMode = false;
        this.triadType = "major";
        this.triadAnchor = { a: 0, b: 0, c: 0 };
        this.lastInspectedCell = null;
        if (this._presetSelect) {
            this._presetSelect.value = "";
        }
        this._syncTriadUi();
        this.releaseAllVoices();
        this._renderGrid();
        this._updateRecorderStatus();
        this._updateInspector();
    }

    /**
     * Exports recorded steps (or currently held/latched notes, or active preset notes)
     * to Music Blocks blocks onto the workspace canvas.
     * @returns {boolean}
     */
    saveToBlocks() {
        if (!this.SaveEngine) return false;
        if (this._saveLock) return false;

        this._saveLock = true;
        try {
            let steps = this.recordedSteps;
            if (steps.length === 0 && this.heldCells.size > 0) {
                steps = [
                    {
                        notes: Array.from(this.heldCells.values()),
                        durationDenominator: 4
                    }
                ];
            } else if (steps.length === 0 && this.activePreset && this.MathEngine) {
                const coords =
                    this.activePreset === "major-triad" || this.activePreset === "minor-triad"
                        ? this._getTriadCoords()
                        : this.MathEngine.getHarmonyPreset(this.activePreset, this.rootName)
                              ?.coords;
                if (coords) {
                    steps = [
                        {
                            notes: coords.map(([a, b, c]) =>
                                this.MathEngine.computeCell(a, b, c, {
                                    baseFreq: this.baseFreq,
                                    octaveShift: this.octaveShift,
                                    rootName: this.rootName
                                })
                            ),
                            durationDenominator: 4
                        }
                    ];
                }
            }
            return this.SaveEngine.exportToCanvas(this, steps, this.baseFreq);
        } finally {
            this._saveLockTimer = setTimeout(() => {
                this._saveLockTimer = null;
                this._saveLock = false;
            }, 1000);
        }
    }

    /**
     * Switches between Starter (3x3 beginner-friendly view) and Full Lattice (7x5).
     * @param {boolean} advanced
     * @returns {void}
     */
    setMode(advanced) {
        const nextAdvanced = Boolean(advanced);
        if (this.advancedMode === nextAdvanced) return;
        this.advancedMode = nextAdvanced;
        this.cols = nextAdvanced
            ? this._deps.cols || JustKeyboardWidget.DEFAULT_COLS
            : JustKeyboardWidget.STARTER_COLS;
        this.rows = nextAdvanced
            ? this._deps.rows || JustKeyboardWidget.DEFAULT_ROWS
            : JustKeyboardWidget.STARTER_ROWS;
        if (!nextAdvanced) {
            this.centerA = 0;
            this.centerB = 0;
            this.septimalC = 0;
        }
        this.focusedRow = Math.floor(this.rows / 2);
        this.focusedCol = Math.floor(this.cols / 2);
        this._syncModeState();
        this._syncControlsFromState();
        this._renderGrid();
        this._updateInspector();
        if (this.widgetWindow && typeof this.widgetWindow.sendToCenter === "function") {
            this.widgetWindow.sendToCenter();
        }
    }

    /** @private Syncs Starter vs Full Lattice visibility class and mode-pill buttons. */
    _syncModeState() {
        if (this._rootEl) {
            this._rootEl.classList.toggle("just-lattice-simple", !this.advancedMode);
        }
        if (this._starterModeBtn) {
            this._starterModeBtn.setAttribute(
                "aria-pressed",
                !this.advancedMode ? "true" : "false"
            );
            this._starterModeBtn.classList.toggle("just-lattice-btn-active", !this.advancedMode);
        }
        if (this._fullModeBtn) {
            this._fullModeBtn.setAttribute("aria-pressed", this.advancedMode ? "true" : "false");
            this._fullModeBtn.classList.toggle("just-lattice-btn-active", this.advancedMode);
        }
        this._syncTriadUi();
    }

    /** @private Syncs Triad Stamp toggle button and triad-shift arrows visibility. */
    _syncTriadUi() {
        if (this._rootEl) {
            this._rootEl.classList.toggle("just-lattice-triad-on", this.triadMode);
        }
        if (this._quickTriadBtn) {
            this._quickTriadBtn.setAttribute("aria-pressed", this.triadMode ? "true" : "false");
            this._quickTriadBtn.classList.toggle("just-lattice-btn-active", this.triadMode);
        }
    }

    /**
     * Builds the widget DOM inside widgetWindow body.
     * @private
     */
    _createUI() {
        const body = this.widgetWindow.getWidgetBody();
        body.textContent = "";

        const root = document.createElement("div");
        root.id = "justLatticeContainer";
        root.className = "just-lattice-widget";
        this._rootEl = root;

        // Controls bar
        const controls = document.createElement("div");
        controls.className = "just-lattice-controls";

        // Mode switcher: Starter (3x3) vs Full Lattice (7x5)
        const modeGroup = document.createElement("div");
        modeGroup.className = "just-lattice-mode-group";
        this._starterModeBtn = document.createElement("button");
        this._starterModeBtn.id = "justLatticeModeStarterBtn";
        this._starterModeBtn.type = "button";
        this._starterModeBtn.className = "just-lattice-btn just-lattice-mode-btn";
        this._starterModeBtn.textContent = _("Starter");
        this._starterModeBtn.title = _("Simple 3×3 beginner view");
        this._starterModeBtn.addEventListener("click", () => this.setMode(false));

        this._fullModeBtn = document.createElement("button");
        this._fullModeBtn.id = "justLatticeModeFullBtn";
        this._fullModeBtn.type = "button";
        this._fullModeBtn.className = "just-lattice-btn just-lattice-mode-btn";
        this._fullModeBtn.textContent = _("Full");
        this._fullModeBtn.title = _("Full 7×5 harmonic lattice with cents & 7-limit");
        this._fullModeBtn.addEventListener("click", () => this.setMode(true));
        modeGroup.append(this._starterModeBtn, this._fullModeBtn);

        this._quickTriadBtn = document.createElement("button");
        this._quickTriadBtn.id = "justLatticeQuickTriadBtn";
        this._quickTriadBtn.type = "button";
        this._quickTriadBtn.className = "just-lattice-btn";
        this._quickTriadBtn.textContent = _("Triad 4:5:6");
        this._quickTriadBtn.setAttribute("aria-pressed", "false");
        this._quickTriadBtn.title = _(
            "Turn on 4:5:6 Triad mode, then click any tile or arrows to move the triad around"
        );
        this._quickTriadBtn.addEventListener("click", () => this.toggleTriadMode());

        const triadArrowGroup = document.createElement("div");
        triadArrowGroup.id = "justLatticeTriadShiftGroup";
        triadArrowGroup.className = "just-lattice-btn-group just-lattice-triad-arrows";
        const triadShiftDefs = [
            ["justLatticeTriadLeftBtn", "←", _("Move triad fifth down"), -1, 0],
            ["justLatticeTriadDownBtn", "↓", _("Move triad third down"), 0, -1],
            ["justLatticeTriadUpBtn", "↑", _("Move triad third up"), 0, 1],
            ["justLatticeTriadRightBtn", "→", _("Move triad fifth up"), 1, 0]
        ];
        for (const [id, sym, tip, da, db] of triadShiftDefs) {
            const btn = document.createElement("button");
            btn.id = id;
            btn.type = "button";
            btn.className = "just-lattice-btn";
            btn.textContent = sym;
            btn.title = tip;
            btn.setAttribute("aria-label", tip);
            btn.addEventListener("click", () => this.shiftTriad(da, db));
            triadArrowGroup.appendChild(btn);
        }

        // Root Pitch select
        const rootLabel = document.createElement("label");
        rootLabel.className = "just-lattice-field";
        rootLabel.textContent = `${_("Root")}: `;
        this._rootSelect = document.createElement("select");
        this._rootSelect.id = "justLatticeRootSelect";
        this._rootSelect.className = "just-lattice-select browser-default";
        const rootNames = this.MathEngine ? this.MathEngine.ROOT_NAMES : ["C", "G", "D", "A", "F"];
        for (const name of rootNames) {
            const opt = document.createElement("option");
            opt.value = name;
            opt.textContent = name;
            this._rootSelect.appendChild(opt);
        }
        this._syncControlsFromState();
        this._rootSelect.addEventListener("change", () => {
            this.releaseAllVoices();
            this.rootName = this._rootSelect.value;
            if (this.MathEngine) {
                this.baseFreq = this.MathEngine.getRootFrequency(this.rootName);
            }
            this._syncControlsFromState();
            this._renderGrid();
            this._updateInspector();
        });
        rootLabel.appendChild(this._rootSelect);

        // Base Hz numeric input
        const freqLabel = document.createElement("label");
        freqLabel.className = "just-lattice-field just-lattice-advanced";
        freqLabel.textContent = `${_("Hz")}: `;
        this._freqInput = document.createElement("input");
        this._freqInput.id = "justLatticeBaseFreqInput";
        this._freqInput.type = "number";
        this._freqInput.min = "27.5";
        this._freqInput.max = "4186";
        this._freqInput.step = "0.01";
        this._freqInput.className = "just-lattice-input";
        this._freqInput.value = this.baseFreq.toFixed(2);
        this._freqInput.addEventListener("change", () => {
            const parsed = parseFloat(this._freqInput.value);
            if (Number.isFinite(parsed) && parsed >= 27.5 && parsed <= 4186) {
                this.releaseAllVoices();
                this.baseFreq = parsed;
                this._renderGrid();
                this._updateInspector();
            } else {
                this._freqInput.value = this.baseFreq.toFixed(2);
            }
        });
        freqLabel.appendChild(this._freqInput);

        // Octave controls
        const octGroup = document.createElement("div");
        octGroup.className = "just-lattice-btn-group just-lattice-advanced";
        const octDownBtn = document.createElement("button");
        octDownBtn.id = "justLatticeOctaveDownBtn";
        octDownBtn.type = "button";
        octDownBtn.className = "just-lattice-btn";
        octDownBtn.textContent = _("−8va");
        octDownBtn.setAttribute("aria-label", _("Lower octave"));
        octDownBtn.addEventListener("click", () => {
            if (this.octaveShift > JustKeyboardWidget.MIN_OCTAVE_SHIFT) {
                this.releaseAllVoices();
                this.octaveShift -= 1;
                this._syncControlsFromState();
                this._renderGrid();
                this._updateInspector();
            }
        });

        this._octLabel = document.createElement("span");
        this._octLabel.id = "justLatticeOctaveLabel";
        this._octLabel.className = "just-lattice-oct-badge";
        this._octLabel.textContent = this._formatOctaveBadge();

        const octUpBtn = document.createElement("button");
        octUpBtn.id = "justLatticeOctaveUpBtn";
        octUpBtn.type = "button";
        octUpBtn.className = "just-lattice-btn";
        octUpBtn.textContent = _("+8va");
        octUpBtn.setAttribute("aria-label", _("Raise octave"));
        octUpBtn.addEventListener("click", () => {
            if (this.octaveShift < JustKeyboardWidget.MAX_OCTAVE_SHIFT) {
                this.releaseAllVoices();
                this.octaveShift += 1;
                this._syncControlsFromState();
                this._renderGrid();
                this._updateInspector();
            }
        });
        octGroup.append(octDownBtn, this._octLabel, octUpBtn);

        // Harmonic Limit selector
        const limitLabel = document.createElement("label");
        limitLabel.className = "just-lattice-field just-lattice-advanced";
        limitLabel.textContent = `${_("Limit")}: `;
        this._limitSelect = document.createElement("select");
        this._limitSelect.id = "justLatticeLimitSelect";
        this._limitSelect.className = "just-lattice-select browser-default";
        const limitOptions = [
            ["0", _("5-Limit (3×5)")],
            ["1", _("7-Limit (×7/4)")],
            ["-1", _("7-Limit (÷7/4)")]
        ];
        for (const [val, txt] of limitOptions) {
            const opt = document.createElement("option");
            opt.value = val;
            opt.textContent = txt;
            this._limitSelect.appendChild(opt);
        }
        this._limitSelect.value = String(this.septimalC);
        this._limitSelect.addEventListener("change", () => {
            if (!this.latchMode) {
                this.releaseAllVoices();
            }
            this.septimalC = parseInt(this._limitSelect.value, 10) || 0;
            this._renderGrid();
            this._updateInspector();
        });
        limitLabel.appendChild(this._limitSelect);

        controls.append(
            rootLabel,
            modeGroup,
            this._quickTriadBtn,
            triadArrowGroup,
            freqLabel,
            octGroup,
            limitLabel
        );
        root.appendChild(controls);

        // Secondary toolbar: Pan, Latch, Presets, Record / Play / Clear / Save
        const actionBar = document.createElement("div");
        actionBar.className = "just-lattice-actions";

        const panGroup = document.createElement("div");
        panGroup.className = "just-lattice-btn-group just-lattice-advanced";
        const panDefs = [
            ["justLatticePanLeftBtn", "← 2/3", _("Pan fifths down"), () => (this.centerA -= 1)],
            ["justLatticePanDownBtn", "↓ 4/5", _("Pan thirds down"), () => (this.centerB -= 1)],
            [
                "justLatticePanCenterBtn",
                _("Center"),
                _("Center lattice on root"),
                () => {
                    this.centerA = 0;
                    this.centerB = 0;
                }
            ],
            ["justLatticePanUpBtn", "↑ 5/4", _("Pan thirds up"), () => (this.centerB += 1)],
            ["justLatticePanRightBtn", "→ 3/2", _("Pan fifths up"), () => (this.centerA += 1)]
        ];
        for (const [id, label, aria, fn] of panDefs) {
            const btn = document.createElement("button");
            btn.id = id;
            btn.type = "button";
            btn.className = "just-lattice-btn";
            btn.textContent = label;
            btn.setAttribute("aria-label", aria);
            btn.addEventListener("click", () => {
                fn();
                this._renderGrid();
            });
            panGroup.appendChild(btn);
        }

        // Latch + Silence
        this._latchBtn = document.createElement("button");
        this._latchBtn.id = "justLatticeLatchBtn";
        this._latchBtn.type = "button";
        this._latchBtn.className = "just-lattice-btn";
        this._latchBtn.setAttribute("aria-pressed", "false");
        this._latchBtn.textContent = _("Chord Hold");
        this._latchBtn.title = _("Hold notes together to hear live chord ratios");
        this._latchBtn.addEventListener("click", () => {
            this.latchMode = !this.latchMode;
            this._latchBtn.setAttribute("aria-pressed", this.latchMode ? "true" : "false");
            this._latchBtn.classList.toggle("just-lattice-btn-active", this.latchMode);
            if (!this.latchMode) {
                this.releaseAllVoices();
            }
        });

        const silenceBtn = document.createElement("button");
        silenceBtn.id = "justLatticeSilenceBtn";
        silenceBtn.type = "button";
        silenceBtn.className = "just-lattice-btn";
        silenceBtn.textContent = _("Silence");
        silenceBtn.title = _("Release all sounding notes (Esc)");
        silenceBtn.addEventListener("click", () => this.releaseAllVoices());

        // Presets dropdown
        this._presetSelect = document.createElement("select");
        this._presetSelect.id = "justLatticePresetSelect";
        this._presetSelect.className = "just-lattice-select browser-default just-lattice-advanced";
        this._presetSelect.setAttribute("aria-label", _("Harmony preset"));
        const presetChoices = [
            ["", `-- ${_("Harmony Presets")} --`],
            ["major-triad", _("Major Triad (4:5:6)")],
            ["minor-triad", _("Minor Triad (10:12:15)")],
            ["harmonic-seventh", _("Harmonic 7th (4:5:6:7)")],
            ["wolf-vs-pure", _("Wolf vs Pure Fifth (40:27 vs 3:2)")]
        ];
        for (const [val, txt] of presetChoices) {
            const opt = document.createElement("option");
            opt.value = val;
            opt.textContent = txt;
            this._presetSelect.appendChild(opt);
        }
        this._presetSelect.addEventListener("change", () => {
            this.applyPreset(this._presetSelect.value);
        });

        // Sequence Record / Play / Clear / Save
        const seqGroup = document.createElement("div");
        seqGroup.className = "just-lattice-btn-group";

        this._recBtn = document.createElement("button");
        this._recBtn.id = "justLatticeRecordBtn";
        this._recBtn.type = "button";
        this._recBtn.className = "just-lattice-btn just-lattice-advanced";
        this._recBtn.setAttribute("aria-pressed", "false");
        this._recBtn.textContent = _("Rec");
        this._recBtn.addEventListener("click", () => this.toggleRecording());

        this._playBtn = document.createElement("button");
        this._playBtn.id = "justLatticePlayBtn";
        this._playBtn.type = "button";
        this._playBtn.className = "just-lattice-btn just-lattice-advanced";
        this._playBtn.textContent = `${_("Play")} (0)`;
        this._playBtn.addEventListener("click", () => this.playRecordedSequence());

        const clearBtn = document.createElement("button");
        clearBtn.id = "justLatticeClearBtn";
        clearBtn.type = "button";
        clearBtn.className = "just-lattice-btn just-lattice-advanced";
        clearBtn.textContent = _("Clear");
        clearBtn.addEventListener("click", () => this.clearAll());

        const saveBtn = document.createElement("button");
        saveBtn.id = "justLatticeSaveBtn";
        saveBtn.type = "button";
        saveBtn.className = "just-lattice-btn just-lattice-btn-primary";
        saveBtn.textContent = _("Save Blocks");
        saveBtn.addEventListener("click", () => this.saveToBlocks());

        seqGroup.append(this._recBtn, this._playBtn, clearBtn, saveBtn);
        actionBar.append(panGroup, this._latchBtn, silenceBtn, this._presetSelect, seqGroup);
        root.appendChild(actionBar);

        // Axis Legend
        const legend = document.createElement("div");
        legend.className = "just-lattice-legend";
        const yAxisText = document.createElement("span");
        yAxisText.textContent = _("Vertical axis: Pure Major Thirds (×5/4 up, ×4/5 down)");
        const xAxisText = document.createElement("span");
        xAxisText.textContent = _("Horizontal axis: Pure Fifths (×3/2 right, ×2/3 left)");
        legend.append(yAxisText, xAxisText);
        root.appendChild(legend);

        // 2D ARIA Grid wrapper
        this._gridEl = document.createElement("div");
        this._gridEl.id = "justLatticeGrid";
        this._gridEl.className = "just-lattice-grid";
        this._gridEl.setAttribute("role", "grid");
        this._gridEl.setAttribute("aria-label", _("Just Intonation Harmonic Lattice"));
        root.appendChild(this._gridEl);

        // Live Inspector readout
        this._inspectorEl = document.createElement("div");
        this._inspectorEl.id = "justLatticeInspector";
        this._inspectorEl.className = "just-lattice-inspector";
        this._inspectorEl.setAttribute("aria-live", "polite");
        root.appendChild(this._inspectorEl);

        body.appendChild(root);

        this._syncModeState();
        this._renderGrid();
        this._updateRecorderStatus();
        this._updateInspector();
    }

    /**
     * @private
     */
    _formatOctaveBadge() {
        const octNum = 4 + this.octaveShift;
        return `${_("Oct")} ${octNum}`;
    }

    /**
     * @private
     */
    _syncControlsFromState() {
        if (this._rootSelect) {
            const hasOption = Array.from(this._rootSelect.options || []).some(
                o => o.value === this.rootName
            );
            if (!hasOption && typeof document !== "undefined") {
                const opt = document.createElement("option");
                opt.value = this.rootName;
                opt.textContent = this.rootName;
                this._rootSelect.appendChild(opt);
            }
            this._rootSelect.value = this.rootName;
        }
        if (this._freqInput) this._freqInput.value = this.baseFreq.toFixed(2);
        if (this._octLabel) this._octLabel.textContent = this._formatOctaveBadge();
        if (this._limitSelect) this._limitSelect.value = String(this.septimalC);
    }

    /**
     * @private
     */
    _updateRecorderStatus() {
        if (this._recBtn) {
            this._recBtn.setAttribute("aria-pressed", this.isRecording ? "true" : "false");
            this._recBtn.classList.toggle("just-lattice-btn-rec-active", this.isRecording);
            this._recBtn.textContent = this.isRecording ? _("Rec ●") : _("Rec");
        }
        if (this._playBtn) {
            const playing = this.audio && this.audio.isPlaying;
            this._playBtn.textContent = playing
                ? _("Stop")
                : `${_("Play")} (${this.recordedSteps.length})`;
        }
    }

    /**
     * Renders the interactive 2D lattice grid with roving tabindex and pointer/keyboard support.
     * @private
     */
    _renderGrid() {
        if (!this._gridEl || !this.MathEngine) return;

        this._gridEl.textContent = "";
        this._cellElements.clear();

        this._gridData = this.MathEngine.generateGrid({
            cols: this.cols,
            rows: this.rows,
            centerA: this.centerA,
            centerB: this.centerB,
            septimalC: this.septimalC,
            baseFreq: this.baseFreq,
            octaveShift: this.octaveShift,
            rootName: this.rootName
        });

        const triadCoords =
            this.triadMode ||
            this.activePreset === "major-triad" ||
            this.activePreset === "minor-triad"
                ? this._getTriadCoords()
                : null;
        const preset =
            !triadCoords && this.activePreset
                ? this.MathEngine.getHarmonyPreset(this.activePreset, this.rootName)
                : null;
        const presetKeySet = new Set(
            (triadCoords || preset?.coords || []).map(([a, b, c]) => `${a},${b},${c}`)
        );

        const activeRow = Math.max(0, Math.min(this.rows - 1, this.focusedRow));
        const activeCol = Math.max(0, Math.min(this.cols - 1, this.focusedCol));
        this.focusedRow = activeRow;
        this.focusedCol = activeCol;

        this._gridData.forEach((rowCells, rIdx) => {
            const rowEl = document.createElement("div");
            rowEl.className = "just-lattice-row";
            rowEl.setAttribute("role", "row");

            rowCells.forEach((cell, cIdx) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "just-lattice-cell";
                btn.setAttribute("role", "gridcell");
                btn.dataset.row = String(rIdx);
                btn.dataset.col = String(cIdx);
                btn.dataset.cellKey = cell.key;

                const isFocusTarget = rIdx === activeRow && cIdx === activeCol;
                btn.setAttribute("tabindex", isFocusTarget ? "0" : "-1");

                const isHeld = this.heldCells.has(cell.key);
                btn.setAttribute("aria-pressed", isHeld ? "true" : "false");

                if (cell.isRoot) btn.classList.add("just-lattice-cell-root");
                if (cell.b === 0 && !cell.isRoot) btn.classList.add("just-lattice-cell-pyth");
                if (isHeld) btn.classList.add("just-lattice-cell-active");
                if (presetKeySet.has(cell.key)) {
                    btn.classList.add(
                        this.activePreset === "wolf-vs-pure" && cell.a === 2 && cell.b === 0
                            ? "just-lattice-cell-wolf"
                            : "just-lattice-cell-preset"
                    );
                }

                const devSign = cell.edoDeviationCents >= 0 ? "+" : "";
                const devText = `${devSign}${cell.edoDeviationCents.toFixed(1)}¢`;
                const centsText = `${cell.cents.toFixed(1)}¢`;

                btn.setAttribute(
                    "aria-label",
                    `${cell.noteLabel}, ${cell.ratioText}, ${cell.intervalName}, ${centsText} (${devText}), ${cell.freqHz.toFixed(1)} ${_("Hz")}`
                );

                const ratioEl = document.createElement("span");
                ratioEl.className = "just-lattice-cell-ratio";
                ratioEl.textContent = cell.ratioText;

                const noteEl = document.createElement("span");
                noteEl.className = "just-lattice-cell-note";
                noteEl.textContent = cell.noteLabel;

                const centsEl = document.createElement("span");
                centsEl.className = "just-lattice-cell-cents";
                centsEl.textContent = `${Math.round(cell.cents)}¢ · ${devText}`;

                btn.append(ratioEl, noteEl, centsEl);

                // Pointer events
                btn.addEventListener("pointerdown", e => {
                    e.preventDefault();
                    this._moveFocusTo(rIdx, cIdx, true);
                    this.activateCell(cell);
                });
                const onPointerRelease = () => {
                    this.deactivateCell(cell);
                };
                btn.addEventListener("pointerup", onPointerRelease);
                btn.addEventListener("pointercancel", onPointerRelease);
                btn.addEventListener("pointerleave", onPointerRelease);

                // Accessible 2D arrow-key spatial navigation + Enter/Space trigger
                btn.addEventListener("keydown", e => {
                    this._handleCellKeyDown(e, rIdx, cIdx, cell);
                });
                btn.addEventListener("keyup", e => {
                    if ((e.key === " " || e.key === "Enter") && !this.latchMode) {
                        this.deactivateCell(cell);
                    }
                });
                btn.addEventListener("blur", () => {
                    if (!this.latchMode) {
                        this.deactivateCell(cell);
                    }
                });

                this._cellElements.set(cell.key, btn);
                rowEl.appendChild(btn);
            });

            this._gridEl.appendChild(rowEl);
        });
    }

    /**
     * Handles arrow navigation and note triggering inside the lattice ARIA grid.
     * Boundary arrow presses do not call preventDefault() so viewport scroll works natively.
     * @private
     */
    _handleCellKeyDown(e, rIdx, cIdx, cell) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;

        let nextR = rIdx;
        let nextC = cIdx;

        if (e.key === "ArrowLeft") nextC -= 1;
        else if (e.key === "ArrowRight") nextC += 1;
        else if (e.key === "ArrowUp") nextR -= 1;
        else if (e.key === "ArrowDown") nextR += 1;
        else if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat) {
                this.activateCell(cell, { fromKeyboard: true });
            }
            return;
        } else {
            return;
        }

        if (nextR < 0 || nextR >= this.rows || nextC < 0 || nextC >= this.cols) {
            return;
        }

        e.preventDefault();
        this._moveFocusTo(nextR, nextC, true);
    }

    /**
     * Moves roving tabindex to (rIdx, cIdx).
     * @private
     */
    _moveFocusTo(rIdx, cIdx, shouldFocus = false) {
        this.focusedRow = rIdx;
        this.focusedCol = cIdx;
        const buttons = this._gridEl ? this._gridEl.querySelectorAll(".just-lattice-cell") : [];
        let targetBtn = null;
        buttons.forEach(btn => {
            const match = Number(btn.dataset.row) === rIdx && Number(btn.dataset.col) === cIdx;
            btn.setAttribute("tabindex", match ? "0" : "-1");
            if (match) targetBtn = btn;
        });
        if (shouldFocus && targetBtn && typeof targetBtn.focus === "function") {
            targetBtn.focus();
            if (typeof targetBtn.scrollIntoView === "function") {
                targetBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
            }
        }
    }

    /**
     * Updates the live harmonic inspector footer readout.
     * @private
     */
    _updateInspector(presetOverride = null) {
        if (!this._inspectorEl || !this.MathEngine) return;

        const held = Array.from(this.heldCells.values());
        this._inspectorEl.textContent = "";

        if (held.length >= 2) {
            const simplified = this.MathEngine.simplifyChordRatio(held);
            const labels = held.map(c => `${c.noteLabel} (${c.ratioText})`).join(" + ");
            const strong = document.createElement("strong");
            strong.textContent = `${_("Harmonic Ratio")}: ${simplified ? simplified.formatted : ""} `;
            const span = document.createElement("span");
            span.textContent = `— ${labels}`;
            this._inspectorEl.append(strong, span);
            return;
        }

        if (presetOverride) {
            const strong = document.createElement("strong");
            strong.textContent = `${presetOverride.label}: ${presetOverride.ratioText} `;
            const span = document.createElement("span");
            span.textContent = `— ${presetOverride.description}`;
            this._inspectorEl.append(strong, span);
            return;
        }

        const focusCell = held[0] || this.lastInspectedCell;
        if (focusCell) {
            const devSign = focusCell.edoDeviationCents >= 0 ? "+" : "";
            const strong = document.createElement("strong");
            strong.textContent = `${focusCell.noteLabel} (${focusCell.ratioText}) · ${focusCell.intervalName} `;
            const span = document.createElement("span");
            span.textContent = `· ${focusCell.cents.toFixed(1)}¢ (${devSign}${focusCell.edoDeviationCents.toFixed(1)}¢ ${_("vs 12-EDO")}) · ${focusCell.freqHz.toFixed(2)} ${_("Hz")}`;
            this._inspectorEl.append(strong, span);
            return;
        }

        this._inspectorEl.textContent = this.advancedMode
            ? _(
                  "Click, touch, or use Arrow keys + Space to play pure 5-limit / 7-limit intervals. Toggle Chord Hold to stack harmonies."
              )
            : _(
                  "Tap any tile to hear pure intervals, or click Triad 4:5:6 and tap anywhere to move the chord."
              );
    }
}

if (typeof window !== "undefined") {
    window.JustKeyboardWidget = JustKeyboardWidget;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = JustKeyboardWidget;
}
