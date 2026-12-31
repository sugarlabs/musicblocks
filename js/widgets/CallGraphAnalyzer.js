// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* exported CallGraphAnalyzer */

// Blocks that run the blocks inside them when clicked: block name -> name to show, which
// for the widget blocks is the (translated) name on the block. Temperament is left out
// because it reads its pitch block directly and does not run its contents.
const ROOT_BLOCK_NAMES = new Map([
    ["start", "Start"],
    ["drum", "Drum"],
    ["status", "Status"],
    ["oscilloscope", "Oscilloscope"],
    ["matrix", "phrase maker"],
    ["rhythmruler2", "rhythm maker"],
    ["pitchdrummatrix", "pitch drum"],
    ["pitchslider", "pitch slider"],
    ["musickeyboard", "music keyboard"],
    ["pitchstaircase", "pitch staircase"],
    ["tempo", "tempo"],
    ["modewidget", "custom mode"],
    ["meterwidget", "meter"],
    ["timbre", "timbre"],
    ["sampler", "sampler"],
    ["chordbuilder", "chord progression"],
    ["arpeggiomatrix", "arpeggio"],
    ["legobricks", "LEGO Bricks"],
    ["reflection", "reflection"],
    ["aimusic", "AI Music"],
    ["aidebugger", "debugger"],
    ["arpeggio", "arpeggio"]
]);
const NAMED_CALL_TYPES = new Set(["nameddo", "namedcalc", "nameddoArg", "namedcalcArg"]);
const ORDINARY_CALL_TYPES = new Set(["do", "calc", "doArg", "calcArg"]);
// Blocks that run an action named in one of their arguments when an event or a beat
// comes: block name -> connection index of the action name.
const EVENT_CALL_TYPES = new Map([
    ["listen", 2],
    ["everybeatdonew", 1],
    ["everybeatdo", 1],
    ["onbeatdo", 2],
    ["offbeatdo", 1]
]);

/**
 * The connection that holds the action name of an ordinary or event call block.
 *
 * @param {string} name - block name
 * @returns {number}
 */
const callTargetSlot = name => EVENT_CALL_TYPES.get(name) ?? 1;

/**
 * Pure call-graph analyzer for MusicBlocks workspaces.
 *
 * Scans block stacks to discover Action definitions, execution roots (Start/Drum),
 * action-call dependencies, dynamic/unresolved calls, missing definitions, and
 * recursive cycles (direct and indirect) without evaluating or mutating the workspace.
 */
class CallGraphAnalyzer {
    /**
     * @param {Array<Object>|Object} blockList - Workspace blocks (e.g. activity.blocks.blockList).
     * @param {Object} [options] - Optional analyzer settings.
     * @param {boolean} [options.includeRoots=true] - Whether to include Start stacks as root nodes.
     * @param {number} [options.maxVisitedBlocks=Infinity] - Visit budget cap per context against malformed cyclic block connections (alias: maxTraversalDepth).
     */
    constructor(blockList, options = {}) {
        this.blockList = blockList || [];
        const visitBudget =
            typeof options.maxVisitedBlocks === "number" &&
            Number.isFinite(options.maxVisitedBlocks)
                ? options.maxVisitedBlocks
                : typeof options.maxTraversalDepth === "number" &&
                    Number.isFinite(options.maxTraversalDepth)
                  ? options.maxTraversalDepth
                  : Infinity;
        this.options = {
            includeRoots: options.includeRoots !== false,
            maxVisitedBlocks: visitBudget,
            maxTraversalDepth: visitBudget
        };
    }

    /**
     * Static helper to analyze a blockList directly.
     *
     * @param {Array<Object>|Object} blockList
     * @param {Object} [options]
     * @returns {Object} Graph analysis result.
     */
    static analyze(blockList, options) {
        return new CallGraphAnalyzer(blockList, options).analyze();
    }

