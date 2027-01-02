/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const ProtoBlock = require("../protoblocks");
global.createjs = {
    Container: jest.fn(() => {
        let child;
        return {
            addChild: jest.fn(item => {
                child = item;
            }),
            getBounds: jest.fn(() => {
                if (!child?.text) {
                    return null;
                }

                return {
                    width: child.text === "Example Label" ? 50 : child.text.length * 5
                };
            })
        };
    }),
    Text: jest.fn((text, font, color) => ({ text, font, color }))
};

let lastMockSvgInstance;
let mockSvgDocks = [[0, 0]];
global.SVG = jest.fn(() => {
    lastMockSvgInstance = {
        setScale: jest.fn(),
        setTab: jest.fn(),
        setSlot: jest.fn(),
        setInnies: jest.fn(),
        setOutie: jest.fn(),
        setFontSize: jest.fn(),
        setExpand: jest.fn(),
        setCap: jest.fn(),
        setTail: jest.fn(),
        setClampSlots: jest.fn(),
        setClampCount: jest.fn(),
        setBoolean: jest.fn(),
        setLabelOffset: jest.fn(),
        twoArgBlock: jest.fn(() => "<svg></svg>"),
        basicClamp: jest.fn(() => "<svg></svg>"),
        argClamp: jest.fn(() => "<svg></svg>"),
        doubleClamp: jest.fn(() => "<svg></svg>"),
        booleanBlock: jest.fn(() => "<svg></svg>"),
        booleanCompare: jest.fn(() => "<svg></svg>"),
        booleanNot: jest.fn(() => "<svg></svg>"),
        booleanAndOr: jest.fn(() => "<svg></svg>"),
        basicBlock: jest.fn(() => "<svg></svg>"),
        docks: [...mockSvgDocks],
        getWidth: jest.fn(() => 100),
        getHeight: jest.fn(() => 50)
    };
    return lastMockSvgInstance;
});

global.DEFAULTBLOCKSCALE = 1.0;
global.STANDARDBLOCKHEIGHT = 20;

describe("ProtoBlock", () => {
    let block;
    beforeEach(() => {
        mockSvgDocks = [[0, 0]];
        block = new ProtoBlock("TestBlock");
    });

    test("should initialize with default properties", () => {
        expect(block.name).toBe("TestBlock");
        expect(block.palette).toBeNull();
        expect(block.style).toBeNull();
        expect(block.generator).toBeNull();
        expect(block.expandable).toBe(false);
        expect(block.args).toBe(0);
        expect(block.defaults).toEqual([]);
        expect(block.capabilities).toEqual({});
    });

    test("adjustWidthToLabel should set textWidth and extraWidth", () => {
        block.staticLabels.push("Example Label");
        block.adjustWidthToLabel();
        expect(block.textWidth).toBe(50);
        expect(block.extraWidth).toBeGreaterThan(0);
    });

    test("adjustWidthToLabel should account for long argument labels", () => {
        block.staticLabels = ["note"];
        block.fontSize = 30;

        block.adjustWidthToLabel();
        const nameOnlyWidth = block.extraWidth;

        block.extraWidth = 0;
        block.staticLabels = ["note", "a very long translated argument label"];

        block.adjustWidthToLabel();

        expect(block.extraWidth).toBeGreaterThan(nameOnlyWidth);
    });

    test("FlowClampBlock should handle empty flow labels when measuring width", () => {
        const clamp = new ProtoBlock.FlowClampBlock("note");

        clamp.formBlock({
            name: "note",
            args: 1,
            argLabels: ["value"],
            flows: {
                type: "flow",
                labels: [""]
            }
        });

        clamp.fontSize = 30;
        clamp.extraWidth = 0;

        expect(clamp.staticLabels).toEqual(["note", "value", ""]);
        expect(() => clamp.adjustWidthToLabel()).not.toThrow();
        expect(Number.isFinite(clamp.extraWidth)).toBe(true);
        expect(clamp.extraWidth).toBeGreaterThan(0);
    });

    test("zeroArgBlock should set correct properties", () => {
        block.zeroArgBlock();
        expect(block.args).toBe(0);
        expect(block.dockTypes).toEqual(["out", "in"]);
        expect(typeof block.generator).toBe("function");
    });

    test("zeroArgBlockGenerator should return SVG details", () => {
        block.zeroArgBlock();
        const result = block.generator();
        expect(result).toEqual(["<svg></svg>", [[0, 0]], 100, 50, 50]);
    });

    test("oneArgBlock should set correct properties", () => {
        block.oneArgBlock();
        expect(block.args).toBe(1);
        expect(block.dockTypes).toEqual(["out", "numberin", "in"]);
    });

    test("twoArgBlock should configure expandable block", () => {
        block.twoArgBlock();
        expect(block.expandable).toBe(true);
        expect(block.args).toBe(2);
        expect(block.dockTypes).toContain("numberin");
    });

    test("hiddenBlockFlow should set generator correctly", () => {
        block.hiddenBlockFlow();
        expect(block.size).toBe(0);
        expect(block.dockTypes).toContain("in");
    });

    test("booleanZeroArgBlock should configure boolean output", () => {
        block.booleanZeroArgBlock();
        expect(block.dockTypes).toContain("booleanout");
    });

    test("parameterBlock should set up a value output block", () => {
        block.parameterBlock();
        expect(block.dockTypes).toContain("numberout");
        expect(block.parameter).toBe(true);
    });

    test("capability helpers should store and read flags", () => {
        block.setCapability("collapsible");
        block.setCapabilities({
            specialInput: true,
            noHit: false
        });

        expect(block.hasCapability("collapsible")).toBe(true);
        expect(block.getCapability("specialInput")).toBe(true);
        expect(block.hasCapability("noHit")).toBe(false);
        expect(block.getCapability("missing")).toBeUndefined();
    });
});

