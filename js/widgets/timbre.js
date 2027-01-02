// Copyright (c) 2017-21 Walter Bender
// Copyright (c) 2017 Tayba Wasim
// Copyright (c) 2017 Prachi Agrawal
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

/*
   global

   DEFAULTOSCILLATORTYPE, platformColor,
   Singer, instrumentsEffects:writeable, instrumentsFilters:writeable,
   docById, ManagedTimer, announceToScreenReader, _,
   TimbreState, TimbrePanels, TimbreAudio, TimbreBlocks
 */

/*
   Global locations
    js/utils/musicutils.js
        DEFAULTOSCILLATORTYPE
    js/utils/platformstyle.js
        platformColor
    js/utils/utils.js
        docById, _
    js/utils/ManagedTimer.js
        ManagedTimer
    js/utils/synthutils.js
        instrumentsEffects, instrumentsFilters
    js/turtle-singer.js
        Singer
    js/widgets/TimbreState.js
        TimbreState
    js/widgets/TimbrePanels.js
        TimbrePanels
    js/widgets/TimbreAudio.js
        TimbreAudio
    js/widgets/TimbreBlocks.js
        TimbreBlocks
*/

/* exported TimbreWidget */

class TimbreWidget {
    /** AMD module dependencies for lazy loading. */
    static dependencies = [
        "widgets/TimbreState",
        "widgets/TimbrePanels",
        "widgets/TimbreAudio",
        "widgets/TimbreBlocks",
        "widgets/timbre"
    ];

    static BUTTONSIZE = 53;
    static ICONSIZE = 32;

    /**
     * Whether installModules has copied the module methods onto the prototype.
     * @type {boolean}
     */
    static _modulesInstalled = false;

    /**
     * Copies the methods of the Timbre modules (TimbreState.js, TimbrePanels.js,
     * TimbreAudio.js, and TimbreBlocks.js) onto TimbreWidget.prototype, keeping
     * their names and property descriptors, so they behave exactly like methods
     * declared in this class and `this` inside them is the widget.
     * @returns {boolean} Whether the methods are installed.
     */
    static installModules() {
        if (TimbreWidget._modulesInstalled) {
            return true;
        }

        const modules = [
            typeof TimbreState !== "undefined" ? TimbreState : null,
            typeof TimbrePanels !== "undefined" ? TimbrePanels : null,
            typeof TimbreAudio !== "undefined" ? TimbreAudio : null,
            typeof TimbreBlocks !== "undefined" ? TimbreBlocks : null
        ];
        if (modules.includes(null)) {
            return false;
        }

        for (const module of modules) {
            for (const name of Object.getOwnPropertyNames(module.prototype)) {
                if (name !== "constructor") {
                    Object.defineProperty(
                        TimbreWidget.prototype,
                        name,
                        Object.getOwnPropertyDescriptor(module.prototype, name)
                    );
                }
            }
        }

        TimbreWidget._modulesInstalled = true;
        return true;
    }

