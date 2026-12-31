// Copyright (c) 2016-2021 Walter Bender
// Copyright (c) 2016 Hemant Kasat
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// This widget enable us to create new pitches with help of a initial
// pitch value by applying music ratios.

/*
   global

   _, DEFAULTVOICE, ManagedTimer, PitchStaircaseTimers, PitchStaircaseLayout, PitchStaircaseSteps,
   PitchStaircasePlayback, PitchStaircaseSave, PitchStaircaseWindow
 */

/*
   Global locations
    - js/utils/utils.js
        _
    - js/utils/ManagedTimer.js
        ManagedTimer
    - js/widgets/PitchStaircaseTimers.js, PitchStaircaseLayout.js, PitchStaircaseSteps.js,
      PitchStaircasePlayback.js, PitchStaircaseSave.js, PitchStaircaseWindow.js
        PitchStaircaseTimers, PitchStaircaseLayout, PitchStaircaseSteps, PitchStaircasePlayback,
        PitchStaircaseSave, PitchStaircaseWindow
*/
/* exported PitchStaircase */

class PitchStaircase {
    /** AMD module dependencies for lazy loading. */
    static dependencies = [
        "widgets/PitchStaircaseTimers",
        "widgets/PitchStaircaseLayout",
        "widgets/PitchStaircaseSteps",
        "widgets/PitchStaircasePlayback",
        "widgets/PitchStaircaseSave",
        "widgets/PitchStaircaseWindow",
        "widgets/pitchstaircase"
    ];

    static BUTTONDIVWIDTH = 476; // 8 buttons 476 = (55 + 4) * 8
    static OUTERWINDOWWIDTH = 685;
    static INNERWINDOWWIDTH = 600;
    static BUTTONSIZE = 53;
    static ICONSIZE = 32;
    static DEFAULTFREQUENCY = 220.0;
    static MIN_FREQUENCY = 27.5; // A0
    static MAX_FREQUENCY = 16744.04; // C10

    /**
     * Whether installModules has copied the module methods onto the prototype.
     * @type {boolean}
     */
    static _modulesInstalled = false;

    /**
     * Copies the methods of the Pitch Staircase modules (PitchStaircaseTimers.js,
     * PitchStaircaseLayout.js, PitchStaircaseSteps.js, PitchStaircasePlayback.js,
     * PitchStaircaseSave.js and PitchStaircaseWindow.js) onto PitchStaircase.prototype,
     * keeping their names and property descriptors, so they behave exactly like
     * methods declared in this class and `this` inside them is the widget.
     *
     * RequireJS loads the modules alongside this file in no fixed order, so this
     * runs when the file loads (if the modules are already defined) and again from
     * the constructor, which only runs once every dependency has loaded.
     * @returns {boolean} Whether the methods are installed.
     */
    static installModules() {
        if (PitchStaircase._modulesInstalled) {
            return true;
        }

        const modules = [
            typeof PitchStaircaseTimers !== "undefined" ? PitchStaircaseTimers : null,
            typeof PitchStaircaseLayout !== "undefined" ? PitchStaircaseLayout : null,
            typeof PitchStaircaseSteps !== "undefined" ? PitchStaircaseSteps : null,
            typeof PitchStaircasePlayback !== "undefined" ? PitchStaircasePlayback : null,
            typeof PitchStaircaseSave !== "undefined" ? PitchStaircaseSave : null,
            typeof PitchStaircaseWindow !== "undefined" ? PitchStaircaseWindow : null
        ];
        if (modules.includes(null)) {
            return false;
        }

        for (const module of modules) {
            for (const name of Object.getOwnPropertyNames(module.prototype)) {
                if (name !== "constructor") {
                    Object.defineProperty(
                        PitchStaircase.prototype,
                        name,
                        Object.getOwnPropertyDescriptor(module.prototype, name)
                    );
                }
            }
        }

        PitchStaircase._modulesInstalled = true;
        return true;
    }

    /**
     * @constructor
     */
    constructor() {
        PitchStaircase.installModules();

        this.Stairs = [];
        this.stairPitchBlocks = [];
        this._stepTables = [];
        this._musicRatio1 = null;
        this._musicRatio2 = null;
        this._playingRowIndex = null;
        this._rowStopTimeout = null;
        this._isPlayingAll = false;
        this._playAllTimeout = null;
        this._isPlayingScale = false;
        this._scaleStopped = false;
        this._scaleStepTimeout = null;
        this._scaleHighlightTimeout = null;
        this._compareSelection = [];
        this._comparePanel = null;
        if (typeof ManagedTimer !== "undefined") {
            this._timerManager = new ManagedTimer();
        } else if (typeof require !== "undefined") {
            try {
                const ManagedTimerCtor = require("../utils/ManagedTimer");
                this._timerManager = new ManagedTimerCtor();
            } catch (e) {
                this._timerManager = null;
            }
        } else {
            this._timerManager = null;
        }
    }