    /**
     * Executes the call-graph analysis.
     *
     * @returns {Object} Immutable analysis result containing nodes, edges, cycles, and summary.
     */
    analyze() {
        const blocks = this._normalizeBlocks(this.blockList);
        const unnamedActionDefs = [];
        const actionDefs = this._findActionDefinitions(blocks, unnamedActionDefs);
        const roots = this._findRoots(blocks);

        const nodesMap = new Map();
        const edges = [];
        let truncated = false;

        // 1. Register Action definition nodes
        for (const [name, def] of actionDefs.entries()) {
            const nodeId = `action:${name}`;
            nodesMap.set(nodeId, {
                id: nodeId,
                type: "action",
                blockId: def.blockId,
                label: name,
                actionName: name,
                isIncomplete: def.isIncomplete,
                isDuplicate: def.isDuplicate,
                duplicateBlockIds: def.duplicateBlockIds || [],
                isRecursive: false,
                callCount: 0,
                calledByCount: 0
            });
        }

        // Register unnamed Action definitions under block-ID node IDs without polluting actionDefs lookup
        for (const def of unnamedActionDefs) {
            const nodeId = `action-unnamed:${def.blockId}`;
            nodesMap.set(nodeId, {
                id: nodeId,
                type: "action",
                blockId: def.blockId,
                label: def.name,
                actionName: def.name,
                isIncomplete: def.isIncomplete,
                isDuplicate: false,
                duplicateBlockIds: [],
                isRecursive: false,
                callCount: 0,
                calledByCount: 0
            });
        }

        // 2. Register Start / execution root nodes
        if (this.options.includeRoots) {
            for (const root of roots) {
                const nodeId = `start:${root.id}`;
                const rootLabel = ROOT_BLOCK_NAMES.get(root.name);
                nodesMap.set(nodeId, {
                    id: nodeId,
                    type: "start",
                    blockId: root.id,
                    label: rootLabel.charAt(0).toUpperCase() + rootLabel.slice(1),
                    rootType: root.name,
                    rootLabel,
                    isRecursive: false,
                    callCount: 0,
                    calledByCount: 0
                });
            }
        }

        // 3. Helper to record a call edge
        const addEdge = (
            callerNodeId,
            targetNodeId,
            callBlock,
            callBlockId,
            targetName,
            flags = {}
        ) => {
            const edgeId = `edge:${callerNodeId}->${targetNodeId}:${callBlockId}`;

            edges.push({
                id: edgeId,
                source: callerNodeId,
                target: targetNodeId,
                callBlockId,
                callType: callBlock.name,
                targetName: targetName,
                isRecursive: false,
                isMissing: !!flags.isMissing,
                isDynamic: !!flags.isDynamic
            });

            const sourceNode = nodesMap.get(callerNodeId);
            if (sourceNode) {
                sourceNode.callCount++;
            }
            const targetNode = nodesMap.get(targetNodeId);
            if (targetNode) {
                targetNode.calledByCount++;
            }
        };

        // 4. Traverse reachable blocks from caller contexts
        const traverseContext = (startBlockIds, callerNodeId) => {
            const queue = (Array.isArray(startBlockIds) ? startBlockIds : [startBlockIds]).filter(
                id => id !== null && id !== undefined
            );
            if (queue.length === 0) {
                return;
            }
            const startSet = new Set(queue);
            const visited = new Set();

            let head = 0;
            while (head < queue.length && visited.size < this.options.maxVisitedBlocks) {
                const currId = queue[head++];
                if (currId === null || currId === undefined || visited.has(currId)) {
                    continue;
                }

                const block = blocks.get(currId);
                if (!block || block.trash) {
                    continue;
                }
                visited.add(currId);

                // If block is an Action Call block, inspect and record the call
                if (this._isActionCallBlock(block)) {
                    const callInfo = this._resolveCallTarget(block, blocks, actionDefs);
                    let targetNodeId;

                    if (callInfo.isDynamic) {
                        targetNodeId = `dynamic:${currId}`;
                        if (!nodesMap.has(targetNodeId)) {
                            nodesMap.set(targetNodeId, {
                                id: targetNodeId,
                                type: "dynamic",
                                blockId: currId,
                                label: "Dynamic Call",
                                isDynamic: true,
                                isRecursive: false,
                                callCount: 0,
                                calledByCount: 0
                            });
                        }
                    } else if (callInfo.isMissing) {
                        const missingLabel = callInfo.targetName
                            ? `${callInfo.targetName} (missing)`
                            : "Missing Target";
                        targetNodeId = callInfo.targetName
                            ? `missing:${callInfo.targetName}`
                            : `unnamed-missing:${currId}`;
                        if (!nodesMap.has(targetNodeId)) {
                            nodesMap.set(targetNodeId, {
                                id: targetNodeId,
                                type: "missing",
                                label: missingLabel,
                                actionName: callInfo.targetName,
                                isMissing: true,
                                isRecursive: false,
                                callCount: 0,
                                calledByCount: 0
                            });
                        }
                    } else {
                        targetNodeId = `action:${callInfo.targetName}`;
                    }

                    addEdge(
                        callerNodeId,
                        targetNodeId,
                        block,
                        currId,
                        callInfo.targetName,
                        callInfo
                    );
                }

                // Push connected children to queue
                // Note: If block is an action definition, do not traverse into another action stack
                if (block.name === "action" && !startSet.has(currId)) {
                    continue;
                }

                if (Array.isArray(block.connections)) {
                    const isOrdinaryCall =
                        ORDINARY_CALL_TYPES.has(block.name) || EVENT_CALL_TYPES.has(block.name);
                    const targetSlot = callTargetSlot(block.name);
                    for (let i = 1; i < block.connections.length; i++) {
                        const childId = block.connections[i];
                        if (childId === null || childId === undefined) {
                            continue;
                        }

                        // For ordinary and event calls, connections[targetSlot] is the target
                        // name input block.
                        // If it is a literal text block, skip queuing it as executable code.
                        // If it is an expression, queue it so nested calls (e.g. calc) are discovered.
                        if (isOrdinaryCall && i === targetSlot) {
                            const childBlock = blocks.get(childId);
                            if (
                                childBlock &&
                                (childBlock.name === "text" || childBlock.name === "string")
                            ) {
                                continue;
                            }
                        }

                        if (!visited.has(childId)) {
                            queue.push(childId);
                        }
                    }
                }
            }

            if (visited.size >= this.options.maxVisitedBlocks) {
                for (let k = head; k < queue.length; k++) {
                    const remainingId = queue[k];
                    const remainingBlock =
                        remainingId !== null && remainingId !== undefined
                            ? blocks.get(remainingId)
                            : null;
                    if (remainingBlock && !remainingBlock.trash && !visited.has(remainingId)) {
                        truncated = true;
                        break;
                    }
                }
            }
        };

        // 5. Traverse from all Roots (share one queue and visited budget across root children)
        if (this.options.includeRoots) {
            for (const root of roots) {
                const callerNodeId = `start:${root.id}`;
                const rootBlock = root.block;
                if (rootBlock && Array.isArray(rootBlock.connections)) {
                    traverseContext(rootBlock.connections.slice(1), callerNodeId);
                }
            }
        }

        // 6. Traverse from each Action definition body (named and unnamed)
        const actionBodies = [
            ...Array.from(actionDefs.entries(), ([name, def]) => [`action:${name}`, def.blockId]),
            ...unnamedActionDefs.map(def => [`action-unnamed:${def.blockId}`, def.blockId])
        ];
        for (const [callerNodeId, blockId] of actionBodies) {
            const actionBlock = blocks.get(blockId);
            const bodyId = Array.isArray(actionBlock?.connections)
                ? actionBlock.connections[2]
                : null;
            if (bodyId !== null && bodyId !== undefined) {
                traverseContext(bodyId, callerNodeId);
            }
        }

        // 7. Cycle & Recursion Analysis (Tarjan SCC on Action subgraph)
        const { cycles, cyclicSccs } = this._detectCycles(nodesMap, edges);
        const nodeToSccIndex = new Map();

        cyclicSccs.forEach((sccSet, sccIndex) => {
            for (const nodeId of sccSet) {
                nodeToSccIndex.set(nodeId, sccIndex);
                const node = nodesMap.get(nodeId);
                if (node) {
                    node.isRecursive = true;
                }
            }
        });

        for (const edge of edges) {
            if (edge.source === edge.target && nodesMap.has(edge.source)) {
                const node = nodesMap.get(edge.source);
                if (node && node.type === "action") {
                    edge.isRecursive = true;
                }
            }
            const sourceScc = nodeToSccIndex.get(edge.source);
            if (sourceScc !== undefined && sourceScc === nodeToSccIndex.get(edge.target)) {
                edge.isRecursive = true;
            }
        }

        // 8. Compute Summary
        const nodesList = Array.from(nodesMap.values());
        let recursiveActionsCount = 0;
        let missingTargetsCount = 0;
        let dynamicCallsCount = 0;
        let duplicateActionsCount = 0;

        for (const node of nodesList) {
            if (node.type === "action" && node.isRecursive) {
                recursiveActionsCount++;
            }
            if (node.type === "action" && node.isDuplicate) {
                duplicateActionsCount++;
            }
            if (node.type === "missing") {
                missingTargetsCount++;
            }
            if (node.type === "dynamic") {
                dynamicCallsCount++;
            }
        }

        return {
            nodes: nodesList,
            edges,
            cycles,
            hasCycles: cycles.length > 0,
            truncated,
            summary: {
                totalActions: actionDefs.size + unnamedActionDefs.length,
                totalStarts: roots.length,
                totalCalls: edges.length,
                recursiveActionsCount,
                missingTargetsCount,
                dynamicCallsCount,
                duplicateActionsCount
            }
        };
    }