// ---------------------------------------------------------------------------
// Block shape definitions
//
// Each of these configures the geometry that every block of that shape
// inherits: how many arguments it takes, the sequence of dock types that
// decides what can connect where, whether it stretches, and which generator
// draws it. The values are asserted exactly, because a wrong dock type is the
// difference between a block that accepts a number and one that accepts a
// whole stack.
// ---------------------------------------------------------------------------

describe("ProtoBlock shape definitions", () => {
    let pb;

    beforeEach(() => {
        pb = new ProtoBlock("shape");
        pb.staticLabels = ["label"];
    });

    describe("blocks with no arguments", () => {
        it("hiddenBlockNoFlow takes up no space and cannot be followed", () => {
            pb.hiddenBlockNoFlow();

            expect(pb.args).toBe(0);
            expect(pb.size).toBe(0);
            expect(pb.dockTypes).toEqual(["out", "unavailable"]);
            expect(pb.generator).toBe(pb.hiddenBlockFlowGenerator);
        });

        it("basicBlockNoFlow accepts a parent but nothing after it", () => {
            pb.basicBlockNoFlow();

            expect(pb.args).toBe(0);
            expect(pb.dockTypes).toEqual(["out", "unavailable"]);
            expect(pb.generator).toBe(pb.basicBlockNoFlowGenerator);
        });

        it("basicBlockCollapsed accepts nothing on either end", () => {
            pb.basicBlockCollapsed();

            expect(pb.args).toBe(0);
            expect(pb.dockTypes).toEqual(["unavailable", "unavailable"]);
            expect(pb.generator).toBe(pb.basicBlockCollapsedGenerator);
        });
    });

    describe("blocks with arguments", () => {
        it("oneBooleanArgBlock takes a boolean rather than a number", () => {
            pb.oneBooleanArgBlock();

            expect(pb.args).toBe(1);
            expect(pb.size).toBe(1);
            expect(pb.dockTypes).toEqual(["out", "booleanin", "in"]);
            expect(pb.generator).toBe(pb.oneBooleanArgBlockGenerator);
        });

        it("threeArgBlock stretches and takes three numbers", () => {
            pb.threeArgBlock();

            expect(pb.args).toBe(3);
            expect(pb.size).toBe(3);
            expect(pb.style).toBe("twoarg");
            expect(pb.expandable).toBe(true);
            expect(pb.dockTypes).toEqual(["out", "numberin", "numberin", "numberin", "in"]);
        });

        it("fourArgBlock takes four numbers and is one size larger", () => {
            pb.fourArgBlock();

            expect(pb.args).toBe(4);
            expect(pb.size).toBe(4);
            expect(pb.style).toBe("twoarg");
            expect(pb.expandable).toBe(true);
            expect(pb.dockTypes).toEqual([
                "out",
                "numberin",
                "numberin",
                "numberin",
                "numberin",
                "in"
            ]);
        });
    });

    // The math blocks report a value rather than passing flow along, so they
    // open with "numberout" and never carry an "in" dock.
    describe("math blocks", () => {
        it("oneArgMathBlock reports a value and is not expandable", () => {
            pb.oneArgMathBlock();

            expect(pb.args).toBe(1);
            expect(pb.size).toBe(1);
            expect(pb.style).toBe("arg");
            expect(pb.parameter).toBe(true);
            expect(pb.dockTypes).toEqual(["numberout", "numberin"]);
        });

        it.each([
            ["twoArgMathBlock", 2],
            ["threeArgMathBlock", 3],
            ["fourArgMathBlock", 4]
        ])("%s takes %i numbers and stretches", (method, count) => {
            pb[method]();

            expect(pb.args).toBe(count);
            expect(pb.size).toBe(count);
            expect(pb.style).toBe("arg");
            expect(pb.parameter).toBe(true);
            expect(pb.expandable).toBe(true);
            expect(pb.dockTypes).toEqual(["numberout", ...Array(count).fill("numberin")]);
        });

        it("every math block reports out and never accepts flow", () => {
            for (const method of [
                "oneArgMathBlock",
                "twoArgMathBlock",
                "threeArgMathBlock",
                "fourArgMathBlock"
            ]) {
                const block = new ProtoBlock(method);
                block[method]();

                expect(block.dockTypes[0]).toBe("numberout");
                expect(block.dockTypes).not.toContain("in");
                expect(block.dockTypes).not.toContain("out");
            }
        });
    });

    describe("value and media blocks", () => {
        it("valueBlock reports a number and takes no arguments", () => {
            pb.valueBlock();

            expect(pb.style).toBe("value");
            expect(pb.size).toBe(1);
            expect(pb.args).toBe(0);
            expect(pb.dockTypes).toEqual(["numberout"]);
            expect(pb.generator).toBe(pb.valueBlockGenerator);
        });

        it("mediaBlock reports media and is twice the height", () => {
            pb.mediaBlock();

            expect(pb.style).toBe("value");
            expect(pb.size).toBe(2);
            expect(pb.args).toBe(0);
            expect(pb.dockTypes).toEqual(["mediaout"]);
            expect(pb.generator).toBe(pb.mediaBlockGenerator);
        });
    });

    // Clamps wrap a stack of other blocks, so they always carry a second "in"
    // dock for the contained stack on top of their own connections.
    describe("clamp blocks", () => {
        it("stackClampZeroArgBlock is detached at both ends and holds a stack", () => {
            pb.stackClampZeroArgBlock();

            expect(pb.style).toBe("clamp");
            expect(pb.expandable).toBe(true);
            expect(pb.size).toBe(3);
            expect(pb.args).toBe(1);
            expect(pb.dockTypes).toEqual(["unavailable", "in", "unavailable"]);
        });

        it("flowClampBlock connects to a parent and holds a stack", () => {
            pb.flowClampBlock();

            expect(pb.style).toBe("clamp");
            expect(pb.expandable).toBe(true);
            expect(pb.size).toBe(2);
            expect(pb.args).toBe(1);
            expect(pb.dockTypes).toEqual(["out", "in", "in"]);
        });

        it("flowClampOneArgBlock adds a number slot before the clamp", () => {
            pb.flowClampOneArgBlock();

            expect(pb.size).toBe(2);
            expect(pb.args).toBe(2);
            expect(pb.dockTypes).toEqual(["out", "numberin", "in", "in"]);
        });

        it("flowClampTwoArgBlock adds two number slots before the clamp", () => {
            pb.flowClampTwoArgBlock();

            expect(pb.size).toBe(3);
            expect(pb.args).toBe(3);
            expect(pb.dockTypes).toEqual(["out", "numberin", "numberin", "in", "in"]);
        });

        it("every flow clamp ends with two in docks, its own and the clamp's", () => {
            for (const method of [
                "flowClampBlock",
                "flowClampOneArgBlock",
                "flowClampTwoArgBlock"
            ]) {
                const block = new ProtoBlock(method);
                block[method]();

                expect(block.style).toBe("clamp");
                expect(block.expandable).toBe(true);
                expect(block.dockTypes[0]).toBe("out");
                expect(block.dockTypes.slice(-2)).toEqual(["in", "in"]);
            }
        });
    });

    // Arg clamps hold a stack but report a value, so they take a text name
    // first and then an "anyin" for the contained stack.
    describe("argument clamp blocks", () => {
        it("argClampOneArgBlock connects to flow and names its clamp", () => {
            pb.argClampOneArgBlock();

            expect(pb.style).toBe("argclamp");
            expect(pb.expandable).toBe(true);
            expect(pb.size).toBe(3);
            expect(pb.args).toBe(2);
            expect(pb.dockTypes).toEqual(["out", "textin", "anyin", "in"]);
        });

        it("argClampOneArgMathBlock reports a value instead of carrying flow", () => {
            pb.argClampOneArgMathBlock();

            expect(pb.style).toBe("argclamparg");
            expect(pb.size).toBe(3);
            expect(pb.args).toBe(2);
            expect(pb.dockTypes).toEqual(["anyout", "textin", "anyin"]);
            expect(pb.dockTypes).not.toContain("out");
        });
    });

    // A shape method is only half the definition. The other half is the
    // generator it installs, which is what actually draws the block.
    describe("generator wiring", () => {
        it.each([
            ["basicBlockNoFlow", "basicBlockNoFlowGenerator"],
            ["basicBlockCollapsed", "basicBlockCollapsedGenerator"],
            ["oneBooleanArgBlock", "oneBooleanArgBlockGenerator"],
            ["threeArgBlock", "threeArgBlockGenerator"],
            ["fourArgBlock", "fourArgBlockGenerator"],
            ["oneArgMathBlock", "oneArgMathBlockGenerator"],
            ["twoArgMathBlock", "twoArgMathBlockGenerator"],
            ["threeArgMathBlock", "threeArgMathBlockGenerator"],
            ["fourArgMathBlock", "fourArgMathBlockGenerator"],
            ["valueBlock", "valueBlockGenerator"],
            ["mediaBlock", "mediaBlockGenerator"],
            ["stackClampZeroArgBlock", "stackClampZeroArgBlockGenerator"],
            ["flowClampBlock", "flowClampBlockGenerator"],
            ["flowClampOneArgBlock", "flowClampOneArgBlockGenerator"],
            ["flowClampTwoArgBlock", "flowClampTwoArgBlockGenerator"],
            ["argClampOneArgBlock", "argClampOneArgBlockGenerator"],
            ["argClampOneArgMathBlock", "argClampOneArgMathBlockGenerator"]
        ])("%s installs %s", (method, generator) => {
            const block = new ProtoBlock(method);
            block.staticLabels = ["label"];
            block[method]();

            expect(block.generator).toBe(block[generator]);
        });
    });

    describe("dock count matches the declared argument count", () => {
        // A block that declares three arguments but only offers two input
        // docks would silently drop the third, so the two are checked against
        // each other rather than asserted independently.
        it.each([
            ["oneBooleanArgBlock", 1],
            ["threeArgBlock", 3],
            ["fourArgBlock", 4],
            ["oneArgMathBlock", 1],
            ["twoArgMathBlock", 2],
            ["threeArgMathBlock", 3],
            ["fourArgMathBlock", 4]
        ])("%s offers %i input docks", (method, expected) => {
            const block = new ProtoBlock(method);
            block[method]();

            const inputDocks = block.dockTypes.filter(d => /in$/.test(d) && d !== "in");

            expect(inputDocks).toHaveLength(expected);
            expect(block.args).toBe(expected);
        });
    });
});

