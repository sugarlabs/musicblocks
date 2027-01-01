/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Music Blocks Contributors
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

/**
 * Integration test for the Logo interpreter's argument-evaluation/dispatch path
 * (`runFromBlockNow`/`parseArg`, js/logo.js) driving the real `Turtle.DictActions.setValue` and
 * `Turtle.DictActions.getValue` (js/turtleactions/DictActions.js) - extending the pattern
 * `meter-signature-dispatch-integration.test.js` (synchronous, non-clamp write dispatch) uses.
 *
 * Scope: this covers the Logo-dispatch <-> DictActions seam, not SetDictBlock's/GetDictBlock's own
 * palette registration or their null-arg validation (already covered, with setValue/getValue
 * mocked, by js/blocks/__tests__/DictBlocks.test.js). `Logo.runFromBlockNow`, `Logo.parseArg`,
 * `setValue`, and `getValue` run for real and unmocked - the "setdict"/"getdict" blocks below are
 * minimal stand-ins shaped like the real blocks (js/blocks/DictBlocks.js, SetDictBlock.flow and
 * GetDictBlock.arg), not obtained from live registered protoblocks, for the same reason given in
 * interval-scalar-dispatch-integration.test.js: the concrete FlowBlock/LeftBlock classes they
 * extend (js/protoblocks.js) only exist as bare globals in the production script-concatenation
 * build, so reaching them from Jest would mean either evaluating protoblocks.js's source at
 * runtime or driving the full canvas/DOM-heavy Blocks.makeBlock/Block path (js/blocks.js,
 * js/block.js), both disproportionate to this one behavior. Consequently, a regression in
 * SetDictBlock.flow/GetDictBlock.arg themselves would not fail this test; a regression in
 * setValue/getValue or in the Logo dispatch/argument-evaluation machinery around them would
 * (verified by deliberately breaking each and confirming the test fails).
 *
 * Unlike OrnamentActions' doNeighbor, DictActions has no clamp: setValue is a synchronous flow-
 * block write (dispatched the same way MeterActions.setMeter is), and getValue is dispatched
 * through a *different* Logo seam entirely - `parseArg` calling an arg-block's own `.arg()` method
 * (js/logo.js) rather than a flow block's `.flow()`. This test drives both seams in one real
 * two-block program: a "setdict" flow block writes a value via the real Logo dispatch, then a
 * "probe" flow block chained after it resolves a "getdict" arg block via the real `logo.parseArg`
 * - proving the write and the read reach the same real `activity.logo.turtleDicts` state through
 * two independently real Logo pathways, not just that each method works in isolation (already
 * shown by js/turtleactions/__tests__/DictActions.test.js).
 */

// Setup global mocks BEFORE requiring the module (mirror of
// meter-signature-dispatch-integration.test.js).
global._ = str => str;
global.Notation = jest.fn().mockImplementation(() => ({}));
global.Synth = jest.fn().mockImplementation(() => ({}));
global.Singer = {};
global.Turtle = {};
global.last = arr => arr[arr.length - 1];

jest.mock("tone", () => ({
    UserMedia: jest.fn().mockImplementation(() => ({
        open: jest.fn()
    }))
}));

global.EmbeddedGraphicsScheduler =
    require("../embedded-graphics-scheduler").EmbeddedGraphicsScheduler;

const logoconstants = require("../logoconstants");
Object.assign(global, logoconstants);

const { Logo } = require("../logo");

// Turtle.DictActions is attached to the module-level `Turtle` mock above, exactly as production
// code does via `Turtle.DictActions = class {...}` (js/turtleactions/DictActions.js). No
// production code is mocked: setValue and getValue run for real.
const setupDictActions = require("../turtleactions/DictActions");

// setValue/getValue check whether the dictionary name is a turtle name, so use the real lookup.
global.getTargetTurtle = require("../blocks/EnsembleBlocks").getTargetTurtle;

