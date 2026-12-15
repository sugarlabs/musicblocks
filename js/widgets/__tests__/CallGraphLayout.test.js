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

const { CallGraphLayout } = require("../CallGraphLayout.js");

describe("CallGraphLayout", () => {
    test("handles empty graph safely with fallback dimensions", () => {
        const layout = CallGraphLayout.compute({ nodes: [], edges: [] });
        expect(layout.positionedNodes).toEqual([]);
        expect(layout.routedEdges).toEqual([]);
        expect(layout.bounds.width).toBeGreaterThanOrEqual(600);
        expect(layout.bounds.height).toBeGreaterThanOrEqual(400);
    });

    test("computes deterministic coordinates for a single node", () => {
        const graph = {
            nodes: [{ id: "action:melody", type: "action", label: "melody" }],
            edges: []
        };
        const layout = CallGraphLayout.compute(graph);
        expect(layout.positionedNodes).toHaveLength(1);
        const node = layout.positionedNodes[0];
        expect(node.x).toBeGreaterThan(0);
        expect(node.y).toBeGreaterThan(0);
        expect(node.width).toBeGreaterThanOrEqual(140);
        expect(node.height).toBe(44);
    });

    test("assigns layers and routes downward bezier curves for hierarchical calls", () => {
        const graph = {
            nodes: [
                { id: "start:0", type: "start", label: "Start" },
                { id: "action:main", type: "action", label: "main" },
                { id: "action:sub", type: "action", label: "sub" }
            ],
            edges: [
                { source: "start:0", target: "action:main", isRecursive: false },
                { source: "action:main", target: "action:sub", isRecursive: false }
            ]
        };

        const layout = CallGraphLayout.compute(graph);
        expect(layout.positionedNodes).toHaveLength(3);
        const start = layout.positionedNodes.find(n => n.id === "start:0");
        const main = layout.positionedNodes.find(n => n.id === "action:main");
        const sub = layout.positionedNodes.find(n => n.id === "action:sub");

        expect(start.y).toBeLessThan(main.y);
        expect(main.y).toBeLessThan(sub.y);

        expect(layout.routedEdges).toHaveLength(2);
        for (const edge of layout.routedEdges) {
            expect(edge.pathD).toMatch(/^M \d+ \d+ C/);
            expect(edge.markerType).toBe("arrow-normal");
        }
    });

    test("routes self-loops for direct recursion with specialized side curve", () => {
        const graph = {
            nodes: [{ id: "action:loop", type: "action", label: "loop", isRecursive: true }],
            edges: [{ source: "action:loop", target: "action:loop", isRecursive: true }]
        };

        const layout = CallGraphLayout.compute(graph);
        expect(layout.routedEdges).toHaveLength(1);
        const edge = layout.routedEdges[0];
        expect(edge.markerType).toBe("arrow-recursive");
        expect(edge.pathD).toContain("C");
    });

    test("routes upward back-edges with side bypass curves for cyclic calls", () => {
        const graph = {
            nodes: [
                { id: "action:A", type: "action", label: "A", isRecursive: true },
                { id: "action:B", type: "action", label: "B", isRecursive: true }
            ],
            edges: [
                { source: "action:A", target: "action:B", isRecursive: true },
                { source: "action:B", target: "action:A", isRecursive: true }
            ]
        };

        const layout = CallGraphLayout.compute(graph);
        expect(layout.routedEdges).toHaveLength(2);
        const nodeA = layout.positionedNodes.find(n => n.id === "action:A");
        const nodeB = layout.positionedNodes.find(n => n.id === "action:B");
        const backEdge = layout.routedEdges.find(
            e => e.source === "action:B" && e.target === "action:A"
        );
        expect(backEdge).toBeDefined();
        const bSideX = nodeB.x + nodeB.width / 2;
        const aSideX = nodeA.x + nodeA.width / 2;
        expect(backEdge.pathD).toMatch(
            new RegExp(`^M ${bSideX} ${nodeB.y} C .* ${aSideX} ${nodeA.y}$`)
        );
        expect(backEdge.markerType).toBe("arrow-recursive");
    });

    test("routes same-rank calls with arch curve in both directions", () => {
        const graph = {
            nodes: [
                { id: "action:one", type: "action", label: "one", rank: 0 },
                { id: "action:two", type: "action", label: "two", rank: 0 }
            ],
            edges: [
                { source: "action:one", target: "action:two", isRecursive: false },
                { source: "action:two", target: "action:one", isRecursive: false }
            ]
        };

        const layout = CallGraphLayout.compute(graph, { assignRanks: false });
        expect(layout.routedEdges).toHaveLength(2);

        const nodeOne = layout.positionedNodes.find(n => n.id === "action:one");
        const nodeTwo = layout.positionedNodes.find(n => n.id === "action:two");
        expect(nodeOne.y).toBe(nodeTwo.y);
        expect(nodeOne.x).toBeLessThan(nodeTwo.x);

        // Forward arch: one -> two (left to right) starts at right side of one, arches above, lands on left side of two
        const forwardEdge = layout.routedEdges.find(
            e => e.source === "action:one" && e.target === "action:two"
        );
        const expectedSx1 = nodeOne.x + nodeOne.width / 2;
        const expectedTx1 = nodeTwo.x - nodeTwo.width / 2;
        expect(forwardEdge.pathD).toBe(
            `M ${expectedSx1} ${nodeOne.y} C ${expectedSx1} ${nodeOne.y - 32}, ${expectedTx1} ${nodeTwo.y - 32}, ${expectedTx1} ${nodeTwo.y}`
        );

        // Reverse arch: two -> one (right to left) starts at left side of two, arches above, lands on right side of one
        const reverseEdge = layout.routedEdges.find(
            e => e.source === "action:two" && e.target === "action:one"
        );
        const expectedSx2 = nodeTwo.x - nodeTwo.width / 2;
        const expectedTx2 = nodeOne.x + nodeOne.width / 2;
        expect(reverseEdge.pathD).toBe(
            `M ${expectedSx2} ${nodeTwo.y} C ${expectedSx2} ${nodeTwo.y - 32}, ${expectedTx2} ${nodeOne.y - 32}, ${expectedTx2} ${nodeOne.y}`
        );
    });

    test("ignores edges where source or target node is missing from nodeMap", () => {
        const graph = {
            nodes: [{ id: "action:one", type: "action", label: "one" }],
            edges: [
                { source: "action:one", target: "action:missingNode", isRecursive: false },
                { source: "action:nonexistent", target: "action:one", isRecursive: false }
            ]
        };

        const layout = CallGraphLayout.compute(graph);
        expect(layout.routedEdges).toHaveLength(0);
    });

    test("sorts nodes within a rank deterministically by type (start, action, missing, dynamic) then label", () => {
        const graph = {
            nodes: [
                { id: "missing:zoo", type: "missing", label: "zoo", rank: 0 },
                { id: "dynamic:d2", type: "dynamic", label: "dynamicBeta", rank: 0 },
                { id: "action:beta", type: "action", label: "beta", rank: 0 },
                { id: "action:alpha", type: "action", label: "alpha", rank: 0 },
                { id: "start:s1", type: "start", label: "Start", rank: 0 },
                { id: "other:custom", type: "unknown", label: "custom", rank: 0 }
            ],
            edges: []
        };

        const layout = CallGraphLayout.compute(graph, { assignRanks: false });
        const ids = layout.positionedNodes
            .slice()
            .sort((a, b) => a.x - b.x)
            .map(n => n.id);
        expect(ids).toEqual([
            "start:s1",
            "action:alpha",
            "action:beta",
            "missing:zoo",
            "dynamic:d2",
            "other:custom"
        ]);
    });

    test("handles fallback when node rank is undefined in dag traversal", () => {
        const graph = {
            nodes: [{ id: "action:solo", type: "action", label: "solo" }],
            edges: []
        };
        const layout = CallGraphLayout.compute(graph);
        expect(layout.positionedNodes[0].rank).toBe(0);
    });

    test("propagates ranks correctly through multi-path DAG so forward calls flow downward", () => {
        // Start -> A, Start -> B, B -> A, A -> C
        const graph = {
            nodes: [
                { id: "start:0", type: "start", label: "Start" },
                { id: "action:A", type: "action", label: "A" },
                { id: "action:B", type: "action", label: "B" },
                { id: "action:C", type: "action", label: "C" }
            ],
            edges: [
                { source: "start:0", target: "action:A", isRecursive: false },
                { source: "start:0", target: "action:B", isRecursive: false },
                { source: "action:B", target: "action:A", isRecursive: false },
                { source: "action:A", target: "action:C", isRecursive: false }
            ]
        };

        const layout = CallGraphLayout.compute(graph);
        const start = layout.positionedNodes.find(n => n.id === "start:0");
        const b = layout.positionedNodes.find(n => n.id === "action:B");
        const a = layout.positionedNodes.find(n => n.id === "action:A");
        const c = layout.positionedNodes.find(n => n.id === "action:C");

        expect(start.rank).toBe(0);
        expect(b.rank).toBe(1);
        expect(a.rank).toBe(2);
        expect(c.rank).toBe(3);

        expect(start.y).toBeLessThan(b.y);
        expect(b.y).toBeLessThan(a.y);
        expect(a.y).toBeLessThan(c.y);
    });

    test("exercises AMD define branch when define is available", () => {
        const origDefine = global.define;
        let registeredFactory;
        global.define = jest.fn(factory => {
            registeredFactory = factory;
        });
        global.define.amd = true;

        jest.isolateModules(() => {
            require("../CallGraphLayout.js");
        });

        expect(global.define).toHaveBeenCalled();
        if (registeredFactory) {
            const exported = registeredFactory();
            expect(exported.CallGraphLayout).toBeDefined();
        }
        global.define = origDefine;
    });

    test("tracks feedback edges by endpoint pair without colliding on '->action:' in action names", () => {
        const graph = {
            nodes: [
                { id: "start:0", type: "start", label: "Start" },
                { id: "action:A", type: "action", label: "A", isRecursive: true },
                {
                    id: "action:B->action:C",
                    type: "action",
                    label: "B->action:C",
                    isRecursive: true
                },
                {
                    id: "action:A->action:B",
                    type: "action",
                    label: "A->action:B",
                    isRecursive: false
                },
                { id: "action:C", type: "action", label: "C", isRecursive: false }
            ],
            edges: [
                { source: "start:0", target: "action:B->action:C", isRecursive: false },
                { source: "action:B->action:C", target: "action:A", isRecursive: true },
                { source: "action:A", target: "action:B->action:C", isRecursive: true },
                { source: "action:A->action:B", target: "action:C", isRecursive: false }
            ]
        };

        const layout = CallGraphLayout.compute(graph);
        const forwardSrc = layout.positionedNodes.find(n => n.id === "action:A->action:B");
        const forwardDst = layout.positionedNodes.find(n => n.id === "action:C");

        expect(forwardSrc.rank).toBeLessThan(forwardDst.rank);
        expect(forwardSrc.y).toBeLessThan(forwardDst.y);
    });

    test("handles deep chains iteratively without stack overflow", () => {
        const chainLength = 15000;
        const nodes = [];
        const edges = [];
        for (let i = 0; i < chainLength; i++) {
            nodes.push({ id: `action:n${i}`, type: "action", label: `n${i}` });
            if (i > 0) {
                edges.push({
                    source: `action:n${i - 1}`,
                    target: `action:n${i}`,
                    isRecursive: false
                });
            }
        }

        const layout = CallGraphLayout.compute({ nodes, edges });
        expect(layout.positionedNodes).toHaveLength(chainLength);
        expect(layout.positionedNodes[0].rank).toBe(0);
        expect(layout.positionedNodes[chainLength - 1].rank).toBe(chainLength - 1);
    });

    test("routes recursive back-edges around unrelated cards on intervening ranks", () => {
        const graph = {
            nodes: [
                { id: "action:A", type: "action", label: "A", isRecursive: true },
                { id: "action:B", type: "action", label: "B", isRecursive: true },
                { id: "action:D", type: "action", label: "D", isRecursive: false },
                { id: "action:C", type: "action", label: "C", isRecursive: true }
            ],
            edges: [
                { source: "action:A", target: "action:B", isRecursive: true },
                { source: "action:A", target: "action:D", isRecursive: false },
                { source: "action:B", target: "action:C", isRecursive: true },
                { source: "action:C", target: "action:A", isRecursive: true }
            ]
        };

        const parseSegments = d => {
            const tokens = d.match(/[MLC]|-?\d+(?:\.\d+)?/g) || [];
            const segments = [];
            let i = 0;
            let cx = 0;
            let cy = 0;
            while (i < tokens.length) {
                const cmd = tokens[i++];
                if (cmd === "M") {
                    cx = Number(tokens[i++]);
                    cy = Number(tokens[i++]);
                } else if (cmd === "L") {
                    const nx = Number(tokens[i++]);
                    const ny = Number(tokens[i++]);
                    segments.push({ type: "L", x0: cx, y0: cy, x1: nx, y1: ny });
                    cx = nx;
                    cy = ny;
                } else if (cmd === "C") {
                    const x1 = Number(tokens[i++]);
                    const y1 = Number(tokens[i++]);
                    const x2 = Number(tokens[i++]);
                    const y2 = Number(tokens[i++]);
                    const nx = Number(tokens[i++]);
                    const ny = Number(tokens[i++]);
                    segments.push({ type: "C", x0: cx, y0: cy, x1, y1, x2, y2, x3: nx, y3: ny });
                    cx = nx;
                    cy = ny;
                }
            }
            return segments;
        };

        const evalSegment = (seg, t) => {
            if (seg.type === "L") {
                return { x: seg.x0 + (seg.x1 - seg.x0) * t, y: seg.y0 + (seg.y1 - seg.y0) * t };
            }
            const u = 1 - t;
            return {
                x:
                    u * u * u * seg.x0 +
                    3 * u * u * t * seg.x1 +
                    3 * u * t * t * seg.x2 +
                    t * t * t * seg.x3,
                y:
                    u * u * u * seg.y0 +
                    3 * u * u * t * seg.y1 +
                    3 * u * t * t * seg.y2 +
                    t * t * t * seg.y3
            };
        };

        const lineIntersectsRect = (x0, y0, x1, y1, left, right, top, bottom) => {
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
        };

        const assertAvoidsCards = (pathD, cards, allowEndpointInterior = false) => {
            const segments = parseSegments(pathD);
            expect(segments.length).toBeGreaterThan(0);
            for (const card of cards) {
                const left = card.x - card.width / 2 + (allowEndpointInterior ? 1 : 0);
                const right = card.x + card.width / 2 - (allowEndpointInterior ? 1 : 0);
                const top = card.y - card.height / 2;
                const bottom = card.y + card.height / 2;

                const checkInterval = (seg, t0, t1, depth) => {
                    const p0 = evalSegment(seg, t0);
                    const p1 = evalSegment(seg, t1);
                    if (p0.y >= top && p0.y <= bottom && p0.x >= left && p0.x <= right) {
                        throw new Error(`Path intersects card ${card.id} at (${p0.x}, ${p0.y})`);
                    }
                    if (p1.y >= top && p1.y <= bottom && p1.x >= left && p1.x <= right) {
                        throw new Error(`Path intersects card ${card.id} at (${p1.x}, ${p1.y})`);
                    }
                    const minSegY = Math.min(seg.y0, seg.y1, seg.y2, seg.y3);
                    const maxSegY = Math.max(seg.y0, seg.y1, seg.y2, seg.y3);
                    if (maxSegY < top || minSegY > bottom) {
                        return;
                    }
                    const minLocalY = Math.min(p0.y, p1.y);
                    const maxLocalY = Math.max(p0.y, p1.y);
                    const spansGapOrOverlaps =
                        maxLocalY >= top && minLocalY <= bottom && Math.abs(p1.y - p0.y) > 2;
                    if (depth < 12 && (depth < 4 || spansGapOrOverlaps)) {
                        const mid = (t0 + t1) / 2;
                        checkInterval(seg, t0, mid, depth + 1);
                        checkInterval(seg, mid, t1, depth + 1);
                    }
                };

                for (const seg of segments) {
                    if (seg.type === "L") {
                        if (
                            lineIntersectsRect(
                                seg.x0,
                                seg.y0,
                                seg.x1,
                                seg.y1,
                                left,
                                right,
                                top,
                                bottom
                            )
                        ) {
                            throw new Error(`Line segment intersects card ${card.id}`);
                        }
                    } else {
                        checkInterval(seg, 0, 1, 0);
                    }
                }
            }
        };

        // Sanity regression: horizontal line crossing a card between samples throws, control line above passes
        const testCard = { id: "card:H", x: 100, y: 0, width: 140, height: 44 };
        expect(() => assertAvoidsCards("M 0 0 L 3200 0", [testCard])).toThrow(
            "Line segment intersects card card:H"
        );
        expect(() => assertAvoidsCards("M 0 -50 L 3200 -50", [testCard])).not.toThrow();

        const layout = CallGraphLayout.compute(graph);
        const backEdge = layout.routedEdges.find(
            e => e.source === "action:C" && e.target === "action:A"
        );
        expect(backEdge).toBeDefined();
        const cardB = layout.positionedNodes.find(n => n.id === "action:B");
        const cardD = layout.positionedNodes.find(n => n.id === "action:D");
        assertAvoidsCards(backEdge.pathD, [cardB, cardD]);

        // 1. Long back-edge (801-Action ring crossing near t=0.98) stays outside wide rank-1 card
        const longNodes = [];
        const longEdges = [];
        for (let i = 0; i < 801; i++) {
            longNodes.push({
                id: `action:r${i}`,
                type: "action",
                label: i === 1 ? "very_wide_intermediate_action_card_label" : `r${i}`,
                rank: i,
                width: i === 1 ? 220 : 140,
                isRecursive: true
            });
            if (i < 800) {
                longEdges.push({
                    source: `action:r${i}`,
                    target: `action:r${i + 1}`,
                    isRecursive: true
                });
            }
        }
        longEdges.push({ source: "action:r800", target: "action:r0", isRecursive: true });
        const longLayout = CallGraphLayout.compute(
            { nodes: longNodes, edges: longEdges },
            { assignRanks: false }
        );
        const longBack = longLayout.routedEdges.find(
            e => e.source === "action:r800" && e.target === "action:r0"
        );
        const wideRank1Card = longLayout.positionedNodes.find(n => n.id === "action:r1");
        expect(wideRank1Card.width).toBe(220);
        assertAvoidsCards(longBack.pathD, [wideRank1Card]);

        // 1b. Endpoint card re-entry rejection: A calls B,C,D,E and B calls A
        const fanOutGraph = {
            nodes: [
                { id: "action:A", type: "action", label: "A", rank: 0, isRecursive: true },
                { id: "action:B", type: "action", label: "B", rank: 1, isRecursive: true },
                { id: "action:C", type: "action", label: "C", rank: 1, isRecursive: false },
                { id: "action:D", type: "action", label: "D", rank: 1, isRecursive: false },
                { id: "action:E", type: "action", label: "E", rank: 1, isRecursive: false }
            ],
            edges: [
                { source: "action:A", target: "action:B", isRecursive: true },
                { source: "action:A", target: "action:C", isRecursive: false },
                { source: "action:A", target: "action:D", isRecursive: false },
                { source: "action:A", target: "action:E", isRecursive: false },
                { source: "action:B", target: "action:A", isRecursive: true }
            ]
        };
        const fanOutLayout = CallGraphLayout.compute(fanOutGraph, { assignRanks: false });
        const fanOutBack = fanOutLayout.routedEdges.find(
            e => e.source === "action:B" && e.target === "action:A"
        );
        assertAvoidsCards(fanOutBack.pathD, fanOutLayout.positionedNodes, true);

        // 2. Endpoint-rank neighbors on both source and target ranks (F -> D across A..I grid)
        const gridGraph = {
            nodes: [
                { id: "action:A", type: "action", label: "A", rank: 0 },
                { id: "action:D", type: "action", label: "D", rank: 0, isRecursive: true },
                { id: "action:G", type: "action", label: "G", rank: 0 },
                { id: "action:B", type: "action", label: "B", rank: 1 },
                { id: "action:E", type: "action", label: "E", rank: 1, isRecursive: true },
                { id: "action:H", type: "action", label: "H", rank: 1 },
                { id: "action:C", type: "action", label: "C", rank: 2 },
                { id: "action:F", type: "action", label: "F", rank: 2, isRecursive: true },
                { id: "action:I", type: "action", label: "I", rank: 2 }
            ],
            edges: [
                { source: "action:A", target: "action:B", isRecursive: false },
                { source: "action:B", target: "action:C", isRecursive: false },
                { source: "action:D", target: "action:E", isRecursive: true },
                { source: "action:E", target: "action:F", isRecursive: true },
                { source: "action:F", target: "action:D", isRecursive: true },
                { source: "action:G", target: "action:H", isRecursive: false },
                { source: "action:H", target: "action:I", isRecursive: false }
            ]
        };
        const gridLayout = CallGraphLayout.compute(gridGraph, { assignRanks: false });
        const gridBack = gridLayout.routedEdges.find(
            e => e.source === "action:F" && e.target === "action:D"
        );
        const nonEndpointCards = gridLayout.positionedNodes.filter(
            n => n.id !== "action:F" && n.id !== "action:D"
        );
        assertAvoidsCards(gridBack.pathD, nonEndpointCards);

        // 3. One-sided obstruction switches to clear simple side corridor
        const oneSidedGraph = {
            nodes: [
                { id: "action:A", type: "action", label: "A", rank: 0, isRecursive: true },
                { id: "action:Z", type: "action", label: "Z", rank: 0, isRecursive: false },
                { id: "action:mid", type: "action", label: "mid", rank: 1, isRecursive: true },
                { id: "action:C", type: "action", label: "C", rank: 2, isRecursive: true },
                { id: "action:W", type: "action", label: "W", rank: 2, isRecursive: false }
            ],
            edges: [{ source: "action:C", target: "action:A", isRecursive: true }]
        };
        const oneSidedLayout = CallGraphLayout.compute(oneSidedGraph, { assignRanks: false });
        const oneSidedEdge = oneSidedLayout.routedEdges[0];
        const aNode1 = oneSidedLayout.positionedNodes.find(n => n.id === "action:A");
        expect(oneSidedEdge.pathD).toContain(` ${aNode1.x - aNode1.width / 2} ${aNode1.y}`);

        // 4. Asymmetric two-sided obstruction picks the side with smaller excursion
        const asymmetricGraph = {
            nodes: [
                { id: "action:A", type: "action", label: "A", rank: 0, isRecursive: true },
                { id: "action:Z0", type: "action", label: "Z0", rank: 0, isRecursive: false },
                { id: "action:B", type: "action", label: "B", rank: 1, isRecursive: false },
                { id: "action:D", type: "action", label: "D", rank: 1, isRecursive: false },
                { id: "action:E", type: "action", label: "E", rank: 1, isRecursive: false },
                { id: "action:C", type: "action", label: "C", rank: 2, isRecursive: true },
                { id: "action:Z2", type: "action", label: "Z2", rank: 2, isRecursive: false }
            ],
            edges: [{ source: "action:C", target: "action:A", isRecursive: true }]
        };
        const asymLayout = CallGraphLayout.compute(asymmetricGraph, { assignRanks: false });
        const asymEdge = asymLayout.routedEdges[0];
        const cardAAsym = asymLayout.positionedNodes.find(n => n.id === "action:A");
        expect(asymEdge.pathD).toContain(` ${cardAAsym.x - cardAAsym.width / 2} ${cardAAsym.y}`);

        // 5. Compact rankGap clamps outside-lane cornerR so vertical lane segments never invert
        const compactGridLayout = CallGraphLayout.compute(gridGraph, {
            assignRanks: false,
            rankGap: 20
        });
        const compactBack = compactGridLayout.routedEdges.find(
            e => e.source === "action:F" && e.target === "action:D"
        );
        const compactNonEndpoint = compactGridLayout.positionedNodes.filter(
            n => n.id !== "action:F" && n.id !== "action:D"
        );
        assertAvoidsCards(compactBack.pathD, compactNonEndpoint);
        const compactVerticals = parseSegments(compactBack.pathD).filter(
            seg => seg.type === "L" && seg.x0 === seg.x1
        );
        expect(compactVerticals.length).toBeGreaterThan(0);
        compactVerticals.forEach(seg => expect(seg.y1).toBeLessThanOrEqual(seg.y0));

        // 6. Direct _cubicHitsCard and _lineIntersectsRect checks (interior, corner miss, all clip directions)
        const wideCard = { x: 200, y: 100, width: 160, height: 44 };
        // Control points entirely inside expanded card rect -> immediate interior hit
        expect(
            CallGraphLayout._cubicHitsCard(180, 90, 190, 95, 210, 105, 220, 110, wideCard, false, 6)
        ).toBe(true);
        // Curve whose control-point bbox overlaps card corner without curve entering card -> leaf miss
        expect(
            CallGraphLayout._cubicHitsCard(
                113.5,
                128.5,
                113.5,
                128,
                114.2,
                128,
                114.2,
                128.5,
                wideCard,
                false,
                6
            )
        ).toBe(false);
        expect(CallGraphLayout._lineIntersectsRect(150, 100, 350, 100, 120, 280, 78, 122)).toBe(
            true
        );
        expect(CallGraphLayout._lineIntersectsRect(100, 50, 200, 150, 180, 280, 78, 122)).toBe(
            false
        );
        expect(CallGraphLayout._lineIntersectsRect(200, 150, 200, 130, 120, 280, 78, 122)).toBe(
            false
        );
        expect(CallGraphLayout._lineIntersectsRect(50, 100, 100, 100, 120, 280, 78, 122)).toBe(
            false
        );
    });
});