    /**
     * Normalizes workspace block collections into an ID-indexed Map.
     *
     * @private
     * @param {Array<Object>|Object} blockList
     * @returns {Map<number, Object>}
     */
    _normalizeBlocks(blockList) {
        const map = new Map();
        if (!blockList) {
            return map;
        }

        const entries = Array.isArray(blockList) ? blockList.entries() : Object.entries(blockList);
        for (const [idx, block] of entries) {
            if (!block || typeof block !== "object") {
                continue;
            }
            const id = Number.isInteger(block.id)
                ? block.id
                : Number.isInteger(block.blockIndex)
                  ? block.blockIndex
                  : Number(idx);
            if (!Number.isNaN(id)) {
                map.set(id, block);
            }
        }
        return map;
    }

    /**
     * Identifies all named (and optionally unnamed) Action definitions in the workspace.
     *
     * @private
     * @param {Map<number, Object>} blocks
     * @param {Array<Object>} [unnamedDefs] - Optional array populated with unnamed Action metadata.
     * @returns {Map<string, Object>} Map of declared actionName -> action definition info.
     */
    _findActionDefinitions(blocks, unnamedDefs = null) {
        const byName = new Map();

        for (const [id, block] of blocks.entries()) {
            if (block.trash || block.name !== "action") {
                continue;
            }

            const nameInfo = this._resolveActionDefinitionName(block, blocks, id);
            const actionName = nameInfo.name;
            const hasBody =
                Array.isArray(block.connections) &&
                block.connections[2] !== null &&
                block.connections[2] !== undefined;
            const isIncomplete = nameInfo.isIncomplete || !hasBody;

            if (nameInfo.isUnnamed) {
                if (Array.isArray(unnamedDefs)) {
                    unnamedDefs.push({
                        blockId: id,
                        name: actionName,
                        isIncomplete: true,
                        isDuplicate: false,
                        duplicateBlockIds: []
                    });
                }
                continue;
            }

            if (!byName.has(actionName)) {
                byName.set(actionName, []);
            }
            byName.get(actionName).push({ blockId: id, name: actionName, isIncomplete, hasBody });
        }

        const actionDefs = new Map();
        for (const [actionName, defs] of byName.entries()) {
            // The runtime runs the last definition with a body (Logo.runLogoCommands
            // assigns this.actions[name] in ascending block-ID order and skips empty
            // bodies), so the call graph has to follow that one, not the first.
            let active = defs[defs.length - 1];
            for (let i = defs.length - 1; i >= 0; i--) {
                if (defs[i].hasBody) {
                    active = defs[i];
                    break;
                }
            }

            actionDefs.set(actionName, {
                blockId: active.blockId,
                name: actionName,
                isIncomplete: active.isIncomplete,
                isDuplicate: defs.length > 1,
                duplicateBlockIds: defs
                    .filter(def => def.blockId !== active.blockId)
                    .map(def => def.blockId)
            });
        }

        return actionDefs;
    }