    /**
     * Opens the widget, or rebuilds the stairs if it is already open.
     * @param {Activity} activity - The activity.
     * @returns {void}
     */
    init(activity) {
        this.activity = activity;

        this._history = [];

        const w = window.innerWidth;
        this._cellScale = w / 1200;

        if (
            window.widgetWindows &&
            window.widgetWindows.openWindows &&
            window.widgetWindows.openWindows["pitch staircase"]
        ) {
            // Previously this branch just returned, meaning any block value
            // feeding this widget could change (via reInitWidget()) while
            // the widget was open, without the visible stairs table ever
            // reflecting it. this._refresh() (which calls
            // this._makeStairs(true)) rebuilds the table from the current
            // this.Stairs data without recreating the widgetWindow/buttons,
            // so it can't reintroduce an #8234-style duplicate-buttons bug.
            // Reported by @walterbender: "Changing the value in the
            // pitchstaircase pitch still seems to break the open pitch
            // staircase."
            this._refresh();
            return;
        }

        const widgetWindow = this._openWindow();
        this._addToolbar(widgetWindow);

        // The pitch-staircase (psc) table
        this._pscTable = document.createElement("table");
        widgetWindow.getWidgetBody().append(this._pscTable);
        this._comparePanel = document.createElement("div");
        this._comparePanel.className = "pitch-staircase-compare-panel";
        widgetWindow.getWidgetBody().append(this._comparePanel);
        this._refresh();

        activity.textMsg(_("Click on a note to create a new step."), 3000);

        widgetWindow.onmaximize = () => {
            this._onMaximize(widgetWindow);
        };
    }

    /**
     * Computes the exact reduced ratio and cent distance between two stair rows
     * built from a common starting pitch.
     *
     * @param {Array} stair1 - Baseline stair tuple.
     * @param {Array} stair2 - Target stair tuple.
     * @returns {object} Comparison result with `valid`, `ratioNum`, `ratioDen`, `cents`, `centsFormatted`, or `error`.
     */
    static compareIntervals(stair1, stair2) {
        if (!Array.isArray(stair1) || !Array.isArray(stair2)) {
            return { valid: false, error: _("Select two valid stairs to compare.") };
        }

        const f1 = Number(stair1[2]);
        const rawD1 = stair1[3];
        const rawN1 = stair1[4];
        const d1 = Number(rawD1);
        const n1 = Number(rawN1);
        const init1 = Number(stair1[6]);
        const f2 = Number(stair2[2]);
        const rawD2 = stair2[3];
        const rawN2 = stair2[4];
        const d2 = Number(rawD2);
        const n2 = Number(rawN2);
        const init2 = Number(stair2[6]);

        const values = [f1, d1, n1, init1, f2, d2, n2, init2];
        if (values.some(v => !Number.isFinite(v) || v <= 0)) {
            return {
                valid: false,
                error: _("Selected stairs have invalid frequency or ratio data.")
            };
        }

        const tolerance = 1e-6 * Math.max(1, Math.abs(init1), Math.abs(init2));
        if (Math.abs(init1 - init2) > tolerance) {
            return {
                valid: false,
                error: _("Select two stairs built from the same starting pitch.")
            };
        }

        const cents = 1200 * Math.log2(f2 / f1);
        const centsFormatted = parseFloat(cents.toFixed(2));

        const toExactBigInt = val => {
            if (typeof val === "bigint") return val;
            if (typeof val === "number") return Number.isSafeInteger(val) ? BigInt(val) : null;
            if (typeof val === "string" && /^\d+$/.test(val.trim())) return BigInt(val.trim());
            return null;
        };

        const bn1 = toExactBigInt(rawN1);
        const bd1 = toExactBigInt(rawD1);
        const bn2 = toExactBigInt(rawN2);
        const bd2 = toExactBigInt(rawD2);

        let ratioNum = null;
        let ratioDen = null;
        let ratioExact = false;
        if (bn1 !== null && bd1 !== null && bn2 !== null && bd2 !== null) {
            let num = bn2 * bd1;
            let den = bd2 * bn1;
            let a = num < 0n ? -num : num;
            let b = den < 0n ? -den : den;
            while (b !== 0n) {
                const t = b;
                b = a % b;
                a = t;
            }
            const gcd = a || 1n;
            num /= gcd;
            den /= gcd;
            ratioNum = num <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(num) : num.toString();
            ratioDen = den <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(den) : den.toString();
            ratioExact = true;
        }

        return {
            valid: true,
            ratioExact,
            ratioNum,
            ratioDen,
            cents,
            centsFormatted,
            f1,
            f2
        };
    }

