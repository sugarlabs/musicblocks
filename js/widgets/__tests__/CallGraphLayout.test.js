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

        const layout = CallGraphLayout.compute(graph);
        const backEdge = layout.routedEdges.find(
            e => e.source === "action:C" && e.target === "action:A"
        );
        expect(backEdge).toBeDefined();

        const match = backEdge.pathD.match(
            /^M (-?\d+) (-?\d+) C (-?\d+) (-?\d+), (-?\d+) (-?\d+), (-?\d+) (-?\d+)$/
        );
        expect(match).not.toBeNull();
        const [, sx, , c1x, , c2x, , tx] = match.map(Number);

        // Evaluate cubic Bezier X(0.5) at midpoint rank (where B and D sit)
        const midX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
        const cardB = layout.positionedNodes.find(n => n.id === "action:B");
        const cardD = layout.positionedNodes.find(n => n.id === "action:D");

        for (const card of [cardB, cardD]) {
            const left = card.x - card.width / 2;
            const right = card.x + card.width / 2;
            expect(midX < left || midX > right).toBe(true);
        }

        // One-sided obstruction: rank 1 has single card "midRight" slightly right of src/tgt (which share left alignment via sibling ranks)
        // Here C (x=-100, rank 2) -> A (x=-100, rank 0) prefers right, sees obstacle slightly right, switches to clear left corridor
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

        // Asymmetric two-sided obstruction picks the side with smaller excursion
        // A and C sit left of center (paired with Z0/Z2) while rank 1 spans 3 cards (B, D, E),
        // obstructing both sides with a much shorter detour on the left.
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
    });
});