    /**
     * Resolves the name of an Action definition block.
     *
     * @private
     * @param {Object} actionBlock
     * @param {Map<number, Object>} blocks
     * @param {number|string} [blockId=actionBlock.id]
     * @returns {{ name: string, isIncomplete: boolean, isUnnamed: boolean }}
     */
    _resolveActionDefinitionName(actionBlock, blocks, blockId = actionBlock.id) {
        if (
            !Array.isArray(actionBlock.connections) ||
            actionBlock.connections[1] === null ||
            actionBlock.connections[1] === undefined
        ) {
            return { name: `unnamed_${blockId}`, isIncomplete: true, isUnnamed: true };
        }

        const nameChildId = actionBlock.connections[1];
        const nameBlock = blocks.get(nameChildId);
        if (!nameBlock || nameBlock.trash) {
            return { name: `unnamed_${blockId}`, isIncomplete: true, isUnnamed: true };
        }

        let name = "";
        if (nameBlock.value !== undefined && nameBlock.value !== null) {
            name = String(nameBlock.value);
        } else if (nameBlock.privateData !== undefined && nameBlock.privateData !== null) {
            name = String(nameBlock.privateData);
        }

        if (name.length === 0) {
            return { name: `unnamed_${blockId}`, isIncomplete: true, isUnnamed: true };
        }

        return { name, isIncomplete: false, isUnnamed: false };
    }

