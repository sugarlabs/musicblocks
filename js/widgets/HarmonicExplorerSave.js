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

/* exported HarmonicExplorerSave */

/**
 * @file HarmonicExplorerSave.js
 * @description Lossless Save-as-Stack serializer for RFC #11265 Phase 1.3
 * (Harmonic Series & Sensory Dissonance Explorer). Converts
 * HarmonicExplorerMath series/export specs into Music Blocks block-stack JSON
 * (`start` -> `newnote` -> `hertz` + `number`) while preserving exact computed
 * Hz frequencies for stretched (beta !== 1) and inharmonic presets, verifying
 * bidirectional block-graph integrity, and proving acoustic round-trip fidelity.
 */

const HarmonicExplorerSave = (() => {
    const DEFAULT_PRECISION_DIGITS = 6;
    const DEFAULT_DURATION_NUM = 1;
    const DEFAULT_DURATION_DEN = 4;

    function _getMath(providedMath) {
        if (providedMath && typeof providedMath.buildStackExportSpec === "function") {
            return providedMath;
        }
        if (typeof window !== "undefined" && window.HarmonicExplorerMath) {
            return window.HarmonicExplorerMath;
        }
        if (typeof module !== "undefined" && module.exports && typeof require === "function") {
            return require("./HarmonicExplorerMath");
        }
        throw new Error("HarmonicExplorerMath is required for HarmonicExplorerSave");
    }

    /**
     * Rounds a frequency in Hz to `precisionDigits` decimals while ensuring the
     * result remains a finite positive number.
     * @param {number} frequencyHz
     * @param {number} [precisionDigits=6]
     * @returns {number}
     */
    function roundFrequencyHz(frequencyHz, precisionDigits = DEFAULT_PRECISION_DIGITS) {
        if (typeof frequencyHz !== "number" || !Number.isFinite(frequencyHz) || frequencyHz <= 0) {
            throw new RangeError("frequencyHz must be a finite positive number");
        }
        if (
            typeof precisionDigits !== "number" ||
            !Number.isInteger(precisionDigits) ||
            precisionDigits < 0 ||
            precisionDigits > 12
        ) {
            throw new RangeError("precisionDigits must be an integer in [0, 12]");
        }
        const factor = Math.pow(10, precisionDigits);
        return Math.round(frequencyHz * factor) / factor;
    }

    function _validateDuration(num, den) {
        if (typeof num !== "number" || !Number.isInteger(num) || num <= 0) {
            throw new RangeError("durationNum must be a positive integer");
        }
        if (typeof den !== "number" || !Number.isInteger(den) || den <= 0) {
            throw new RangeError("durationDen must be a positive integer");
        }
    }

    /**
     * Returns a shallow series copy filtered with the same Mute/Solo semantics
     * as HarmonicExplorerAudio so exported stacks always match auditioned playback.
     * @param {Object} series
     * @param {Object} [filter]
     * @param {number|null} [filter.soloIndex=null]
     * @param {Set<number>|Array<number>} [filter.mutedIndices]
     * @returns {Object}
     */
    function filterActiveSeries(series, filter = {}) {
        if (!series || !Array.isArray(series.partials)) {
            throw new TypeError("series must be an object produced by buildSeries()");
        }
        const soloIndex =
            typeof filter.soloIndex === "number" && Number.isFinite(filter.soloIndex)
                ? filter.soloIndex
                : null;
        const muted =
            filter.mutedIndices instanceof Set
                ? filter.mutedIndices
                : Array.isArray(filter.mutedIndices)
                  ? new Set(filter.mutedIndices)
                  : null;

        if (soloIndex === null && (!muted || muted.size === 0)) {
            return series;
        }

        return Object.freeze({
            ...series,
            partials: Object.freeze(
                series.partials.filter(partial => {
                    if (soloIndex !== null) {
                        return partial.index === soloIndex;
                    }
                    return !(muted && muted.has(partial.index));
                })
            )
        });
    }

    /**
     * Builds a Music Blocks block-stack JSON array for a harmonic/inharmonic
     * series. Always emits exact `hertz` frequencies (preserving stretched
     * beta !== 1 and inharmonic partials losslessly) and honors optional
     * `soloIndex` / `mutedIndices` filtering so export matches audition.
     * @param {Object} series - Output of HarmonicExplorerMath.buildSeries().
     * @param {Object} [options]
     * @param {"sequence"|"chord"} [options.layout="sequence"]
     * @param {number} [options.x=100]
     * @param {number} [options.y=100]
     * @param {number} [options.durationNum=1]
     * @param {number} [options.durationDen=4]
     * @param {number} [options.precisionDigits=6]
     * @param {boolean} [options.includeInaudible=false]
     * @param {boolean} [options.forceFrequencies=false]
     * @param {number|null} [options.soloIndex=null]
     * @param {Set<number>|Array<number>} [options.mutedIndices]
     * @param {Object} [options.math]
     * @returns {{blocks: Array, exportSpec: Object, layout: string}}
     */
    function buildStackBlocks(series, options = {}) {
        const math = _getMath(options.math);
        const activeSeries = filterActiveSeries(series, options);
        const layout = options.layout === "chord" ? "chord" : "sequence";
        const x = typeof options.x === "number" && Number.isFinite(options.x) ? options.x : 100;
        const y = typeof options.y === "number" && Number.isFinite(options.y) ? options.y : 100;
        const durationNum =
            options.durationNum !== undefined ? options.durationNum : DEFAULT_DURATION_NUM;
        const durationDen =
            options.durationDen !== undefined ? options.durationDen : DEFAULT_DURATION_DEN;
        _validateDuration(durationNum, durationDen);

        const precisionDigits =
            options.precisionDigits !== undefined
                ? options.precisionDigits
                : DEFAULT_PRECISION_DIGITS;

        const exportSpec = math.buildStackExportSpec(activeSeries, {
            includeInaudible: Boolean(options.includeInaudible),
            forceFrequencies: Boolean(options.forceFrequencies)
        });

        if (exportSpec.entries.length === 0) {
            return { blocks: [], exportSpec, layout };
        }

        const blocks = [];
        const addBlock = (spec, bx, by, conns) => {
            const id = blocks.length;
            blocks.push([id, spec, bx, by, conns]);
            return id;
        };

        // Start block (real Music Blocks 3-slot schema: [prev, clampFirst, next]).
        const startId = addBlock("start", x, y, [null, null, null]);

        if (layout === "chord") {
            const noteId = addBlock("newnote", 0, 0, [startId, null, null, null]);
            blocks[startId][4][1] = noteId;

            const divId = addBlock("divide", 0, 0, [noteId, null, null]);
            const numId = addBlock(["number", { value: durationNum }], 0, 0, [divId]);
            const denId = addBlock(["number", { value: durationDen }], 0, 0, [divId]);
            blocks[divId][4][1] = numId;
            blocks[divId][4][2] = denId;
            blocks[noteId][4][1] = divId;

            // Real Music Blocks clamp body starts with `vspace`, ends at `hidden`.
            const vspaceId = addBlock("vspace", 0, 0, [noteId, null]);
            blocks[noteId][4][2] = vspaceId;

            let prevBodyId = vspaceId;
            let prevBodySlot = 1;
            for (const entry of exportSpec.entries) {
                const hzValue = roundFrequencyHz(entry.frequencyHz, precisionDigits);
                const hertzId = addBlock("hertz", 0, 0, [prevBodyId, null, null]);
                const freqNumId = addBlock(["number", { value: hzValue }], 0, 0, [hertzId]);
                blocks[hertzId][4][1] = freqNumId;
                blocks[prevBodyId][4][prevBodySlot] = hertzId;

                prevBodyId = hertzId;
                prevBodySlot = 2;
            }

            const hiddenId = addBlock("hidden", 0, 0, [noteId, null]);
            blocks[noteId][4][3] = hiddenId;
        } else {
            let prevFlowId = startId;
            let prevFlowSlot = 1;

            for (const entry of exportSpec.entries) {
                const noteId = addBlock("newnote", 0, 0, [prevFlowId, null, null, null]);
                blocks[prevFlowId][4][prevFlowSlot] = noteId;

                const divId = addBlock("divide", 0, 0, [noteId, null, null]);
                const numId = addBlock(["number", { value: durationNum }], 0, 0, [divId]);
                const denId = addBlock(["number", { value: durationDen }], 0, 0, [divId]);
                blocks[divId][4][1] = numId;
                blocks[divId][4][2] = denId;
                blocks[noteId][4][1] = divId;

                const vspaceId = addBlock("vspace", 0, 0, [noteId, null]);
                blocks[noteId][4][2] = vspaceId;

                const hzValue = roundFrequencyHz(entry.frequencyHz, precisionDigits);
                const hertzId = addBlock("hertz", 0, 0, [vspaceId, null, null]);
                const freqNumId = addBlock(["number", { value: hzValue }], 0, 0, [hertzId]);
                blocks[hertzId][4][1] = freqNumId;
                blocks[vspaceId][4][1] = hertzId;

                const hiddenId = addBlock("hidden", 0, 0, [noteId, null]);
                blocks[noteId][4][3] = hiddenId;

                prevFlowId = hiddenId;
                prevFlowSlot = 1;
            }
        }

        return { blocks, exportSpec, layout };
    }

    /**
     * Validates structural and bidirectional connection integrity of a block
     * stack generated by `buildStackBlocks()`.
     * @param {Array} blocks
     * @returns {{ok: boolean, errors: Array<string>}}
     */
    function validateBlockGraph(blocks) {
        const errors = [];
        if (!Array.isArray(blocks)) {
            return { ok: false, errors: ["blocks must be an array"] };
        }

        const byId = new Map();
        for (const tuple of blocks) {
            if (!Array.isArray(tuple) || tuple.length !== 5) {
                errors.push("invalid block tuple shape");
                continue;
            }
            const [id, spec, , , conns] = tuple;
            if (!Number.isInteger(id) || id < 0) {
                errors.push(`invalid block id: ${String(id)}`);
                continue;
            }
            if (byId.has(id)) {
                errors.push(`duplicate block id: ${id}`);
                continue;
            }
            if (!Array.isArray(conns)) {
                errors.push(`connections must be an array for block ${id}`);
                continue;
            }
            if (Array.isArray(spec) && spec[0] === "number") {
                const value = spec[1] && spec[1].value;
                if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
                    errors.push(`invalid numeric value on block ${id}: ${String(value)}`);
                }
            }
            byId.set(id, tuple);
        }

        const expectedSlotCounts = {
            start: 3,
            newnote: 4,
            divide: 3,
            hertz: 3,
            vspace: 2,
            hidden: 2,
            number: 1
        };

        for (const [id, tuple] of byId.entries()) {
            const [, spec, , , conns] = tuple;
            const typeName = Array.isArray(spec) ? spec[0] : spec;
            if (typeName in expectedSlotCounts && conns.length !== expectedSlotCounts[typeName]) {
                errors.push(
                    `block ${id} (${typeName}) expected ${expectedSlotCounts[typeName]} slots, got ${conns.length}`
                );
            }
            if (typeName === "newnote") {
                const bodyTarget = byId.get(conns[2]);
                const bodyName = bodyTarget
                    ? Array.isArray(bodyTarget[1])
                        ? bodyTarget[1][0]
                        : bodyTarget[1]
                    : null;
                if (bodyName !== "vspace") {
                    errors.push(`newnote block ${id} slot 2 must link to vspace`);
                }
                const exitTarget = byId.get(conns[3]);
                const exitName = exitTarget
                    ? Array.isArray(exitTarget[1])
                        ? exitTarget[1][0]
                        : exitTarget[1]
                    : null;
                if (exitName !== "hidden") {
                    errors.push(`newnote block ${id} slot 3 must link to hidden`);
                }
            }
            for (let slot = 0; slot < conns.length; slot++) {
                const targetId = conns[slot];
                if (targetId === null || targetId === undefined) {
                    continue;
                }
                const target = byId.get(targetId);
                if (!target) {
                    errors.push(`block ${id} slot ${slot} references missing block ${targetId}`);
                    continue;
                }
                if (!target[4].includes(id)) {
                    errors.push(
                        `asymmetric connection: block ${id} links to ${targetId}, but ${targetId} does not link back`
                    );
                }
            }
        }

        let startTuple = null;
        let hasNoteOrHertz = false;
        for (const [, tuple] of byId.entries()) {
            const [, spec] = tuple;
            const typeName = Array.isArray(spec) ? spec[0] : spec;
            if (typeName === "start" && !startTuple) {
                startTuple = tuple;
            }
            if (typeName === "newnote" || typeName === "hertz") {
                hasNoteOrHertz = true;
            }
        }

        if (byId.size > 0 && !startTuple) {
            errors.push("missing start block");
        } else if (startTuple) {
            const startId = startTuple[0];
            const startNext = startTuple[4][1];
            if (hasNoteOrHertz && (startNext === null || startNext === undefined)) {
                errors.push(`start block ${startId} slot 1 is disconnected`);
            }
            const reachable = new Set();
            const stack = [startId];
            while (stack.length > 0) {
                const currentId = stack.pop();
                if (reachable.has(currentId)) {
                    continue;
                }
                const current = byId.get(currentId);
                if (!current) {
                    continue;
                }
                reachable.add(currentId);
                for (const nextId of current[4]) {
                    if (nextId !== null && nextId !== undefined && !reachable.has(nextId)) {
                        stack.push(nextId);
                    }
                }
            }
            for (const [id, tuple] of byId.entries()) {
                if (!reachable.has(id)) {
                    const typeName = Array.isArray(tuple[1]) ? tuple[1][0] : tuple[1];
                    errors.push(`block ${id} (${typeName}) is unreachable from start`);
                }
            }
        }

        return { ok: errors.length === 0, errors };
    }

    /**
     * Extracts all reachable `hertz` block numeric frequency values from a
     * generated stack by traversing from the `start` block in execution order.
     * Disconnected or orphaned `hertz` blocks are excluded so round-trip checks
     * fail when playback cannot reach them.
     * @param {Array} blocks
     * @returns {Array<number>}
     */
    function extractFrequenciesFromStack(blocks) {
        if (!Array.isArray(blocks)) {
            throw new TypeError("blocks must be an array");
        }
        const byId = new Map();
        let startTuple = null;
        for (const tuple of blocks) {
            if (Array.isArray(tuple) && tuple.length === 5) {
                byId.set(tuple[0], tuple);
                const typeName = Array.isArray(tuple[1]) ? tuple[1][0] : tuple[1];
                if (typeName === "start" && !startTuple) {
                    startTuple = tuple;
                }
            }
        }

        if (!startTuple) {
            return [];
        }

        const freqs = [];
        const visitedFlow = new Set();
        let flowId = startTuple[4][1];

        while (flowId !== null && flowId !== undefined && !visitedFlow.has(flowId)) {
            visitedFlow.add(flowId);
            const flowTuple = byId.get(flowId);
            if (!flowTuple) {
                break;
            }
            const flowName = Array.isArray(flowTuple[1]) ? flowTuple[1][0] : flowTuple[1];
            if (flowName === "newnote") {
                const vspaceTuple = byId.get(flowTuple[4][2]);
                const vspaceName = vspaceTuple
                    ? Array.isArray(vspaceTuple[1])
                        ? vspaceTuple[1][0]
                        : vspaceTuple[1]
                    : null;
                if (vspaceName === "vspace") {
                    const visitedBody = new Set();
                    let bodyId = vspaceTuple[4][1];
                    while (bodyId !== null && bodyId !== undefined && !visitedBody.has(bodyId)) {
                        visitedBody.add(bodyId);
                        const bodyTuple = byId.get(bodyId);
                        if (!bodyTuple) {
                            break;
                        }
                        if (bodyTuple[1] === "hertz") {
                            const argBlock = byId.get(bodyTuple[4][1]);
                            const val =
                                argBlock &&
                                Array.isArray(argBlock[1]) &&
                                argBlock[1][0] === "number"
                                    ? argBlock[1][1] && argBlock[1][1].value
                                    : NaN;
                            freqs.push(val);
                        }
                        bodyId = bodyTuple[4][2];
                    }
                }
                const exitTuple = byId.get(flowTuple[4][3]);
                const exitName = exitTuple
                    ? Array.isArray(exitTuple[1])
                        ? exitTuple[1][0]
                        : exitTuple[1]
                    : null;
                flowId = exitName === "hidden" ? exitTuple[4][1] : null;
            } else {
                flowId = flowTuple[4][1];
            }
        }
        return freqs;
    }

    /**
     * Proves that the generated Music Blocks stack reproduces every audible
     * partial frequency of `series` within `toleranceCents`.
     * @param {Object} series
     * @param {Array} blocks
     * @param {number} [toleranceCents=0.01]
     * @param {Object} [options]
     * @returns {{ok: boolean, maxCentsError: number, checkedCount: number, mismatches: Array<Object>}}
     */
    function verifySavedStackRoundTrip(series, blocks, toleranceCents = 0.01, options = {}) {
        const math = _getMath(options.math);
        const activeSeries = filterActiveSeries(series, options);
        const freqs = extractFrequenciesFromStack(blocks);
        const audible = activeSeries.partials.filter(p => p.audible);

        const reconstructedSpec = {
            f0: activeSeries.f0,
            preset: activeSeries.preset,
            beta: activeSeries.beta,
            mode: "frequencies",
            entries: freqs.map((frequencyHz, i) => ({
                index: audible[i] ? audible[i].index : i + 1,
                frequencyHz
            }))
        };

        return math.verifyStackRoundTrip(activeSeries, reconstructedSpec, toleranceCents);
    }

    return Object.freeze({
        DEFAULT_PRECISION_DIGITS,
        DEFAULT_DURATION_NUM,
        DEFAULT_DURATION_DEN,
        roundFrequencyHz,
        filterActiveSeries,
        buildStackBlocks,
        validateBlockGraph,
        extractFrequenciesFromStack,
        verifySavedStackRoundTrip
    });
})();

if (typeof window !== "undefined") {
    window.HarmonicExplorerSave = HarmonicExplorerSave;
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return HarmonicExplorerSave;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = HarmonicExplorerSave;
}