// ---------------------------------------------------------------------------
// Generators
//
// The shape method is only half a block definition. The generator is what
// actually draws it, and the clamp generators branch on how many slots the
// caller asks for. The suite above pins the geometry; this one pins the
// drawing calls that geometry turns into.
// ---------------------------------------------------------------------------

describe("ProtoBlock generators", () => {
    let svgCalls;
    let originalSVG;

    // The renderer hands its docks and dimensions straight back to the caller,
    // so the stub's geometry is named once here and asserted against by name.
    const STUB_DOCKS = [
        [0, 0],
        [10, 20],
        [10, 40],
        [10, 60],
        [10, 80]
    ];
    const STUB_WIDTH = 120;
    const STUB_HEIGHT = 60;

    // The shared SVG stub at the top of this file covers the simpler blocks.
    // Clamp and boolean generators reach for more of the drawing API, so this
    // records every call and returns predictable geometry.
    beforeEach(() => {
        svgCalls = [];
        originalSVG = global.SVG;
        const record = name => jest.fn((...args) => svgCalls.push([name, ...args]));
        global.SVG = jest.fn(() => ({
            setScale: record("setScale"),
            setTab: record("setTab"),
            setSlot: record("setSlot"),
            setCap: record("setCap"),
            setTail: record("setTail"),
            setInnies: record("setInnies"),
            setOutie: record("setOutie"),
            setBoolean: record("setBoolean"),
            setFontSize: record("setFontSize"),
            setExpand: record("setExpand"),
            setLabelOffset: record("setLabelOffset"),
            setClampSlots: record("setClampSlots"),
            setClampCount: record("setClampCount"),
            basicBlock: jest.fn(() => "<svg>basic</svg>"),
            basicBox: jest.fn(() => "<svg>box</svg>"),
            basicClamp: jest.fn(() => "<svg>clamp</svg>"),
            argClamp: jest.fn(() => "<svg>argclamp</svg>"),
            booleanNot: jest.fn(() => "<svg>not</svg>"),
            booleanAndOr: jest.fn(() => "<svg>andor</svg>"),
            booleanCompare: jest.fn(() => "<svg>compare</svg>"),
            // Wide enough for every generator here. The two-argument clamp
            // reads docks[3] for its clamp offset, so a shorter list throws.
            // Copied per instance so one test cannot mutate another's docks.
            docks: STUB_DOCKS.map(dock => [...dock]),
            getWidth: jest.fn(() => STUB_WIDTH),
            getHeight: jest.fn(() => STUB_HEIGHT)
        }));
    });

    afterEach(() => {
        global.SVG = originalSVG;
    });

    const callsTo = name => svgCalls.filter(c => c[0] === name);

    const build = method => {
        const block = new ProtoBlock(method);
        block.staticLabels = ["label"];
        block[method]();
        return block;
    };

    describe("clamp slot handling", () => {
        it.each([
            "flowClampBlockGenerator",
            "flowClampOneArgBlockGenerator",
            "flowClampTwoArgBlockGenerator",
            "stackClampZeroArgBlockGenerator"
        ])("%s defaults to a single slot when none is given", generator => {
            const shape = generator.replace("Generator", "");
            const block = build(shape);

            block.generator();

            expect(callsTo("setClampSlots")).toContainEqual(["setClampSlots", 0, 1]);
        });

        it.each([
            ["flowClampBlockGenerator", 3],
            ["flowClampOneArgBlockGenerator", 5],
            ["flowClampTwoArgBlockGenerator", 2],
            ["stackClampZeroArgBlockGenerator", 4]
        ])("%s honours an explicit slot count of %i", (generator, slots) => {
            const shape = generator.replace("Generator", "");
            const block = build(shape);

            block.generator(slots);

            expect(callsTo("setClampSlots")).toContainEqual(["setClampSlots", 0, slots]);
        });
    });

    describe("font size", () => {
        it("is left to the default when the block sets none", () => {
            const block = build("flowClampBlock");

            block.generator();

            expect(callsTo("setFontSize")).toHaveLength(0);
        });

        it("is applied when the block sets one", () => {
            const block = build("flowClampBlock");
            block.fontsize = 14;

            block.generator();

            expect(callsTo("setFontSize")).toContainEqual(["setFontSize", 14]);
        });
    });

    describe("returned artwork", () => {
        it("clamp generators return the clamp artwork with docks and size", () => {
            const block = build("flowClampBlock");

            const [artwork, docks, width, height] = block.generator();

            expect(artwork).toBe("<svg>clamp</svg>");
            expect(docks).toEqual(STUB_DOCKS);
            expect(width).toBe(STUB_WIDTH);
            expect(height).toBe(STUB_HEIGHT);
        });

        it("argument clamp generators return the arg clamp artwork", () => {
            const block = build("argClampOneArgBlock");

            const [artwork] = block.generator();

            expect(artwork).toBe("<svg>argclamp</svg>");
        });

        // Each shape is pinned to the primitive that draws it and to the calls
        // that separate it from its neighbours, so a shape wired to the wrong
        // generator cannot pass. Innies are the argument slots along the left
        // edge, an outie is the plug a reporter hands its value back through,
        // and the tab and slot are the connections a block that carries flow
        // makes above and below itself.
        const SHAPES = [
            {
                shape: "threeArgBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setTab", true],
                    ["setSlot", true],
                    ["setInnies", [true, true, true]],
                    ["setExpand", 30, 0, 0, 0]
                ]
            },
            {
                shape: "fourArgBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setTab", true],
                    ["setSlot", true],
                    ["setInnies", [true, true, true, true]]
                ]
            },
            {
                shape: "oneBooleanArgBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setBoolean", true],
                    ["setClampCount", 0]
                ]
            },
            {
                shape: "oneArgMathBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setSlot", false],
                    ["setTab", false],
                    ["setOutie", true],
                    ["setInnies", [true]]
                ]
            },
            {
                shape: "twoArgMathBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setOutie", true],
                    ["setInnies", [true, true]]
                ]
            },
            {
                shape: "threeArgMathBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setOutie", true],
                    ["setInnies", [true, true, true]]
                ]
            },
            {
                shape: "fourArgMathBlock",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setOutie", true],
                    ["setInnies", [true, true, true, true]]
                ]
            },
            {
                shape: "valueBlock",
                artwork: "<svg>box</svg>",
                calls: [
                    ["setOutie", true],
                    ["setExpand", 60, 0, 0, 0]
                ]
            },
            {
                // The one shape that opens vertically, by the 23 it expands by.
                shape: "mediaBlock",
                artwork: "<svg>box</svg>",
                calls: [
                    ["setOutie", true],
                    ["setExpand", 60, 23, 0, 0]
                ]
            },
            {
                shape: "basicBlockNoFlow",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setSlot", true],
                    ["setTail", true]
                ]
            },
            {
                shape: "basicBlockCollapsed",
                artwork: "<svg>basic</svg>",
                calls: [
                    ["setCap", true],
                    ["setTail", true]
                ]
            }
        ];

        it.each(SHAPES)("$shape draws $artwork", ({ shape, artwork, calls }) => {
            const block = build(shape);

            const [drawn, docks, width, height] = block.generator();

            expect(drawn).toBe(artwork);
            expect(docks).toEqual(STUB_DOCKS);
            expect(width).toBe(STUB_WIDTH);
            expect(height).toBe(STUB_HEIGHT);
            for (const call of calls) {
                expect(svgCalls).toContainEqual(call);
            }
        });

        it("no two shapes issue the same set of drawing calls", () => {
            const signatures = SHAPES.map(({ shape }) => {
                svgCalls = [];
                build(shape).generator();
                return JSON.stringify(svgCalls);
            });

            expect(new Set(signatures).size).toBe(SHAPES.length);
        });
    });

    describe("scale is always applied first", () => {
        it.each(["flowClampBlock", "threeArgBlock", "valueBlock", "argClampOneArgBlock"])(
            "%s passes its scale to the renderer",
            shape => {
                const block = build(shape);
                block.scale = 2.5;

                block.generator();

                // Asserted by position, not by presence. Scale has to be set
                // before any geometry call, because the renderer multiplies
                // the geometry it is given by whatever scale it holds.
                expect(svgCalls[0]).toEqual(["setScale", 2.5]);
                expect(callsTo("setScale")).toHaveLength(1);
            }
        );
    });
});