    /**
     * @constructor
     */
    constructor() {
        TimbreWidget.installModules();

        this.notesToPlay = [];
        this.env = [];
        this.ENVs = [];
        this._eventListeners = {}; // Store event listeners for cleanup
        this._timerManager = typeof ManagedTimer !== "undefined" ? new ManagedTimer() : null;
        this._activeTimeouts = new Set();
        this._previewTimerId = null;
        this.synthVals = {
            oscillator: {
                type: "sine6",
                source: DEFAULTOSCILLATORTYPE
            },
            envelope: {
                attack: 0.01,
                decay: 0.5,
                sustain: 0.6,
                release: 0.01
            }
        };

        this.adsrMap = ["attack", "decay", "sustain", "release"];
        this.amSynthParamvals = {
            harmonicity: 3
        };

        this.fmSynthParamvals = {
            modulationIndex: 10
        };

        this.noiseSynthParamvals = {
            noise: {
                type: "white"
            }
        };

        this.duoSynthParamVals = {
            vibratoAmount: 0.5,
            vibratoRate: 5
        };

        this.fil = [];
        this.filterParams = [];
        this.osc = [];
        this.oscParams = [];
        this.tremoloEffect = [];
        this.tremoloParams = [];
        this.vibratoEffect = [];
        this.vibratoParams = [];
        this.chorusEffect = [];
        this.chorusParams = [];
        this.phaserEffect = [];
        this.phaserParams = [];
        this.distortionEffect = [];
        this.distortionParams = [];
        this.pitchShiftEffect = [];
        this.pitchShiftParams = [];
        this.AMSynthesizer = [];
        this.AMSynthParams = [];
        this.FMSynthesizer = [];
        this.FMSynthParams = [];
        this.NoiseSynthesizer = [];
        this.NoiseSynthParams = [];
        this.duoSynthesizer = [];
        this.duoSynthParams = [];
        this.activeParams = [
            "synth",
            "amsynth",
            "fmsynth",
            "noisesynth",
            "duosynth",
            "envelope",
            "oscillator",
            "filter",
            "effects",
            "chorus",
            "vibrato",
            "phaser",
            "distortion",
            "tremolo",
            "pitchshift"
        ];
        this.isActive = {};

        for (let i = 0; i < this.activeParams.length; i++) {
            this.isActive[this.activeParams[i]] = false;
        }

        this._undoStack = [];
        this._keyHandlers = new Map();
        this._creatingBlock = false;
        this._creatingTab = null;
        this._sessionId = 0;

        this.blockNo = null; // index no. of the timbre widget block
        this.instrumentName = "custom";
        this.lastSelectedEffect = null;
        this.lastSelectedSynth = null;

        if (!(this.instrumentName in instrumentsFilters[0])) {
            instrumentsFilters[0][this.instrumentName] = [];
        }

        if (!(this.instrumentName in instrumentsEffects[0])) {
            instrumentsEffects[0][this.instrumentName] = [];
        }

        this.timbreTableDiv = document.createElement("div");
    }

    /**
     * Initialises the timbre widget.
     * @returns {void}
     */
    init(activity) {
        const widgetWindow = this._createWidgetWindow(activity);
        this._createToolbarButtons(activity, widgetWindow);
    }

    /**
     * @private
     * Removes any active keydown listener from the widget body.
     * @param {Object} widgetBody
     * @returns {void}
     */
    _detachKeyHandler(widgetBody) {
        if (!widgetBody || !this._keyHandlers) {
            return;
        }
        const existingHandler = this._keyHandlers.get(widgetBody);
        if (existingHandler && typeof widgetBody.removeEventListener === "function") {
            widgetBody.removeEventListener("keydown", existingHandler);
        }
        this._keyHandlers.delete(widgetBody);
    }

    /**
     * @private
     * Creates and configures the timbre widget window.
     * @param {Object} activity
     * @returns {Object} the created widgetWindow.
     */
    _createWidgetWindow(activity) {
        this.activity = activity;
        this._delta = 0;

        this._playing = false;
        this._undoStack = [];
        this._creatingBlock = false;
        this._creatingTab = null;
        this._sessionId = (this._sessionId || 0) + 1;

        const widgetWindow = window.widgetWindows.windowFor(this, "timbre", "timbre", true);
        announceToScreenReader(_("Timbre Widget opened"));
        this.widgetWindow = widgetWindow;
        widgetWindow.clear();
        widgetWindow.show();

        const w = window.innerWidth;
        this._cellScale = w / 1200;

        const widgetBody = widgetWindow.getWidgetBody();
        this._detachKeyHandler(widgetBody);
        widgetBody.append(this.timbreTableDiv);
        widgetBody.style.height = "500px";
        widgetBody.style.width = "600px";
        widgetBody.style.overflowY = "auto";
        widgetBody.tabIndex = -1;

        const keyHandler = event => {
            if (event.key !== " " && event.code !== "Space" && event.keyCode !== 32) {
                return;
            }
            if (
                this.activity &&
                this.activity.turtles &&
                typeof this.activity.turtles.running === "function" &&
                this.activity.turtles.running()
            ) {
                return;
            }
            const target = event.target;
            const tag = target && target.tagName ? target.tagName.toUpperCase() : "";
            const type = target && typeof target.type === "string" ? target.type.toLowerCase() : "";
            const isTextOrNativeSpaceControl =
                tag === "TEXTAREA" ||
                tag === "SELECT" ||
                tag === "BUTTON" ||
                tag === "A" ||
                (target && target.isContentEditable) ||
                (target && target.getAttribute && target.getAttribute("role") === "button") ||
                (tag === "INPUT" && type !== "range");
            if (isTextOrNativeSpaceControl) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) {
                this._play();
            }
        };
        if (typeof widgetBody.addEventListener === "function") {
            widgetBody.addEventListener("keydown", keyHandler);
            if (!this._keyHandlers) {
                this._keyHandlers = new Map();
            }
            this._keyHandlers.set(widgetBody, keyHandler);
        }

