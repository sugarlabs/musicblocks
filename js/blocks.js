// Copyright (c) 2014-21 Walter Bender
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
   global docById, define,

    BACKWARDCOMPATIBILITYDICT, DEFAULTACCIDENTAL,
    DEFAULTBLOCKSCALE, DEFAULTDRUM, DEFAULTEFFECT, DEFAULTFILTER, DRUMNAMES,
    DEFAULTFILTERTYPE, DEFAULTINTERVAL, DEFAULTINVERT, DEFAULTMODE,
    DEFAULTNOISE, DEFAULTOSCILLATORTYPE, DEFAULTTEMPERAMENT,
    DEFAULTVOICE, NATURAL, NUMBERBLOCKDEFAULT,
    STANDARDBLOCKHEIGHT, STRINGLEN, TEXTWIDTH,
    WESTERN2EISOLFEGENAMES, addTemperamentToDictionary,
   Block, ConnectionValidator, createjs, delayExecution, DEFAULTCHORD,
   deleteTemperamentFromList, getDrumSynthName, getNoiseName,
   getNoiseSynthName, getTemperamentKeys, getTemperamentsList, getTextWidth,
   getVoiceSynthName, i18nSolfege, last, MathUtility, mixedNumber,
   piemenuBlockContext, prepareMacroExports, ProtoBlock,
    splitScaleDegree, splitSolfege, updateTemperaments,
    docById, define, deepClone, pubsub,
    MINIMUMDOCKDISTANCE, LONGSTACK, SPATIAL_GRID_CELL_SIZE,
    CAMERAVALUE, VIDEOVALUE, setupBlockDragController,
    announceToScreenReader, MUSICALMODES, getSavedCustomModes,
    isUnsafeObjectKey, PITCH_COLLECTIONS, PITCH_COLLECTION_ALIASES,
    setCustomChord, CHORDVALUES, normalizeBoxName
*/

/* global showZoomOverlay, ManagedTimer */

/*
   Global locations
   - js/activity.js
        createjs
   - js/block-constants.js
        MINIMUMDOCKDISTANCE, LONGSTACK, SPATIAL_GRID_CELL_SIZE,
        CAMERAVALUE, VIDEOVALUE
   - js/block.js
        Block
   - js/activity/block-drag-controller.js
        setupBlockDragController
   - js/connection-validator.js
        ConnectionValidator
   - js/piemenu-block-context.js
        piemenuBlockContext
   - js/protoblocks.js
        ProtoBlock
   - js/utils/mathutils.js
        MathUtility
   - js/utils/utils.js
        _, last, mixedNumber, prepareMacroExports,
        getTextWidth, delayExecution, deepClone
   - js/utils/musicutils.js
        addTemperamentToDictionary,
        getDrumSynthName, getNoiseName, getNoiseSynthName,
        getTemperamentKeys, getTemperamentsList, getVoiceSynthName, i18nSolfege,
        splitScaleDegree, splitSolfege, updateTemperaments,
        MUSICALMODES, getSavedCustomModes, setCustomChord
   - js/utils/musicutils-constants.js
        PITCH_COLLECTIONS, PITCH_COLLECTION_ALIASES
   - js/utils/utils-logic.js
        isUnsafeObjectKey
   - js/blocks/BoxesBlocks.js
        normalizeBoxName
*/
// Constants moved to js/block-constants.js

const ACTION_NAME_SLOTS = {
    action: 1,
    do: 1,
    stack: 1,
    calc: 1,
    doArg: 1,
    calcArg: 1,
    listen: 2,
    onbeatdo: 2,
    offbeatdo: 1,
    everybeatdo: 1,
    everybeatdonew: 1
};

/**
 * Blocks holds the list of blocks and most of the block-associated
 * methods, since most block manipulations are inter-block.
 */

/**
 * The class for managing the collection of blocks
 * @public
 * @returns {void}
 */

/**
 * Maximum number of highlight transitions retained while the batched highlight
 * queue is being drained. One block is lit per animation frame, so this bounds how
 * far the highlight can trail the run queue: 24 transitions is at most 12 pending
 * highlights, about a fifth of a second at 60fps. Bursts stay intact; a program
 * that sustained more than one highlight per frame would drift without this.
 */
const MAXPENDINGHIGHLIGHTS = 24;
const MAX_VIEWPORT_GRID_CELLS = 4096;

const isSafeViewportGridRange = (minX, minY, maxX, maxY) => {
    if (
        !Number.isSafeInteger(minX) ||
        !Number.isSafeInteger(minY) ||
        !Number.isSafeInteger(maxX) ||
        !Number.isSafeInteger(maxY)
    ) {
        return false;
    }

    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    return width > 0 && height > 0 && width * height <= MAX_VIEWPORT_GRID_CELLS;
};

/**
 * Maximum number of unrendered transitions retained for any single block. A block
 * that flashes repeatedly between two frames would otherwise strobe for as many
 * frames as it has pending states, and hold up everything queued behind it. Two
 * keeps the imminent state plus one more, so the flash is still drawn once.
 */
const MAXPENDINGPERBLOCK = 2;

const CLAMP_REPAIR_BLOCKS = new Set([
    "accidental",
    "arpeggio",
    "articulation",
    "backward",
    "chorus",
    "crescendo",
    "decrescendo",
    "definemode",
    "dis",
    "drift",
    "duplicatenotes",
    "harmonic2",
    "interval",
    "invert1",
    "fill",
    "flat",
    "hollowline",
    "mapdrum",
    "multiplybeatfactor",
    "neighbor2",
    "note",
    "newnote",
    "newslur",
    "newstaccato",
    "newswing",
    "newswing2",
    "osctime",
    "phaser",
    "pluck",
    "ratiointerval",
    "rhythmicdot",
    "rhythmicdot2",
    "semitoneinterval",
    "setbpm",
    "setdrum",
    "setnotevolume2",
    "setratio",
    "setscalartransposition",
    "setsynthvolume2",
    "settimbre",
    "settransposition",
    "setvoice",
    "sharp",
    "skipnotes",
    "slur",
    "staccato",
    "swing",
    "switch",
    "tie",
    "tremolo",
    "tuplet2",
    "vibrato"
]);
const LEGACY_NOTE_BLOCKS = new Set(["note", "slur", "staccato", "swing"]);
/** Blocks whose saved value the loader reads without checking that it is there. */
const SAVED_VALUE_BLOCKS = new Set([
    "nameddo",
    "namedcalc",
    "nameddoArg",
    "namedcalcArg",
    "outputtools"
]);

const getBlockNameFromRow = blkData => {
    if (!Array.isArray(blkData)) {
        return null;
    }
    return typeof blkData[1] === "object" && blkData[1] !== null ? blkData[1][0] : blkData[1];
};

class Blocks {
    /**
     * Returns true when a serialized row matches the deprecated playback queue format
     * found in legacy Turtle Blocks (.tb) files (e.g. `[94, 2, [0, "penup"]]`).
     *
     * @param {*} entry - Serialized project row.
     * @returns {boolean} True if entry is a deprecated playback queue record.
     */
    static isPlaybackQueueEntry(entry) {
        return (
            Array.isArray(entry) &&
            entry.length >= 3 &&
            typeof entry[1] === "number" &&
            Array.isArray(entry[2])
        );
    }

    /**
     * Returns true only for explicitly supported trailing legacy metadata rows
     * (`_saved_font_scale` with a non-object scalar connections slot, or `turtle`
     * with a numeric heading in that slot).
     *
     * @param {*} entry - Serialized project row.
     * @returns {boolean} True if entry is a supported legacy metadata record.
     */
    static isLegacyMetadataEntry(entry) {
        if (!Array.isArray(entry) || entry.length < 5) {
            return false;
        }
        const name = Array.isArray(entry[1]) ? entry[1][0] : entry[1];
        const connections = entry[4];
        if (typeof connections === "object" && connections !== null) {
            return false;
        }
        // Turtle Blocks saves a turtle row (heading at index 4) and a font scale row.
        if (name === "turtle") {
            return typeof connections === "number";
        }
        return name === "_saved_font_scale";
    }

    /**
     * Checks for block rows that `_loadNewBlocksNow()` cannot load due to
     * truncated connection arrays.
     *
     * @param {Array} blockObjs - Retained block tuples with array connections.
     * @returns {{ blockIndex: number, blockData: Array, name: string }|null}
     */
    static findIncompleteLegacyRecord(blockObjs) {
        if (!Array.isArray(blockObjs)) {
            return null;
        }
        for (let b = 0; b < blockObjs.length; b++) {
            const blkData = blockObjs[b];
            const connections = blkData && blkData[4];
            if (!Array.isArray(connections)) {
                continue;
            }
            const name = getBlockNameFromRow(blkData);
            if (CLAMP_REPAIR_BLOCKS.has(name) && connections.length < 2) {
                return { blockIndex: b, blockData: blkData, name };
            }
            if (LEGACY_NOTE_BLOCKS.has(name) && connections.length < 3) {
                return { blockIndex: b, blockData: blkData, name };
            }
            // The loader reads an action's name (1) and the flow inside it (2),
            // and an old hat block's name.
            if (
                (name === "action" && connections.length < 3) ||
                (name === "hat" && connections.length < 2)
            ) {
                return { blockIndex: b, blockData: blkData, name };
            }
        }
        return null;
    }

    /**
     * Checks for block rows that `_loadNewBlocksNow()` cannot load because they
     * have no name, or no saved value where the loader needs one. Expects rows
     * with complete connection arrays that are in range.
     *
     * @param {Array} blockObjs - Retained block tuples with array connections.
     * @returns {boolean} True if there is such a row.
     */
    static hasUnnamedRecord(blockObjs) {
        const lacksValue = block =>
            Array.isArray(block) && (block[1] === null || block[1] === undefined);
        return blockObjs.some(({ 1: block, 4: connections }) => {
            // A name is a string, or the first item of a list or an indexed object.
            if (
                typeof block === "object" &&
                !(Array.isArray(block) ? block.length > 0 : block?.[1] !== undefined)
            ) {
                return true;
            }
            const name = Array.isArray(block) ? block[0] : block;
            if (name === "action" || name === "hat") {
                // An action is named by the block in its first slot.
                return connections[1] !== null && lacksValue(blockObjs[connections[1]][1]);
            }
            return SAVED_VALUE_BLOCKS.has(name) && lacksValue(block);
        });
    }

    /**
     * Returns the set of block indices whose parent pointer (`connections[0]`)
     * will be overwritten by `_loadNewBlocksNow()`'s clamp/note/action repairs.
     *
     * @param {Array} blockObjs - Retained block tuples with array connections.
     * @returns {Set<number>} Indices of blocks with repairable parent pointers.
     */
    static getRepairedParentIndices(blockObjs) {
        return new Set(Blocks.getRepairedParents(blockObjs).keys());
    }

    /**
     * Maps each block whose parent pointer `_loadNewBlocksNow()` overwrites to
     * the block that ends up above it. The repair puts a new hidden, divide or
     * vspace block in between, so that is the repairing block's index.
     *
     * @param {Array} blockObjs - Retained block tuples with array connections.
     * @returns {Map<number, number>} Repaired block index to its new ancestor.
     */
    static getRepairedParents(blockObjs) {
        const repaired = new Map();
        if (!Array.isArray(blockObjs)) {
            return repaired;
        }
        const isInRange = idx => Number.isInteger(idx) && idx >= 0 && idx < blockObjs.length;

        for (let b = 0; b < blockObjs.length; b++) {
            const blkData = blockObjs[b];
            const connections = blkData && blkData[4];
            if (!Array.isArray(connections)) {
                continue;
            }
            const name = getBlockNameFromRow(blkData);
            if (CLAMP_REPAIR_BLOCKS.has(name) && connections.length >= 2) {
                const nextBlock = connections[connections.length - 1];
                if (
                    isInRange(nextBlock) &&
                    getBlockNameFromRow(blockObjs[nextBlock]) !== "hidden"
                ) {
                    repaired.set(nextBlock, b);
                }
            }
            if (LEGACY_NOTE_BLOCKS.has(name) && connections.length >= 3) {
                if (isInRange(connections[2])) {
                    repaired.set(connections[2], b);
                }
                if (isInRange(connections[1])) {
                    repaired.set(connections[1], b);
                }
            }
            if (name === "action" && connections.length >= 3) {
                const nextBlock = connections[2];
                if (
                    isInRange(nextBlock) &&
                    getBlockNameFromRow(blockObjs[nextBlock]) !== "hidden"
                ) {
                    repaired.set(nextBlock, b);
                }
            }
        }
        return repaired;
    }

    /**
     * Checks whether any retained block has a non-null dock target that is not
     * a valid integer index in [0, blockObjs.length).
     *
     * @param {Array} blockObjs - Block tuples to inspect.
     * @param {Object} [options] - Optional behavior flags.
     * @param {boolean} [options.ignoreRepairedParents=false] - Skip dock 0 on
     *   blocks whose parent pointer will be overwritten during loader repair.
     * @returns {{ blockIndex: number, blockData: Array, connId: * }|null}
     */
    static findOutOfRangeConnection(blockObjs, options = {}) {
        if (!Array.isArray(blockObjs)) {
            return null;
        }
        const ignoreRepaired = options.ignoreRepairedParents
            ? Blocks.getRepairedParentIndices(blockObjs)
            : null;
        for (let b = 0; b < blockObjs.length; b++) {
            const blkData = blockObjs[b];
            const connections = blkData && blkData[4];
            if (!Array.isArray(connections)) {
                continue;
            }
            for (let c = 0; c < connections.length; c++) {
                if (c === 0 && ignoreRepaired && ignoreRepaired.has(b)) {
                    continue;
                }
                const connId = connections[c];
                if (connId === null || connId === undefined) {
                    continue;
                }
                if (!Number.isInteger(connId) || connId < 0 || connId >= blockObjs.length) {
                    return { blockIndex: b, blockData: blkData, connId };
                }
            }
        }
        return null;
    }

    /**
     * Checks whether `loadNewBlocks()` would accept a parsed project, so that
     * callers can check it before they clear the workspace. Trailing playback
     * queue and legacy metadata rows are ignored, as the loader removes them.
     *
     * @param {*} data - Parsed project payload.
     * @returns {boolean} True if the loader would accept the project.
     */
    static isLoadable(data) {
        if (!Array.isArray(data) || !data.every(Array.isArray)) {
            return false;
        }
        if (data.length === 0) {
            return true;
        }

        let end = data.findIndex(Blocks.isPlaybackQueueEntry);
        if (end === -1) {
            end = data.length;
        } else if (
            !data
                .slice(end)
                .every(row => Blocks.isPlaybackQueueEntry(row) || Blocks.isLegacyMetadataEntry(row))
        ) {
            return false;
        }
        while (end > 0 && Blocks.isLegacyMetadataEntry(data[end - 1])) {
            end--;
        }

        const blockObjs = data.slice(0, end);
        return (
            blockObjs.length > 0 &&
            blockObjs.every(row => Array.isArray(row[4])) &&
            Blocks.findIncompleteLegacyRecord(blockObjs) === null &&
            Blocks.findOutOfRangeConnection(blockObjs, { ignoreRepairedParents: true }) === null &&
            !Blocks.hasUnnamedRecord(blockObjs) &&
            !Blocks.hasCycle(blockObjs, { ignoreRepairedParents: true })
        );
    }

    /**
     * Checks serialized block data for circular connections (self-loops or multi-block cycles)
     * across both child docks (index >= 1) and parent docks (index 0).
     *
     * @param {Array} blockObjs - Array of block tuples to inspect.
     * @param {Object} [options] - Optional behavior flags.
     * @param {boolean} [options.ignoreRepairedParents=false] - For blocks whose
     *   parent pointer will be overwritten during loader repair, follow the
     *   parent the repair gives them instead of dock 0.
     * @returns {boolean} True if a circular connection is detected.
     */
    static hasCycle(blockObjs, options = {}) {
        if (!Array.isArray(blockObjs) || blockObjs.length === 0) {
            return false;
        }
        const repairedParents = options.ignoreRepairedParents
            ? Blocks.getRepairedParents(blockObjs)
            : null;
        const adj = new Map();
        const parentOf = new Map();
        for (let b = 0; b < blockObjs.length; b++) {
            const blkData = blockObjs[b];
            if (!Array.isArray(blkData)) {
                continue;
            }
            const id = blkData[0];
            const connections = blkData[4] && typeof blkData[4] === "object" ? blkData[4] : [];

            // Self-loop check: reject if any dock points to the block itself.
            for (let c = 0; c < connections.length; c++) {
                if (connections[c] === id) {
                    return true;
                }
            }

            // Record parent back-pointer (dock 0) for parent-cycle detection,
            // by array position as the loader reads connections. A block the
            // repair re-parents gets the repairing block above it.
            const parentId =
                repairedParents && repairedParents.has(b) ? repairedParents.get(b) : connections[0];
            if (parentId !== null && parentId !== undefined) {
                parentOf.set(b, parentId);
            }

            // Build directed adjacency from child docks only (index >= 1).
            // Dock 0 is checked separately below so normal parent-child trees
            // do not produce false cycles.
            const children = [];
            for (let c = 1; c < connections.length; c++) {
                const connId = connections[c];
                if (connId !== null && connId !== undefined) {
                    children.push(connId);
                }
            }
            adj.set(id, children);
        }

        // Check for multi-block cycles along parent dock 0.
        const parentVisited = new Set();
        for (const startId of parentOf.keys()) {
            if (parentVisited.has(startId)) {
                continue;
            }
            const chain = new Set();
            let curr = startId;
            while (curr !== undefined && !parentVisited.has(curr)) {
                chain.add(curr);
                const next = parentOf.get(curr);
                if (next === undefined) {
                    break;
                }
                if (chain.has(next)) {
                    return true;
                }
                curr = next;
            }
            for (const seen of chain) {
                parentVisited.add(seen);
            }
        }

        const visited = new Set();
        const activeStack = new Set();

        for (let b = 0; b < blockObjs.length; b++) {
            if (!Array.isArray(blockObjs[b])) {
                continue;
            }
            const startId = blockObjs[b][0];
            if (visited.has(startId)) {
                continue;
            }

            // Stack stores tuple: [nodeId, neighborIndex]
            const stack = [[startId, 0]];
            visited.add(startId);
            activeStack.add(startId);

            while (stack.length > 0) {
                const top = stack[stack.length - 1];
                const nodeId = top[0];
                const neighborIndex = top[1];
                const neighbors = adj.get(nodeId) || [];

                if (neighborIndex < neighbors.length) {
                    top[1]++;
                    const neighborId = neighbors[neighborIndex];

                    if (activeStack.has(neighborId)) {
                        return true;
                    }

                    if (!visited.has(neighborId)) {
                        visited.add(neighborId);
                        activeStack.add(neighborId);
                        stack.push([neighborId, 0]);
                    }
                } else {
                    activeStack.delete(nodeId);
                    stack.pop();
                }
            }
        }
        return false;
    }

