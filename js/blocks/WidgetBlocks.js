// Copyright (c) 2019 Bottersnike
// Copyright (c) 2019-22 Walter Bender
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
   global

   last, _, FlowBlock, NOINPUTERRORMSG, MeterWidget,
   DEFAULTVOICE, instrumentsEffects, StackClampBlock, Oscilloscope,
   DEFAULTMODE, Tempo, PitchDrumMatrix, PhraseMaker, StatusMatrix,
   RhythmRuler, FILTERTYPES, instrumentsFilters, DEFAULTFILTERTYPE,
   TemperamentWidget, TimbreWidget, ModeWidget, PitchSlider,
   MusicKeyboard, PitchStaircase, SampleWidget, _THIS_IS_MUSIC_BLOCKS_,
   AIWidget, AIDebuggerWidget, Arpeggio, LegoWidget, ChordBuilderWidget, JustKeyboardWidget, requirejs
 */

/*
   Global locations
   - js/utils/utils.js
        _
   - js/logo.js
    NOINPUTERRORMSG
   - js/widgets/meterwidget.js
    MeterWidget
   - js/utils/musicutils.js
    DEFAULTVOICE, DEFAULTMODE, FILTERTYPES, DEFAULTFILTERTYPE
   - js/utils/synthutils.js
    instrumentsEffects, instrumentsFilters
   - js/protoblocks.js
    StackClampBlock
   - js/widgets/oscilloscope.js
    Oscilloscope
   - js/widgets/tempo.js
    Tempo
   - js/widgets/pitchdrummatrix.js
    PitchDrumMatrix
   - js/widgets/phrasemaker.js
    PhraseMaker
   - js/widgets/status.js
    StatusMatrix
   - js/widgets/rhythmruler.js
    RhythmRuler
   - js/widgets/temperament.js
    TemperamentWidget
   - js/widgets/timbre.js
    TimbreWidget
   - js/widgets/modewidget.js
    ModeWidget
   - js/widgets/pitchslider.js
    PitchSlider
   - js/widgets/musickeyboard.js
    MusicKeyboard
   - js/widgets/pitchstaircase.js
    PitchStaircase
    - js/widgets/aidebugger.js
    AIDebuggerWidget
   - js/widgets/legobricks.js
    LegoWidget

 */

/* exported setupWidgetBlocks */

/**
 * @param {string} activity - The activity for which blocks are being set up.
 */