    /**
     * Toggles a stair row in the 2-row interval comparison selection.
     *
     * @private
     * @param {number} index - Index in `this.Stairs`.
     * @returns {void}
     */
    _toggleCompareStair(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.Stairs.length) {
            return;
        }
        const stair = this.Stairs[index];
        const selectedStairs = Array.isArray(this._compareSelectedStairs)
            ? [...this._compareSelectedStairs]
            : (this._compareSelection || []).map(i => this.Stairs[i]).filter(Boolean);
        const existingPos = selectedStairs.indexOf(stair);
        if (existingPos !== -1) {
            selectedStairs.splice(existingPos, 1);
        } else if (selectedStairs.length >= 2) {
            selectedStairs.splice(0, selectedStairs.length - 1);
            selectedStairs.push(stair);
        } else {
            selectedStairs.push(stair);
        }
        this._compareSelectedStairs = selectedStairs;
        this._compareSelection = selectedStairs
            .map(s => this.Stairs.indexOf(s))
            .filter(idx => idx !== -1);
        this._renderComparisonPanel();
    }

    /**
     * Auditions the two currently selected stairs together as an interval pair.
     *
     * @private
     * @returns {void}
     */
    _auditionComparisonPair() {
        if (!this._compareSelection || this._compareSelection.length !== 2) {
            return;
        }
        const stair1 = this.Stairs[this._compareSelection[0]];
        const stair2 = this.Stairs[this._compareSelection[1]];
        const result = PitchStaircase.compareIntervals(stair1, stair2);
        if (!result.valid || !this.activity || !this.activity.logo || !this.activity.logo.synth) {
            return;
        }
        const voice = typeof DEFAULTVOICE !== "undefined" ? DEFAULTVOICE : "electronic synth";
        this.activity.logo.synth.trigger(0, [result.f1, result.f2], 1, voice, null, null);
    }

    /**
     * Updates the interval comparison panel and row selection highlights.
     *
     * @private
     * @returns {void}
     */
    _renderComparisonPanel() {
        let validSelection;
        if (Array.isArray(this._compareSelectedStairs)) {
            const preservedStairs = [];
            const preservedIndexes = [];
            for (const stair of this._compareSelectedStairs) {
                const idx = this.Stairs.indexOf(stair);
                if (idx !== -1) {
                    preservedStairs.push(stair);
                    preservedIndexes.push(idx);
                }
            }
            this._compareSelectedStairs = preservedStairs;
            validSelection = preservedIndexes;
        } else {
            validSelection = (this._compareSelection || []).filter(
                idx => Number.isInteger(idx) && idx >= 0 && idx < this.Stairs.length
            );
            this._compareSelectedStairs = validSelection.map(idx => this.Stairs[idx]);
        }
        this._compareSelection = validSelection;

        if (this._pscTable && this._pscTable.rows) {
            for (let i = 0; i < this._pscTable.rows.length; i++) {
                const row = this._pscTable.rows[i];
                const btn =
                    row && typeof row.querySelector === "function"
                        ? row.querySelector(".pitch-staircase-compare-btn")
                        : null;
                const isSelected = validSelection.includes(i);
                if (btn && btn.classList) {
                    if (isSelected) {
                        btn.classList.add("active");
                    } else {
                        btn.classList.remove("active");
                    }
                    if (typeof btn.setAttribute === "function") {
                        btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
                    }
                }
            }
        }

        if (!this._comparePanel || typeof this._comparePanel.replaceChildren !== "function") {
            return;
        }

        if (this.Stairs.length < 2) {
            this._comparePanel.replaceChildren();
            return;
        }

        const textSpan = document.createElement("span");
        textSpan.className = "pitch-staircase-compare-text";

        if (validSelection.length < 2) {
            textSpan.textContent = _("Select 2 stairs to compare intervals (%1/2)").replace(
                "%1",
                () => String(validSelection.length)
            );
            this._comparePanel.replaceChildren(textSpan);
            return;
        }

        const result = PitchStaircase.compareIntervals(
            this.Stairs[validSelection[0]],
            this.Stairs[validSelection[1]]
        );
        if (!result.valid) {
            textSpan.textContent = result.error;
            this._comparePanel.replaceChildren(textSpan);
            return;
        }

        textSpan.textContent = result.ratioExact
            ? _("Interval difference: %1/%2 (%3 cents)")
                  .replace("%1", () => String(result.ratioNum))
                  .replace("%2", () => String(result.ratioDen))
                  .replace("%3", () => String(result.centsFormatted))
            : _("Interval difference: approximate (%1 cents)").replace("%1", () =>
                  String(result.centsFormatted)
              );

        const auditionBtn = document.createElement("button");
        auditionBtn.type = "button";
        auditionBtn.className = "pitch-staircase-audition-btn";
        auditionBtn.textContent = _("Audition Pair");
        auditionBtn.onclick = () => {
            this._auditionComparisonPair();
        };

        this._comparePanel.replaceChildren(textSpan, document.createTextNode(" "), auditionBtn);
    }
}
PitchStaircase.installModules();

if (typeof module !== "undefined") {
    module.exports = PitchStaircase;
}