// Minimal protoblock bases so the real one-argument "get value" block (GetDictBlock2,
// js/blocks/DictBlocks.js) can be instantiated and its own arg() dispatched.
const dictBlocks = {};
class StubProtoBlock {
    constructor(name) {
        dictBlocks[name] = this;
    }
    setCapability() {}
    setPalette() {}
    beginnerBlock() {}
    setHelpString() {}
    formBlock() {}
    setup() {}
}
global.FlowBlock = StubProtoBlock;
global.LeftBlock = StubProtoBlock;
global.ValueBlock = StubProtoBlock;
const { setupDictBlocks } = require("../blocks/DictBlocks");
const { TurtlesModel } = require("../turtles");

// Counting notes runs for real too.
Object.assign(global, require("../utils/utils-logic"), require("../utils/musicutils-rhythm"));
const RealSinger = require("../turtle-singer");
Object.assign(global, require("../utils/munsell"));
const Painter = require("../turtle-painter");

function createTurtle() {
    return {
        name: "Mr. Mouse",
        inTrash: false,
        singer: {
            inNoteBlock: [],
            backward: [],
            suppressOutput: true,
            justCounting: []
        },
        painter: { closeSVG: jest.fn(), stroke: 5 },
        queue: [],
        parentFlowQueue: [],
        listeners: {},
        endOfClampSignals: {}
    };
}

function createActivity(turtle) {
    return {
        blocks: {
            blockList: [],
            sameGeneration: jest.fn(() => false)
        },
        turtles: {
            turtleList: [turtle],
            ithTurtle: jest.fn(() => turtle),
            getTurtle: jest.fn(() => turtle),
            companionTurtle: jest.fn(i => i),
            running: jest.fn(() => false)
        },
        stage: {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(name => {
                if (typeof name === "string" && turtle.listeners[name]) {
                    turtle.listeners[name]();
                }
            })
        },
        onStopTurtle: jest.fn(),
        logo: null
    };
}

function makeFlowBlock(name, connections, flow, dockTypes, args) {
    return {
        name,
        connections,
        protoblock: {
            args: args || 0,
            dockTypes: dockTypes || [null],
            flow: flow || (() => null)
        },
        isValueBlock: () => false,
        isArgBlock: () => false
    };
}

