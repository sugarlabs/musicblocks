// Copyright (c) 2016-21 Walter Bender
// Copyright (c) 2016 Hemant Kasat
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// This widget enable us to create pitches of different frequency varying
// from given frequency to nextoctave frequency(two times the given frequency)
// in continuous manner.

/* global _, Tone, getCurrentEDO, clampNumber, announceToScreenReader */

/*
   Global locations
    js/utils/utils.js
        _
*/

/* exported PitchSlider */
class PitchSlider {
    /** AMD module dependencies for lazy loading. */
    static dependencies = ["widgets/pitchslider"];

    static ICONSIZE = 32;
    static MIN_FREQUENCY = 27.5;
    static MAX_FREQUENCY = 16744.04;
    static DEFAULT_FREQUENCY = 392;

    static normalizeFrequency(value) {
        const frequency = Number(value);

        if (
            (typeof value !== "number" && typeof value !== "string") ||
            (typeof value === "string" && value.trim() === "") ||
            !Number.isFinite(frequency) ||
            frequency <= 0
        ) {
            return PitchSlider.DEFAULT_FREQUENCY;
        }
        return clampNumber(
            frequency,
            PitchSlider.MIN_FREQUENCY,
            PitchSlider.MAX_FREQUENCY,
            PitchSlider.DEFAULT_FREQUENCY
        );
    }
    /**
     * Computes the acoustic beat rate |f2 - f1| in Hz between two frequencies.
     *
     * @param {number} f1 - Reference frequency in Hz.
     * @param {number} f2 - Comparison frequency in Hz.
     * @returns {number} Beat rate in Hz, or 0 for non-finite inputs.
     */
    static computeBeatRate(f1, f2) {
        if (
            typeof f1 !== "number" ||
            typeof f2 !== "number" ||
            !Number.isFinite(f1) ||
            !Number.isFinite(f2)
        ) {
            return 0;
        }
        return Math.abs(f2 - f1);
    }

    /**
     * @constructor
     */
    constructor() {
        this._delta = 0;
        this.sliders = {};
        this._cellScale = 0;
        this.isActive = false;
        this.activeSlider = null;
        this._keyHandler = null;
        this.referenceFrequency = null;
        this.isReferencePlaying = false;
        this._refSineOsc = null;
        this._liveSineOsc = null;
        this._beatStatusLabel = null;
        this._beatToggleBtn = null;
    }

