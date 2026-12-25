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

/* global _, TEMPERAMENT */
/* exported HarmonicExplorerWidget */

/**
 * @file harmonicexplorer.js
 * @description Calm, Starter-first UI controller for RFC #11265 Phase 1.4
 * (Harmonic Series & Sensory Dissonance Explorer). Connects
 * HarmonicExplorerMath, HarmonicExplorerAudio, and HarmonicExplorerSave using
 * safe DOM APIs (zero innerHTML), accessible ARIA controls, deterministic
 * listener/audio teardown in destroy(), and a clean getDissonancePartials()
 * hook for Phase 2 collaboration.
 */

const HarmonicExplorerWidget = (() => {
    const STARTER_COUNT = 8;
    const DEFAULT_F0 = 261.63;

    function _resolveDep(provided, globalName, modulePath) {
        if (provided) {
            return provided;
        }
        if (typeof window !== "undefined" && window[globalName]) {
            return window[globalName];
        }
        if (typeof module !== "undefined" && module.exports && typeof require === "function") {
            return require(modulePath);
        }
        throw new Error(`${globalName} is required for HarmonicExplorerWidget`);
    }

    function _formatCents(cents) {
        if (typeof cents !== "number" || !Number.isFinite(cents)) {
            return "—";
        }
        const rounded = Math.abs(cents) < 0.05 ? 0 : cents;
        const text = rounded.toFixed(1);
        return rounded > 0 ? `+${text}¢` : `${text}¢`;
    }

    function _formatRatio(partial) {
        if (partial.reducedFraction) {
            return `${partial.reducedFraction[0]}:${partial.reducedFraction[1]}`;
        }
        return `${partial.ratio.toFixed(3)}×`;
    }

    function _formatTemperamentLabel(temperament, explicitLabel) {
        if (typeof explicitLabel === "string" && explicitLabel.trim()) {
            return explicitLabel.trim();
        }
        if (typeof temperament === "number" && Number.isInteger(temperament) && temperament >= 1) {
            return `${temperament}-EDO`;
        }
        if (temperament && typeof temperament === "object") {
            if (typeof temperament.name === "string" && temperament.name.trim()) {
                return temperament.name.trim();
            }
            if (typeof temperament.edo === "number" && Number.isInteger(temperament.edo)) {
                return `${temperament.edo}-EDO`;
            }
            if (
                typeof temperament.pitchNumber === "number" &&
                Number.isInteger(temperament.pitchNumber)
            ) {
                return `${temperament.pitchNumber}-tone`;
            }
        }
        return "custom";
    }

    function _makeEl(tag, className, text) {
        const el = document.createElement(tag);
        if (className) {
            el.className = className;
        }
        if (text !== undefined) {
            el.textContent = text;
        }
        return el;
    }

    /**
     * Mounts a calm, Starter-first Harmonic Series Explorer inside `container`.
     * @param {HTMLElement} container
     * @param {Object} [options]
     * @returns {Object}
     */
    function createWidget(container, options = {}) {
        if (!container || typeof container.appendChild !== "function") {
            throw new TypeError("container must be a valid DOM element");
        }

        const math = _resolveDep(options.math, "HarmonicExplorerMath", "./HarmonicExplorerMath");
        const audio = _resolveDep(
            options.audio,
            "HarmonicExplorerAudio",
            "./HarmonicExplorerAudio"
        );
        const save = _resolveDep(options.save, "HarmonicExplorerSave", "./HarmonicExplorerSave");
        const translate =
            typeof options.translate === "function" ? options.translate : text => text;
        const onSaveStack = typeof options.onSaveStack === "function" ? options.onSaveStack : null;

        const audioCtrl =
            typeof options.audioController === "object" && options.audioController
                ? options.audioController
                : audio.createController({
                      getAudioContext: options.getAudioContext
                  });

        const state = {
            f0: typeof options.f0 === "number" && options.f0 > 0 ? options.f0 : DEFAULT_F0,
            preset: options.preset || "harmonic",
            count: options.count || STARTER_COUNT,
            beta: options.beta !== undefined ? options.beta : 1,
            temperament: options.temperament !== undefined ? options.temperament : 12,
            temperamentLabel: _formatTemperamentLabel(
                options.temperament !== undefined ? options.temperament : 12,
                options.temperamentLabel
            ),
            layout: options.layout === "chord" ? "chord" : "sequence",
            showAdvanced: Boolean(options.showAdvanced),
            soloIndex: null,
            mutedIndices: new Set(),
            series: null,
            destroyed: false
        };

        const listeners = [];
        const rowListeners = [];
        function bind(el, event, handler, bucket = listeners) {
            el.addEventListener(event, handler);
            bucket.push({ el, event, handler });
        }
        function clearBucket(bucket) {
            for (const { el, event, handler } of bucket) {
                el.removeEventListener(event, handler);
            }
            bucket.length = 0;
        }

        const root = _makeEl("div", "harmonic-explorer");
        root.setAttribute("role", "region");
        root.setAttribute("aria-label", translate("Harmonic Series Explorer"));

        const statusEl = _makeEl("div", "harmonic-explorer__status", "");
        statusEl.setAttribute("role", "status");
        statusEl.setAttribute("aria-live", "polite");

        const temperamentEl = _makeEl("div", "harmonic-explorer__temperament", "");
        temperamentEl.setAttribute("aria-live", "polite");

        const toolbar = _makeEl("div", "harmonic-explorer__toolbar");
        const playBtn = _makeEl("button", "harmonic-explorer__btn", translate("Play"));
        playBtn.type = "button";
        const sweepBtn = _makeEl("button", "harmonic-explorer__btn", translate("Sweep"));
        sweepBtn.type = "button";
        const stopBtn = _makeEl("button", "harmonic-explorer__btn", translate("Stop"));
        stopBtn.type = "button";
        const saveBtn = _makeEl("button", "harmonic-explorer__btn", translate("Save as Stack"));
        saveBtn.type = "button";
        const advBtn = _makeEl("button", "harmonic-explorer__btn", translate("Advanced"));
        advBtn.type = "button";
        advBtn.setAttribute("aria-pressed", String(state.showAdvanced));

        toolbar.appendChild(playBtn);
        toolbar.appendChild(sweepBtn);
        toolbar.appendChild(stopBtn);
        toolbar.appendChild(saveBtn);
        toolbar.appendChild(advBtn);

        const advPanel = _makeEl("div", "harmonic-explorer__advanced");

        function _wrapField(labelText, control) {
            const label = _makeEl("label", "harmonic-explorer__field");
            const span = _makeEl("span", "harmonic-explorer__field-label", translate(labelText));
            label.appendChild(span);
            label.appendChild(control);
            return label;
        }

        const f0Input = _makeEl("input", "harmonic-explorer__input");
        f0Input.type = "number";
        f0Input.step = "0.1";
        f0Input.min = "20";
        f0Input.max = "4000";
        f0Input.value = String(state.f0);
        f0Input.setAttribute("aria-label", translate("Fundamental (Hz)"));

        const presetSelect = _makeEl("select", "harmonic-explorer__select");
        presetSelect.setAttribute("aria-label", translate("Preset"));
        for (const preset of Object.values(math.PRESETS)) {
            const opt = _makeEl("option", "", translate(preset.label));
            opt.value = preset.id;
            presetSelect.appendChild(opt);
        }
        presetSelect.value = state.preset;

        const countInput = _makeEl("input", "harmonic-explorer__input");
        countInput.type = "number";
        countInput.min = "1";
        countInput.max = String(math.MAX_PARTIALS);
        countInput.value = String(state.count);
        countInput.setAttribute("aria-label", translate("Partials"));

        const betaInput = _makeEl("input", "harmonic-explorer__input");
        betaInput.type = "number";
        betaInput.step = "0.005";
        betaInput.min = "0.5";
        betaInput.max = "2.0";
        betaInput.value = String(state.beta);
        betaInput.setAttribute("aria-label", translate("Stretch factor"));

        const layoutSelect = _makeEl("select", "harmonic-explorer__select");
        layoutSelect.setAttribute("aria-label", translate("Stack layout"));
        for (const mode of ["sequence", "chord"]) {
            const opt = _makeEl("option", "", translate(mode));
            opt.value = mode;
            layoutSelect.appendChild(opt);
        }
        layoutSelect.value = state.layout;

        advPanel.appendChild(_wrapField("Fundamental (Hz)", f0Input));
        advPanel.appendChild(_wrapField("Preset", presetSelect));
        advPanel.appendChild(_wrapField("Partials", countInput));
        advPanel.appendChild(_wrapField("Stretch β", betaInput));
        advPanel.appendChild(_wrapField("Stack layout", layoutSelect));

        const ladderEl = _makeEl("div", "harmonic-explorer__ladder");
        ladderEl.setAttribute("role", "list");

        root.appendChild(toolbar);
        root.appendChild(advPanel);
        root.appendChild(temperamentEl);
        root.appendChild(statusEl);
        root.appendChild(ladderEl);

        function setStatus(message) {
            statusEl.textContent = message;
        }

        function _currentNyquistHz() {
            if (typeof audioCtrl.getNyquistHz === "function") {
                const nyquist = audioCtrl.getNyquistHz();
                if (typeof nyquist === "number" && Number.isFinite(nyquist) && nyquist > 0) {
                    return nyquist;
                }
            }
            return math.DEFAULT_NYQUIST_HZ || 22050;
        }

        function recomputeSeries() {
            state.series = math.buildSeries({
                f0: state.f0,
                preset: state.preset,
                count: state.count,
                beta: state.beta,
                temperament: state.temperament,
                nyquistHz: _currentNyquistHz()
            });
            // Prune stale Solo/Mute indices when count or preset shrinks the ladder.
            const validIndices = new Set(state.series.partials.map(p => p.index));
            if (state.soloIndex !== null && !validIndices.has(state.soloIndex)) {
                state.soloIndex = null;
            }
            for (const mutedIdx of Array.from(state.mutedIndices)) {
                if (!validIndices.has(mutedIdx)) {
                    state.mutedIndices.delete(mutedIdx);
                }
            }
        }

        function renderLadder() {
            clearBucket(rowListeners);
            while (ladderEl.firstChild) {
                ladderEl.removeChild(ladderEl.firstChild);
            }
            const partials = state.series ? state.series.partials : [];
            for (const partial of partials) {
                const row = _makeEl("div", "harmonic-explorer__row");
                row.setAttribute("role", "listitem");

                const labelBtn = _makeEl(
                    "button",
                    "harmonic-explorer__partial",
                    `#${partial.index}  ${partial.frequency.toFixed(1)} Hz  (${_formatRatio(partial)})  ${_formatCents(partial.temperamentOffset ? partial.temperamentOffset.cents : null)}`
                );
                labelBtn.type = "button";
                labelBtn.disabled = !partial.audible;
                if (!partial.audible) {
                    labelBtn.title = translate("Outside audible range");
                }
                bind(
                    labelBtn,
                    "click",
                    () => {
                        if (state.destroyed || !partial.audible) {
                            return;
                        }
                        _syncNyquistAfterAudio(
                            audioCtrl.playPartial(partial.frequency, {
                                amplitude: partial.amplitudeNormalized
                            })
                        );
                        setStatus(
                            `${translate("Playing partial")} #${partial.index} (${partial.frequency.toFixed(1)} Hz)`
                        );
                    },
                    rowListeners
                );

                const muteBtn = _makeEl("button", "harmonic-explorer__toggle", translate("Mute"));
                muteBtn.type = "button";
                const isMuted = state.mutedIndices.has(partial.index);
                muteBtn.setAttribute("aria-pressed", String(isMuted));
                bind(
                    muteBtn,
                    "click",
                    () => {
                        if (state.mutedIndices.has(partial.index)) {
                            state.mutedIndices.delete(partial.index);
                        } else {
                            state.mutedIndices.add(partial.index);
                        }
                        render();
                    },
                    rowListeners
                );

                const soloBtn = _makeEl("button", "harmonic-explorer__toggle", translate("Solo"));
                soloBtn.type = "button";
                const isSolo = state.soloIndex === partial.index;
                soloBtn.setAttribute("aria-pressed", String(isSolo));
                bind(
                    soloBtn,
                    "click",
                    () => {
                        state.soloIndex = isSolo ? null : partial.index;
                        render();
                    },
                    rowListeners
                );

                row.appendChild(labelBtn);
                row.appendChild(muteBtn);
                row.appendChild(soloBtn);
                ladderEl.appendChild(row);
            }
        }

        function render() {
            if (state.destroyed) {
                return;
            }
            advPanel.hidden = !state.showAdvanced;
            advBtn.setAttribute("aria-pressed", String(state.showAdvanced));
            const presetMeta = math.PRESETS[state.preset];
            countInput.disabled = Boolean(presetMeta && presetMeta.kind === "ratios");
            temperamentEl.textContent = `${translate("Cents vs")}: ${state.temperamentLabel}`;
            recomputeSeries();
            renderLadder();
        }

        function _refreshSeriesIfNyquistChanged() {
            if (
                !state.destroyed &&
                state.series &&
                _currentNyquistHz() !== state.series.nyquistHz
            ) {
                render();
            }
        }

        function _syncNyquistAfterAudio(resultPromise) {
            if (!resultPromise || typeof resultPromise.then !== "function") {
                return;
            }
            resultPromise.then(() => {
                _refreshSeriesIfNyquistChanged();
            });
        }

        bind(playBtn, "click", () => {
            if (state.destroyed || !state.series) {
                return;
            }
            _syncNyquistAfterAudio(
                audioCtrl.playSeries(state.series, {
                    soloIndex: state.soloIndex,
                    mutedIndices: state.mutedIndices
                })
            );
            setStatus(translate("Playing harmonic series"));
        });

        bind(sweepBtn, "click", () => {
            if (state.destroyed || !state.series) {
                return;
            }
            _syncNyquistAfterAudio(
                audioCtrl.playArpeggio(state.series, {
                    soloIndex: state.soloIndex,
                    mutedIndices: state.mutedIndices
                })
            );
            setStatus(translate("Sweeping partials"));
        });

        bind(stopBtn, "click", () => {
            audioCtrl.stop();
            setStatus(translate("Stopped"));
        });

        bind(saveBtn, "click", () => {
            if (state.destroyed || !state.series) {
                return;
            }
            _refreshSeriesIfNyquistChanged();
            const exportOptions = {
                layout: state.layout,
                soloIndex: state.soloIndex,
                mutedIndices: state.mutedIndices
            };
            const result = save.buildStackBlocks(state.series, exportOptions);
            if (result.blocks.length === 0) {
                setStatus(translate("No audible partials to export"));
                return;
            }
            const roundTrip = save.verifySavedStackRoundTrip(
                state.series,
                result.blocks,
                0.01,
                exportOptions
            );
            if (!roundTrip.ok) {
                setStatus(translate("Export verification failed"));
                return;
            }
            if (onSaveStack) {
                try {
                    onSaveStack(result.blocks, {
                        layout: result.layout,
                        exportSpec: result.exportSpec,
                        roundTrip
                    });
                } catch {
                    setStatus(translate("Could not save stack"));
                    return;
                }
            }
            setStatus(
                result.exportSpec.mode === "frequencies"
                    ? translate("Saved exact frequencies stack")
                    : translate("Saved harmonic stack")
            );
        });

        bind(advBtn, "click", () => {
            state.showAdvanced = !state.showAdvanced;
            render();
        });

        bind(f0Input, "change", () => {
            const parsed = parseFloat(f0Input.value);
            if (Number.isFinite(parsed) && parsed >= 20 && parsed <= 4000) {
                state.f0 = parsed;
                render();
            } else {
                f0Input.value = String(state.f0);
                setStatus(translate("Fundamental must be between 20 and 4000 Hz"));
            }
        });

        bind(presetSelect, "change", () => {
            state.preset = presetSelect.value;
            const preset = math.PRESETS[state.preset];
            if (preset) {
                state.beta = preset.defaultBeta;
                betaInput.value = String(state.beta);
            }
            state.soloIndex = null;
            state.mutedIndices.clear();
            render();
        });

        bind(countInput, "change", () => {
            const parsed = parseInt(countInput.value, 10);
            if (Number.isInteger(parsed) && parsed >= 1 && parsed <= math.MAX_PARTIALS) {
                state.count = parsed;
                render();
            } else {
                countInput.value = String(state.count);
                setStatus(translate("Partial count out of range"));
            }
        });

        bind(betaInput, "change", () => {
            const parsed = parseFloat(betaInput.value);
            if (Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 2.0) {
                state.beta = parsed;
                render();
            } else {
                betaInput.value = String(state.beta);
                setStatus(translate("Stretch factor out of range"));
            }
        });

        bind(layoutSelect, "change", () => {
            state.layout = layoutSelect.value === "chord" ? "chord" : "sequence";
        });

        function destroy() {
            if (state.destroyed) {
                return;
            }
            state.destroyed = true;
            clearBucket(rowListeners);
            clearBucket(listeners);
            audioCtrl.dispose();
            if (root.parentNode) {
                root.parentNode.removeChild(root);
            }
        }

        function getDissonancePartials(handoffOptions = {}) {
            if (!state.series) {
                return { freqs: [], amps: [] };
            }
            _refreshSeriesIfNyquistChanged();
            const opts = handoffOptions && typeof handoffOptions === "object" ? handoffOptions : {};
            const targetSeries = opts.includeMuted
                ? state.series
                : save.filterActiveSeries(state.series, {
                      soloIndex: state.soloIndex,
                      mutedIndices: state.mutedIndices
                  });
            return math.toDissonancePartials(targetSeries, opts);
        }

        function setTemperament(temperament, label) {
            state.temperament = temperament !== undefined ? temperament : 12;
            state.temperamentLabel = _formatTemperamentLabel(state.temperament, label);
            render();
        }

        function getState() {
            return {
                f0: state.f0,
                preset: state.preset,
                count: state.count,
                beta: state.beta,
                temperament: state.temperament,
                temperamentLabel: state.temperamentLabel,
                layout: state.layout,
                showAdvanced: state.showAdvanced,
                soloIndex: state.soloIndex,
                mutedIndices: Array.from(state.mutedIndices),
                destroyed: state.destroyed
            };
        }

        container.appendChild(root);
        render();

        return Object.freeze({
            element: root,
            render,
            destroy,
            setTemperament,
            getState,
            getDissonancePartials
        });
    }

    /**
     * Floating Music Blocks window wrapper for `WidgetBlocks.js` (`_lazyLoadWidget`).
     */
    class HarmonicExplorerWindow {
        static dependencies = [
            "widgets/HarmonicExplorerMath",
            "widgets/HarmonicExplorerAudio",
            "widgets/HarmonicExplorerSave",
            "widgets/harmonicexplorer"
        ];

        constructor(activity, options = {}) {
            this.activity = activity;
            this.logo = activity && activity.logo ? activity.logo : null;
            this.turtle = options.turtle !== undefined ? options.turtle : 0;
            this.widgetWindow = null;
            this.explorer = null;

            const translate = typeof _ === "function" ? _ : text => text;
            const host = document.createElement("div");

            const initialTemperament = this._readActiveTemperament();
            this.explorer = createWidget(host, {
                f0: options.f0 !== undefined ? options.f0 : DEFAULT_F0,
                temperament: initialTemperament.spec,
                temperamentLabel: initialTemperament.label,
                translate,
                onSaveStack: blocks => {
                    if (
                        this.activity &&
                        this.activity.blocks &&
                        typeof this.activity.blocks.loadNewBlocks === "function"
                    ) {
                        this.activity.blocks.loadNewBlocks(blocks);
                    }
                }
            });

            if (typeof window !== "undefined" && window.widgetWindows) {
                this.widgetWindow = window.widgetWindows.windowFor(
                    this,
                    translate("harmonic explorer")
                );
                this.widgetWindow.clear();
                const body =
                    typeof this.widgetWindow.getWidgetBody === "function"
                        ? this.widgetWindow.getWidgetBody()
                        : null;
                if (body && typeof body.appendChild === "function") {
                    body.appendChild(host);
                }
                this.widgetWindow.show();
                this.widgetWindow.onclose = () => {
                    this.destroy();
                };
            }
        }

        syncFromLogo() {
            if (this.explorer && typeof this.explorer.setTemperament === "function") {
                const active = this._readActiveTemperament();
                this.explorer.setTemperament(active.spec, active.label);
            }
        }

        _readActiveTemperament() {
            const synth = this.logo && this.logo.synth ? this.logo.synth : null;
            if (!synth || !synth.inTemperament) {
                return { spec: 12, label: "12-EDO" };
            }
            if (typeof TEMPERAMENT !== "undefined" && TEMPERAMENT[synth.inTemperament]) {
                return {
                    spec: TEMPERAMENT[synth.inTemperament],
                    label: String(synth.inTemperament)
                };
            }
            return { spec: 12, label: "12-EDO" };
        }

        destroy() {
            if (this.explorer) {
                this.explorer.destroy();
                this.explorer = null;
            }
            if (this.logo) {
                this.logo.insideHarmonicExplorer = false;
                if (this.logo.harmonicExplorerWidget === this) {
                    this.logo.harmonicExplorerWidget = null;
                }
            }
            if (this.widgetWindow) {
                const win = this.widgetWindow;
                this.widgetWindow = null;
                if (typeof win.destroy === "function") {
                    win.destroy();
                }
            }
        }
    }

    return Object.freeze({
        STARTER_COUNT,
        DEFAULT_F0,
        createWidget,
        HarmonicExplorerWindow
    });
})();

if (typeof window !== "undefined") {
    window.HarmonicExplorerWidget = HarmonicExplorerWidget;
    window.HarmonicExplorerWindow = HarmonicExplorerWidget.HarmonicExplorerWindow;
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return HarmonicExplorerWidget;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = HarmonicExplorerWidget;
}