// ---------------------------------------------------------------------------
// Boolean shapes
//
// Boolean blocks report through a booleanout dock rather than a numberout one,
// and which of them take boolean inputs decides what can be plugged in. A
// numberin where a booleanin belongs lets a number dock into a logic block.
// ---------------------------------------------------------------------------

describe("ProtoBlock boolean shape definitions", () => {
    it.each([
        ["booleanOneArgBlock", 1, ["booleanout", "textin"], 2, false],
        ["booleanOneBooleanArgBlock", 1, ["booleanout", "booleanin"], 2, false],
        ["booleanTwoBooleanArgBlock", 2, ["booleanout", "booleanin", "booleanin"], 3, false],
        ["booleanTwoArgBlock", 2, ["booleanout", "numberin", "numberin"], 2, true]
    ])("%s", (method, args, dockTypes, size, expandable) => {
        const block = new ProtoBlock(method);
        block[method]();

        expect(block.style).toBe("arg");
        expect(block.args).toBe(args);
        expect(block.dockTypes).toEqual(dockTypes);
        expect(block.size).toBe(size);
        expect(block.expandable).toBe(expandable);
        // Every boolean shape reports a value, so all four are parameters.
        expect(block.parameter).toBe(true);
        expect(typeof block.generator).toBe("function");
    });

    it("reports through booleanout, never numberout", () => {
        for (const method of [
            "booleanOneArgBlock",
            "booleanOneBooleanArgBlock",
            "booleanTwoBooleanArgBlock",
            "booleanTwoArgBlock"
        ]) {
            const block = new ProtoBlock(method);
            block[method]();
            expect(block.dockTypes[0]).toBe("booleanout");
            expect(block.dockTypes).not.toContain("numberout");
        }
    });
});