describe("Logo dispatch drives the real Turtle.DictActions.setValue/getValue", () => {
    let logo;
    let turtle;
    let activity;
    let readBackValue;

    beforeEach(() => {
        jest.clearAllMocks();
        global.document.body.style.cursor = "default";
        turtle = createTurtle();
        activity = createActivity(turtle);
        logo = new Logo(activity);
        activity.logo = logo;
        logo.turtleDicts = {};

        setupDictActions(activity);

        // setdict (0): connections [prev, nameArg, keyArg, valueArg, next] - the shape produced
        // when the "set value" block is dragged from the Dictionary palette (see SetDictBlock's
        // own formBlock, js/blocks/DictBlocks.js).
        // name (1):  string "myDict"
        // key (2):   string "color"
        // value (3): string "green"
        // probe (4): reads the dictionary back via a real "getdict" arg block - see below.
        // getdict (5): arg block shaped like GetDictBlock.arg (js/blocks/DictBlocks.js), reusing
        // name (1) and key (2) as its own two connected arguments.
        const setdict = makeFlowBlock(
            "setdict",
            [null, 1, 2, 3, 4],
            (args, l, t) => {
                // Minimal glue, not a copy of SetDictBlock.flow(): hand Logo's evaluated
                // name/key/value args straight to the real setValue.
                Turtle.DictActions.setValue(args[0], args[1], args[2], t);
                return null;
            },
            [null, "anyin", "anyin", "anyin"],
            3
        );
        const name = {
            name: "string",
            value: "myDict",
            connections: [],
            protoblock: { parameter: false, dockTypes: ["anyout"] },
            isValueBlock: () => true,
            isArgBlock: () => false
        };
        const key = {
            name: "string",
            value: "color",
            connections: [],
            protoblock: { parameter: false, dockTypes: ["anyout"] },
            isValueBlock: () => true,
            isArgBlock: () => false
        };
        const value = {
            name: "string",
            value: "green",
            connections: [],
            protoblock: { parameter: false, dockTypes: ["anyout"] },
            isValueBlock: () => true,
            isArgBlock: () => false
        };
        const probe = makeFlowBlock("probe", [0, null], (args, l, t, blk) => {
            // Resolves the "getdict" arg block via the real logo.parseArg, the same seam Logo
            // uses whenever a "get value" block is connected as another block's argument.
            readBackValue = l.parseArg(l, t, 5, blk);
            return null;
        });
        const getdict = {
            name: "getDict",
            connections: [null, 1, 2],
            protoblock: {
                // Minimal glue, not a copy of GetDictBlock.arg(): reads its own two connections
                // and hands the resolved name/key straight to the real getValue.
                arg: (l, t, blk, receivedArg) => {
                    const cblk1 = activity.blocks.blockList[blk].connections[1];
                    const cblk2 = activity.blocks.blockList[blk].connections[2];
                    const a = l.parseArg(l, t, cblk1, blk, receivedArg);
                    const k = l.parseArg(l, t, cblk2, blk, receivedArg);
                    return Turtle.DictActions.getValue(a, k, t, blk);
                }
            },
            isValueBlock: () => false,
            isArgBlock: () => true
        };

        const blocks = [setdict, name, key, value, probe, getdict];
        logo.blockList = blocks;
        activity.blocks.blockList = blocks;
    });

    test("a real set-value dispatch and a real get-value dispatch observe the same turtleDicts state", () => {
        logo.runFromBlockNow(logo, 0, 0, 1, null);

        // The real setValue wrote directly into activity.logo.turtleDicts.
        expect(logo.turtleDicts[0].myDict.color).toBe("green");

        // The real getValue, reached through a completely different Logo seam (parseArg -> the
        // arg block's own .arg(), not .flow()), read back the same value.
        expect(readBackValue).toBe("green");
    });

    test("a key set on a turtle-named dictionary is read back from the same turtle dictionary", () => {
        activity.blocks.blockList[1].value = "Mr. Mouse";
        activity.blocks.blockList[2].value = "score";

        logo.runFromBlockNow(logo, 0, 0, 1, null);

        expect(logo.turtleDicts[0]["0"].score).toBe("green");
        expect(logo.turtleDicts[0]["Mr. Mouse"]).toBeUndefined();
        expect(readBackValue).toBe("green");
    });

    test("the real one-argument get value block reads its own turtle's dictionary", () => {
        setupDictBlocks(activity);
        // Seeded at the turtle index, where Load dictionary stores a turtle's custom keys.
        logo.turtleDicts[0] = { 0: { level: 3 } };
        // Swap the stand-in for the real GetDictBlock2, wired to a "level" key block (6).
        activity.blocks.blockList[5] = {
            name: "getDict2",
            connections: [null, 6],
            protoblock: dictBlocks.getDict2,
            isValueBlock: () => false,
            isArgBlock: () => true
        };
        activity.blocks.blockList[6] = { ...activity.blocks.blockList[2], value: "level" };

        logo.runFromBlockNow(logo, 0, 0, 1, null);

        expect(readBackValue).toBe(3);
    });

    test("a turtle key block reads the turtle's pen size in any language", () => {
        setupDictBlocks(activity);
        // The turtle key block stores the English key; in Spanish only its label changes.
        const english = global._;
        global._ = key => (key === "pen size" ? "tamaño de la pluma" : key);
        activity.blocks.blockList[5] = {
            name: "getDict2",
            connections: [null, 6],
            protoblock: dictBlocks.getDict2,
            isValueBlock: () => false,
            isArgBlock: () => true
        };
        activity.blocks.blockList[6] = {
            name: "turtlekey",
            value: "pen size",
            connections: [5],
            protoblock: dictBlocks.turtlekey,
            isValueBlock: () => true,
            isArgBlock: () => false
        };

        try {
            logo.runFromBlockNow(logo, 0, 0, 1, null);
        } finally {
            global._ = english;
        }

        expect(readBackValue).toBe(5);
    });

    describe("when every mouse still has the default name", () => {
        let mice;
        const sizes = () => mice.map(mouse => mouse.painter.stroke);
        const look = ({ orientation, painter }) => {
            const { color, value, chroma, canvasColor, stroke, font } = painter;
            return { orientation, color, value, chroma, canvasColor, stroke, font };
        };

        // A canvas context that keeps the path, and the path and line widths of what it drew.
        const createContext = () => {
            let path = [];
            const drawn = [];
            return {
                drawn,
                canvas: { width: 1000, height: 800 },
                lineWidth: 5,
                beginPath: () => (path = []),
                moveTo: (x, y) => path.push(["move", x, y]),
                lineTo: (x, y) => path.push(["line", x, y]),
                stroke: function () {
                    drawn.push(["stroke", this.lineWidth]);
                },
                fill: () => drawn.push(["fill", ...path]),
                closePath: () => {}
            };
        };

        beforeEach(() => {
            setupDictBlocks(activity);
            mice = [createTurtle(), createTurtle(), createTurtle()];
            Object.assign(activity.turtles, {
                screenX2turtleX: x => x,
                screenY2turtleY: y => y,
                turtleX2screenX: x => x,
                turtleY2screenY: y => y
            });
            activity.refreshCanvas = jest.fn();
            for (const mouse of mice) {
                Object.assign(mouse, {
                    name: "start",
                    activity,
                    turtles: activity.turtles,
                    x: 0,
                    y: 0,
                    orientation: 0,
                    container: { x: 0, y: 0 },
                    ctx: createContext(),
                    penstrokes: {},
                    updateCache: jest.fn(),
                    butNotThese: {}
                });
                mouse.painter = new Painter(mouse);
            }
            // A mouse and its hidden companion draw with the same context.
            mice[2].ctx = mice[1].ctx;
            activity.turtles.turtleList = mice;
            activity.turtles.getTurtleCount = () => mice.length;
            activity.turtles.getTurtle = i => mice[i];
            activity.turtles.ithTurtle = i => mice[i];
            activity.turtles.companionTurtle = TurtlesModel.prototype.companionTurtle;
        });

        test("set value and get value use the mouse they run in", () => {
            logo.parseArg = () => "pen size";
            activity.blocks.blockList[5].connections = [null, 6];

            dictBlocks.setDict2.flow(["pen size", 20], logo, 1, 0);

            expect(sizes()).toEqual([5, 20, 5]);
            expect(dictBlocks.getDict2.arg(logo, 1, 5)).toBe(20);
            expect(dictBlocks.getDict2.arg(logo, 0, 5)).toBe(5);
        });

        test("a mouse asked for by name is still the first one with that name", () => {
            Turtle.DictActions.setValue("start", "pen size", 20, 1);

            expect(sizes()).toEqual([20, 5, 5]);
            expect(Turtle.DictActions.getValue("start", "pen size", 1)).toBe(20);
        });

        describe("in an on every beat action", () => {
            beforeEach(() => {
                // Mouse 2 is the hidden companion that runs mouse 1's "on every beat" action.
                mice[1].companionTurtle = 2;
            });

            // The index is a string when the project runs step by step.
            test.each([
                ["start", 2],
                ["start", "2"],
                ["piano", 2]
            ])("set value sets the mouse the action belongs to (%s, %p)", (name, self) => {
                mice[1].name = name;

                dictBlocks.setDict2.flow(["pen size", 20], logo, self, 0);

                expect(sizes()).toEqual([5, 20, 5]);
            });

            // Mouse 1 can run the block itself too, or its companion runs it.
            test.each([1, 2, "2"])("set value leaves a mouse in the trash alone (%p)", self => {
                mice[1].inTrash = mice[2].inTrash = true;

                dictBlocks.setDict2.flow(["pen size", 20], logo, self, 0);
                dictBlocks.setDict2.flow(["x", 100], logo, self, 0);

                expect(sizes()).toEqual([5, 5, 5]);
                expect(mice.map(mouse => mouse.container.x)).toEqual([0, 0, 0]);
                expect(mice[1].ctx.drawn).toEqual([]);
            });

            describe("that counts notes", () => {
                let run;

                beforeEach(() => {
                    logo._notation = { setStagingAside: jest.fn(), restoreStaging: jest.fn() };
                    logo.boxes = {};
                    logo.turtleHeaps = {};
                    Object.assign(mice[2].singer, {
                        notesPlayed: [0, 1],
                        tallyNotes: 0,
                        nestedNoteTime: [],
                        beatList: [],
                        whichNoteToCount: 1
                    });
                    run = settings => {
                        logo.runFromBlockNow = () =>
                            settings.forEach(args => dictBlocks.setDict2.flow(args, logo, 2, 0));
                    };
                });

                test.each(["noteCounter", "numberOfNotes"])(
                    "%s leaves the mouse the action belongs to as it was",
                    counter => {
                        const before = look(mice[1]);
                        jest.spyOn(mice[1].painter, "doPenUp");
                        run([
                            ["color", 30],
                            ["shade", 80],
                            ["grey", 20],
                            ["pen size", 20],
                            ["font", "serif"],
                            ["heading", 90]
                        ]);

                        RealSinger[counter](logo, 2, 0);

                        expect(look(mice[1])).toEqual(before);
                        // The line the mouse is drawing goes on.
                        expect(mice[1].painter.doPenUp).not.toHaveBeenCalled();
                    }
                );

                test.each(["noteCounter", "numberOfNotes"])(
                    "%s moves the mouse the action belongs to back without drawing",
                    counter => {
                        const { container, ctx, painter } = mice[1];
                        // The mouse is in the middle of drawing a line.
                        painter.doSetXY(50, 0);
                        const { svgOutput } = painter;
                        const drawn = [...ctx.drawn];
                        run([
                            ["x", 100],
                            ["y", 100]
                        ]);

                        RealSinger[counter](logo, 2, 0);

                        expect(container).toMatchObject({ x: 50, y: 0 });
                        expect(ctx.drawn).toEqual(drawn);
                        expect(painter.svgOutput).toBe(svgOutput);
                        expect(painter.penState).toBe(true);
                    }
                );

                test.each(["noteCounter", "numberOfNotes"])(
                    "%s in the middle of a fill keeps it one shape",
                    counter => {
                        run([
                            ["pen size", 20],
                            ["color", 30],
                            ["x", 100]
                        ]);
                        // Mouse 0 draws the same square with nothing counted.
                        const [plain, counted] = [0, 1].map(i => {
                            const { painter } = mice[i];
                            painter.doStartFill();
                            painter.doSetXY(50, 0);
                            painter.doSetXY(50, 50);
                            if (i === 1) RealSinger[counter](logo, 2, 0);
                            painter.doSetXY(0, 50);
                            painter.doEndFill();
                            return { svg: painter.svgOutput, canvas: mice[i].ctx.drawn };
                        });

                        expect(counted.svg.match(/<path/g)).toHaveLength(1);
                        expect(counted).toEqual(plain);
                    }
                );

                test("a mouse moves as usual while counting", () => {
                    const { container, painter } = mice[1];
                    painter.wrap = true;
                    let counted;

                    logo.runWithoutNotation(2, () => {
                        painter.doForward(450);
                        counted = container.y;
                    });
                    painter.doForward(450);

                    expect(counted).toBe(container.y);
                });

                test("an error while counting puts the pen back down", () => {
                    const { painter } = mice[1];
                    let penState;

                    expect(() =>
                        logo.runWithoutNotation(2, () => {
                            penState = painter.penState;
                            throw new Error("stopped");
                        })
                    ).toThrow("stopped");

                    expect(penState).toBe(false);
                    expect(painter.penState).toBe(true);
                });
            });
        });
    });
});
