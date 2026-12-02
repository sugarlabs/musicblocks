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
                // Back-edge / upward cycle call: choose a corridor that avoids intervening cards
                const intervening = [];
                for (let r = tgt.rank + 1; r < src.rank; r++) {
                    const group = rankGroups.get(r);
                    if (group) {
                        intervening.push(...group);
                    }
                }

                const evalCorridor = isRight => {
                    const sx = src.x + (isRight ? src.width / 2 : -src.width / 2);
                    const tx = tgt.x + (isRight ? tgt.width / 2 : -tgt.width / 2);
                    const defaultPad = 54;
                    if (isRight) {
                        const bandMin = Math.min(sx, tx) - 8;
                        const bandMax = Math.max(sx, tx) + defaultPad;
                        const hasObs = intervening.some(
                            n => n.x + n.width / 2 > bandMin && n.x - n.width / 2 < bandMax
                        );
                        if (!hasObs) {
                            return {
                                sx,
                                tx,
                                c1x: sx + defaultPad,
                                c2x: tx + defaultPad,
                                clear: true,
                                excursion: defaultPad
                            };
                        }
                        const maxEdgeR = Math.max(
                            ...intervening
                                .filter(n => n.x + n.width / 2 > bandMin)
                                .map(n => n.x + n.width / 2)
                        );
                        const targetClearX = maxEdgeR + 28;
                        const ctrlX = Math.round(
                            Math.max(bandMax, (targetClearX - 0.4375 * Math.min(sx, tx)) / 0.5625)
                        );
                        return {
                            sx,
                            tx,
                            c1x: ctrlX,
                            c2x: ctrlX,
                            clear: false,
                            excursion: ctrlX - Math.min(sx, tx)
                        };
                    }

                    const bandMin = Math.min(sx, tx) - defaultPad;
                    const bandMax = Math.max(sx, tx) + 8;
                    const hasObs = intervening.some(
                        n => n.x + n.width / 2 > bandMin && n.x - n.width / 2 < bandMax
                    );
                    if (!hasObs) {
                        return {
                            sx,
                            tx,
                            c1x: sx - defaultPad,
                            c2x: tx - defaultPad,
                            clear: true,
                            excursion: defaultPad
                        };
                    }
                    const minEdgeL = Math.min(
                        ...intervening
                            .filter(n => n.x - n.width / 2 < bandMax)
                            .map(n => n.x - n.width / 2)
                    );
                    const targetClearX = minEdgeL - 28;
                    const ctrlX = Math.round(
                        Math.min(bandMin, (targetClearX - 0.4375 * Math.max(sx, tx)) / 0.5625)
                    );
                    return {
                        sx,
                        tx,
                        c1x: ctrlX,
                        c2x: ctrlX,
                        clear: false,
                        excursion: Math.max(sx, tx) - ctrlX
                    };
                };

                const preferRight = src.x <= tgt.x;
                const rightCand = evalCorridor(true);
                const leftCand = evalCorridor(false);
                let chosen;
                if (preferRight && rightCand.clear) {
                    chosen = rightCand;
                } else if (!preferRight && leftCand.clear) {
                    chosen = leftCand;
                } else if (rightCand.clear !== leftCand.clear) {
                    chosen = rightCand.clear ? rightCand : leftCand;
                } else if (rightCand.excursion !== leftCand.excursion) {
                    chosen = rightCand.excursion < leftCand.excursion ? rightCand : leftCand;
                } else {
                    chosen = preferRight ? rightCand : leftCand;
                }

                routeMinX = Math.min(routeMinX, chosen.c1x, chosen.c2x);
                routeMaxX = Math.max(routeMaxX, chosen.c1x, chosen.c2x);
                pathD = `M ${chosen.sx} ${src.y} C ${chosen.c1x} ${src.y}, ${chosen.c2x} ${tgt.y}, ${chosen.tx} ${tgt.y}`;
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