// ---------------------------------------------------------------------------
// BaseBlock
//
// formBlock is the declarative half of the block API: js/blocks/*.js hand it a
// style object and it works out the visual style, the dock sequence and the
// arg and size arithmetic. Everything below pins that translation.
// ---------------------------------------------------------------------------

describe("BaseBlock small mutators", () => {
    let block;
    beforeEach(() => {
        block = new ProtoBlock.BaseBlock("Original");
    });

    it("stores a help string", () => {
        block.setHelpString(["text", "image", "label"]);
        expect(block.helpString).toEqual(["text", "image", "label"]);
    });

    it("stores a macro function", () => {
        const macro = jest.fn();
        block.makeMacro(macro);
        expect(block.macroFunc).toBe(macro);
    });

    it("renames the block", () => {
        block.changeName("Renamed");
        expect(block.name).toBe("Renamed");
    });

    it("flags beginner mode both ways", () => {
        expect(block.beginnerModeBlock).toBe(false);
        block.beginnerBlock(true);
        expect(block.beginnerModeBlock).toBe(true);
        block.beginnerBlock(false);
        expect(block.beginnerModeBlock).toBe(false);
    });

    it("replaces one dock without disturbing its neighbours", () => {
        block.twoArgBlock();
        const before = [...block.dockTypes];
        block.updateDockValue(1, "textin");

        expect(block.dockTypes[1]).toBe("textin");
        expect(block.dockTypes[0]).toBe(before[0]);
        expect(block.dockTypes[2]).toBe(before[2]);
        expect(block.dockTypes).toHaveLength(before.length);
    });

    it("resolves a palette by name through the activity", () => {
        const rhythm = { name: "rhythm" };
        const activity = { palettes: { dict: { rhythm } } };
        block.setPalette("rhythm", activity);
        expect(block.palette).toBe(rhythm);
    });
});