function setupWidgetBlocks(activity) {
    /**
     * Environment-aware lazy module loader.
     * Uses AMD require() in the browser; calls callback synchronously in Node/Jest.
     * RequireJS reports every module that failed, so onError runs once, and the
     * failed modules are undefined so that the next request fetches them again.
     * A failed request still gets its callback once a retry loads the modules,
     * so that callback is ignored.
     *
     * @param {string|string[]} modules - The AMD module ids to load.
     * @param {Function} callback - Run once all the modules are loaded.
     * @param {Function} onError - Run with the RequireJS error if a module fails to load.
     * @returns {void}
     */
    function _lazyRequire(modules, callback, onError) {
        if (typeof define === "function" && define.amd) {
            let failed = false;
            requirejs(
                Array.isArray(modules) ? modules : [modules],
                () => {
                    if (!failed) callback();
                },
                err => {
                    err.requireModules?.forEach(id => requirejs.undef(id));
                    if (!failed) {
                        failed = true;
                        onError(err);
                    }
                }
            );
        } else {
            callback();
        }
    }

    /**
     * Tells the user that a widget could not be loaded, so they can retry once
     * their connection is back.
     *
     * @returns {void}
     */
    function _widgetLoadFailed() {
        activity.errorMsg(
            _("The widget could not be loaded. Check your connection and try again.")
        );
    }

    /**
     * Blocks waiting for each widget to load, by widget key. Each entry holds the
     * run that asked for the widget and a function that resumes its block.
     *
     * @type {Object.<string, Array<{run: number, resume: Function}>>}
     */
    const _widgetRequests = {};

    /**
     * Removes and returns the blocks waiting for a widget.
     *
     * @param {string} widgetKey - The key for the widget in the logo object.
     * @returns {Array<{run: number, resume: Function}>} The waiting blocks.
     */
    function _takeWidgetRequests(widgetKey) {
        const requests = _widgetRequests[widgetKey];
        delete _widgetRequests[widgetKey];
        return requests;
    }

    /**
     * Checks whether a run is still playing, so a widget that finishes loading
     * late does not resume a block from a run that was stopped or replaced.
     *
     * @param {object} logo - The logo object.
     * @param {number} run - The run generation recorded when the load started.
     * @returns {boolean} True if that run is still playing.
     */
    function _isCurrentRun(logo, run) {
        return run === logo.runGeneration && !logo.stopTurtle;
    }

    /**
     * Use a widget's declared dependencies when its constructor is already
     * available, otherwise fall back to the module ids needed to load it.
     *
     * @param {Function|null} widget - The loaded widget constructor, if any.
     * @param {string[]} fallback - AMD module ids for the widget.
     * @returns {string[]} Module ids to pass to the lazy loader.
     */
    function _getWidgetDependencies(widget, fallback) {
        return widget && Array.isArray(widget.dependencies) ? widget.dependencies : fallback;
    }

    /**
     * Ensures that a widget is loaded and initialized before executing block logic.
     * If the widget is missing, it initiates a lazy load and returns an interruption signal.
     *
     * @param {object} logo - The logo object.
     * @param {string} widgetKey - The key for the widget in the logo object.
     * @param {string[]} modules - The modules to require.
     * @param {Function} initFn - Callback to initialize the widget instance.
     * @param {object} turtle - The turtle object.
     * @param {object} blk - The block object.
     * @param {any} receivedArg - The received argument.
     * @returns {[null, number, boolean]|null} - Interruption signal or null if already loaded.
     */
    function _ensureWidget(logo, widgetKey, modules, initFn, turtle, blk, receivedArg) {
        if ((logo[widgetKey] ?? "loading") !== "loading") {
            return null;
        }

        (_widgetRequests[widgetKey] ??= []).push({
            run: logo.runGeneration,
            resume: () => logo.runFromBlockNow(logo, turtle, blk, true, receivedArg)
        });
        if (logo[widgetKey] !== "loading") {
            logo[widgetKey] = "loading";
            _lazyRequire(
                modules,
                () => {
                    logo[widgetKey] = initFn();
                    for (const request of _takeWidgetRequests(widgetKey)) {
                        if (_isCurrentRun(logo, request.run)) request.resume();
                    }
                },
                () => {
                    logo[widgetKey] = null;
                    if (
                        _takeWidgetRequests(widgetKey).some(request =>
                            _isCurrentRun(logo, request.run)
                        )
                    ) {
                        logo.doStopTurtles();
                        _widgetLoadFailed();
                    }
                }
            );
        }
        return [null, 0, true];
    }

    /**
     * Deferred widget loader for construction inside a turtle listener rather
     * than directly in flow(). Unlike _ensureWidget, there is no "loading"
     * guard or interruption signal: listener bodies already run once, after
     * the interpreter has moved on, so there is nothing for an interruption
     * to interrupt. Shares the same (logo, widgetKey, modules, factory, ...)
     * argument shape as _ensureWidget so the two loading paths read the same
     * way at the call site.
     *
     * @param {object} logo - The logo object.
     * @param {string} widgetKey - The key for the widget in the logo object.
     * @param {string[]} modules - The modules to require.
     * @param {Function} factory - Builds the widget instance.
     * @param {Function} [onReady] - Optional callback run after assignment.
     * @param {Function} [onError] - Optional callback run when the widget could not be built.
     */
    function _lazyLoadWidget(logo, widgetKey, modules, factory, onReady, onError) {
        const run = logo.runGeneration;
        _lazyRequire(
            modules,
            () => {
                if (logo[widgetKey] === "loading") logo[widgetKey] = null;
                if (!_isCurrentRun(logo, run)) return;
                try {
                    logo[widgetKey] = factory();
                    onReady?.();
                } catch (e) {
                    onError?.(e);
                }
            },
            err => {
                if (logo[widgetKey] === "loading") logo[widgetKey] = null;
                if (_isCurrentRun(logo, run)) {
                    onError?.(err);
                    _widgetLoadFailed();
                }
            }
        );
    }

    function _hasValidMeterWidgetInput(logo) {
        const blockList = activity.blocks.blockList;
        const meterBlock = blockList[logo._meterBlock];
        const meterConnections = meterBlock?.connections;
        const beatCountBlock = blockList[meterConnections?.[1]];
        const beatValueBlock = blockList[meterConnections?.[2]];
        const beatValueConnections = beatValueBlock?.connections;
        const numeratorBlock = blockList[beatValueConnections?.[1]];
        const denominatorBlock = blockList[beatValueConnections?.[2]];

        // A divide needs both operands. Any other beat value, such as 0.25 or 0 + 0.25, is
        // checked by the value it evaluated to. A beat value of 0 or less would schedule the
        // beats 0 ms apart.
        const hasBeatValue =
            beatValueBlock?.name === "divide"
                ? typeof numeratorBlock?.value === "number" &&
                  numeratorBlock.value > 0 &&
                  typeof denominatorBlock?.value === "number" &&
                  denominatorBlock.value > 0
                : typeof beatValueBlock?.value === "number" && beatValueBlock.value > 0;

        return meterBlock && typeof beatCountBlock?.value === "number" && hasBeatValue;
    }

    /**
     * Represents a block for controlling sound envelope (ADSR).
     * @extends FlowBlock
     */
    class EnvelopeBlock extends FlowBlock {
        /**
         * Creates an EnvelopeBlock instance.
         */
        constructor() {
            //.TRANS: sound envelope (ADSR)
            super("envelope", _("Envelope").toLowerCase());
            this.setPalette("widgets", activity);
            this.setHelpString();
            this.formBlock({
                args: 4,
                defaults: [1, 50, 60, 1],
                argLabels: [
                    //.TRANS: Attack time is the time taken for initial run-up of level from nil to peak, beginning when the key is first pressed.
                    _("attack"),
                    //.TRANS: Decay time is the time taken for the subsequent run down from the attack level to the designated sustain level.
                    _("decay"),
                    //.TRANS: Sustain level is the level during the main sequence of the sound's duration, until the key is released.
                    _("sustain"),
                    //.TRANS: Release time is the time taken for the level to decay from the sustain level to zero after the key is released.
                    _("release")
                ]
            });
            this.hidden = true;
        }

        /**
         * Handles the flow of data for the sound envelope block.
         * @param {number[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         */
        flow(args, logo, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            if (args.length === 4 && typeof args[0] === "number") {
                if (args[0] < 0 || args[0] > 100) {
                    activity.errorMsg(_("Attack value should be from 0 to 100."));
                }
                if (args[1] < 0 || args[1] > 100) {
                    activity.errorMsg(_("Decay value should be from 0 to 100."));
                }
                if (args[2] < 0 || args[2] > 100) {
                    activity.errorMsg(_("Sustain value should be from 0 to 100."));
                }
                if (args[3] < 0 || args[3] > 100) {
                    activity.errorMsg(_("Release value should be from 0-100."));
                }

                // Push envelope values to corresponding arrays
                tur.singer.attack.push(args[0] / 100);
                tur.singer.decay.push(args[1] / 100);
                tur.singer.sustain.push(args[2] / 100);
                tur.singer.release.push(args[3] / 100);
            }

            if (logo.inTimbre) {
                // Update timbre object with envelope values
                logo.timbre.synthVals["envelope"]["attack"] = last(tur.singer.attack);
                logo.timbre.synthVals["envelope"]["decay"] = last(tur.singer.decay);
                logo.timbre.synthVals["envelope"]["sustain"] = last(tur.singer.sustain);
                logo.timbre.synthVals["envelope"]["release"] = last(tur.singer.release);

                if (logo.timbre.env.length !== 0) {
                    activity.errorMsg(_("You are adding multiple envelope blocks."));
                } else {
                    // Create the synth for the instrument.
                    logo.synth.createSynth(
                        turtle,
                        logo.timbre.instrumentName,
                        logo.timbre.synthVals["oscillator"]["source"],
                        logo.timbre.synthVals
                    );
                }

                // Push envelope block and values to timbre object
                logo.timbre.env.push(blk);
                logo.timbre.ENVs.push(Math.round(last(tur.singer.attack) * 100));
                logo.timbre.ENVs.push(Math.round(last(tur.singer.decay) * 100));
                logo.timbre.ENVs.push(Math.round(last(tur.singer.sustain) * 100));
                logo.timbre.ENVs.push(Math.round(last(tur.singer.release) * 100));
            }
        }
    }

    /**
     * Represents a block for applying filters to sound.
     * @extends FlowBlock
     */
    class FilterBlock extends FlowBlock {
        /**
         * Creates a FilterBlock instance.
         */
        constructor() {
            //.TRANS: a filter removes some unwanted components from a signal
            super("filter", _("Filter").toLowerCase());
            this.setPalette("widgets", activity);
            this.setHelpString();
            this.formBlock({
                args: 3,
                defaults: [_("highpass"), -12, 392],
                argLabels: [
                    //.TRANS: type of filter, e.g., lowpass, highpass, etc.
                    _("type"),
                    //.TRANS: rolloff is the steepness of a change in frequency.
                    _("rolloff"),
                    _("frequency")
                ],
                argTypes: ["anyin", "numberin", "numberin"]
            });
            this.hidden = true;
        }

        /**
         * Handles the flow of data for the filter block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         */
        flow(args, logo, turtle, blk) {
            let filtertype = DEFAULTFILTERTYPE;
            let freq;
            let rollOff;

            if (args.length === 3 && typeof args[1] === "number") {
                for (const ftype in FILTERTYPES) {
                    if (FILTERTYPES[ftype][0] === args[0]) {
                        filtertype = FILTERTYPES[ftype][1];
                    } else if (FILTERTYPES[ftype][1] === args[0]) {
                        filtertype = args[0];
                    }
                }

                if (![-12, -24, -48, -96].includes(args[1])) {
                    //.TRANS: rolloff is the steepness of a change in frequency.
                    activity.errorMsg(
                        _("Rolloff value should be either -12, -24, -48, or -96 decibels/octave.")
                    );
                }

                rollOff = args[1];
                freq = args[2];

                if (logo.inTimbre) {
                    if (!(logo.timbre.instrumentName in instrumentsFilters[turtle])) {
                        instrumentsFilters[turtle][logo.timbre.instrumentName] = [];
                    }
                    // Add the filter to the instrument
                    instrumentsFilters[turtle][logo.timbre.instrumentName].push({
                        filterType: filtertype,
                        filterRolloff: rollOff,
                        filterFrequency: freq
                    });

                    logo.timbre.fil.push(blk);
                    logo.timbre.filterParams.push(filtertype);
                    logo.timbre.filterParams.push(rollOff);
                    logo.timbre.filterParams.push(freq);
                }
            }
        }
    }

    /**
     * Represents a block for defining custom tuning (temperament).
     * @extends StackClampBlock
     */
    class TemperamentBlock extends StackClampBlock {
        /**
         * Creates a TemperamentBlock instance.
         */
        constructor() {
            super("temperament");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.setHelpString([
                _("The Temperament tool is used to define custom tuning."),
                "documentation",
                null,
                "temperament"
            ]);
            this.formBlock({
                args: 1,
                name: _("temperament"),
                canCollapse: true
            });
            this.makeMacro((x, y) => [
                [0, "temperament", x, y, [null, 1, 2, 8]],
                [1, ["temperamentname", { value: "equal" }], 0, 0, [0]],
                [2, "pitch", 0, 0, [0, 3, 4, 5]],
                [3, ["notename", { value: "C" }], 0, 0, [2]],
                [4, ["number", { value: 4 }], 0, 0, [2]],
                [5, "setkey2", 0, 0, [2, 6, 7, null]],
                [6, ["notename", { value: "C" }], 0, 0, [5]],
                [7, ["modename", { value: DEFAULTMODE }], 0, 0, [5]],
                [8, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the temperament block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "temperament",
                _getWidgetDependencies(
                    typeof TemperamentWidget !== "undefined" ? TemperamentWidget : null,
                    ["widgets/TemperamentUI", "widgets/temperament"]
                ),
                () => new TemperamentWidget(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.insideTemperament = true;
            logo.temperament.inTemperament = args[0];
            logo.synth.changeInTemperament = true;
            logo.synth.temperamentChanged(args[0], logo.synth.startingPitch);
            const scale = [];

            const pitchBlock =
                activity.blocks.blockList[activity.blocks.blockList[blk].connections[2]];
            if (pitchBlock && pitchBlock.name === "pitch") {
                const noteBlock = activity.blocks.blockList[pitchBlock.connections[1]];
                const octaveBlock = activity.blocks.blockList[pitchBlock.connections[2]];
                const setKey = activity.blocks.blockList[pitchBlock.connections[3]];
                const keyNameBlock = setKey && activity.blocks.blockList[setKey.connections[1]];
                const keyModeBlock = setKey && activity.blocks.blockList[setKey.connections[2]];
                if (noteBlock && octaveBlock && keyNameBlock && keyModeBlock) {
                    scale[0] = keyNameBlock.value;
                    scale[1] = keyModeBlock.value;
                    logo.synth.startingPitch = noteBlock.value + octaveBlock.value;
                    logo.temperament.scale = scale;
                }
            }

            const listenerName = "_temperament_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.temperament.init(activity);
            };

            logo.setTurtleListener(turtle, listenerName, __listener);
        }
    }

    /**
     * Represents a block for sampling audio.
     * @extends StackClampBlock
     */
    class SamplerBlock extends StackClampBlock {
        /**
         * Creates a SamplerBlock instance.
         */
        constructor() {
            super("sampler");
            this.setPalette("widgets", activity);
            this.parameter = true;
            this.beginnerBlock(false);

            this.setHelpString([
                _("Upload a sample and adjust its pitch center."),
                "documentation",
                null,
                "sampler"
            ]);

            //.TRANS: the speed at music is should be played.
            this.formBlock({ name: _("sampler"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "sampler", x, y, [null, 1, 8]],
                [1, "settimbre", 0, 0, [0, 2, 6, 7]],
                [2, ["customsample", { value: ["", "", "do", 4] }], 0, 0, [1, 3, 4, 5]],
                [3, ["audiofile", { value: null }], 0, 0, [2]],
                [4, ["solfege", { value: "do" }], 0, 0, [2]],
                [5, ["number", { value: 4 }], 0, 0, [2]],
                [6, "vspace", 0, 0, [1, null]],
                [7, "hidden", 0, 0, [1, null]],
                [8, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the sampler block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "sample",
                _getWidgetDependencies(typeof SampleWidget !== "undefined" ? SampleWidget : null, [
                    "widgets/tuner",
                    "widgets/SamplerBlocks",
                    "widgets/SamplerPlayback",
                    "widgets/SamplerPitch",
                    "widgets/SamplerFiles",
                    "widgets/SamplerUI",
                    "widgets/SamplerPieMenu",
                    "widgets/SamplerCanvas",
                    "widgets/SamplerTuner",
                    "widgets/sampler"
                ]),
                () => new SampleWidget(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.inSample = true;

            const listenerName = "_sampler_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = event => {
                logo.sample.init(activity);
                logo.inSample = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    /**
     * Represents a block for defining timbre (sound character).
     * @extends StackClampBlock
     */
    class TimbreBlock extends StackClampBlock {
        /**
         * Creates a TimbreBlock instance.
         */
        constructor() {
            super("timbre");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.setHelpString();

            this.formBlock({
                //.TRANS: timbre is the character or quality of a musical sound
                name: _("timbre"),
                args: 1,
                defaults: [_("custom")],
                canCollapse: true
            });
            this.makeMacro((x, y) => [
                [0, "timbre", x, y, [null, 1, 3, 2]],
                [1, ["text", { value: _("custom") }], 0, 0, [0]],
                [2, "hiddennoflow", 0, 0, [0, null]],
                [3, "newnote", 0, 0, [0, 4, 7, 11]],
                [4, "divide", 0, 0, [3, 5, 6]],
                [5, ["number", { value: 1 }], 0, 0, [4]],
                [6, ["number", { value: 4 }], 0, 0, [4]],
                [7, "vspace", 0, 0, [3, 8]],
                [8, "pitch", 0, 0, [7, 9, 10, null]],
                [9, ["solfege", { value: "sol" }], 0, 0, [8]],
                [10, ["number", { value: 4 }], 0, 0, [8]],
                [11, "hidden", 0, 0, [3, 12]],
                [12, "newnote", 0, 0, [11, 13, 16, 20]],
                [13, "divide", 0, 0, [12, 14, 15]],
                [14, ["number", { value: 1 }], 0, 0, [13]],
                [15, ["number", { value: 4 }], 0, 0, [13]],
                [16, "vspace", 0, 0, [12, 17]],
                [17, "pitch", 0, 0, [16, 18, 19, null]],
                [18, ["solfege", { value: "mi" }], 0, 0, [17]],
                [19, ["number", { value: 4 }], 0, 0, [17]],
                [20, "hidden", 0, 0, [12, 21]],
                [21, "newnote", 0, 0, [20, 22, 25, 29]],
                [22, "divide", 0, 0, [21, 23, 24]],
                [23, ["number", { value: 1 }], 0, 0, [22]],
                [24, ["number", { value: 2 }], 0, 0, [22]],
                [25, "vspace", 0, 0, [21, 26]],
                [26, "pitch", 0, 0, [25, 27, 28, null]],
                [27, ["solfege", { value: "sol" }], 0, 0, [26]],
                [28, ["number", { value: 4 }], 0, 0, [26]],
                [29, "hidden", 0, 0, [21, null]]
            ]);
        }

        /**
         * Handles the flow of data for the timbre block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "timbre",
                _getWidgetDependencies(typeof TimbreWidget !== "undefined" ? TimbreWidget : null, [
                    "widgets/TimbreState",
                    "widgets/TimbrePanels",
                    "widgets/TimbreAudio",
                    "widgets/TimbreBlocks",
                    "widgets/timbre"
                ]),
                () => new TimbreWidget(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.inTimbre = true;

            if (typeof args[0] === "string") {
                // CLear out the instrument because we will recreate it in the widget.
                logo.timbre.instrumentName = args[0];
            } else {
                logo.timbre.instrumentName = DEFAULTVOICE;
                activity.errorMsg(NOINPUTERRORMSG, blk);
            }

            instrumentsEffects[turtle][logo.timbre.instrumentName] = {};
            instrumentsEffects[turtle][logo.timbre.instrumentName]["vibratoActive"] = false;
            instrumentsEffects[turtle][logo.timbre.instrumentName]["distortionActive"] = false;
            instrumentsEffects[turtle][logo.timbre.instrumentName]["tremoloActive"] = false;
            instrumentsEffects[turtle][logo.timbre.instrumentName]["phaserActive"] = false;
            instrumentsEffects[turtle][logo.timbre.instrumentName]["chorusActive"] = false;
            instrumentsFilters[turtle][logo.timbre.instrumentName] = [];

            logo.timbre.blockNo = blk;
            logo.timbre.env = [];
            logo.timbre.ENVs = [];
            logo.timbre.fil = [];
            logo.timbre.filterParams = [];
            logo.timbre.osc = [];
            logo.timbre.oscParams = [];
            logo.timbre.tremoloEffect = [];
            logo.timbre.tremoloParams = [];
            logo.timbre.vibratoEffect = [];
            logo.timbre.vibratoParams = [];
            logo.timbre.chorusEffect = [];
            logo.timbre.chorusParams = [];
            logo.timbre.phaserEffect = [];
            logo.timbre.phaserParams = [];
            logo.timbre.distortionEffect = [];
            logo.timbre.distortionParams = [];
            logo.timbre.AMSynthesizer = [];
            logo.timbre.AMSynthParams = [];
            logo.timbre.FMSynthesizer = [];
            logo.timbre.FMSynthParams = [];
            logo.timbre.duoSynthesizer = [];
            logo.timbre.duoSynthParams = [];
            logo.timbre.notesToPlay = [];

            const listenerName = "_timbre_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.timbre.init(activity);
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[1], 1];
        }
    }

    /**
     * Represents a block for setting up Meter Widget in the workspace.
     * @extends StackClampBlock
     */
    class MeterWidgetBlock extends StackClampBlock {
        /**
         * Creates a MeterWidgetBlock instance.
         */
        constructor() {
            super("meterwidget");
            this.setPalette("widgets", activity);
            this.setHelpString([
                _("The Meter block opens a tool to select strong beats for the meter."),
                "documentation",
                null,
                "meterwidget"
            ]);
            this.formBlock({ name: _("meter"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, ["meterwidget", { collapsed: false }], x, y, [null, 1, 7]],
                [1, "meter", 0, 0, [0, 2, 3, 6]],
                [2, ["number", { value: 4 }], 0, 0, [1]],
                [3, "divide", 0, 0, [1, 4, 5]],
                [4, ["number", { value: 1 }], 0, 0, [3]],
                [5, ["number", { value: 4 }], 0, 0, [3]],
                [6, "vspace", 0, 0, [1, null]],
                [7, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the MeterWidgetBlock.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The processed arguments.
         */
        flow(args, logo, turtle, blk) {
            logo.insideMeterWidget = true;
            logo._meterBlock = null;

            const listenerName = "_meterwidget_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const resetFlag = () => {
                logo.insideMeterWidget = false;
            };

            const __listener = () => {
                if (!_hasValidMeterWidgetInput(logo)) {
                    logo.insideMeterWidget = false;
                    return;
                }

                _lazyLoadWidget(
                    logo,
                    "meterWidget",
                    _getWidgetDependencies(
                        typeof MeterWidget !== "undefined" ? MeterWidget : null,
                        [
                            "widgets/MeterWidgetWindow",
                            "widgets/MeterWidgetMeter",
                            "widgets/MeterWidgetPlayback",
                            "widgets/MeterWidgetWheel",
                            "widgets/MeterWidgetSave",
                            "widgets/meterwidget"
                        ]
                    ),
                    () => new MeterWidget(activity, blk, turtle),
                    resetFlag,
                    resetFlag
                );
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for setting up Oscilloscope Widget in the workspace.
     * @extends StackClampBlock
     */
    class OscilloscopeWidgetBlock extends StackClampBlock {
        /**
         * Creates an OscilloscopeWidgetBlock instance.
         */
        constructor() {
            super("oscilloscope");
            this.setPalette("widgets", activity);
            this.setHelpString([
                _("The oscilloscope block opens a tool to visualize waveforms."),
                "documentation",
                null,
                "oscilloscope"
            ]);
            this.formBlock({ name: _("oscilloscope"), canCollapse: true });
            const addPrintTurtle = (blocks, turtle, prev, last) => {
                const len = blocks.length;
                const next = last ? null : len + 2;
                blocks.push([len, "print", 0, 0, [prev, len + 1, next]]);
                blocks.push([len + 1, ["text", { value: turtle.name }], 0, 0, [len, null]]);
                return blocks;
            };

            this.makeMacro((x, y) => {
                let blocks = [[0, "oscilloscope", x, y, [null, 1, null]]];
                for (const turtle of activity.turtles.turtleList) {
                    if (!turtle.inTrash)
                        blocks = addPrintTurtle(
                            blocks,
                            turtle,
                            Math.max(0, blocks.length - 2),
                            turtle ===
                                activity.turtles.getTurtle(activity.turtles.getTurtleCount() - 1)
                        );
                }
                blocks[0][4][2] = blocks.length;
                blocks.push([blocks.length, "hiddennoflow", 0, 0, [0, null]]);
                return blocks;
            });
        }

        /**
         * Handles the flow of data for the OscilloscopeWidgetBlock.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The processed arguments.
         */
        flow(args, logo, turtle, blk) {
            logo.oscilloscopeTurtles = [];
            logo.inOscilloscope = true;

            const listenerName = "_oscilloscope_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const resetFlag = () => {
                logo.inOscilloscope = false;
            };

            const __listener = () => {
                _lazyLoadWidget(
                    logo,
                    "Oscilloscope",
                    _getWidgetDependencies(
                        typeof Oscilloscope !== "undefined" ? Oscilloscope : null,
                        ["widgets/oscilloscope"]
                    ),
                    () => new Oscilloscope(activity),
                    resetFlag,
                    resetFlag
                );
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for selecting a custom musical mode.
     * @extends StackClampBlock
     */
    class ModeWidgetBlock extends StackClampBlock {
        /**
         * Creates a ModeWidgetBlock instance.
         */
        constructor() {
            super("modewidget");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _(
                    "The Custom mode block opens a tool to explore musical mode (the spacing of the notes in a scale)."
                ),
                "documentation",
                ""
            ]);

            //.TRANS: musical mode is the pattern of half-steps in an octave, e.g., Major or Minor modes
            this.formBlock({ name: _("custom mode"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "modewidget", x, y, [null, 1, 4]],
                [1, "setkey2", 0, 0, [0, 2, 3, null]],
                [2, ["notename", { value: "C" }], 0, 0, [1]],
                [3, ["modename", { value: DEFAULTMODE }], 0, 0, [1]],
                [4, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the ModeWidget block.
         * @param {number[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk) {
            logo.insideModeWidget = true;

            const listenerName = "_modewidget_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const resetFlag = () => {
                logo.insideModeWidget = false;
            };

            const __listener = () => {
                // Re-show an already-open widget instead of building a second
                // instance (duplicate toolbar buttons, overwritten handlers).
                if (logo.modeWidget && logo.modeWidget !== "loading") {
                    logo.modeWidget.widgetWindow.show();
                    resetFlag();
                    return;
                }
                _lazyLoadWidget(
                    logo,
                    "modeWidget",
                    _getWidgetDependencies(typeof ModeWidget !== "undefined" ? ModeWidget : null, [
                        "widgets/modewidget"
                    ]),
                    () => new ModeWidget(activity)
                );
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for creating and exploring chord progressions.
     * @extends StackClampBlock
     */
    class ChordBuilderBlock extends StackClampBlock {
        /**
         * Creates a ChordBuilderBlock instance.
         */
        constructor() {
            super("chordbuilder");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _(
                    "The Chord progression block opens a tool to explore diatonic chords and build musical progressions."
                ),
                "documentation",
                ""
            ]);

            //.TRANS: musical chord progression builder
            this.formBlock({ name: _("chord progression"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "chordbuilder", x, y, [null, 1, 4]],
                [1, "setkey2", 0, 0, [0, 2, 3, null]],
                [2, ["notename", { value: "C" }], 0, 0, [1]],
                [3, ["modename", { value: DEFAULTMODE }], 0, 0, [1]],
                [4, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the ChordBuilder block.
         * @param {number[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk) {
            logo.insideChordBuilder = true;

            const listenerName = "_chordbuilder_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const resetFlag = () => {
                logo.insideChordBuilder = false;
            };

            const cleanupOnError = () => {
                logo.chordBuilderWidget = null;
                resetFlag();
            };

            const __listener = () => {
                if (logo.chordBuilderWidget && logo.chordBuilderWidget !== "loading") {
                    if (typeof logo.chordBuilderWidget.syncKeyAndModeFromTurtle === "function") {
                        logo.chordBuilderWidget.syncKeyAndModeFromTurtle(turtle);
                    }
                    logo.chordBuilderWidget.widgetWindow.show();
                    resetFlag();
                    return;
                }
                if (logo.chordBuilderWidget === "loading") {
                    resetFlag();
                    return;
                }
                logo.chordBuilderWidget = "loading";
                _lazyLoadWidget(
                    logo,
                    "chordBuilderWidget",
                    _getWidgetDependencies(
                        typeof ChordBuilderWidget !== "undefined" ? ChordBuilderWidget : null,
                        ["widgets/ChordBuilderAudio", "widgets/chordbuilder"]
                    ),
                    () => new ChordBuilderWidget(activity, { turtle }),
                    () => resetFlag(),
                    cleanupOnError
                );
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for opening the 2D Just Intonation Harmonic Lattice Keyboard.
     * @extends StackClampBlock
     */
    class JustKeyboardBlock extends StackClampBlock {
        /**
         * Creates a JustKeyboardBlock instance.
         */
        constructor() {
            super("justkeyboard");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _(
                    "The Just Keyboard block opens an interactive 2D Just Intonation lattice keyboard for exploring pure fifths, major thirds, and comma shifts."
                ),
                "documentation",
                ""
            ]);

            //.TRANS: 2D Just Intonation harmonic lattice keyboard
            this.formBlock({ name: _("just keyboard"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "justkeyboard", x, y, [null, 1, 4]],
                [1, "setkey2", 0, 0, [0, 2, 3, null]],
                [2, ["notename", { value: "C" }], 0, 0, [1]],
                [3, ["modename", { value: DEFAULTMODE }], 0, 0, [1]],
                [4, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Evaluates a numeric or arithmetic value block subtree inside the clamp.
         * @private
         */
        _evalNumericBlock(blockList, blkId, visited = new Set()) {
            if (blkId === null || blkId === undefined || visited.has(blkId)) return NaN;
            const b = blockList[blkId];
            if (!b) return NaN;
            if (b.value !== null && b.value !== undefined && b.value !== "") {
                return Number(b.value);
            }
            if (!Array.isArray(b.connections)) return NaN;
            visited.add(blkId);
            const left = this._evalNumericBlock(blockList, b.connections[1], visited);
            const right = this._evalNumericBlock(blockList, b.connections[2], visited);
            if (!Number.isFinite(left) || !Number.isFinite(right)) return NaN;
            switch (b.name) {
                case "multiply":
                    return left * right;
                case "divide":
                    return right !== 0 ? left / right : NaN;
                case "plus":
                    return left + right;
                case "minus":
                    return left - right;
                default:
                    return NaN;
            }
        }

        /**
         * Reads optional root key/frequency from attached setkey2, pitch, or hertz blocks
         * inside the JustKeyboard clamp.
         * @private
         */
        _resolveClampTonic(logo, blk) {
            delete logo._pendingJustRoot;
            delete logo._pendingJustBaseFreq;
            delete logo._pendingJustOctave;

            const blockList = activity && activity.blocks && activity.blocks.blockList;
            if (!blockList || !blockList[blk] || !Array.isArray(blockList[blk].connections)) {
                return null;
            }

            let curId = blockList[blk].connections[1];
            const firstChild = blockList[curId] || null;
            const visited = new Set();

            while (curId !== null && curId !== undefined && !visited.has(curId)) {
                visited.add(curId);
                const child = blockList[curId];
                if (!child) break;

                if (child.name === "hertz" && Array.isArray(child.connections)) {
                    const hzVal = this._evalNumericBlock(blockList, child.connections[1]);
                    if (Number.isFinite(hzVal) && hzVal >= 27.5 && hzVal <= 4186) {
                        logo._pendingJustBaseFreq = hzVal;
                    }
                } else if (child.name === "pitch" && Array.isArray(child.connections)) {
                    const nameBlk = blockList[child.connections[1]];
                    const octVal = this._evalNumericBlock(blockList, child.connections[2]);
                    if (nameBlk && nameBlk.value !== undefined && nameBlk.value !== null) {
                        logo._pendingJustRoot = String(nameBlk.value).trim();
                        if (Number.isFinite(octVal)) {
                            logo._pendingJustOctave = octVal;
                        }
                    }
                } else if (child.name === "setkey2" && Array.isArray(child.connections)) {
                    const keyBlk = blockList[child.connections[1]];
                    if (keyBlk && keyBlk.value !== undefined && keyBlk.value !== null) {
                        logo._pendingJustRoot = String(keyBlk.value).trim();
                    }
                }

                const conns = child.connections;
                if (!Array.isArray(conns) || conns.length === 0) break;
                const nextId = conns[conns.length - 1];
                // Stop if there is no downstream block inside the clamp
                if (nextId === null || nextId === undefined || nextId === curId) break;
                curId = nextId;
            }

            return firstChild;
        }

        /**
         * Handles the flow of data for the JustKeyboard block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {any[]} - Flow result when passing through non-sounding setup blocks.
         */
        flow(args, logo, turtle, blk) {
            logo.insideJustKeyboard = true;
            const childBlock = this._resolveClampTonic(logo, blk);

            const listenerName = "_justkeyboard_" + turtle;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const resetFlag = () => {
                logo.insideJustKeyboard = false;
                delete logo._pendingJustRoot;
                delete logo._pendingJustBaseFreq;
                delete logo._pendingJustOctave;
            };

            const cleanupOnError = () => {
                logo.justKeyboard = null;
                resetFlag();
            };

            const __listener = () => {
                if (logo.justKeyboard && logo.justKeyboard !== "loading") {
                    if (typeof logo.justKeyboard.syncFromTurtle === "function") {
                        logo.justKeyboard.syncFromTurtle(turtle);
                    }
                    if (logo.justKeyboard.widgetWindow) {
                        logo.justKeyboard.widgetWindow.show();
                    }
                    resetFlag();
                    return;
                }
                if (logo.justKeyboard === "loading") {
                    resetFlag();
                    return;
                }
                logo.justKeyboard = "loading";
                _lazyLoadWidget(
                    logo,
                    "justKeyboard",
                    _getWidgetDependencies(
                        typeof JustKeyboardWidget !== "undefined" ? JustKeyboardWidget : null,
                        [
                            "widgets/JustLatticeMath",
                            "widgets/JustLatticeAudio",
                            "widgets/JustLatticeSave",
                            "widgets/justkeyboard"
                        ]
                    ),
                    () => new JustKeyboardWidget(activity, { turtle }),
                    () => resetFlag(),
                    cleanupOnError
                );
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            const blockList = activity && activity.blocks && activity.blocks.blockList;
            const nextInClamp =
                childBlock && Array.isArray(childBlock.connections)
                    ? childBlock.connections[childBlock.connections.length - 1]
                    : null;
            const nextBlockName =
                nextInClamp !== null &&
                nextInClamp !== undefined &&
                blockList &&
                blockList[nextInClamp]
                    ? blockList[nextInClamp].name
                    : null;
            if (
                childBlock &&
                childBlock.name === "setkey2" &&
                args.length === 1 &&
                nextBlockName !== "pitch" &&
                nextBlockName !== "hertz"
            ) {
                return [args[0], 1];
            }
            return undefined;
        }
    }

    /**
     * Represents a block for setting the tempo.
     * @extends StackClampBlock
     */
    class TempoBlock extends StackClampBlock {
        /**
         * Creates a TempoBlock instance.
         */
        constructor() {
            super("tempo");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Tempo block opens a metronome to visualize the beat."),
                "documentation",
                null,
                "tempo"
            ]);

            //.TRANS: the speed at music is should be played.
            this.formBlock({ name: _("tempo"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "tempo", x, y, [null, 1, 6]],
                [1, "setmasterbpm2", 0, 0, [0, 2, 3, 7]],
                [2, ["number", { value: 90 }], 0, 0, [1]],
                [3, "divide", 0, 0, [1, 4, 5]],
                [4, ["number", { value: 1 }], 0, 0, [3]],
                [5, ["number", { value: 4 }], 0, 0, [3]],
                [6, "hiddennoflow", 0, 0, [0, null]],
                [7, "vspace", 0, 0, [1, null]]
            ]);
        }

        /**
         * Handles the flow of data for the Tempo block.
         * @param {number[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "tempo",
                _getWidgetDependencies(typeof Tempo !== "undefined" ? Tempo : null, [
                    "widgets/TempoWindow",
                    "widgets/TempoRows",
                    "widgets/TempoKeyboard",
                    "widgets/TempoTap",
                    "widgets/TempoControls",
                    "widgets/TempoMetronome",
                    "widgets/TempoSave",
                    "widgets/tempo"
                ]),
                () => new Tempo(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.inTempo = true;
            logo.tempo.BPMBlocks = [];
            logo.tempo.BPMs = [];
            logo.tempo.BPMTurtles = [];
            logo.tempo.beatValues = [];

            const listenerName = "_tempo_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.tempo.init(activity);
                logo.inTempo = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    /**
     * Represents a block for composing chord sequences using the Arpeggio Widget.
     * @extends StackClampBlock
     */
    class ArpeggioMatrixBlock extends StackClampBlock {
        /**
         * Creates an ArpeggioMatrixBlock instance.
         */
        constructor() {
            super("arpeggiomatrix");
            this.setPalette("widgets", activity);
            this.setHelpString([
                _("The Arpeggio Widget is used to compose chord sequences."),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("arpeggio"),
                canCollapse: true,
                args: 1,
                defaults: [4]
            });

            this.makeMacro((x, y) => [
                [0, "arpeggiomatrix", x, y, [null, 1, 3, 2]],
                [1, ["number", { value: 4 }], 0, 0, [0]],
                [2, "hiddennoflow", 0, 0, [0, null]],
                [3, "newnote", 0, 0, [0, 4, 7, 11]],
                [4, "divide", 0, 0, [3, 5, 6]],
                [5, ["number", { value: 1 }], 0, 0, [4]],
                [6, ["number", { value: 16 }], 0, 0, [4]],
                [7, "vspace", 0, 0, [3, 8]],
                [8, "pitch", 0, 0, [7, 9, 10, null]],
                [9, ["solfege", { value: "do" }], 0, 0, [8]],
                [10, ["number", { value: 4 }], 0, 0, [8]],
                [11, "hidden", 0, 0, [3, null]]
            ]);
        }

        /**
         * Handles the flow of data for the ArpeggioMatrix block.
         * @param {number[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "arpeggio",
                _getWidgetDependencies(typeof Arpeggio !== "undefined" ? Arpeggio : null, [
                    "widgets/arpeggio"
                ]),
                () => new Arpeggio(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            if (logo.inArpeggio) {
                // Reject overlapping Arpeggio clamps to protect shared collection state
                return [null, 0];
            }

            logo.inArpeggio = true;
            logo.arpeggioTurtle = turtle;

            if (args.length > 0) {
                if (args[0] > 1 && args[0] < 21) {
                    logo.arpeggio.defaultCols = args[0];
                }
            }

            logo.arpeggio.notesToPlay = [];

            const listenerName = "_arpeggio_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                if (logo.inArpeggio && logo.arpeggioTurtle === turtle) {
                    logo.arpeggio.init(activity);
                    logo.inArpeggio = false;
                    logo.arpeggioTurtle = null;
                }
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[1], 1];
        }
    }

    /**
     * Represents a block for mapping pitches to drum sounds using a matrix.
     * @extends StackClampBlock
     */
    class PitchDrumMatrixBlock extends StackClampBlock {
        /**
         * Creates a PitchDrumMatrixBlock instance.
         */
        constructor() {
            super("pitchdrummatrix");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.setHelpString([
                _("The Pitch drum matrix is used to map pitches to drum sounds."),
                "documentation",
                ""
            ]);
            //.TRANS: makes a mapping between pitches and drum sounds
            this.formBlock({ name: _("pitch drum"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "pitchdrummatrix", x, y, [null, 1, 16]],
                [1, "pitch", 0, 0, [0, 2, 3, 4]],
                [2, ["solfege", { value: "sol" }], 0, 0, [1]],
                [3, ["number", { value: 4 }], 0, 0, [1]],
                [4, "pitch", 0, 0, [1, 5, 6, 7]],
                [5, ["solfege", { value: "mi" }], 0, 0, [4]],
                [6, ["number", { value: 4 }], 0, 0, [4]],
                [7, "pitch", 0, 0, [4, 8, 9, 10]],
                [8, ["solfege", { value: "re" }], 0, 0, [7]],
                [9, ["number", { value: 4 }], 0, 0, [7]],
                [10, "playdrum", 0, 0, [7, 11, 12]],
                [11, ["drumname", { value: "kick drum" }], 0, 0, [10]],
                [12, "playdrum", 0, 0, [10, 13, 14]],
                [13, ["drumname", { value: "snare drum" }], 0, 0, [12]],
                [14, "playdrum", 0, 0, [12, 15, null]],
                [15, ["drumname", { value: "ride bell" }], 0, 0, [14]],
                [16, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the pitch drum matrix block.
         * @param {array} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "pitchDrumMatrix",
                _getWidgetDependencies(
                    typeof PitchDrumMatrix !== "undefined" ? PitchDrumMatrix : null,
                    [
                        "widgets/PitchDrumMatrixWindow",
                        "widgets/PitchDrumMatrixGrid",
                        "widgets/PitchDrumMatrixBlocks",
                        "widgets/PitchDrumMatrixCells",
                        "widgets/PitchDrumMatrixPlayback",
                        "widgets/PitchDrumMatrixSave",
                        "widgets/pitchdrummatrix"
                    ]
                ),
                () => new PitchDrumMatrix(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.inPitchDrumMatrix = true;
            logo.pitchDrumMatrix.blockNo = blk;
            logo.pitchDrumMatrix.rowLabels = [];
            logo.pitchDrumMatrix.rowArgs = [];
            logo.pitchDrumMatrix.drums = [];
            logo.pitchDrumMatrix.clearBlocks();

            const listenerName = "_pitchdrummatrix_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.inPitchDrumMatrix = false;
                if (
                    logo.pitchDrumMatrix.drums.length === 0 ||
                    !logo.pitchDrumMatrix.hasPitchRows()
                ) {
                    activity.errorMsg(
                        _(
                            "You must have at least one pitch block and one drum block in the matrix."
                        ),
                        blk
                    );
                } else {
                    // Process queued up rhythms.
                    logo.pitchDrumMatrix.init(activity);
                    logo.pitchDrumMatrix.makeClickable();
                }
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for generating pitches at selected frequencies using a slider.
     * @extends StackClampBlock
     */
    class PitchSliderBlock extends StackClampBlock {
        /**
         * Creates a PitchSliderBlock instance.
         */
        constructor() {
            super("pitchslider");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);
            this.setHelpString([
                _("The Pitch slider tool to is used to generate pitches at selected frequencies."),
                "documentation",
                ""
            ]);
            //.TRANS: widget to generate pitches using a slider
            this.formBlock({ name: _("pitch slider"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "pitchslider", x, y, [null, 1, 3]],
                [1, "hertz", 0, 0, [0, 2, null]],
                [2, ["number", { value: 392 }], 0, 0, [1]],
                [3, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the pitch slider block.
         * @param {array} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {array} - The output array.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "pitchSlider",
                _getWidgetDependencies(typeof PitchSlider !== "undefined" ? PitchSlider : null, [
                    "widgets/pitchslider"
                ]),
                () => new PitchSlider(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.inPitchSlider = true;
            logo.pitchSlider.frequencies = [];

            const listenerName = "_pitchslider_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.pitchSlider.init(activity);
                logo.inPitchSlider = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    /**
     * Represents a block for controlling a chromatic keyboard.
     * @extends StackClampBlock
     */
    class ChromaticBlock extends StackClampBlock {
        /**
         * Creates a ChromaticBlock instance.
         */
        constructor() {
            super("chromatic");
            this.setPalette("widgets", activity);
            this.setHelpString();
            this.formBlock({
                name: _("chromatic keyboard"),
                canCollapse: true
            });
            this.makeMacro((x, y) => [
                [0, ["musickeyboard", { collapsed: false }], x, y, [null, 2, 1]],
                [1, ["hiddennoflow", {}], 0, 0, [0, null]],
                [2, ["setkey2", {}], 0, 0, [0, 3, 4, 5]],
                [3, ["notename", { value: "C" }], 0, 0, [2]],
                [4, ["modename", { value: "chromatic" }], 0, 0, [2]],
                [5, ["pitch", {}], 0, 0, [2, 6, 7, 8]],
                [6, ["solfege", { value: "do" }], 0, 0, [5]],
                [7, ["number", { value: 5 }], 0, 0, [5]],
                [8, ["repeat", {}], 0, 0, [5, 9, 10, null]],
                [9, ["modelength", {}], 0, 0, [8]],
                [10, ["steppitch", {}], 0, 0, [8, 11, null]],
                [11, ["number", { value: -1 }], 0, 0, [10]]
            ]);
        }

        flow() {}
    }

    /**
     * Represents a block for controlling a music keyboard.
     * @extends StackClampBlock
     */
    class MusicKeyboard2Block extends StackClampBlock {
        /**
         * Creates a MusicKeyboard2Block instance.
         */
        constructor() {
            super("musickeyboard2");
            this.setPalette("widgets", activity);
            this.setHelpString();
            this.formBlock({ name: _("music keyboard"), canCollapse: true });
            this.beginnerBlock(this.lang !== "ja");
            this.makeMacro((x, y) => [
                [0, "setbpm3", 0, 0, [12, 1, 2, 5]],
                [1, ["number", { value: 90 }], 0, 0, [0]],
                [2, "divide", 0, 0, [0, 3, 4]],
                [3, ["number", { value: 1 }], 0, 0, [2]],
                [4, ["number", { value: 4 }], 0, 0, [2]],
                [5, "vspace", 0, 0, [0, 6]],
                [6, "meter", 0, 0, [5, 7, 8, 11]],
                [7, ["number", { value: 4 }], 0, 0, [6]],
                [8, "divide", 0, 0, [6, 9, 10]],
                [9, ["number", { value: 1 }], 0, 0, [8]],
                [10, ["number", { value: 4 }], 0, 0, [8]],
                [11, "vspace", 0, 0, [6, 13]],
                [12, ["musickeyboard", { collapsed: false }], x, y, [null, 0, 28]],
                [13, "pitch", 0, 0, [11, 14, 15, 16]],
                [14, ["solfege", { value: "sol" }], 0, 0, [13]],
                [15, ["number", { value: 4 }], 0, 0, [13]],
                [16, "pitch", 0, 0, [13, 17, 18, 19]],
                [17, ["solfege", { value: "fa" }], 0, 0, [16]],
                [18, ["number", { value: 4 }], 0, 0, [16]],
                [19, "pitch", 0, 0, [16, 20, 21, 22]],
                [20, ["solfege", { value: "mi" }], 0, 0, [19]],
                [21, ["number", { value: 4 }], 0, 0, [19]],
                [22, "pitch", 0, 0, [19, 23, 24, 25]],
                [23, ["solfege", { value: "re" }], 0, 0, [22]],
                [24, ["number", { value: 4 }], 0, 0, [22]],
                [25, "pitch", 0, 0, [22, 26, 27, null]],
                [26, ["solfege", { value: "do" }], 0, 0, [25]],
                [27, ["number", { value: 4 }], 0, 0, [25]],
                [28, "hiddennoflow", 0, 0, [12, null]]
            ]);
        }
    }

    /**
     * Represents a block for creating a music keyboard.
     * @extends StackClampBlock
     */
    class MusicKeyboardBlock extends StackClampBlock {
        /**
         * Creates a MusicKeyboardBlock instance.
         */
        constructor() {
            super("musickeyboard");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _(
                    "The Music keyboard block opens a piano keyboard that can be used to create notes."
                ),
                "documentation",
                null,
                "musickeyboard2"
            ]);

            //.TRANS: widget to generate pitches using a slider
            this.formBlock({ name: _("music keyboard"), canCollapse: true });
            this.hidden = true;
        }

        /**
         * Handles the flow of data for the music keyboard block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {any[]} - Returns an array of arguments.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            // One MusicKeyboard per block.
            const keyboards = (logo.musicKeyboards = logo.musicKeyboards || {});

            if (keyboards[blk] === undefined) {
                keyboards[blk] = "loading"; // Guard against multiple simultaneous loads
                _lazyRequire(
                    _getWidgetDependencies(
                        typeof MusicKeyboard !== "undefined" ? MusicKeyboard : null,
                        [
                            "widgets/MusicKeyboardEditing",
                            "widgets/MusicKeyboardRendering",
                            "widgets/MusicKeyboardPlayback",
                            "widgets/MusicKeyboardInput",
                            "widgets/MusicKeyboardLayout",
                            "widgets/MusicKeyboardSave",
                            "widgets/musickeyboard"
                        ]
                    ),
                    () => {
                        keyboards[blk] = new MusicKeyboard(activity);
                        if (typeof logo.runFromBlockNow === "function") {
                            logo.runFromBlockNow(logo, turtle, blk, true, receivedArg);
                        }
                    }
                );
                return [null, 0, true];
            } else if (keyboards[blk] === "loading") {
                return [null, 0, true];
            }

            // Active instance, so this clamp's pitch/drum/meter rows land here.
            const keyboard = keyboards[blk];
            logo.musicKeyboard = keyboard;
            logo.musicKeyboardByTurtle = logo.musicKeyboardByTurtle || {};
            logo.musicKeyboardByTurtle[turtle] = keyboard;

            logo.inMusicKeyboard = true;
            keyboard.blockNo = blk;
            keyboard.instruments = [];
            keyboard.noteNames = [];
            keyboard.octaves = [];
            keyboard._rowBlocks = [];

            // Include blk so keyboards on one turtle don't overwrite one listener.
            const listenerName = "_musickeyboard_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            // The keyboard plays and saves at this turtle's tempo (the turtle itself, not its
            // index, which shifts when a turtle is removed). Set when this listener opens it, so
            // another turtle's Music Keyboard block running in between can't swap it.
            const keyboardTurtle = activity.turtles.ithTurtle(turtle);
            const __listener = () => {
                keyboard.turtle = keyboardTurtle;
                keyboard.init(logo);
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for generating pitches using a staircase pattern.
     * @extends StackClampBlock
     */
    class PitchStaircaseBlock extends StackClampBlock {
        /**
         * Creates a PitchStaircaseBlock instance.
         */
        constructor() {
            super("pitchstaircase");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Pitch staircase tool to is used to generate pitches from a given ratio."),
                "documentation",
                null,
                "pitchstaircase"
            ]);

            //.TRANS: generate a progressive sequence of pitches
            this.formBlock({ name: _("pitch staircase"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "pitchstaircase", x, y, [null, 1, 4]],
                [1, "pitch", 0, 0, [0, 2, 3, null]],
                [2, ["solfege", { value: "sol" }], 0, 0, [1]],
                [3, ["number", { value: 3 }], 0, 0, [1]],
                [4, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the pitch staircase block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {any[]} - Returns an array of arguments.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "pitchStaircase",
                _getWidgetDependencies(
                    typeof PitchStaircase !== "undefined" ? PitchStaircase : null,
                    [
                        "widgets/PitchStaircaseTimers",
                        "widgets/PitchStaircaseLayout",
                        "widgets/PitchStaircaseSteps",
                        "widgets/PitchStaircasePlayback",
                        "widgets/PitchStaircaseSave",
                        "widgets/PitchStaircaseWindow",
                        "widgets/pitchstaircase"
                    ]
                ),
                () => new PitchStaircase(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.pitchStaircase.Stairs = [];
            logo.pitchStaircase.stairPitchBlocks = [];

            logo.inPitchStaircase = true;

            const listenerName = "_pitchstaircase_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.pitchStaircase.init(activity);
                logo.inPitchStaircase = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    /**
     * Represents a block for subdividing a measure into distinct rhythmic elements.
     * @extends StackClampBlock
     */
    class RhythmRuler3Block extends StackClampBlock {
        /**
         * Creates a RhythmRuler3Block instance.
         */
        constructor() {
            super("rhythmruler3");
            this.setPalette("widgets", activity);
            this.setHelpString();
            //.TRANS: widget for subdividing a measure into distinct rhythmic elements
            this.formBlock({ name: _("rhythm maker"), canCollapse: true });
            this.beginnerBlock(true);

            this.makeMacro((x, y) => [
                [0, "rhythmruler2", x, y, [null, 1, 9]],
                [1, "setdrum", 0, 0, [0, 2, 3, 8]],
                [2, ["drumname", { value: "snare drum" }], 0, 0, [1]],
                [3, "rhythm2", 0, 0, [1, 4, 5, null]],
                [4, ["number", { value: 1 }], 0, 0, [3]],
                [5, "divide", 0, 0, [3, 6, 7]],
                [6, ["number", { value: 1 }], 0, 0, [5]],
                [7, ["number", { value: 1 }], 0, 0, [5]],
                [8, "hidden", 0, 0, [1, null]],
                [9, "hiddennoflow", 0, 0, [0, null]]
            ]);
            this.hidden = !activity.beginnerMode;
        }
    }

    /**
     * Represents a block for creating drum machines.
     * @extends StackClampBlock
     */
    class RhythmRuler2Block extends StackClampBlock {
        /**
         * Creates a RhythmRuler2Block instance.
         */
        constructor() {
            super("rhythmruler2");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);

            this.setHelpString([
                _("The Rhythm Maker block opens a tool to create drum machines."),
                "documentation",
                null,
                "rhythmruler2"
            ]);

            this.formBlock({ name: _("rhythm maker"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "rhythmruler2", x, y, [null, 1, 17]],
                [1, "setdrum", 0, 0, [0, 2, 3, 8]],
                [2, ["drumname", { value: "snare drum" }], 0, 0, [1]],
                [3, "rhythm2", 0, 0, [1, 4, 5, null]],
                [4, ["number", { value: 1 }], 0, 0, [3]],
                [5, "divide", 0, 0, [3, 6, 7]],
                [6, ["number", { value: 1 }], 0, 0, [5]],
                [7, ["number", { value: 1 }], 0, 0, [5]],
                [8, "hidden", 0, 0, [1, 9]],
                [9, "setdrum", 0, 0, [8, 10, 11, 16]],
                [10, ["drumname", { value: "kick drum" }], 0, 0, [9]],
                [11, "rhythm2", 0, 0, [9, 12, 13, null]],
                [12, ["number", { value: 1 }], 0, 0, [11]],
                [13, "divide", 0, 0, [11, 14, 15]],
                [14, ["number", { value: 1 }], 0, 0, [13]],
                [15, ["number", { value: 1 }], 0, 0, [13]],
                [16, "hidden", 0, 0, [9, null]],
                [17, "hiddennoflow", 0, 0, [0, null]]
            ]);
            this.hidden = activity.beginnerMode;
        }

        /**
         * Handles the flow of data for the rhythm ruler block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {any[]} - Returns an array of arguments.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "rhythmRuler",
                _getWidgetDependencies(typeof RhythmRuler !== "undefined" ? RhythmRuler : null, [
                    "widgets/RhythmRulerLayout",
                    "widgets/RhythmRulerHistory",
                    "widgets/RhythmRulerEditing",
                    "widgets/RhythmRulerPlayback",
                    "widgets/RhythmRulerSave",
                    "widgets/RhythmRulerCircular",
                    "widgets/rhythmruler"
                ]),
                () => new RhythmRuler(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.rhythmRuler.Rulers = [];
            logo.rhythmRuler.Drums = [];
            logo.rhythmRuler.rulerBlock = blk;
            logo.inRhythmRuler = true;

            const listenerName = "_rhythmruler_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                const ownsRuler = logo.rhythmRuler?.rulerBlock === blk;
                try {
                    logo.rhythmRuler.init(activity);
                } finally {
                    if (ownsRuler && logo.rhythmRuler?.rulerBlock === blk) {
                        logo.inRhythmRuler = false;
                    }
                }
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    /**
     * Represents a block for generating a G major scale matrix.
     * @extends FlowBlock
     */
    class MatrixGMajorBlock extends FlowBlock {
        /**
         * Creates a MatrixGMajorBlock instance.
         */
        constructor() {
            super("matrixgmajor", _("G major scale"));
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.makeMacro((x, y) => [
                [0, ["matrix", { collapsed: false }], x, y, [null, 5, 16]],
                [1, ["solfege", { value: "sol" }], 0, 0, [10]],
                [2, ["number", { value: 5 }], 0, 0, [10]],
                [3, "steppitch", 0, 0, [8, 4, null]],
                [4, ["number", { value: -1 }], 0, 0, [3]],
                [5, "setkey2", 0, 0, [0, 6, 7, 10]],
                [6, ["notename", { value: "G" }], 0, 0, [5]],
                [7, ["modename", { value: "major" }], 0, 0, [5]],
                [8, "repeat", 0, 0, [10, 9, 3, 11]],
                [9, "modelength", 0, 0, [8]],
                [10, "pitch", 0, 0, [5, 1, 2, 8]],
                [11, "rhythm2", 0, 0, [8, 12, 14, null]],
                [12, ["number", { value: 8 }], 0, 0, [11]],
                [13, ["number", { value: 1 }], 0, 0, [14]],
                [14, "divide", 0, 0, [11, 13, 15]],
                [15, ["number", { value: 4 }], 0, 0, [14]],
                [16, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }
    }

    /**
     * Represents a block for generating the C major scale matrix.
     * @extends FlowBlock
     */
    class MatrixCMajorBlock extends FlowBlock {
        /**
         * Creates a MatrixCMajorBlock instance.
         */
        constructor() {
            super("matrixcmajor", _("C major scale"));
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.makeMacro((x, y) => [
                [0, ["matrix", { collapsed: false }], x, y, [null, 5, 16]],
                [1, ["solfege", { value: "do" }], 0, 0, [10]],
                [2, ["number", { value: 5 }], 0, 0, [10]],
                [3, "steppitch", 0, 0, [8, 4, null]],
                [4, ["number", { value: -1 }], 0, 0, [3]],
                [5, "setkey2", 0, 0, [0, 6, 7, 10]],
                [6, ["notename", { value: "C" }], 0, 0, [5]],
                [7, ["modename", { value: "major" }], 0, 0, [5]],
                [8, "repeat", 0, 0, [10, 9, 3, 11]],
                [9, "modelength", 0, 0, [8]],
                [10, "pitch", 0, 0, [5, 1, 2, 8]],
                [11, "rhythm2", 0, 0, [8, 12, 14, null]],
                [12, ["number", { value: 8 }], 0, 0, [11]],
                [13, ["number", { value: 1 }], 0, 0, [14]],
                [14, "divide", 0, 0, [11, 13, 15]],
                [15, ["number", { value: 4 }], 0, 0, [14]],
                [16, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }
    }

    /**
     * Represents a block for generating a musical phrase matrix.
     * @extends StackClampBlock
     */
    class MatrixBlock extends StackClampBlock {
        /**
         * Creates a MatrixBlock instance.
         */
        constructor() {
            super("matrix");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Phrase Maker block opens a tool to create musical phrases."),
                "documentation",
                null,
                "matrix"
            ]);

            //.TRANS: assigns pitch to a sequence of beats to generate a melody
            this.formBlock({ name: _("phrase maker"), canCollapse: true });
            activity.beginnerMode
                ? this.makeMacro((x, y) => [
                      [0, "matrix", x, y, [null, 1, 33]],
                      [1, "pitch", 0, 0, [0, 2, 3, 4]],
                      [2, ["solfege", { value: "ti" }], 0, 0, [1]],
                      [3, ["number", { value: 4 }], 0, 0, [1]],
                      [4, "pitch", 0, 0, [1, 5, 6, 7]],
                      [5, ["solfege", { value: "la" }], 0, 0, [4]],
                      [6, ["number", { value: 4 }], 0, 0, [4]],
                      [7, "pitch", 0, 0, [4, 8, 9, 10]],
                      [8, ["solfege", { value: "sol" }], 0, 0, [7]],
                      [9, ["number", { value: 4 }], 0, 0, [7]],
                      [10, "pitch", 0, 0, [7, 11, 12, 13]],
                      [11, ["solfege", { value: "mi" }], 0, 0, [10]],
                      [12, ["number", { value: 4 }], 0, 0, [10]],
                      [13, "pitch", 0, 0, [10, 14, 15, 16]],
                      [14, ["solfege", { value: "re" }], 0, 0, [13]],
                      [15, ["number", { value: 4 }], 0, 0, [13]],
                      [16, "playdrum", 0, 0, [13, 17, 18]],
                      [17, ["drumname", { value: "snare drum" }], 0, 0, [16]],
                      [18, "forward", 0, 0, [16, 19, 20]],
                      [19, ["number", { value: 100 }], 0, 0, [18]],
                      [20, "right", 0, 0, [18, 21, 22]],
                      [21, ["number", { value: 90 }], 0, 0, [20]],
                      [22, "rhythm2", 0, 0, [20, 23, 24, 27]],
                      [23, ["number", { value: 6 }], 0, 0, [22]],
                      [24, "divide", 0, 0, [22, 25, 26]],
                      [25, ["number", { value: 1 }], 0, 0, [24]],
                      [26, ["number", { value: 4 }], 0, 0, [24]],
                      [27, "vspace", 0, 0, [22, 28]],
                      [28, "rhythm2", 0, 0, [27, 29, 30, null]],
                      [29, ["number", { value: 1 }], 0, 0, [28]],
                      [30, "divide", 0, 0, [28, 31, 32]],
                      [31, ["number", { value: 1 }], 0, 0, [30]],
                      [32, ["number", { value: 2 }], 0, 0, [30]],
                      [33, "hiddennoflow", 0, 0, [0, null]]
                  ])
                : this.makeMacro((x, y) => [
                      [0, "matrix", x, y, [null, 1, 35]],
                      [1, "pitch", 0, 0, [0, 2, 3, 4]],
                      [2, ["solfege", { value: "ti" }], 0, 0, [1]],
                      [3, ["number", { value: 4 }], 0, 0, [1]],
                      [4, "pitch", 0, 0, [1, 5, 6, 7]],
                      [5, ["solfege", { value: "la" }], 0, 0, [4]],
                      [6, ["number", { value: 4 }], 0, 0, [4]],
                      [7, "pitch", 0, 0, [4, 8, 9, 10]],
                      [8, ["solfege", { value: "sol" }], 0, 0, [7]],
                      [9, ["number", { value: 4 }], 0, 0, [7]],
                      [10, "pitch", 0, 0, [7, 11, 12, 13]],
                      [11, ["solfege", { value: "mi" }], 0, 0, [10]],
                      [12, ["number", { value: 4 }], 0, 0, [10]],
                      [13, "pitch", 0, 0, [10, 14, 15, 16]],
                      [14, ["solfege", { value: "re" }], 0, 0, [13]],
                      [15, ["number", { value: 4 }], 0, 0, [13]],
                      [16, "playdrum", 0, 0, [13, 17, 18]],
                      [17, ["drumname", { value: "snare drum" }], 0, 0, [16]],
                      [18, "forward", 0, 0, [16, 19, 20]],
                      [19, ["number", { value: 100 }], 0, 0, [18]],
                      [20, "right", 0, 0, [18, 21, 22]],
                      [21, ["number", { value: 90 }], 0, 0, [20]],
                      [22, "print", 0, 0, [20, 23, 24]],
                      [23, ["text", { value: _("lyrics") }], 0, 0, [22]],
                      [24, "rhythm2", 0, 0, [22, 25, 26, 29]],
                      [25, ["number", { value: 6 }], 0, 0, [24]],
                      [26, "divide", 0, 0, [24, 27, 28]],
                      [27, ["number", { value: 1 }], 0, 0, [26]],
                      [28, ["number", { value: 4 }], 0, 0, [26]],
                      [29, "vspace", 0, 0, [24, 30]],
                      [30, "rhythm2", 0, 0, [29, 31, 32, null]],
                      [31, ["number", { value: 1 }], 0, 0, [30]],
                      [32, "divide", 0, 0, [30, 33, 34]],
                      [33, ["number", { value: 1 }], 0, 0, [32]],
                      [34, ["number", { value: 2 }], 0, 0, [32]],
                      [35, "hiddennoflow", 0, 0, [0, null]]
                  ]);
        }

        /**
         * Handles the flow of data for the matrix block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "phraseMaker",
                _getWidgetDependencies(typeof PhraseMaker !== "undefined" ? PhraseMaker : null, [
                    "widgets/PhraseMakerUtils",
                    "widgets/PhraseMakerGrid",
                    "widgets/PhraseMakerUI",
                    "widgets/PhraseMakerAudio",
                    "widgets/phrasemaker"
                ]),
                () => {
                    // Create explicit dependency object for PhraseMaker
                    const phraseMakerDeps = {
                        activity: activity,
                        _: _,
                        platformColor: platformColor,
                        docById: docById,
                        docBySelector: docBySelector,
                        MATRIXSOLFEHEIGHT: MATRIXSOLFEHEIGHT,
                        MATRIXSOLFEWIDTH: MATRIXSOLFEWIDTH,
                        toFraction: toFraction,
                        Singer: Singer,
                        SOLFEGECONVERSIONTABLE: SOLFEGECONVERSIONTABLE,
                        slicePath: slicePath,
                        wheelnav: wheelnav,
                        delayExecution: delayExecution,
                        DEFAULTVOICE: DEFAULTVOICE,
                        getDrumName: getDrumName,
                        getDrumIcon: getDrumIcon,
                        noteIsSolfege: noteIsSolfege,
                        isCustomTemperament: isCustomTemperament,
                        i18nSolfege: i18nSolfege,
                        getNote: getNote,
                        DEFAULTDRUM: DEFAULTDRUM,
                        last: last,
                        DRUMS: DRUMS,
                        SHARP: SHARP,
                        FLAT: FLAT,
                        PREVIEWVOLUME: PREVIEWVOLUME,
                        DEFAULTVOLUME: DEFAULTVOLUME,
                        noteToFrequency: noteToFrequency,
                        LCD: LCD,
                        calcNoteValueToDisplay: calcNoteValueToDisplay,
                        NOTESYMBOLS: NOTESYMBOLS,
                        EIGHTHNOTEWIDTH: EIGHTHNOTEWIDTH,
                        getTemperament: getTemperament
                    };
                    return new PhraseMaker(phraseMakerDeps);
                },
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            // Only mark collection mode once the widget is really available.
            // Setting the flag before the lazy-load finished let concurrently
            // playing stacks call into the "loading" placeholder and crash;
            // see the note-collection branches in turtle-singer.js.
            logo.inMatrix = true;

            logo.phraseMaker.blockNo = blk;

            logo.phraseMaker._instrumentName = DEFAULTVOICE;

            logo.phraseMaker.rowLabels = [];
            logo.phraseMaker.rowArgs = [];
            logo.phraseMaker.graphicsBlocks = [];
            logo.phraseMaker.clearBlocks();
            logo.phraseMaker.lyricsON = false;

            logo.tupletRhythms = [];
            logo.tupletParams = [];
            logo.addingNotesToTuplet = false;

            const listenerName = "_matrix_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                if (logo.tupletRhythms.length === 0 || logo.phraseMaker.rowLabels.length === 0) {
                    activity.errorMsg(
                        _(
                            "You must have at least one pitch block and one rhythm block in the matrix."
                        ),
                        blk
                    );
                } else {
                    // Process queued up rhythms.
                    logo.phraseMaker.blockNo = blk;
                    logo.phraseMaker.sorted = false;
                    logo.phraseMaker.init(activity, turtle);

                    for (let i = 0; i < logo.tupletRhythms.length; i++) {
                        // We have two cases: (1) notes in a tuplet;
                        // and (2) rhythm block outside of a
                        // tuplet. Rhythm blocks in a tuplet are
                        // converted to notes.
                        switch (logo.tupletRhythms[i][0]) {
                            case "notes":
                            case "simple":
                                // eslint-disable-next-line no-case-declarations
                                const tupletParam = [logo.tupletParams[logo.tupletRhythms[i][1]]];
                                tupletParam.push([]);
                                for (let j = 2; j < logo.tupletRhythms[i].length; j++) {
                                    tupletParam[1].push(logo.tupletRhythms[i][j]);
                                }

                                logo.phraseMaker.addTuplet(tupletParam);
                                break;
                            default:
                                logo.phraseMaker.addNotes(
                                    logo.tupletRhythms[i][1],
                                    logo.tupletRhythms[i][2]
                                );
                                break;
                        }
                    }

                    logo.phraseMaker.makeClickable();
                }
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for inspecting the status of Music Blocks during execution.
     * @extends StackClampBlock
     */
    class StatusBlock extends StackClampBlock {
        /**
         * Creates a StatusBlock instance.
         */
        constructor() {
            super("status");
            this.setCapability("collapsible");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _(
                    "The Status block opens a tool for inspecting the status of Music Blocks as it is running."
                ),
                "documentation",
                null,
                "status"
            ]);

            this.formBlock({ name: _("status"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "status", x, y, [null, 2, 1]],
                [1, "hiddennoflow", 0, 0, [0, null]],
                [2, "print", 0, 0, [0, 3, 5]],
                [3, ["outputtools", { value: "letter class" }], 0, 0, [2, 4]],
                [4, "currentpitch", 0, 0, [3]],
                [5, "print", 0, 0, [2, 6, 7]],
                [6, "beatvalue", 0, 0, [5]],
                [7, "print", 0, 0, [5, 8, 9]],
                [8, "measurevalue", 0, 0, [7]],
                [9, "print", 0, 0, [7, 10, 11]],
                [10, "elapsednotes", 0, 0, [9]],
                [11, "print", 0, 0, [9, 12, null]],
                [12, "bpmfactor", 0, 0, [11]]
            ]);
        }

        /**
         * Handles the flow of data for the status block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {Array} The result of the flow.
         */
        flow(args, logo, turtle, blk) {
            if (!logo.statusMatrix) {
                logo.statusMatrix = new StatusMatrix();
            }

            const collectStatusFields = () => {
                const structuralFields = [];
                const seen = new Set();

                const registerStatusField = field => {
                    if (!Array.isArray(field)) {
                        return;
                    }

                    const key = field[0] + ":" + field[1];
                    if (seen.has(key)) {
                        return;
                    }

                    seen.add(key);
                    structuralFields.push(field);
                };

                const saveStatus = logo.inStatusMatrix;
                logo.inStatusMatrix = true;

                const registerMonitors = b => {
                    if (b === null || !(b in activity.blocks.blockList)) return;
                    const block = activity.blocks.blockList[b];

                    if (block.name === "print") {
                        const arg = block.connections[1];
                        if (arg !== null && arg in activity.blocks.blockList) {
                            const beforeCount = logo.statusFields.length;
                            logo.parseArg(logo, turtle, arg);
                            const newFields = logo.statusFields.slice(beforeCount);
                            for (const field of newFields) {
                                registerStatusField(field);
                            }
                            logo.statusFields.length = beforeCount;
                        }
                    }

                    if (block.name === "status") {
                        for (let i = 1; i < block.connections.length; i++) {
                            const child = block.connections[i];
                            if (child === null || !(child in activity.blocks.blockList)) {
                                continue;
                            }

                            const childBlock = activity.blocks.blockList[child];
                            if (childBlock.name === "hidden") {
                                registerMonitors(childBlock.connections[1]);
                            } else if (childBlock.name !== "hiddennoflow") {
                                registerMonitors(child);
                            }
                        }
                    } else if (block.connections.length > 2) {
                        registerMonitors(block.connections[block.connections.length - 1]);
                    }
                };

                registerMonitors(blk);
                logo.inStatusMatrix = saveStatus;

                return structuralFields;
            };

            const dedupeStatusFields = () => {
                if (!Array.isArray(logo.statusFields)) {
                    logo.statusFields = [];
                    return;
                }

                const seen = new Set();
                logo.statusFields = logo.statusFields.filter(([fieldBlk, fieldName]) => {
                    const key = fieldBlk + ":" + fieldName;
                    if (seen.has(key)) {
                        return false;
                    }

                    seen.add(key);
                    return true;
                });
            };

            const structuralFields = collectStatusFields();
            logo.statusFields = []; // Clear for the actual interpreter run

            logo.inStatusMatrix = true;

            const listenerName = "_status_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                if (logo.statusFields.length === 0) {
                    logo.statusFields = structuralFields.slice();
                }
                dedupeStatusFields();
                logo.statusMatrix.init(activity);
                logo.inStatusMatrix = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }
    /**
     * Represents a block for inspecting the status of Music Blocks during execution.
     * @extends StackClampBlock
     */
    class AIMusicBlocks extends StackClampBlock {
        /**
         * Creates a SamplerBlock instance.
         */
        constructor() {
            super("aimusic");
            this.setPalette("widgets", activity);
            this.parameter = true;
            this.beginnerBlock(false);

            this.setHelpString([
                _("Upload a sample and adjust its pitch center."),
                "documentation",
                null,
                "aimusic"
            ]);

            //.TRANS: AI-generated music
            this.formBlock({ name: _("AI Music"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "aimusic", x, y, [null, 1]],

                [1, "print", 0, 0, [0, 2, null]],
                [2, ["text", { value: "Music Generated By AI" }], 0, 0, [1]]
            ]);
        }

        /**
         * Handles the flow of data for the sampler block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk) {
            const listenerName = "_aimusic_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = event => {
                const interruption = _ensureWidget(
                    logo,
                    "aiMusic",
                    _getWidgetDependencies(typeof AIWidget !== "undefined" ? AIWidget : null, [
                        "widgets/aiwidget"
                    ]),
                    () => new AIWidget(),
                    turtle,
                    blk,
                    ""
                );
                if (interruption) return interruption;
                logo.aiMusic.init(activity);
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    class ReflectionBlock extends StackClampBlock {
        /**
         * Creates a ReflectionBlock instance.
         */
        constructor() {
            super("reflection");
            this.setPalette("widgets", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Reflection block opens a space for you to think about your learning."),
                null,
                "reflection"
            ]);

            this.formBlock({ name: _("reflection"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "reflection", x, y, [null, 1, 3]],
                [1, "print", 0, 0, [0, 2, null]],
                [2, ["text", { value: "Reflective Learning" }], 0, 0, [1]],
                [3, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the reflection block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "reflection",
                _getWidgetDependencies(
                    typeof ReflectionMatrix !== "undefined" ? ReflectionMatrix : null,
                    [
                        "utils/ai-widget-lifecycle",
                        "utils/ai-markdown",
                        "widgets/ReflectionLifecycle",
                        "widgets/ReflectionWindow",
                        "widgets/ReflectionChatLog",
                        "widgets/ReflectionSession",
                        "widgets/ReflectionBackend",
                        "widgets/ReflectionReport",
                        "widgets/ReflectionMarkdown",
                        "widgets/reflection"
                    ]
                ),
                () => new ReflectionMatrix(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            logo.inReflectionMatrix = true;

            const listenerName = "_reflection_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                logo.reflection.init(activity);
                logo.inReflectionMatrix = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for controlling LEGO brick parameters and visualization.
     * @extends StackClampBlock
     */
    class LegoBricksBlock extends StackClampBlock {
        constructor() {
            super("legobricks");
            this.setPalette("widgets", activity);
            this.parameter = true;
            this.beginnerBlock(true);

            this.setHelpString([
                _("The LEGO Bricks block opens a widget for designing virtual LEGO creations."),
                "documentation",
                null,
                "legobricks"
            ]);

            //.TRANS: LEGO bricks designer
            this.formBlock({ name: _("LEGO Bricks"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "legobricks", x, y, [null, 1, 18]],
                [1, "pitch", 0, 0, [0, 2, 3, 4]],
                [2, ["solfege", { value: "do" }], 0, 0, [1]],
                [3, ["number", { value: 4 }], 0, 0, [1]],
                [4, "pitch", 0, 0, [1, 5, 6, 7]],
                [5, ["solfege", { value: "re" }], 0, 0, [4]],
                [6, ["number", { value: 4 }], 0, 0, [4]],
                [7, "pitch", 0, 0, [4, 8, 9, 10]],
                [8, ["solfege", { value: "mi" }], 0, 0, [7]],
                [9, ["number", { value: 4 }], 0, 0, [7]],
                [10, "pitch", 0, 0, [7, 11, 12, 13]],
                [11, ["solfege", { value: "fa" }], 0, 0, [10]],
                [12, ["number", { value: 4 }], 0, 0, [10]],
                [13, "pitch", 0, 0, [10, 14, 15, 16]],
                [14, ["solfege", { value: "sol" }], 0, 0, [13]],
                [15, ["number", { value: 4 }], 0, 0, [13]],
                [16, "playdrum", 0, 0, [13, 17, null]],
                [17, ["drumname", { value: "kick drum" }], 0, 0, [16]],
                [18, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the LEGO bricks block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @param {any} receivedArg - The argument received from the previous block.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "legoWidget",
                _getWidgetDependencies(typeof LegoWidget !== "undefined" ? LegoWidget : null, [
                    "widgets/LegoBricksRows",
                    "widgets/LegoBricksLayout",
                    "widgets/LegoBricksExport",
                    "widgets/LegoBricksMedia",
                    "widgets/LegoBricksEyeDropper",
                    "widgets/LegoBricksColor",
                    "widgets/LegoBricksPlayback",
                    "widgets/LegoBricksVisualization",
                    "widgets/legobricks"
                ]),
                () => new LegoWidget(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            // Same ordering as the matrix flow above: the flag must not be
            // raised while logo.legoWidget is still the "loading" placeholder.
            logo.inLegoWidget = true;

            logo.legoWidget.blockNo = blk;

            logo.legoWidget.rowLabels = [];
            logo.legoWidget.rowArgs = [];
            logo.legoWidget.clearBlocks();

            const listenerName = "_legobricks_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = () => {
                if (logo.legoWidget.rowLabels.length === 0) {
                    activity.errorMsg(
                        _("You must have at least one pitch block in the LEGO bricks widget."),
                        blk
                    );
                } else {
                    logo.legoWidget.blockNo = blk;
                    logo.legoWidget.init(activity);
                }
                logo.inLegoWidget = false;
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            if (args.length === 1) return [args[0], 1];
        }
    }

    class AIDebugger extends StackClampBlock {
        constructor() {
            super("aidebugger");
            this.setPalette("widgets", activity);
            this.parameter = true;
            this.beginnerBlock(true);

            this.setHelpString([
                _("Debug your music blocks project with new possibilities and more understanding."),
                "documentation",
                null,
                "aidebugger"
            ]);

            this.formBlock({ name: _("debugger"), canCollapse: true });
            this.makeMacro((x, y) => [
                [0, "aidebugger", x, y, [null, 1, 3]],
                [1, "print", 0, 0, [0, 2, null]],
                [2, ["text", { value: "Debugger Initiated" }], 0, 0, [1]],
                [3, "hiddennoflow", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of data for the sampler block.
         * @param {any[]} args - The arguments passed to the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {object} blk - The block object.
         * @returns {number[]} - The output values.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const interruption = _ensureWidget(
                logo,
                "aiDebugger",
                _getWidgetDependencies(
                    typeof AIDebuggerWidget !== "undefined" ? AIDebuggerWidget : null,
                    ["utils/ai-widget-lifecycle", "utils/ai-markdown", "widgets/aidebugger"]
                ),
                () => new AIDebuggerWidget(),
                turtle,
                blk,
                receivedArg
            );
            if (interruption) return interruption;

            const listenerName = "_aidebugger_" + turtle + "_" + blk;
            logo.setDispatchBlock(blk, turtle, listenerName);

            const __listener = event => {
                logo.aiDebugger.init(activity);
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }
    // Set up AIDebugger for both Music Blocks and Turtle Blocks
    new AIDebugger().setup(activity);
    // Set up blocks if this is Music Blocks environment
    if (_THIS_IS_MUSIC_BLOCKS_) {
        new EnvelopeBlock().setup(activity);
        new FilterBlock().setup(activity);
        new ReflectionBlock().setup(activity);
        new AIMusicBlocks().setup(activity);
        new LegoBricksBlock().setup(activity);
        new TimbreBlock().setup(activity);
        new TemperamentBlock().setup(activity);
        new ModeWidgetBlock().setup(activity);
        new ChordBuilderBlock().setup(activity);
        new JustKeyboardBlock().setup(activity);
        new MeterWidgetBlock().setup(activity);
        new TempoBlock().setup(activity);
        new SamplerBlock().setup(activity);
        new OscilloscopeWidgetBlock().setup(activity);
        new PitchDrumMatrixBlock().setup(activity);
        new ArpeggioMatrixBlock().setup(activity);
        new PitchStaircaseBlock().setup(activity);
        new PitchSliderBlock().setup(activity);
        new ChromaticBlock().setup(activity);
        new MusicKeyboard2Block().setup(activity);
        new MusicKeyboardBlock().setup(activity);
        new RhythmRuler3Block().setup(activity);
        new RhythmRuler2Block().setup(activity);
        new MatrixGMajorBlock().setup(activity);
        new MatrixCMajorBlock().setup(activity);
        new MatrixBlock().setup(activity);
    }
    // Instantiate and set up the StatusBlock
    new StatusBlock().setup(activity);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupWidgetBlocks };
}
