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

/* exported CallGraphLayout */

/**
 * Cycle-aware layered graph layout engine for the Code Map visualizer.
 *
 * Computes deterministic (x, y) coordinates for nodes and routes directed
 * bezier curves for forward calls, back-edges, and self-loops.
 */
class CallGraphLayout {
    /**
     * Computes coordinates and edge paths for a call-graph result.
     *
     * @param {Object} graphData - Result from CallGraphAnalyzer.analyze().
     * @param {Object} [options] - Layout options.
     * @returns {Object} Layout with positionedNodes, routedEdges, and bounds.
     */
    static compute(graphData, options = {}) {
        const { nodes = [], edges = [] } = graphData || {};
        if (nodes.length === 0) {
            return {
                positionedNodes: [],
                routedEdges: [],
                bounds: { minX: 0, minY: 0, maxX: 600, maxY: 400, width: 600, height: 400 }
            };
        }

        const nodeHeight = options.nodeHeight || 44;
        const rankGap = options.rankGap || 80;
        const colGap = options.colGap || 32;
        const padding = options.padding || 48;

        const nodeMap = new Map();
        for (const n of nodes) {
            const labelLen = (n.label || "").length;
            const width = Math.max(140, Math.min(220, labelLen * 9 + 48));
            nodeMap.set(n.id, {
                ...n,
                width,
                height: nodeHeight,
                rank: typeof n.rank === "number" ? n.rank : 0,
                x: 0,
                y: 0
            });
        }

        if (options.assignRanks !== false) {
            // 1. Assign Ranks (cycle-aware longest-path topological layering)
            // Step 1a: Build non-self-loop adjacency list
            const rawAdj = new Map();
            for (const n of nodes) {
                rawAdj.set(n.id, []);
            }
            for (const edge of edges) {
                if (nodeMap.has(edge.source) && nodeMap.has(edge.target)) {
                    if (edge.source !== edge.target) {
                        rawAdj.get(edge.source).push(edge.target);
                    }
                }
            }

            // Step 1b: Detect back edges via DFS with an on-stack set
            // Prioritize Start nodes first, then alphabetical for deterministic ordering
            const startIds = nodes
                .filter(n => n.type === "start")
                .map(n => n.id)
                .sort();
            const otherIds = nodes
                .filter(n => n.type !== "start")
                .map(n => n.id)
                .sort();
            const searchOrder = [...startIds, ...otherIds];

            const visitedDfs = new Set();
            const onStack = new Set();
            const backEdges = new Map();

            for (const startId of searchOrder) {
                if (visitedDfs.has(startId)) {
                    continue;
                }
                visitedDfs.add(startId);
                onStack.add(startId);
                const dfsStack = [{ u: startId, neighbors: rawAdj.get(startId) || [], i: 0 }];

                while (dfsStack.length > 0) {
                    const frame = dfsStack[dfsStack.length - 1];
                    if (frame.i < frame.neighbors.length) {
                        const v = frame.neighbors[frame.i++];
                        if (onStack.has(v)) {
                            if (!backEdges.has(frame.u)) {
                                backEdges.set(frame.u, new Set());
                            }
                            backEdges.get(frame.u).add(v);
                        } else if (!visitedDfs.has(v)) {
                            visitedDfs.add(v);
                            onStack.add(v);
                            dfsStack.push({ u: v, neighbors: rawAdj.get(v) || [], i: 0 });
                        }
                    } else {
                        onStack.delete(frame.u);
                        dfsStack.pop();
                    }
                }
            }

            // Step 1c: Construct DAG excluding back-edges and compute in-degrees
            const dagAdj = new Map();
            const dagInDegree = new Map();
            for (const n of nodes) {
                dagAdj.set(n.id, []);
                dagInDegree.set(n.id, 0);
            }

            for (const edge of edges) {
                if (nodeMap.has(edge.source) && nodeMap.has(edge.target)) {
                    if (edge.source !== edge.target) {
                        const isBackEdge = backEdges.get(edge.source)?.has(edge.target) === true;
                        if (!isBackEdge) {
                            dagAdj.get(edge.source).push(edge.target);
                            dagInDegree.set(edge.target, dagInDegree.get(edge.target) + 1);
                        }
                    }
                }
            }

            // Step 1d: Longest-path ranking in topological order (Kahn's algorithm)
            const queue = [];
            for (const n of nodes) {
                if (dagInDegree.get(n.id) === 0) {
                    queue.push(n.id);
                    const node = nodeMap.get(n.id);
                    if (node) {
                        node.rank = 0;
                    }
                }
            }

            let qHead = 0;
            while (qHead < queue.length) {
                const u = queue[qHead++];
                const uNode = nodeMap.get(u);
                const uRank = uNode ? uNode.rank : 0;

                const neighbors = dagAdj.get(u) || [];
                for (const v of neighbors) {
                    const vNode = nodeMap.get(v);
                    if (vNode) {
                        vNode.rank = Math.max(vNode.rank, uRank + 1);
                    }
                    const remainingDeg = dagInDegree.get(v) - 1;
                    dagInDegree.set(v, remainingDeg);
                    if (remainingDeg === 0) {
                        queue.push(v);
                    }
                }
            }
        }

        // 2. Group nodes into ranks and assign column positions
        const rankGroups = new Map();
        for (const n of nodeMap.values()) {
            if (!rankGroups.has(n.rank)) {
                rankGroups.set(n.rank, []);
            }
            rankGroups.get(n.rank).push(n);
        }

        const sortedRanks = Array.from(rankGroups.keys()).sort((a, b) => a - b);
        let maxRankWidth = 0;

        for (const r of sortedRanks) {
            const group = rankGroups.get(r);
            // Deterministic sort within rank: starts first, then actions by label, then missing/dynamic
            group.sort((a, b) => {
                const order = { start: 1, action: 2, missing: 3, dynamic: 4 };
                const orderA = order[a.type] || 5;
                const orderB = order[b.type] || 5;
                if (orderA !== orderB) {
                    return orderA - orderB;
                }
                return (a.label || "").localeCompare(b.label || "");
            });

            let rankWidth = 0;
            for (let i = 0; i < group.length; i++) {
                rankWidth += group[i].width + (i > 0 ? colGap : 0);
            }
            if (rankWidth > maxRankWidth) {
                maxRankWidth = rankWidth;
            }
        }

        const centerX = padding + maxRankWidth / 2;

        // Position nodes
        for (const r of sortedRanks) {
            const group = rankGroups.get(r);
            const rankY = padding + r * (nodeHeight + rankGap);

            let totalGroupWidth = 0;
            for (let i = 0; i < group.length; i++) {
                totalGroupWidth += group[i].width + (i > 0 ? colGap : 0);
            }

            let startX = centerX - totalGroupWidth / 2;
            for (const n of group) {
                n.x = Math.round(startX + n.width / 2);
                n.y = Math.round(rankY + n.height / 2);
                startX += n.width + colGap;
            }
        }

        // 3. Route Edges
        const routedEdges = [];
        let routeMinX = Infinity;
        let routeMaxX = -Infinity;
        for (const edge of edges) {
            const src = nodeMap.get(edge.source);
            const tgt = nodeMap.get(edge.target);
            if (!src || !tgt) {
                continue;
            }

            let pathD = "";
            let markerType = edge.isRecursive ? "arrow-recursive" : "arrow-normal";

            if (src.id === tgt.id) {
                // Self-loop (direct recursion)
                const sx = src.x + src.width / 2;
                const sy = src.y;
                const loopW = 36;
                const loopH = 28;
                routeMaxX = Math.max(routeMaxX, sx + loopW);
                pathD = `M ${sx} ${sy - 8} C ${sx + loopW} ${sy - loopH}, ${sx + loopW} ${sy + loopH}, ${sx} ${sy + 8}`;
            } else if (tgt.rank > src.rank) {
                // Forward call (downwards)
                const sx = src.x;
                const sy = src.y + src.height / 2;
                const tx = tgt.x;
                const ty = tgt.y - tgt.height / 2;
                const deltaY = Math.max(24, (ty - sy) / 2);
                pathD = `M ${sx} ${sy} C ${sx} ${sy + deltaY}, ${tx} ${ty - deltaY}, ${tx} ${ty}`;
            } else if (tgt.rank === src.rank) {
                // Same-layer call
                const isLeft = src.x > tgt.x;
                const sx = src.x + (isLeft ? -src.width / 2 : src.width / 2);
                const sy = src.y;
                const tx = tgt.x + (isLeft ? tgt.width / 2 : -tgt.width / 2);
                const ty = tgt.y;
                const archH = 32;
                pathD = `M ${sx} ${sy} C ${sx} ${sy - archH}, ${tx} ${ty - archH}, ${tx} ${ty}`;
            } else {
                // Back-edge / upward cycle call: keep simple side cubic when clear across all ranks
                // in [tgt.rank .. src.rank] (including endpoint-rank neighbors), otherwise use an
                // outside lane stepping through rank gaps if endpoint neighbors block the side.
                const rangeCards = [];
                for (let r = tgt.rank; r <= src.rank; r++) {
                    const group = rankGroups.get(r);
                    if (group) {
                        for (const n of group) {
                            if (n !== src && n !== tgt) {
                                rangeCards.push(n);
                            }
                        }
                    }
                }

                const clearancePad = 6;
                const endpointCards = [src, tgt];
                const evalCubic = (sx, sy, c1x, c1y, c2x, c2y, tx, ty, t) => {
                    const u = 1 - t;
                    return {
                        x:
                            u * u * u * sx +
                            3 * u * u * t * c1x +
                            3 * u * t * t * c2x +
                            t * t * t * tx,
                        y:
                            u * u * u * sy +
                            3 * u * u * t * c1y +
                            3 * u * t * t * c2y +
                            t * t * t * ty
                    };
                };

                const cubicHitsCard = (sx, sy, c1x, c1y, c2x, c2y, tx, ty, card, isEndpoint) => {
                    const left = isEndpoint
                        ? card.x - card.width / 2 + 1
                        : card.x - card.width / 2 - clearancePad;
                    const right = isEndpoint
                        ? card.x + card.width / 2 - 1
                        : card.x + card.width / 2 + clearancePad;
                    const top = card.y - card.height / 2 - clearancePad;
                    const bottom = card.y + card.height / 2 + clearancePad;
                    const pointHits = (t, pt) =>
                        t > 0 &&
                        t < 1 &&
                        pt.y >= top &&
                        pt.y <= bottom &&
                        pt.x >= left &&
                        pt.x <= right;
                    const stack = [[0, 1, 0]];
                    while (stack.length > 0) {
                        const [t0, t1, depth] = stack.pop();
                        const p0 = evalCubic(sx, sy, c1x, c1y, c2x, c2y, tx, ty, t0);
                        const p1 = evalCubic(sx, sy, c1x, c1y, c2x, c2y, tx, ty, t1);
                        if (pointHits(t0, p0) || pointHits(t1, p1)) {
                            return true;
                        }
                        const minLocalY = Math.min(p0.y, p1.y);
                        const maxLocalY = Math.max(p0.y, p1.y);
                        if (
                            depth < 4 ||
                            (maxLocalY >= top && minLocalY <= bottom && Math.abs(p1.y - p0.y) > 4)
                        ) {
                            if (depth < 12) {
                                const mid = (t0 + t1) / 2;
                                stack.push([mid, t1, depth + 1], [t0, mid, depth + 1]);
                            }
                        }
                    }
                    return false;
                };

                const defaultPad = 54;
                const buildSimpleCandidate = isRight => {
                    const sx = src.x + (isRight ? src.width / 2 : -src.width / 2);
                    const tx = tgt.x + (isRight ? tgt.width / 2 : -tgt.width / 2);
                    const offset = isRight ? defaultPad : -defaultPad;
                    const c1x = sx + offset;
                    const c2x = tx + offset;
                    const clear =
                        rangeCards.every(
                            card =>
                                !cubicHitsCard(
                                    sx,
                                    src.y,
                                    c1x,
                                    src.y,
                                    c2x,
                                    tgt.y,
                                    tx,
                                    tgt.y,
                                    card,
                                    false
                                )
                        ) &&
                        endpointCards.every(
                            card =>
                                !cubicHitsCard(
                                    sx,
                                    src.y,
                                    c1x,
                                    src.y,
                                    c2x,
                                    tgt.y,
                                    tx,
                                    tgt.y,
                                    card,
                                    true
                                )
                        );
                    return {
                        clear,
                        minX: Math.min(c1x, c2x),
                        maxX: Math.max(c1x, c2x),
                        pathD: `M ${sx} ${src.y} C ${c1x} ${src.y}, ${c2x} ${tgt.y}, ${tx} ${tgt.y}`
                    };
                };

                const preferRight = src.x <= tgt.x;
                const simpleRight = buildSimpleCandidate(true);
                const simpleLeft = buildSimpleCandidate(false);

                let chosen;
                if (preferRight && simpleRight.clear) {
                    chosen = simpleRight;
                } else if (!preferRight && simpleLeft.clear) {
                    chosen = simpleLeft;
                } else if (simpleRight.clear !== simpleLeft.clear) {
                    chosen = simpleRight.clear ? simpleRight : simpleLeft;
                } else {
                    const gutter = Math.min(18, Math.max(8, Math.floor(colGap * 0.4)));
                    const gapOffset = Math.min(16, Math.max(8, Math.floor(rankGap * 0.3)));
                    const cornerR = Math.min(12, Math.floor(gapOffset * 0.75));
                    const lanePad = 28;
                    const srcNeighbors = (rankGroups.get(src.rank) || []).filter(n => n !== src);
                    const tgtNeighbors = (rankGroups.get(tgt.rank) || []).filter(n => n !== tgt);

                    const buildOutsideLane = isRight => {
                        const dir = isRight ? 1 : -1;
                        const sx = src.x + dir * (src.width / 2);
                        const tx = tgt.x + dir * (tgt.width / 2);
                        const allCards = [src, tgt, ...rangeCards];
                        const laneX = isRight
                            ? Math.round(
                                  Math.max(...allCards.map(n => n.x + n.width / 2)) + lanePad
                              )
                            : Math.round(
                                  Math.min(...allCards.map(n => n.x - n.width / 2)) - lanePad
                              );

                        const spansTowardLane = (n, edgeX) =>
                            isRight
                                ? n.x + n.width / 2 > edgeX - clearancePad &&
                                  n.x - n.width / 2 < laneX + clearancePad
                                : n.x - n.width / 2 < edgeX + clearancePad &&
                                  n.x + n.width / 2 > laneX - clearancePad;

                        const srcBlocked = srcNeighbors.some(n => spansTowardLane(n, sx));
                        const tgtBlocked = tgtNeighbors.some(n => spansTowardLane(n, tx));

                        const parts = [`M ${sx} ${src.y}`];
                        if (srcBlocked) {
                            const gx = sx + dir * gutter;
                            const gapSrcY = src.y - src.height / 2 - gapOffset;
                            parts.push(
                                `C ${gx} ${src.y}, ${gx} ${gapSrcY}, ${gx + dir * cornerR} ${gapSrcY}`,
                                `L ${laneX - dir * cornerR} ${gapSrcY}`,
                                `C ${laneX} ${gapSrcY}, ${laneX} ${gapSrcY}, ${laneX} ${gapSrcY - cornerR}`
                            );
                        } else {
                            parts.push(
                                `L ${laneX - dir * cornerR} ${src.y}`,
                                `C ${laneX} ${src.y}, ${laneX} ${src.y}, ${laneX} ${src.y - cornerR}`
                            );
                        }

                        if (tgtBlocked) {
                            const gx = tx + dir * gutter;
                            const gapTgtY = tgt.y + tgt.height / 2 + gapOffset;
                            parts.push(
                                `L ${laneX} ${gapTgtY + cornerR}`,
                                `C ${laneX} ${gapTgtY}, ${laneX} ${gapTgtY}, ${laneX - dir * cornerR} ${gapTgtY}`,
                                `L ${gx + dir * cornerR} ${gapTgtY}`,
                                `C ${gx} ${gapTgtY}, ${gx} ${tgt.y}, ${tx} ${tgt.y}`
                            );
                        } else {
                            parts.push(
                                `L ${laneX} ${tgt.y + cornerR}`,
                                `C ${laneX} ${tgt.y}, ${laneX} ${tgt.y}, ${laneX - dir * cornerR} ${tgt.y}`,
                                `L ${tx} ${tgt.y}`
                            );
                        }

                        return {
                            excursion: Math.abs(laneX - sx) + Math.abs(laneX - tx),
                            minX: Math.min(laneX, sx, tx),
                            maxX: Math.max(laneX, sx, tx),
                            pathD: parts.join(" ")
                        };
                    };

                    const laneRight = buildOutsideLane(true);
                    const laneLeft = buildOutsideLane(false);
                    if (laneRight.excursion !== laneLeft.excursion) {
                        chosen = laneRight.excursion < laneLeft.excursion ? laneRight : laneLeft;
                    } else {
                        chosen = preferRight ? laneRight : laneLeft;
                    }
                }

                routeMinX = Math.min(routeMinX, chosen.minX);
                routeMaxX = Math.max(routeMaxX, chosen.maxX);
                pathD = chosen.pathD;
            }

            routedEdges.push({
                ...edge,
                pathD,
                markerType
            });
        }

        // 4. Compute overall bounds
        let minX = routeMinX;
        let minY = Infinity;
        let maxX = routeMaxX;
        let maxY = -Infinity;

        for (const n of nodeMap.values()) {
            minX = Math.min(minX, n.x - n.width / 2);
            minY = Math.min(minY, n.y - n.height / 2);
            maxX = Math.max(maxX, n.x + n.width / 2);
            maxY = Math.max(maxY, n.y + n.height / 2);
        }

        const positionedNodes = Array.from(nodeMap.values());
        const contentW = maxX - minX + padding * 2;
        const contentH = maxY - minY + padding * 2;
        const width = Math.max(640, Math.round(contentW));
        const height = Math.max(420, Math.round(contentH));
        const extraX = (width - contentW) / 2;
        const extraY = (height - contentH) / 2;

        return {
            positionedNodes,
            routedEdges,
            bounds: {
                minX: Math.round(minX - padding - extraX),
                minY: Math.round(minY - padding - extraY),
                maxX: Math.round(maxX + padding + extraX),
                maxY: Math.round(maxY + padding + extraY),
                width,
                height
            }
        };
    }
}

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.CallGraphLayout = CallGraphLayout;
        return { CallGraphLayout };
    });
} else if (typeof module !== "undefined" && module.exports) {
    module.exports = { CallGraphLayout };
}