    /**
     * Discovers execution roots (e.g. Start, Drum stacks).
     *
     * @private
     * @param {Map<number, Object>} blocks
     * @returns {Array<Object>}
     */
    _findRoots(blocks) {
        const roots = [];

        for (const [id, block] of blocks.entries()) {
            if (block.trash || !ROOT_BLOCK_NAMES.has(block.name)) {
                continue;
            }
            // Root blocks must have connections[0] === null (top of stack)
            if (
                !Array.isArray(block.connections) ||
                block.connections[0] === null ||
                block.connections[0] === undefined
            ) {
                let rootName = block.name;
                // Modern Start Drum macro creates a start clamp whose first child is setdrum
                if (block.name === "start") {
                    const firstChildId = block.connections ? block.connections[1] : null;
                    const firstChild =
                        firstChildId !== null && firstChildId !== undefined
                            ? blocks.get(firstChildId)
                            : null;
                    if (firstChild && !firstChild.trash && firstChild.name === "setdrum") {
                        rootName = "drum";
                    }
                }
                roots.push({ id, name: rootName, block });
            }
        }

        return roots;
    }

    /**
     * Tests whether a block represents an Action call.
     * Note: Variable assignment blocks such as `storein2` are explicitly excluded.
     *
     * @private
     * @param {Object} block
     * @returns {boolean}
     */
    _isActionCallBlock(block) {
        if (!block || block.trash) {
            return false;
        }
        return (
            NAMED_CALL_TYPES.has(block.name) ||
            ORDINARY_CALL_TYPES.has(block.name) ||
            EVENT_CALL_TYPES.has(block.name)
        );
    }

    /**
     * Resolves the target of an action call block.
     *
     * @private
     * @param {Object} callBlock
     * @param {Map<number, Object>} blocks
     * @param {Map<string, Object>} actionDefs
     * @returns {{ targetName: string, isMissing: boolean, isDynamic: boolean }}
     */
    _resolveCallTarget(callBlock, blocks, actionDefs) {
        if (NAMED_CALL_TYPES.has(callBlock.name)) {
            let targetName = "";
            if (callBlock.privateData !== undefined && callBlock.privateData !== null) {
                targetName = String(callBlock.privateData);
            } else if (callBlock.value !== undefined && callBlock.value !== null) {
                targetName = String(callBlock.value);
            }

            if (targetName.length === 0) {
                return { targetName: "", isMissing: true, isDynamic: false };
            }

            return {
                targetName,
                isMissing: !actionDefs.has(targetName),
                isDynamic: false
            };
        }

        // Ordinary calls (do, calc, doArg, calcArg) and event calls (listen, on beat do...)
        const targetSlot = callTargetSlot(callBlock.name);
        if (
            !Array.isArray(callBlock.connections) ||
            callBlock.connections[targetSlot] === null ||
            callBlock.connections[targetSlot] === undefined
        ) {
            return { targetName: "", isMissing: true, isDynamic: false };
        }

        const targetChildId = callBlock.connections[targetSlot];
        const targetChildBlock = blocks.get(targetChildId);

        if (!targetChildBlock || targetChildBlock.trash) {
            return { targetName: "", isMissing: true, isDynamic: false };
        }

        // Check if target is a literal text/string block
        const isStaticText =
            (targetChildBlock.name === "text" || targetChildBlock.name === "string") &&
            targetChildBlock.value !== undefined &&
            targetChildBlock.value !== null;

        if (isStaticText) {
            const targetName = String(targetChildBlock.value);
            if (targetName.length === 0) {
                return { targetName: "", isMissing: true, isDynamic: false };
            }
            return {
                targetName,
                isMissing: !actionDefs.has(targetName),
                isDynamic: false
            };
        }

        // Target is an expression / variable / non-literal block (e.g. box, plus, random)
        return { targetName: "", isMissing: false, isDynamic: true };
    }