    /**
     * Initializes the pitch/slider
     * @returns {void}
     */
    init(activity) {
        this.activity = activity;
        const edo = getCurrentEDO(activity.logo.synth.inTemperament);
        const semitone = Math.pow(2, 1 / edo);
        // Preserve pending frequency before closing an existing window.
        const pendingFrequency = this.frequency;

        const openWindow =
            typeof window !== "undefined" &&
            window.widgetWindows &&
            window.widgetWindows.openWindows
                ? window.widgetWindows.openWindows["slider"]
                : null;

        if (openWindow && typeof openWindow.onclose === "function") {
            openWindow.onclose();

            // Preserve a newly supplied frequency during reinitialization.
            if (pendingFrequency !== undefined && pendingFrequency !== null) {
                this.frequency = pendingFrequency;
            }
        }
        this._stopReferenceMode();
        this.sliders = {};
        this._refButtons = {};
        this.activeSlider = null;
        if (!this.frequencies || !this.frequencies.length) {
            if (this.frequency !== undefined && this.frequency !== null) {
                this.frequencies = [PitchSlider.normalizeFrequency(this.frequency)];
                this.frequency = null;
            } else {
                this.frequencies = [PitchSlider.DEFAULT_FREQUENCY];
            }
        } else {
            this.frequencies = this.frequencies.map(f => PitchSlider.normalizeFrequency(f));
        }
        this.initialFrequencies = [...this.frequencies];

        const oscillators = [];
        for (let i = 0; i < this.frequencies.length; i++) {
            const osc = new Tone.AMSynth().toDestination();
            oscillators.push(osc);
        }
        this._oscillators = oscillators;

        this._cellScale = 1.0;
        if (this._keyHandler) {
            document.removeEventListener("keydown", this._keyHandler, true);
            this._keyHandler = null;
        }

        this.widgetWindow = window.widgetWindows.windowFor(this, "pitch slider", "slider", true);
        if (typeof this.widgetWindow.takeFocus === "function") {
            this.widgetWindow.takeFocus();
        }
        announceToScreenReader(_("Pitch Slider opened"));

        this.isActive = true;

        activity.logo.pitchSlider = this;

        this.widgetWindow.onclose = () => {
            this._stopReferenceMode();
            if (this._keyHandler) {
                document.removeEventListener("keydown", this._keyHandler, true);
                this._keyHandler = null;
            }
            for (const osc of oscillators) {
                osc.triggerRelease();
                osc.dispose();
            }
            this._oscillators = null;
            this.isActive = false;
            this.frequency = null;
            activity.logo.pitchSlider = null;
            announceToScreenReader(_("Pitch Slider closed"));
            this.widgetWindow.destroy();
        };

        const keyHandler = event => {
            if (!this.isActive) return;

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
                (activeElement.tagName === "TEXTAREA" ||
                    activeElement.isContentEditable ||
                    (activeElement.tagName === "INPUT" && activeElement.type !== "range"))
            ) {
                return;
            }

            if (
                activeElement &&
                (activeElement.tagName === "BUTTON" || activeElement.tagName === "SELECT")
            ) {
                return;
            }

            if (
                event.key === "ArrowUp" ||
                event.key === "ArrowDown" ||
                event.key === "ArrowLeft" ||
                event.key === "ArrowRight"
            ) {
                event.preventDefault();
                event.stopPropagation();

                const sliderToUse = this.activeSlider !== null ? this.activeSlider : 0;

                if (this.sliders[sliderToUse]) {
                    const slider = this.sliders[sliderToUse];
                    const min = parseFloat(slider.min);
                    const max = parseFloat(slider.max);
                    const currentValue = parseFloat(slider.value);
                    const stepBase = this.initialFrequencies[sliderToUse] / 2;

                    const steps = event.shiftKey ? edo : 1;

                    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
                        // Move up by a semitone or an octave if Shift is pressed
                        slider.value = this._stepFrequency(
                            currentValue,
                            steps,
                            semitone,
                            min,
                            max,
                            stepBase
                        );
                    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
                        // Move down by a semitone or an octave if Shift is pressed
                        slider.value = this._stepFrequency(
                            currentValue,
                            -steps,
                            semitone,
                            min,
                            max,
                            stepBase
                        );
                    }

                    slider._fromKeyboard = true;
                    try {
                        const inputEvent = new Event("input", { bubbles: true });
                        slider.dispatchEvent(inputEvent);
                    } finally {
                        slider._fromKeyboard = false;
                    }
                }

                return false;
            }
        };

        this._keyHandler = keyHandler;
        document.addEventListener("keydown", keyHandler, true);

        const MakeToolbar = id => {
            const toolBarDiv = document.createElement("div");
            this.widgetWindow._toolbar.appendChild(toolBarDiv);
            toolBarDiv.className = "pitchSliderColumn";
            toolBarDiv.style.float = "left";

            // Semitone steps count from an octave below the starting pitch, even
            // when the slider's own range is cut short by the supported limits.
            const stepBase = this.initialFrequencies[id] / 2;
            const min = Math.max(stepBase, PitchSlider.MIN_FREQUENCY);
            const max = Math.min(this.initialFrequencies[id] * 2, PitchSlider.MAX_FREQUENCY);
            const slider = this.widgetWindow.addRangeSlider(
                this.frequencies[id],
                toolBarDiv,
                min,
                max,
                "pitchSlider"
            );

            // Set the leftmost slider as active by default
            if (id === "0") {
                this.activeSlider = id;
            }

            const selectSlider = () => {
                this.activeSlider = id;
                if (typeof this.widgetWindow.takeFocus === "function") {
                    this.widgetWindow.takeFocus();
                }
                if (this.isReferencePlaying) {
                    this._updateBeatDisplay(id);
                }
            };

            slider.addEventListener("pointerdown", selectSlider);
            slider.addEventListener("mousedown", selectSlider);
            slider.addEventListener("focus", selectSlider);

            const freqLabel = document.createElement("div");
            freqLabel.className = "wfbtItem";
            toolBarDiv.appendChild(freqLabel);
            const sliderName = this._getSliderName(id);
            slider.setAttribute("aria-label", sliderName);
            const updateFrequencyLabel = () => {
                const formatted = String(parseFloat(Number(this.frequencies[id]).toFixed(2)));
                const hzText = _("%s Hz").replace("%s", formatted);
                freqLabel.textContent = formatted;
                slider.setAttribute("aria-valuetext", hzText);
                return hzText;
            };
            updateFrequencyLabel();

            this.sliders[id] = slider;
            const changeFreq = () => {
                this.frequencies[id] = parseFloat(this.sliders[id].value);
                oscillators[id].frequency.linearRampToValueAtTime(
                    this.frequencies[id],
                    Tone.now() + 0.05
                );
                const hzText = updateFrequencyLabel();
                if (
                    this.isReferencePlaying &&
                    (this.activeSlider === null || this.activeSlider === id)
                ) {
                    this._updateBeatDisplay(id);
                } else {
                    this._updateReferenceButtons();
                }
                return hzText;
            };

            slider.oninput = () => {
                if (this.isReferencePlaying) {
                    const hzText = changeFreq();
                    if (slider._fromKeyboard) {
                        announceToScreenReader(hzText, { interrupt: true });
                    }
                    return;
                }
                if (slider._fromKeyboard) {
                    const hzText = changeFreq();
                    announceToScreenReader(hzText, { interrupt: true });
                    oscillators[id].triggerAttackRelease(this.frequencies[id], "4n");
                    return;
                }
                oscillators[id].triggerAttack(this.frequencies[id]);
                changeFreq();
            };
            slider.onchange = () => {
                // this._save(this.frequencies[id]);
                oscillators[id].triggerRelease();
            };

            const labelButtonForSlider = (btn, label) => {
                if (btn && typeof btn.setAttribute === "function") {
                    btn.setAttribute("aria-label", this._formatButtonAriaLabel(label, id));
                }
                return btn;
            };

            labelButtonForSlider(
                this.widgetWindow.addButton(
                    "up.svg",
                    PitchSlider.ICONSIZE,
                    _("Move up"),
                    toolBarDiv
                ),
                _("Move up")
            ).onclick = () => {
                this.activeSlider = id;
                slider.value = this._stepFrequency(slider.value, 1, semitone, min, max, stepBase);
                const hzText = changeFreq();
                announceToScreenReader(hzText, { interrupt: true });
                if (!this.isReferencePlaying) {
                    oscillators[id].triggerAttackRelease(this.frequencies[id], "4n");
                }
            };

            labelButtonForSlider(
                this.widgetWindow.addButton(
                    "down.svg",
                    PitchSlider.ICONSIZE,
                    _("Move down"),
                    toolBarDiv
                ),
                _("Move down")
            ).onclick = () => {
                this.activeSlider = id;
                slider.value = this._stepFrequency(slider.value, -1, semitone, min, max, stepBase);
                const hzText = changeFreq();
                announceToScreenReader(hzText, { interrupt: true });
                if (!this.isReferencePlaying) {
                    oscillators[id].triggerAttackRelease(this.frequencies[id], "4n");
                }
            };

            labelButtonForSlider(
                this.widgetWindow.addButton(
                    "export-chunk.svg",
                    PitchSlider.ICONSIZE,
                    _("Save"),
                    toolBarDiv
                ),
                _("Save")
            ).onclick = () => {
                this._save(this.frequencies[id]);
            };

            labelButtonForSlider(
                this.widgetWindow.addButton(
                    "reload.svg",
                    PitchSlider.ICONSIZE,
                    _("Reset"),
                    toolBarDiv
                ),
                _("Reset")
            ).onclick = () => {
                this.activeSlider = id;
                const initialFreq =
                    this.initialFrequencies && this.initialFrequencies[id] !== undefined
                        ? this.initialFrequencies[id]
                        : PitchSlider.DEFAULT_FREQUENCY;
                slider.value = initialFreq;
                const hzText = changeFreq();
                announceToScreenReader(
                    _("%s reset to %s").replace("%s", sliderName).replace("%s", hzText),
                    { interrupt: true }
                );
                if (!this.isReferencePlaying) {
                    oscillators[id].triggerAttackRelease(this.frequencies[id], "4n");
                }
            };

            const refTitle = this._getReferenceButtonTitle(id);
            const refBtn = this.widgetWindow.addButton(
                "play-button.svg",
                PitchSlider.ICONSIZE,
                refTitle,
                toolBarDiv
            );
            if (refBtn) {
                labelButtonForSlider(refBtn, refTitle);
                if (typeof refBtn.setAttribute === "function") {
                    refBtn.setAttribute("aria-pressed", "false");
                }
                refBtn.onclick = () => {
                    if (!this.isReferencePlaying) {
                        this.activeSlider = id;
                    }
                    this._toggleReferenceMode();
                };
                this._refButtons[id] = refBtn;
            }
        };

        for (let i = 0; i < this.frequencies.length; i++) {
            MakeToolbar(String(i));
        }

        const beatBar = document.createElement("div");
        beatBar.className = "pitchSliderBeatBar";
        beatBar.style.clear = "both";
        beatBar.style.display = "flex";
        beatBar.style.alignItems = "center";
        beatBar.style.padding = "8px";
        beatBar.style.width = "100%";
        beatBar.style.boxSizing = "border-box";
        const beatStatusLabel = document.createElement("span");
        beatStatusLabel.className = "pitchSliderBeatLabel";
        beatStatusLabel.style.color = "#ffffff";
        beatStatusLabel.style.fontSize = "13px";
        beatStatusLabel.style.whiteSpace = "nowrap";
        if (typeof beatStatusLabel.setAttribute === "function") {
            beatStatusLabel.setAttribute("aria-live", "polite");
        }
        beatStatusLabel.textContent = "";
        beatBar.appendChild(beatStatusLabel);
        this.widgetWindow._toolbar.appendChild(beatBar);
        this._beatStatusLabel = beatStatusLabel;

        activity.textMsg(
            _("Use the up/down buttons or arrow keys to change pitch.") +
                " " +
                _("Click the Save button to create a note block."),
            3000
        );
        window.requestAnimationFrame(() => this.widgetWindow.sendToCenter());
    }

    /**
     * Calculates semitone frequency step with bounds clamping.
     * Snaps to exact semitones relative to `base` to prevent octave drift.
     *
     * @private
     * @param {number|string} currentValue
     * @param {number} steps - integer number of semitone steps to move
     * @param {number} semitone - frequency multiplier for one semitone
     * @param {number} min
     * @param {number} max
     * @param {number} [base=min] - frequency that the semitone steps are counted from
     * @returns {number} Clamped frequency value
     */
    _stepFrequency(currentValue, steps, semitone, min, max, base = min) {
        const val = parseFloat(currentValue);
        // Between two notes, start from the one behind the direction of travel so
        // no note is skipped. A value this close to a note counts as that note.
        const tolerance = 0.05;
        const position = Math.log(val / base) / Math.log(semitone);
        const currentStep =
            steps > 0 ? Math.floor(position + tolerance) : Math.ceil(position - tolerance);
        const newStep = currentStep + steps;
        const target = base * Math.pow(semitone, newStep);
        return clampNumber(target, min, max);
    }

    /**
     * @private
     * @param {number} frequency
     * @returns {void}
     */
    _save(frequency) {
        for (const name in this.activity.blocks.palettes.dict) {
            this.activity.blocks.palettes.dict[name].hideMenu(true);
        }

        this.activity.refreshCanvas();

        const newStack = [
            [0, "newnote", 100 + this._delta, 100 + this._delta, [null, 1, 4, 7]],
            [1, "divide", 0, 0, [0, 2, 3]],
            [2, ["number", { value: 1 }], 0, 0, [1]],
            [3, ["number", { value: 4 }], 0, 0, [1]],
            [4, "vspace", 0, 0, [0, 5]],
            [5, "hertz", 0, 0, [4, 6, null]],
            [6, ["number", { value: frequency }], 0, 0, [5]],
            [7, "hidden", 0, 0, [0, null]]
        ];
        this._delta += 21;

        this.activity.blocks.loadNewBlocks(newStack);
    }

    /**
     * Creates a pure sine synthesizer using Tone.js, falling back to AMSynth in minimal test mocks.
     *
     * @private
     * @returns {Object} Tone synth instance routed to destination.
     */
    _createSineSynth() {
        if (typeof Tone !== "undefined" && typeof Tone.Synth === "function") {
            return new Tone.Synth({ oscillator: { type: "sine" } }).toDestination();
        }
        return new Tone.AMSynth().toDestination();
    }

    /**
     * Returns the localized accessible name for a slider column.
     *
     * @private
     * @param {string} id - Slider index key.
     * @returns {string} Localized slider name.
     */
    _getSliderName(id) {
        return _("Pitch slider %s").replace("%s", String(Number(id) + 1));
    }

    /**
     * Formats an accessible button label that includes its owning slider name.
     *
     * @private
     * @param {string} label - Base button action label.
     * @param {string} id - Slider index key.
     * @returns {string} Localized accessible button label.
     */
    _formatButtonAriaLabel(label, id) {
        return _("%s, %s").replace("%s", label).replace("%s", this._getSliderName(id));
    }

    /**
     * Returns the hover help title for a slider's reference-tone toggle button.
     *
     * @private
     * @param {string} id - Slider index key.
     * @returns {string} Localized tooltip string.
     */
    _getReferenceButtonTitle(id) {
        if (this.isReferencePlaying) {
            return _("pause reference tone");
        }
        const freq = Number(this.frequencies[id]);
        const formatted = Number.isFinite(freq) ? parseFloat(freq.toFixed(2)) : "";
        return _("reference tone %s").replace("%s", () => `${formatted} Hz`);
    }

    /**
     * Updates all reference-tone toolbar buttons to reflect play/pause state and current Hz.
     *
     * @private
     * @returns {void}
     */
    _updateReferenceButtons() {
        if (!this._refButtons) {
            return;
        }
        const iconSrc = this.isReferencePlaying
            ? "header-icons/pause-button.svg"
            : "header-icons/play-button.svg";
        const pressed = this.isReferencePlaying ? "true" : "false";

        for (const id of Object.keys(this._refButtons)) {
            const btn = this._refButtons[id];
            if (!btn) {
                continue;
            }
            const title = this._getReferenceButtonTitle(id);
            btn.tip = title;
            btn.title = title;
            if (typeof btn.setAttribute === "function") {
                btn.setAttribute("aria-label", this._formatButtonAriaLabel(title, id));
                btn.setAttribute("aria-pressed", pressed);
            }
            if (typeof btn.replaceChildren === "function") {
                const img = document.createElement("img");
                img.src = iconSrc;
                img.title = title;
                img.alt = title;
                img.height = PitchSlider.ICONSIZE;
                img.width = PitchSlider.ICONSIZE;
                img.style.verticalAlign = "middle";
                btn.replaceChildren(document.createTextNode("\u00a0\u00a0"), img);
            }
        }
    }

    /**
     * Toggles reference-tone beat mode on or off.
     *
     * @private
     * @returns {void}
     */
    _toggleReferenceMode() {
        if (this.isReferencePlaying) {
            this._stopReferenceMode();
            return;
        }

        const id =
            this.activeSlider !== null && this.frequencies[this.activeSlider] !== undefined
                ? this.activeSlider
                : "0";
        const refFreq = Number(this.frequencies[id]);
        if (!Number.isFinite(refFreq) || refFreq <= 0) {
            return;
        }

        if (Array.isArray(this._oscillators)) {
            for (const osc of this._oscillators) {
                if (osc && typeof osc.triggerRelease === "function") {
                    osc.triggerRelease();
                }
            }
        }

        this.referenceFrequency = refFreq;
        try {
            this._refSineOsc = this._createSineSynth();
            this._liveSineOsc = this._createSineSynth();
            this._refSineOsc.triggerAttack(refFreq);
            this._liveSineOsc.triggerAttack(refFreq);
        } catch (err) {
            this._stopReferenceMode();
            throw err;
        }
        this.isReferencePlaying = true;

        this._updateReferenceButtons();
        this._updateBeatDisplay(id);
    }

    /**
     * Updates the live sine frequency and predicted beat-rate readout |f2 - f1|.
     *
     * @private
     * @param {string} [sliderId] - Active slider key.
     * @returns {void}
     */
    _updateBeatDisplay(sliderId) {
        if (!this.isReferencePlaying || this.referenceFrequency === null) {
            return;
        }

        const id =
            sliderId !== undefined && this.frequencies[sliderId] !== undefined
                ? sliderId
                : this.activeSlider !== null && this.frequencies[this.activeSlider] !== undefined
                  ? this.activeSlider
                  : "0";
        const liveFreq = Number(this.frequencies[id]);
        if (!Number.isFinite(liveFreq)) {
            return;
        }

        if (this._liveSineOsc && this._liveSineOsc.frequency) {
            this._liveSineOsc.frequency.linearRampToValueAtTime(liveFreq, Tone.now() + 0.05);
        }

        const beatRate = PitchSlider.computeBeatRate(this.referenceFrequency, liveFreq);
        if (this._beatStatusLabel) {
            const formattedBeat = parseFloat(beatRate.toFixed(2));
            const formattedRef = parseFloat(this.referenceFrequency.toFixed(2));
            this._beatStatusLabel.textContent = _("Ref: %1 Hz | Beat: %2 Hz")
                .replace("%1", () => String(formattedRef))
                .replace("%2", () => String(formattedBeat));
        }
    }

    /**
     * Stops and disposes the two reference-mode sine tones.
     *
     * @private
     * @returns {void}
     */
    _stopReferenceMode() {
        for (const osc of [this._refSineOsc, this._liveSineOsc]) {
            if (osc) {
                try {
                    if (typeof osc.triggerRelease === "function") {
                        osc.triggerRelease();
                    }
                } finally {
                    if (typeof osc.dispose === "function") {
                        try {
                            osc.dispose();
                        } catch {
                            // Ensure remaining oscillator cleanup continues.
                        }
                    }
                }
            }
        }
        this._refSineOsc = null;
        this._liveSineOsc = null;
        this.isReferencePlaying = false;
        this.referenceFrequency = null;

        this._updateReferenceButtons();
        if (this._beatStatusLabel) {
            this._beatStatusLabel.textContent = "";
        }
    }
}
if (typeof module !== "undefined") {
    module.exports = PitchSlider;
}