        widgetWindow.onclose = () => {
            this._playing = false;
            this._creatingBlock = false;
            this._creatingTab = null;
            this._sessionId = (this._sessionId || 0) + 1;
            this._clearWidgetTimers();
            this._detachKeyHandler(widgetBody);
            // Clean up all event listeners
            this._cleanupEventListeners();
            this._undoStack = [];
            if (this.activity && this.activity.hideMsgs) {
                this.activity.hideMsgs();
            }
            announceToScreenReader(_("Timbre Widget closed"));
            widgetWindow.destroy();
        };

        return widgetWindow;
    }

    /**
     * @private
     * Creates the toolbar buttons and wires their onclick handlers.
     * @param {Object} activity
     * @param {Object} widgetWindow
     * @returns {void}
     */
    _createToolbarButtons(activity, widgetWindow) {
        this.playButton = widgetWindow.addButton(
            "play-button.svg",
            TimbreWidget.ICONSIZE,
            _("Play")
        );

        this.playButton.onclick = () => {
            this._play();
        };

        widgetWindow.addButton("export-chunk.svg", TimbreWidget.ICONSIZE, _("Save")).onclick =
            () => {
                this._save();
            };

        let _unhighlightButtons; // defined later to avoid circular dependency

        const synthButtonCell = widgetWindow.addButton(
            "synth.svg",
            TimbreWidget.ICONSIZE,
            _("Synthesizer")
        );
        synthButtonCell.id = "synthButtonCell";
        this.isActive["synth"] = false;

        synthButtonCell.onclick = () => {
            _unhighlightButtons(synthButtonCell);
            this._setActiveExclusive("synth");

            if (this.osc.length === 0) {
                this._synth();
            } else {
                activity.errorMsg(_("Unable to use synth due to existing oscillator."), 3000);
            }
        };

        const oscillatorButtonCell = widgetWindow.addButton(
            "oscillator.svg",
            TimbreWidget.ICONSIZE,
            _("Oscillator")
        );
        oscillatorButtonCell.id = "oscillatorButtonCell";
        this.isActive["oscillator"] = false;

        const activateTab = (button, tabName) => {
            _unhighlightButtons(button);
            this._setActiveExclusive(tabName);
        };

        const createOrShowTab = async ({
            button,
            tab,
            items,
            connectionCount,
            buildBlockDef,
            commitState,
            rollbackState,
            onCreated,
            onCreatedBackground,
            onExisting
        }) => {
            if (items.length === 0) {
                if (this._creatingBlock) {
                    if (this._creatingTab === tab && !this.isActive[tab]) {
                        activateTab(button, tab);
                        if (tab === "filter") {
                            this._filter();
                        } else {
                            this._resetTimbreTable();
                        }
                    }
                    return false;
                }
                const targetBlock = this.activity.blocks.blockList[this.blockNo];
                if (!targetBlock) {
                    return false;
                }
                activateTab(button, tab);

                const topOfClamp = targetBlock.connections[2];
                const bottomOfClamp = this.activity.blocks.findBottomBlock(topOfClamp);
                return await this._runGuardedBlockCreation({
                    tab,
                    blockDef: buildBlockDef(),
                    connectionCount,
                    bottomOfClamp,
                    initialDelay: 100,
                    commitState,
                    rollbackState,
                    onComplete: () => {
                        if (this.isActive[tab]) {
                            onCreated();
                        } else if (typeof onCreatedBackground === "function") {
                            onCreatedBackground();
                        }
                    }
                });
            }

            activateTab(button, tab);
            onExisting();
            return true;
        };

        oscillatorButtonCell.onclick = async () => {
            let pushedIndex = -1;
            await createOrShowTab({
                button: oscillatorButtonCell,
                tab: "oscillator",
                items: this.osc,
                connectionCount: 3,
                buildBlockDef: () => [
                    [0, ["oscillator", {}], 0, 0, [null, 2, 1, null]],
                    [1, ["number", { value: 6 }], 0, 0, [0]],
                    [2, ["oscillatortype", { value: DEFAULTOSCILLATORTYPE }], 0, 0, [0]]
                ],
                commitState: startIndex => {
                    pushedIndex = startIndex;
                    this.osc.push(startIndex);
                    this.oscParams.push(DEFAULTOSCILLATORTYPE, 6);
                },
                rollbackState: () => {
                    const idx = this.osc.lastIndexOf(pushedIndex);
                    if (idx !== -1) {
                        this.osc.splice(idx, 1);
                        this.oscParams.splice(idx * 2, 2);
                    }
                },
                onCreated: () => {
                    this._oscillator(true);
                },
                onCreatedBackground: () => {
                    this._initOscillatorInstrument();
                },
                onExisting: () => {
                    this._oscillator(false);
                }
            });

            if (
                this.isActive["oscillator"] &&
                this.osc.length !== 0 &&
                (this.AMSynthesizer.length !== 0 ||
                    this.FMSynthesizer.length !== 0 ||
                    this.duoSynthesizer.length !== 0)
            ) {
                this._oscillator(false);
            }
        };

        const envelopeButtonCell = widgetWindow.addButton(
            "envelope.svg",
            TimbreWidget.ICONSIZE,
            _("Envelope")
        );
        envelopeButtonCell.id = "envelopeButtonCell";
        this.isActive["envelope"] = false;

        envelopeButtonCell.onclick = async () => {
            let pushedIndex = -1;
            await createOrShowTab({
                button: envelopeButtonCell,
                tab: "envelope",
                items: this.env,
                connectionCount: 5,
                buildBlockDef: () => [
                    [0, ["envelope", {}], 0, 0, [null, 1, 2, 3, 4, null]],
                    [1, ["number", { value: 1 }], 0, 0, [0]],
                    [2, ["number", { value: 50 }], 0, 0, [0]],
                    [3, ["number", { value: 60 }], 0, 0, [0]],
                    [4, ["number", { value: 1 }], 0, 0, [0]]
                ],
                commitState: startIndex => {
                    pushedIndex = startIndex;
                    this.env.push(startIndex);
                    this.ENVs.push(1, 50, 60, 1);
                },
                rollbackState: () => {
                    const idx = this.env.lastIndexOf(pushedIndex);
                    if (idx !== -1) {
                        this.env.splice(idx, 1);
                        this.ENVs.splice(idx * 4, 4);
                    }
                },
                onCreated: () => {
                    this._envelope(true); // create a new synth instrument
                },
                onCreatedBackground: () => {
                    this._initEnvelopeInstrument();
                },
                onExisting: () => {
                    this._envelope(false);
                }
            });
        };

        const effectsButtonCell = widgetWindow.addButton(
            "effects.svg",
            TimbreWidget.ICONSIZE,
            _("Effects")
        );
        effectsButtonCell.id = "effectsButtonCell";
        this.isActive["effects"] = false;

        effectsButtonCell.onclick = () => {
            _unhighlightButtons(effectsButtonCell);
            this._setActiveExclusive("effects");
            this._effects();
        };

        const filterButtonCell = widgetWindow.addButton(
            "filter.svg",
            TimbreWidget.ICONSIZE,
            _("Filter")
        );
        filterButtonCell.id = "filterButtonCell";
        this.isActive["filter"] = false;

        filterButtonCell.onclick = async () => {
            let pushedIndex = -1;
            let pushedFilterPos = -1;
            await createOrShowTab({
                button: filterButtonCell,
                tab: "filter",
                items: this.fil,
                connectionCount: 4,
                buildBlockDef: () => [
                    [0, ["filter", {}], 0, 0, [null, 3, 1, 2, null]],
                    [1, ["number", { value: -12 }], 0, 0, [0]],
                    [2, ["number", { value: 392 }], 0, 0, [0]],
                    [3, ["filtertype", { value: DEFAULTFILTERTYPE }], 0, 0, [0]]
                ],
                commitState: startIndex => {
                    pushedIndex = startIndex;
                    pushedFilterPos = this.fil.length;
                    this.fil.push(startIndex);
                    this.filterParams.push(DEFAULTFILTERTYPE, -12, 392);
                },
                rollbackState: () => this._rollbackFilterEntry(pushedIndex),
                onCreated: () => {
                    this._registerFilterState(pushedFilterPos, DEFAULTFILTERTYPE, -12, 392);
                    this._filter();
                },
                onCreatedBackground: () => {
                    this._registerFilterState(pushedFilterPos, DEFAULTFILTERTYPE, -12, 392);
                },
                onExisting: () => {
                    this._filter();
                }
            });
        };

        const DISABLED_BUTTON_COLOR = "#808080";
        const addFilterButtonCell = widgetWindow.addButton(
            "filter+.svg",
            TimbreWidget.ICONSIZE,
            _("Add filter")
        );
        addFilterButtonCell.style.backgroundColor = DISABLED_BUTTON_COLOR;

        addFilterButtonCell.onclick = () => {
            if (this.isActive["filter"] && !this._creatingBlock) {
                this._addFilter();
            }
        };

        addFilterButtonCell.onmouseover = () => {};

        addFilterButtonCell.onmouseout = () => {};

        widgetWindow.addButton("restore-button.svg", TimbreWidget.ICONSIZE, _("Undo")).onclick =
            () => {
                this._undo();
            };

        _unhighlightButtons = button => {
            addFilterButtonCell.style.backgroundColor =
                button === filterButtonCell ? platformColor.widgetButton : DISABLED_BUTTON_COLOR;
            synthButtonCell.style.backgroundColor = platformColor.widgetButton;
            oscillatorButtonCell.style.backgroundColor = platformColor.widgetButton;
            envelopeButtonCell.style.backgroundColor = platformColor.widgetButton;
            effectsButtonCell.style.backgroundColor = platformColor.widgetButton;
            filterButtonCell.style.backgroundColor = platformColor.widgetButton;
            button.style.backgroundColor = platformColor.widgetButtonSelect;
        };

        activity.textMsg(_("Click on buttons to open the timbre design tools."), 3000);
        widgetWindow.sendToCenter();
    }

    /**
     * Completes non-DOM oscillator instrument setup when block creation finishes
     * while the user is viewing another tab.
     * @private
     * @returns {void}
     */
    _initOscillatorInstrument() {
        this.synthVals["oscillator"]["type"] = this.oscParams[0] + this.oscParams[1].toString();
        this.synthVals["oscillator"]["source"] = this.oscParams[0];
        if (this.activity?.logo?.synth?.createSynth) {
            this.activity.logo.synth.createSynth(
                0,
                this.instrumentName,
                this.oscParams[0],
                this.synthVals
            );
        }
    }

    /**
     * Completes non-DOM envelope instrument setup when block creation finishes
     * while the user is viewing another tab.
     * @private
     * @returns {void}
     */
    _initEnvelopeInstrument() {
        for (let i = 0; i < 4; i++) {
            this.synthVals["envelope"][this.adsrMap[i]] = parseFloat(this.ENVs[i]) / 100;
        }
        if (this.activity?.logo?.synth?.createSynth) {
            this.activity.logo.synth.createSynth(
                0,
                this.instrumentName,
                this.synthVals["oscillator"]["source"],
                this.synthVals
            );
        }
    }

    /**
     * Registers filter preview audio state in instrumentsFilters independently
     * of panel DOM rendering.
     * @private
     * @param {number} filterIndex
     * @param {string} filterType
     * @param {number} [rolloff=-12]
     * @param {number} [frequency=392]
     * @returns {void}
     */
    _registerFilterState(filterIndex, filterType, rolloff = -12, frequency = 392) {
        if (!instrumentsFilters[0][this.instrumentName]) {
            instrumentsFilters[0][this.instrumentName] = [];
        }
        if (instrumentsFilters[0][this.instrumentName].length <= filterIndex) {
            instrumentsFilters[0][this.instrumentName].push({
                filterType,
                filterRolloff: rolloff,
                filterFrequency: frequency
            });
        }
    }

    /**
     * Removes a filter entry created by an aborted operation without disturbing
     * entries created by other sessions.
     * @private
     * @param {number} pushedIndex
     * @returns {void}
     */
    _rollbackFilterEntry(pushedIndex) {
        const idx = this.fil.lastIndexOf(pushedIndex);
        if (idx === -1) {
            return;
        }
        this.fil.splice(idx, 1);
        this.filterParams.splice(idx * 3, 3);
        const instFilters = instrumentsFilters[0][this.instrumentName];
        if (instFilters && instFilters.length > this.fil.length) {
            instFilters.splice(idx, 1);
        }
    }

    /**
     * Detaches a cancelled stack root from its flow parent and re-bridges any
     * downstream stack attached by a newer session before trashing only the
     * cancelled allocation.
     * @private
     * @param {Object} blocks
     * @param {number} startIndex
     * @param {number} [endIndex]
     * @returns {void}
     */
    _detachAndTrashCancelledStack(blocks, startIndex, endIndex = startIndex + 1) {
        if (
            !blocks ||
            !blocks.blockList ||
            startIndex < 0 ||
            startIndex >= blocks.blockList.length ||
            !blocks.blockList[startIndex]
        ) {
            return;
        }
        const allocatedEnd =
            typeof endIndex === "number" && endIndex > startIndex ? endIndex : startIndex + 1;
        const allocatedIndices = new Set();
        for (let idx = startIndex; idx < allocatedEnd; idx++) {
            if (blocks.blockList[idx]) {
                allocatedIndices.add(idx);
            }
        }
        const allocatedRoot = blocks.blockList[startIndex];
        const conns = allocatedRoot.connections;
        if (Array.isArray(conns) && conns.length >= 2) {
            const lastDock = conns.length - 1;
            const parentIdx = conns[0] ?? null;
            const nextIdx = conns[lastDock] ?? null;
            const nextIsAllocated = nextIdx !== null && allocatedIndices.has(nextIdx);
            const downstreamIdx = nextIsAllocated ? null : nextIdx;
            if (
                parentIdx !== null &&
                blocks.blockList[parentIdx] &&
                Array.isArray(blocks.blockList[parentIdx].connections)
            ) {
                const parentConns = blocks.blockList[parentIdx].connections;
                for (let k = 0; k < parentConns.length; k++) {
                    if (parentConns[k] === startIndex) {
                        parentConns[k] = downstreamIdx;
                        break;
                    }
                }
            }
            if (
                downstreamIdx !== null &&
                blocks.blockList[downstreamIdx] &&
                Array.isArray(blocks.blockList[downstreamIdx].connections)
            ) {
                blocks.blockList[downstreamIdx].connections[0] = parentIdx;
            }
            if (
                nextIsAllocated &&
                blocks.blockList[nextIdx] &&
                Array.isArray(blocks.blockList[nextIdx].connections)
            ) {
                blocks.blockList[nextIdx].connections[0] = null;
            }
            conns[0] = null;
            conns[lastDock] = null;
            if (downstreamIdx !== null && typeof blocks.adjustDocks === "function") {
                blocks.clampBlocksToCheck?.push([this.blockNo, 0]);
                blocks.adjustExpandableClampBlock?.();
                blocks.adjustDocks(this.blockNo, true);
            }
        }
        if (typeof blocks.sendStackToTrash === "function") {
            const reachable = new Set();
            const stack = [startIndex];
            while (stack.length > 0) {
                const idx = stack.pop();
                if (reachable.has(idx)) {
                    continue;
                }
                const block = blocks.blockList[idx];
                if (!block || !Array.isArray(block.connections)) {
                    continue;
                }
                reachable.add(idx);
                for (let c = 1; c < block.connections.length; c++) {
                    const child = block.connections[c];
                    if (child !== null && child !== undefined && allocatedIndices.has(child)) {
                        stack.push(child);
                    }
                }
            }
            for (let idx = startIndex; idx < allocatedEnd; idx++) {
                const allocated = blocks.blockList[idx];
                if (!allocated || allocated.trash) {
                    continue;
                }
                if (idx === startIndex || !reachable.has(idx)) {
                    blocks.sendStackToTrash(allocated, false);
                }
            }
        }
    }

    /**
     * Runs an asynchronous block-creation flow under the shared creation lock and
     * active session ID, rolling back allocated blocks and state if the session is
     * closed/reopened or an error occurs.
     * @private
     * @param {Object} options
     * @returns {Promise<boolean>} Whether creation completed in the same session.
     */
    async _runGuardedBlockCreation({
        tab,
        blockDef,
        connectionCount,
        bottomOfClamp,
        connect,
        initialDelay = 0,
        commitState,
        rollbackState,
        onComplete
    }) {
        const blocks = this.activity && this.activity.blocks;
        const sessionId = this._sessionId;
        let startIndex = -1;
        let endIndex = -1;
        let stateCommitted = false;

        this._creatingBlock = true;
        this._creatingTab = tab;

        const rollback = () => {
            if (stateCommitted && typeof rollbackState === "function") {
                rollbackState();
                stateCommitted = false;
            }
            if (startIndex >= 0) {
                this._detachAndTrashCancelledStack(
                    blocks,
                    startIndex,
                    endIndex >= 0 ? endIndex : startIndex + 1
                );
            }
            if (this.activity && typeof this.activity.refreshCanvas === "function") {
                this.activity.refreshCanvas();
            }
        };

        try {
            const loadOutcome = TimbreBlocks.loadBlocksForStartIndex(blocks, blockDef, {
                waitForFallback: false
            });
            const loadResult =
                loadOutcome && typeof loadOutcome.then === "function"
                    ? await loadOutcome
                    : loadOutcome;
            if (
                loadResult &&
                typeof loadResult.startIndex === "number" &&
                loadResult.startIndex >= 0
            ) {
                startIndex = loadResult.startIndex;
                endIndex =
                    typeof loadResult.endIndex === "number" && loadResult.endIndex > startIndex
                        ? loadResult.endIndex
                        : startIndex + 1;
            }
            if (!loadResult || !loadResult.ok || this._sessionId !== sessionId) {
                rollback();
                return false;
            }

            if (initialDelay > 0) {
                await delayExecution(initialDelay);
                if (this._sessionId !== sessionId) {
                    rollback();
                    return false;
                }
            }

            if (typeof commitState === "function") {
                commitState(startIndex);
                stateCommitted = true;
            }

            await delayExecution(500);
            if (this._sessionId !== sessionId) {
                rollback();
                return false;
            }

            if (typeof connect === "function") {
                await connect(startIndex);
            } else {
                await this.blockConnection(connectionCount, bottomOfClamp, startIndex);
            }
            if (this._sessionId !== sessionId) {
                rollback();
                return false;
            }

            if (typeof onComplete === "function") {
                onComplete();
            }
            return true;
        } catch (error) {
            if (
                startIndex < 0 &&
                error &&
                error.loadResult &&
                typeof error.loadResult.startIndex === "number" &&
                error.loadResult.startIndex >= 0
            ) {
                startIndex = error.loadResult.startIndex;
                endIndex =
                    typeof error.loadResult.endIndex === "number" &&
                    error.loadResult.endIndex > startIndex
                        ? error.loadResult.endIndex
                        : startIndex + 1;
            }
            rollback();
            throw error;
        } finally {
            if (this._sessionId === sessionId) {
                this._creatingBlock = false;
                this._creatingTab = null;
            }
        }
    }
}

if (typeof module !== "undefined" && module.exports && typeof require !== "undefined") {
    if (typeof TimbreState === "undefined") {
        global.TimbreState = require("./TimbreState.js");
    }
    if (typeof TimbrePanels === "undefined") {
        global.TimbrePanels = require("./TimbrePanels.js");
    }
    if (typeof TimbreAudio === "undefined") {
        global.TimbreAudio = require("./TimbreAudio.js");
    }
    if (typeof TimbreBlocks === "undefined") {
        global.TimbreBlocks = require("./TimbreBlocks.js");
    }
}
TimbreWidget.installModules();

if (typeof window !== "undefined") {
    window.TimbreWidget = TimbreWidget;
}

if (typeof module !== "undefined") {
    module.exports = TimbreWidget;
}
