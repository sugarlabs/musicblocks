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
        const { nodes = [], edges: calls = [] } = graphData || {};
        if (nodes.length === 0) {
            return {
                positionedNodes: [],
                routedEdges: [],
                bounds: { minX: 0, minY: 0, maxX: 600, maxY: 400, width: 600, height: 400 }
            };
        }

        // Route each directed pair once. Keep the original call sites for tooltips
        // and leave the analyzer's per-block edges and totals untouched.
        const connections = new Map();
        for (const call of calls) {
            const key = JSON.stringify([call.source, call.target]);
            if (!connections.has(key)) {
                connections.set(key, { ...call, calls: [] });
            }
            connections.get(key).calls.push(call);
        }
        const edges = Array.from(connections.values());

        const nodeHeight = options.nodeHeight || 44;
        const rankGap = options.rankGap || 80;
        // A self-loop peaks 27px beyond the card. Leave room for its badge
        // before the next card in the same row.
        const hasLoopCount = edges.some(e => e.source === e.target && e.calls.length > 1);
        const colGap = Math.max(options.colGap || 32, hasLoopCount ? 56 : 0);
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
        const rankWidths = new Map();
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
            rankWidths.set(r, rankWidth);
            if (rankWidth > maxRankWidth) {
                maxRankWidth = rankWidth;
            }
        }

        const centerX = padding + maxRankWidth / 2;

        // Position nodes
        const rankMinX = new Map();
        const rankMaxX = new Map();
        for (const r of sortedRanks) {
            const group = rankGroups.get(r);
            const rankY = padding + r * (nodeHeight + rankGap);

            let startX = centerX - rankWidths.get(r) / 2;
            let minLeft = Infinity;
            let maxRight = -Infinity;
            for (const n of group) {
                n.x = Math.round(startX + n.width / 2);
                n.y = Math.round(rankY + n.height / 2);
                minLeft = Math.min(minLeft, n.x - n.width / 2);
                maxRight = Math.max(maxRight, n.x + n.width / 2);
                startX += n.width + colGap;
            }
            rankMinX.set(r, minLeft);
            rankMaxX.set(r, maxRight);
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
                const clearancePad = 6;
                const defaultPad = 54;
                const buildSimpleCandidate = isRight => {
                    const sx = src.x + (isRight ? src.width / 2 : -src.width / 2);
                    const tx = tgt.x + (isRight ? tgt.width / 2 : -tgt.width / 2);
                    const offset = isRight ? defaultPad : -defaultPad;
                    const c1x = sx + offset;
                    const c2x = tx + offset;
                    const curveMinX = Math.min(sx, c1x, c2x, tx) - clearancePad;
                    const curveMaxX = Math.max(sx, c1x, c2x, tx) + clearancePad;

                    let clear =
                        !CallGraphLayout._cubicHitsCard(
                            sx,
                            src.y,
                            c1x,
                            src.y,
                            c2x,
                            tgt.y,
                            tx,
                            tgt.y,
                            src,
                            true,
                            clearancePad
                        ) &&
                        !CallGraphLayout._cubicHitsCard(
                            sx,
                            src.y,
                            c1x,
                            src.y,
                            c2x,
                            tgt.y,
                            tx,
                            tgt.y,
                            tgt,
                            true,
                            clearancePad
                        );

                    if (clear) {
                        for (let r = tgt.rank; r <= src.rank && clear; r++) {
                            const rMin = rankMinX.get(r);
                            const rMax = rankMaxX.get(r);
                            if (rMin === undefined || rMax < curveMinX || rMin > curveMaxX) {
                                continue;
                            }
                            const group = rankGroups.get(r);
                            for (let i = 0; i < group.length; i++) {
                                const card = group[i];
                                if (
                                    card === src ||
                                    card === tgt ||
                                    card.x + card.width / 2 < curveMinX ||
                                    card.x - card.width / 2 > curveMaxX
                                ) {
                                    continue;
                                }
                                if (
                                    CallGraphLayout._cubicHitsCard(
                                        sx,
                                        src.y,
                                        c1x,
                                        src.y,
                                        c2x,
                                        tgt.y,
                                        tx,
                                        tgt.y,
                                        card,
                                        false,
                                        clearancePad
                                    )
                                ) {
                                    clear = false;
                                    break;
                                }
                            }
                        }
                    }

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
                    const maxCornerFromGap = Math.floor(
                        Math.max(0, src.y - tgt.y - nodeHeight - 2 * gapOffset) / 2
                    );
                    const cornerR = Math.min(12, Math.floor(gapOffset * 0.75), maxCornerFromGap);
                    const lanePad = 28;
                    const srcNeighbors = (rankGroups.get(src.rank) || []).filter(n => n !== src);
                    const tgtNeighbors = (rankGroups.get(tgt.rank) || []).filter(n => n !== tgt);

                    let spanMinX = Infinity;
                    let spanMaxX = -Infinity;
                    for (let r = tgt.rank; r <= src.rank; r++) {
                        const rMin = rankMinX.get(r);
                        const rMax = rankMaxX.get(r);
                        if (rMin !== undefined && rMin < spanMinX) spanMinX = rMin;
                        if (rMax !== undefined && rMax > spanMaxX) spanMaxX = rMax;
                    }

                    const buildOutsideLane = isRight => {
                        const dir = isRight ? 1 : -1;
                        const sx = src.x + dir * (src.width / 2);
                        const tx = tgt.x + dir * (tgt.width / 2);
                        const laneX = isRight
                            ? Math.round(spanMaxX + lanePad)
                            : Math.round(spanMinX - lanePad);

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

    /**
     * Tests whether a line segment intersects an axis-aligned rectangle via Liang-Barsky clipping.
     *
     * @private
     * @param {number} x0
     * @param {number} y0
     * @param {number} x1
     * @param {number} y1
     * @param {number} left
     * @param {number} right
     * @param {number} top
     * @param {number} bottom
     * @returns {boolean}
     */
    static _lineIntersectsRect(x0, y0, x1, y1, left, right, top, bottom) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        let tMin = 0;
        let tMax = 1;
        const clip = (p, q) => {
            if (p === 0) {
                return q >= 0;
            }
            const r = q / p;
            if (p < 0) {
                if (r > tMax) {
                    return false;
                }
                if (r > tMin) {
                    tMin = r;
                }
            } else {
                if (r < tMin) {
                    return false;
                }
                if (r < tMax) {
                    tMax = r;
                }
            }
            return true;
        };
        return (
            clip(-dx, x0 - left) &&
            clip(dx, right - x0) &&
            clip(-dy, y0 - top) &&
            clip(dy, bottom - y0) &&
            tMin <= tMax
        );
    }

    /**
     * Tests whether a cubic Bezier curve intersects a card bounding box using
     * recursive de Casteljau subdivision and convex-hull AABB pruning.
     *
     * @private
     * @param {number} sx
     * @param {number} sy
     * @param {number} c1x
     * @param {number} c1y
     * @param {number} c2x
     * @param {number} c2y
     * @param {number} tx
     * @param {number} ty
     * @param {Object} card
     * @param {boolean} isEndpoint
     * @param {number} clearancePad
     * @returns {boolean}
     */
    static _cubicHitsCard(sx, sy, c1x, c1y, c2x, c2y, tx, ty, card, isEndpoint, clearancePad) {
        const left = isEndpoint
            ? card.x - card.width / 2 + 1
            : card.x - card.width / 2 - clearancePad;
        const right = isEndpoint
            ? card.x + card.width / 2 - 1
            : card.x + card.width / 2 + clearancePad;
        const top = card.y - card.height / 2 - clearancePad;
        const bottom = card.y + card.height / 2 + clearancePad;

        const stack = [[sx, sy, c1x, c1y, c2x, c2y, tx, ty, 0]];
        while (stack.length > 0) {
            const [x0, y0, x1, y1, x2, y2, x3, y3, depth] = stack.pop();
            const minX = Math.min(x0, x1, x2, x3);
            const maxX = Math.max(x0, x1, x2, x3);
            const minY = Math.min(y0, y1, y2, y3);
            const maxY = Math.max(y0, y1, y2, y3);

            if (maxX < left || minX > right || maxY < top || minY > bottom) {
                continue;
            }

            if (minX >= left && maxX <= right && minY >= top && maxY <= bottom) {
                return true;
            }

            if ((maxX - minX <= 1 && maxY - minY <= 1) || depth >= 16) {
                if (CallGraphLayout._lineIntersectsRect(x0, y0, x3, y3, left, right, top, bottom)) {
                    return true;
                }
                continue;
            }

            const mx01 = (x0 + x1) * 0.5;
            const my01 = (y0 + y1) * 0.5;
            const mx12 = (x1 + x2) * 0.5;
            const my12 = (y1 + y2) * 0.5;
            const mx23 = (x2 + x3) * 0.5;
            const my23 = (y2 + y3) * 0.5;
            const mx012 = (mx01 + mx12) * 0.5;
            const my012 = (my01 + my12) * 0.5;
            const mx123 = (mx12 + mx23) * 0.5;
            const my123 = (my12 + my23) * 0.5;
            const mx = (mx012 + mx123) * 0.5;
            const my = (my012 + my123) * 0.5;

            stack.push(
                [mx, my, mx123, my123, mx23, my23, x3, y3, depth + 1],
                [x0, y0, mx01, my01, mx012, my012, mx, my, depth + 1]
            );
        }
        return false;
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