    /**
     * Detects cycles and strongly connected components among Action nodes in linear time using Tarjan's SCC.
     *
     * @private
     * @param {Map<string, Object>} nodesMap
     * @param {Array<Object>} edges
     * @returns {Object} { cycles: Array<Array<string>>, cyclicSccs: Array<Set<string>> }
     */
    _detectCycles(nodesMap, edges) {
        // Build deduplicated adjacency list for Action nodes only
        const adj = new Map();
        const selfLoops = new Set();

        for (const [id, node] of nodesMap.entries()) {
            if (node.type === "action") {
                adj.set(id, new Set());
            }
        }

        for (const edge of edges) {
            if (edge.source === edge.target && adj.has(edge.source)) {
                selfLoops.add(edge.source);
            } else if (adj.has(edge.source) && adj.has(edge.target)) {
                adj.get(edge.source).add(edge.target);
            }
        }

        let index = 0;
        const indices = new Map();
        const lowlinks = new Map();
        const onStack = new Set();
        const stack = [];
        const cyclicSccs = [];
        const cycles = [];

        const pushTarjanNode = u => {
            indices.set(u, index);
            lowlinks.set(u, index);
            index++;
            stack.push(u);
            onStack.add(u);
            return { u, neighbors: Array.from(adj.get(u) || []), ni: 0 };
        };

        const sortedNodeIds = Array.from(adj.keys()).sort();
        for (const startNode of sortedNodeIds) {
            if (indices.has(startNode)) {
                continue;
            }

            const tarjanStack = [pushTarjanNode(startNode)];
            while (tarjanStack.length > 0) {
                const frame = tarjanStack[tarjanStack.length - 1];
                const { u, neighbors } = frame;

                if (frame.ni < neighbors.length) {
                    const v = neighbors[frame.ni++];
                    if (!indices.has(v)) {
                        tarjanStack.push(pushTarjanNode(v));
                    } else if (onStack.has(v)) {
                        lowlinks.set(u, Math.min(lowlinks.get(u), indices.get(v)));
                    }
                    continue;
                }

                tarjanStack.pop();
                if (tarjanStack.length > 0) {
                    const parent = tarjanStack[tarjanStack.length - 1];
                    lowlinks.set(parent.u, Math.min(lowlinks.get(parent.u), lowlinks.get(u)));
                }

                if (lowlinks.get(u) === indices.get(u)) {
                    const scc = [];
                    let w;
                    do {
                        w = stack.pop();
                        onStack.delete(w);
                        scc.push(w);
                    } while (w !== u);

                    const hasSelfLoop = scc.length === 1 && selfLoops.has(u);
                    const isCyclic = scc.length > 1 || hasSelfLoop;

                    if (isCyclic) {
                        const sccSet = new Set(scc);
                        cyclicSccs.push(sccSet);

                        if (hasSelfLoop) {
                            cycles.push([u, u]);
                        }

                        if (scc.length > 1) {
                            const cyclePath = this._extractRepresentativeCycle(scc[0], sccSet, adj);
                            if (cyclePath) {
                                cycles.push(cyclePath);
                            }
                        }
                    }
                }
            }
        }

        return { cycles, cyclicSccs };
    }

    /**
     * Extracts a representative simple cycle within a strongly connected component using explicit-stack DFS.
     *
     * @private
     * @param {string} startNode
     * @param {Set<string>} sccSet
     * @param {Map<string, Set<string>>} adj
     * @returns {Array<string>|null}
     */
    _extractRepresentativeCycle(startNode, sccSet, adj) {
        const visited = new Set([startNode]);
        const path = [startNode];
        const onPath = new Set([startNode]);
        const dfsStack = [
            {
                node: startNode,
                neighbors: Array.from(adj.get(startNode) || []).sort(),
                ni: 0
            }
        ];

        while (dfsStack.length > 0) {
            const frame = dfsStack[dfsStack.length - 1];
            if (frame.ni < frame.neighbors.length) {
                const next = frame.neighbors[frame.ni++];
                if (!sccSet.has(next)) {
                    continue;
                }
                if (onPath.has(next)) {
                    const cycleStartIdx = path.indexOf(next);
                    return path.slice(cycleStartIdx).concat([next]);
                }
                if (!visited.has(next)) {
                    visited.add(next);
                    path.push(next);
                    onPath.add(next);
                    dfsStack.push({
                        node: next,
                        neighbors: Array.from(adj.get(next) || []).sort(),
                        ni: 0
                    });
                }
            } else {
                dfsStack.pop();
                path.pop();
                onPath.delete(frame.node);
            }
        }

        return null;
    }
}

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.CallGraphAnalyzer = CallGraphAnalyzer;
        return { CallGraphAnalyzer };
    });
} else if (typeof module !== "undefined" && module.exports) {
    module.exports = { CallGraphAnalyzer };
}