    constructor(activityOrDeps) {
        // Build dependencies container
        const isExplicitDeps =
            activityOrDeps &&
            activityOrDeps.storage &&
            activityOrDeps.turtles &&
            activityOrDeps.tick;

        if (isExplicitDeps) {
            this.deps = activityOrDeps;
            // Build a shim for activity facade to maintain backward compatibility
            // for any internal references that still use this.activity
            const deps = this.deps;
            this.activity = {
                storage: deps.storage,
                trashcan: deps.trashcan,
                turtles: deps.turtles,
                boundary: deps.boundary,
                get macroDict() {
                    return deps.macroDict;
                },
                get palettes() {
                    return deps.palettes;
                },
                get logo() {
                    return deps.logo;
                },
                blocksContainer: deps.blocksContainer,
                canvas: deps.canvas,
                get turtleBlocksScale() {
                    return deps.turtleBlocksScale;
                },
                refreshCanvas: () => deps.refreshCanvas(),
                errorMsg: (msg, blk) => deps.errorMsg(msg, blk),
                setSelectionMode: selection => deps.setSelectionMode(selection),
                stopLoadAnimation: () => deps.stopLoadAnimation(),
                setHomeContainers: val => deps.setHomeContainers(val),
                __tick: () => deps.tick(),
                blocks: this
            };
        } else {
            this.activity = activityOrDeps;
            // Create a deps view over the activity object
            const activity = this.activity;
            this.deps = {
                storage: activity.storage,
                trashcan: activity.trashcan,
                turtles: activity.turtles,
                boundary: activity.boundary,
                get macroDict() {
                    return activity.macroDict;
                },
                get palettes() {
                    return activity.palettes;
                },
                get logo() {
                    return activity.logo;
                },
                blocksContainer: activity.blocksContainer,
                canvas: activity.canvas,
                get turtleBlocksScale() {
                    return activity.turtleBlocksScale;
                },
                refreshCanvas: () => activity.refreshCanvas(),
                errorMsg: (msg, blk) => activity.errorMsg(msg, blk),
                setSelectionMode: selection => activity.setSelectionMode(selection),
                stopLoadAnimation: () => activity.stopLoadAnimation(),
                setHomeContainers: val => activity.setHomeContainers(val),
                tick: () => activity.__tick()
            };
        }

        this.storage = this.deps.storage;
        this.trashcan = this.deps.trashcan;
        this.turtles = this.deps.turtles;
        this.boundary = this.deps.boundary;

        // Use getters for dependencies that may be initialized after Blocks
        Object.defineProperty(this, "macroDict", {
            get: () => this.deps.macroDict,
            configurable: true,
            enumerable: true
        });
        Object.defineProperty(this, "palettes", {
            get: () => this.deps.palettes,
            configurable: true,
            enumerable: true
        });
        Object.defineProperty(this, "logo", {
            get: () => this.deps.logo,
            configurable: true,
            enumerable: true
        });

        /** Did the user right click? */
        this.stageClick = false;

        /** We keep a list of stacks in the trash. */
        this.trashStacks = [];
        this.actionHistory = [];
        this.redoActionHistory = [];
        this.isUndoingOrRedoing = false;
        /** We keep a list of previews of stacks in the trash. */
        this.trashPreviews = {};
        /** We keep the pre-trash workspace positions of blocks in the trash. */
        this.trashPositions = {};

        /** When true, checkBounds() calls are suppressed until
         *  _endDeferCheckBounds() runs one final check. */
        this._deferCheckBounds = false;

        /** We keep a dictionary for the proto blocks, */
        this.protoBlockDict = Object.create(null);
        /** and a list of the blocks we create. */
        this.blockList = [];

        this.blockArt = {};
        this.blockCollapseArt = {};

        /** Track the time with mouse down. */
        this.mouseDownTime = 0;
        this.longPressTimeout = null;
        if (typeof ManagedTimer !== "undefined") {
            this._timerManager = new ManagedTimer();
        } else if (typeof require !== "undefined") {
            try {
                const ManagedTimerCtor = require("./utils/ManagedTimer");
                this._timerManager = new ManagedTimerCtor();
            } catch (e) {
                this._timerManager = null;
            }
        } else {
            this._timerManager = null;
        }

        this.setTimeout = (callback, delay) => {
            if (this._timerManager !== null) {
                return this._timerManager.setTimeout(callback, delay);
            }
            return setTimeout(callback, delay);
        };

        this.clearTimeout = id => {
            if (id === null || id === undefined) {
                return false;
            }
            if (this._timerManager !== null) {
                return this._timerManager.clearTimeout(id);
            }
            clearTimeout(id);
            return true;
        };

        this.clearLongPressTimeout = () => {
            if (this.longPressTimeout !== null) {
                this.clearTimeout(this.longPressTimeout);
                this.longPressTimeout = null;
            }
        };

        /** Paste offset is used to ensure pasted blocks don't overlap. */
        this.pasteDx = 0;
        this.pasteDy = 0;

        /** What did we select? */
        this.selectedStack = null;
        /** and a copy of the selected stack for pasting. */
        this.selectedBlocksObj = null;

        /**
         * If we somehow have a malformed block database (for example,
         * from importing a corrupted datafile, we need to avoid infinite
         * loops while crawling the block list.
         */
        this._loopCounter = 0;
        this._sizeCounter = 0;
        this._searchCounter = 0;

        /** Which block, if any, is highlighted? */
        this.highlightedBlock = null;

        /** Highlight transitions that have not been rendered yet, in the order they
         * were requested. Each entry is { blk, state } with state true = highlighted.
         * A single ordered queue, rather than one queue per block, is what keeps two
         * blocks from ever being lit at the same time. */
        this._highlightQueue = [];
        /** Which block is currently drawn highlighted, as opposed to which block the
         * run queue has most recently asked for. */
        this._renderedHighlight = null;
        /** Is a flush of the highlight queue already scheduled for the next frame? */
        this._highlightScheduled = false;
        /** Which block, if any, is active? */
        this.activeBlock = null;
        /** Are the blocks visible? */
        this.visible = true;
        /** The group of blocks being dragged or moved together */
        this.dragGroup = [];
        /** The blocks at the tops of stacks */
        this.stackList = [];
        /** The blocks that need expanding */
        this._expandablesList = [];
        /** Number of blocks to load */
        this._loadCounter = 0;
        /**
         * loadNewBlocks() is not re-entrant: it tracks the in-progress load
         * on _loadCounter/_adjustTheseStacks/_adjustTheseDocks below, shared
         * instance state. A second call made while one is still chunking
         * through blocks would otherwise reset that state out from under the
         * first (issue #8392), so calls are queued and run one at a time.
         */
        this._loadQueue = [];
        this._loadInProgress = false;
        /** Callbacks waiting for the load queue to drain, see runAfterLoad(). */
        this._afterLoadCallbacks = new Set();
        /** Optional failure callbacks paired with runAfterLoad() callbacks. */
        this._afterLoadFailureCallbacks = new Map();
        /**
         * Set while the most recent loadNewBlocks() attempt ended in a
         * chunk-processing failure and cleared at the start of the next
         * attempt. blockList can be left holding only a truncated prefix of
         * the failed project while this is true, so callers like autosave
         * (js/activity/idle-watcher.js) must not persist it over a good
         * saved session (issue #8855).
         */
        this._lastLoadFailed = false;
        /**
         * Bumped once per load attempt (see _loadNewBlocksNow). Every block
         * created during a load is tagged with the value active at the time,
         * so a completion callback that lands after its own load has already
         * been abandoned (queue advanced past it on failure) can recognize
         * itself as stale and skip touching the next load's _loadCounter.
         *
         * This is distinct from the per-request token below: it only
         * changes once a request actually starts running, while a caller
         * outside this class needs to know which request is *its own* the
         * moment it calls loadNewBlocks(), even if that request is still
         * sitting in _loadQueue behind an unrelated one.
         */
        this._activeLoadGeneration = 0;
        /**
         * Bumped once per loadNewBlocks() call, whether it runs immediately
         * or is queued (see loadNewBlocks() below), and returned to the
         * caller. A caller that needs to know when *its own* request
         * finishes or fails — not some other, unrelated request that
         * happens to run before or after it — passes this token back in and
         * filters "finishedLoading"/"loadFailed" events by it, since
         * _activeLoadGeneration alone can't tell a still-queued request
         * apart from whatever else is currently running (issue #8855).
         */
        this._nextLoadToken = 0;
        /** The loadToken of whichever load is currently running, if any — see _loadNewBlocksNow. */
        this._activeLoadToken = null;
        /**
         * Index of the first block the running load adds, so a listener of "finishedLoading"
         * can find the stack that load made even if other blocks were added meanwhile.
         */
        this._activeLoadFirstBlock = null;
        /**
         * Unsupported block names encountered during active load session.
         * Used to notify the user upon load completion.
         */
        this._unsupportedBlocksInCurrentLoad = new Set();
        // The custom chord from before the current load, kept so a failed
        // load can put it back. See _restoreCustomChord().
        this._chordBeforeLoad = null;
        /**
         * Stacks of blocks that need adjusting as blocks are repositioned
         * due to expanding and contracting or insertion into the flow.
         */
        this._adjustTheseDocks = [];
        /** Blocks that need collapsing after load. */
        this.blocksToCollapse = [];
        /** Arg blocks that need expanding after load. */
        this._checkTwoArgBlocks = [];
        /** Arg clamp blocks that need expanding after load. */
        this._checkArgClampBlocks = [];
        /** Clamp blocks that need expanding after load. */
        this.clampBlocksToCheck = [];
        /** Blocks that don't run when clicked. */
        this.noRunBlocks = [];

        this._homeButtonContainers = [];
        this.blockScale = DEFAULTBLOCKSCALE;

        /**
         * Deferred checkBounds batching state.
         * When _deferCheckBoundsCount > 0, checkBounds calls are suppressed
         * and _checkBoundsPending is set to true. When the count returns to 0,
         * a single checkBounds call is made if any were pending.
         * This eliminates O(N×M) overhead where N = blocks in stack,
         * M = total blocks, during recursive layout operations like adjustDocks.
         */
        this._deferCheckBoundsCount = 0;
        this._checkBoundsPending = false;

        /** We need to know if we are processing a copy or save stack command. */
        this.inLongPress = false;
        this.customTemperamentDefined = false;

        // Flag to track a block's movement to avoid drag-to-select functionality while moving a block
        this.isBlockMoving = false;

        this.selectionModeOn = false;

        this.selectedBlocks = [];

        // --- Performance: drag interaction optimizations ---
        // rAF-debounced checkBounds to avoid O(n) iteration on every block move
        this._checkBoundsScheduled = false;
        // Cached drag group computed once on mousedown, reused during pressmove
        this._cachedDragGroup = null;
        // Blocks in the active drag group are exempt from viewport culling
        // during the drag to avoid "pop-in" when off-screen siblings are
        // dragged into view. Cleared on pressup/mouseout.
        this._dragActiveGroup = null;
        // Cached top-block map for moveAllBlocksExcept edge-scroll
        this._topBlockCache = null;
        // Throttle timestamp for edge-scroll calls
        this._lastEdgeScrollTime = 0;

        this._getWorkspaceViewport = () => {
            const { canvas, blocksContainer, stage, turtleBlocksScale } = this.activity;
            if (
                !canvas ||
                !canvas.width ||
                !canvas.height ||
                !blocksContainer ||
                typeof blocksContainer.x !== "number" ||
                typeof blocksContainer.y !== "number"
            ) {
                return null;
            }

            const stageScaleX = stage?.scaleX || turtleBlocksScale || 1;
            const stageScaleY = stage?.scaleY || turtleBlocksScale || 1;
            const containerScaleX = blocksContainer.scaleX || 1;
            const containerScaleY = blocksContainer.scaleY || 1;
            const scaleX = stageScaleX * containerScaleX;
            const scaleY = stageScaleY * containerScaleY;
            if (scaleX <= 0 || scaleY <= 0) {
                return null;
            }

            const left = -blocksContainer.x / containerScaleX;
            const top = -blocksContainer.y / containerScaleY;
            return {
                left,
                top,
                right: left + canvas.width / scaleX,
                bottom: top + canvas.height / scaleY
            };
        };

        this._getBlockBounds = block => {
            const scaleX = Math.abs(block.container.scaleX || 1);
            const scaleY = Math.abs(block.container.scaleY || 1);
            return {
                left: block.container.x,
                top: block.container.y,
                right: block.container.x + block.width * scaleX,
                bottom: block.container.y + block.height * scaleY
            };
        };

        this._getViewportHomeBounds = () => {
            if (!this._viewportHomeBoundsDirty) {
                return this._viewportHomeBounds;
            }

            let homeBounds = null;
            for (const block of this.blockList) {
                if (
                    !block ||
                    block.trash ||
                    block.inCollapsed ||
                    !block.container ||
                    !block.width ||
                    !block.height
                ) {
                    continue;
                }

                const bounds = this._getHomeIndicatorBounds(block);
                if (!homeBounds) {
                    homeBounds = { ...bounds };
                    continue;
                }
                homeBounds.left = Math.min(homeBounds.left, bounds.left);
                homeBounds.top = Math.min(homeBounds.top, bounds.top);
                homeBounds.right = Math.max(homeBounds.right, bounds.right);
                homeBounds.bottom = Math.max(homeBounds.bottom, bounds.bottom);
            }

            this._viewportHomeBounds = homeBounds;
            this._viewportHomeBoundsDirty = false;
            return homeBounds;
        };

        this._getHomeIndicatorBounds = block => {
            const bitmap = block.collapsed && block.collapseBlockBitmap;
            const bitmapBounds =
                bitmap && typeof bitmap.getBounds === "function" ? bitmap.getBounds() : null;
            if (!bitmapBounds || !bitmapBounds.width || !bitmapBounds.height) {
                return this._getBlockBounds(block);
            }

            const containerScaleX = Math.abs(block.container.scaleX || 1);
            const containerScaleY = Math.abs(block.container.scaleY || 1);
            const bitmapScaleX = Math.abs(bitmap.scaleX || bitmap.scale || 1);
            const bitmapScaleY = Math.abs(bitmap.scaleY || bitmap.scale || 1);
            const left =
                block.container.x +
                (bitmap.x || 0) * containerScaleX +
                (bitmapBounds.x || 0) * containerScaleX * bitmapScaleX;
            const top =
                block.container.y +
                (bitmap.y || 0) * containerScaleY +
                (bitmapBounds.y || 0) * containerScaleY * bitmapScaleY;

            return {
                left,
                top,
                right: left + bitmapBounds.width * containerScaleX * bitmapScaleX,
                bottom: top + bitmapBounds.height * containerScaleY * bitmapScaleY
            };
        };

        // --- Performance: spatial grid for O(1) nearest-dock lookup ---
        // Maps "cellX,cellY" -> Set of block indices in that cell
        this._spatialGrid = new Map();
        // Tracks each block's current grid cell to avoid redundant updates
        this._blockGridCell = new Map();
        this._viewportGrid = new Map();
        this._blockViewportCells = new Map();
        this._viewportAlwaysVisible = new Set();
        this._viewportFallback = new Set();
        this._viewportVisibleBlocks = new Set();
        this._viewportCullingInitialized = false;
        this._viewportHomeBounds = null;
        this._viewportHomeBoundsDirty = true;

        /**
         * We stage deletion of prototype action blocks on the palette so
         * as to avoid palette refresh race conditions.
         */
        this.deleteActionTimeout = 0;

        /**
         * Returns the long press status
         * @public
         * @returns this.inLongPress
         */
        this.getLongPressStatus = () => {
            return this.inLongPress;
        };

        /**
         * Sets long press status to false
         * @public
         * @returns {void}
         */
        this.clearLongPress = () => {
            this.inLongPress = false;
        };

        /**
         * Removes a block index from every spatial-grid cell it currently
         * occupies, per _blockGridCell. Leaves the _blockGridCell entry
         * itself untouched; callers that are relocating the block overwrite
         * it with the new cells right after, callers that are removing the
         * block for good (e.g. disposeBlock) delete it explicitly.
         * @param {number} idx - Block index, already normalized to a number
         * @returns {void}
         */
        this._removeFromSpatialGrid = idx => {
            const oldKeys = this._blockGridCell.get(idx);
            if (!oldKeys) return;
            for (const oldKey of oldKeys) {
                const oldSet = this._spatialGrid.get(oldKey);
                if (oldSet) {
                    oldSet.delete(idx);
                    if (oldSet.size === 0) this._spatialGrid.delete(oldKey);
                }
            }
        };

        this._updateViewportGrid = blkIdx => {
            this._viewportHomeBoundsDirty = true;
            const idx = Number(blkIdx);
            const block = this.blockList[idx];
            if (!block) return;

            const oldKeys = this._blockViewportCells.get(idx);
            if (oldKeys) {
                for (const key of oldKeys) {
                    const cell = this._viewportGrid.get(key);
                    if (cell) {
                        cell.delete(idx);
                        if (cell.size === 0) this._viewportGrid.delete(key);
                    }
                }
            }

            this._viewportFallback.delete(idx);
            this._viewportAlwaysVisible.delete(idx);
            if (block.trash || !block.container) {
                this._blockViewportCells.delete(idx);
                this._viewportVisibleBlocks.delete(idx);
                return;
            }

            if (block._viewportVisible === false) {
                this._viewportVisibleBlocks.delete(idx);
            } else {
                this._viewportVisibleBlocks.add(idx);
            }
            if (!block.width || !block.height) {
                this._blockViewportCells.delete(idx);
                this._viewportAlwaysVisible.add(idx);
                return;
            }

            const left = Math.floor(block.container.x / SPATIAL_GRID_CELL_SIZE);
            const top = Math.floor(block.container.y / SPATIAL_GRID_CELL_SIZE);
            const right = Math.floor((block.container.x + block.width) / SPATIAL_GRID_CELL_SIZE);
            const bottom = Math.floor((block.container.y + block.height) / SPATIAL_GRID_CELL_SIZE);
            if (!isSafeViewportGridRange(left, top, right, bottom)) {
                this._blockViewportCells.delete(idx);
                this._viewportFallback.add(idx);
                return;
            }

            const keys = new Set();
            for (let x = left; x <= right; x++) {
                for (let y = top; y <= bottom; y++) {
                    const key = x + "," + y;
                    keys.add(key);
                    let cell = this._viewportGrid.get(key);
                    if (!cell) {
                        cell = new Set();
                        this._viewportGrid.set(key, cell);
                    }
                    cell.add(idx);
                }
            }
            this._blockViewportCells.set(idx, keys);
        };

        this._getViewportCandidates = (left, top, right, bottom) => {
            const minX = Math.floor(left / SPATIAL_GRID_CELL_SIZE);
            const minY = Math.floor(top / SPATIAL_GRID_CELL_SIZE);
            const maxX = Math.floor(right / SPATIAL_GRID_CELL_SIZE);
            const maxY = Math.floor(bottom / SPATIAL_GRID_CELL_SIZE);
            if (
                (this._viewportGrid.size === 0 &&
                    this._viewportAlwaysVisible.size === 0 &&
                    this._viewportFallback.size === 0) ||
                !isSafeViewportGridRange(minX, minY, maxX, maxY)
            ) {
                return new Set(
                    this.blockList
                        .map((block, idx) => (block && !block.trash ? idx : -1))
                        .filter(idx => idx >= 0)
                );
            }

            const candidates = new Set([...this._viewportAlwaysVisible, ...this._viewportFallback]);
            for (let x = minX; x <= maxX; x++) {
                for (let y = minY; y <= maxY; y++) {
                    const cell = this._viewportGrid.get(x + "," + y);
                    if (cell) {
                        for (const idx of cell) candidates.add(idx);
                    }
                }
            }
            return candidates;
        };

        /**
         * Updates the spatial grid position for a given block index.
         * Registers the block in every cell that any of its dock
         * positions falls into, so that nearby-dock searches always
         * find it regardless of block height.
         * @param {number} blkIdx - Index into blockList
         */
        this._updateSpatialGrid = blkIdx => {
            const block = this.blockList[blkIdx];
            if (!block || !block.container) return;

            // The grid is keyed by block index, and Map and Set compare keys
            // strictly. A caller iterating blockList with for...in hands over
            // a string, which would register the block a second time and
            // orphan the entry already held under its number, leaving it
            // listed at a position it has left. Key on the number always.
            const idx = Number(blkIdx);

            // Compute the set of cells this block should occupy
            const newKeys = new Set();
            if (block.docks && block.docks.length > 0) {
                for (let i = 0; i < block.docks.length; i++) {
                    const dx = block.container.x + block.docks[i][0];
                    const dy = block.container.y + block.docks[i][1];
                    const cx = Math.floor(dx / SPATIAL_GRID_CELL_SIZE);
                    const cy = Math.floor(dy / SPATIAL_GRID_CELL_SIZE);
                    newKeys.add(cx + "," + cy);
                }
            } else {
                // Docks not yet populated — use container position
                const cx = Math.floor(block.container.x / SPATIAL_GRID_CELL_SIZE);
                const cy = Math.floor(block.container.y / SPATIAL_GRID_CELL_SIZE);
                newKeys.add(cx + "," + cy);
            }

            // Check if cells changed; skip update if identical
            const oldKeys = this._blockGridCell.get(idx);
            if (oldKeys && oldKeys.size === newKeys.size) {
                let same = true;
                for (const k of newKeys) {
                    if (!oldKeys.has(k)) {
                        same = false;
                        break;
                    }
                }
                if (same) {
                    this._updateViewportGrid(idx);
                    return;
                }
            }

            this._removeFromSpatialGrid(idx);

            // Add to all new cells
            for (const key of newKeys) {
                let cellSet = this._spatialGrid.get(key);
                if (!cellSet) {
                    cellSet = new Set();
                    this._spatialGrid.set(key, cellSet);
                }
                cellSet.add(idx);
            }
            this._blockGridCell.set(idx, newKeys);
            this._updateViewportGrid(idx);
        };

        /**
         * Returns block indices in the neighborhood of (x, y) using the
         * spatial grid. Checks the target cell plus all 8 adjacent cells.
         * @param {number} x - X coordinate in canvas space
         * @param {number} y - Y coordinate in canvas space
         * @returns {number[]} Array of block indices near (x, y)
         */
        this._getNearbyBlocks = (x, y) => {
            // Fall back to full scan when the grid has not been populated yet.
            if (this._spatialGrid.size === 0) {
                const all = [];
                for (let i = 0; i < this.blockList.length; i++) {
                    if (this.blockList[i]) {
                        all.push(i);
                    }
                }
                return all;
            }

            const cx = Math.floor(x / SPATIAL_GRID_CELL_SIZE);
            const cy = Math.floor(y / SPATIAL_GRID_CELL_SIZE);
            const seen = new Set();
            const result = [];

            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    const key = cx + dx + "," + (cy + dy);
                    const cellSet = this._spatialGrid.get(key);
                    if (cellSet) {
                        for (const idx of cellSet) {
                            if (!seen.has(idx)) {
                                seen.add(idx);
                                result.push(idx);
                            }
                        }
                    }
                }
            }
            return result;
        };

        /**
         * Rebuilds the entire spatial grid from scratch. Called after bulk
         * operations like project load or block scale changes.
         */
        this._rebuildSpatialGrid = () => {
            this._spatialGrid.clear();
            this._blockGridCell.clear();
            this._viewportGrid.clear();
            this._blockViewportCells.clear();
            this._viewportAlwaysVisible.clear();
            this._viewportFallback.clear();
            for (let i = 0; i < this.blockList.length; i++) {
                this._updateSpatialGrid(i);
            }
        };

        /**
         * Change the scale of the blocks (and the protoblocks on the palette).
         * @param - scale -new variable
         * @public
         * @returns {void}
         */
        this.setBlockScale = async scale => {
            console.debug("New block scale is " + scale);
            this.blockScale = scale;

            let palette;
            /** Regenerate all of the artwork at the new scale. */
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                block.resize(scale);
            }

            this.findStacks();
            for (const stack of Object.keys(this.stackList)) {
                this.adjustDocks(this.stackList[stack], true);
            }

            /** Make sure trash is still hidden. */
            for (const block of this.blockList) {
                if (block && block.trash) {
                    block.hide();
                }
            }

            /** We reset the protoblock scale on the palettes, but don't */
            /** modify the palettes themselves. */
            for (palette in this.activity.palettes.dict) {
                for (const blk of Object.keys(this.activity.palettes.dict[palette].protoList)) {
                    this.activity.palettes.dict[palette].protoList[blk].scale = scale;
                }
            }

            // Rebuild spatial grid after scale change repositions blocks
            this._rebuildSpatialGrid();

            // Viewport changed — recompute culling.
            this._updateViewportCulling();

            /** Force a refresh. */
            await delayExecution(100);
            this.activity.refreshCanvas();

            //Show zoom percentage
            showZoomOverlay(scale);
        };

        /**
         * Extract the blocks
         * @public
         * @returns {void}
         */
        this.extract = () => {
            if (this.activeBlock !== null) {
                /** Don't extract silence blocks. */
                if (this.blockList[this.activeBlock].name !== "rest2") {
                    const thisBlock = this.activeBlock;

                    const parentExpandableBlk = this.insideExpandableBlock(thisBlock);
                    this._extractBlock(this.activeBlock, true);

                    this.addDefaultBlock(parentExpandableBlk, thisBlock);
                }
            }
        };

        /**
         * Pull a block from a stack, then readjust the docks.
         * @param - blk - blocks
         * @param - adjustDock - new variable
         * @private
         * @returns {void}
         */
        this._extractBlock = async (blk, adjustDock) => {
            /** Remove a single block from within a stack. */
            const blkObj = this.blockList[blk];

            const firstConnection = blkObj.connections[0];
            let connectionIdx;

            if (!blkObj.hasValueDrivenLabel()) {
                const clampList = [];
                this.findNestedClampBlocks(blk, clampList);

                /**
                 * A reporter (output dock first) has no block below it: its last
                 * connection is its parent, an argument or an enclosed flow.
                 */
                const topDockType = blkObj.docks?.[0]?.[2];
                const isReporter =
                    typeof topDockType === "string" &&
                    topDockType.endsWith("out") &&
                    !["out", "caseout", "vspaceout"].includes(topDockType);
                let lastConnection =
                    blkObj.connections.length > 1 && !isReporter ? last(blkObj.connections) : null;

                if (firstConnection !== null) {
                    connectionIdx = this.blockList[firstConnection].connections.indexOf(blk);
                } else {
                    connectionIdx = null;
                }

                blkObj.connections[0] = null;

                if (lastConnection !== null) {
                    /** Is it a hidden block? Keep it attached. */
                    if (
                        this.blockList[lastConnection].name === "hidden" ||
                        this.blockList[lastConnection].name === "hiddennoflow"
                    ) {
                        lastConnection = last(this.blockList[lastConnection].connections);

                        this.blockList[last(blkObj.connections)].connections[
                            this.blockList[last(blkObj.connections)].connections.length - 1
                        ] = null;
                    } else {
                        blkObj.connections[blkObj.connections.length - 1] = null;
                    }

                    if (lastConnection !== null) {
                        this.blockList[lastConnection].connections[0] = firstConnection;
                    }
                }

                if (firstConnection !== null) {
                    this.blockList[firstConnection].connections[connectionIdx] = lastConnection;
                }

                this.moveStackRelative(blk, 4 * STANDARDBLOCKHEIGHT, 0);
                this.blockMoved(blk);

                if (adjustDock && firstConnection !== null) {
                    this.adjustDocks(firstConnection, true);
                    if (clampList.length > 0) {
                        this.clampBlocksToCheck = clampList;
                        this.adjustExpandableClampBlock();
                    }
                }
                if (adjustDock) {
                    this.adjustDocks(blk, true);
                }
            } else {
                if (firstConnection !== null) {
                    connectionIdx = this.blockList[firstConnection].connections.indexOf(blk);
                    this.blockList[firstConnection].connections[connectionIdx] = null;
                    blkObj.connections[0] = null;
                }

                this.moveStackRelative(blk, 4 * STANDARDBLOCKHEIGHT, 0);
                this.blockMoved(blk);
            }
        };

        /**
         * Find the y position of the bottom-most block
         * @public
         * @returns maxy
         */
        this.bottomMostBlock = () => {
            let maxy = -1000;
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                if (block.container.y > maxy) {
                    maxy = block.container.y;
                }
            }

            return maxy;
        };

        /**
         * Toggle state of collapsible blocks, except for inline-collapsible
         * blocks (e.g. note, interval, osctime, definemode), which are
         * handled separately.
         * @public
         * @returns {void}
         */
        this.toggleCollapsibles = () => {
            let allCollapsed = true;
            let someCollapsed = false;
            for (const myBlock of this.blockList) {
                if (!myBlock || myBlock.isInlineCollapsible()) {
                    continue;
                }

                if (myBlock.isCollapsible() && !myBlock.trash) {
                    if (myBlock.collapsed) {
                        someCollapsed = true;
                    } else {
                        allCollapsed = false;
                    }
                }
            }

            if (allCollapsed || !someCollapsed) {
                /**
                 * If all blocks are collapsed, uncollapse them all.
                 * If any blocks are collapsed, collapse them all.
                 */
                for (const myBlock of this.blockList) {
                    if (!myBlock || myBlock.isInlineCollapsible()) {
                        continue;
                    }

                    if (myBlock.isCollapsible() && !myBlock.trash) {
                        myBlock.collapseToggle();
                    }
                }
            } else {
                /** If no blocks are collapsed, collapse them all. */
                for (const myBlock of this.blockList) {
                    if (!myBlock || myBlock.isInlineCollapsible()) {
                        continue;
                    }

                    if (myBlock.isCollapsible() && !myBlock.trash) {
                        if (!myBlock.collapsed) {
                            myBlock.collapseToggle();
                        }
                    }
                }
            }
        };

        /**
         * We need to access the go-home button and boundary.
         * @param - setHomeContainers
         * @param - boundary
         * @public
         * @returns this
         */
        this.setHomeContainers = (setContainers, boundary) => {
            this._setHomeButtonContainers = setContainers;
            this.boundary = boundary;
            return this;
        };

        /**
         * Is this an action block?
         * @param - name - block name
         * @private
         * @returns boolean
         */
        this._actionBlock = name => {
            return ["do", "doArg", "calc", "calcArg"].includes(name);
        };

        /**
         * Is this a named action block?
         * @param - name - block name
         * @private
         * @returns boolean
         */
        this._namedActionBlock = name => {
            return ["nameddo", "nameddoArg", "namedcalc", "namedcalcArg"].includes(name);
        };

        /**
         * Adjust the size of the clamp in an expandable block when
         * block are inserted into (or removed from) the child flow.
         * This is a common operation for start and action blocks,
         * but also for repeat, forever, if, etc.
         * @public
         * @returns {void}
         */
        this.adjustExpandableClampBlock = () => {
            if (this.clampBlocksToCheck.length === 0) {
                return;
            }

            const that = this;
            const obj = this.clampBlocksToCheck.pop();
            const blk = obj[0];
            const clamp = obj[1];

            const myBlock = this.blockList[blk];

            if (myBlock === null || myBlock === undefined) {
                console.debug("Something very broken in adjustExpandableClampBlock: " + blk);
                return;
            }

            if (myBlock.isArgFlowClampBlock() || myBlock.isLeftClampBlock()) {
                /** Make sure myBlock is a clamp block. */
            } else if (myBlock.isArgBlock() || myBlock.isTwoArgBlock()) {
                return;
            } else if (myBlock.isArgClamp()) {
                /** We handle ArgClamp blocks elsewhere. */
                this._adjustArgClampBlock([blk]);
            }

            /**
             * Adjusts the clamp size
             * @param - blk - block number
             * @param - myBlock - block
             * @param - clamp (1 or 2)?
             * @private
             * @returns {void}
             */
            const __clampAdjuster = (blk, myBlock, clamp) => {
                /**
                 * First we need to count up the number of (and size of) the
                 * blocks inside the clamp; The child flow is usually the
                 * second-to-last argument.
                 */
                let c;
                if (myBlock.isArgFlowClampBlock() || myBlock.isLeftClampBlock()) {
                    c = 1; /** 0: outie; and 1: child flow */
                } else if (clamp === 0) {
                    c = myBlock.connections.length - 2;
                } else {
                    /** top clamp in if-then-else */
                    c = myBlock.connections.length - 3;
                }

                that._sizeCounter = 0;
                let childFlowSize = 1;
                if (c > 0 && myBlock.connections[c] !== null) {
                    this._sizeCounter = 0;
                    childFlowSize = Math.max(that._getStackSize(myBlock.connections[c]), 1);
                }

                /** Adjust the clamp size to match the size of the child flow. */
                const plusMinus = childFlowSize - myBlock.clampCount[clamp];
                if (plusMinus !== 0) {
                    if (!(childFlowSize === 0 && myBlock.clampCount[clamp] === 1)) {
                        myBlock.updateSlots(clamp, plusMinus);
                    }
                }

                /** Recurse through the list. */
                if (that.clampBlocksToCheck.length > 0) {
                    that.adjustExpandableClampBlock();
                }
            };

            __clampAdjuster(blk, myBlock, clamp);
        };

        /**
         * Returns depth of nesting, which is used to rank order the
         * blocks when adjusting their sizes.
         * @param - blk - block number
         * @private
         * @returns depth
         */
        this._getNestingDepth = blk => {
            let rank = 0;
            while (blk !== null) {
                blk = this.insideExpandableBlock(blk);
                rank += 1;
            }
            return rank;
        };

        /**
         * Return the block size in units of standard block size.
         * @param - blk - block number
         * @private
         * @returns block size
         */
        this._getBlockSize = blk => {
            const myBlock = this.blockList[blk];
            if (myBlock === undefined) return 0;
            /** Special case for collapsed inline-collapsible blocks. */
            if (myBlock.isInlineCollapsible() && myBlock.collapsed) {
                return 1;
            }

            return myBlock.size;
        };

        /**
         * Adjust the slot sizes of arg clamps.
         * @param - argBlocksToCheck -new variable
         * @private
         * @returns {void}
         */
        this._adjustArgClampBlock = argBlocksToCheck => {
            if (argBlocksToCheck.length === 0) {
                return;
            }
            const blk = argBlocksToCheck.pop();
            const myBlock = this.blockList[blk];
            let update = false;

            /** Which connection do we start with? */
            let ci;
            if (myBlock.isArgumentLikeBlock()) {
                ci = 2;
            } else {
                ci = 1;
            }

            /** Get the current slot list. */
            const slotList = myBlock.argClampSlots;

            /** Determine the size of each argument. */
            for (let i = 0; i < slotList.length; i++) {
                const c = myBlock.connections[ci + i];
                let size = 1; /** Minimum size */
                if (c !== null) {
                    size = Math.max(this._getBlockSize(c), 1);
                }

                if (slotList[i] !== size) {
                    slotList[i] = size;
                    update = true;
                }
            }

            if (update) {
                myBlock.updateArgSlots(slotList);
            }
        };

        /**
         * We also adjust the size of twoarg blocks. It is similar to how
         * we adjust clamps, but enough different that it is in its own function.
         * @param - argBlocksToCheck - a list of blocks that need to be
                                       checked for changes to their clamp sizes.
         * @private
         * @returns {void}
         */
        this._adjustExpandableTwoArgBlock = argBlocksToCheck => {
            if (!argBlocksToCheck || argBlocksToCheck.length === 0) {
                return;
            }

            // Filter out missing or trashed blocks before sorting
            const validBlocks = argBlocksToCheck.filter(
                blk => this.blockList[blk] && !this.blockList[blk].trash
            );

            // Sort so deepest nested blocks are processed first when popped from the end
            validBlocks.sort((a, b) => this._getNestingDepth(a) - this._getNestingDepth(b));

            while (validBlocks.length > 0) {
                const blk = validBlocks.pop();
                const myBlock = this.blockList[blk];

                /** Determine the size of the first argument. */
                const c1 = myBlock.connections[1];
                let firstArgumentSize = 1; /** Minimum size */
                if (c1 !== null && c1 !== undefined) {
                    firstArgumentSize = Math.max(this._getBlockSize(c1), 1);
                }

                let updated = false;

                /** Expand/contract slot 0 by plusMinus1. */
                const plusMinus1 = firstArgumentSize - myBlock.clampCount[0];
                if (plusMinus1 !== 0) {
                    myBlock.updateSlots(0, plusMinus1);
                    updated = true;
                }

                /** Expand/contract slot 1 only for two-arg flow blocks (e.g., setxy) and two-arg arg blocks (e.g., multiply). */
                const isTwoArgFlow =
                    (typeof myBlock.isTwoArgBlock === "function"
                        ? myBlock.isTwoArgBlock()
                        : myBlock.name === "setxy") &&
                    (!myBlock.protoblock || myBlock.protoblock.args === 2);
                const isTwoArgArg =
                    typeof myBlock.isArgBlock === "function" &&
                    myBlock.isArgBlock() &&
                    myBlock.protoblock &&
                    myBlock.protoblock.args === 2;
                if (isTwoArgFlow || isTwoArgArg) {
                    /** Determine the size of the second argument. */
                    const c2 = myBlock.connections[2];
                    let secondArgumentSize = 1; /** Minimum size */
                    if (c2 !== null && c2 !== undefined) {
                        secondArgumentSize = Math.max(this._getBlockSize(c2), 1);
                    }

                    const plusMinus2 = secondArgumentSize - myBlock.clampCount[1];
                    if (plusMinus2 !== 0) {
                        myBlock.updateSlots(1, plusMinus2);
                        updated = true;
                    }
                }

                // Clean up any legacy or orphaned vspace blocks below a two-arg flow block
                if (isTwoArgFlow) {
                    while (true) {
                        const lastConnIdx = myBlock.connections.length - 1;
                        const nextBlkIdx = myBlock.connections[lastConnIdx];
                        const nextBlk = this.blockList[nextBlkIdx];
                        if (nextBlk && nextBlk.name === "vspace") {
                            const afterVspace = nextBlk.connections[1];
                            myBlock.connections[lastConnIdx] = afterVspace;
                            if (afterVspace !== null && this.blockList[afterVspace]) {
                                this.blockList[afterVspace].connections[0] = blk;
                            }
                            nextBlk.connections = [null, null];
                            nextBlk.trash = true;
                            if (typeof nextBlk.hide === "function") {
                                nextBlk.hide();
                            }
                            updated = true;
                        } else {
                            break;
                        }
                    }
                }

                if (updated) {
                    this.adjustDocks(blk, true);
                }
            }
        };

        /**
         * Add or remove the vspace blocks
         * @param - blk - block number
         * @private
         * @returns void
         */
        this._addRemoveVspaceBlock = blk => {
            const myBlock = this.blockList[blk];
            if (!myBlock) return;

            // Two-arg flow blocks (e.g., setxy) size their own artwork and do not use vspace blocks
            if (typeof myBlock.isTwoArgBlock === "function" && myBlock.isTwoArgBlock()) {
                return;
            }

            const c = myBlock.connections[myBlock.connections.length - 2];
            let secondArgumentSize = 1;
            if (c !== null) {
                secondArgumentSize = Math.max(this._getBlockSize(c), 1);
            }

            const that = this;

            /**
             * Checks the number of VSpace blocks are below the block we are checking against
             * @param - blk - block number
             * @private
             * @returns number of vspace blocks found below this block
             */
            const __howManyVSpaceBlocksBelow = blk => {
                const nextBlock = last(that.blockList[blk].connections);
                if (nextBlock && that.blockList[nextBlock].name === "vspace") {
                    return 1 + __howManyVSpaceBlocksBelow(nextBlock);
                    /** Recurse until it isn't a vspace */
                }
                return 0;
            };

            const vSpaceCount = __howManyVSpaceBlocksBelow(blk);
            if (secondArgumentSize < vSpaceCount + 1) {
                /** Remove a vspace block */
                const n = Math.abs(secondArgumentSize - vSpaceCount - 1);
                for (let i = 0; i < n; i++) {
                    const lastConnection = myBlock.connections.length - 1;
                    const vspaceBlock = this.blockList[myBlock.connections[lastConnection]];
                    const nextBlockIndex = vspaceBlock.connections[1];
                    myBlock.connections[lastConnection] = nextBlockIndex;
                    if (nextBlockIndex !== null) {
                        this.blockList[nextBlockIndex].connections[0] = blk;
                    }
                    vspaceBlock.connections = [null, null];
                    vspaceBlock.trash = true;
                    vspaceBlock.hide();
                }
            } else if (secondArgumentSize > vSpaceCount + 1) {
                /** Add vspace blocks */

                /**
                 * Adjusts the docks of the blocks connected to the vspace block
                 * @param - args - [this block, the next block, the vspace block
                 * @private
                 * @returns {void}
                 */
                const __vspaceAdjuster = args => {
                    let thisBlock = args[0];
                    let nextBlock = args[1];
                    const vspace = args[2];
                    const i = args[3];
                    const n = args[4];
                    let newPos;

                    const vspaceBlock = that.blockList[vspace];
                    const lastDock = last(thisBlock.docks);
                    const dx = lastDock[0] - vspaceBlock.docks[0][0];
                    const dy = lastDock[1] - vspaceBlock.docks[0][1];
                    /** Math.floor(thisBlock.container.x + dx + 0.5); */
                    vspaceBlock.container.x = thisBlock.container.x + dx;
                    /** Math.floor(thisBlock.container.y + dy + 0.5); */
                    vspaceBlock.container.y = thisBlock.container.y + dy;
                    that._updateSpatialGrid(vspace);
                    vspaceBlock.connections[0] = thisBlock.blockIndex;
                    vspaceBlock.connections[1] = nextBlock;
                    thisBlock.connections[thisBlock.connections.length - 1] = vspace;
                    if (nextBlock) {
                        that.blockList[nextBlock].connections[0] = vspace;
                    }

                    if (i + 1 < n) {
                        newPos = that.blockList.length;
                        thisBlock = last(that.blockList);
                        nextBlock = last(thisBlock.connections);
                        that._makeNewBlockWithConnections(
                            "vspace",
                            newPos,
                            [null, null],
                            __vspaceAdjuster,
                            [thisBlock, nextBlock, newPos, i + 1, n]
                        );
                    }
                };

                this._makeNewBlockWithConnections(
                    "vspace",
                    this.blockList.length,
                    [null, null],
                    __vspaceAdjuster,
                    [
                        myBlock,
                        last(myBlock.connections),
                        this.blockList.length,
                        0,
                        secondArgumentSize - vSpaceCount - 1
                    ]
                );
            }
        };

        /**
         * Calculate the sum of the sizes of all the blocks a stack.
         * @param - blk - block number
         * @private
         * @returns int
         */
        this._getStackSize = blk => {
            /** How many block units in this stack? */
            let size = 0;
            this._sizeCounter += 1;
            if (this._sizeCounter > this.blockList.length * 2) {
                console.debug(
                    "Infinite loop encountered detecting size of expandable block? " + blk
                );
                return size;
            }

            if (blk === null) {
                return size;
            }

            const myBlock = this.blockList[blk];
            if (myBlock === null || myBlock === undefined) {
                console.debug("Something very broken in _getStackSize.");
                return size;
            }

            let c;
            let csize;
            let cblk;

            if (myBlock.isClampBlock()) {
                c = myBlock.connections.length - 2;
                csize = 0;
                if (c > 0) {
                    cblk = myBlock.connections[c];
                    if (cblk !== null) {
                        csize = this._getStackSize(cblk);
                    }

                    if (csize === 0) {
                        size = 1; /** minimum of 1 slot in clamp */
                    } else {
                        size = csize;
                    }
                }

                if (myBlock.isDoubleClampBlock()) {
                    c = myBlock.connections.length - 3;
                    csize = 0;
                    if (c > 0) {
                        cblk = myBlock.connections[c];
                        if (cblk !== null) {
                            csize = this._getStackSize(cblk);
                        }

                        if (csize === 0) {
                            size += 1; /** minimum of 1 slot in clamp */
                        } else {
                            size += csize;
                        }
                    }
                }

                /** add top and bottom of clamp */
                size += myBlock.size;
            } else {
                size = myBlock.size;
            }

            /** If the inline-collapsible block is collapsed, spoof size. */
            if (this.blocksToCollapse.indexOf(blk) !== -1) {
                size = 1;
            } else if (myBlock.isInlineCollapsible() && myBlock.collapsed) {
                size = 1;
            }

            /** check on any connected block */
            if (myBlock.connections.length > 1) {
                cblk = last(myBlock.connections);
                if (cblk !== null) {
                    size += this._getStackSize(cblk);
                }
            }

            return size;
        };

        /**
         * Begin deferring checkBounds calls. Supports nesting.
         * Call _endDeferCheckBounds when the batch operation is complete.
         * @private
         * @returns {void}
         */
        this._beginDeferCheckBounds = () => {
            this._deferCheckBoundsCount++;
        };

        /**
         * End deferring checkBounds calls. Runs a single checkBounds
         * if any were suppressed during the deferred window.
         * @private
         * @returns {void}
         */
        this._endDeferCheckBounds = () => {
            if (this._deferCheckBoundsCount > 0) {
                this._deferCheckBoundsCount--;
            }

            if (this._deferCheckBoundsCount === 0 && this._checkBoundsPending) {
                this._checkBoundsPending = false;
                this.scheduleCheckBounds();
            }

            if (this._deferCheckBoundsCount === 0) {
                // Re-cull now — docks repositioned blocks relative to the
                // viewport. The render loop only re-culls on container move,
                // so without this, a block that shifted on-screen would stay
                // invisible until the user scrolls.
                this._updateViewportCulling();
            }
        };

        /**
         * Given a block, adjust the dock position of all its connections.
         * Uses deferred checkBounds to avoid O(N×M) overhead.
         * @param - blk - block
         * @param - resetLoopCounter (to prevent infinite loops in the
                                       case the connections are broken).
         * @public
         * @returns {void}
         */
        this.adjustDocks = (blk, resetLoopCounter) => {
            const isOuterCall = this._deferCheckBoundsCount === 0;
            if (isOuterCall) {
                this._beginDeferCheckBounds();
            }

            const myBlock = this.blockList[blk];

            /** For when we come in from makeBlock */
            if (resetLoopCounter) {
                this._loopCounter = 0;
            }

            /**
             * These checks are to test for malformed data. All blocks
             * should have connections.
             */
            if (myBlock === null || myBlock === undefined) {
                console.debug("Saw a null or undefined block: " + blk);
                if (isOuterCall) this._endDeferCheckBounds();
                return;
            }

            if (myBlock.connections === null) {
                console.debug("Saw a block with null connections: " + blk);
                if (isOuterCall) this._endDeferCheckBounds();
                return;
            }

            if (myBlock.connections.length === 0) {
                console.debug("Saw a block with [] connections: " + blk);
                if (isOuterCall) this._endDeferCheckBounds();
                return;
            }

            /** Value blocks only have one dock. */
            if (myBlock.docks.length === 1) {
                if (isOuterCall) this._endDeferCheckBounds();
                return;
            }

            this._loopCounter += 1;
            if (this._loopCounter > this.blockList.length * 2) {
                console.debug(
                    "Infinite loop encountered while adjusting docks: " + blk + " " + this.blockList
                );
                if (isOuterCall) this._endDeferCheckBounds();
                return;
            }

            /** Walk through each connection except the parent block; the
             * exception being the parent block of boolean 2arg blocks,
             * since the dock[0] position can change; and only check the
             * last connection of collapsed blocks.
             */
            let start = 1;
            if (myBlock.isTwoArgBooleanBlock()) {
                start = 0;
            } else if (myBlock.isInlineCollapsible() && myBlock.collapsed) {
                start = myBlock.connections.length - 1;
            }

            for (let c = start; c < myBlock.connections.length; c++) {
                /** Get the dock position for this connection. */
                const bdock = myBlock.docks[c];

                /** Find the connecting block. */
                const cblk = myBlock.connections[c];
                /** Nothing connected here so continue to the next connection. */
                if (cblk === null) {
                    continue;
                }

                /** Another database integrity check. */
                if (this.blockList[cblk] === null || this.blockList[cblk] === undefined) {
                    console.debug(
                        "This is not good: we encountered a null or undefined block: " + cblk
                    );
                    continue;
                }

                /** Find the dock position in the connected block. */
                let foundMatch = false;
                let matchingBlock;
                for (
                    matchingBlock = 0;
                    matchingBlock < this.blockList[cblk].connections.length;
                    matchingBlock++
                ) {
                    if (this.blockList[cblk].connections[matchingBlock] === blk) {
                        foundMatch = true;
                        break;
                    }
                }

                /** Yet another database integrity check. */
                if (!foundMatch) {
                    console.debug(
                        "Did not find match for " +
                            myBlock.name +
                            " (" +
                            blk +
                            ") and " +
                            this.blockList[cblk].name +
                            " (" +
                            cblk +
                            ")"
                    );

                    console.debug(myBlock.connections);

                    console.debug(this.blockList[cblk].connections);
                    break;
                }

                const cdock = this.blockList[cblk].docks[matchingBlock];
                let dx;
                let dy;
                let nx;
                let ny;
                if (c > 0) {
                    dx = bdock[0] - cdock[0];
                    if (myBlock.isInlineCollapsible() && myBlock.collapsed) {
                        /** If the block is collapsed, determine the new dock position. */
                        const n = myBlock.docks.length;
                        const dd = myBlock.docks[n - 1][1] - myBlock.docks[n - 2][1];
                        dy = bdock[1] - dd - cdock[1];
                    } else {
                        dy = bdock[1] - cdock[1];
                    }

                    if (myBlock.container === null) {
                        console.debug("Does this ever happen any more?");
                    } else {
                        nx = myBlock.container.x + dx;
                        ny = myBlock.container.y + dy;
                    }

                    this._moveBlock(cblk, nx, ny);
                } else {
                    dx = cdock[0] - bdock[0];
                    dy = cdock[1] - bdock[1];
                    nx = this.blockList[cblk].container.x + dx;
                    ny = this.blockList[cblk].container.y + dy;
                    this._moveBlock(blk, nx, ny);
                }

                if (c > 0) {
                    /** Recurse on connected blocks. */
                    this.adjustDocks(cblk);
                }
            }

            if (isOuterCall) {
                this._endDeferCheckBounds();
            }
        };

        /**
         * Add an action name whenever the user removes the name from
           an action block.  Add a box name whenever the user removes
           the name from a storein block.  Add a Silence block
           whenever the user removes all the blocks from a Note block.
           Add an octave(number) block whenever user removes an octave block.
         * @param - parentblk - new variable
         * @param - oldBlock - old block
         * @param - skipOldBlock
         * @public
         * @returns {void}
         */
        this.addDefaultBlock = (parentblk, oldBlock, skipOldBlock) => {
            if (parentblk === null) {
                return;
            }

            let cblk;
            const that = this;
            if (this.blockList[parentblk].name === "action") {
                cblk = this.blockList[parentblk].connections[1];
                if (cblk === null) {
                    /**
                     * Update Palette
                     * @param - args - arguments
                     * @public
                     * @returns {void}
                     */
                    const postProcess = args => {
                        const parentblk = args[0];
                        const oldBlock = args[1];

                        const blk = that.blockList.length - 1;
                        that.blockList[parentblk].connections[1] = blk;
                        that.blockList[blk].value = that.findUniqueActionName(_("action"));
                        let label = that.blockList[blk].value;
                        if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                            label = label.slice(0, STRINGLEN) + "...";
                        }

                        that.blockList[blk].text.text = label;
                        that.blockList[blk].container.updateCache();

                        if (that.blockList[blk].value !== that.blockList[oldBlock].value) {
                            const metadata = that.actionMetadata(parentblk);
                            that.newNameddoBlock(
                                that.blockList[blk].value,
                                metadata.hasReturn,
                                metadata.hasArgs
                            );
                            const blockPalette = that.activity.palettes.dict["action"];
                            for (let b = 0; b < blockPalette.protoList.length; b++) {
                                const protoblock = blockPalette.protoList[b];
                                if (
                                    protoblock.name === "nameddo" &&
                                    protoblock.defaults[0] === that.blockList[oldBlock].value
                                ) {
                                    that.setTimeout(() => {
                                        blockPalette.remove(
                                            protoblock,
                                            that.blockList[oldBlock].value
                                        );
                                        delete that.protoBlockDict[
                                            "myDo_" + that.blockList[oldBlock].value
                                        ];
                                        /** that.activity.palettes.hide(); */
                                        that.activity.palettes.updatePalettes("action");
                                        /** that.activity.palettes.show(); */
                                    }, 50); /** 500 */

                                    break;
                                }
                            }

                            that.renameNameddos(
                                that.blockList[oldBlock].value,
                                that.blockList[blk].value
                            );
                            if (skipOldBlock) {
                                that.renameDos(
                                    that.blockList[oldBlock].value,
                                    that.blockList[blk].value,
                                    oldBlock
                                );
                            } else {
                                that.renameDos(
                                    that.blockList[oldBlock].value,
                                    that.blockList[blk].value
                                );
                            }
                        }

                        that.adjustDocks(parentblk, true);
                    };

                    this._makeNewBlockWithConnections("text", 0, [parentblk], postProcess, [
                        parentblk,
                        oldBlock
                    ]);
                }
            } else if (this.blockList[parentblk].name === "temperament1") {
                cblk = this.blockList[parentblk].connections[1];
                if (cblk === null) {
                    const postProcess = args => {
                        const parentblk = args[0];
                        const oldBlock = args[1];

                        const blk = that.blockList.length - 1;
                        that.blockList[parentblk].connections[1] = blk;

                        that.blockList[blk].value = that.blockList[oldBlock].value;

                        that.blockList[blk].text.text = that.blockList[oldBlock].text.text;
                        that.blockList[blk].container.updateCache();

                        that.adjustDocks(parentblk, true);
                    };

                    this._makeNewBlockWithConnections("text", 0, [parentblk], postProcess, [
                        parentblk,
                        oldBlock
                    ]);
                }
            } else if (
                this.blockList[parentblk].name === "pitch" ||
                this.blockList[parentblk].name === "custompitch"
            ) {
                cblk = this.blockList[parentblk].connections[2];
                if (cblk === null) {
                    /**
                     * Restore the octave (number) placeholder for the pitch block's
                     * second argument slot. Capture the future block index now so the
                     * postProcess closure references the correct entry even when the
                     * name-slot restoration below also appends a block.
                     */
                    const octaveBlkIdx = this.blockList.length;
                    const postProcess = args => {
                        const parentblk = args[0];
                        const oldBlock = args[1];
                        const blk = args[2];

                        this.blockList[parentblk].connections[2] = blk;

                        // Use the removed block's value only when it is a number;
                        // if a name block was placed in the octave slot fall back
                        // to the default octave of 4.
                        const rawOctave = this.blockList[oldBlock].value;
                        const octave = typeof rawOctave === "number" ? rawOctave : 4;
                        this.blockList[blk].value = octave;

                        this.blockList[blk].text.text = octave.toString();
                        /** Make sure text is on top. */
                        const z = this.blockList[blk].container.children.length - 1;
                        this.blockList[blk].container.setChildIndex(this.blockList[blk].text, z);
                        this.blockList[blk].container.updateCache();

                        this.adjustDocks(parentblk, true);
                    };

                    this._makeNewBlockWithConnections("number", 0, [parentblk], postProcess, [
                        parentblk,
                        oldBlock,
                        octaveBlkIdx
                    ]);
                }

                // Only standard "pitch" blocks automatically restore a solfege/notename
                // placeholder when their note slot is disconnected. Other blocks such as
                // "custompitch" intentionally leave an open dock so users can drop arbitrary
                // expressions or custom note blocks into slot 1.
                if (this.blockList[parentblk].name !== "pitch") {
                    return;
                }

                const oblk = this.blockList[parentblk].connections[1];
                if (oblk === null) {
                    /**
                     * Restore the name (solfege/notename/customNote/etc.) placeholder for the
                     * pitch block's first argument slot. Capture the future block index
                     * now so the postProcess closure is immune to the list growing
                     * further before execution.
                     */
                    const nameBlkIdx = this.blockList.length;
                    const postProcess = args => {
                        const parentblk = args[0];
                        const value = args[1];
                        const blk = args[2];
                        const customID = args[3];

                        this.blockList[parentblk].connections[1] = blk;

                        const pitch = value;
                        this.blockList[blk].value = pitch;
                        if (customID) {
                            this.blockList[blk].customID = customID;
                        }
                        if (this.blockList[blk].name === "eastindiansolfege") {
                            const obj = splitSolfege(pitch);
                            let label = WESTERN2EISOLFEGENAMES[obj[0]];
                            const attr = obj[1];
                            if (attr !== "♮") {
                                label += attr;
                            }
                            this.blockList[blk].text.text = label;
                        } else {
                            this.blockList[blk].text.text = pitch.toString();
                        }
                        /** Make sure text is on top. */
                        const z = this.blockList[blk].container.children.length - 1;
                        this.blockList[blk].container.setChildIndex(this.blockList[blk].text, z);
                        this.blockList[blk].container.updateCache();

                        this.adjustDocks(parentblk, true);
                    };

                    // When the removed block was itself in the name slot, mirror its
                    // type in the replacement placeholder (e.g. notename → notename,
                    // eastindiansolfege → eastindiansolfege, customNote → customNote).
                    // When the block came from the octave slot (a number), fall back
                    // to the default "solfege".
                    let newBlockName = "solfege";
                    let newBlockValue = "sol";
                    switch (this.blockList[oldBlock].name) {
                        case "eastindiansolfege":
                            newBlockName = this.blockList[oldBlock].name;
                            newBlockValue = "sol";
                            break;
                        case "scaledegree2":
                            newBlockName = this.blockList[oldBlock].name;
                            newBlockValue = "5";
                            break;
                        case "notename":
                            newBlockName = this.blockList[oldBlock].name;
                            newBlockValue = "G";
                            break;
                        case "customNote":
                            newBlockName = this.blockList[oldBlock].name;
                            newBlockValue = this.blockList[oldBlock].value || "C(+0¢)";
                            break;
                        default:
                            break;
                    }

                    this._makeNewBlockWithConnections(newBlockName, 0, [parentblk], postProcess, [
                        parentblk,
                        newBlockValue,
                        nameBlkIdx,
                        this.blockList[oldBlock].customID
                    ]);
                }
            } else if (this.blockList[parentblk].name === "storein") {
                cblk = this.blockList[parentblk].connections[1];
                if (cblk === null) {
                    /**
                     * Adjust Docks
                     * @param - args - arguments
                     * @public
                     * @returns {void}
                     */
                    const postProcess = args => {
                        const parentblk = args[0];
                        /** const oldBlock = args[1]; */

                        const blk = that.blockList.length - 1;
                        that.blockList[parentblk].connections[1] = blk;
                        that.blockList[blk].value = _("box");
                        let label = that.blockList[blk].value;
                        if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                            label = label.slice(0, STRINGLEN) + "...";
                        }
                        that.blockList[blk].text.text = label;
                        that.blockList[blk].container.updateCache();

                        that.adjustDocks(parentblk, true);
                    };

                    this._makeNewBlockWithConnections("text", 0, [parentblk], postProcess, [
                        parentblk,
                        oldBlock
                    ]);
                }
            } else if (this.blockList[parentblk].isNoteContainer()) {
                cblk = this.blockList[parentblk].connections[2];
                if (cblk === null) {
                    const newVspaceBlock = this.makeBlock("vspace", "__NOARG__");
                    this.blockList[parentblk].connections[2] = newVspaceBlock;
                    this.blockList[newVspaceBlock].connections[0] = parentblk;
                    const newSilenceBlock = this.makeBlock("rest2", "__NOARG__");
                    this.blockList[newSilenceBlock].connections[0] = newVspaceBlock;
                    this.blockList[newSilenceBlock].connections[1] = null;
                    this.blockList[newVspaceBlock].connections[1] = newSilenceBlock;
                } else if (
                    this.blockList[cblk].name === "vspace" &&
                    this.blockList[cblk].connections[1] === null
                ) {
                    const newSilenceBlock = this.makeBlock("rest2", "__NOARG__");
                    this.blockList[newSilenceBlock].connections[0] = cblk;
                    this.blockList[newSilenceBlock].connections[1] = null;
                    this.blockList[cblk].connections[1] = newSilenceBlock;
                }
            }
        };

        const _getBlockIndex = (block, fallbackIndex) =>
            block.blockIndex !== undefined && block.blockIndex !== -1
                ? block.blockIndex
                : fallbackIndex;

        const _trashSilenceBlock = silenceBlock => {
            const prev = silenceBlock.connections[0] ?? null;
            const next = silenceBlock.connections[1] ?? null;
            silenceBlock.hide();
            silenceBlock.trash = true;
            silenceBlock.connections = [null, null];
            return { prev, next };
        };

        /**
         * Remove any pitch blocks from a Note block if Silent block is inserted.
         * Deprecated since we do not allow silence blocks to be dragged.
         * @param - thisBlock -new variable
         * @private
         * @returns {void}
         */
        this._deletePitchBlocks = thisBlock => {
            if (thisBlock === null || thisBlock === undefined || !this.blockList[thisBlock]) {
                return;
            }

            /** Find the top of the stack */
            let c = this.blockList[thisBlock].connections[0];
            if (c === null || c === undefined || !this.blockList[c]) {
                console.debug("Silence block was not inside a note block");
                return;
            }

            let counter = 0;

            while (true) {
                if (this.blockList[c].isNoteContainer()) {
                    break;
                }

                thisBlock = c;
                c = this.blockList[c].connections[0];
                if (c === null || c === undefined || !this.blockList[c]) {
                    console.debug("Silence block was not inside a note block");
                    return;
                }

                counter += 1;
                if (counter > this.blockList.length) {
                    console.debug("Connection loop???");
                    return;
                }
            }

            counter = 0;
            while (thisBlock !== null) {
                const blkObj = this.blockList[thisBlock];
                if (!blkObj || blkObj.connections.length < 2) {
                    console.debug("value block encountered??? " + thisBlock);
                    break;
                }

                const nextBlock = last(blkObj.connections);
                if (blkObj?.isSoundSpecifier?.()) {
                    this._extractBlock(thisBlock, false);
                } else if (["flat", "sharp"].includes(blkObj.name)) {
                    /** The pitch block might be inside a sharp or flat block. */
                    const b = blkObj.connections[1];
                    if (this._blockInStack(b, blk => blk?.isSoundSpecifier?.())) {
                        this._extractBlock(thisBlock, false);
                    }
                }

                thisBlock = nextBlock;

                counter += 1;
                if (counter > this.blockList.length) {
                    console.debug("Connection loop???");
                    break;
                }
            }
        };

        /**
         * Deletes the next default element: either a Pitch block or a Silent block.
         * @param - thisBlock
         * @public
         * @returns {void}
         */
        this.deleteNextDefault = thisBlock => {
            if (thisBlock === null || thisBlock === undefined || !this.blockList[thisBlock]) {
                return;
            }

            let currentIndex = thisBlock;
            let thisBlockobj = this.blockList[currentIndex];

            // Do not remove the silence block if the user places a block just over it.
            if (
                thisBlockobj.name === "vspace" &&
                this.blockList[thisBlockobj.connections[1]]?.name === "rest2" &&
                this.blockList[thisBlockobj.connections[0]]?.name === "vspace"
            ) {
                return;
            }

            // Do not remove the silence block if only vspace blocks are added before the silence block.
            let block = thisBlockobj;
            let vspaceGuard = 0;
            while (block?.name === "vspace" && vspaceGuard < this.blockList.length) {
                block = this.blockList[block.connections[0]];
                if (block?.isNoteContainer?.() || block?.name === "newnote") {
                    return;
                }
                vspaceGuard += 1;
            }

            if (thisBlockobj.name === "rest2") {
                this._deletePitchBlocks(thisBlock);
            } else {
                /**
                 * Remove the Silence block from a Note block if another
                 * block is inserted anywhere above the silence block.
                 */
                if (thisBlockobj.connections.length <= 1) {
                    console.debug("Value block encountered? " + thisBlockobj.name);
                    return;
                }

                let guard = 0;
                let removedSilence = false;
                while (
                    thisBlockobj.connections.length > 1 &&
                    last(thisBlockobj.connections) !== null &&
                    guard < this.blockList.length
                ) {
                    const lastc = thisBlockobj.connections.length - 1;
                    const i = thisBlockobj.connections[lastc];
                    const nextBlock = this.blockList[i];
                    if (!nextBlock) {
                        break;
                    }
                    if (nextBlock.name === "rest2") {
                        const { next: nextAfterSilence } = _trashSilenceBlock(nextBlock);
                        const parentIndex = _getBlockIndex(thisBlockobj, currentIndex);
                        thisBlockobj.connections[lastc] = nextAfterSilence;
                        if (
                            nextAfterSilence !== null &&
                            this.blockList[nextAfterSilence] &&
                            this.blockList[nextAfterSilence].connections[0] === i
                        ) {
                            this.blockList[nextAfterSilence].connections[0] = parentIndex;
                        }
                        removedSilence = true;
                        guard += 1;
                        continue;
                    }
                    if (removedSilence) {
                        break;
                    }
                    currentIndex = i;
                    thisBlockobj = nextBlock;
                    guard += 1;
                }
            }
        };

        /**
         * Remove the Silence block from a Note block if another block
           is inserted anywhere after the Silence block.
         * @param - thisBlock -new variable
         * @public
         * @returns {void}
         */
        this.deletePreviousDefault = thisBlock => {
            if (thisBlock === null || thisBlock === undefined || !this.blockList[thisBlock]) {
                return null;
            }

            let currentIndex = thisBlock;
            let thisBlockobj = this.blockList[currentIndex];

            // Do not remove the silence block if only a vspace block is inserted after the silence block.
            if (
                this.blockList[thisBlockobj.connections[0]]?.name === "rest2" &&
                thisBlockobj.name === "vspace"
            ) {
                return thisBlockobj.connections[0];
            }

            if (this._blockInStack(thisBlock, ["rest2"])) {
                this._deletePitchBlocks(thisBlock);
                return this.blockList[thisBlock].connections[0];
            } else {
                let guard = 0;
                let removedSilence = false;
                while (thisBlockobj.connections[0] !== null && guard < this.blockList.length) {
                    const i = thisBlockobj.connections[0];
                    const prevBlock = this.blockList[i];
                    if (!prevBlock) {
                        break;
                    }
                    if (prevBlock.isNoteContainer()) {
                        break;
                    } else if (prevBlock.name === "rest2") {
                        const silenceBlock = i;
                        const { prev: prevBeforeSilence } = _trashSilenceBlock(prevBlock);
                        const childIndex = _getBlockIndex(thisBlockobj, currentIndex);
                        const ancestorBlock =
                            prevBeforeSilence !== null ? this.blockList[prevBeforeSilence] : null;
                        if (ancestorBlock) {
                            for (let c = 0; c < ancestorBlock.connections.length; c++) {
                                if (ancestorBlock.connections[c] === silenceBlock) {
                                    ancestorBlock.connections[c] = childIndex;
                                    break;
                                }
                            }
                        }

                        thisBlockobj.connections[0] = prevBeforeSilence;
                        removedSilence = true;
                        guard += 1;
                        continue;
                    } else {
                        if (removedSilence) {
                            break;
                        }
                        currentIndex = i;
                        thisBlockobj = prevBlock;
                    }
                    guard += 1;
                }

                return thisBlockobj.connections[0];
            }
        };

        /**
         * To make everything cleaner, use this function to reinit widget
         *  when its widget windows is open.
         */
        this.reInitWidget = async (topBlock, timeout) => {
            await delayExecution(timeout);
            if (!this.blockList[topBlock].trash) {
                this.activity.logo.runLogoCommands(topBlock);
            }
        };

        /**
         * Test for a valid connection between two dock types.
         * @param - type1 - dock type 1
         * @param - type2 - dock type 2
         * @private
         * @returns boolean
         */
        this._testConnectionType = (type1, type2) => {
            return ConnectionValidator.testConnectionType(type1, type2);
        };

        /**
         * Ensure that all the blocks are where they are supposed to be.
         * @public
         * @returns {void}
         */
        this.updateBlockPositions = () => {
            this._beginDeferCheckBounds();
            for (const [blk, block] of this.blockList.entries()) {
                if (!block || block.trash) continue;
                this._moveBlock(blk, block.container.x, block.container.y);
            }
            this._endDeferCheckBounds();
        };

        /**
         * Move all the blocks to the top layer of the block container.
         * @public
         * @returns {void}
         */
        this.bringToTop = () => {
            this._adjustTheseStacks = [];

            for (const [blk, myBlock] of this.blockList.entries()) {
                if (!myBlock || myBlock.trash) continue;
                if (myBlock.connections[0] === null) {
                    this._adjustTheseStacks.push(blk);
                }
            }

            if (this._adjustTheseStacks.length > 0) {
                const container = this.activity.blocksContainer;
                const order = new Map(container.children.map((child, index) => [child, index]));
                let nextIndex = container.children.length;
                let canBatch = true;

                for (const blk of this._adjustTheseStacks) {
                    this.findDragGroup(this.findTopBlock(blk));
                    const seen = new Set();
                    for (let b = this.dragGroup.length - 1; b >= 0; b--) {
                        const child = this.blockList[this.dragGroup[b]].container;
                        if (seen.has(child) || child?.parent !== container || !order.has(child)) {
                            canBatch = false;
                            break;
                        }
                        seen.add(child);
                        order.set(child, nextIndex++);
                    }
                    if (!canBatch) break;
                }

                if (canBatch) {
                    container.sortChildren((a, b) => order.get(a) - order.get(b));
                } else {
                    for (const blk of this._adjustTheseStacks) {
                        this.raiseStackToTop(blk);
                    }
                }
            }

            this.activity.refreshCanvas();
        };

        /**
         * Checks the bounds to ensure blocks are "home".
         * @public
         * @returns {void}
         */
        let checkBoundsCount = 0;
        let totalCheckBoundsTime = 0;
        let maxCheckBoundsTime = 0;
        let lastCheckBoundsReport = performance.now();

        this.checkBounds = () => {
            if (this._deferCheckBounds) return;
            const start = window.__ENABLE_REFRESH_PROFILING__ ? performance.now() : 0;
            const viewport = this._getWorkspaceViewport();
            const homeIndicators = { left: false, right: false, above: false, below: false };

            let onScreen = true;
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                if (
                    viewport &&
                    !block.inCollapsed &&
                    block.container &&
                    block.width &&
                    block.height
                ) {
                    const bounds = this._getHomeIndicatorBounds(block);
                    homeIndicators.left = homeIndicators.left || bounds.left < viewport.left;
                    homeIndicators.right = homeIndicators.right || bounds.right > viewport.right;
                    homeIndicators.above = homeIndicators.above || bounds.top < viewport.top;
                    homeIndicators.below = homeIndicators.below || bounds.bottom > viewport.bottom;
                }
                if (onScreen && block.connections[0] === null) {
                    if (block.offScreen(this.boundary)) {
                        this.activity.setHomeContainers(true);
                        /** Just highlight the button. */
                        /** this.boundary.show(); */
                        onScreen = false;
                    }
                }
            }

            if (
                viewport &&
                this.activity.workspaceLayoutController &&
                typeof this.activity.workspaceLayoutController.setHomeIndicators === "function"
            ) {
                this.activity.workspaceLayoutController.setHomeIndicators(homeIndicators);
            }

            if (onScreen) {
                this.activity.setHomeContainers(false);
                this.boundary.hide();
            }

            if (start > 0) {
                const duration = performance.now() - start;
                checkBoundsCount++;
                totalCheckBoundsTime += duration;
                maxCheckBoundsTime = Math.max(maxCheckBoundsTime, duration);

                if (checkBoundsCount % 25 === 0) {
                    const now = performance.now();
                    const cps = (25 / (now - lastCheckBoundsReport)) * 1000;
                    console.log(
                        `checkBounds | Avg: ${(totalCheckBoundsTime / checkBoundsCount).toFixed(
                            2
                        )}ms | Max: ${maxCheckBoundsTime.toFixed(2)}ms | Rate: ${cps.toFixed(
                            1
                        )} calls/sec`
                    );
                    maxCheckBoundsTime = 0;
                    lastCheckBoundsReport = now;
                }
            }
        };

        /**
         * Schedule a bounds check on the next animation frame.
         * Coalesces multiple calls per frame into a single O(n) scan.
         * @public
         * @returns {void}
         */
        this.scheduleCheckBounds = () => {
            if (this._checkBoundsScheduled) {
                return;
            }
            this._checkBoundsScheduled = true;
            requestAnimationFrame(() => {
                this._checkBoundsScheduled = false;
                this.checkBounds();
            });
        };

        /**
         * Move a block to a specified position and check the docks afterward.
         * @public
         * @returns{void}
         */
        this.moveBlock = (blk, x, y) => {
            this._moveBlock(blk, x, y);
            this.adjustDocks(blk, true);
        };

        /**
         * Move a block (and its label) to x, y.
         * @param - blk - block
         * @param - x - x position
         * @param - y - y position
         * @public
         * @returns {void}
         */
        this._moveBlock = (blk, x, y) => {
            const myBlock = this.blockList[blk];
            if (myBlock.container !== null) {
                /** Round position so font renders clearly. */
                myBlock.container.x = Math.floor(x + 0.5);
                myBlock.container.y = Math.floor(y + 0.5);

                this._updateSpatialGrid(blk);

                if (this._deferCheckBoundsCount > 0) {
                    this._checkBoundsPending = true;
                } else {
                    this.scheduleCheckBounds();
                }
            } else {
                console.debug("No container yet for block " + myBlock.name);
            }
        };

        /**
         * Moves all blocks except given stack
         * @param blk - exception block (the block object, not index)
         * @param dx - delta x
         * @param dy - delta y
         * @public
         * @returns {void}
         */
        this.moveAllBlocksExcept = (blk, dx, dy) => {
            // Build top-block cache if not available.
            // The cache maps each block index to its top block index,
            // avoiding repeated O(depth) findTopBlock walks.
            if (this._topBlockCache === null) {
                this._topBlockCache = new Map();
                const roots = new Map();
                for (let i = 0; i < this.blockList.length; i++) {
                    if (!this.blockList[i] || this.blockList[i].trash) continue;
                    this._topBlockCache.set(i, this.findTopBlock(i, roots));
                }
            }

            const blkIdx = this.blockList.indexOf(blk);
            const excludeTop = blkIdx >= 0 ? this._topBlockCache.get(blkIdx) : -1;

            this._beginDeferCheckBounds();
            for (let i = 0; i < this.blockList.length; i++) {
                if (!this.blockList[i] || this.blockList[i].trash) continue;
                if (this._topBlockCache.get(i) !== excludeTop) {
                    this.moveBlockRelativeBatched(i, dx, dy);
                }
            }
            this._endDeferCheckBounds();
        };

        /**
         * Update the block labels.
         * When we create new blocks, we may not have assigned the value yet.
         * @param - blk - block
         * @public
         * @returns {void}
         */
        this.updateBlockText = blk => {
            const myBlock = this.blockList[blk];
            let maxLength = 8;
            if (myBlock.text === null) {
                return;
            }

            let label;
            let obj;
            let attr;
            switch (myBlock.name) {
                case "loadFile":
                    try {
                        label = myBlock.value[0].toString();
                        if (label.trim() === "") {
                            label = _("open file");
                        }
                    } catch (e) {
                        label = _("open file");
                    }
                    maxLength = 10;
                    break;
                case "audiofile":
                    try {
                        if (myBlock.value[0] === null) {
                            label = _("audio file");
                        } else {
                            label = myBlock.value[0].toString();
                            if (label.trim() === "") {
                                label = _("audio file");
                            } else if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                                label = label.slice(0, STRINGLEN) + "...";
                            }
                        }
                    } catch (e) {
                        label = _("audio file");
                    }
                    if (label === _("audio file")) {
                        maxLength = label.length;
                    }
                    break;
                case "solfege":
                    if (myBlock.value === null) myBlock.value = "sol";
                    obj = splitSolfege(myBlock.value);
                    label = i18nSolfege(obj[0]);
                    attr = obj[1];
                    if (attr !== NATURAL) {
                        label += attr;
                    }
                    break;
                case "scaledegree2":
                    if (myBlock.value === null) myBlock.value = "4";
                    obj = splitScaleDegree(myBlock.value);
                    label = obj[0];
                    attr = obj[1];
                    if (attr !== NATURAL) {
                        label += attr;
                    }
                    break;
                case "customNote":
                    label = _(myBlock.value);
                    break;
                case "eastindiansolfege":
                    if (myBlock.value === null) myBlock.value = "sol";
                    obj = splitSolfege(myBlock.value);
                    label = WESTERN2EISOLFEGENAMES[obj[0]];
                    attr = obj[1];
                    if (attr !== NATURAL) {
                        label += attr;
                    }
                    break;
                case "modename":
                    if (myBlock.value === null) {
                        myBlock.value = DEFAULTMODE;
                    }
                    label = _(myBlock.value); /** + ' ' + getModeNumbers(myBlock.value); */
                    break;
                case "chordname":
                    if (myBlock.value === null) {
                        myBlock.value = DEFAULTCHORD;
                    }
                    label = _(myBlock.value);
                    break;
                case "accidentalname":
                case "intervalname":
                    if (myBlock.value === null) {
                        switch (myBlock.name) {
                            case "accidentalname":
                                myBlock.value = DEFAULTACCIDENTAL;
                                break;
                            case "intervalname":
                                myBlock.value = DEFAULTINTERVAL;
                                break;
                        }
                    }
                    obj = myBlock.value.split(" ");
                    label = `${_(obj[0])} ${obj[1]}`;
                    break;
                case "grid":
                    label = _(myBlock.value);
                    break;
                case "drumname": {
                    if (myBlock.value === null) myBlock.value = DEFAULTDRUM;
                    const drum = DRUMNAMES.find(entry => entry[1] === myBlock.value);
                    label = drum?.[5] ?? _(myBlock.value);
                    break;
                }
                case "filtertype":
                case "effectsname":
                case "voicename":
                case "oscillatortype":
                case "invertmode":
                    if (myBlock.value === null) {
                        switch (myBlock.name) {
                            case "filtertype":
                                myBlock.value = DEFAULTFILTERTYPE;
                                break;
                            case "effectsname":
                                myBlock.value = DEFAULTEFFECT;
                                break;
                            case "voicename":
                                myBlock.value = DEFAULTVOICE;
                                break;
                            case "oscillatortype":
                                myBlock.value = DEFAULTOSCILLATORTYPE;
                                break;
                            case "invertmode":
                                myBlock.value = DEFAULTINVERT;
                                break;
                        }
                    }
                    label = _(myBlock.value);
                    break;
                case "noisename":
                    label = getNoiseName(myBlock.value);
                    break;
                case "temperamentname":
                    // eslint-disable-next-line no-case-declarations
                    const temperaments = getTemperamentsList();
                    label = myBlock.value || _(temperaments[0][1]);
                    for (let i = 0; i < temperaments.length; i++) {
                        if (temperaments[i][1] === myBlock.value) {
                            if (temperaments[i][0].length === 0) {
                                label = temperaments[i][2];
                            } else {
                                label = temperaments[i][0];
                            }
                            break;
                        }
                    }
                    break;
                case "wrapmode":
                    if (myBlock.value === "on") {
                        label = _("on2");
                    } else {
                        label = _("off");
                    }
                    break;
                case "boolean":
                    if (myBlock.value) {
                        label = _("true");
                    } else {
                        label = _("false");
                    }
                    break;
                default:
                    if (myBlock.value === null) {
                        label = "";
                    } else if (typeof myBlock.value !== "string") {
                        label = myBlock.value.toString();
                    } else {
                        label = _(myBlock.value);
                    }
                    break;
            }

            if (!myBlock.hasWideLabel() && label.length > maxLength) {
                label = label.slice(0, maxLength - 1) + "...";
            }

            myBlock.text.text = label;

            /** Make sure text is on top. */
            const z = myBlock.container.children.length - 1;
            myBlock.container.setChildIndex(myBlock.text, z);

            if (myBlock.loadComplete) {
                myBlock.container.updateCache();
            } else {
                console.debug("Load not yet complete for (" + blk + ") " + myBlock.name);
            }
        };

        /**
         * Find the top block in the stack.
         * @param - blk - block
         * @param {Map|null} roots - resolved ancestor paths for a batch of lookups
         * @public
         * @returns blk
         */
        this.findTopBlock = (blk, roots = null) => {
            /** Find the top block in a stack. */
            if (blk === null) {
                return null;
            }

            let myBlock = this.blockList[blk];
            if (myBlock.connections === null) {
                return blk;
            }

            if (myBlock.connections.length === 0) {
                return blk;
            }

            /** Test for corrupted-connection scenario. */
            if (
                myBlock.connections.length > 1 &&
                myBlock.connections[0] !== null &&
                myBlock.connections[0] === last(myBlock.connections)
            ) {
                console.debug(
                    "WARNING: CORRUPTED BLOCK DATA. Block " +
                        myBlock.name +
                        " (" +
                        blk +
                        ") is connected to the same block " +
                        this.blockList[myBlock.connections[0]].name +
                        " (" +
                        myBlock.connections[0] +
                        ") twice."
                );
                return blk;
            }

            const path = roots === null ? null : [];
            let topBlockLoop = 0;
            while (myBlock.connections[0] !== null) {
                if (roots !== null && roots.has(blk)) {
                    blk = roots.get(blk);
                    break;
                }
                topBlockLoop += 1;
                if (topBlockLoop > 2 * this.blockList.length) {
                    /** Could happen if the block data is malformed. */
                    console.debug("infinite loop finding topBlock?");
                    if (myBlock.garbage) {
                        console.debug(myBlock.blockIndex + " " + myBlock.name);
                    }
                    return blk;
                }
                if (path !== null) path.push(blk);
                blk = myBlock.connections[0];
                myBlock = this.blockList[blk];
            }

            // Only share paths that reached a root, not malformed-data fallback results.
            if (roots !== null) {
                roots.set(blk, blk);
                for (const index of path) roots.set(index, blk);
            }
            return blk;
        };

        /**
         * Checks if two blocks are of the same flow generation.
         * @param - firstblk
         * @param - childblk
         * @public
         * @returns boolean
         */
        this.sameGeneration = (firstBlk, childBlk) => {
            if (firstBlk === null || childBlk === null) {
                return false;
            }

            if (firstBlk === childBlk) {
                return true;
            }

            let myBlock = this.blockList[firstBlk];
            if (myBlock.connections === null) {
                return false;
            }

            if (myBlock.connections.length === 0) {
                return false;
            }

            let bottomBlockLoop = 0;
            while (last(myBlock.connections) !== null) {
                bottomBlockLoop += 1;
                if (bottomBlockLoop > 2 * this.blockList.length) {
                    /** Could happen if the block data is malformed. */

                    console.debug("infinite loop finding bottomBlock?");
                    break;
                }
                const blk = last(myBlock.connections);
                myBlock = this.blockList[blk];
                if (blk === childBlk) {
                    return true;
                }
            }

            return false;
        };

        /**
         * Check if there is a block type in any of the stacks.
         * @param - thisBlock - new variable
         * @param - names - names of blocks
         * @private
         * @returns boolean
         */
        this._blockInStack = (thisBlock, namesOrPredicate) => {
            /** Is there a block of any of these names/predicates in this stack? */
            let counter = 0;
            while (thisBlock !== null) {
                const matched =
                    typeof namesOrPredicate === "function"
                        ? namesOrPredicate(this.blockList[thisBlock])
                        : namesOrPredicate.includes(this.blockList[thisBlock].name);
                if (matched) {
                    return true;
                }

                if (this.blockList[thisBlock].connections.length > 1) {
                    thisBlock = last(this.blockList[thisBlock].connections);
                } else {
                    thisBlock = null;
                }

                /** Just in case there is a loop in the block list. */
                counter += 1;
                if (counter > this.blockList.length) {
                    console.debug("infinite loop finding block name in stack");
                    break;
                }
            }

            return false;
        };

        /**
         * Find the bottom block in the stack.
         * @param - blk - block
         * @public
         * @returns blk
         */
        this.findBottomBlock = blk => {
            /** Find the bottom block in a stack. */
            if (blk === null) {
                return null;
            }

            let myBlock = this.blockList[blk];
            if (myBlock.connections === null) {
                return blk;
            }

            if (myBlock.connections.length === 0) {
                return blk;
            }

            let bottomBlockLoop = 0;
            while (last(myBlock.connections) !== null) {
                bottomBlockLoop += 1;
                if (bottomBlockLoop > 2 * this.blockList.length) {
                    /** Could happen if the block data is malformed. */

                    console.debug("infinite loop finding bottomBlock?");
                    break;
                }
                blk = last(myBlock.connections);
                myBlock = this.blockList[blk];
            }

            return blk;
        };

        /**
         * Count all the blocks in the stack starting from blk.
         * @param - blk - block
         * @private
         * c = 0
         * @returns c
         */
        this._countBlocksInStack = blk => {
            let c = 0;
            if (blk !== null) {
                c += 1;

                for (let i = 1; i < this.blockList[blk].connections.length; i++) {
                    c += this._countBlocksInStack(this.blockList[blk].connections[i]);
                }
            }

            return c;
        };

        /**
         * Find any block with null in its first connection.
         * Push them onto the stackList.
         * @public
         * @returns {void}
         */
        this.findStacks = () => {
            this.stackList = [];
            for (let i = 0; i < this.blockList.length; i++) {
                if (!this.blockList[i] || this.blockList[i].trash) continue;
                if (this.blockList[i].connections[0] === null) {
                    this.stackList.push(i);
                }
            }
        };

        /**
         * Find any clamp blocks.
         * @private
         * @returns {void}
         */
        this._findClamps = () => {
            this._expandablesList = [];
            this.findStacks(); /** We start by finding the stacks */
            for (let i = 0; i < this.stackList.length; i++) {
                this._searchCounter = 0;
                this._searchForExpandables(this.stackList[i]);
            }

            this._searchForArgFlow();
        };

        /**
         * Find any expandable arg blocks.
         * @public
         * @returns {void}
         */
        this._findTwoArgs = () => {
            this._expandablesList = [];
            for (let i = 0; i < this.blockList.length; i++) {
                if (!this.blockList[i] || this.blockList[i].trash) continue;
                if (this.blockList[i].isArgBlock() && this.blockList[i].isExpandableBlock()) {
                    this._expandablesList.push(i);
                } else if (this.blockList[i].isTwoArgBlock()) {
                    this._expandablesList.push(i);
                }
            }
            this._expandablesList.sort(
                (a, b) => this._getNestingDepth(a) - this._getNestingDepth(b)
            );
        };

        /**
         * Search for argument flow blocks.
         * @private
         * @returns{void}
         */
        this._searchForArgFlow = () => {
            for (const [blk, block] of this.blockList.entries()) {
                if (!block || block.trash) continue;
                if (block.isArgFlowClampBlock()) {
                    this._searchCounter = 0;
                    this._searchForExpandables(blk);
                    this._expandablesList.push(blk);
                }
            }
        };

        /**
         * Search for expandable blocks below blk in stack.
         * @param - blk - block
         * @private
         * @returns {void}
         */
        this._searchForExpandables = blk => {
            let c;
            while (
                blk !== null &&
                this.blockList[blk] !== null &&
                this.blockList[blk] !== undefined &&
                !this.blockList[blk].isValueBlock()
            ) {
                /** More checks for malformed or corrupted block data. */
                this._searchCounter += 1;
                if (this._searchCounter > 2 * this.blockList.length) {
                    console.debug(
                        "infinite loop searching for Expandables? " + this._searchCounter
                    );

                    console.debug(blk + " " + this.blockList[blk].name);
                    break;
                }

                if (this.blockList[blk].isClampBlock()) {
                    this._expandablesList.push(blk);
                    c = this.blockList[blk].connections.length - 2;
                    this._searchForExpandables(this.blockList[blk].connections[c]);
                    if (this.blockList[blk].name === "ifthenelse") {
                        /** search top clamp too */
                        c = 2;
                        this._searchForExpandables(this.blockList[blk].connections[c]);
                    }
                } else if (this.blockList[blk].isArgClamp()) {
                    this._expandablesList.push(blk);
                }

                if (this.blockList[blk].connections.length > 1) {
                    blk = last(this.blockList[blk].connections);
                } else {
                    /** A value block only connects back to its parent, so end the search here. */
                    blk = null;
                }
            }
        };

        /**
         * Expand two-arg blocks as needed.
         * @private
         * @returns {void}
         */
        this._expandTwoArgs = () => {
            this._findTwoArgs();
            this._adjustExpandableTwoArgBlock(this._expandablesList);
            this.activity.refreshCanvas();
        };

        /**
         * Expand expandable clamp blocks as needed.
         * @private
         * @returns {void}
         */
        this._expandClamps = () => {
            this._findClamps();
            this.clampBlocksToCheck = [];
            for (let i = 0; i < this._expandablesList.length; i++) {
                if (this.blockList[this._expandablesList[i]].name === "ifthenelse") {
                    this.clampBlocksToCheck.push([this._expandablesList[i], 0]);
                    this.clampBlocksToCheck.push([this._expandablesList[i], 1]);
                } else {
                    this.clampBlocksToCheck.push([this._expandablesList[i], 0]);
                }
            }

            this.adjustExpandableClampBlock();
            this.activity.refreshCanvas();
        };

        /**
         * Some blocks, e.g., sensor blocks for Butia, change their
           appearance depending upon if they have been enabled or
           disabled. If they have, change their disabled status
         * @param - name
         * @param - flag
         * @public
         * @returns {void}
         */
        this.changeDisabledStatus = (name, flag) => {
            for (const myBlock of this.blockList) {
                if (!myBlock || myBlock.trash) continue;
                if (myBlock.name === name) {
                    myBlock.protoblock.disabled = flag;
                    myBlock.regenerateArtwork(false);
                }
            }
        };

        /**
         * Unhighlight all blocks.
         * @public
         * @returns {void}
         */
        this.unhighlightAll = () => {
            if (!this.visible) {
                return;
            }

            // Drag and snap feedback can highlight artwork outside this queue.
            // Cancel pending playback transitions before clearing every block.
            this._highlightQueue.length = 0;
            this._renderedHighlight = null;
            this.highlightedBlock = null;
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                if (typeof block.unhighlight === "function") {
                    block.unhighlight();
                }
            }
        };

        /**
         * Unhighlight a block
         * @public
         * return {void}
         */
        this.unhighlight = blk => {
            if (!this.visible) {
                return;
            }

            let thisBlock = blk;
            if (blk === null) {
                thisBlock = this.highlightedBlock;
            }

            if (thisBlock !== null) {
                this._queueHighlightState(thisBlock, false);
            }

            if (this.highlightedBlock === thisBlock) {
                this.highlightedBlock = null;
            }
        };

        /**
         * Highlight a block
         * @param - blk - block
         * @param - unhighlight - new variable
         * @public
         * @returns {void}
         */
        this.highlight = (blk, unhighlight) => {
            if (!this.visible) {
                return;
            }

            if (blk !== null) {
                // Re-highlighting the block that is already highlighted would queue a
                // redundant off/on pair, so only clear a *different* block.
                if (unhighlight && this.highlightedBlock !== blk) {
                    this.unhighlight(null);
                }

                this._queueHighlightState(blk, true);
                this.highlightedBlock = blk;
            }
        };

        this._snapTargetBlock = null;
        this._snapIndicatorShape = null;

        /**
         * Resolves snap indicator colors from CSS tokens in tokens.css,
         * falling back to default golden values if tokens or computed styles are unavailable.
         * @private
         * @returns {{ stroke: string, fill: string }}
         */
        this._getSnapIndicatorColors = () => {
            let stroke = "";
            let fill = "";
            if (
                typeof getComputedStyle !== "undefined" &&
                typeof document !== "undefined" &&
                document.body
            ) {
                const style = getComputedStyle(document.body);
                stroke = style.getPropertyValue("--color-snap-indicator-stroke").trim();
                fill = style.getPropertyValue("--color-snap-indicator-fill").trim();
            }
            // Primary values come from tokens.css; fallback for headless test environments
            return {
                stroke: stroke || "rgba(255, 215, 0, 0.95)",
                fill: fill || "rgba(255, 215, 0, 0.35)"
            };
        };

        /**
         * Show visual snap indicator on target block and connection point.
         * @param {object} candidate - { targetBlock, connectionIndex, dockX, dockY }
         * @public
         * @returns {void}
         */
        this.showSnapIndicator = candidate => {
            if (!candidate) {
                this.hideSnapIndicator();
                return;
            }

            // Highlight target block
            if (this._snapTargetBlock !== candidate.targetBlock) {
                if (this._snapTargetBlock !== null && this.blockList[this._snapTargetBlock]) {
                    this.blockList[this._snapTargetBlock].unhighlight();
                }
                this._snapTargetBlock = candidate.targetBlock;
                if (this.blockList[candidate.targetBlock]) {
                    this.blockList[candidate.targetBlock].highlight();
                }
            }

            // Create or position glowing docking indicator circle
            if (!this._snapIndicatorShape && typeof createjs !== "undefined" && createjs.Shape) {
                this._snapIndicatorShape = new createjs.Shape();
                if (
                    this.activity &&
                    this.activity.blocksContainer &&
                    typeof this.activity.blocksContainer.addChild === "function"
                ) {
                    this.activity.blocksContainer.addChild(this._snapIndicatorShape);
                }
            }

            if (this._snapIndicatorShape) {
                const colors = this._getSnapIndicatorColors();
                if (typeof this._snapIndicatorShape.graphics.clear === "function") {
                    this._snapIndicatorShape.graphics.clear();
                }
                this._snapIndicatorShape.graphics
                    .setStrokeStyle(3)
                    .beginStroke(colors.stroke)
                    .beginFill(colors.fill)
                    .drawCircle(0, 0, 10);

                this._snapIndicatorShape.x = candidate.dockX;
                this._snapIndicatorShape.y = candidate.dockY;
                this._snapIndicatorShape.visible = true;
                if (
                    this.activity &&
                    this.activity.blocksContainer &&
                    typeof this.activity.blocksContainer.setChildIndex === "function" &&
                    Array.isArray(this.activity.blocksContainer.children)
                ) {
                    this.activity.blocksContainer.setChildIndex(
                        this._snapIndicatorShape,
                        this.activity.blocksContainer.children.length - 1
                    );
                }
            }
        };

        /**
         * Hide visual snap indicator and unhighlight target block.
         * @public
         * @returns {void}
         */
        this.hideSnapIndicator = () => {
            if (this._snapTargetBlock !== null) {
                if (this.blockList[this._snapTargetBlock]) {
                    this.blockList[this._snapTargetBlock].unhighlight();
                }
                this._snapTargetBlock = null;
            }
            if (this._snapIndicatorShape) {
                this._snapIndicatorShape.visible = false;
            }
        };

        /**
         * Record the desired highlight state of a block, to be written to the DOM on a
         * later animation frame.
         *
         * Repeated requests for the state a block is already heading to collapse into
         * one, but a highlight that is superseded within the same frame is still
         * rendered for one frame rather than being dropped.
         *
         * The queue itself holds nothing once it drains. What outlives it is
         * _renderedHighlight, the block currently drawn lit, which is what lets the
         * next highlight turn its predecessor off in the same frame. Should the
         * artwork be regenerated under it, the worst case is one redundant
         * unhighlight() on whatever now occupies that index.
         * @private
         * @param - blk - block number
         * @param - state - true to highlight, false to unhighlight
         * @returns {void}
         */
        this._queueHighlightState = (blk, state) => {
            const queue = this._highlightQueue;

            // Where is this block headed once everything already queued has been
            // drawn? Nowhere pending means it is wherever it is drawn right now.
            let heading = this._renderedHighlight === blk;
            for (let i = queue.length - 1; i >= 0; i--) {
                if (queue[i].blk === blk) {
                    heading = queue[i].state;
                    break;
                }
            }
            if (heading === state) {
                // Already heading to this state, so this request adds nothing.
                return;
            }

            queue.push({ blk, state });

            // Bound how far one block can run ahead. The first pending entry is left
            // alone so the state it is about to be drawn in still gets a frame; whole
            // on/off cycles are dropped after it, which keeps the alternation and so
            // leaves the block ending in the state last asked for.
            let mine = [];
            const indices = () => {
                mine = [];
                for (let i = 0; i < queue.length; i++) {
                    if (queue[i].blk === blk) mine.push(i);
                }
            };
            indices();
            while (mine.length > MAXPENDINGPERBLOCK) {
                queue.splice(mine[2], 1);
                queue.splice(mine[1], 1);
                indices();
            }

            // Drop the oldest transitions rather than the newest: a highlight that
            // is this far behind would be drawn long after the block ran, and the
            // tail is what determines where the highlight finally rests.
            while (queue.length > MAXPENDINGHIGHLIGHTS) {
                queue.shift();
            }

            this._scheduleHighlightFlush();
        };

        /**
         * Schedule a flush of the highlight queue on the next animation frame.
         * @private
         * @returns {void}
         */
        this._scheduleHighlightFlush = () => {
            if (this._highlightScheduled) {
                return;
            }

            this._highlightScheduled = true;
            requestAnimationFrame(() => {
                this._flushHighlightQueue();
            });
        };

        /**
         * Advance the highlight by one block, batching the frame's artwork writes
         * together.
         *
         * Every pending unhighlight is applied, but only one block is lit per frame:
         * a block stays lit until its successor is actually drawn, and the two are
         * swapped within the same frame. That keeps each executed block on screen for
         * a whole frame without ever showing two highlights at once, which is what a
         * per-block queue does when several blocks run between two frames.
         * @private
         * @returns {void}
         */
        this._flushHighlightQueue = () => {
            this._highlightScheduled = false;

            const draw = (blk, state) => {
                const block = this.blockList[blk];
                if (!block || block.trash) {
                    return;
                }
                if (state) {
                    block.highlight();
                } else if (typeof block.unhighlight === "function") {
                    block.unhighlight();
                }
            };

            const queue = this._highlightQueue;
            while (queue.length > 0) {
                const next = queue[0];

                if (!next.state) {
                    queue.shift();
                    draw(next.blk, false);
                    if (this._renderedHighlight === next.blk) {
                        this._renderedHighlight = null;
                    }
                    continue;
                }

                queue.shift();
                const block = this.blockList[next.blk];
                // Match Block.highlight()'s artwork guards before clearing the
                // predecessor. An undrawable entry must not consume this frame.
                if (
                    !block ||
                    block.trash ||
                    block.inCollapsed ||
                    !block.container?.visible ||
                    !block.bitmap ||
                    (!block.bitmap.visible && !block.disconnectedBitmap?.visible)
                ) {
                    continue;
                }

                // One drawable block lit per frame; the rest wait for the next one.
                if (this._renderedHighlight !== null && this._renderedHighlight !== next.blk) {
                    draw(this._renderedHighlight, false);
                }
                draw(next.blk, true);
                this._renderedHighlight = next.blk;
                break;
            }

            if (queue.length > 0) {
                this._scheduleHighlightFlush();
            }
        };

        /**
         * Hide all of the blocks.
         * @public
         * return {void}
         */
        this.hide = () => {
            for (const block of this.blockList) {
                if (block) block.hide();
            }
            // Stop EaselJS from ticking/drawing every block container while hidden
            if (this.activity.blocksContainer) {
                this.activity.blocksContainer.visible = false;
                this.activity.blocksContainer.tickChildren = false;
            }
            this.visible = false;
        };

        /**
         * Show all the blocks.
         * @public
         * return {void}
         */
        this.show = () => {
            if (this.activity.blocksContainer) {
                this.activity.blocksContainer.visible = true;
                this.activity.blocksContainer.tickChildren = true;
            }
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                block.show();
            }
            this.visible = true;
        };

        /**
         * Make a new block with connections
         * @param - name - new variable
         * @param - blockOffset - new variable
         * @param - connections
         * @param - postProcess
         * @param - postProcessArg - Post process Argument
         * @private
         * @returns {void}
         */
        this._makeNewBlockWithConnections = (
            name,
            blockOffset,
            connections,
            postProcess,
            postProcessArg
        ) => {
            const myBlock = this.makeNewBlock(name, postProcess, postProcessArg);
            if (myBlock === null) {
                console.debug("could not make block " + name);
                return;
            }

            for (let c = 0; c < connections.length; c++) {
                if (c === myBlock.docks.length) {
                    break;
                }
                if (connections[c] === null) {
                    myBlock.connections.push(null);
                } else {
                    myBlock.connections.push(connections[c] + blockOffset);
                }
            }
        };

        /**
         * Create new block
         * @param - name
         * @param - postProcess
         * @param - postProcessArg
         * @public
         * @returns {void}
         */
        this.makeNewBlock = (name, postProcess, postProcessArg) => {
            /**
             * Create a new block
             */
            if (this.protoBlockDict[name] === null || this.protoBlockDict[name] === undefined) {
                console.debug("makeNewBlock: no prototype for " + name);
                return null;
            }

            /** Deprecated: If we drag in a synth block, we need to load the synth. */
            if (["sine", "sawtooth", "triangle", "square"].includes(name)) {
                this.activity.logo.synth.loadSynth(0, name);
            }

            if (
                [
                    "namedbox",
                    "nameddo",
                    "namedcalc",
                    "nameddoArg",
                    "namedcalcArg",
                    "outputtools"
                ].includes(name)
            ) {
                this.blockList.push(new Block(this.protoBlockDict[name], this, postProcessArg[1]));
            } else if (name === "namedarg") {
                this.blockList.push(
                    new Block(this.protoBlockDict[name], this, "arg " + postProcessArg[1])
                );
            } else {
                this.blockList.push(new Block(this.protoBlockDict[name], this));
            }

            if (last(this.blockList) === null) {
                /** Should never happen */

                console.debug("failed to make protoblock for " + name);
                return null;
            }

            /** We copy the dock because expandable blocks modify it. */
            const myBlock = last(this.blockList);
            // Cache the block's index for O(1) lookups instead of
            // O(N) blockList.indexOf() scans.
            myBlock.blockIndex = this.blockList.length - 1;
            // Tag with the load this block belongs to, so a stale
            // cleanupAfterLoad() completion from an abandoned load can be
            // told apart from one belonging to whatever load is active now.
            myBlock._loadGeneration = this._activeLoadGeneration;
            myBlock.copySize();

            /** We may need to do some postProcessing to the block */
            myBlock.postProcess = postProcess;
            myBlock.postProcessArg = postProcessArg;

            /** We need a container for the block graphics. */
            myBlock.container = new createjs.Container();
            this.activity.blocksContainer.addChild(myBlock.container);
            myBlock.container.snapToPixelEnabled = true;
            myBlock.container.x = 0;
            myBlock.container.y = 0;

            // Support viewport culling via _viewportVisible (eye icon takes priority).
            myBlock.container._origIsVisible = myBlock.container.isVisible;
            myBlock.container.isVisible = function () {
                if (!myBlock._viewportVisible) {
                    // During a drag, show blocks in the active drag group even
                    // if they are off-screen, so the user sees the entire stack
                    // follow the cursor smoothly instead of "popping in" on release.
                    if (
                        myBlock.blocks &&
                        myBlock.blocks._dragActiveGroup &&
                        myBlock.blocks._dragActiveGroup.has(myBlock.blockIndex)
                    ) {
                        return this._origIsVisible.call(this);
                    }
                    return false;
                }
                return this._origIsVisible.call(this);
            };

            this._updateSpatialGrid(this.blockList.length - 1);

            /** and we need to load the images into the container. */
            myBlock.imageLoad();
            return myBlock;
        };

        /**
         * Make new blocks from proto block, which is called from Palettes
         * @param - name
         * @param - arg - argument
         * @public
         * @returns {void}
         */
        this.makeBlock = (name, arg) => {
            let postProcess;
            const that = this;
            postProcess = args => {
                const thisBlock = args[0];
                const value = args[1];
                that.blockList[thisBlock].value = value;
                switch (that.blockList[thisBlock].name) {
                    case "drumname":
                    case "effectsname":
                    case "voicename":
                    case "oscillatortype":
                    case "invertmode":
                    case "filtertype":
                    case "noisename":
                        that.blockList[thisBlock].text.text = _(value);
                        break;
                    case "temperamentname":
                        // eslint-disable-next-line no-case-declarations
                        const temperaments = getTemperamentsList();
                        that.blockList[thisBlock].text.text = _(temperaments[0][1]);
                        for (let i = 0; i < temperaments.length; i++) {
                            if (temperaments[i][1] === value) {
                                that.blockList[thisBlock].text.text = temperaments[i][0];
                                break;
                            }
                        }
                        break;
                    case "wrapmode":
                        if (value === "on") {
                            that.blockList[thisBlock].text.text = _("on2");
                        } else {
                            that.blockList[thisBlock].text.text = _("off");
                        }
                        break;
                    case "boolean":
                        if (value) {
                            that.blockList[thisBlock].text.text = _("true");
                        } else {
                            that.blockList[thisBlock].text.text = _("false");
                        }
                        break;
                    default:
                        that.blockList[thisBlock].text.text =
                            value !== null && value !== undefined ? _(value.toString()) : value;
                        break;
                }

                that.blockList[thisBlock].container.updateCache();
            };

            let postProcessArg = null;
            let thisBlock = this.blockList.length;
            if (name === "start") {
                postProcess = thisBlock => {
                    that.blockList[thisBlock].value = that.turtles.getTurtleCount();
                    that.turtles.addTurtle(that.blockList[thisBlock]);
                };

                postProcessArg = thisBlock;
            } else if (name === "outputtools") {
                postProcess = args => {
                    that.blockList[thisBlock].value = null;
                    that.blockList[thisBlock].privateData = args[1];
                };
                postProcessArg = [thisBlock, arg];
            } else if (name === "text") {
                postProcessArg = [thisBlock, _("text")];
            } else if (name === "boolean") {
                postProcessArg = [thisBlock, true];
            } else if (name === "solfege") {
                postProcessArg = [thisBlock, "sol"];
            } else if (name === "scaledegree2") {
                postProcessArg = [thisBlock, "5"];
            } else if (name === "customNote") {
                const len = this.activity.logo.synth.startingPitch.length;
                postProcessArg = [
                    thisBlock,
                    this.activity.logo.synth.startingPitch.substring(0, len - 1) +
                        "(+0" +
                        CENTSSYMBOL +
                        ")"
                ];
            } else if (name === "notename") {
                postProcessArg = [thisBlock, "G"];
            } else if (name === "drumname") {
                postProcessArg = [thisBlock, DEFAULTDRUM];
            } else if (name === "effectsname") {
                postProcessArg = [thisBlock, DEFAULTEFFECT];
            } else if (name === "filtertype") {
                postProcessArg = [thisBlock, DEFAULTFILTER];
            } else if (name === "oscillatortype") {
                postProcessArg = [thisBlock, DEFAULTOSCILLATORTYPE];
            } else if (name === "voicename") {
                postProcessArg = [thisBlock, DEFAULTVOICE];
            } else if (name === "noisename") {
                postProcessArg = [thisBlock, DEFAULTNOISE];
            } else if (name === "eastindiansolfege") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = v;
                    that.blockList[b].text.text = WESTERN2EISOLFEGENAMES[v];
                    that.blockList[b].container.updateCache();
                };

                postProcessArg = [thisBlock, "sol"];
            } else if (name === "modename") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = v;
                    that.blockList[b].text.text = v;
                    that.blockList[b].container.updateCache();
                };

                postProcessArg = [thisBlock, DEFAULTMODE];
            } else if (name === "chordname") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = v;
                    that.blockList[b].text.text = v;
                    that.blockList[b].container.updateCache();
                };

                postProcessArg = [thisBlock, DEFAULTCHORD];
            } else if (name === "accidentalname") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = v;
                    const o = v.split(" ");
                    that.blockList[b].text.text = `${_(o[0])} ${o[1]}`;
                    that.blockList[b].container.updateCache();
                };

                postProcessArg = [thisBlock, DEFAULTACCIDENTAL];
            } else if (name === "intervalname") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = v;
                    const o = v.split(" ");
                    that.blockList[b].text.text = `${_(o[0])} ${o[1]}`;
                    that.blockList[b].container.updateCache();
                };

                postProcessArg = [thisBlock, DEFAULTINTERVAL];
            } else if (name === "temperamentname") {
                postProcessArg = [thisBlock, DEFAULTTEMPERAMENT];
            } else if (name === "invertmode") {
                postProcessArg = [thisBlock, DEFAULTINVERT];
            } else if (name === "number") {
                postProcess = args => {
                    const b = args[0];
                    const v = Number(args[1]);
                    that.blockList[b].value = v;
                    that.blockList[b].text.text = v.toString();
                    that.blockList[b].container.updateCache();
                };

                postProcessArg = [thisBlock, NUMBERBLOCKDEFAULT];
            } else if (name === "loudness" || name === "pitchness") {
                postProcess = () => {
                    that.activity.logo.initMediaDevices();
                };
            } else if (name === "media") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = v;
                    if (v === null) {
                        that.blockList[b].image = "images/load-media.svg";
                    } else {
                        that.blockList[b].image = null;
                    }
                };

                postProcessArg = [thisBlock, null];
            } else if (name === "camera") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = CAMERAVALUE;
                    if (v === null) {
                        that.blockList[b].image = "images/camera.svg";
                    } else {
                        that.blockList[b].image = null;
                    }
                };

                postProcessArg = [thisBlock, null];
            } else if (name === "video") {
                postProcess = args => {
                    const b = args[0];
                    const v = args[1];
                    that.blockList[b].value = VIDEOVALUE;
                    if (v === null) {
                        that.blockList[b].image = "images/video.svg";
                    } else {
                        that.blockList[b].image = null;
                    }
                };

                postProcessArg = [thisBlock, null];
            } else if (name === "loadFile") {
                postProcess = args => {
                    that.updateBlockText(args[0]);
                };

                postProcessArg = [thisBlock, null];
            } else if (
                [
                    "storein2",
                    "namedbox",
                    "nameddo",
                    "namedcalc",
                    "nameddoArg",
                    "namedcalcArg",
                    "namedarg"
                ].includes(name)
            ) {
                postProcess = args => {
                    that.blockList[thisBlock].value = null;
                    that.blockList[thisBlock].privateData = args[1];
                };

                postProcessArg = [thisBlock, arg];
            } else if (name === "newnote") {
                postProcess = () => {};
                postProcessArg = [thisBlock, null];
            } else {
                postProcess = null;
            }

            let protoFound = false;
            for (const proto in that.protoBlockDict) {
                if (that.protoBlockDict[proto].name === name) {
                    if (arg === "__NOARG__") {
                        that.makeNewBlock(proto, postProcess, postProcessArg);
                        protoFound = true;
                        break;
                    } else if (that.protoBlockDict[proto].defaults[0] === arg) {
                        that.makeNewBlock(proto, postProcess, postProcessArg);
                        protoFound = true;
                        break;
                    } else if (
                        [
                            "namedbox",
                            "nameddo",
                            "namedcalc",
                            "nameddoArg",
                            "namedcalcArg",
                            "namedarg"
                        ].includes(name)
                    ) {
                        if (that.protoBlockDict[proto].defaults[0] === undefined) {
                            that.makeNewBlock(proto, postProcess, postProcessArg);
                            protoFound = true;
                            break;
                        }
                    } else if (name === "storein2") {
                        postProcess = args => {
                            const c = that.blockList[thisBlock].connections[0];
                            if (args[1] === _("store in box")) {
                                that.blockList[c].privateData = _("box");
                            } else {
                                that.blockList[c].privateData = args[1];
                                if (args[1] === "box1") {
                                    that.blockList[c].overrideName = _("box1");
                                } else if (args[1] === "box2") {
                                    that.blockList[c].overrideName = _("box2");
                                } else {
                                    that.blockList[c].overrideName = args[1];
                                }
                                that.blockList[c].regenerateArtwork(false);
                            }
                        };

                        postProcessArg = [thisBlock, arg];

                        that.makeNewBlock(proto, postProcess, postProcessArg);
                        protoFound = true;
                        break;
                    } else if (name === "outputtools") {
                        if (that.protoBlockDict[proto].defaults[0] === undefined) {
                            that.makeNewBlock(proto, postProcess, postProcessArg);
                            protoFound = true;
                            break;
                        }
                    }
                }
            }

            if (!protoFound) {
                console.debug(name + " not found!!");
            }

            const blk = this.blockList.length - 1;
            const myBlock = this.blockList[blk];
            for (let i = 0; i < myBlock.docks.length; i++) {
                myBlock.connections.push(null);
            }

            /** Attach default args if any */
            const cblk = blk + 1;
            for (let i = 0; i < myBlock.protoblock.defaults.length; i++) {
                let value = myBlock.protoblock.defaults[i];

                if (myBlock.name === "action") {
                    /** Make sure we don't make two actions with the same name. */
                    value = this.findUniqueActionName(_("action"));
                    if (value !== _("action") && value !== "action") {
                        const metadata = this.actionMetadata(blk);
                        this.newNameddoBlock(value, metadata.hasReturn, metadata.hasArgs);
                        /** this.activity.palettes.hide(); */
                        this.activity.palettes.updatePalettes("action");
                        /** this.activity.palettes.show(); */
                        this.activity.palettes.showPalette("action");
                    }
                }

                thisBlock = this.blockList.length;
                if (myBlock.docks.length > i && myBlock.docks[i + 1][2] === "anyin") {
                    if (value === null) {
                        console.debug("cannot set default value");
                    } else if (typeof value === "string") {
                        postProcess = args => {
                            const b = args[0];
                            const v = args[1];
                            that.blockList[b].value = v;
                            let l = _(value.toString());
                            if (
                                !that.blockList[b].hasWideLabel() &&
                                getTextWidth(l, "bold 20pt Sans") > TEXTWIDTH
                            ) {
                                l = l.slice(0, STRINGLEN) + "...";
                            }
                            that.blockList[b].text.text = l;
                            that.blockList[b].container.updateCache();
                        };

                        this.makeNewBlock("text", postProcess, [thisBlock, value]);
                    } else {
                        postProcess = args => {
                            const b = args[0];
                            const v = Number(args[1]);
                            that.blockList[b].value = v;
                            that.blockList[b].text.text = v.toString();
                        };

                        this.makeNewBlock("number", postProcess, [thisBlock, value]);
                    }
                } else if (myBlock.docks[i + 1][2] === "textin") {
                    postProcess = args => {
                        const b = args[0];
                        const v = args[1];
                        that.blockList[b].value = v;
                        let l = _(v.toString());
                        if (
                            !that.blockList[b].hasWideLabel() &&
                            getTextWidth(l, "bold 20pt Sans") > TEXTWIDTH
                        ) {
                            l = l.slice(0, STRINGLEN) + "...";
                        }
                        that.blockList[b].text.text = l;
                    };

                    this.makeNewBlock("text", postProcess, [thisBlock, value]);
                } else if (myBlock.docks[i + 1][2] === "solfegein") {
                    postProcess = args => {
                        const b = args[0];
                        const v = args[1];
                        that.blockList[b].value = v;
                        const label = i18nSolfege(v.toString());
                        that.blockList[b].text.text = label;
                    };

                    this.makeNewBlock("solfege", postProcess, [thisBlock, value]);
                } else if (myBlock.docks[i + 1][2] === "notein") {
                    postProcess = args => {
                        const b = args[0];
                        const v = args[1];
                        that.blockList[b].value = v;
                        const label = v.toString();
                        that.blockList[b].text.text = label;
                    };

                    this.makeNewBlock("notename", postProcess, [thisBlock, value]);
                } else if (myBlock.docks[i + 1][2] === "mediain") {
                    postProcess = args => {
                        const b = args[0];
                        const v = args[1];
                        that.blockList[b].value = v;
                        if (v !== null) {
                            /** loadThumbnail(that, thisBlock, null); */
                        }
                    };

                    this.makeNewBlock("media", postProcess, [thisBlock, value]);
                } else if (myBlock.docks[i + 1][2] === "filein") {
                    postProcess = blk => {
                        that.updateBlockText(blk);
                    };
                    this.makeNewBlock("loadFile", postProcess, thisBlock);
                } else {
                    postProcess = args => {
                        const b = args[0];
                        const v = args[1];
                        that.blockList[b].value = v;
                        that.blockList[b].text.text = v.toString();
                    };

                    this.makeNewBlock("number", postProcess, [thisBlock, value]);
                }

                const myConnectionBlock = this.blockList[cblk + i];
                myConnectionBlock.connections = [blk];
                myConnectionBlock.value = value;
                myBlock.connections[i + 1] = cblk + i;
            }

            /** Generate and position the block bitmaps and labels */
            this.updateBlockPositions();
            this.adjustDocks(blk, true);
            this.activity.refreshCanvas();

            return blk;
        };

        /**
         * Invalidate the top-block cache (call when blocks are
         * added, removed, or connections change).
         * @public
         * @returns {void}
         */
        this.invalidateTopBlockCache = () => {
            this._topBlockCache = null;
        };

        /**
         * Sets up the block drag controller, which owns drag-group
         * computation, pointer-driven block movement, and dock snapping.
         * Installs delegation stubs (blockMoved, findDragGroup,
         * cacheDragGroup, clearCachedDragGroup, moveBlockRelative,
         * moveBlockRelativeBatched, moveStackRelative) on this instance.
         */
        setupBlockDragController(this);

        /**
         * Set protoblock visibility on the Action palette.
         * @param - state
         * @public
         * @returns {void}
         */
        this.setActionProtoVisibility = state => {
            /** By default, the nameddo protoblock is hidden. */
            const actionsPalette = this.activity.palettes.dict["action"];
            let stateChanged = false;
            for (let blockId = 0; blockId < actionsPalette.protoList.length; blockId++) {
                const block = actionsPalette.protoList[blockId];
                if ("nameddo" === block.name && block.defaults.length === 0) {
                    if (block.hidden === state) {
                        block.hidden = !state;
                        stateChanged = true;
                    }
                }
            }

            /** Force an update if the name has changed. */
            if (stateChanged) {
                /** this.activity.palettes.hide(); */
                this.activity.palettes.updatePalettes("action");
                /** this.activity.palettes.show(); */
            }
        };

        /**
         * Find a unique custom name for an Action block.
         * @param - name
         * @public
         * @returns {void}
         */
        this.findUniqueActionName = (name, actionBlk) => {
            /** If we have a stack named 'action', make the protoblock visible. */
            if (name === _("action") || name === "action") {
                this.setActionProtoVisibility(true);
            }

            /** Make sure we don't make two actions with the same name. */
            // Use Set for O(1) lookup instead of Array.includes() O(n)
            const actionNames = new Set();
            for (const block of this.blockList) {
                if (block && (block.name === "text" || block.name === "string") && !block.trash) {
                    const c = block.connections[0];
                    if (
                        c !== null &&
                        this.blockList[c].name === "action" &&
                        !this.blockList[c].trash
                    ) {
                        if (actionBlk !== c) {
                            actionNames.add(block.value);
                        }
                    }
                }
            }

            let i = 1;
            let value = name;
            while (actionNames.has(value)) {
                value = name + i.toString();
                i += 1;
            }

            return value;
        };

        /**
         * Finds a unique custom name for custom mode block.
         * @param - name - new variable
         * @public
         * @returns value
         */
        this.findUniqueCustomName = name => {
            // Use Set for O(1) lookup instead of Array.includes() O(n)
            const noteNames = new Set();
            for (const block of this.blockList) {
                if (block && block.name === "text" && !block.trash) {
                    const c = block.connections[0];
                    if (
                        c !== null &&
                        this.blockList[c].name === "pitch" &&
                        !this.blockList[c].trash
                    ) {
                        noteNames.add(block.value);
                    }
                }
            }

            let i = 1;
            let value = name;
            while (noteNames.has(value)) {
                value = name + i.toString();
                i += 1;
            }
            return value;
        };

        /**
         * Finds a unique custom name for temperament block.
         * @param - name - new variable
         * @public
         * @returns value
         */
        this.findUniqueTemperamentName = name => {
            // Use Set for O(1) lookup instead of Array.includes() O(n)
            const temperamentNames = new Set();
            for (const block of this.blockList) {
                if (block && block.name === "text" && !block.trash) {
                    const c = block.connections[0];
                    if (
                        c !== null &&
                        this.blockList[c].name === "temperament1" &&
                        !this.blockList[c].trash
                    ) {
                        temperamentNames.add(block.value);
                    }
                }
            }

            let i = 1;
            let value = name;
            while (temperamentNames.has(value)) {
                value = name + i.toString();
                i += 1;
            }
            return value;
        };

        /**
         * Make sure we initialize any drum with a URL name.
         * @private
         * @returns {void}
         */
        this._findDrumURLs = () => {
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                if (block.name === "text" || block.name === "string") {
                    const c = block.connections[0];
                    if (
                        c !== null &&
                        ["playdrum", "setdrum", "playnoise", "setvoice"].includes(
                            this.blockList[c].name
                        )
                    ) {
                        if (block.value.slice(0, 4) === "http") {
                            this.activity.logo.synth.loadSynth(0, block.value);
                        }
                    }
                }
            }
        };

        /**
         * Rename the block boxes.
         * @param - oldName - old name of boxes
         * @param - newName - new variable
         * @param {number[]|null} [targetIds=null] - optional block indices to restrict rename to
         * @public
         * return {number[]} indices of renamed blocks
         */
        this.renameBoxes = (oldName, newName, targetIds = null) => {
            if (oldName === newName || (!targetIds && oldName === _("box"))) {
                return [];
            }

            const targets = targetIds ? new Set(targetIds) : null;
            // Collect blocks to update for batched cache update
            const blocksToUpdate = [];
            const renamedIds = [];
            for (let idx = 0; idx < this.blockList.length; idx++) {
                if (targets && !targets.has(idx)) continue;
                const block = this.blockList[idx];
                if (!block || block.trash) continue;
                if (block.name === "text") {
                    const c = block.connections[0];
                    if (c !== null && this.blockList[c].name === "box") {
                        if (block.value === oldName) {
                            block.value = newName;
                            block.text.text = newName;
                            blocksToUpdate.push(block);
                            renamedIds.push(idx);
                        }
                    }
                }
            }

            // Batch update caches using requestAnimationFrame
            if (blocksToUpdate.length > 0) {
                requestAnimationFrame(() => {
                    for (const block of blocksToUpdate) {
                        try {
                            block.container.updateCache();
                        } catch (e) {
                            console.debug(e);
                        }
                    }
                });
            }
            return renamedIds;
        };

        /**
         * Rename Storedin boxes.
         * @param - oldName - old name of boxes
         * @param - newName - new variable
         * @param {number[]|null} [targetIds=null] - optional block indices to restrict rename to
         * @public
         * return {number[]} indices of renamed blocks
         */
        this.renameStoreinBoxes = (oldName, newName, targetIds = null) => {
            if (oldName === newName || (!targetIds && oldName === _("box"))) {
                return [];
            }

            const targets = targetIds ? new Set(targetIds) : null;
            // Collect blocks to update for batched cache update
            const blocksToUpdate = [];
            const renamedIds = [];
            for (let idx = 0; idx < this.blockList.length; idx++) {
                if (targets && !targets.has(idx)) continue;
                const block = this.blockList[idx];
                if (!block || block.trash) continue;
                if (block.name === "text") {
                    const c = block.connections[0];
                    if (c !== null && this.blockList[c].name === "storein") {
                        if (block.value === oldName) {
                            block.value = newName;
                            block.text.text = newName;
                            blocksToUpdate.push(block);
                            renamedIds.push(idx);
                        }
                    }
                } else if (block.name === "storein2") {
                    if (block.privateData === oldName) {
                        block.privateData = newName;
                        if (newName === "box1") {
                            block.overrideName = _("box1");
                        } else if (newName === "box2") {
                            block.overrideName = _("box2");
                        } else {
                            block.overrideName = newName;
                        }
                        block.regenerateArtwork();
                        blocksToUpdate.push(block);
                        renamedIds.push(idx);
                    }
                }
            }

            // Batch update caches using requestAnimationFrame
            if (blocksToUpdate.length > 0) {
                requestAnimationFrame(() => {
                    for (const block of blocksToUpdate) {
                        try {
                            block.container.updateCache();
                        } catch (e) {
                            console.debug(e);
                        }
                    }
                });
            }
            return renamedIds;
        };

        /**
         * Rename Storedin2 boxes.
         * @param - oldName - old name of boxes
         * @param - newName - new variable
         * @param {number[]|null} [targetIds=null] - optional block indices to restrict rename to
         * @public
         * return {number[]} indices of renamed blocks
         */
        this.renameStorein2Boxes = (oldName, newName, targetIds = null) => {
            if (oldName === newName || (!targetIds && oldName === _("box"))) {
                return [];
            }

            const targets = targetIds ? new Set(targetIds) : null;
            // Collect blocks to update for batched cache update
            const blocksToUpdate = [];
            const renamedIds = [];
            for (let idx = 0; idx < this.blockList.length; idx++) {
                if (targets && !targets.has(idx)) continue;
                const block = this.blockList[idx];
                if (!block || block.trash) continue;
                if (block.name === "storein2") {
                    if (block.privateData === oldName) {
                        block.privateData = newName;
                        if (newName === "box1") {
                            block.overrideName = _("box1");
                        } else if (newName === "box2") {
                            block.overrideName = _("box2");
                        } else {
                            block.overrideName = newName;
                        }
                        block.regenerateArtwork();
                        blocksToUpdate.push(block);
                        renamedIds.push(idx);
                    }
                }
            }

            // Batch update caches using requestAnimationFrame
            if (blocksToUpdate.length > 0) {
                requestAnimationFrame(() => {
                    for (const block of blocksToUpdate) {
                        try {
                            block.container.updateCache();
                        } catch (e) {
                            console.debug(e);
                        }
                    }
                });
            }
            return renamedIds;
        };

        /**
         * Rename Named boxes.
         * @param - oldName - old name of boxes
         * @param - newName - new variable
         * @param {number[]|null} [targetIds=null] - optional block indices to restrict rename to
         * @public
         * return {number[]} indices of renamed blocks
         */
        this.renameNamedboxes = (oldName, newName, targetIds = null) => {
            if (oldName === newName || (!targetIds && oldName === _("box"))) {
                return [];
            }

            const targets = targetIds ? new Set(targetIds) : null;
            // Collect blocks to update for batched cache update
            const blocksToUpdate = [];
            const renamedIds = [];
            for (let idx = 0; idx < this.blockList.length; idx++) {
                if (targets && !targets.has(idx)) continue;
                const block = this.blockList[idx];
                if (!block || block.trash) continue;
                if (block.name === "namedbox") {
                    if (block.privateData === oldName) {
                        block.privateData = newName;
                        if (newName === "box1") {
                            block.overrideName = _("box1");
                        } else if (newName === "box2") {
                            block.overrideName = _("box2");
                        } else {
                            block.overrideName = newName;
                        }
                        block.regenerateArtwork();
                        /** Update label... */
                        blocksToUpdate.push(block);
                        renamedIds.push(idx);
                    }
                }
            }

            // Batch update caches using requestAnimationFrame
            if (blocksToUpdate.length > 0) {
                requestAnimationFrame(() => {
                    for (const block of blocksToUpdate) {
                        try {
                            block.container.updateCache();
                        } catch (e) {
                            console.debug(e);
                        }
                    }
                });
            }
            return renamedIds;
        };

        /**
         * Rename Do blocks.
         * @param - oldName - old name of boxes
         * @param - newName - new variable
         * @public
         * return {void}
         */
        this.renameDos = (oldName, newName, skipBlock) => {
            if (oldName === newName) {
                return;
            }

            /** Update the blocks, do->oldName should be do->newName */
            /** Named dos are modified in a separate function below. */
            // Indexed numerically. Both the skipBlock check below and the
            // connections.indexOf slot check further down compare against
            // block numbers, and for...in would hand them a string, which is
            // never strictly equal to the number it is matched against.
            for (let blk = 0; blk < this.blockList.length; blk++) {
                if (blk === skipBlock) {
                    continue;
                }

                const myBlock = this.blockList[blk];
                if (!myBlock || myBlock.trash) {
                    continue;
                }
                const blkParent = this.blockList[myBlock.connections[0]];
                if (!blkParent) {
                    continue;
                }

                if (blkParent.connections.indexOf(blk) !== ACTION_NAME_SLOTS[blkParent.name]) {
                    continue;
                }

                const blockValue = myBlock.value;
                if (blockValue === oldName) {
                    myBlock.value = newName;
                    let label = myBlock.value;
                    if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                        label = label.slice(0, STRINGLEN) + "...";
                    }
                    myBlock.text.text = label;
                    myBlock.container.updateCache();
                }
            }
        };

        /**
         * Renames Named do blocks.
         * @param oldName
         * @param newName - new variable
         * @private
         * @returns 'do', 'doArg', 'calc', 'calcArg
         */
        this.renameNameddos = (oldName, newName) => {
            if (oldName === newName) {
                return;
            }

            const namedBlocks = new Set(["nameddo", "namedcalc", "nameddoArg", "namedcalcArg"]);

            /** Update the blocks, do->oldName should be do->newName */
            for (const blk of Object.keys(this.blockList)) {
                if (!this.blockList[blk] || this.blockList[blk].trash) {
                    continue;
                }

                if (namedBlocks.has(this.blockList[blk].name)) {
                    const targetBlock = this.blockList[blk];

                    let activeName = targetBlock.privateData || targetBlock.overrideName;
                    if (!activeName && targetBlock.protoblock && targetBlock.protoblock.defaults) {
                        activeName = targetBlock.protoblock.defaults[0];
                    }

                    if (activeName === oldName) {
                        targetBlock.privateData = newName;
                        targetBlock.overrideName = newName;
                        targetBlock.regenerateArtwork();
                    }
                }
            }

            /** Update the palette */
            const actionsPalette = this.activity.palettes.dict["action"];
            let nameChanged = false;
            for (let blockId = 0; blockId < actionsPalette.protoList.length; blockId++) {
                const block = actionsPalette.protoList[blockId];
                if (
                    namedBlocks.has(block.name) /** && block.defaults[0] !== _('action') */ &&
                    block.defaults[0] === oldName
                ) {
                    block.defaults[0] = newName;
                    nameChanged = true;
                }
            }

            /** Force an update if the name has changed. */
            if (nameChanged) {
                /** this.activity.palettes.hide(); */
                this.activity.palettes.updatePalettes("action");
                /** this.activity.palettes.show(); */
            }
        };

        /**
         * Make a new Storein block.
         * @param - name - new variable
         * @public
         * @returns {void}
         * Deprecated -- there is no need to add this block to the palette. The
         * short-from storein2 block covers all of the use cases.
         */
        this.newStoreinBlock = name => {
            if (name === null) {
                console.debug("null name passed to newStoreinBlock");
                return;
            } else if (name === undefined) {
                console.debug("undefined name passed to newStoreinBlock");
                return;
            } else if ("myStorein_" + name in this.protoBlockDict) {
                /** console.debug(name + ' already in palette'); */
                return;
            }

            /** console.debug('new storein block ' + name); */
            const myStoreinBlock = new ProtoBlock("storein");
            this.protoBlockDict["myStorein_" + name] = myStoreinBlock;
            myStoreinBlock.palette = this.activity.palettes.dict["boxes"];
            myStoreinBlock.defaults.push(name);
            myStoreinBlock.defaults.push(NUMBERBLOCKDEFAULT);
            myStoreinBlock.staticLabels.push(_("store in"), _("name"), _("value"));
            myStoreinBlock.adjustWidthToLabel();
            myStoreinBlock.twoArgBlock();
            myStoreinBlock.dockTypes[1] = "anyin";
            myStoreinBlock.dockTypes[2] = "anyin";

            if (name !== "box") {
                /** Add the new block to the top of the palette. */
                this.activity.palettes.dict["boxes"].add(myStoreinBlock, true);
            }
        };

        /**
         * Make a new Storein2 block.
         * @param - name - new variable
         * @public
         * return {void}
         */
        this.newStorein2Block = name => {
            if (name === null) {
                console.debug("null name passed to newStorein2Block");
                return;
            } else if (name === undefined) {
                console.debug("undefined name passed to newStorein2Block");
                return;
            } else if ("yourStorein2_" + name in this.protoBlockDict) {
                return;
            }

            const boxesPalette = this.activity.palettes?.dict?.["boxes"];
            const myStorein2Block = new ProtoBlock("storein2");
            this.protoBlockDict["yourStorein2_" + name] = myStorein2Block;
            myStorein2Block.palette = boxesPalette;
            myStorein2Block.defaults.push(name);
            myStorein2Block.staticLabels.push(String(name));
            myStorein2Block.adjustWidthToLabel();
            myStorein2Block.oneArgBlock();
            myStorein2Block.dockTypes[1] = "anyin";

            if (name !== "box" && boxesPalette) {
                /** Add the new block to the top of the palette. */
                boxesPalette.add(myStorein2Block, true);
            }
        };

        /**
         * Make a new Named Box block.
         * @param - name - new variable
         * @public
         * return {void}
         */
        this.newNamedboxBlock = name => {
            if (name === null) {
                console.debug("null name passed to newNamedboxBlock");
                return;
            } else if (name === undefined) {
                console.debug("undefined name passed to newNamedboxBlock");
                return;
            } else if ("myBox_" + name in this.protoBlockDict) {
                return;
            }

            const boxesPalette = this.activity.palettes?.dict?.["boxes"];
            const myBoxBlock = new ProtoBlock("namedbox");
            this.protoBlockDict["myBox_" + name] = myBoxBlock;
            myBoxBlock.palette = boxesPalette;
            myBoxBlock.defaults.push(name);
            myBoxBlock.staticLabels.push(String(name));
            myBoxBlock.parameterBlock();
            if (name === "box" || !myBoxBlock.palette) {
                return;
            }

            /** Add the new block to the top of the palette. */
            myBoxBlock.palette.add(myBoxBlock, true);
        };

        /**
         * Returns true when `name` matches a built-in default box placeholder
         * (`box`, `box1`, `box2`, etc.) or is not a non-empty string.
         * @param {*} name - Candidate box name.
         * @returns {boolean}
         * @private
         */
        this._isBuiltInBoxName = name => {
            if (typeof name !== "string" || name.length === 0) {
                return true;
            }
            return [
                "box",
                _("box"),
                "store in box",
                _("store in box"),
                "box1",
                _("box1"),
                "box2",
                _("box2")
            ].includes(name);
        };

        /**
         * Extracts the box name from a serialized block payload
         * (`"foo"`, `1`, `{ value: "foo" }`, or `{ value: 1 }`).
         * @param {*} rawValue - Serialized block metadata or runtime value.
         * @param {boolean} [allowWrapper=true] - Whether to unwrap `{ value }` metadata.
         * @returns {?string}
         * @private
         */
        this._extractBoxName = (rawValue, allowWrapper = true) => {
            if (typeof rawValue === "string") {
                return rawValue;
            }
            if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
                return String(rawValue);
            }
            if (allowWrapper && rawValue && typeof rawValue === "object") {
                if (typeof rawValue.value === "string") {
                    return rawValue.value;
                }
                if (typeof rawValue.value === "number" && Number.isFinite(rawValue.value)) {
                    return String(rawValue.value);
                }
            }
            return null;
        };

        /**
         * Ensures both `storein2` and `namedbox` palette entries exist for a
         * loaded custom box name, returning true when at least one was added.
         * @param {?string} name - Box name to register.
         * @returns {boolean}
         * @private
         */
        this._ensureBoxPaletteEntries = name => {
            if (this._isBuiltInBoxName(name)) {
                return false;
            }
            const missingStorein2 = !(`yourStorein2_${name}` in this.protoBlockDict);
            const missingNamedbox = !(`myBox_${name}` in this.protoBlockDict);
            if (!missingStorein2 && !missingNamedbox) {
                return false;
            }
            if (missingStorein2) {
                this.newStorein2Block(name);
            }
            if (missingNamedbox) {
                this.newNamedboxBlock(name);
            }
            return true;
        };

        /**
         * Make a new Local Arg block.
         * @param - blk - block
         * @private
         * @returns {void}
         */
        this._newLocalArgBlock = async name => {
            /** name === 1, 2, 3, ... */
            const blkname = "arg_" + name;
            if ("myArg_" + blkname in this.protoBlockDict) {
                return;
            }

            const myNamedArgBlock = new ProtoBlock("namedarg");
            this.protoBlockDict["myArg_" + blkname] = myNamedArgBlock;
            myNamedArgBlock.palette = this.activity.palettes.dict["action"];
            myNamedArgBlock.defaults.push(name);
            myNamedArgBlock.staticLabels.push("arg " + name);
            myNamedArgBlock.parameterBlock();

            if (blkname === "arg_1") {
                return;
            }

            myNamedArgBlock.palette.add(myNamedArgBlock, true);

            /** Force regeneration of palette after adding new block. */
            /** Add delay to avoid race condition. */
            await delayExecution(100);
            this.activity.palettes.updatePalettes("action");
        };

        /**
         * Remove any unneeded Named Do blocks.
         * @param - name
         * @private
         * @returns {void}
         */
        this._removeNamedoEntries = name => {
            /** Delete any old palette entries. */

            /** console.debug('DELETE: removing old palette entries for ' + name); */
            if (this.protoBlockDict["myDo_" + name]) {
                this.protoBlockDict["myDo_" + name].hide = true;
                delete this.protoBlockDict["myDo_" + name];
            } else if (this.protoBlockDict["myCalc_" + name]) {
                this.protoBlockDict["myCalc_" + name].hide = true;
                delete this.protoBlockDict["myCalc_" + name];
            } else if (this.protoBlockDict["myDoArg_" + name]) {
                this.protoBlockDict["myDoArg_" + name].hide = true;
                delete this.protoBlockDict["myDoArg_" + name];
            } else if (this.protoBlockDict["myCalcArg_" + name]) {
                this.protoBlockDict["myCalcArg_" + name].hide = true;
                delete this.protoBlockDict["myCalcArg_" + name];
            }
        };

        /**
         * Depending upon the form of the associated action block, we
           want to add a named do, a named calc, a named do w/args, or
           a named calc w/args.
         * @param - name
         * @param - hasReturn
         * @param - hasArgs
         * @public
         * @returns boolean
         */
        this.newNameddoBlock = (name, hasReturn, hasArgs) => {
            if (name === _("action") || name === "action") {
                /** 'action' already has its associated palette entries. */
                return false;
            }

            if (hasReturn && hasArgs) {
                return this.newNamedcalcArgBlock(name);
            } else if (!hasReturn && hasArgs) {
                return this.newNameddoArgBlock(name);
            } else if (hasReturn && !hasArgs) {
                return this.newNamedcalcBlock(name);
            } else if (this.protoBlockDict["myDo_" + name] === undefined) {
                const myDoBlock = new ProtoBlock("nameddo");
                this.protoBlockDict["myDo_" + name] = myDoBlock;
                myDoBlock.palette = this.activity.palettes.dict["action"];
                myDoBlock.defaults.push(name);
                myDoBlock.staticLabels.push(String(name));
                myDoBlock.zeroArgBlock();
                myDoBlock.palette.add(myDoBlock, true);
                this.activity.palettes.updatePalettes();
                return true;
            }

            return false;
        };

        /**
         * Make a new Named Calc block.
         * @param - name -new variable
         * @public
         * @returns boolean
         */
        this.newNamedcalcBlock = name => {
            if (this.protoBlockDict["myCalc_" + name] === undefined) {
                const myCalcBlock = new ProtoBlock("namedcalc");
                this.protoBlockDict["myCalc_" + name] = myCalcBlock;
                myCalcBlock.palette = this.activity.palettes.dict["action"];
                myCalcBlock.defaults.push(name);
                myCalcBlock.staticLabels.push(String(name));
                myCalcBlock.zeroArgBlock();
                /** Add the new block to the top of the palette. */
                myCalcBlock.palette.add(myCalcBlock, true);
                return true;
            }

            return false;
        };

        /**
         * Make a new Named Do Arg block.
         * @param - name - new variable
         * @public
         * return boolean
         */
        this.newNameddoArgBlock = name => {
            if (this.protoBlockDict["myDoArg_" + name] === undefined) {
                const myDoArgBlock = new ProtoBlock("nameddoArg");
                this.protoBlockDict["myDoArg_" + name] = myDoArgBlock;
                myDoArgBlock.palette = this.activity.palettes.dict["action"];
                myDoArgBlock.defaults.push(name);
                myDoArgBlock.staticLabels.push(String(name));
                myDoArgBlock.zeroArgBlock();
                /** Add the new block to the top of the palette. */
                myDoArgBlock.palette.add(myDoArgBlock, true);
                return true;
            }

            return false;
        };

        /**
         * Make a new Named Calc Arg block.
         * @param - name - new variable
         * @public
         * return boolean
         */
        this.newNamedcalcArgBlock = name => {
            if (this.protoBlockDict["myCalcArg_" + name] === undefined) {
                const myCalcArgBlock = new ProtoBlock("namedcalcArg");
                this.protoBlockDict["myCalcArg_" + name] = myCalcArgBlock;
                myCalcArgBlock.palette = this.activity.palettes.dict["action"];
                myCalcArgBlock.defaults.push(name);
                myCalcArgBlock.staticLabels.push(String(name));
                myCalcArgBlock.zeroArgBlock();
                /** Add the new block to the top of the palette. */
                myCalcArgBlock.palette.add(myCalcArgBlock, true);
                return true;
            }

            return false;
        };

        this._insideArgClamp = blk => {
            /** Returns a containing arg clamp block or null */
            if (this.blockList[blk] === null) {
                /** race condition? */

                console.debug("null block in blockList? " + blk);
                return null;
            } else if (this.blockList[blk].connections[0] === null) {
                return null;
            } else {
                const cblk = this.blockList[blk].connections[0];
                if (this.blockList[cblk].isArgClamp()) {
                    return cblk;
                } else {
                    return null;
                }
            }
        };

        /**
         * Return a list of containing clamp blocks or []
         * @param - blk - block
         * @param - clampList
         * @public
         * @returns list of clamp blocks
         */
        this.findNestedClampBlocks = (blk, clampList) => {
            if (this.blockList[blk] === null) {
                console.debug("null block in blockList? " + blk);
                return [];
            } else if (this.blockList[blk].connections[0] === null) {
                /** We reached the end, so return the list. */
                return clampList;
            } else {
                /** If we find a clamp block, add it to the list. */
                const cblk = this.blockList[blk].connections[0];
                if (this.blockList[cblk].isClampBlock()) {
                    if (this.blockList[cblk].isDoubleClampBlock()) {
                        /** Just check them both. */
                        clampList.push([cblk, 0]);
                        clampList.push([cblk, 1]);
                    } else {
                        clampList.push([cblk, 0]);
                    }
                }

                /** Keep looking. */
                return this.findNestedClampBlocks(cblk, clampList);
            }
        };

        /**
         * Return a containing expandable block or null.
         * @param - blk - block
         * @public
         * @returns expandable block
         */
        this.insideExpandableBlock = blk => {
            if (this.blockList[blk] === null || this.blockList[blk] === undefined) {
                /** race condition? */

                console.debug("null block in blockList? " + blk);
                return null;
            } else if (this.blockList[blk].connections[0] === null) {
                return null;
            } else {
                const cblk = this.blockList[blk].connections[0];
                if (this.blockList[cblk].isExpandableBlock()) {
                    /** If it is the last connection, keep searching. */
                    if (
                        this.blockList[cblk].isArgFlowClampBlock() ||
                        this.blockList[cblk].isLeftClampBlock() ||
                        this.blockList[cblk].isArgBlock()
                    ) {
                        return cblk;
                    } else if (blk === last(this.blockList[cblk].connections)) {
                        return this.insideExpandableBlock(cblk);
                    } else {
                        return cblk;
                    }
                } else {
                    return this.insideExpandableBlock(cblk);
                }
            }
        };

        /**
         * Return a note block or null.
         * @param - blk - block
         * @public
         * @returns note block
         */
        this._insideNoteBlock = blk => {
            if (this.blockList[blk] === null) {
                console.debug("null block in blockList? " + blk);
                return null;
            } else if (this.blockList[blk].connections[0] === null) {
                return null;
            } else {
                const cblk = this.blockList[blk].connections[0];
                if (this.blockList[cblk].isExpandableBlock()) {
                    if (this.blockList[blk].name === "forever") {
                        if (this._isConnectedToNoteValue(cblk)) {
                            this.activity.errorMsg(
                                _(
                                    "Forever loop detected inside a note value block. Unexpected things may happen."
                                )
                            );
                            return null;
                        }
                    }
                    /** If it is the last connection, keep searching. */
                    if (blk === last(this.blockList[cblk].connections)) {
                        return this._insideNoteBlock(cblk);
                    } else if (blk === this.blockList[cblk].connections[1]) {
                        /** Connection 1 of a note block is not inside the clamp. */
                        return null;
                    } else {
                        if (this.blockList[cblk].isNoteContainer()) {
                            return cblk;
                        } else {
                            return null;
                        }
                    }
                } else {
                    return this._insideNoteBlock(cblk);
                }
            }
        };

        this._isConnectedToNoteValue = blk => {
            if (this.blockList[blk].isNoteContainer()) {
                return true;
            } else if (this.blockList[blk].connections[0] === null) {
                return false;
            } else {
                const cblk = this.blockList[blk].connections[0];
                return this._isConnectedToNoteValue(cblk);
            }
        };

        /**
         * Find an instance of a block type by name.
         * @param - blkName
         * @public
         * @returns boolean
         */
        this.findBlockInstance = blkName => {
            /** Returns true if block of name blkName is loaded. */
            for (const blk in this.blockList) {
                if (this.blockList[blk].name === blkName && !this.blockList[blk].trash) {
                    return true;
                }
            }

            return false;
        };

        /**
         * Return the first containing Note block, if any.
         * @param - blk - block
         * @public
         * @returns null or collapsible block
         */
        this.insideInlineCollapsibleBlock = blk => {
            if (blk === null) {
                return null;
            }

            const c0 = this.blockList[blk].connections[0];
            if (c0 === null) {
                return null;
            }

            /**
             * If we are connected to a note block arg or child flow,
             * return the note block. If we are connected to the flow, we
             * are not inside, so keep looking.
             */
            if (
                this.blockList[c0].isInlineCollapsible() &&
                blk !== last(this.blockList[c0].connections)
            ) {
                return c0;
            }

            return this.insideInlineCollapsibleBlock(c0);
        };

        /**
         * Return first Note block found.
         * @param - blk - block
         * @public
         * @returns note block
         */
        this.findNoteBlock = blk => {
            if (blk === null) {
                return null;
            }

            if (this.blockList[blk].name === "newnote") {
                return blk;
            }

            let c = last(this.blockList[blk].connections);
            if (this.blockList[blk].isClampBlock()) {
                const n = this.blockList[blk].connections.length - 2;
                c = this.blockList[blk].connections[n];
            }

            return this.findNoteBlock(c);
        };

        /**
         * Return first Interval block found.
         * @param - blk - block
         * @public
         * @returns null or blk
         */
        this.findNestedIntervalBlock = blk => {
            if (blk === null) {
                return null;
            }

            if (this.blockList[blk].name === "interval") {
                return blk;
            }

            let c = last(this.blockList[blk].connections);
            if (this.blockList[blk].isClampBlock()) {
                const n = this.blockList[blk].connections.length - 2;
                c = this.blockList[blk].connections[n];
            }

            return this.findNestedIntervalBlock(c);
        };

        /**
         * Returns first Pitch block found.
         * @param - blk - block
         * @public
         * @returns null or blk
         */
        this.findFirstPitchBlock = blk => {
            if (blk === null) {
                return null;
            }

            if (this.blockList[blk]?.isSoundSpecifier?.()) {
                return blk;
            } else if (this.blockList[blk].name === "rest2") {
                return blk;
            }

            const c = last(this.blockList[blk].connections);
            return this.findFirstPitchBlock(c);
        };

        /**
         * Return octave associated with Pitch block.
         * @param - blk - block
         * @public
         * @returns 4
         */
        this.findPitchOctave = blk => {
            if (blk === null) {
                return 4;
            }

            if (
                [
                    "pitch",
                    "setpitchnumberoffset",
                    "invert1",
                    "tofrequency",
                    "nthmodalpitch",
                    "custompitch"
                ].includes(this.blockList[blk].name)
            ) {
                const oblk = this.blockList[blk].connections[2];
                if (oblk === null) {
                    return 4;
                } else if (this.blockList[oblk].name === "number") {
                    return this.blockList[oblk].value;
                } else {
                    return 4;
                }
            } else {
                return 4;
            }
        };

        /**
         * Set octave associated with Pitch block.
         * @param - blk - block
         * @param - octave
         * @public
         * @returns {void}
         */
        this.setPitchOctave = (blk, octave) => {
            if (blk === null) {
                return;
            }

            if (
                [
                    "pitch",
                    "setpitchnumberoffset",
                    "invert1",
                    "tofrequency",
                    "nthmodalpitch",
                    "custompitch"
                ].includes(this.blockList[blk].name)
            ) {
                const oblk = this.blockList[blk].connections[2];
                if (oblk !== null && this.blockList[oblk].name === "number") {
                    const thisBlock = this.blockList[oblk];
                    thisBlock.value = octave;
                    thisBlock.text.text = octave.toString();

                    /** Make sure text is on top. */
                    const z = thisBlock.container.children.length - 1;
                    thisBlock.container.setChildIndex(thisBlock.text, z);
                    thisBlock.container.updateCache();
                }
            }
        };

        /**
         * Check if a Number block used as a modifier in an Interval block.
         * @param - blk - block
         * @public
         * @returns boolean
         */
        this.intervalModifierNumber = blk => {
            if (blk === null) {
                return false;
            }

            const myBlock = this.blockList[blk];
            const pblk = myBlock.connections[0];
            /** Are we connected to a plus block? */
            if (
                myBlock.name === "number" &&
                pblk !== null &&
                this.blockList[pblk].name === "plus"
            ) {
                /** Is the plus block connected to an interval block? */
                const c = this.blockList[pblk].connections[0];
                if (c === null) {
                    return false;
                }

                if (
                    ![
                        "interval",
                        "setscalartransposition",
                        "semitoneinterval",
                        "settransposition"
                    ].includes(this.blockList[c].name)
                ) {
                    return false;
                }

                return true;
            }

            return false;
        };

        /**
         * Check if a Number block is being used as multipicant with a
           Mode-length block.
         * @param - blk - block
         * @public
         * @returns boolean
         */
        this.octaveModifierNumber = blk => {
            if (blk === null) {
                return false;
            }

            const myBlock = this.blockList[blk];
            const mblk = myBlock.connections[0];
            /** Are we connected to a multiply block? */
            if (
                myBlock.name === "number" &&
                mblk !== null &&
                this.blockList[mblk].name === "multiply"
            ) {
                let cblk = this.blockList[mblk].connections[1];
                if (this.blockList[mblk].connections[1] === blk) {
                    cblk = this.blockList[mblk].connections[2];
                }

                if (this.blockList[cblk].name === "modelength") {
                    return true;
                }

                /** Special case: 1 / 12 */
                if (this.blockList[cblk].name === "number" && this.blockList[cblk].value === 12) {
                    return true;
                }
            }

            return false;
        };

        /**
         * Check if a Number block is used as a note value denominator argument.
         * @param - blk - block
         * @public
         * @returns boolean
         */
        this.noteValueNumber = (blk, c) => {
            if (blk === null) {
                return false;
            }

            const myBlock = this.blockList[blk];
            const dblk = myBlock.connections[0];
            /** Are we connected to a divide block? */
            if (
                myBlock.name === "number" &&
                dblk !== null &&
                this.blockList[dblk].name === "divide"
            ) {
                /** Are we the denominator (c == 2) or numerator (c == 1)? */
                if (this.blockList[dblk].connections[c] === blk) {
                    /** Is the divide block connected to a note value block? */
                    const cblk = this.blockList[dblk].connections[0];
                    if (cblk !== null) {
                        /** Is it the first or second arg? */
                        switch (this.blockList[cblk].name) {
                            case "newnote":
                            case "pickup":
                            case "tuplet4":
                            case "newstaccato":
                            case "newslur":
                            case "elapsednotes2":
                                if (this.blockList[cblk].connections[1] === dblk) {
                                    return true;
                                }
                                return false;
                            case "meter":
                                this.blockList[blk]._check_meter_block = cblk;
                                if (this.blockList[cblk].connections[2] === dblk) {
                                    return true;
                                }
                                return false;
                            case "setbpm3":
                            case "setbpm2":
                            case "setmasterbpm2":
                            case "stuplet":
                            case "rhythm2":
                            case "newswing2":
                            case "vibrato":
                            case "neighbor":
                            case "neighbor2":
                                if (this.blockList[cblk].connections[2] === dblk) {
                                    return true;
                                }
                                return false;
                            default:
                                return false;
                        }
                    }
                }
            }

            return false;
        };

        /**
         * Return the Number block value being used as a note value
           denominator argument.
         * @param - blk - block
         * @public
         * @returns 1
         */
        this.noteValueValue = blk => {
            if (blk === null) {
                return 1;
            }

            const myBlock = this.blockList[blk];
            const dblk = myBlock.connections[0];

            /**
             * Read the number in the divide block's denominator slot. The
             * slot is empty whenever the user pulls that block out, so fall
             * back to the same default the rest of this function returns.
             */
            const denominatorValue = () => {
                const nblk = this.blockList[dblk].connections[2];
                if (nblk === null || nblk === undefined || !this.blockList[nblk]) {
                    return 1;
                }

                return this.blockList[nblk].value;
            };

            /** We are connected to a divide block. */
            /** Is the divide block connected to a note value block? */
            let cblk = this.blockList[dblk].connections[0];
            if (cblk !== null) {
                /** Is it the first or second arg? */
                switch (this.blockList[cblk].name) {
                    case "newnote":
                    case "pickup":
                    case "tuplet4":
                    case "newstaccato":
                    case "newslur":
                    case "elapsednotes2":
                        if (this.blockList[cblk].connections[1] === dblk) {
                            return denominatorValue();
                        }
                        return 1;
                    case "meter":
                        this.blockList[blk]._check_meter_block = cblk;
                        if (this.blockList[cblk].connections[2] === dblk) {
                            return denominatorValue();
                        }
                        return 1;
                    case "setbpm3":
                    case "setbpm2":
                    case "setmasterbpm2":
                    case "stuplet":
                    case "rhythm2":
                    case "newswing2":
                    case "vibrato":
                    case "neighbor":
                    case "neighbor2":
                        if (this.blockList[cblk].connections[2] === dblk) {
                            return denominatorValue();
                        }
                        return 1;
                    default:
                        return 1;
                }
            }

            return 1;
        };

        /**
         * Check if a Number block being used as an octave argument?
         * @param - blk - block
         * @public
         * @returns boolean
         */
        this.octaveNumber = blk => {
            if (blk === null) {
                return false;
            }

            const myBlock = this.blockList[blk];
            if (
                myBlock.connections[0] !== null &&
                [
                    "pitch",
                    "setpitchnumberoffset",
                    "invert1",
                    "tofrequency",
                    "nthmodalpitch",
                    "custompitch"
                ].includes(this.blockList[myBlock.connections[0]].name) &&
                this.blockList[myBlock.connections[0]].connections[2] === blk
            ) {
                return true;
            }

            if (
                myBlock.connections[0] !== null &&
                this.blockList[myBlock.connections[0]].name === "customsample" &&
                this.blockList[myBlock.connections[0]].connections[3] === blk
            ) {
                return true;
            }

            return false;
        };

        /**
         * Check if the meter block note value changed, update the BPM block.
         * @param - blk - block
         * @public
         * @returns void
         */
        this.meter_block_changed = blk => {
            if (blk === null || this.blockList[blk].name !== "meter") {
                return;
            }

            /** Get the numerator and denominator of the meter divide block */
            let dblk = this.blockList[blk].connections[2];
            if (dblk === null || this.blockList[dblk].name !== "divide") {
                return;
            }

            const c1 = this.blockList[dblk].connections[1];
            if (c1 === null || this.blockList[c1].name !== "number") {
                return;
            }

            const c1v = this.blockList[c1].value;
            const c2 = this.blockList[dblk].connections[2];
            if (c2 === null || this.blockList[c2].name !== "number") {
                return;
            }

            const c2v = this.blockList[c2].value;
            if (!(c1v > 0 && c2v > 0)) {
                return;
            }

            for (let i = 0; i < this.blockList.length; i++) {
                if (!this.blockList[i] || this.blockList[i].trash) continue;
                if (["setbpm3", "setmasterbpm2"].includes(this.blockList[i].name)) {
                    const bn = this.blockList[i].connections[1];
                    if (bn === null || this.blockList[bn].name !== "number") {
                        continue;
                    }

                    let bnv = this.blockList[bn].value;

                    dblk = this.blockList[i].connections[2];
                    if (dblk === null || this.blockList[dblk].name !== "divide") {
                        continue;
                    }

                    const b1 = this.blockList[dblk].connections[1];
                    if (b1 === null || this.blockList[b1].name !== "number") {
                        continue;
                    }

                    const b1v = this.blockList[b1].value;

                    const b2 = this.blockList[dblk].connections[2];
                    if (b2 === null || this.blockList[b2].name !== "number") {
                        continue;
                    }

                    const b2v = this.blockList[b2].value;
                    bnv = (bnv * b1v * c2v) / (b2v * c1v);

                    this.blockList[bn].value = bnv;
                    this.updateBlockText(bn);
                    this.blockList[b1].value = c1v;
                    this.updateBlockText(b1);
                    this.blockList[b2].value = c2v;
                    this.updateBlockText(b2);
                }
            }
        };

        /**
         *  Auto-select stack for copying -- no need to actually click on
            the copy button.
         * @public
         * @returns {void}
         */
        this.prepareStackForCopy = () => {
            if (this.activeBlock === null) {
                this.activity.errorMsg(_("There is no block selected."));

                console.debug("No active block to copy.");
                return;
            }

            this.selectedStack = this.activeBlock;

            /** Copy the selectedStack. */
            this.selectedBlocksObj = deepClone(this._copyBlocksToObj());

            /** Reset paste offset. */
            this.pasteDx = 0;
            this.pasteDy = 0;
        };

        /**
         * Triggers the long press of keys and clears timeout.
         * @public
         * @returns {void}
         */
        this.triggerLongPress = () => {
            this.clearLongPressTimeout();

            this.inLongPress = true;
            piemenuBlockContext(this.blockList[this.activeBlock]);
        };

        /**
         * Copy a stack of blocks by creating a blockObjs and pasting.
         * @public
         * @returns {void}
         */
        this.pasteStack = () => {
            if (this.selectedStack === null || this.isLoading()) {
                return;
            }

            /** First, hide the palettes as they will need updating. */
            for (const name of Object.keys(this.activity.palettes.dict)) {
                this.activity.palettes.dict[name].hideMenu(true);
            }

            /** Reposition the paste location relative to the stage position. */
            if (this.selectedBlocksObj !== null) {
                const helpfulWheelDiv = docById("helpfulWheelDiv");
                if (helpfulWheelDiv.style.display !== "none") {
                    this.selectedBlocksObj[0][2] =
                        helpfulWheelDiv.offsetLeft + 240 - this.activity.blocksContainer.x;
                    this.selectedBlocksObj[0][3] =
                        helpfulWheelDiv.offsetTop + 130 - this.activity.blocksContainer.y;

                    this.activity.closeHelpfulWheel();
                } else {
                    this.selectedBlocksObj[0][2] =
                        175 - this.activity.blocksContainer.x + this.pasteDx;
                    this.selectedBlocksObj[0][3] =
                        75 - this.activity.blocksContainer.y + this.pasteDy;
                    this.pasteDx += 21;
                    this.pasteDy += 21;
                }
                const loadToken = this.loadNewBlocks(this.selectedBlocksObj);
                const stopWaiting = () => {
                    pubsub.off("finishedLoading", onFinished);
                    pubsub.off("loadFailed", onFailed);
                };
                const onFinished = data => {
                    if (!data || data.token !== loadToken) return;
                    stopWaiting();
                    this.actionHistory.push({ type: "restore", blockId: data.firstBlock });
                    this.redoActionHistory = [];
                };
                const onFailed = data => {
                    if (data && data.token === loadToken) stopWaiting();
                };
                pubsub.on("finishedLoading", onFinished);
                pubsub.on("loadFailed", onFailed);
                this.activity.__tick();
            }
        };

        /**
         * Save a stack of blocks to local storage and the 'myblocks'
           palette by creating a blockObjs.
         * @public
         * @returns {void}
         */
        this.saveStack = () => {
            console.debug(this.selectedStack);
            if (this.selectedStack === null) {
                return;
            }

            const blockObjs = this._copyBlocksToObj();
            /**
             * If the first block is an action block, the its first
             * connection is the block containing its label.
             */
            let name = "---";
            if (["temperament1", "definemode", "action"].includes(blockObjs[0][1])) {
                const nameBlk = blockObjs[0][4][1];
                if (nameBlk === null) {
                    console.debug("action not named... skipping");
                } else {
                    if (typeof blockObjs[nameBlk][1][1] === "string") {
                        name = blockObjs[nameBlk][1][1];
                    } else if (typeof blockObjs[nameBlk][1][1] === "number") {
                        name = blockObjs[nameBlk][1][1].toString();
                    } else {
                        name = blockObjs[nameBlk][1][1]["value"];
                    }
                }
            } else {
                /** Look for "show", "turtleshell", or "customsample". */
                for (let i = 0; i < blockObjs.length; i++) {
                    const blockName = [].concat(blockObjs[i][1])[0];
                    if (["show", "turtleshell", "customsample"].includes(blockName)) {
                        switch (blockName) {
                            case "show":
                                name = `${_("Show").toLowerCase()}-${MathUtility.doRandom(
                                    0,
                                    1000
                                )}`;
                                break;
                            case "turtleshell":
                                name = `${_("avatar")}-${MathUtility.doRandom(0, 1000)}`;
                                break;
                            case "customsample":
                                name = `${_("sample")}-${MathUtility.doRandom(0, 1000)}`;
                                break;
                            default:
                                name = `${blockName}-${MathUtility.doRandom(0, 1000)}`;
                                break;
                        }
                        break;
                    }
                }
            }

            this.storage.macros = prepareMacroExports(name, blockObjs, this.macroDict);
            this.addToMyPalette(name);
            this.activity.palettes.updatePalettes("myblocks");
        };

        /**
         * Copies the Block to objects.
         * @public
         * @returns blockObj
         */
        this._copyBlocksToObj = () => {
            const blockObjs = [];
            const blockMap = {};
            let x;
            let y;

            this.findDragGroup(this.selectedStack);
            for (let b = 0; b < this.dragGroup.length; b++) {
                const myBlock = this.blockList[this.dragGroup[b]];
                if (b === 0) {
                    x = 75 - this.activity.blocksContainer.x;
                    y = 75 - this.activity.blocksContainer.y;
                } else {
                    x = 0;
                    y = 0;
                }

                let blockItem;
                if (myBlock.unknownBlock !== undefined) {
                    blockItem = [b, myBlock.unknownBlock, x, y, []];
                } else if (myBlock.isValueBlock()) {
                    switch (myBlock.name) {
                        case "namedbox":
                        case "namedarg":
                            blockItem = [
                                b,
                                [myBlock.name, { value: myBlock.privateData }],
                                x,
                                y,
                                []
                            ];
                            break;
                        default: {
                            const valObj = { value: myBlock.value };
                            if (
                                myBlock.manualAccidental !== undefined &&
                                myBlock.manualAccidental !== null
                            ) {
                                valObj.manualAccidental = myBlock.manualAccidental;
                            }
                            if (myBlock.customID !== undefined && myBlock.customID !== null) {
                                valObj.customID = myBlock.customID;
                            }
                            blockItem = [b, [myBlock.name, valObj], x, y, []];
                            break;
                        }
                    }
                } else if (
                    [
                        "storein2",
                        "nameddo",
                        "namedcalc",
                        "nameddoArg",
                        "namedcalcArg",
                        "outputtools"
                    ].includes(myBlock.name)
                ) {
                    blockItem = [b, [myBlock.name, { value: myBlock.privateData }], x, y, []];
                } else if (myBlock.name === "customsample" && Array.isArray(myBlock.value)) {
                    const value = myBlock.value.slice();
                    const fileBlock = this.blockList[myBlock.connections[1]];
                    if (fileBlock?.name === "audiofile" && fileBlock.value !== null) {
                        value[1] = "";
                    }
                    blockItem = [b, [myBlock.name, { value: value }], x, y, []];
                } else if (
                    myBlock.name === "newnote" &&
                    (myBlock.abcTempoContinuation === true ||
                        myBlock.midiMeterContinuation === true)
                ) {
                    blockItem = [
                        b,
                        [
                            myBlock.name,
                            {
                                abcTempoContinuation: myBlock.abcTempoContinuation === true,
                                midiMeterContinuation: myBlock.midiMeterContinuation === true
                            }
                        ],
                        x,
                        y,
                        []
                    ];
                } else {
                    blockItem = [b, myBlock.name, x, y, []];
                }

                blockMap[this.dragGroup[b]] = b;
                blockObjs.push(blockItem);
            }

            for (let b = 0; b < this.dragGroup.length; b++) {
                const myBlock = this.blockList[this.dragGroup[b]];
                for (let c = 0; c < myBlock.connections.length; c++) {
                    const connection = myBlock.connections[c];
                    if (
                        connection === null ||
                        !Object.prototype.hasOwnProperty.call(blockMap, connection)
                    ) {
                        blockObjs[b][4].push(null);
                    } else {
                        blockObjs[b][4].push(blockMap[connection]);
                    }
                }

                if (Array.isArray(myBlock.drumCells)) {
                    blockObjs[b][1] = [
                        myBlock.name,
                        {
                            drumCells: myBlock.drumCells
                                .filter(([pitch, drum]) => pitch in blockMap && drum in blockMap)
                                .map(([pitch, drum, repeat]) => [
                                    blockMap[pitch],
                                    blockMap[drum],
                                    repeat
                                ])
                        }
                    ];
                }

                if (myBlock.name === "matrix") {
                    // The cells clicked in this session, else the ones loaded with the
                    // project. A row block inside a repeat has 1000000 added for each pass.
                    const cells =
                        this.activity.logo?.phraseMaker?._blockMap?.[this.dragGroup[b]] ??
                        myBlock.matrixCells;
                    if (Array.isArray(cells)) {
                        const matrixCells = [];
                        for (const [rowBlock, [rhythmBlock, n], j] of cells) {
                            const row = rowBlock % 1000000;
                            if (row in blockMap && rhythmBlock in blockMap) {
                                matrixCells.push([
                                    blockMap[row] + rowBlock - row,
                                    [blockMap[rhythmBlock], n],
                                    j
                                ]);
                            }
                        }
                        blockObjs[b][1] = [myBlock.name, { matrixCells: matrixCells }];
                    }
                } else if (myBlock.name === "rhythmruler2" && Array.isArray(myBlock.rulerHistory)) {
                    blockObjs[b][1] = [
                        myBlock.name,
                        {
                            rulerHistory: myBlock.rulerHistory
                                .filter(entry => entry[1] in blockMap)
                                .map(entry => [entry[0], blockMap[entry[1]]])
                        }
                    ];
                }
            }

            return blockObjs;
        };

        /**
         * On the palette we store the macro as a basic block.
         * @param - name
         * @param - obj - object
         * @public
         * @returns {void}
         */
        this.addToMyPalette = name => {
            const myBlock = new ProtoBlock("macro_" + name);
            const blkName = "macro_" + name;
            this.protoBlockDict[blkName] = myBlock;

            console.debug("Adding " + name + " to myblocks palette");
            if (!("myblocks" in this.activity.palettes.dict)) {
                this.activity.palettes.add("myblocks");
            }

            myBlock.palette = this.activity.palettes.dict["myblocks"];
            myBlock.zeroArgBlock();
            myBlock.staticLabels.push(_(name));
            this.protoBlockDict[blkName].palette.add(this.protoBlockDict[blkName]);
        };

        /**
         * Returns true if block of name blkName is loaded.
         * @param - blkName - block name
         * @public
         * @returns boolean
         */
        this.findBlockInstance = blkName => {
            for (const blk of Object.keys(this.blockList)) {
                if (this.blockList[blk]?.name === blkName && !this.blockList[blk].trash) {
                    return true;
                }
            }
            return false;
        };

        /**
         * Resolve names before building the blocks. A merge must keep both
         * projects' modes, whereas opening a project uses its own definitions.
         * @param {Array} blockObjs - Incoming project blocks.
         * @param {boolean} merge - Whether the current project stays open.
         * @returns {Array} Validated modes to register.
         * @private
         */
        this._prepareCustomModes = (blockObjs, merge) => {
            const modes = new Map();
            let builtIn = null;
            for (const blkData of blockObjs) {
                if (!Array.isArray(blkData[1]) || blkData[1][0] !== "modename") continue;

                const { value: name, customMode } = blkData[1][1] ?? {};
                const pattern = customMode?.pattern;
                if (
                    typeof name !== "string" ||
                    !name ||
                    isUnsafeObjectKey(name) ||
                    !Array.isArray(pattern) ||
                    pattern.length === 0 ||
                    !pattern.every(step => Number.isInteger(step) && step > 0)
                ) {
                    continue;
                }

                const edo = pattern.reduce((a, b) => a + b, 0);
                if (
                    edo < 5 ||
                    edo > 55 ||
                    (customMode.edo !== undefined && customMode.edo !== edo)
                ) {
                    continue;
                }

                builtIn ??= [
                    ...Object.values(PITCH_COLLECTIONS).flatMap(Object.keys),
                    ...Object.keys(PITCH_COLLECTION_ALIASES)
                ].map(k => k.toLowerCase());
                const lower = name.toLowerCase();
                if (builtIn.includes(lower)) continue;

                const mode = { name, pattern, edo };
                if (typeof customMode.temperamentKey === "string") {
                    mode.temperamentKey = customMode.temperamentKey;
                }
                modes.set(lower, mode);
            }

            if (merge && modes.size) {
                this._resolveMergedModeNames(blockObjs, modes, builtIn);
            }
            return Array.from(modes.values());
        };

        /**
         * Visit stored values only when every reader of that box in the
         * incoming project uses it in the requested argument slot.
         * @private
         */
        this._visitBoxValues = (blocks, accepts, visit) => {
            const type = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);
            const boxName = block => {
                const inline = ["namedbox", "storein2"].includes(type(block));
                const arg = inline ? block[1] : blocks[block[4][1]]?.[1];
                if (!Array.isArray(arg) || (!inline && !["text", "string"].includes(arg[0]))) {
                    return null;
                }
                return normalizeBoxName(arg[1]?.value ?? arg[1]);
            };
            const readers = new Map();
            blocks.forEach((block, i) => {
                if (!["namedbox", "box"].includes(type(block))) return;
                const name = boxName(block);
                if (name === null || name === undefined || readers.get(name) === false) return;
                const parent = blocks[block[4][0]];
                readers.set(name, !!parent && accepts(parent, parent[4].indexOf(i)));
            });
            if (!readers.size) return;
            for (const block of blocks) {
                const name = type(block);
                if (["storein2", "storein"].includes(name) && readers.get(boxName(block))) {
                    visit(block[4][name === "storein" ? 2 : 1]);
                }
            }
        };

        /**
         * Rename only incoming mode references, including literal names on
         * Define mode and Set key. Other text can have the same value.
         * @private
         */
        this._resolveMergedModeNames = (blockObjs, modes, builtIn) => {
            const saved = new Map(getSavedCustomModes().map(m => [m.name.toLowerCase(), m]));
            const reserved = new Set([...builtIn, ...saved.keys(), ...modes.keys()]);
            const live = new Map();
            for (const [name, pattern] of Object.entries(MUSICALMODES)) {
                const lower = name.toLowerCase();
                reserved.add(lower);
                if (modes.has(lower)) live.set(lower, pattern);
            }

            // A Define mode block can register a pattern without saving it.
            // The default "custom" placeholder alone isn't a project definition.
            const used = new Set();
            const modeSlots = new Map([
                ["definemode", 1],
                ["setkey2", 2]
            ]);
            const isModeName = (type, slot) =>
                type === "modename" || (slot && ["text", "string"].includes(type));
            for (const block of this.blockList) {
                if (!block || block.trash) continue;
                const slot = modeSlots.get(block.name);
                const arg = slot ? this.blockList[block.connections[slot]] : block;
                if (!isModeName(arg?.name, slot)) continue;
                if (typeof arg.value === "string") used.add(arg.value.toLowerCase());
            }
            for (const name of used) reserved.add(name);

            const references = new Map();
            const track = (arg, legacy = false) => {
                if (!Array.isArray(arg) || !isModeName(arg[0], true)) return;
                const value = typeof arg[1] === "string" ? arg[1] : arg[1]?.value;
                if (typeof value !== "string") return;
                // Old Set Key blocks store the tonic and mode together.
                const prefix = legacy ? value.match(/^\S+\s+/)?.[0] : "";
                if (prefix === undefined) return;
                const lower = value.slice(prefix.length).toLowerCase();
                reserved.add(lower);
                if (modes.has(lower)) references.set(arg, { lower, prefix });
            };
            const typeOf = info => (Array.isArray(info) ? info[0] : info);
            for (const [, info, , , connections] of blockObjs) {
                const type = typeOf(info);
                const slot = modeSlots.get(type);
                if (type === "modename") track(info);
                if (slot) track(blockObjs[connections[slot]]?.[1]);
                if (type === "setkey") track(blockObjs[connections[1]]?.[1], true);
            }
            this._visitBoxValues(
                blockObjs,
                (parent, slot) => modeSlots.get(typeOf(parent[1])) === slot,
                id => track(blockObjs[id]?.[1])
            );

            // Legacy modes omit the temperament key and use equal tuning.
            const tuning = (mode, edo) =>
                mode.temperamentKey || (edo === 12 ? "equal" : "equal" + edo);
            for (const [lower, mode] of modes) {
                const existing = saved.get(lower);
                if (!existing && !used.has(lower)) continue;
                const pattern = existing?.pattern ?? live.get(lower);
                if (
                    pattern?.length === mode.pattern.length &&
                    pattern.every((step, i) => step === mode.pattern[i]) &&
                    (!existing || tuning(existing, mode.edo) === tuning(mode, mode.edo))
                ) {
                    if (existing) modes.set(lower, existing);
                    continue;
                }
                let suffix = 1;
                while (reserved.has(lower + suffix)) suffix++;
                mode.name += suffix;
                reserved.add(mode.name.toLowerCase());
            }

            for (const [info, { lower, prefix }] of references) {
                const name = prefix + modes.get(lower).name;
                if (typeof info[1] === "string") info[1] = name;
                else info[1].value = name;
            }
        };

        /** Register the modes for playback and future project exports. */
        this._restoreCustomModes = modes => {
            if (!modes.length) return;
            const saved = getSavedCustomModes();
            let changed = false;
            for (const mode of modes) {
                const { name, pattern } = mode;
                const lower = name.toLowerCase();
                const i = saved.findIndex(m => m.name.toLowerCase() === lower);
                if (i < 0 || JSON.stringify(saved[i]) !== JSON.stringify(mode)) {
                    saved[i < 0 ? saved.length : i] = mode;
                    changed = true;
                }

                for (const key of Object.keys(MUSICALMODES)) {
                    if (key.toLowerCase() === lower) delete MUSICALMODES[key];
                }
                MUSICALMODES[name] = pattern;
                MUSICALMODES[lower] = pattern;
            }

            if (changed) {
                try {
                    localStorage.setItem("customModes", JSON.stringify(saved));
                } catch (e) {
                    this.activity.errorMsg(
                        _("Could not save the custom mode. Local storage is full or unavailable.")
                    );
                }
            }
        };

        /**
         * Restores the custom chord saved with a project's chord name blocks.
         * The Arpeggio widget keeps the custom chord in memory only, so a
         * project carries it on its "custom" chord name block.
         *
         * There is only one custom chord slot (the last entry of
         * CHORDVALUES), so every "custom" chord name block in a project
         * plays the same chord. prepareExport() writes that one chord on
         * each of them, so they all carry the same steps; if a hand-edited
         * project gives them different steps, the last block wins.
         * @param - blockObjs - Block Objects
         * @private
         * @returns {void}
         */
        this._restoreCustomChord = blockObjs => {
            if (typeof setCustomChord !== "function") return;

            // The Arpeggio widget only makes small steps (a scale degree and
            // a few semitones). Playback walks the scale one step at a time,
            // so a huge number from a damaged or crafted project would hang
            // the page. The built-in chords use -3 to 12.
            const MAX_STEP = 100;
            const isNumber = n => Number.isInteger(n) && Math.abs(n) <= MAX_STEP;
            const isStep = step =>
                Array.isArray(step) &&
                step.length === 2 &&
                ((step[0] === "-" && step[1] === "-") || (isNumber(step[0]) && isNumber(step[1])));

            for (const blkData of blockObjs) {
                if (!Array.isArray(blkData[1]) || blkData[1][0] !== "chordname") continue;

                const { value, customChord } = blkData[1][1] ?? {};
                if (
                    value !== "custom" ||
                    !Array.isArray(customChord) ||
                    customChord.length === 0 ||
                    !customChord.every(isStep)
                ) {
                    continue;
                }

                // Remember the chord in use before this load, so a load that
                // fails part way can put it back (_undoCustomChordRestore).
                if (this._chordBeforeLoad === null && typeof CHORDVALUES !== "undefined") {
                    this._chordBeforeLoad = CHORDVALUES[CHORDVALUES.length - 1].map(step => [
                        ...step
                    ]);
                }

                setCustomChord(customChord.map(step => [...step]));
            }
        };

        /**
         * Puts back the custom chord that was in use before a load that
         * failed, so the blocks already in the workspace keep playing it.
         * @private
         * @returns {void}
         */
        this._undoCustomChordRestore = () => {
            if (this._chordBeforeLoad !== null && typeof setCustomChord === "function") {
                setCustomChord(this._chordBeforeLoad);
            }
            this._chordBeforeLoad = null;
        };

        /**
         * Load new blocks. Queues the call instead of running it immediately
         * if another load is still in progress, so the two loads' bookkeeping
         * never overlaps (issue #8392).
         *
         * Returns a token identifying this specific request, assigned here
         * regardless of whether it runs immediately or is queued. A caller
         * that needs to watch for this request's own completion/failure
         * (see "finishedLoading"/"loadFailed" in _loadNewBlocksNow) should
         * keep this token rather than assuming whatever is currently active
         * when the request eventually runs is still this one (issue #8855).
         * @param {*} blockObjs - Block Objects
         * @param {boolean} [merge=false] - Whether the blocks are merged into the current project
         * @public
         * @returns {number} this request's load token
         */
        this.loadNewBlocks = (blockObjs, merge = false) => {
            const loadToken = ++this._nextLoadToken;

            if (this._loadInProgress) {
                this._loadQueue.push({ blockObjs, loadToken, merge });
                return loadToken;
            }

            this._loadInProgress = true;
            this._activeLoadToken = loadToken;
            this._loadNewBlocksNow(blockObjs, loadToken, merge);
            return loadToken;
        };

        /**
         * Drops callbacks waiting for a successful load and notifies callers that
         * supplied a failure callback.
         * @private
         * @param {Error} error
         * @returns {void}
         */
        this._failAfterLoadCallbacks = error => {
            const failureCallbacks = [...this._afterLoadFailureCallbacks.values()];

            this._afterLoadCallbacks.clear();
            this._afterLoadFailureCallbacks.clear();

            for (const callback of failureCallbacks) {
                try {
                    callback(error);
                } catch (e) {
                    console.error(e);
                }
            }
        };

        /**
         * Marks the current load as finished and, if another load was
         * queued while it ran, starts that one. Otherwise runs whatever
         * was waiting on runAfterLoad().
         * @private
         * @param {number} [token] - Optional token of the completing request.
         * Stale tokens (superseded by a newer load) are ignored.
         * @param {Error} [loadError] - Optional load failure.
         * @returns {void}
         */
        this._advanceLoadQueue = (token, loadError) => {
            if (
                token !== undefined &&
                this._activeLoadToken !== null &&
                this._activeLoadToken !== token
            ) {
                return;
            }
            this._loadInProgress = false;
            this._activeLoadToken = null;

            // A failed load leaves only part of the project behind, which is
            // exactly what the waiting callbacks were held back from seeing.
            // Drop them now, since a queued load clears _lastLoadFailed.
            if (this._lastLoadFailed && !this._callbacksClearedOnAbort) {
                this._failAfterLoadCallbacks(loadError);
            }
            this._callbacksClearedOnAbort = false;

            if (this._loadQueue.length > 0) {
                const next = this._loadQueue.shift();
                this._loadInProgress = true;
                this._loadNewBlocksNow(next.blockObjs, next.loadToken, next.merge, true);
                return;
            }

            const callbacks = [...this._afterLoadCallbacks];
            this._afterLoadCallbacks.clear();
            this._afterLoadFailureCallbacks.clear();

            for (const callback of callbacks) {
                try {
                    callback();
                } catch (e) {
                    console.error(e);
                }
            }
        };

        /**
         * Whether a project is still being loaded. Until the load finishes,
         * blockList holds only the blocks created so far, so the workspace
         * must not be exported or saved.
         * @public
         * @returns {boolean}
         */
        this.isLoading = () => this._loadInProgress;

        /**
         * Runs callback once every pending load has finished, or right away
         * if nothing is loading. Passing the same callback again while it is
         * waiting does not queue it twice.
         * @public
         * @param {Function} callback
         * @param {Function} [onFailure]
         * @returns {void}
         */
        this.runAfterLoad = (callback, onFailure) => {
            if (!this._loadInProgress) {
                callback();
                return;
            }

            this._afterLoadCallbacks.add(callback);

            if (typeof onFailure === "function") {
                this._afterLoadFailureCallbacks.set(callback, onFailure);
            }
        };

        /**
         * Does the actual work of loading new blocks. Only ever runs for one
         * call to loadNewBlocks at a time, see _advanceLoadQueue above.
         * @private
         * @param {Array} blockObjs - Block Objects.
         * @param {number} loadToken - this request's token, as returned by
         *   loadNewBlocks() (see there for why it's distinct from
         *   _activeLoadGeneration)
         * @param {boolean} merge - Whether the blocks are merged into the current project
         * @param {boolean} [queued=false] - Whether the request waited in the load queue
         * @returns {void}
         */
        this._loadNewBlocksNow = (blockObjs, loadToken, merge, queued = false) => {
            /** Suppress intermediate canvas redraws during block loading. */
            this.activity._suppressRefresh = true;
            // Optimistically clear the previous attempt's failure flag; the
            // catch blocks below set it again if this attempt fails too.
            this._lastLoadFailed = false;
            // Every load attempt gets its own generation, win or lose, so a
            // completion that lands after this one has been abandoned can be
            // told apart from a completion belonging to whatever load is
            // active by the time it fires.
            this._activeLoadGeneration += 1;
            // Recorded so cleanupAfterLoad() — a shared method with no
            // closure over any one call's loadToken — can still tag
            // "finishedLoading" with the token of whichever load is
            // current when it fires.
            this._activeLoadToken = loadToken;
            this._activeLoadFirstBlock = null;
            this._unsupportedBlocksInCurrentLoad = new Set();
            // Set by _restoreCustomChord() when this load changes the chord.
            this._chordBeforeLoad = null;

            try {
                /**
                 * Abandon a project we cannot load safely, telling the user
                 * rather than crashing partway through the load.
                 * @param {string} warning - Console warning describing the problem.
                 * @param {*} data - The offending block data.
                 * @param {string} [userMessage] - Optional user-facing error message.
                 * @returns {void}
                 */
                const abortLoad = (warning, data, userMessage, options = {}) => {
                    console.warn(warning);
                    console.debug(data);
                    if (this.activity && typeof this.activity.errorMsg === "function") {
                        this.activity.errorMsg(
                            userMessage ||
                                _("Something went wrong reading JSON-encoded project data.")
                        );
                    }
                    this.activity._suppressRefresh = false;
                    /**
                     * The load queue cleared the workspace and started the
                     * loading animation, so put the UI back the way the
                     * successful path leaves it.
                     */
                    document.body.style.cursor = "default";
                    const loadContainer = document.getElementById("load-container");
                    if (loadContainer) {
                        loadContainer.style.display = "none";
                    }
                    if (this.activity && typeof this.activity.stopLoadAnimation === "function") {
                        this.activity.stopLoadAnimation();
                    }
                    // Nothing was loaded, so a waiting save would only store
                    // the cleared workspace over the project.
                    this._lastLoadFailed = true;
                    const err = new Error(warning);
                    if (options.preserveSession) {
                        err.preserveSession = true;
                    }
                    this._failAfterLoadCallbacks(err);
                    this._callbacksClearedOnAbort = true;
                    // Keep the loader non-idle while requests remain queued so
                    // that runAfterLoad() does not fire prematurely before the
                    // next queued request starts. _advanceLoadQueue sets
                    // _loadInProgress = false once the queue is drained.
                    if (this._loadQueue.length === 0) {
                        this._loadInProgress = false;
                    }
                    this._activeLoadToken = null;
                    if (
                        typeof pubsub !== "undefined" &&
                        pubsub &&
                        typeof pubsub.emit === "function"
                    ) {
                        this.setTimeout(() => {
                            pubsub.emit("loadFailed", {
                                token: loadToken,
                                error: err
                            });
                            this._advanceLoadQueue(loadToken);
                        }, 0);
                    } else {
                        this._advanceLoadQueue(loadToken);
                    }
                };

                if (!Array.isArray(blockObjs)) {
                    abortLoad(
                        "Invalid block data: expected an array of blocks.",
                        blockObjs,
                        _("Cannot load project: invalid project structure.")
                    );
                    return;
                }

                for (let b = 0; b < blockObjs.length; b++) {
                    if (!blockObjs[b] || !Array.isArray(blockObjs[b])) {
                        abortLoad(
                            "Invalid block data: expected an array for block at index " + b + ".",
                            blockObjs[b],
                            _("Cannot load project: malformed block structure detected.")
                        );
                        return;
                    }
                }
                /**
                 * Playback Queue has been deprecated, but some old projects
                 * may still have playback blocks appended, which we will
                 * remove.
                 */
                let playbackQueueStartsHere = null;
                for (let b = 0; b < blockObjs.length; b++) {
                    /** Check for deprecated playbackQueue */
                    if (Blocks.isPlaybackQueueEntry(blockObjs[b])) {
                        playbackQueueStartsHere = b;
                        break;
                    }
                }

                if (playbackQueueStartsHere !== null) {
                    for (let b = playbackQueueStartsHere; b < blockObjs.length; b++) {
                        if (
                            !Blocks.isPlaybackQueueEntry(blockObjs[b]) &&
                            !Blocks.isLegacyMetadataEntry(blockObjs[b])
                        ) {
                            abortLoad(
                                "Invalid block data: malformed trailing entry at index " + b + ".",
                                blockObjs[b],
                                _("Cannot load project: malformed block structure detected."),
                                { preserveSession: true }
                            );
                            return;
                        }
                    }
                    console.debug("Removing deprecated playback queue from project");
                    blockObjs.splice(
                        playbackQueueStartsHere,
                        blockObjs.length - playbackQueueStartsHere
                    );
                }

                /**
                 * Turtle Blocks (.tb) files may end with `turtle` and
                 * `_saved_font_scale` metadata entries whose connections field
                 * (index 4) is a scalar.
                 * Only strip explicitly supported legacy metadata so malformed
                 * block records after a valid block are rejected instead.
                 */
                while (
                    blockObjs.length > 0 &&
                    Blocks.isLegacyMetadataEntry(blockObjs[blockObjs.length - 1])
                ) {
                    console.debug(
                        "Removing non-block metadata entry from project: " +
                            JSON.stringify(blockObjs[blockObjs.length - 1][1])
                    );
                    blockObjs.pop();
                }

                // Enforce array connections on all retained blocks at the shared
                // loader boundary so direct imports cannot bypass cycle/range
                // checks with array-like connection objects.
                for (let b = 0; b < blockObjs.length; b++) {
                    if (!Array.isArray(blockObjs[b][4])) {
                        abortLoad(
                            "Invalid block data: expected connections array for block at index " +
                                b +
                                ".",
                            blockObjs[b],
                            _("Cannot load project: malformed block structure detected."),
                            { preserveSession: true }
                        );
                        return;
                    }
                }

                const initialOutOfRange = Blocks.findOutOfRangeConnection(blockObjs, {
                    ignoreRepairedParents: true
                });
                if (initialOutOfRange !== null) {
                    abortLoad(
                        "Out-of-range connection " +
                            initialOutOfRange.connId +
                            " in block " +
                            initialOutOfRange.blockIndex +
                            ": punting loading of new blocks!",
                        initialOutOfRange.blockData,
                        _("Cannot load project: invalid block connection detected."),
                        { preserveSession: true }
                    );
                    return;
                }

                if (Blocks.hasCycle(blockObjs, { ignoreRepairedParents: true })) {
                    abortLoad(
                        "Circular connection detected in block data. Punting loading of new blocks!",
                        blockObjs,
                        _("Cannot load project: circular block connection detected."),
                        { preserveSession: true }
                    );
                    return;
                }

                /** We'll need a list of existing action names. */
                const currentActionNames = [];
                const currentStoreinNames = [];
                const currentTemperamentNames = [];
                for (let b = 0; b < this.blockList.length; b++) {
                    if (!this.blockList[b] || this.blockList[b].trash) {
                        continue;
                    }

                    if (this.blockList[b].name === "action") {
                        if (this.blockList[b].connections[1] !== null) {
                            currentActionNames.push(
                                this.blockList[this.blockList[b].connections[1]].value
                            );
                        }
                    } else if (this.blockList[b].name === "storein") {
                        if (this.blockList[b].connections[1] !== null) {
                            currentStoreinNames.push(
                                this.blockList[this.blockList[b].connections[1]].value
                            );
                        }
                    } else if (this.blockList[b].name === "temperament1") {
                        if (this.blockList[b].connections[1] !== null) {
                            currentTemperamentNames.push(
                                this.blockList[this.blockList[b].connections[1]].value
                            );
                        }
                    }
                }

                if (merge || this.blockList.some(blk => blk && !blk.trash)) {
                    currentTemperamentNames.push(...getTemperamentKeys());
                }

                /** We need to track two-arg blocks in case they need expanding. */
                this._checkTwoArgBlocks = [];

                /** And arg clamp blocks in case they need expanding. */
                this._checkArgClampBlocks = [];

                /** Don't make duplicate action names. */
                /** Add a palette entry for any new storein blocks. */
                const stringValues = Object.create(null); /** label: [blocks with that label] */
                const actionNames = {}; /** action block: label block */
                const storeinNames = {}; /** storein block: label block */
                const temperamentNames = {}; /** temperament1 block: label block */
                const inlineBoxNames = new Set(); /** storein2 / namedbox values */
                const doNames = {}; /** do block: label block, nameddo block value */

                /** widget, note, action, and start blocks that need to be collapsed. */
                this.blocksToCollapse = [];

                /** Scan for any new action and storein blocks to identify */
                /** duplicates. We also need to track start and action blocks */
                /** that may need to be collapsed. */
                let name;
                for (let b = 0; b < blockObjs.length; b++) {
                    const blkData = blockObjs[b];
                    /** blkData[1] could be a string or an object. */
                    if (typeof blkData[1] === "string") {
                        name = blkData[1];
                    } else {
                        name = blkData[1][0];
                    }

                    if (!(name in this.protoBlockDict)) {
                        switch (name) {
                            case "hat":
                                name = "action";
                                break;
                            case "string":
                                name = "text";
                                break;
                            default:
                                console.debug("skipping " + name);
                                continue;
                        }
                    }

                    if (["arg", "twoarg"].includes(this.protoBlockDict[name].style)) {
                        if (this.protoBlockDict[name].expandable) {
                            this._checkTwoArgBlocks.push(this.blockList.length + b);
                        }
                    }

                    if (
                        [
                            "clamp",
                            "argclamp",
                            "argclamparg",
                            "doubleclamp",
                            "argflowclamp"
                        ].includes(this.protoBlockDict[name].style)
                    ) {
                        this._checkArgClampBlocks.push(this.blockList.length + b);
                    }

                    let key;
                    switch (name) {
                        case "text":
                            key = blkData[1][1];
                            if (stringValues[key] === undefined) {
                                stringValues[key] = [];
                            }
                            stringValues[key].push(b);
                            break;
                        case "action":
                        case "hat":
                            if (blkData[4][1] !== null) {
                                actionNames[b] = blkData[4][1];
                            }
                            break;
                        case "storein":
                            if (blkData[4][1] !== null) {
                                storeinNames[b] = blkData[4][1];
                            }
                            break;
                        case "temperament1":
                            if (blkData[1][1]?.customTemperamentNotes) {
                                temperamentNames[b] = blkData[4][1];
                            }
                            break;
                        case "storein2":
                        case "namedbox": {
                            if (Array.isArray(blkData[1])) {
                                const boxName = this._extractBoxName(blkData[1][1]);
                                if (boxName !== null) {
                                    inlineBoxNames.add(boxName);
                                }
                            }
                            break;
                        }
                        case "nameddo":
                        case "namedcalc":
                        case "nameddoArg":
                        case "namedcalcArg":
                            doNames[b] = blkData[1][1]["value"];
                            break;
                        default: {
                            const label = blkData[4][ACTION_NAME_SLOTS[name]];
                            if (["text", "string"].includes(blockObjs[label]?.[1][0])) {
                                doNames[b] = label;
                            }
                            break;
                        }
                    }

                    const proto = this.protoBlockDict[name];
                    if (proto && proto.hasCapability("collapsible")) {
                        if (
                            typeof blkData[1] === "object" &&
                            blkData[1].length > 1 &&
                            typeof blkData[1][1] === "object" &&
                            blkData[1][1] !== null &&
                            "collapsed" in blkData[1][1]
                        ) {
                            if (blkData[1][1]["collapsed"]) {
                                this.blocksToCollapse.push(this.blockList.length + b);
                            }
                        }
                    }
                }

                let updateBoxesPalette = false;
                const registeredBoxNames = new Set();
                /** Make sure new storein, storein2, and namedbox names have palette entries. */
                for (const b in storeinNames) {
                    const blkData = blockObjs[storeinNames[b]];
                    const boxName =
                        blkData && Array.isArray(blkData[1])
                            ? this._extractBoxName(blkData[1][1])
                            : null;
                    if (boxName === null || registeredBoxNames.has(boxName)) {
                        continue;
                    }
                    registeredBoxNames.add(boxName);
                    if (this._ensureBoxPaletteEntries(boxName)) {
                        updateBoxesPalette = true;
                    }
                }
                for (const boxName of inlineBoxNames) {
                    if (registeredBoxNames.has(boxName)) {
                        continue;
                    }
                    registeredBoxNames.add(boxName);
                    if (this._ensureBoxPaletteEntries(boxName)) {
                        updateBoxesPalette = true;
                    }
                }

                /** Make sure action names are unique. */
                const renamedActions = new Map(); /** old name: new name */
                for (const b in actionNames) {
                    /** Is there a proto do block with this name? If so, find a */
                    /** new name. */
                    /** Name = the value of the connected label. */
                    const blkData = blockObjs[actionNames[b]];
                    if (typeof blkData[1][1] === "string") {
                        name = blkData[1][1];
                    } else if (typeof blkData[1][1] === "number") {
                        /** Turtle Blocks files may label actions with numbers. */
                        name = blkData[1][1].toString();
                        blkData[1][1] = { value: name };
                    } else {
                        name = blkData[1][1]["value"];
                    }

                    /** If we have a stack named 'action', make the protoblock visible. */
                    if (name === _("action") || name === "action") {
                        this.setActionProtoVisibility(true);
                    }

                    const oldName = name;
                    let i = 1;
                    while (currentActionNames.includes(name)) {
                        name = oldName + i.toString();
                        i += 1;
                        /** Unreachable (N names, N + 1 candidates); safety guard only. */
                        if (i > currentActionNames.length + 1) {
                            console.debug("Could not generate unique action name.");
                            break;
                        }
                    }

                    /** Add this name to the list so we don't repeat. */
                    currentActionNames.push(name);

                    if (oldName !== name) {
                        /** Change the name of the action... */

                        console.debug("action " + oldName + " is being renamed " + name);
                        blkData[1][1] = { value: name };
                        if (!renamedActions.has(oldName)) {
                            renamedActions.set(oldName, name);
                        }
                    }
                }

                /**
                 * ...and any do blocks. This runs once all the renames are
                 * known: a do block already moved from "action" to "action1"
                 * must not be moved again when an incoming "action1" is
                 * itself renamed to "action11".
                 */
                if (renamedActions.size > 0) {
                    let blkName;
                    for (const d in doNames) {
                        const thisBlkData = blockObjs[d];
                        if (typeof thisBlkData[1] === "string") {
                            blkName = thisBlkData[1];
                        } else {
                            blkName = thisBlkData[1][0];
                        }
                        if (
                            ["nameddo", "namedcalc", "nameddoArg", "namedcalcArg"].includes(blkName)
                        ) {
                            const oldName = thisBlkData[1][1]["value"];
                            if (renamedActions.has(oldName)) {
                                thisBlkData[1][1] = { value: renamedActions.get(oldName) };
                            }
                        } else {
                            const doBlkData = blockObjs[doNames[d]];
                            if (typeof doBlkData[1][1] === "string") {
                                if (renamedActions.has(doBlkData[1][1])) {
                                    doBlkData[1][1] = renamedActions.get(doBlkData[1][1]);
                                }
                            } else {
                                const oldName = doBlkData[1][1]["value"];
                                if (renamedActions.has(oldName)) {
                                    doBlkData[1][1] = { value: renamedActions.get(oldName) };
                                }
                            }
                        }
                    }
                }

                /**
                 * A custom temperament is stored by name, so a merged one that
                 * shares a name with one already here gets a new name, and the
                 * blocks that select it follow.
                 */
                const renamedTemperaments = new Map(); /** old name: new name */
                for (const b in temperamentNames) {
                    const value = blockObjs[b][1][1];
                    const oldName = value.customName ?? "custom";
                    if (!renamedTemperaments.has(oldName)) {
                        name = oldName;
                        for (let i = 1; currentTemperamentNames.includes(name); i++) {
                            name = oldName + i;
                        }

                        currentTemperamentNames.push(name);
                        renamedTemperaments.set(oldName, name);
                    }

                    name = renamedTemperaments.get(oldName);
                    if (name !== oldName) {
                        value.customName = name;
                        const label = blockObjs[temperamentNames[b]]?.[1];
                        if (Array.isArray(label)) {
                            label[1] = { value: name };
                        }
                    }
                }

                if (renamedTemperaments.size > 0) {
                    const literal = arg => (Array.isArray(arg) ? (arg[1]?.value ?? arg[1]) : null);
                    const renameLiteral = arg => {
                        if (renamedTemperaments.has(literal(arg))) {
                            arg[1] = { value: renamedTemperaments.get(literal(arg)) };
                        }
                    };

                    const blockName = blkData =>
                        typeof blkData[1] === "string" ? blkData[1] : blkData[1][0];
                    const isSelector = blkData =>
                        ["settemperament", "temperament"].includes(blockName(blkData));
                    const textAt = i => {
                        const arg = blockObjs[i]?.[1];
                        return Array.isArray(arg) && ["text", "string"].includes(arg[0])
                            ? arg
                            : null;
                    };
                    const renameText = i => {
                        if (textAt(i)) {
                            renameLiteral(textAt(i));
                        }
                    };
                    this._visitBoxValues(
                        blockObjs,
                        (parent, slot) => isSelector(parent) && slot === 1,
                        renameText
                    );

                    for (const blkData of blockObjs) {
                        name = blockName(blkData);
                        // Custom notes store their temperament in customID, so follow any rename during merge.
                        if (name === "customNote" && Array.isArray(blkData[1])) {
                            const info = blkData[1][1];
                            if (renamedTemperaments.has(info?.customID)) {
                                info.customID = renamedTemperaments.get(info.customID);
                            }
                        } else if (name === "modename") {
                            const mode = blkData[1][1]?.customMode;
                            if (renamedTemperaments.has(mode?.temperamentKey)) {
                                mode.temperamentKey = renamedTemperaments.get(mode.temperamentKey);
                            }
                        } else if (
                            name === "temperamentname" &&
                            Array.isArray(blkData[1]) &&
                            !(blkData[4][0] in temperamentNames)
                        ) {
                            renameLiteral(blkData[1]);
                        } else if (isSelector(blkData)) {
                            renameText(blkData[4][1]);
                        }
                    }
                }

                if (this.activity.palettes?.updatePalettes) {
                    this.activity.palettes.updatePalettes("action");
                }
                if (updateBoxesPalette && this.activity.palettes?.updatePalettes) {
                    this.activity.palettes.updatePalettes("boxes");
                }

                /**
                 * This section of the code attempts to repair imported
                 * code. For example, it adds missing hidden blocks and
                 * convert old-style notes to new-style notes.
                 */
                const blockObjsLength = blockObjs.length;
                let extraBlocksLength = 0;
                let len;

                for (let b = 0; b < blockObjsLength; b++) {
                    if (typeof blockObjs[b][1] === "object") {
                        name = blockObjs[b][1][0];
                    } else {
                        name = blockObjs[b][1];
                    }

                    switch (name) {
                        case "accidental":
                        case "arpeggio":
                        case "articulation":
                        case "backward":
                        case "chorus":
                        case "crescendo":
                        case "decrescendo":
                        case "definemode":
                        case "dis":
                        case "drift":
                        case "duplicatenotes":
                        case "interval":
                        case "invert1":
                        case "fill":
                        case "flat":
                        case "harmonic2":
                        case "hollowline":
                        case "mapdrum":
                        case "multiplybeatfactor":
                        case "neighbor2":
                        case "note":
                        case "newnote":
                        case "newslur":
                        case "newstaccato":
                        case "newswing":
                        case "newswing2":
                        case "osctime":
                        case "phaser":
                        case "pluck":
                        case "ratiointerval":
                        case "rhythmicdot":
                        case "rhythmicdot2":
                        case "semitoneinterval":
                        case "setbpm":
                        case "setdrum":
                        case "setnotevolume2":
                        case "setratio":
                        case "setscalartransposition":
                        case "setsynthvolume2":
                        case "settimbre":
                        case "settransposition":
                        case "setvoice":
                        case "sharp":
                        case "skipnotes":
                        case "slur":
                        case "staccato":
                        case "swing":
                        case "switch":
                        case "tie":
                        case "tremolo":
                        case "tuplet2":
                        case "vibrato":
                            len = blockObjs[b][4].length;
                            /**
                             * Dock 0 is the parent and the last dock is the next
                             * block, so these blocks always have at least two
                             * connections. With fewer, the repairs below would
                             * write the hidden block into the parent slot, leaving
                             * the block and its hidden block pointing at each
                             * other -- a loop that overflows the stack the next
                             * time anything walks up the parents (#8679).
                             */
                            if (len < 2) {
                                abortLoad(
                                    "Too few connections for " +
                                        name +
                                        ": punting loading of new blocks!",
                                    blockObjs[b],
                                    _("Cannot load project: malformed block structure detected."),
                                    { preserveSession: true }
                                );
                                return;
                            }

                            if (name === "setsynthvolume2" && len === 4) {
                                // Legacy FlowBlock saves used [parent, synth, volume, next].
                                // Insert an empty clamp-body slot so the continuation and any
                                // repaired hidden block stay on dock 4 instead of doubling on dock 3.
                                blockObjs[b][4].splice(3, 0, null);
                                len = blockObjs[b][4].length;
                            }

                            if (last(blockObjs[b][4]) === null) {
                                /** If there is no next block, add a hidden block; */

                                console.debug(
                                    "last connection of " + name + " is null: adding hidden block"
                                );

                                console.debug(blockObjs[b][4]);
                                blockObjs[b][4][len - 1] = blockObjsLength + extraBlocksLength;
                                blockObjs.push([
                                    blockObjsLength + extraBlocksLength,
                                    "hidden",
                                    0,
                                    0,
                                    [b, null]
                                ]);
                                extraBlocksLength += 1;
                            } else {
                                const nextBlock = blockObjs[b][4][len - 1];
                                if (blockObjs[nextBlock] === undefined) {
                                    abortLoad(
                                        "Last connection of " +
                                            name +
                                            " is not a block in this project: punting loading of new blocks!",
                                        blockObjs[b],
                                        _("Cannot load project: invalid block connection detected.")
                                    );
                                    return;
                                }

                                let nextName;
                                if (typeof blockObjs[nextBlock][1] === "object") {
                                    nextName = blockObjs[nextBlock][1][0];
                                } else {
                                    nextName = blockObjs[nextBlock][1];
                                }

                                if (nextName !== "hidden") {
                                    console.debug(
                                        "last connection of " +
                                            name +
                                            " is " +
                                            nextName +
                                            ": adding hidden block"
                                    );
                                    /** If the next block is not a hidden block, add one. */
                                    blockObjs[b][4][len - 1] = blockObjsLength + extraBlocksLength;
                                    blockObjs[nextBlock][4][0] =
                                        blockObjsLength + extraBlocksLength;
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength,
                                        "hidden",
                                        0,
                                        0,
                                        [b, nextBlock]
                                    ]);
                                    extraBlocksLength += 1;
                                }
                            }

                            if (["note", "slur", "staccato", "swing"].includes(name)) {
                                /**
                                 * The conversion below reads the argument and
                                 * clamp docks, so it needs three connections.
                                 */
                                if (len < 3) {
                                    abortLoad(
                                        "Too few connections to convert " +
                                            name +
                                            " to newnote style: punting loading of new blocks!",
                                        blockObjs[b],
                                        _(
                                            "Cannot load project: malformed block structure detected."
                                        )
                                    );
                                    return;
                                }

                                /** We need to convert to newnote style: */
                                /** (1) add a vspace to the start of the clamp of a note block. */
                                const clampBlock = blockObjs[b][4][2];
                                blockObjs[b][4][2] = blockObjsLength + extraBlocksLength;
                                if (clampBlock === null) {
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength,
                                        "vspace",
                                        0,
                                        0,
                                        [b, null]
                                    ]);
                                } else {
                                    blockObjs[clampBlock][4][0] =
                                        blockObjsLength + extraBlocksLength;
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength,
                                        "vspace",
                                        0,
                                        0,
                                        [b, clampBlock]
                                    ]);
                                }

                                extraBlocksLength += 1;

                                /** (2) switch the first connection to divide 1 / arg. */
                                const argBlock = blockObjs[b][4][1];
                                blockObjs[b][4][1] = blockObjsLength + extraBlocksLength;
                                if (argBlock === null) {
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength,
                                        "divide",
                                        0,
                                        0,
                                        [
                                            b,
                                            blockObjsLength + extraBlocksLength + 1,
                                            blockObjsLength + extraBlocksLength + 2
                                        ]
                                    ]);
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength + 1,
                                        ["number", { value: 1 }],
                                        0,
                                        0,
                                        [blockObjsLength + extraBlocksLength]
                                    ]);
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength + 2,
                                        ["number", { value: 1 }],
                                        0,
                                        0,
                                        [blockObjsLength + extraBlocksLength]
                                    ]);
                                    extraBlocksLength += 3;
                                } else {
                                    blockObjs[argBlock][4][0] = blockObjsLength + extraBlocksLength;
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength,
                                        "divide",
                                        0,
                                        0,
                                        [b, blockObjsLength + extraBlocksLength + 1, argBlock]
                                    ]);
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength + 1,
                                        ["number", { value: 1 }],
                                        0,
                                        0,
                                        [blockObjsLength + extraBlocksLength]
                                    ]);
                                    extraBlocksLength += 2;
                                }

                                /** (3) create a "newnote" block instead. */
                                if (typeof blockObjs[b][1] === "object") {
                                    blockObjs[b][1][0] = "new" + name;
                                } else {
                                    blockObjs[b][1] = "new" + name;
                                }
                            }
                            break;
                        case "action":
                            /**
                             * Ensure that there is a hidden block as the first
                             * block in the child flow (connection 2) of an action
                             * block (required to make the backward block function
                             * properly).
                             */
                            len = blockObjs[b][4].length;
                            if (blockObjs[b][4][2] === null) {
                                /** If there is no child flow block, add a hidden block; */

                                console.debug(
                                    "last connection of " + name + " is null: adding hidden block"
                                );
                                blockObjs[b][4][2] = blockObjsLength + extraBlocksLength;
                                blockObjs.push([
                                    blockObjsLength + extraBlocksLength,
                                    "hidden",
                                    0,
                                    0,
                                    [b, null]
                                ]);
                                extraBlocksLength += 1;
                            } else {
                                const nextBlock = blockObjs[b][4][2];
                                let nextName;
                                if (typeof blockObjs[nextBlock][1] === "object") {
                                    nextName = blockObjs[nextBlock][1][0];
                                } else {
                                    nextName = blockObjs[nextBlock][1];
                                }

                                if (nextName !== "hidden") {
                                    console.debug(
                                        "last connection of " +
                                            name +
                                            " is " +
                                            nextName +
                                            ": adding hidden block"
                                    );
                                    /** If the next block is not a hidden block, add one. */
                                    blockObjs[b][4][2] = blockObjsLength + extraBlocksLength;
                                    blockObjs[nextBlock][4][0] =
                                        blockObjsLength + extraBlocksLength;
                                    blockObjs.push([
                                        blockObjsLength + extraBlocksLength,
                                        "hidden",
                                        0,
                                        0,
                                        [b, nextBlock]
                                    ]);
                                    extraBlocksLength += 1;
                                }
                            }
                            break;
                        case "aidebugger":
                        case "reflection":
                            /**
                             * The window opens when the clamp's flow reaches the
                             * hiddennoflow block below it (Logo.setDispatchBlock).
                             * Blocks saved before the macro added one, with only
                             * [parent, clamp], or rebuilt by an AI edit with an
                             * empty tail, have none, so the window never opened.
                             */
                            if (blockObjs[b][4].length === 2) {
                                blockObjs[b][4].push(null);
                            }
                            if (blockObjs[b][4].length === 3 && blockObjs[b][4][2] === null) {
                                console.debug(
                                    "last connection of " + name + " is null: adding hidden block"
                                );
                                blockObjs[b][4][2] = blockObjsLength + extraBlocksLength;
                                blockObjs.push([
                                    blockObjsLength + extraBlocksLength,
                                    "hiddennoflow",
                                    0,
                                    0,
                                    [b, null]
                                ]);
                                extraBlocksLength += 1;
                            }
                            break;
                        default:
                            break;
                    }
                }

                /**
                 * General out-of-range connection guard: every non-null
                 * connection must reference a valid index inside blockObjs.
                 * Connections outside [0, blockObjs.length) produce undefined
                 * when looked up in _processOneBlock and cause an unhandled
                 * TypeError in the NOP-substitution branch (and potentially
                 * elsewhere). Abort early here so no partial workspace is left
                 * behind, consistent with the existing dangling-next-block
                 * checks for clamp blocks above.
                 */
                const repairOutOfRange = Blocks.findOutOfRangeConnection(blockObjs);
                if (repairOutOfRange !== null) {
                    abortLoad(
                        "Out-of-range connection " +
                            repairOutOfRange.connId +
                            " in block " +
                            repairOutOfRange.blockIndex +
                            ": punting loading of new blocks!",
                        repairOutOfRange.blockData,
                        _("Cannot load project: invalid block connection detected.")
                    );
                    return;
                }

                if (Blocks.hasCycle(blockObjs)) {
                    abortLoad(
                        "Circular connection detected after block repair. Punting loading of new blocks!",
                        blockObjs,
                        _("Cannot load project: circular block connection detected."),
                        { preserveSession: true }
                    );
                    return;
                }

                /** Append to the current set of blocks. */
                this._adjustTheseStacks = [];
                this._adjustTheseDocks = [];
                this._loadCounter = blockObjs.length;

                // Preload audio samples for instruments used in this project (background task)
                if (this.activity && this.activity.logo && this.activity.logo.synth) {
                    this.activity.logo.synth.preloadProjectSamples(blockObjs);
                }

                const customModes = this._prepareCustomModes(blockObjs, merge);
                if (!merge) this._restoreCustomModes(customModes);
                this._restoreCustomChord(blockObjs);

                /** We add new blocks to the end of the block list. */
                const blockOffset = this.blockList.length;
                const firstBlock = this.blockList.length;
                this._activeLoadFirstBlock = firstBlock;

                /**
                 * Chunked block-loading: yield to the main thread every ~50ms
                 * so the browser can paint and remain interactive during
                 * large-project loads.  Each chunk processes CHUNK_SIZE blocks
                 * synchronously, then schedules the next chunk via setTimeout(0).
                 */
                const CHUNK_SIZE = 20;
                const totalBlocks = this._loadCounter;
                let bIndex = 0;

                // Check once before chunking instead of on every block.
                // Look in existing blocks and in the incoming batch.
                if (!this.customTemperamentDefined) {
                    if (this.findBlockInstance("temperament1")) {
                        this.customTemperamentDefined = true;
                    } else {
                        for (let b = 0; b < blockObjs.length; b++) {
                            const name =
                                typeof blockObjs[b][1] === "object"
                                    ? blockObjs[b][1][0]
                                    : blockObjs[b][1];
                            if (name === "temperament1") {
                                this.customTemperamentDefined = true;
                                break;
                            }
                        }
                    }
                }

                const processChunk = () => {
                    const chunkEnd = Math.min(bIndex + CHUNK_SIZE, totalBlocks);
                    for (let b = bIndex; b < chunkEnd; b++) {
                        this._processOneBlock(b, blockObjs, blockOffset, firstBlock);
                    }
                    bIndex = chunkEnd;
                    if (bIndex < totalBlocks) {
                        // requestAnimationFrame does not reliably fire in a hidden or
                        // backgrounded window (e.g. headless/CI browser runs), which
                        // silently stalls loading after the first chunk. setTimeout(0)
                        // still yields to the main thread but keeps running regardless
                        // of tab visibility.
                        //
                        //
                        // A deferred chunk runs on its own event-loop turn, outside
                        // the synchronous try/catch below that only covers the very
                        // first, synchronous processChunk() call. Without catching
                        // here too, a throw from block 21 onward would leave
                        // _loadInProgress stuck true forever, silently blocking
                        // every future loadNewBlocks() call.
                        //
                        // That same async boundary also means this throw can never
                        // reach whatever try/catch originally called loadNewBlocks()
                        // (see issue #8855) — so before re-throwing (to still
                        // surface the failure the same way a real browser would),
                        // tell any listener synchronously via pubsub, the same
                        // channel "finishedLoading" already uses for success.
                        this.setTimeout(() => {
                            try {
                                processChunk();
                            } catch (e) {
                                // Blocks past this one belong to the next queued load.
                                const endBlock = this.blockList.length;
                                this.activity._suppressRefresh = false;
                                this._lastLoadFailed = true;
                                this._undoCustomChordRestore();
                                this._advanceLoadQueue(loadToken, e);
                                pubsub.emit("loadFailed", {
                                    token: loadToken,
                                    firstBlock,
                                    endBlock,
                                    error: e
                                });
                                throw e;
                            }
                        }, 0);
                    } else if (merge) {
                        // A failed chunk must not leave imported modes in the library.
                        this._restoreCustomModes(customModes);
                    }
                };

                if (totalBlocks === 0) {
                    // No blocks means no per-block async completion will ever
                    // call cleanupAfterLoad, so nothing would otherwise mark
                    // this load finished. Route through the same finalize
                    // path a normal load ends on so finishedLoading still
                    // fires and the queue still advances.
                    this.cleanupAfterLoad();
                } else {
                    processChunk();
                }
            } catch (e) {
                const firstBlock = this._activeLoadFirstBlock;
                const endBlock = this.blockList.length;
                this.activity._suppressRefresh = false;
                this._lastLoadFailed = true;
                this._undoCustomChordRestore();
                this._advanceLoadQueue(loadToken, e);
                // This catch only ever runs for the first, synchronous chunk,
                // so for a direct call the throw below already reaches
                // whatever try/catch called loadNewBlocks() (that recovery
                // path works today). A queued request was started by the
                // load before it, so its throw reaches no caller of its own
                // and only "loadFailed" can tell those waiting on its token.
                if (queued) {
                    pubsub.emit("loadFailed", {
                        token: loadToken,
                        firstBlock,
                        endBlock,
                        error: e
                    });
                    return;
                }
                throw e;
            }
        };

        /**
         * Processes a single block object during load.  Extracted from
         * the former monolithic for-loop inside loadNewBlocks so the
         * loop can be chunked across frames.
         * @private
         */
        this._processOneBlock = (b, blockObjs, blockOffset, firstBlock) => {
            {
                const thisBlock = blockOffset + b;
                const blkData = blockObjs[b];
                let blkInfo;

                if (typeof blkData[1] === "object") {
                    if (blkData[1].length === 1) {
                        blkInfo = [blkData[1][0], { value: null }];
                    } else if (["number", "string"].includes(typeof blkData[1][1])) {
                        blkInfo = [blkData[1][0], { value: blkData[1][1] }];
                        const normName =
                            blkData[1][0] in BACKWARDCOMPATIBILITYDICT
                                ? BACKWARDCOMPATIBILITYDICT[blkData[1][0]]
                                : blkData[1][0];
                        const proto = this.protoBlockDict[normName];
                        if (proto && proto.hasCapability("collapsible")) {
                            blkInfo[1]["collapsed"] = false;
                        }
                    } else {
                        blkInfo = blkData[1];
                    }
                } else {
                    blkInfo = [blkData[1], { value: null }];
                    const normName =
                        blkData[1] in BACKWARDCOMPATIBILITYDICT
                            ? BACKWARDCOMPATIBILITYDICT[blkData[1]]
                            : blkData[1];
                    const proto = this.protoBlockDict[normName];
                    if (proto && proto.hasCapability("collapsible")) {
                        blkInfo[1]["collapsed"] = false;
                    }
                }

                let name = blkInfo[0];
                let value;
                let text;
                if (blkInfo[1] === null) {
                    value = null;
                    text = "";
                } else {
                    value = blkInfo[1]["value"];
                    text = blkInfo[1]["text"];
                    if (text === null) {
                        text = "";
                    }
                }

                if (name in BACKWARDCOMPATIBILITYDICT) {
                    name = BACKWARDCOMPATIBILITYDICT[name];
                }

                const that = this;

                let postProcess;
                /** A few special cases. */
                switch (name) {
                    case "start":
                        blkData[4][0] = null;
                        blkData[4][2] = null;
                        postProcess = args => {
                            const thisBlock = args[0];
                            const blkInfo = args[1];
                            that.blockList[thisBlock].value = that.turtles.getTurtleCount();
                            that.turtles.addTurtle(that.blockList[thisBlock], blkInfo);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkInfo[1]]
                        );
                        break;
                    case "newnote":
                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            args => {
                                that.blockList[args[0]].abcTempoContinuation = args[1] === true;
                                that.blockList[args[0]].midiMeterContinuation = args[2] === true;
                            },
                            [
                                thisBlock,
                                blkInfo[1]?.abcTempoContinuation,
                                blkInfo[1]?.midiMeterContinuation
                            ]
                        );
                        break;
                    case "action":
                    case "hat":
                        blkData[4][0] = null;
                        blkData[4][3] = null;
                        this._makeNewBlockWithConnections(
                            "action",
                            blockOffset,
                            blkData[4],
                            null,
                            null
                        );
                        break;
                    case "temperament1":
                        postProcess = args => {
                            const value = args[1];
                            let customName = "custom";
                            if (value.customName !== undefined) {
                                customName = value.customName;
                            }
                            that.blockList[args[0]].privateData = customName;
                            if (value.customTemperamentNotes !== undefined) {
                                const notes = {
                                    octaveRatio: value.octaveSpace,
                                    ...value.customTemperamentNotes
                                };
                                deleteTemperamentFromList(customName);
                                addTemperamentToDictionary(customName, notes);
                                updateTemperaments();
                            }
                            /** Is this correct? */
                            if (value.startingPitch !== undefined) {
                                that.activity.logo.synth.startingPitch = value.startingPitch;
                            }
                            that.activity.logo.customTemperamentDefined = true;
                            that.protoBlockDict["custompitch"].hidden = false;
                            that.activity.palettes.updatePalettes("pitch");
                        };
                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkInfo[1]]
                        );
                        break;
                    case "rhythmruler2":
                        /** Restore the widget edits, moving the drum ids like connections. */
                        postProcess = args => {
                            const rulerHistory = args[1]?.rulerHistory;
                            if (Array.isArray(rulerHistory)) {
                                that.blockList[args[0]].rulerHistory = rulerHistory
                                    .filter(
                                        entry =>
                                            Array.isArray(entry) &&
                                            Array.isArray(entry[0]) &&
                                            entry[0].every(
                                                edit =>
                                                    typeof edit === "number" ||
                                                    (Array.isArray(edit) &&
                                                        edit.length > 0 &&
                                                        !edit.includes(null))
                                            ) &&
                                            Number.isInteger(entry[1])
                                    )
                                    .map(entry => [entry[0], entry[1] + blockOffset]);
                            }
                        };
                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkInfo[1]]
                        );
                        break;
                    case "matrix":
                        /** Restore the selected cells, moving the block ids like connections. */
                        postProcess = args => {
                            const matrixCells = args[1]?.matrixCells;
                            if (Array.isArray(matrixCells)) {
                                that.blockList[args[0]].matrixCells = matrixCells
                                    .filter(
                                        cell =>
                                            Array.isArray(cell) &&
                                            Number.isInteger(cell[0]) &&
                                            cell[0] >= 0 &&
                                            Array.isArray(cell[1]) &&
                                            Number.isInteger(cell[1][0]) &&
                                            cell[1][0] >= 0 &&
                                            Number.isInteger(cell[1][1]) &&
                                            Number.isInteger(cell[2])
                                    )
                                    .map(cell => [
                                        cell[0] + blockOffset,
                                        [cell[1][0] + blockOffset, cell[1][1]],
                                        cell[2]
                                    ]);
                            }
                        };
                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkInfo[1]]
                        );
                        break;
                    case "pitchdrummatrix":
                        postProcess = args => {
                            const drumCells = args[1]?.drumCells;
                            if (Array.isArray(drumCells)) {
                                that.blockList[args[0]].drumCells = drumCells
                                    .filter(
                                        cell =>
                                            Array.isArray(cell) &&
                                            cell.length === 3 &&
                                            cell.every(n => Number.isInteger(n) && n >= 0)
                                    )
                                    .map(([pitch, drum, repeat]) => [
                                        pitch + blockOffset,
                                        drum + blockOffset,
                                        repeat
                                    ]);
                            }
                        };
                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkInfo[1]]
                        );
                        break;
                    case "storein2":
                        /** Named boxes and dos need private data. */
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].privateData = value;
                            that.blockList[thisBlock].value = null;
                            if (value === "box1") {
                                that.blockList[thisBlock].overrideName = _("box1");
                            } else if (value === "box2") {
                                that.blockList[thisBlock].overrideName = _("box2");
                            } else {
                                that.blockList[thisBlock].overrideName = value;
                            }
                            that.blockList[thisBlock].regenerateArtwork();
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "namedbox":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].privateData = value;

                            if (value === "box1") {
                                that.blockList[thisBlock].overrideName = _("box1");
                            } else if (value === "box2") {
                                that.blockList[thisBlock].overrideName = _("box2");
                            } else {
                                that.blockList[thisBlock].overrideName = value;
                            }

                            that.blockList[thisBlock].value = null;
                            that.blockList[thisBlock].regenerateArtwork();
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "namedarg":
                    case "namedcalc":
                    case "nameddo":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].privateData = value;
                            that.blockList[thisBlock].value = null;
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "doArg":
                        /** Arg clamps may need extra slots added. */
                        postProcess = args => {
                            const thisBlock = args[0];
                            const extraSlots = args[1].length - 4;
                            if (extraSlots > 0) {
                                const slotList = that.blockList[thisBlock].argClampSlots;
                                for (let i = 0; i < extraSlots; i++) {
                                    slotList.push(1);
                                    that._newLocalArgBlock(slotList.length);
                                    that.blockList[thisBlock].connections.push(null);
                                }
                                that.blockList[thisBlock].updateArgSlots(slotList);
                                for (let i = 0; i < args[1].length; i++) {
                                    if (args[1][i] !== null) {
                                        that.blockList[thisBlock].connections[i] =
                                            args[1][i] + firstBlock;
                                    } else {
                                        that.blockList[thisBlock].connections[i] = args[1][i];
                                    }
                                }
                            }
                            that._checkArgClampBlocks.push(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "doArg",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkData[4]]
                        );
                        break;
                    case "nameddoArg":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].privateData = value;
                            that.blockList[thisBlock].value = null;
                            const extraSlots = args[2].length - 3;
                            if (extraSlots > 0) {
                                const slotList = that.blockList[thisBlock].argClampSlots;
                                for (let i = 0; i < extraSlots; i++) {
                                    slotList.push(1);
                                    that._newLocalArgBlock(slotList.length);
                                    that.blockList[thisBlock].connections.push(null);
                                }
                                that.blockList[thisBlock].updateArgSlots(slotList);
                                for (let i = 0; i < args[2].length; i++) {
                                    if (args[2][i] !== null) {
                                        that.blockList[thisBlock].connections[i] =
                                            args[2][i] + firstBlock;
                                    } else {
                                        that.blockList[thisBlock].connections[i] = args[2][i];
                                    }
                                }
                            }
                            that._checkArgClampBlocks.push(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "nameddoArg",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value, blkData[4]]
                        );
                        break;
                    case "calcArg":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const extraSlots = args[1].length - 3;
                            if (extraSlots > 0) {
                                const slotList = that.blockList[thisBlock].argClampSlots;
                                for (let i = 0; i < extraSlots; i++) {
                                    slotList.push(1);
                                    that._newLocalArgBlock(slotList.length);
                                    that.blockList[thisBlock].connections.push(null);
                                }
                                that.blockList[thisBlock].updateArgSlots(slotList);
                                for (let i = 0; i < args[1].length; i++) {
                                    if (args[1][i] !== null) {
                                        that.blockList[thisBlock].connections[i] =
                                            args[1][i] + firstBlock;
                                    } else {
                                        that.blockList[thisBlock].connections[i] = args[1][i];
                                    }
                                }
                            }
                            that._checkArgClampBlocks.push(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "calcArg",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkData[4]]
                        );
                        break;
                    case "namedcalcArg":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].privateData = value;
                            that.blockList[thisBlock].value = null;
                            const extraSlots = args[2].length - 2;
                            if (extraSlots > 0) {
                                const slotList = that.blockList[thisBlock].argClampSlots;
                                for (let i = 0; i < extraSlots; i++) {
                                    slotList.push(1);
                                    that._newLocalArgBlock(slotList.length);
                                    that.blockList[thisBlock].connections.push(null);
                                }
                                that.blockList[thisBlock].updateArgSlots(slotList);
                                for (let i = 0; i < args[2].length; i++) {
                                    if (args[2][i] !== null) {
                                        that.blockList[thisBlock].connections[i] =
                                            args[2][i] + firstBlock;
                                    } else {
                                        that.blockList[thisBlock].connections[i] = args[2][i];
                                    }
                                }
                            }
                            that._checkArgClampBlocks.push(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "namedcalcArg",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value, blkData[4]]
                        );
                        break;
                    case "makeblock":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const extraSlots = args[1].length - 3;
                            if (extraSlots > 0) {
                                const slotList = that.blockList[thisBlock].argClampSlots;
                                for (let i = 0; i < extraSlots; i++) {
                                    slotList.push(1);
                                    that.blockList[thisBlock].connections.push(null);
                                }
                                that.blockList[thisBlock].updateArgSlots(slotList);
                                for (let i = 0; i < args[1].length; i++) {
                                    if (args[1][i] !== null) {
                                        that.blockList[thisBlock].connections[i] =
                                            args[1][i] + firstBlock;
                                    } else {
                                        that.blockList[thisBlock].connections[i] = args[1][i];
                                    }
                                }
                            }
                            that._checkArgClampBlocks.push(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "makeblock",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blkData[4]]
                        );
                        break;
                    /** Value blocks need a default value set. */
                    case "number":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].value = Number(value);
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "outputtools":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].privateData = value;
                            that.blockList[thisBlock].overrideName = value;
                        };

                        this._makeNewBlockWithConnections(
                            "outputtools",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, blockObjs[b][1][1].value]
                        );
                        break;
                    case "text":
                    case "solfege":
                    case "scaledegree2":
                    case "customNote":
                    case "eastindiansolfege":
                    case "notename":
                    case "modename":
                    case "chordname":
                    case "temperamentname":
                    case "invertmode":
                    case "filtertype":
                    case "oscillatortype":
                    case "accidentalname":
                    case "intervalname":
                    case "grid":
                    case "turtlekey":
                    case "boolean":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            const info = args[2];
                            that.blockList[thisBlock].value = value;
                            if (info && info.manualAccidental !== undefined) {
                                that.blockList[thisBlock].manualAccidental = info.manualAccidental;
                            }
                            if (info && info.customID !== undefined) {
                                that.blockList[thisBlock].customID = info.customID;
                            }
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value, blkInfo[1]]
                        );
                        break;
                    case "drumname":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].value = value;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );

                        /** Load the synth for this drum */
                        if (value === null) value = DEFAULTDRUM;
                        that.activity.logo.synth.loadSynth(0, getDrumSynthName(value));
                        break;
                    case "effectsname":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].value = value;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );

                        /** Load the synth for this drum */
                        if (value === null) value = DEFAULTEFFECT;
                        that.activity.logo.synth.loadSynth(0, getDrumSynthName(value));
                        break;
                    case "voicename":
                        postProcess = args => {
                            const thisBlock = args[0];
                            let value = args[1];
                            if (["simple 1", "simple 2", "simple 3", "simple 4"].includes(value)) {
                                value = "sine";
                            }

                            that.blockList[thisBlock].value = value;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );

                        /** Load the synth for this voice */
                        try {
                            if (value === null) {
                                value = DEFAULTVOICE;
                            }
                            this.activity.logo.synth.loadSynth(0, getVoiceSynthName(value));
                        } catch (e) {
                            console.debug(e);
                        }
                        break;
                    case "noisename":
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].value = value;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );

                        /** Load the synth for this noise */
                        try {
                            if (value === null) {
                                value = DEFAULTNOISE;
                            }
                            this.activity.logo.synth.loadSynth(0, getNoiseSynthName(value));
                        } catch (e) {
                            console.debug(e);
                        }
                        break;
                    case "loudness":
                    case "pitchness":
                        this._makeNewBlockWithConnections(name, blockOffset, blkData[4], null, []);
                        this.activity.logo.initMediaDevices();
                        break;
                    case "media":
                        /** Load a thumbnail into a media blocks. */
                        postProcess = args => {
                            const thisBlock = args[0];
                            const value = args[1];
                            that.blockList[thisBlock].value = value;
                            if (value !== null) {
                                /** Load artwork onto media block. */
                                that.blockList[thisBlock].loadThumbnail(null);
                            }
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "camera":
                        postProcess = args => {
                            const thisBlock = args[0];
                            /** const value = args[1]; */
                            that.blockList[thisBlock].value = CAMERAVALUE;
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "video":
                        postProcess = args => {
                            const thisBlock = args[0];
                            /** const value = args[1]; */
                            that.blockList[thisBlock].value = VIDEOVALUE;
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;

                    /** Define some constants for backward compatibility with Python projects. */
                    case "red":
                    case "black":
                        postProcess = thisBlock => {
                            that.blockList[thisBlock].value = 0;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "number",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            thisBlock
                        );
                        break;
                    case "white":
                        postProcess = thisBlock => {
                            that.blockList[thisBlock].value = 100;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "number",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            thisBlock
                        );
                        break;
                    case "orange":
                        postProcess = thisBlock => {
                            that.blockList[thisBlock].value = 10;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "number",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            thisBlock
                        );
                        break;
                    case "yellow":
                        postProcess = thisBlock => {
                            that.blockList[thisBlock].value = 20;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "number",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            thisBlock
                        );
                        break;
                    case "green":
                        postProcess = thisBlock => {
                            that.blockList[thisBlock].value = 40;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "number",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            thisBlock
                        );
                        break;
                    case "blue":
                        postProcess = thisBlock => {
                            that.blockList[thisBlock].value = 70;
                            that.updateBlockText(thisBlock);
                        };

                        this._makeNewBlockWithConnections(
                            "number",
                            blockOffset,
                            blkData[4],
                            postProcess,
                            thisBlock
                        );
                        break;
                    case "loadFile":
                        postProcess = args => {
                            that.blockList[args[0]].value = args[1];
                            that.updateBlockText(args[0]);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "wrapmode":
                        postProcess = args => {
                            let wrapVal = args[1];
                            if (wrapVal === null || wrapVal === true) {
                                wrapVal = "on";
                            } else if (wrapVal === false) {
                                wrapVal = "off";
                            }
                            that.blockList[args[0]].value = wrapVal;
                            that.updateBlockText(args[0]);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "audiofile":
                        postProcess = args => {
                            that.blockList[args[0]].value = args[1];
                            that.updateBlockText(args[0]);
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    case "customsample":
                        /** The value carries the cent adjustment set in the sampler. */
                        postProcess = args => {
                            that.blockList[args[0]].value = Array.isArray(args[1])
                                ? args[1].slice()
                                : null;
                        };

                        this._makeNewBlockWithConnections(
                            name,
                            blockOffset,
                            blkData[4],
                            postProcess,
                            [thisBlock, value]
                        );
                        break;
                    default:
                        /** Check that name is in the proto list */
                        if (!(name in this.protoBlockDict) || this.protoBlockDict[name] === null) {
                            if (this._unsupportedBlocksInCurrentLoad) {
                                this._unsupportedBlocksInCurrentLoad.add(name);
                            }
                            const postProcessUnknownBlock = args => {
                                /** save original block name */
                                that.blockList[args[0]].privateData = args[1];
                                that.blockList[args[0]].unknownBlock = blkData[1];
                            };

                            let newName = name;

                            /** Substitute a NOP block for an unknown block. */
                            const n = blkData[4].length;
                            /** Try to figure out if it is a flow or an arg block. */
                            let flowBlock = true;
                            /** Is the first connection attached to a flow block? */
                            const c = blkData[4][0];
                            if (c !== null && blockObjs[c] !== undefined) {
                                const cc = blockObjs[c][4].indexOf(b);
                                if (typeof blockObjs[c][1] === "string") {
                                    if (this.protoBlockDict[blockObjs[c][1]] !== undefined) {
                                        if (
                                            this.protoBlockDict[blockObjs[c][1]].dockTypes[cc] !==
                                            "in"
                                        ) {
                                            flowBlock = false;
                                        }
                                    }
                                } else {
                                    if (this.protoBlockDict[blockObjs[c][1][0]] !== undefined) {
                                        if (
                                            this.protoBlockDict[blockObjs[c][1][0]].dockTypes[
                                                cc
                                            ] !== "in"
                                        ) {
                                            flowBlock = false;
                                        }
                                    }
                                }
                            } else {
                                /** Or the last connection attached to a flow block? */
                                const c = last(blkData[4]);
                                if (c !== null && blockObjs[c] !== undefined) {
                                    const cc = blockObjs[c][4].indexOf(b);
                                    if (typeof blockObjs[c][1] === "string") {
                                        if (this.protoBlockDict[blockObjs[c][1]] !== undefined) {
                                            if (
                                                this.protoBlockDict[blockObjs[c][1]].dockTypes[
                                                    cc
                                                ] !== "out"
                                            ) {
                                                flowBlock = false;
                                            }
                                        } else {
                                            if (
                                                this.protoBlockDict[blockObjs[c][1][0]] !==
                                                undefined
                                            ) {
                                                if (
                                                    this.protoBlockDict[blockObjs[c][1][0]]
                                                        .dockTypes[cc] !== "out"
                                                ) {
                                                    flowBlock = false;
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            if (flowBlock) {
                                console.debug(n + ": substituting nop flow block for " + name);
                            } else {
                                console.debug(n + ": substituting nop arg block for " + name);
                            }

                            /** We cover the common cases here. */
                            switch (n) {
                                case 1:
                                    newName = "nopValueBlock";
                                    break;
                                case 2:
                                    if (flowBlock) {
                                        newName = "nopZeroArgBlock";
                                    } else {
                                        newName = "nopOneArgMathBlock";
                                    }
                                    break;
                                case 3:
                                    if (flowBlock) {
                                        newName = "nopOneArgBlock";
                                    } else {
                                        newName = "nopTwoArgMathBlock";
                                    }
                                    break;
                                case 4:
                                    newName = "nopTwoArgBlock";
                                    break;
                                case 5:
                                default:
                                    if (n > 5) {
                                        console.debug("WARNING: arg count exceed.");
                                    }
                                    newName = "nopThreeArgBlock";
                                    break;
                            }

                            this._makeNewBlockWithConnections(
                                newName,
                                blockOffset,
                                blkData[4],
                                postProcessUnknownBlock,
                                [thisBlock, name]
                            );
                        } else {
                            this._makeNewBlockWithConnections(name, blockOffset, blkData[4], null);
                        }
                        break;
                }

                if (thisBlock === this.blockList.length - 1) {
                    if (this.blockList[thisBlock].connections[0] === null) {
                        this.blockList[thisBlock].container.x = blkData[2];
                        this.blockList[thisBlock].container.y = blkData[3];
                        this._updateSpatialGrid(thisBlock);
                        this._adjustTheseDocks.push(thisBlock);
                        if (blkData[4][0] === null) {
                            this._adjustTheseStacks.push(thisBlock);
                        }
                        if (
                            blkData[2] < 0 ||
                            blkData[3] < 0 ||
                            blkData[2] >
                                this.activity.canvas.width / this.activity.turtleBlocksScale ||
                            blkData[3] >
                                this.activity.canvas.height / this.activity.turtleBlocksScale
                        ) {
                            this.activity.setHomeContainers(true);
                        }
                    }
                }
            }
        };

        /**
         * If all the blocks are loaded, we can make the final adjustments.
         * @param {Number} [loadGeneration] - the calling block's _loadGeneration
         *  (see makeNewBlock). A load that failed mid-chunk advances the queue
         *  immediately rather than waiting for its remaining blocks, so a
         *  completion arriving afterward belongs to an already-abandoned
         *  load; ignore it instead of decrementing whatever load is active
         *  now. Callers that don't pass this (e.g. existing direct calls)
         *  are treated as always belonging to the current load.
         * @public
         * @returns {void}
         */
        this.cleanupAfterLoad = async loadGeneration => {
            if (loadGeneration !== undefined && loadGeneration !== this._activeLoadGeneration) {
                return;
            }

            this._loadCounter -= 1;
            // Early return BEFORE the try block is intentional:
            // intermediate calls must not run the finally, which resets
            // _suppressRefresh, until all blocks are loaded.
            if (this._loadCounter > 0) {
                return;
            }

            try {
                this._findDrumURLs();

                this.updateBlockPositions();

                // Rebuild spatial grid after all blocks are positioned
                this._rebuildSpatialGrid();

                this._cleanupStacks();

                for (let i = 0; i < this.blocksToCollapse.length; i++) {
                    this.blockList[this.blocksToCollapse[i]].collapseToggle();
                }

                this.blocksToCollapse = [];

                // _expandClamps() and collapseToggle() can update dock offsets
                // after _cleanupStacks() placed blocks, while regenerateArtwork()
                // only re-runs adjustDocks() asynchronously. Re-run adjustDocks()
                // so block positions are final before runAfterLoad() fires.
                for (let blk = 0; blk < this._adjustTheseDocks.length; blk++) {
                    this.adjustDocks(this._adjustTheseDocks[blk], true);
                }

                /** Do a final check on the action and boxes palettes. */
                let updatePalettes = false;
                for (const blk of Object.keys(this.blockList)) {
                    if (this.blockList[blk]?.name === "action" && !this.blockList[blk].trash) {
                        const myBlock = this.blockList[blk];
                        const c = myBlock.connections[1];
                        if (
                            c !== null &&
                            this.blockList[c].value !== _("action") &&
                            this.blockList[c].value !== "action"
                        ) {
                            const metadata = this.actionMetadata(blk);
                            if (
                                this.newNameddoBlock(
                                    this.blockList[c].value,
                                    metadata.hasReturn,
                                    metadata.hasArgs
                                )
                            ) {
                                updatePalettes = true;
                            }
                        }
                    }
                }

                if (updatePalettes && this.activity.palettes?.updatePalettes) {
                    this.activity.palettes.updatePalettes("action");
                }

                updatePalettes = false;
                const checkedBoxNames = new Set();
                for (const blk of Object.keys(this.blockList)) {
                    const myBlock = this.blockList[blk];
                    if (!myBlock || myBlock.trash) {
                        continue;
                    }
                    let rawBoxName = null;
                    if (myBlock.name === "storein") {
                        const c = myBlock.connections[1];
                        if (c !== null && this.blockList[c]) {
                            rawBoxName = this.blockList[c].value;
                        }
                    } else if (myBlock.name === "storein2" || myBlock.name === "namedbox") {
                        rawBoxName = myBlock.privateData;
                    }
                    const boxName = this._extractBoxName(rawBoxName, false);
                    if (boxName === null || checkedBoxNames.has(boxName)) {
                        continue;
                    }
                    checkedBoxNames.add(boxName);
                    if (this._ensureBoxPaletteEntries(boxName)) {
                        updatePalettes = true;
                    }
                }

                if (updatePalettes && this.activity.palettes?.updatePalettes) {
                    this.activity.palettes.updatePalettes("boxes");
                }

                document.body.style.cursor = "default";
                document.getElementById("load-container").style.display = "none";
                // Stop the loading animation interval to prevent CPU waste
                if (this.activity.stopLoadAnimation) {
                    this.activity.stopLoadAnimation();
                }
                if (
                    this._unsupportedBlocksInCurrentLoad &&
                    this._unsupportedBlocksInCurrentLoad.size > 0
                ) {
                    const unsupportedList = Array.from(this._unsupportedBlocksInCurrentLoad).join(
                        ", "
                    );
                    if (this.activity && typeof this.activity.errorMsg === "function") {
                        this.activity.errorMsg(
                            _(
                                "Some blocks in this project are unsupported and were replaced with placeholders: %s"
                            ).replace(/%s/g, () => unsupportedList)
                        );
                    }
                    this._unsupportedBlocksInCurrentLoad.clear();
                }

                // Tagged with the request token loadNewBlocks() returned for
                // the load that just finished, the same way "loadFailed" is
                // tagged, so a listener scoped to one particular
                // loadNewBlocks() call (e.g. ProjectManager._loadStart()'s
                // recovery watcher) can tell it apart from some other,
                // unrelated call's completion — including one that was
                // still queued behind this one when that listener was set
                // up (review comment on issue #8855's fix).
                pubsub.emit("finishedLoading", {
                    token: this._activeLoadToken,
                    firstBlock: this._activeLoadFirstBlock
                });
            } finally {
                /** All blocks loaded — allow canvas redraws again. */
                this.activity._suppressRefresh = false;
                this.activity.refreshCanvas();
                this._advanceLoadQueue();
            }
        };

        /**
         * Cleanup the stacks after load.
         * @private
         * @returns {void}
         */
        this._cleanupStacks = () => {
            /** Sort the blocks from inside to outside. */
            let blocksToCheck = [];
            for (let b = 0; b < this._checkArgClampBlocks.length; b++) {
                const bb = this._checkArgClampBlocks[b];
                blocksToCheck.push([bb, this._getNestingDepth(bb), "1arg"]);
            }

            for (let b = 0; b < this._checkTwoArgBlocks.length; b++) {
                const bb = this._checkTwoArgBlocks[b];
                blocksToCheck.push([bb, this._getNestingDepth(bb), "2arg"]);
            }

            blocksToCheck = blocksToCheck.sort((a, b) => {
                return a[1] - b[1];
            });

            blocksToCheck = blocksToCheck.reverse();

            for (let i = 0; i < blocksToCheck.length; i++) {
                if (blocksToCheck[i][2] === "1arg") {
                    this._adjustArgClampBlock([blocksToCheck[i][0]]);
                } else {
                    this._adjustExpandableTwoArgBlock([blocksToCheck[i][0]]);
                }
            }

            for (let blk = 0; blk < this._adjustTheseDocks.length; blk++) {
                this.adjustDocks(this._adjustTheseDocks[blk], true);
                /** blockBlocks._expandTwoArgs(); */
            }

            this._expandClamps();

            for (let blk = 0; blk < this._adjustTheseStacks.length; blk++) {
                this.raiseStackToTop(this._adjustTheseStacks[blk]);
            }
        };

        /**
         * Look for Return and Arg blocks in an action stack.
         * @param - blk - block
         * @public
         * @returns { hasReturn: boolean, hasArgs: boolean }
         */
        this.actionMetadata = blk => {
            if (this.blockList[blk].name !== "action") {
                return { hasReturn: false, hasArgs: false };
            }
            this.findDragGroup(blk);
            let hasReturn = false;
            let hasArgs = false;
            for (let b = 0; b < this.dragGroup.length; b++) {
                const name = this.blockList[this.dragGroup[b]].name;
                if (name === "return") {
                    hasReturn = true;
                } else if (name === "arg" || name === "namedarg") {
                    hasArgs = true;
                }
                if (hasReturn && hasArgs) {
                    break;
                }
            }
            return { hasReturn, hasArgs };
        };

        /**
         * Look for a Return block in an action stack.
         * @param - blk - block
         * @public
         * @returns boolean
         */
        this.actionHasReturn = blk => this.actionMetadata(blk).hasReturn;

        /**
         * Look for an Arg block in an action stack.
         * @param - blk - block
         * @public
         * @returns boolean
         */
        this.actionHasArgs = blk => this.actionMetadata(blk).hasArgs;

        /**
         * Move the stack associated with blk to the top.
         * @param - blk - block
         * @public
         * @returns {void}
         */
        this.raiseStackToTop = blk => {
            const topBlk = this.findTopBlock(blk);
            this.findDragGroup(topBlk);

            let z = this.activity.blocksContainer.children.length - 1;
            for (let b = 0; b < this.dragGroup.length; b++) {
                this.activity.blocksContainer.setChildIndex(
                    this.blockList[this.dragGroup[b]].container,
                    z
                );
                z -= 1;
            }

            this.activity.refreshCanvas();
        };

        /**
         * Deletes an Action block
         * @param - myblock - new variable
         * @public
         * @returns {void}
         */
        this.deleteActionBlock = async myBlock => {
            const actionArg = this.blockList[myBlock.connections[1]];
            if (actionArg) {
                const actionName = actionArg.value;
                /** Look for any "orphan" action blocks. */
                for (const blk of Object.keys(this.blockList)) {
                    const thisBlock = this.blockList[blk];
                    if (!thisBlock || thisBlock.trash) continue;

                    /** We are only interested in do and nameddo blocks. */
                    if (
                        ![
                            "nameddo",
                            "namedcalcArg",
                            "nameddoArg",
                            "do",
                            "calc",
                            "calcArg",
                            "doArg"
                        ].includes(thisBlock.name)
                    ) {
                        continue;
                    }

                    /** Make sure it is not connected. */
                    if (thisBlock.connections[0] !== null) {
                        continue;
                    }

                    if (thisBlock.name !== "calc") {
                        if (last(thisBlock.connections) !== null) {
                            continue;
                        }
                    }

                    if (thisBlock.name === "calcArg") {
                        if (thisBlock.connections[2] !== null) {
                            continue;
                        }
                    }

                    if (thisBlock.name === "doArg") {
                        if (thisBlock.connections[2] !== null) {
                            continue;
                        }
                    }

                    if (thisBlock.name === "namedcalcArg") {
                        if (thisBlock.connections[1] !== null) {
                            continue;
                        }
                    }

                    let argBlock;
                    let blockValue;
                    switch (thisBlock.name) {
                        case "doArg":
                        case "calcArg":
                        case "calc":
                        case "do":
                            if (thisBlock.connections[1] !== null) {
                                argBlock = this.blockList[thisBlock.connections[1]];
                                blockValue = argBlock.value;
                            }
                            break;
                        case "nameddoArg":
                        case "namedcalcArg":
                        case "nameddo":
                            argBlock = null;
                            blockValue = thisBlock.privateData;
                            break;
                    }

                    if (blockValue === actionName) {
                        thisBlock.trash = true;
                        if (argBlock !== null) {
                            argBlock.hide();
                            argBlock.trash = true;
                        }
                    }
                }

                /** Delete action blocks from action palette. */
                /** Use a timeout to avoid palette refresh race condition. */
                this.deleteActionTimeout += 50;
                const timeout = this.deleteActionTimeout;
                await delayExecution(timeout);
                this.deleteActionTimeout -= 50;
                this.activity.palettes.removeActionPrototype(actionName);
            }
        };

        /**
         * Capture a preview of the stack of blocks.
         * @param {number} topBlockId - The ID of the top block of the stack.
         * @returns {string|null} - Data URL of the stack preview or null.
         */
        this.captureStackPreview = topBlockId => {
            this.findDragGroup(topBlockId);
            const blocks = this.dragGroup.map(id => this.blockList[id]);
            if (blocks.length === 0) return null;

            // Find bounds of the entire stack
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;

            blocks.forEach(block => {
                if (block.container) {
                    // Use block.width/height if available, otherwise getBounds
                    let b = { x: 0, y: 0, width: block.width || 0, height: block.height || 0 };
                    if (b.width === 0 || b.height === 0) {
                        const actualBounds = block.container.getBounds();
                        if (actualBounds) {
                            b = actualBounds;
                        }
                    }

                    const x = block.container.x + b.x * (block.container.scaleX || 1);
                    const y = block.container.y + b.y * (block.container.scaleY || 1);
                    const w = b.width * (block.container.scaleX || 1);
                    const h = b.height * (block.container.scaleY || 1);

                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x + w);
                    maxY = Math.max(maxY, y + h);
                }
            });

            if (minX === Infinity || maxX === -Infinity) return null;

            // Add padding for better look
            const padding = 20;
            minX -= padding;
            minY -= padding;
            maxX += padding;
            maxY += padding;

            const width = maxX - minX;
            const height = maxY - minY;

            // Limit preview size to keep memory usage reasonable
            const MAX_PREVIEW_WIDTH = 400;
            const MAX_PREVIEW_HEIGHT = 400;
            let scale = 1;
            if (width > MAX_PREVIEW_WIDTH || height > MAX_PREVIEW_HEIGHT) {
                scale = Math.min(MAX_PREVIEW_WIDTH / width, MAX_PREVIEW_HEIGHT / height);
            }

            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, width * scale);
            canvas.height = Math.max(1, height * scale);
            const ctx = canvas.getContext("2d");

            // Fill background to ensure visibility
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.scale(scale, scale);

            blocks.forEach(block => {
                if (block.container) {
                    ctx.save();
                    ctx.translate(block.container.x - minX, block.container.y - minY);
                    ctx.scale(block.container.scaleX || 1, block.container.scaleY || 1);

                    // Temporarily uncache to ensure all children (text, etc.) are drawn correctly
                    const wasCached = !!block.container.bitmapCache;
                    if (wasCached) {
                        block.container.uncache();
                    }

                    block.container.draw(ctx);

                    // Re-cache if it was cached (though sendStackToTrash will uncache it anyway)
                    if (wasCached) {
                        block.container.cache(
                            0,
                            0,
                            block.width,
                            block.height,
                            this.activity.turtleBlocksScale || 1
                        );
                    }

                    ctx.restore();
                }
            });

            try {
                return canvas.toDataURL("image/png");
            } catch (error) {
                if (error.name === "SecurityError") return null;
                throw error;
            }
        };

        /**
         * Permanently dispose of a block by index, freeing its resources and circular references
         * @param {number} blkIdx - Index of the block in blockList
         * @public
         * @returns {void}
         */
        this.disposeBlock = blkIdx => {
            if (blkIdx === null || blkIdx === undefined || !this.blockList[blkIdx]) {
                return;
            }
            const block = this.blockList[blkIdx];
            if (typeof block.dispose === "function") {
                block.dispose();
            }
            if (this.blockArt && this.blockArt[blkIdx]) {
                delete this.blockArt[blkIdx];
            }
            if (this.blockCollapseArt && this.blockCollapseArt[blkIdx]) {
                delete this.blockCollapseArt[blkIdx];
            }
            if (this.trashPositions && this.trashPositions[blkIdx]) {
                delete this.trashPositions[blkIdx];
            }
            // The block is gone for good, so drop it from the spatial grid too --
            // otherwise _getNearbyBlocks keeps handing out this index after
            // blockList[blkIdx] has been nulled out below (issue #8610).
            this._viewportHomeBoundsDirty = true;
            const idx = Number(blkIdx);
            this._removeFromSpatialGrid(idx);
            this._blockGridCell.delete(idx);
            const viewportKeys = this._blockViewportCells.get(idx);
            if (viewportKeys) {
                for (const key of viewportKeys) {
                    const cell = this._viewportGrid.get(key);
                    if (cell) {
                        cell.delete(idx);
                        if (cell.size === 0) this._viewportGrid.delete(key);
                    }
                }
                this._blockViewportCells.delete(idx);
            }
            this._viewportAlwaysVisible.delete(idx);
            this._viewportFallback.delete(idx);
            this._viewportVisibleBlocks.delete(idx);
            this.blockList[blkIdx] = null;
        };

        const applyValueChange = (
            blockId,
            value,
            text,
            customID,
            octave = undefined,
            renamedBoxIds = undefined,
            fromValue = undefined
        ) => {
            const block = this.blockList[blockId];
            if (!block) {
                return;
            }
            if (Array.isArray(renamedBoxIds)) {
                if (!block.label) block.label = { value, style: {} };
                block.label.value = value;
                if (renamedBoxIds.length > 0) {
                    this.renameBoxes(fromValue, value, renamedBoxIds);
                    this.renameNamedboxes(fromValue, value, renamedBoxIds);
                    this.renameStoreinBoxes(fromValue, value, renamedBoxIds);
                    this.renameStorein2Boxes(fromValue, value, renamedBoxIds);
                }
                if (this.palettes) {
                    this.palettes.hide();
                    this.palettes.updatePalettes("boxes");
                    this.palettes.show();
                }
            } else if (!["media", "audiofile", "loadFile", "customNote"].includes(block.name)) {
                if (!block.label) block.label = { value, style: {} };
                block.label.value = value;
                block._labelChanged(true, true);
            }

            block.value = value;
            if (customID !== undefined) {
                block.customID = customID;
            }
            if (text !== null && block.text) {
                block.text.text = text;
            }
            if (
                octave !== undefined &&
                block.connections &&
                block.connections[0] !== null &&
                typeof this.setPitchOctave === "function"
            ) {
                this.setPitchOctave(block.connections[0], octave);
                const parentBlock = this.blockList[block.connections[0]];
                const octaveBlockIdx =
                    parentBlock && parentBlock.connections ? parentBlock.connections[2] : null;
                const octaveBlock =
                    octaveBlockIdx !== null && octaveBlockIdx !== undefined
                        ? this.blockList[octaveBlockIdx]
                        : null;
                if (octaveBlock && typeof octaveBlock._updateAccessibleElement === "function") {
                    octaveBlock._updateAccessibleElement();
                }
            }
            if (block.name === "media" && typeof block.loadThumbnail === "function") {
                block.loadThumbnail(null);
            } else if (["audiofile", "loadFile"].includes(block.name)) {
                this.updateBlockText(blockId);
            }
            block.updateCache();
            if (typeof block._updateAccessibleElement === "function") {
                block._updateAccessibleElement();
            }
            this.activity.refreshCanvas();
        };

        /**
         * Where a block is docked: its parent and the connection it uses there.
         * @param {Block} myBlock
         * @public
         * @returns {{parent: number|null, slot: number|null}}
         */
        this.dockOf = myBlock => {
            const parent = myBlock.connections[0] ?? null;
            return {
                parent,
                slot:
                    parent === null
                        ? null
                        : this.blockList[parent].connections.indexOf(myBlock.blockIndex)
            };
        };

        /**
         * Take the stack a move history entry is about (its block down to its
         * bottom) out of the stack it is docked in, then dock it onto dock or
         * leave it loose at x, y. The blocks below it close the gap, or filler
         * takes its place when it sits in an argument slot. The blocks it left
         * are resized once it is docked again, so a stack going back into the
         * same clamp does not redraw that clamp twice.
         * @param {object} action
         * @param {{parent: number|null, slot: number|null}} dock
         * @param {number} x
         * @param {number} y
         * @param {number|null} filler
         * @private
         * @returns {Promise}
         */
        this._moveStack = async (action, dock, x, y, filler = null, argClamp = null) => {
            const { blockId: blk, bottom = null } = action;
            const parent = this.blockList[blk].connections[0];
            const parentBlock = this.blockList[parent];
            const container = parentBlock ? this.insideExpandableBlock(blk) : null;
            if (parentBlock) {
                const next = bottom === null ? filler : last(this.blockList[bottom].connections);
                parentBlock.connections[parentBlock.connections.indexOf(blk)] = next;
                this.blockList[blk].connections[0] = null;
                if (next !== null) {
                    this.blockList[next].connections[0] = parent;
                }
                if (bottom !== null) {
                    this.blockList[bottom].connections.splice(-1, 1, null);
                }
                if (parentBlock.name === "action" && filler !== null) {
                    const name = this.blockList[blk].value;
                    const restored = this.blockList[filler].value;
                    const { hasReturn, hasArgs } = this.actionMetadata(parent);
                    this.activity.palettes.removeActionPrototype(name);
                    delete this.protoBlockDict["myDo_" + name];
                    this.newNameddoBlock(restored, hasReturn, hasArgs);
                    this.renameNameddos(name, restored);
                    this.renameDos(name, restored);
                    this.activity.palettes.updatePalettes("action");
                }
                this.addDefaultBlock(container, blk);
                this.adjustDocks(this.findTopBlock(parent), true);
            }

            /**
             * A redo whose slots cannot be put back inserts the block again: into the slot
             * it had if that is free, otherwise onto the argument it was first dropped on.
             */
            const unrestored = argClamp ? this._snapshotArgSlots(argClamp.blk) : null;
            const reinsert = argClamp && !this._restoreArgSlots(argClamp) && dock === action.to;
            let target = dock;
            let before = null;
            if (reinsert) {
                before = this._snapshotArgSlots(argClamp.blk);
                const clamp = this.blockList[argClamp.blk];
                const end = (clamp.isArgumentLikeBlock() ? 2 : 1) + before.slots.length;
                const free = dock.slot < end && clamp.connections[dock.slot] === null;
                target = { parent: argClamp.blk, slot: free ? dock.slot : dock.slot - 1 };
            }

            const docked = await this._dockStack(blk, target);
            /** A dock can still refuse the block, such as one inside a collapsed stack. */
            const refused =
                argClamp &&
                target.parent === argClamp.blk &&
                this.blockList[blk].connections[0] === null;
            if (refused) {
                /** Take back the slots restored for a block that never arrived. */
                this._restoreArgSlots(unrestored);
            }
            if (!docked || refused) {
                this.moveBlock(blk, x, y);
            } else if (
                reinsert &&
                this.blockList[blk].connections[0] === argClamp.blk &&
                this.blockList[argClamp.blk].connections.includes(blk)
            ) {
                /** The next undo and redo start from what this insert did. */
                action.to = this.dockOf(this.blockList[blk]);
                action.argClampBefore = before;
                action.argClampAfter = this._snapshotArgSlots(argClamp.blk, blk);
            }

            if (!parentBlock) {
                if (argClamp) {
                    this._adjustArgClampBlock([argClamp.blk]);
                    this.adjustDocks(this.findTopBlock(argClamp.blk), true);
                }
                return;
            }

            if (parentBlock.isArgClamp()) {
                this._adjustArgClampBlock([parent]);
            } else if (
                parentBlock.isTwoArgBlock() ||
                (parentBlock.isArgBlock() && parentBlock.isExpandableBlock())
            ) {
                this._adjustExpandableTwoArgBlock([parent]);
            }
            for (let clamp = container; clamp !== null; clamp = this.insideExpandableBlock(clamp)) {
                this.clampBlocksToCheck.push([clamp, 0]);
                if (this.blockList[clamp].name === "ifthenelse") {
                    this.clampBlocksToCheck.push([clamp, 1]);
                }
            }
            this.adjustExpandableClampBlock();
            this.adjustDocks(this.findTopBlock(parent), true);
        };

        /**
         * Record which arguments an arg clamp holds, and the size of each slot.
         * @param {number} blk
         * @param {number|null} without - an argument to record as an empty slot
         * @private
         * @returns {{blk: number, args: Array<number|null>, slots: number[]}}
         */
        this._snapshotArgSlots = (blk, without = null) => {
            const clamp = this.blockList[blk];
            const first = clamp.isArgumentLikeBlock() ? 2 : 1;
            const slots = clamp.argClampSlots.slice();
            const args = clamp.connections
                .slice(first, first + slots.length)
                .map(c => (c === without ? null : c));
            return { blk, args, slots };
        };

        /**
         * Put back the argument slots an insert into an occupied arg-clamp slot shifted.
         * Delete extracts blocks without recording history, so a clamp that no longer
         * holds the same arguments is left as it is.
         * @param {{blk: number, args?: Array<number|null>, slots?: number[]}} saved
         * @private
         * @returns {boolean} false when the slots could not be put back
         */
        this._restoreArgSlots = ({ blk, args, slots }) => {
            const clamp = this.blockList[blk];
            const first = clamp.isArgumentLikeBlock() ? 2 : 1;
            const count = clamp.argClampSlots.length;
            /** Trash cleanup removes the saved arguments once one is gone for good. */
            if (!args) {
                return false;
            }
            const held = list =>
                list
                    .filter(c => c !== null)
                    .sort((a, b) => a - b)
                    .join();
            if (held(clamp.connections.slice(first, first + count)) !== held(args)) {
                return false;
            }
            const connections = clamp.connections.slice();
            connections.splice(first, count, ...args);
            clamp.connections = connections;
            clamp.updateArgSlots(slots.slice());
            return true;
        };

        /**
         * Dock a loose stack onto a connection, wherever that connection is now.
         * @param {number} blk
         * @param {{parent: number|null, slot: number|null, exact?: boolean}} dock
         * @private
         * @returns {Promise<boolean>} false when there is nothing to dock onto
         */
        this._dockStack = async (blk, { parent, slot, exact } = {}) => {
            const myBlock = this.blockList[blk];
            const parentBlock = this.blockList[parent];
            if (!parentBlock || parentBlock.trash || !parentBlock.docks[slot] || myBlock.trash) {
                return false;
            }

            this.moveBlock(
                blk,
                parentBlock.container.x + parentBlock.docks[slot][0] - myBlock.docks[0][0],
                parentBlock.container.y + parentBlock.docks[slot][1] - myBlock.docks[0][1]
            );
            // Keep the recorded dock when several docks sit at the same spot.
            const target = { targetBlock: parent, connectionIndex: slot };
            if (exact) target.exact = true;
            await this.blockMoved(blk, false, target);
            return true;
        };

        /**
         * Keep the replacement visible if both stacks share the saved position.
         * @param {number} blk - Restored root.
         * @param {number} other - Replacement root.
         */
        this._separateRestoredStack = (blk, other) => {
            const bounds = id => {
                this.findDragGroup(id);
                const box = this._getBlockBounds(this.blockList[id]);
                for (const child of this.dragGroup) {
                    const block = this.blockList[child];
                    if (!block?.container) continue;
                    const rect = this._getBlockBounds(block);
                    box.left = Math.min(box.left, rect.left);
                    box.right = Math.max(box.right, rect.right);
                    box.top = Math.min(box.top, rect.top);
                    box.bottom = Math.max(box.bottom, rect.bottom);
                }
                return box;
            };
            const taken = bounds(other);
            const loose = bounds(blk);
            if (
                loose.left >= taken.right ||
                loose.right <= taken.left ||
                loose.top >= taken.bottom ||
                loose.bottom <= taken.top
            ) {
                return;
            }

            const view = this._getWorkspaceViewport();
            const gap = this.activity.cellSize;
            const right = taken.right + gap - loose.left;
            const left = taken.left - gap - loose.right;
            const down = taken.bottom + gap - loose.top;
            const up = taken.top - gap - loose.bottom;
            const offsets = [
                [right, 0],
                [left, 0],
                [0, down],
                [0, up]
            ];
            const [dx, dy] =
                offsets.find(
                    ([x, y]) =>
                        !view ||
                        (loose.left + x >= view.left &&
                            loose.right + x <= view.right &&
                            loose.top + y >= view.top &&
                            loose.bottom + y <= view.bottom)
                ) || offsets[0];
            this.moveStackRelative(blk, dx, dy);
        };

        /**
         * Only reuse the original socket. A replacement, even a default block,
         * belongs to the current project and must never be displaced.
         * @param {number} blk - Restored stack root.
         * @param {object} dock - Original parent and socket.
         * @returns {Promise<boolean>} Whether the stack was reconnected.
         */
        this.reconnectFromTrash = async (blk, { parent, slot, owner, slots }) => {
            const root = this.blockList[blk];
            const target = this.blockList[parent];
            if (!root?.container || root.trash || root.connections[0] !== null) return false;
            if (
                !target ||
                target !== owner ||
                target.trash ||
                target.inCollapsed ||
                target.collapsed ||
                !target.container ||
                target.connections.length !== slots ||
                !target.docks[slot] ||
                !root.docks[0] ||
                !this._testConnectionType(root.docks[0][2], target.docks[slot][2])
            ) {
                return false;
            }

            this.findDragGroup(blk);
            if (this.dragGroup.includes(parent)) return false;
            if (target.connections[slot] !== null) {
                const other = target.connections[slot];
                if (this.blockList[other]?.container) this._separateRestoredStack(blk, other);
                return false;
            }
            await this._dockStack(blk, { parent, slot, exact: true });
            return root.connections[0] === parent && target.connections[slot] === blk;
        };

        /**
         * Run undo and redo steps one at a time, so a stack that is still
         * docking is in place before the next step reads the connections.
         * @param {Function} step
         * @private
         * @returns {Promise}
         */
        this._historyQueue = Promise.resolve();
        this._queueHistoryStep = step => {
            this._historyQueue = this._historyQueue.then(step, step).finally(() => {
                this.isUndoingOrRedoing = false;
            });
            return this._historyQueue;
        };

        this.undoAction = () => this._queueHistoryStep(this._undoStep);
        this.redoAction = () => this._queueHistoryStep(this._redoStep);

        /**
         * Keep only the newest 100 trashed stacks and permanently dispose
         * stacks that fall outside the restorable trash-history window.
         * @public
         * @returns {void}
         */
        this.trimTrashHistory = () => {
            const MAX_TRASH_UNDO = 100;

            while (this.trashStacks.length > MAX_TRASH_UNDO) {
                const removed = this.trashStacks.shift();

                if (removed === undefined) {
                    continue;
                }

                if (this.trashPreviews[removed]) {
                    delete this.trashPreviews[removed];
                }

                this.findDragGroup(removed);
                const evictedGroup = Array.from(this.dragGroup);
                // Bulk trash records string IDs; undo/redo can record numbers.
                // Move history also references dock parents and displaced blocks.
                const evictedIds = new Set([removed, ...evictedGroup].map(String));
                const isStillRestorable = action =>
                    ![
                        action.blockId,
                        action.bottom,
                        action.displaced,
                        action.from?.parent,
                        action.to?.parent
                    ].some(id => id !== null && id !== undefined && evictedIds.has(String(id)));

                this.actionHistory = this.actionHistory.filter(isStillRestorable);
                this.redoActionHistory = this.redoActionHistory.filter(isStillRestorable);

                // A move outlives an argument its saved slots name; only the slots go.
                for (const action of [...this.actionHistory, ...this.redoActionHistory]) {
                    for (const key of ["argClampBefore", "argClampAfter"]) {
                        if (action[key]?.args?.some(id => evictedIds.has(String(id)))) {
                            action[key] = { blk: action[key].blk };
                        }
                    }
                }

                for (let i = 0; i < evictedGroup.length; i++) {
                    this.disposeBlock(evictedGroup[i]);
                }
            }
        };

        /**
         * Send a stack of blocks to the trash.
         * @param - myBlock
         * @public
         * @returns {void}
         */
        this._undoStep = async () => {
            if (!this.actionHistory || this.actionHistory.length === 0) {
                this.activity.textMsg(_("Nothing to undo."), 3000);
                return;
            }

            const action = this.actionHistory.pop();
            const redoHistory = this.redoActionHistory;
            this.isUndoingOrRedoing = true;

            if (action.type === "move") {
                const displaced = this.blockList[action.displaced];
                if (displaced && displaced.trash) {
                    this.activity._restoreTrashById(action.displaced);
                }
                await this._moveStack(
                    action,
                    action.from,
                    action.oldX,
                    action.oldY,
                    action.displaced,
                    action.argClampBefore
                );
                this.activity.refreshCanvas();
            } else if (action.type === "trash") {
                this.activity._restoreTrashById(action.blockId);
                await this._dockStack(action.blockId, action.from);
            } else if (action.type === "restore") {
                const block = this.blockList[action.blockId];
                if (block) this.sendStackToTrash(block);
            } else if (action.type === "value_change") {
                applyValueChange(
                    action.blockId,
                    action.oldValue,
                    action.oldText,
                    action.oldCustomID,
                    action.oldOctave,
                    action.renamedBoxIds,
                    action.newValue
                );
            }

            redoHistory.push(action);
            this.isUndoingOrRedoing = false;

            // Cache DOM element reference for performance
            const helpfulWheelDiv = document.getElementById("helpfulWheelDiv");
            if (helpfulWheelDiv && helpfulWheelDiv.style.display !== "none") {
                helpfulWheelDiv.style.display = "none";
                this.activity.__tick();
            }
        };

        this._redoStep = async () => {
            if (!this.redoActionHistory || this.redoActionHistory.length === 0) {
                this.activity.textMsg(_("Nothing to redo."), 3000);
                return;
            }

            const action = this.redoActionHistory.pop();
            const history = this.actionHistory;
            this.isUndoingOrRedoing = true;

            if (action.type === "move") {
                await this._moveStack(
                    action,
                    action.to,
                    action.newX,
                    action.newY,
                    null,
                    action.argClampAfter
                );
                this.activity.refreshCanvas();
            } else if (action.type === "trash") {
                const block = this.blockList[action.blockId];
                if (block) this.sendStackToTrash(block);
            } else if (action.type === "restore") {
                const dock = this.trashPositions[action.blockId]?.dock;
                this.activity._restoreTrashById(action.blockId);
                if (dock) await this.reconnectFromTrash(action.blockId, dock);
            } else if (action.type === "value_change") {
                applyValueChange(
                    action.blockId,
                    action.newValue,
                    action.newText,
                    action.newCustomID,
                    action.newOctave,
                    action.renamedBoxIds,
                    action.oldValue
                );
            }

            history.push(action);
            this.isUndoingOrRedoing = false;
        };

        this.sendStackToTrash = (myBlock, addToHistory = true, from = this.dockOf(myBlock)) => {
            /** First, hide the palettes as they may need updating. */
            for (const name of Object.keys(this.activity.palettes.dict)) {
                this.activity.palettes.dict[name].hideMenu(true);
            }

            this.activity.refreshCanvas();

            const thisBlock = myBlock.blockIndex;
            let dragDx = 0;
            let dragDy = 0;
            if (
                this.dragStartX !== undefined &&
                this.dragStartY !== undefined &&
                myBlock.container &&
                typeof myBlock.container.x === "number" &&
                typeof myBlock.container.y === "number"
            ) {
                dragDx = myBlock.container.x - this.dragStartX;
                dragDy = myBlock.container.y - this.dragStartY;
            }
            this.dragStartX = undefined;
            this.dragStartY = undefined;

            /** Capture a preview of the stack before hiding/uncaching. */
            const preview = this.captureStackPreview(thisBlock);
            if (preview) {
                this.trashPreviews[thisBlock] = preview;
            }

            /** Add this block to the list of blocks in the trash so we can undo this action. */
            this.trashStacks.push(thisBlock);
            if (addToHistory && !this.isUndoingOrRedoing) {
                this.actionHistory.push({
                    type: "trash",
                    blockId: thisBlock,
                    from
                });
                this.redoActionHistory = [];
            }

            this.trimTrashHistory();

            /** Disconnect block. */
            const parentBlock = myBlock.connections[0] ?? null;
            if (parentBlock !== null) {
                for (const c of Object.keys(this.blockList[parentBlock].connections)) {
                    if (this.blockList[parentBlock].connections[c] === thisBlock) {
                        this.blockList[parentBlock].connections[c] = null;
                        break;
                    }
                }
                const parentExpandableBlk = this.insideExpandableBlock(thisBlock);
                myBlock.connections[0] = null;

                /** Add default block if user deletes all blocks from */
                /** inside the note block. */
                this.addDefaultBlock(parentExpandableBlk, thisBlock);
            }

            if (myBlock.name === "start" || myBlock.name === "drum") {
                const turtle = myBlock.value;
                if (turtle !== null) {
                    console.debug("putting turtle " + turtle + " in the trash");
                    const comp = this.turtles.turtleList[turtle].companionTurtle;
                    if (comp !== null && comp !== undefined) {
                        this.turtles.turtleList[comp].inTrash = true;
                        if (this.turtles.turtleList[comp].container) {
                            this.turtles.turtleList[comp].container.visible = false;
                        }
                    }
                    this.turtles.turtleList[turtle].inTrash = true;
                    if (this.turtles.turtleList[turtle].container) {
                        this.turtles.turtleList[turtle].container.visible = false;
                    }
                }
            } else if (myBlock.name === "action") {
                if (!myBlock.trash) {
                    this.deleteActionBlock(myBlock);
                }
            }

            /** Put the drag group in trash. */
            this.findDragGroup(thisBlock);
            for (let b = 0; b < this.dragGroup.length; b++) {
                const blk = this.dragGroup[b];
                if (
                    this.blockList[blk].container &&
                    typeof this.blockList[blk].container.x === "number" &&
                    typeof this.blockList[blk].container.y === "number"
                ) {
                    this.trashPositions[blk] = {
                        x: this.blockList[blk].container.x - dragDx,
                        y: this.blockList[blk].container.y - dragDy
                    };
                    // The drag group keeps its internal links. Only its root lost a dock.
                    if (blk === thisBlock && from?.slot > 0 && this.blockList[from.parent]) {
                        const owner = this.blockList[from.parent];
                        this.trashPositions[blk].dock = {
                            parent: from.parent,
                            slot: from.slot,
                            owner,
                            slots: owner.connections.length
                        };
                    }
                }
                this.blockList[blk].trash = true;
                this._updateViewportGrid(blk);
                this.blockList[blk].hide();

                // Free the backing canvas memory for trashed blocks.
                // Each cached block holds a bitmap canvas (~0.5-2 MB).
                if (this.blockList[blk].container) {
                    this.blockList[blk].container.uncache();
                }

                // Clean up SVG art strings for trashed blocks to free memory.
                if (this.blockArt[blk]) {
                    delete this.blockArt[blk];
                }
                if (this.blockCollapseArt[blk]) {
                    delete this.blockCollapseArt[blk];
                }

                const pb = this.blockList[blk] && this.blockList[blk].protoblock;
                const title =
                    pb && pb.staticLabels && pb.staticLabels[0]
                        ? pb.staticLabels[0]
                        : this.blockList[blk] && this.blockList[blk].name;
                if (title && window.widgetWindows && window.widgetWindows.closeBlkWidgets) {
                    window.widgetWindows.closeBlkWidgets(_(title));
                }
                this.activity.refreshCanvas();
            }

            // Announce block sent to trash to screen readers (aria-live only, no visual message)
            const blockLabel =
                (myBlock.protoblock &&
                    myBlock.protoblock.staticLabels &&
                    myBlock.protoblock.staticLabels[0]) ||
                myBlock.name;
            announceToScreenReader(blockLabel + " " + _("block sent to trash"));

            /** Adjust the stack from which we just deleted blocks. */
            if (parentBlock !== null) {
                const topBlk = this.findTopBlock(parentBlock);
                this.findDragGroup(topBlk);

                /** We need to track two-arg blocks in case they need expanding. */
                this._checkTwoArgBlocks = [];

                /** And arg clamp blocks in case they need expanding. */
                this._checkArgClampBlocks = [];

                for (let b = 0; b < this.dragGroup.length; b++) {
                    const blk = this.dragGroup[b];
                    const myBlock = this.blockList[blk];
                    if (myBlock.isTwoArgBlock()) {
                        this._checkTwoArgBlocks.push(blk);
                    } else if (
                        (myBlock.isArgBlock() && myBlock.isExpandableBlock()) ||
                        myBlock.isArgClamp()
                    ) {
                        this._checkTwoArgBlocks.push(blk);
                    } else if (
                        [
                            "clamp",
                            "argclamp",
                            "argclamparg",
                            "doubleclamp",
                            "argflowclamp"
                        ].includes(myBlock.protoblock.style)
                    ) {
                        this._checkArgClampBlocks.push(blk);
                    }
                }

                this._cleanupStacks();
                this.activity.refreshCanvas();
            }
            this.activity.refreshCanvas();
            this.activity.trashcan.stopHighlightAnimation();
            const hideContents = document.getElementById("hideContents");
            if (hideContents && typeof hideContents.click === "function") {
                hideContents.click();
            }
        };

        /***
         * Clears all the blocks, updates the cache and refreshes the canvas.
         *
         * @returns {void}
         */
        this.clearParameterBlocks = () => {
            for (const blk of Object.keys(this.blockList)) {
                if (
                    this.blockList[blk]?.protoblock.parameter &&
                    this.blockList[blk].text !== null
                ) {
                    /** The audiofile block label is handled in block.js */
                    if (this.blockList[blk].name === "audiofile") {
                        continue;
                    }
                    this.blockList[blk].text.text = "";
                    if (this.blockList[blk].container.cacheCanvas !== null) {
                        this.blockList[blk].container.updateCache();
                    }
                }
            }
            this.activity.refreshCanvas();
        };

        /**
         * Updates the label on parameter blocks.
         *
         * @param logo
         * @param turtle
         * @param blk
         * @returns {boolean} Whether the displayed parameter value changed.
         */
        this.updateParameterBlock = (logo, turtle, blk) => {
            const name = this.blockList[blk].name;

            if (this.blockList[blk].protoblock.parameter && this.blockList[blk].text !== null) {
                const text = this.blockList[blk].text;
                const previousText = text.text;
                let value = 0;

                if (typeof this.blockList[blk].protoblock.updateParameter === "function") {
                    value = this.blockList[blk].protoblock.updateParameter(logo, turtle, blk);
                } else {
                    if (name in logo.evalParameterDict) {
                        value = logo.safePluginExecute(
                            logo.evalParameterDict[name],
                            logo,
                            turtle,
                            blk,
                            name
                        );
                    } else {
                        return false;
                    }
                }

                // Comprehensive safety check for all value types
                if (value === null || value === undefined) {
                    text.text = "";
                } else if (typeof value === "string") {
                    if (value.length > 6) {
                        value = value.slice(0, 5) + "...";
                    }
                    text.text = value;
                } else if (name === "divide") {
                    text.text = mixedNumber(value);
                } else {
                    // Safe toString conversion
                    try {
                        text.text = value.toString();
                    } catch (error) {
                        console.warn("Error converting value to string:", value, error);
                        text.text = "";
                    }
                }

                if (text.text === previousText) {
                    return false;
                }

                this.blockList[blk].container.updateCache();
                return true;
            }

            return false;
        };

        /**
         * Changes a property according to a block name and a value.
         *
         * @param logo
         * @param blk
         * @param value
         * @param turtle
         * @returns {void}
         */
        this.blockSetter = (logo, blk, value, turtle) => {
            if (typeof this.blockList[blk].protoblock.setter === "function") {
                this.blockList[blk].protoblock.setter(logo, value, turtle, blk);
            } else {
                if (this.blockList[blk].name in logo.evalSetterDict) {
                    logo.safePluginExecute(
                        logo.evalSetterDict[this.blockList[blk].name],
                        logo,
                        turtle,
                        blk,
                        value
                    );
                } else {
                    throw new Error();
                }
            }
        };

        /***
         * Culls off-screen blocks from display list rendering.
         * Recompute after scroll, pan, resize, or project load.
         */
        this._updateViewportCulling = () => {
            const viewport = this._getWorkspaceViewport();
            if (!viewport) return;
            const homeBounds = this._getViewportHomeBounds();
            const homeIndicators = {
                left: homeBounds ? homeBounds.left < viewport.left : false,
                right: homeBounds ? homeBounds.right > viewport.right : false,
                above: homeBounds ? homeBounds.top < viewport.top : false,
                below: homeBounds ? homeBounds.bottom > viewport.bottom : false
            };
            const candidates = this._getViewportCandidates(
                viewport.left,
                viewport.top,
                viewport.right,
                viewport.bottom
            );
            const blocksToCheck = !this._viewportCullingInitialized
                ? this.blockList.map((_, i) => i)
                : candidates;

            for (const i of this._viewportVisibleBlocks) {
                if (!candidates.has(i)) {
                    const block = this.blockList[i];
                    if (block && !block.trash && block.container && block.width && block.height) {
                        block._viewportVisible = false;
                    }
                }
            }

            const nextVisibleBlocks = new Set();
            for (const i of blocksToCheck) {
                const block = this.blockList[i];
                if (!block || block.trash || !block.container) {
                    continue;
                }
                const c = block.container;
                // AABB overlap test against viewport rect.
                // Skip blocks with zero dimensions (async bitmap not yet loaded)
                // to avoid culling them before their size is known.
                if (!block.width || !block.height) {
                    block._viewportVisible = true;
                    nextVisibleBlocks.add(i);
                    continue;
                }
                const wasViewportVisible = block._viewportVisible;
                const bounds = this._getBlockBounds(block);
                block._viewportVisible = !(
                    bounds.right <= viewport.left ||
                    bounds.left >= viewport.right ||
                    bounds.bottom <= viewport.top ||
                    bounds.top >= viewport.bottom
                );
                if (block._viewportVisible) nextVisibleBlocks.add(i);
                if (wasViewportVisible === false && block._viewportVisible && c.bitmapCache) {
                    // Visual state may have changed while its cache update was culled.
                    // The bitmap cache can legitimately be missing here: regenerating a
                    // block's artwork uncaches the container and rebuilds it
                    // asynchronously, and updateCache() throws if we land in that window.
                    c.updateCache();
                }
            }

            this._viewportVisibleBlocks = nextVisibleBlocks;
            if (this.blockList.length > 0) {
                this._viewportCullingInitialized = true;
            }

            if (
                this.activity.workspaceLayoutController &&
                typeof this.activity.workspaceLayoutController.setHomeIndicators === "function"
            ) {
                this.activity.workspaceLayoutController.setHomeIndicators(homeIndicators);
            }
        };

        /***
         * Hides all the blocks.
         *
         * @returns {void}
         */
        this.hideBlocks = () => {
            if (this.activity.palettes) {
                const { dict } = this.activity.palettes;
                if (dict) {
                    for (const name in dict) {
                        if (
                            Object.prototype.hasOwnProperty.call(dict, name) &&
                            dict[name] &&
                            typeof dict[name].hideMenu === "function"
                        ) {
                            dict[name].hideMenu();
                        }
                    }
                }
                if (typeof this.activity.palettes._clearPendingMenuOpen === "function") {
                    this.activity.palettes._clearPendingMenuOpen();
                }
                if (typeof this.activity.palettes._hideMenus === "function") {
                    this.activity.palettes._hideMenus();
                }
                this.activity.palettes.hide();
            }
            this.hide();
            this.activity.refreshCanvas();
        };

        /***
         * Shows all the blocks.
         *
         * @returns {void}
         */
        this.showBlocks = () => {
            this.activity.palettes.show();
            this.show();
            // Recompute culling — off-screen blocks stay hidden during playback.
            this._updateViewportCulling();
            this.bringToTop();
            this.activity.refreshCanvas();
        };

        this.setSelection = selection => {
            this.selectionModeOn = selection;
        };

        this.setSelectionToActivity = selection => {
            this.activity.setSelectionMode(selection);
        };

        this.unhighlightSelectedBlocks = (blk, selection) => {
            this.blockList[blk].unhighlightSelectedBlocks(blk, selection);
        };

        this.setSelectedBlocks = blocks => {
            this.selectedBlocks = blocks;
        };

        /**
         * Checks if coordinates intersect with any block
         * @public
         * @param {number} x - The x coordinate to check
         * @param {number} y - The y coordinate to check
         * @returns {boolean} True if coordinates intersect with a block
         */
        this.isCoordinateOnBlock = function (x, y) {
            return this.blockList.some(block => {
                if (!block || block.trash) return false;

                const blockX = block.container.x;
                const blockY = block.container.y;
                return (
                    x >= blockX &&
                    x <= blockX + block.width &&
                    y >= blockY &&
                    y <= blockY + block.height
                );
            });
        };
    }
}
// Export Blocks
if (typeof define === "function" && define.amd) {
    define([], function () {
        return Blocks;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = Blocks;
}

if (typeof window !== "undefined") {
    window.Blocks = Blocks;
}