describe("BaseBlock.formBlock", () => {
    const form = style => {
        const block = new ProtoBlock.BaseBlock("blk");
        block.formBlock(style);
        return block;
    };

    describe("chooses the visual style", () => {
        it("leaves a plain one-argument block unstyled", () => {
            expect(
                form({ name: "one", args: 1, flows: { top: true, bottom: true } }).style
            ).toBeNull();
        });

        it("calls two arguments a twoarg", () => {
            expect(form({ name: "two", args: 2, flows: { top: true, bottom: true } }).style).toBe(
                "twoarg"
            );
        });

        it("calls a left-flowing block an arg, and marks it a parameter", () => {
            const block = form({ name: "p", flows: { left: true } });
            expect(block.style).toBe("arg");
            expect(block.parameter).toBe(true);
        });

        it("calls one clamp label a clamp and two a doubleclamp", () => {
            expect(
                form({ name: "c", flows: { top: true, bottom: true, labels: ["do"] } }).style
            ).toBe("clamp");
            expect(
                form({ name: "d", flows: { top: true, bottom: true, labels: ["a", "b"] } }).style
            ).toBe("doubleclamp");
        });

        it("lets an arg flow win over the label count", () => {
            // flows.type is checked before the two-label doubleclamp case, so an
            // arg flow stays an argclamp however many labels it carries.
            const block = form({
                name: "ac",
                flows: {
                    type: "arg",
                    labels: ["a", "b"],
                    types: ["numberin"],
                    top: true,
                    bottom: true
                }
            });
            expect(block.style).toBe("argclamp");
        });

        it("lets a value flow win too", () => {
            expect(
                form({ name: "v", args: 1, flows: { type: "value", labels: ["x"] } }).style
            ).toBe("value");
        });
    });

    describe("expands when it has to", () => {
        it("expands for more than one argument", () => {
            expect(form({ args: 1, flows: {} }).expandable).toBe(false);
            expect(form({ args: 2, flows: {} }).expandable).toBe(true);
        });

        it("expands for any clamp", () => {
            expect(form({ flows: { labels: ["do"] } }).expandable).toBe(true);
        });
    });

    describe("builds the dock sequence in order", () => {
        it("puts the output dock first and the bottom dock last", () => {
            const block = form({ name: "one", args: 1, flows: { top: true, bottom: true } });
            expect(block.dockTypes).toEqual(["out", "numberin", "in"]);
        });

        it("uses outType for a left-flowing block, defaulting to numberout", () => {
            expect(form({ flows: { left: true } }).dockTypes).toEqual(["numberout"]);
            expect(form({ outType: "booleanout", flows: { left: true } }).dockTypes).toEqual([
                "booleanout"
            ]);
        });

        it("honours argTypes and falls back to numberin", () => {
            const block = form({
                args: 2,
                argTypes: ["textin", "booleanin"],
                flows: { top: true, bottom: true }
            });
            expect(block.dockTypes).toEqual(["out", "textin", "booleanin", "in"]);
        });

        it("marks a cap and a tail unavailable so nothing docks there", () => {
            // A cap block takes no block above it and a tail takes none below.
            expect(form({ flows: { top: "cap", bottom: "tail" } }).dockTypes).toEqual([
                "unavailable",
                "unavailable"
            ]);
        });

        it("adds one in dock per clamp label", () => {
            const block = form({ flows: { top: true, bottom: true, labels: ["a", "b"] } });
            expect(block.dockTypes.filter(d => d === "in")).toHaveLength(3); // two clamps + bottom
        });
    });

    describe("counts arguments and rows", () => {
        it("counts clamp labels as arguments alongside declared args", () => {
            const block = form({ args: 1, flows: { top: true, bottom: true, labels: ["do"] } });
            expect(block.args).toBe(2);
        });

        it("grows a row per clamp label", () => {
            expect(form({ flows: { top: true, bottom: true } }).size).toBe(1);
            expect(form({ flows: { top: true, bottom: true, labels: ["a"] } }).size).toBe(2);
            expect(form({ flows: { top: true, bottom: true, labels: ["a", "b"] } }).size).toBe(3);
        });

        it("grows a row for an image", () => {
            const plain = form({ flows: { top: true, bottom: true } });
            const withImage = form({ image: "note.svg", flows: { top: true, bottom: true } });
            expect(withImage.size).toBe(plain.size + 1);
            expect(withImage.image).toBe("note.svg");
        });
    });

    describe("carries labels, defaults and capabilities across", () => {
        it("puts the block name first, then arg labels, then flow labels", () => {
            const block = form({
                name: "t",
                args: 2,
                argLabels: ["L1", "L2"],
                flows: { top: true, bottom: true, labels: ["do"] }
            });
            expect(block.staticLabels).toEqual(["t", "L1", "L2", "do"]);
        });

        it("uses an empty name rather than dropping the slot", () => {
            expect(form({}).staticLabels).toEqual([""]);
        });

        it("keeps defaults", () => {
            const block = form({
                args: 2,
                defaults: ["hi", true],
                flows: { top: true, bottom: true }
            });
            expect(block.defaults).toEqual(["hi", true]);
        });

        it("applies declared capabilities", () => {
            const block = form({ capabilities: { collapsible: true }, flows: {} });
            expect(block.hasCapability("collapsible")).toBe(true);
        });

        it("survives a style object with nothing in it", () => {
            const block = form({});
            expect(block.args).toBe(0);
            expect(block.dockTypes).toEqual([]);
            expect(block.defaults).toEqual([]);
        });
    });

    it("generates the correct shape for a zero-argument boolean output block", () => {
        const block = form({
            name: "boolean",
            flows: { left: true, type: "value" },
            outType: "booleanout"
        });

        block.generator();

        expect(lastMockSvgInstance.setExpand).toHaveBeenLastCalledWith(60, 0, 0, 4);
    });

    it("does not add bottom expansion to boolean output blocks with arguments", () => {
        const notBlock = form({
            name: "not",
            flows: { left: true, type: "value" },
            args: 1,
            argTypes: ["booleanin"],
            outType: "booleanout"
        });

        notBlock.generator();

        expect(lastMockSvgInstance.setExpand).toHaveBeenLastCalledWith(55, 0, 0, 0);

        const andBlock = form({
            name: "and",
            flows: { left: true, type: "value" },
            args: 2,
            argTypes: ["booleanin", "booleanin"],
            outType: "booleanout"
        });

        andBlock.generator();

        expect(lastMockSvgInstance.setExpand).toHaveBeenLastCalledWith(30, 0, 0, 0);
    });

    describe("two-argument block generators with dual slot expansion", () => {
        it("twoArgBlockGenerator passes expandY and expandY2 to svg.setExpand", () => {
            const block = new ProtoBlock("setxy");
            block.fontsize = 14;
            block.twoArgBlock();

            block.generator(2, 3);
            expect(lastMockSvgInstance.setInnies).toHaveBeenCalledWith([true, true]);
            expect(lastMockSvgInstance.setTab).toHaveBeenCalledWith(true);
            expect(lastMockSvgInstance.setSlot).toHaveBeenCalledWith(true);
            expect(lastMockSvgInstance.setFontSize).toHaveBeenCalledWith(14);
            // expandY = 2 -> ey1 = (2 - 1) * 20 / 2 = 10
            // expandY2 = 3 -> ey2 = (3 - 1) * 20 / 2 = 20
            expect(lastMockSvgInstance.setExpand).toHaveBeenCalledWith(30, 10, 0, 20);
        });

        it("twoArgMathBlockGenerator passes expandY and expandY2 to svg.setExpand", () => {
            const block = new ProtoBlock("plus");
            block.fontsize = 12;
            block.twoArgMathBlock();

            block.generator(3, 4);
            expect(lastMockSvgInstance.setInnies).toHaveBeenCalledWith([true, true]);
            expect(lastMockSvgInstance.setOutie).toHaveBeenCalledWith(true);
            expect(lastMockSvgInstance.setFontSize).toHaveBeenCalledWith(12);
            // expandY = 3 -> ey1 = (3 - 1) * 20 / 2 = 20
            // expandY2 = 4 -> ey2 = (4 - 1) * 20 / 2 = 30
            expect(lastMockSvgInstance.setExpand).toHaveBeenCalledWith(30, 20, 0, 30);
        });

        it("booleanTwoArgBlockGenerator passes expandY and expandY2 to svg.setExpand", () => {
            const block = new ProtoBlock("equal");
            block.fontsize = 12;
            block.booleanTwoArgBlock();

            block.generator(2, 3);
            expect(lastMockSvgInstance.setFontSize).toHaveBeenCalledWith(12);
            // expandY = 2 -> ey1 = (2 - 1) * 20 / 2 = 10
            // expandY2 = 3 -> ey2 = (3 - 1) * 20 / 2 = 20
            expect(lastMockSvgInstance.setExpand).toHaveBeenCalledWith(10, 10, 0, 20);
        });

        it("BaseBlock formBlock generator passes expandY and expandY2 to svg.setExpand for two-arg block", () => {
            const block = form({ name: "setxy", args: 2, flows: { top: true, bottom: true } });
            block.generator(2, 3);
            expect(lastMockSvgInstance.setExpand).toHaveBeenCalledWith(30, 10, 0, 20);
            expect(lastMockSvgInstance.basicBlock).toHaveBeenCalled();
        });

        it("LeftBlock generator expands the first slot for a nested arg block", () => {
            const block = new ProtoBlock.LeftBlock("plus");
            block.formBlock({ name: "+", args: 2 });
            block.generator(2, 1);
            // LeftBlock sets flows.type to null; expandY = 2 -> ey1 = (2 - 1) * 20 / 2 = 10
            expect(lastMockSvgInstance.setExpand).toHaveBeenLastCalledWith(30, 10, 0, 0);
            expect(lastMockSvgInstance.setClampSlots).not.toHaveBeenCalled();
        });

        it("LeftBlock generator keeps single-row slots at their default height", () => {
            const block = new ProtoBlock.LeftBlock("plus");
            block.formBlock({ name: "+", args: 2 });
            block.generator(1, 1);
            expect(lastMockSvgInstance.setExpand).toHaveBeenLastCalledWith(30, 0, 0, 0);
            expect(lastMockSvgInstance.setClampSlots).not.toHaveBeenCalled();
        });

        it("BaseBlock formBlock generator configures clamp slots when flow has clamp labels", () => {
            const block = form({
                name: "repeat",
                flows: { top: true, bottom: true, type: "flow", labels: ["do"] }
            });
            mockSvgDocks = [
                [0, 0],
                [0, 20],
                [0, 40]
            ];
            block.generator(3);
            expect(lastMockSvgInstance.setClampSlots).toHaveBeenCalledWith(0, 3);
            expect(lastMockSvgInstance.basicClamp).toHaveBeenCalled();
            mockSvgDocks = [[0, 0]];
        });
    });
});
