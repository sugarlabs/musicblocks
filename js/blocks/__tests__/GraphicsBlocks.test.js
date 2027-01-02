/**
 * MusicBlocks v3.6.2
 *
 * @author Shreya Saxena
 *
 * @copyright 2025 Shreya Saxena
 *
 * @license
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

global._ = jest.fn(s => s);
global.last = arr => arr[arr.length - 1];
global.NANERRORMSG = "NaN error";
global.NOINPUTERRORMSG = "No input error";
global._THIS_IS_MUSIC_BLOCKS_ = false;
global.toFixed2 = jest.fn(n => n);
global.MusicBlocks = { isRun: false };
global.Mouse = { getMouseFromTurtle: jest.fn(() => null) };

/* Base block mocks */
global.ValueBlock = class {
    constructor(name) {
        this.name = name;
        this.capabilities = Object.create(null);
    }
    setPalette = jest.fn();
    setHelpString = jest.fn();
    formBlock = jest.fn();
    beginnerBlock = jest.fn();
    setCapability(name, value = true) {
        this.capabilities[name] = !!value;
        return this;
    }
    getCapability(name) {
        return Object.prototype.hasOwnProperty.call(this.capabilities, name)
            ? this.capabilities[name]
            : undefined;
    }

    setup(activity) {
        activity.blocks[this.name] = this.constructor;
    }
};

global.FlowBlock = class extends global.ValueBlock {};
global.FlowClampBlock = class extends global.FlowBlock {
    makeMacro = jest.fn();
};

const { setupGraphicsBlocks } = require("../GraphicsBlocks");

describe("GraphicsBlocks", () => {
    let activity, logo, turtle, turtleObj, hadWrap, savedWrap;

    beforeEach(() => {
        turtle = 0;
        hadWrap = "WRAP" in global;
        savedWrap = global.WRAP;
        global.WRAP = true;

        turtleObj = {
            singer: {
                inNoteBlock: [],
                suppressOutput: false,
                embeddedGraphics: [[]]
            },
            painter: {
                doSetHeading: jest.fn(),
                doSetXY: jest.fn(),
                doScrollXY: jest.fn(),
                doClear: jest.fn(),
                doBezier: jest.fn(),
                doArc: jest.fn(),
                doForward: jest.fn(),
                doRight: jest.fn(),
                setControlPoint1: jest.fn(),
                setControlPoint2: jest.fn(),
                penState: true,
                wrap: false
            },
            x: 0,
            y: 0,
            orientation: 45,
            container: { x: 10, y: 20 }
        };

        activity = {
            blocks: {
                blockList: {
                    0: { connections: [null] }
                }
            },
            errorMsg: jest.fn(),
            turtles: {
                companionTurtle: jest.fn(() => 0),
                ithTurtle: jest.fn(() => turtleObj),
                getTurtle: jest.fn(() => turtleObj),
                screenX2turtleX: jest.fn(x => x),
                screenY2turtleY: jest.fn(y => y)
            }
        };

        logo = {
            inMatrix: false,
            inStatusMatrix: false,
            statusFields: [],
            phraseMaker: {
                addRowBlock: jest.fn(),
                rowLabels: [],
                rowArgs: []
            },
            pitchBlocks: [],
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn()
        };

        setupGraphicsBlocks(activity);
    });

    afterEach(() => {
        if (hadWrap) {
            global.WRAP = savedWrap;
        } else {
            delete global.WRAP;
        }
    });

    describe("range check follows the toolbar Wrap setting", () => {
        const OFF = "Value must be within -5000 to 5000 when Wrap Mode is off.";
        const ON = "Value must be within -20000 to 20000 when Wrap Mode is on.";
        const cases = [
            ["forward", [6000], [21000], "doForward", [6000]],
            ["back", [6000], [21000], "doForward", [-6000]],
            ["arc", [90, 6000], [90, 21000], "doArc", [90, 6000]],
            ["setxy", [6000, 0], [21000, 0], "doSetXY", [6000, 0]]
        ];

        const run = (name, args, clamp, toolbar) => {
            turtleObj.painter.wrap = clamp;
            global.WRAP = toolbar;
            const Block = activity.blocks[name];
            new Block().flow(args, logo, turtle, 1);
        };

        const expectMoved = (method, painterArgs) => {
            expect(turtleObj.painter[method]).toHaveBeenCalledWith(...painterArgs);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        };

        const expectRefused = (method, message) => {
            expect(activity.errorMsg).toHaveBeenCalledWith(message, 1);
            expect(turtleObj.painter[method]).not.toHaveBeenCalled();
        };

        test.each(cases)(
            "%s: no clamp and toolbar on accepts 6000",
            (name, args, tooFar, method, painterArgs) => {
                run(name, args, null, true);
                expectMoved(method, painterArgs);
            }
        );

        test.each(cases)(
            "%s: no clamp and toolbar off refuses 6000",
            (name, args, tooFar, method) => {
                run(name, args, null, false);
                expectRefused(method, OFF);
            }
        );

        test.each(cases)("%s: Wrap off clamp beats toolbar on", (name, args, tooFar, method) => {
            run(name, args, false, true);
            expectRefused(method, OFF);
        });

        test.each(cases)(
            "%s: Wrap on clamp beats toolbar off",
            (name, args, tooFar, method, painterArgs) => {
                run(name, args, true, false);
                expectMoved(method, painterArgs);
            }
        );

        test.each(cases)(
            "%s: no clamp and toolbar on refuses 21000",
            (name, args, tooFar, method) => {
                run(name, tooFar, null, true);
                expectRefused(method, ON);
            }
        );

        const inputs = [
            ["forward", "forward", n => [n], "doForward", n => [n]],
            ["back", "back", n => [n], "doForward", n => [-n]],
            ["arc radius", "arc", n => [90, n], "doArc", n => [90, n]],
            ["setxy X", "setxy", n => [n, 0], "doSetXY", n => [n, 0]],
            ["setxy Y", "setxy", n => [0, n], "doSetXY", n => [0, n]]
        ];
        const rows = (offLimit, onLimit) =>
            inputs.flatMap(([label, ...input]) => [
                [label, offLimit, false, ...input],
                [label, -offLimit, false, ...input],
                [label, onLimit, true, ...input],
                [label, -onLimit, true, ...input]
            ]);

        test.each(rows(5000, 20000))(
            "%s: accepts the limit %d with toolbar %s",
            (label, value, toolbar, name, args, method, painterArgs) => {
                run(name, args(value), null, toolbar);
                expectMoved(method, painterArgs(value));
            }
        );

        test.each(rows(5001, 20001))(
            "%s: refuses %d with toolbar %s",
            (label, value, toolbar, name, args, method) => {
                run(name, args(value), null, toolbar);
                expectRefused(method, toolbar ? ON : OFF);
            }
        );

        describe("inside an every-beat action", () => {
            let companion;

            beforeEach(() => {
                turtle = 1;
                companion = {
                    singer: { inNoteBlock: [], suppressOutput: false, embeddedGraphics: [[]] },
                    painter: {
                        doForward: jest.fn(),
                        doArc: jest.fn(),
                        doSetXY: jest.fn(),
                        wrap: null
                    }
                };
                activity.turtles.companionTurtle.mockImplementation(i => (i === 1 ? 0 : i));
                activity.turtles.ithTurtle.mockImplementation(i =>
                    i === 1 ? companion : turtleObj
                );
            });

            test.each(cases)(
                "%s: the owner's Wrap off refuses 6000 with toolbar on",
                (name, args, tooFar, method) => {
                    run(name, args, false, true);
                    expectRefused(method, OFF);
                    expect(companion.painter[method]).not.toHaveBeenCalled();
                }
            );

            test.each(cases)(
                "%s: the owner's Wrap on accepts 6000 with toolbar off",
                (name, args, tooFar, method, painterArgs) => {
                    run(name, args, true, false);
                    expectMoved(method, painterArgs);
                    expect(companion.painter[method]).not.toHaveBeenCalled();
                }
            );

            test("forward: the companion's Wrap off does not limit the owner", () => {
                companion.painter.wrap = false;
                run("forward", [6000], null, true);
                expectMoved("doForward", [6000]);
            });

            test("forward: the companion's Wrap on does not widen the owner's limit", () => {
                companion.painter.wrap = true;
                run("forward", [6000], null, false);
                expectRefused("doForward", OFF);
            });
        });
    });

    test("setupGraphicsBlocks initializes without crashing", () => {
        expect(typeof setupGraphicsBlocks).toBe("function");
        expect(activity.blocks).toBeDefined();
    });

    test("HeadingBlock: arg returns turtle orientation", () => {
        const Heading = activity.blocks.heading;
        const block = new Heading();

        const value = block.arg(logo, turtle, 0);
        expect(value).toBe(45);
    });

    test("XBlock: arg returns turtle X position", () => {
        const X = activity.blocks.x;
        const block = new X();

        const value = block.arg(logo, turtle, 0);
        expect(value).toBe(10);
    });

    test("YBlock: arg returns turtle Y position", () => {
        const Y = activity.blocks.y;
        const block = new Y();

        const value = block.arg(logo, turtle, 0);
        expect(value).toBe(20);
    });

    test("ForwardBlock: flow moves turtle forward", () => {
        const Forward = activity.blocks.forward;
        const block = new Forward();

        block.flow([100], logo, turtle, 1);
        expect(turtleObj.painter.doForward).toHaveBeenCalledWith(100);
    });

    test("RightBlock: flow turns turtle right", () => {
        const Right = activity.blocks.right;
        const block = new Right();

        block.flow([90], logo, turtle, 1);
        expect(turtleObj.painter.doRight).toHaveBeenCalledWith(90);
    });

    test("BackBlock: flow moves turtle backward", () => {
        const Back = activity.blocks.back;
        const block = new Back();

        block.flow([50], logo, turtle, 1);
        expect(turtleObj.painter.doForward).toHaveBeenCalledWith(-50);
    });

    test("SetXYBlock: flow sets turtle position", () => {
        const SetXY = activity.blocks.setxy;
        const block = new SetXY();

        block.flow([30, 40], logo, turtle, 1);
        expect(turtleObj.painter.doSetXY).toHaveBeenCalledWith(30, 40);
    });

    test("ScrollXYBlock: flow scrolls canvas", () => {
        const ScrollXY = activity.blocks.scrollxy;
        const block = new ScrollXY();

        block.flow([10, 20], logo, turtle, 1);
        expect(turtleObj.painter.doScrollXY).toHaveBeenCalledWith(10, 20);
    });

    test("ClearBlock: flow clears turtle drawing", () => {
        const Clear = activity.blocks.clear;
        const block = new Clear();

        block.flow([], logo, turtle, 1);
        expect(turtleObj.painter.doClear).toHaveBeenCalled();
    });

    test("ArcBlock: flow draws arc", () => {
        const Arc = activity.blocks.arc;
        const block = new Arc();

        block.flow([90, 100], logo, turtle, 1);
        expect(turtleObj.painter.doArc).toHaveBeenCalledWith(90, 100);
    });

    // ── SetHeadingBlock ─────────────────────────────
    describe("SetHeadingBlock (setheading)", () => {
        test("SetHeadingBlock is registered", () => {
            expect(activity.blocks.setheading).toBeDefined();
        });
        test("flow calls doSetHeading with correct angle", () => {
            const block = new activity.blocks.setheading();
            block.flow([90], logo, turtle, 1);
            expect(turtleObj.painter.doSetHeading).toHaveBeenCalledWith(90);
        });
        test("flow calls doSetHeading with 0 degrees", () => {
            const block = new activity.blocks.setheading();
            block.flow([0], logo, turtle, 1);
            expect(turtleObj.painter.doSetHeading).toHaveBeenCalledWith(0);
        });
        test("flow calls doSetHeading with negative angle", () => {
            const block = new activity.blocks.setheading();
            block.flow([-45], logo, turtle, 1);
            expect(turtleObj.painter.doSetHeading).toHaveBeenCalledWith(-45);
        });
    });

    // ── MLeftBlock ───────────────────────────────────
    describe("MLeftBlock (left)", () => {
        test("MLeftBlock is registered", () => {
            expect(activity.blocks.left).toBeDefined();
        });
        test("flow turns turtle left (negative right)", () => {
            const block = new activity.blocks.left();
            block.flow([90], logo, turtle, 1);
            expect(turtleObj.painter.doRight).toHaveBeenCalledWith(-90);
        });
        test("flow with 0 degrees", () => {
            const block = new activity.blocks.left();
            block.flow([0], logo, turtle, 1);
            expect(turtleObj.painter.doRight).toHaveBeenCalledWith(-0);
        });
        test("flow with 180 degrees", () => {
            const block = new activity.blocks.left();
            block.flow([180], logo, turtle, 1);
            expect(turtleObj.painter.doRight).toHaveBeenCalledWith(-180);
        });
    });

    // ── BezierBlock ──────────────────────────────────
    describe("BezierBlock (bezier)", () => {
        test("BezierBlock is registered", () => {
            expect(activity.blocks.bezier).toBeDefined();
        });
        test("flow calls doBezier with correct args", () => {
            const block = new activity.blocks.bezier();
            block.flow([100, 150], logo, turtle, 1);
            expect(turtleObj.painter.doBezier).toHaveBeenCalledWith(100, 150);
        });
        test("flow called with zero values", () => {
            const block = new activity.blocks.bezier();
            block.flow([0, 0], logo, turtle, 1);
            expect(turtleObj.painter.doBezier).toHaveBeenCalledWith(0, 0);
        });
        test("flow called with negative values", () => {
            const block = new activity.blocks.bezier();
            block.flow([-50, -75], logo, turtle, 1);
            expect(turtleObj.painter.doBezier).toHaveBeenCalledWith(-50, -75);
        });
        test.each([NaN, null, undefined])(
            "flow reports error and does not call doBezier when args contain %s",
            invalid => {
                const block = new activity.blocks.bezier();
                block.flow([invalid, 100], logo, turtle, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(turtleObj.painter.doBezier).not.toHaveBeenCalled();
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();

                activity.errorMsg.mockClear();
                block.flow([100, invalid], logo, turtle, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(turtleObj.painter.doBezier).not.toHaveBeenCalled();
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();
            }
        );
    });

    // ── ControlPoint1Block ───────────────────────────
    describe("ControlPoint1Block (controlpoint1)", () => {
        test("ControlPoint1Block is registered", () => {
            expect(activity.blocks.controlpoint1).toBeDefined();
        });
        test("flow calls setControlPoint1", () => {
            const block = new activity.blocks.controlpoint1();
            block.flow([50, 60], logo, turtle, 1);
            expect(turtleObj.painter.setControlPoint1).toHaveBeenCalledWith([50, 60]);
        });
        test("flow with zero values", () => {
            const block = new activity.blocks.controlpoint1();
            block.flow([0, 0], logo, turtle, 1);
            expect(turtleObj.painter.setControlPoint1).toHaveBeenCalledWith([0, 0]);
        });
        test.each([NaN, null, undefined])(
            "flow reports error and does not call setControlPoint1 when args contain %s",
            invalid => {
                const block = new activity.blocks.controlpoint1();
                block.flow([invalid, 50], logo, turtle, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(turtleObj.painter.setControlPoint1).not.toHaveBeenCalled();
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();

                activity.errorMsg.mockClear();
                block.flow([50, invalid], logo, turtle, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(turtleObj.painter.setControlPoint1).not.toHaveBeenCalled();
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();
            }
        );
    });

    // ── ControlPoint2Block ───────────────────────────
    describe("ControlPoint2Block (controlpoint2)", () => {
        test("ControlPoint2Block is registered", () => {
            expect(activity.blocks.controlpoint2).toBeDefined();
        });
        test("flow calls setControlPoint2", () => {
            const block = new activity.blocks.controlpoint2();
            block.flow([70, 80], logo, turtle, 1);
            expect(turtleObj.painter.setControlPoint2).toHaveBeenCalledWith([70, 80]);
        });
        test("flow with negative values", () => {
            const block = new activity.blocks.controlpoint2();
            block.flow([-30, -40], logo, turtle, 1);
            expect(turtleObj.painter.setControlPoint2).toHaveBeenCalledWith([-30, -40]);
        });
        test.each([NaN, null, undefined])(
            "flow reports error and does not call setControlPoint2 when args contain %s",
            invalid => {
                const block = new activity.blocks.controlpoint2();
                block.flow([invalid, 50], logo, turtle, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(turtleObj.painter.setControlPoint2).not.toHaveBeenCalled();
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();

                activity.errorMsg.mockClear();
                block.flow([50, invalid], logo, turtle, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(turtleObj.painter.setControlPoint2).not.toHaveBeenCalled();
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();
            }
        );
    });

    // ── WrapModeBlock ────────────────────────────────
    describe("WrapModeBlock (wrapmode)", () => {
        test("WrapModeBlock is registered", () => {
            expect(activity.blocks.wrapmode).toBeDefined();
        });
        test("WrapModeBlock declares the valueDrivenLabel capability", () => {
            const block = new activity.blocks.wrapmode();
            expect(block.getCapability("valueDrivenLabel")).toBe(true);
        });
        test("WrapModeBlock does not override arg so Logo.parseArg preserves on and off selections", () => {
            const { Logo } = require("../../logo.js");
            const wrapModeProto = new activity.blocks.wrapmode();
            const wrapBlock = new activity.blocks.wrap();
            const fakeLogo = {
                turtles: { ithTurtle: () => turtleObj },
                deps: { errorHandler: jest.fn(), utils: {} },
                blockList: {
                    0: {
                        name: "wrapmode",
                        protoblock: wrapModeProto,
                        value: "on",
                        isValueBlock: () => true
                    },
                    1: {
                        name: "wrapmode",
                        protoblock: wrapModeProto,
                        value: "off",
                        isValueBlock: () => true
                    }
                }
            };

            const onVal = Logo.prototype.parseArg(fakeLogo, turtle, 0, 2);
            const offVal = Logo.prototype.parseArg(fakeLogo, turtle, 1, 2);
            expect(onVal).toBe("on");
            expect(offVal).toBe("off");

            wrapBlock.flow([onVal, null], logo, turtle, 2);
            expect(turtleObj.painter.wrap).toBe(true);

            wrapBlock.flow([offVal, null], logo, turtle, 2);
            expect(turtleObj.painter.wrap).toBe(false);
        });
    });

    // ── WrapBlock ────────────────────────────────────
    describe("WrapBlock (wrap)", () => {
        test("WrapBlock is registered", () => {
            expect(activity.blocks.wrap).toBeDefined();
        });
        test("flow runs without error", () => {
            const block = new activity.blocks.wrap();
            expect(() => block.flow([true], logo, turtle, 1)).not.toThrow();
        });
        test("flow sets painter.wrap to true when wrap mode is on", () => {
            const block = new activity.blocks.wrap();
            block.flow(["on", null], logo, turtle, 1);
            expect(turtleObj.painter.wrap).toBe(true);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });
        test("flow sets painter.wrap to false when wrap mode is off", () => {
            turtleObj.painter.wrap = true;
            const block = new activity.blocks.wrap();
            block.flow(["off", null], logo, turtle, 1);
            expect(turtleObj.painter.wrap).toBe(false);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });
    });

    // ── RightBlock extended ──────────────────────────
    describe("RightBlock extended", () => {
        test("RightBlock with 45 degrees", () => {
            const block = new activity.blocks.right();
            block.flow([45], logo, turtle, 1);
            expect(turtleObj.painter.doRight).toHaveBeenCalledWith(45);
        });
        test("RightBlock with 360 degrees", () => {
            const block = new activity.blocks.right();
            block.flow([360], logo, turtle, 1);
            expect(turtleObj.painter.doRight).toHaveBeenCalledWith(360);
        });
    });

    // ── ForwardBlock extended ────────────────────────
    describe("ForwardBlock extended", () => {
        test("ForwardBlock with large value", () => {
            const block = new activity.blocks.forward();
            block.flow([500], logo, turtle, 1);
            expect(turtleObj.painter.doForward).toHaveBeenCalledWith(500);
        });
        test("ForwardBlock with zero", () => {
            const block = new activity.blocks.forward();
            block.flow([0], logo, turtle, 1);
            expect(turtleObj.painter.doForward).toHaveBeenCalledWith(0);
        });
    });

    // ── ArcBlock extended ────────────────────────────
    describe("ArcBlock extended", () => {
        test("ArcBlock with full circle 360 degrees", () => {
            const block = new activity.blocks.arc();
            block.flow([360, 100], logo, turtle, 1);
            expect(turtleObj.painter.doArc).toHaveBeenCalledWith(360, 100);
        });
        test("ArcBlock with small radius", () => {
            const block = new activity.blocks.arc();
            block.flow([45, 10], logo, turtle, 1);
            expect(turtleObj.painter.doArc).toHaveBeenCalledWith(45, 10);
        });
    });

    // ── SetXYBlock extended ──────────────────────────
    describe("SetXYBlock extended", () => {
        test("SetXYBlock with negative coordinates", () => {
            const block = new activity.blocks.setxy();
            block.flow([-100, -200], logo, turtle, 1);
            expect(turtleObj.painter.doSetXY).toHaveBeenCalledWith(-100, -200);
        });
        test("SetXYBlock with zero coordinates", () => {
            const block = new activity.blocks.setxy();
            block.flow([0, 0], logo, turtle, 1);
            expect(turtleObj.painter.doSetXY).toHaveBeenCalledWith(0, 0);
        });
    });

    // ── Forward & Back Out of Bounds & Error Handling ──────
    describe("Forward & Back Out of Bounds & Error Handling", () => {
        test("ForwardBlock reports error when distance > 5000 with wrap off", () => {
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.forward();
            block.flow([6000], logo, turtle, 1);
            expect(activity.errorMsg).toHaveBeenCalled();
        });
        test("ForwardBlock reports NaN error on string argument", () => {
            const block = new activity.blocks.forward();
            block.flow(["far"], logo, turtle, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
        });
        test("BackBlock reports error when distance < -5000 with wrap off", () => {
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.back();
            block.flow([-6000], logo, turtle, 1);
            expect(activity.errorMsg).toHaveBeenCalled();
        });
        test("BackBlock reports NaN error on string argument", () => {
            const block = new activity.blocks.back();
            block.flow(["backwards"], logo, turtle, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
        });
    });

    // ── ArcBlock Out of Bounds & Error Handling ────────
    describe("ArcBlock Out of Bounds & Error Handling", () => {
        test("ArcBlock reports error when radius > 5000 with wrap off", () => {
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.arc();
            block.flow([90, 6000], logo, turtle, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Value must be within -5000 to 5000 when Wrap Mode is off.",
                1
            );
            expect(turtleObj.painter.doArc).not.toHaveBeenCalled();
        });
        test("ArcBlock reports error when radius > 20000 with wrap on", () => {
            turtleObj.painter.wrap = true;
            const block = new activity.blocks.arc();
            block.flow([90, 25000], logo, turtle, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Value must be within -20000 to 20000 when Wrap Mode is on.",
                1
            );
            expect(turtleObj.painter.doArc).not.toHaveBeenCalled();
        });
        test("ArcBlock forwards a large angle to doArc() unmodified — bounding it is doArc()'s responsibility", () => {
            // The angle argument is not validated at the block-dispatch level: an
            // embedded Arc-in-Note block re-reads its angle from block connections
            // at playback time (see embedded-graphics-scheduler.js), independent of
            // whatever value flowed through here, so the only safe place to cap the
            // draw-loop's iteration count is inside doArc() itself.
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.arc();
            block.flow([9000000, 100], logo, turtle, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(turtleObj.painter.doArc).toHaveBeenCalledWith(9000000, 100);
        });
    });

    // ── SuppressOutput Behavior ────────────────────────
    describe("SuppressOutput Behavior (Pen State Isolation)", () => {
        test("ForwardBlock suppresses output by lifting pen temporarily during execution", () => {
            turtleObj.singer.suppressOutput = true;
            turtleObj.painter.penState = true;
            let penStateDuringCall;
            turtleObj.painter.doForward = jest.fn(() => {
                penStateDuringCall = turtleObj.painter.penState;
            });
            const block = new activity.blocks.forward();
            block.flow([50], logo, turtle, 1);
            expect(turtleObj.painter.doForward).toHaveBeenCalledWith(50);
            expect(penStateDuringCall).toBe(false);
            expect(turtleObj.painter.penState).toBe(true);
        });
        test("ScrollXYBlock suppresses output by lifting pen temporarily during execution", () => {
            turtleObj.singer.suppressOutput = true;
            turtleObj.painter.penState = true;
            let penStateDuringCall;
            turtleObj.painter.doScrollXY = jest.fn(() => {
                penStateDuringCall = turtleObj.painter.penState;
            });
            const block = new activity.blocks.scrollxy();
            block.flow([10, 20], logo, turtle, 1);
            expect(turtleObj.painter.doScrollXY).toHaveBeenCalledWith(10, 20);
            expect(penStateDuringCall).toBe(false);
            expect(turtleObj.painter.penState).toBe(true);
        });
        test("ClearBlock suppresses output by moving turtle without painting during execution", () => {
            turtleObj.singer.suppressOutput = true;
            turtleObj.painter.penState = true;
            let penStateDuringCall;
            turtleObj.painter.doSetXY = jest.fn(() => {
                penStateDuringCall = turtleObj.painter.penState;
            });
            const block = new activity.blocks.clear();
            block.flow([], logo, turtle, 1);
            expect(turtleObj.painter.doSetXY).toHaveBeenCalledWith(0, 0);
            expect(turtleObj.painter.doSetHeading).toHaveBeenCalledWith(0);
            expect(penStateDuringCall).toBe(false);
            expect(turtleObj.painter.penState).toBe(true);
        });
    });

    // ── EmbeddedGraphics in NoteBlocks ─────────
    describe("EmbeddedGraphics in NoteBlocks", () => {
        test("ForwardBlock pushes block ID to embeddedGraphics when in note block", () => {
            turtleObj.singer.inNoteBlock = [0];
            turtleObj.singer.embeddedGraphics = [[]];
            const block = new activity.blocks.forward();
            block.flow([100], logo, turtle, 42);
            expect(turtleObj.singer.embeddedGraphics[0]).toContain(42);
        });
        test("RightBlock pushes block ID to embeddedGraphics when in note block", () => {
            turtleObj.singer.inNoteBlock = [0];
            turtleObj.singer.embeddedGraphics = [[]];
            const block = new activity.blocks.right();
            block.flow([90], logo, turtle, 99);
            expect(turtleObj.singer.embeddedGraphics[0]).toContain(99);
        });
    });

    // ── Matrix / PhraseMaker Integration ──────────────
    describe("Matrix / PhraseMaker Integration", () => {
        describe.each([
            ["scrollxy", [10, 20], [10, 20], "doScrollXY"],
            ["arc", [90, 100], [90, 100], "doArc"],
            ["setheading", [45], 45, "doSetHeading"],
            ["setxy", [30, 40], [30, 40], "doSetXY"],
            ["right", [90], 90, "doRight"],
            ["left", [60], 60, "doRight"],
            ["back", [25], 25, "doForward"],
            ["forward", [50], 50, "doForward"]
        ])("%s", (name, args, rowArg, painterMethod) => {
            let block;

            beforeEach(() => {
                logo.inMatrix = true;
                activity.blocks.blockList[1] = { name };
                block = new activity.blocks[name]();
            });

            test("records a row with the original argument shape without painting", () => {
                const flowArgs = [...args];
                block.flow(flowArgs, logo, turtle, 1);
                flowArgs[0] = 999;

                expect(logo.phraseMaker.addRowBlock).toHaveBeenCalledTimes(1);
                expect(logo.phraseMaker.addRowBlock).toHaveBeenCalledWith(1);
                expect(logo.pitchBlocks).toEqual([1]);
                expect(logo.phraseMaker.rowLabels).toEqual([name]);
                expect(logo.phraseMaker.rowArgs).toEqual([rowArg]);
                expect(turtleObj.painter[painterMethod]).not.toHaveBeenCalled();
            });

            test("records repeated rows while tracking each block only once", () => {
                logo.pitchBlocks = [99];
                block.flow(args, logo, turtle, 1);
                block.flow(args, logo, turtle, 1);

                expect(logo.phraseMaker.addRowBlock.mock.calls).toEqual([[1], [1]]);
                expect(logo.pitchBlocks).toEqual([99, 1]);
                expect(logo.phraseMaker.rowLabels).toEqual([name, name]);
                expect(logo.phraseMaker.rowArgs).toEqual([rowArg, rowArg]);
            });

            test("records the matrix row instead of queuing embedded graphics", () => {
                turtleObj.singer.inNoteBlock = [0];
                block.flow(args, logo, turtle, 1);

                expect(logo.phraseMaker.rowLabels).toEqual([name]);
                expect(logo.phraseMaker.rowArgs).toEqual([rowArg]);
                expect(turtleObj.singer.embeddedGraphics[0]).toEqual([]);
                expect(turtleObj.painter[painterMethod]).not.toHaveBeenCalled();
            });

            test.each(args.map((_, index) => [index]))(
                "rejects a string at argument %i before recording or painting",
                index => {
                    const invalidArgs = [...args];
                    invalidArgs[index] = "invalid";
                    block.flow(invalidArgs, logo, turtle, 1);

                    expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                    expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();
                    expect(logo.pitchBlocks).toEqual([]);
                    expect(logo.phraseMaker.rowLabels).toEqual([]);
                    expect(logo.phraseMaker.rowArgs).toEqual([]);
                    expect(turtleObj.painter[painterMethod]).not.toHaveBeenCalled();
                }
            );

            test.each(
                [NaN, Infinity, -Infinity, null, undefined].flatMap(invalidValue =>
                    args.map((_, index) => [index, invalidValue])
                )
            )("rejects argument %i = %s before recording or painting", (index, invalidValue) => {
                const invalidArgs = [...args];
                invalidArgs[index] = invalidValue;
                block.flow(invalidArgs, logo, turtle, 1);

                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();
                expect(logo.pitchBlocks).toEqual([]);
                expect(logo.phraseMaker.rowLabels).toEqual([]);
                expect(logo.phraseMaker.rowArgs).toEqual([]);
                expect(turtleObj.painter[painterMethod]).not.toHaveBeenCalled();
            });
        });

        describe.each([
            ["arc", [90, 100], "doArc"],
            ["setxy", [30, 40], "doSetXY"],
            ["back", [25], "doForward"],
            ["forward", [50], "doForward"]
        ])("%s bounded infinity rejection across wrap modes", (name, args, painterMethod) => {
            let block;

            beforeEach(() => {
                logo.inMatrix = true;
                activity.blocks.blockList[1] = { name };
                block = new activity.blocks[name]();
            });

            test.each(
                [false, true, null].flatMap(wrap =>
                    [Infinity, -Infinity].flatMap(nonFinite =>
                        args.map((_, index) => [wrap, index, nonFinite])
                    )
                )
            )(
                "rejects wrap=%s arg %i = %s with NANERRORMSG before bounds check",
                (wrap, index, nonFinite) => {
                    turtleObj.painter.wrap = wrap;
                    const invalidArgs = [...args];
                    invalidArgs[index] = nonFinite;
                    block.flow(invalidArgs, logo, turtle, 1);

                    expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 1);
                    expect(logo.phraseMaker.addRowBlock).not.toHaveBeenCalled();
                    expect(logo.pitchBlocks).toEqual([]);
                    expect(logo.phraseMaker.rowLabels).toEqual([]);
                    expect(logo.phraseMaker.rowArgs).toEqual([]);
                    expect(turtleObj.painter[painterMethod]).not.toHaveBeenCalled();
                }
            );
        });
    });

    // ── WrapBlock (wrap) Extended ──────────────────────
    describe("WrapBlock (wrap) Extended", () => {
        test("WrapBlock enables wrap mode when args[0] is 'on'", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            const block = new activity.blocks.wrap();
            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                10,
                turtle,
                "_wrap_" + turtle + "_10"
            );
        });
        test("WrapBlock disables wrap mode when args[0] is 'off'", () => {
            const block = new activity.blocks.wrap();
            block.flow(["off", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(false);
        });
        test("WrapBlock reports error when args[0] is null", () => {
            const block = new activity.blocks.wrap();
            block.flow([null, 2], logo, turtle, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });
        test("WrapBlock returns undefined when args[1] is missing", () => {
            const block = new activity.blocks.wrap();
            const res = block.flow(["on"], logo, turtle, 10);
            expect(res).toBeUndefined();
        });
        test("WrapBlock restores previous wrap state when clamp listener executes", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            turtleObj.painter.wrap = null;
            const block = new activity.blocks.wrap();
            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);

            const listener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_10"
            )[2];
            listener();
            expect(turtleObj.painter.wrap).toBeNull();
        });
        test("WrapBlock preserves outer wrap state across nested invocations on the same turtle", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            activity.blocks.blockList[20] = { name: "wrap" };
            turtleObj.painter.wrap = null;
            const block = new activity.blocks.wrap();

            // Enter outer clamp: wrap on
            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);
            const outerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_10"
            )[2];

            // Enter inner clamp: wrap off
            block.flow(["off", 3], logo, turtle, 20);
            expect(turtleObj.painter.wrap).toBe(false);
            const innerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_20"
            )[2];

            // Inner clamp completes: must restore outer clamp's wrap state (true)
            innerListener();
            expect(turtleObj.painter.wrap).toBe(true);

            // Outer clamp completes: restores initial wrap state (null)
            outerListener();
            expect(turtleObj.painter.wrap).toBeNull();
        });
        test("WrapBlock preserves outer wrap state when nested clamp also has wrap 'on'", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            activity.blocks.blockList[20] = { name: "wrap" };
            turtleObj.painter.wrap = null;
            const block = new activity.blocks.wrap();

            // Enter outer clamp: wrap on
            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);
            const outerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_10"
            )[2];

            // Enter inner clamp: wrap on
            block.flow(["on", 3], logo, turtle, 20);
            expect(turtleObj.painter.wrap).toBe(true);
            const innerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_20"
            )[2];

            // Inner clamp completes: must NOT clear to null; outer clamp is still active
            innerListener();
            expect(turtleObj.painter.wrap).toBe(true);

            // Outer clamp completes: restores initial wrap state (null)
            outerListener();
            expect(turtleObj.painter.wrap).toBeNull();
        });
        test("WrapBlock supports 3 levels of nesting with correct LIFO restoration", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            activity.blocks.blockList[20] = { name: "wrap" };
            activity.blocks.blockList[30] = { name: "wrap" };
            turtleObj.painter.wrap = null;
            const block = new activity.blocks.wrap();

            // Level 1: on
            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);
            const listenerL1 = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_10"
            )[2];

            // Level 2: off
            block.flow(["off", 2], logo, turtle, 20);
            expect(turtleObj.painter.wrap).toBe(false);
            const listenerL2 = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_20"
            )[2];

            // Level 3: on
            block.flow(["on", 2], logo, turtle, 30);
            expect(turtleObj.painter.wrap).toBe(true);
            const listenerL3 = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_30"
            )[2];

            // Exit Level 3 -> restores Level 2 (false)
            listenerL3();
            expect(turtleObj.painter.wrap).toBe(false);

            // Exit Level 2 -> restores Level 1 (true)
            listenerL2();
            expect(turtleObj.painter.wrap).toBe(true);

            // Exit Level 1 -> restores initial (null)
            listenerL1();
            expect(turtleObj.painter.wrap).toBeNull();
        });
        test("WrapBlock preserves non-null initial wrap state after clamp completion", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.wrap();

            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);

            const listener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_10"
            )[2];
            listener();
            expect(turtleObj.painter.wrap).toBe(false);
        });
        test("nested WrapBlocks in a Note queue each change of wrap in turn with the graphics", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            activity.blocks.blockList[20] = { name: "wrap" };
            turtleObj.painter.wrap = null;
            turtleObj.singer.inNoteBlock = [0];
            const wrap = new activity.blocks.wrap();
            const forward = new activity.blocks.forward();
            const end = blk =>
                logo.setTurtleListener.mock.calls.find(
                    call => call[1] === `_wrap_${turtle}_${blk}`
                )[2]();

            wrap.flow(["off", 2], logo, turtle, 10);
            forward.flow([100], logo, turtle, 1);
            wrap.flow(["on", 2], logo, turtle, 20);
            forward.flow([100], logo, turtle, 2);
            end(20);
            end(10);

            expect(turtleObj.singer.embeddedGraphics[0]).toEqual([
                { blk: 10, wrap: false },
                1,
                { blk: 20, wrap: true },
                2,
                { blk: 20, wrap: false },
                { blk: 10, wrap: null }
            ]);
            expect(turtleObj.painter.wrap).toBeNull();
        });
        test("WrapBlock isolates listener names across different turtles", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            const otherTurtle = 1;
            const otherTurtleObj = {
                painter: { wrap: null },
                singer: { inNoteBlock: [], embeddedGraphics: {} }
            };
            activity.turtles.ithTurtle = jest.fn(t =>
                t === otherTurtle ? otherTurtleObj : turtleObj
            );

            const block = new activity.blocks.wrap();
            block.flow(["on", 2], logo, turtle, 10);
            block.flow(["off", 2], logo, otherTurtle, 10);

            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                turtle,
                "_wrap_" + turtle + "_10",
                expect.any(Function)
            );
            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                otherTurtle,
                "_wrap_" + otherTurtle + "_10",
                expect.any(Function)
            );
            expect(turtleObj.painter.wrap).toBe(true);
            expect(otherTurtleObj.painter.wrap).toBe(false);
        });
        test("WrapBlock falls back to _wrap_<turtle> when blk is undefined", () => {
            const block = new activity.blocks.wrap();
            block.flow(["on", 2], logo, turtle);
            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                turtle,
                "_wrap_" + turtle,
                expect.any(Function)
            );
        });
        test("WrapBlock registers listener on mouse when MusicBlocks.isRun is true and blk is not in blockList", () => {
            const origIsRun = MusicBlocks.isRun;
            try {
                MusicBlocks.isRun = true;
                const fakeMouse = { MB: { listeners: [] } };
                Mouse.getMouseFromTurtle.mockReturnValueOnce(fakeMouse);

                const block = new activity.blocks.wrap();
                block.flow(["on", 2], logo, turtle);
                expect(fakeMouse.MB.listeners).toContain("_wrap_" + turtle);
            } finally {
                MusicBlocks.isRun = origIsRun;
            }
        });
        test("WrapBlock handles MusicBlocks.isRun true when Mouse.getMouseFromTurtle returns null", () => {
            const origIsRun = MusicBlocks.isRun;
            try {
                MusicBlocks.isRun = true;
                Mouse.getMouseFromTurtle.mockReturnValueOnce(null);

                const block = new activity.blocks.wrap();
                block.flow(["on", 2], logo, turtle);
                expect(turtleObj.painter.wrap).toBe(true);
            } finally {
                MusicBlocks.isRun = origIsRun;
            }
        });
        test("WrapBlock listener is idempotent when _wrapStack is already empty", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 15] };
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.wrap();

            block.flow(["on", 2], logo, turtle, 10);
            expect(turtleObj.painter.wrap).toBe(true);

            const listener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === "_wrap_" + turtle + "_10"
            )[2];
            listener();
            expect(turtleObj.painter.wrap).toBe(false);

            turtleObj.painter.wrap = false;
            listener();
            expect(turtleObj.painter.wrap).toBe(false);
        });
    });

    // ── WrapBlock Lifecycle, Nesting & Logo Integration ──────
    describe("WrapBlock Lifecycle, Nesting & Logo Integration", () => {
        let stage;
        let realTurtle;

        function createStage() {
            const _listeners = {};
            return {
                _listeners,
                addEventListener: jest.fn((name, fn) => {
                    if (!_listeners[name]) _listeners[name] = [];
                    _listeners[name].push(fn);
                }),
                removeEventListener: jest.fn((name, fn) => {
                    if (_listeners[name]) {
                        _listeners[name] = _listeners[name].filter(f => f !== fn);
                        if (_listeners[name].length === 0) {
                            delete _listeners[name];
                        }
                    }
                }),
                dispatchEvent: jest.fn(name => {
                    const list = _listeners[name] ? [..._listeners[name]] : [];
                    for (const fn of list) {
                        fn();
                    }
                })
            };
        }

        function createTurtleState(initialWrap = null) {
            return {
                singer: {
                    inNoteBlock: [],
                    backward: [],
                    suppressOutput: false,
                    justCounting: [],
                    embeddedGraphics: [[]],
                    runningFromEvent: false,
                    dropPendingNotes: jest.fn()
                },
                painter: {
                    wrap: initialWrap,
                    closeSVG: jest.fn()
                },
                listeners: {},
                endOfClampSignals: {},
                butNotThese: {},
                calculating: 0,
                queue: [],
                parentFlowQueue: [],
                unhighlightQueue: [],
                parameterQueue: [],
                actionBoundaries: [],
                delayTimeout: null,
                _transportEventId: null,
                runGeneration: 0,
                running: false
            };
        }

        function attachRealListenerSystem(turMap) {
            activity.stage = stage;
            logo.stage = stage;
            activity.turtles.ithTurtle = jest.fn(t => turMap[t]);
            activity.turtles.getTurtle = jest.fn(t => turMap[t]);
            logo.setTurtleListener = (turtleIndex, listenerName, listener, persistent = false) => {
                const tur = activity.turtles.ithTurtle(turtleIndex);
                const targetStage = logo.stage || activity.stage;
                if (listenerName in tur.listeners) {
                    targetStage.removeEventListener(
                        listenerName,
                        tur.listeners[listenerName],
                        false
                    );
                }
                listener.persistent = persistent;
                tur.listeners[listenerName] = listener;
                targetStage.addEventListener(listenerName, listener, false);
            };
            logo.setDispatchBlock = (blk, turtleIndex, listenerName) => {
                const tur = activity.turtles.ithTurtle(turtleIndex);
                const blkObj = activity.blocks.blockList[blk];
                const nextBlock = blkObj.connections[blkObj.connections.length - 1];
                if (nextBlock !== null) {
                    if (nextBlock in tur.endOfClampSignals) {
                        tur.endOfClampSignals[nextBlock].push(listenerName);
                    } else {
                        tur.endOfClampSignals[nextBlock] = [listenerName];
                    }
                }
            };
        }

        beforeEach(() => {
            stage = createStage();
            realTurtle = createTurtleState(null);
            attachRealListenerSystem({ 0: realTurtle });
        });

        test("same WrapBlock recursively executing itself unwinds _wrapStack back to baseline", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            for (const baseline of [null, false, true]) {
                realTurtle.painter.wrap = baseline;
                realTurtle.painter._wrapStack = [];

                // Outer activation of blk 10 ("on")
                block.flow(["on", 2], logo, 0, 10);
                expect(realTurtle.painter.wrap).toBe(true);
                expect(Object.keys(realTurtle.listeners)).toEqual(["_wrap_0_10"]);

                // Recursive activation of the same blk 10 ("off") before outer completes
                block.flow(["off", 2], logo, 0, 10);
                expect(realTurtle.painter.wrap).toBe(false);
                expect(Object.keys(realTurtle.listeners)).toEqual(["_wrap_0_10"]);

                // Inner completion pops outer's active "on" state
                stage.dispatchEvent("_wrap_0_10");
                expect(realTurtle.painter.wrap).toBe(true);

                // Outer completion pops the original baseline
                stage.dispatchEvent("_wrap_0_10");
                expect(realTurtle.painter.wrap).toBe(baseline);
                expect(realTurtle.painter._wrapStack).toEqual([]);
            }
        });

        test("recursive activation of same WrapBlock with both modes 'on' restores baseline", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            realTurtle.painter.wrap = false;
            block.flow(["on", 2], logo, 0, 10);
            block.flow(["on", 2], logo, 0, 10);
            expect(realTurtle.painter.wrap).toBe(true);

            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(true);

            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(false);
            expect(realTurtle.painter._wrapStack).toEqual([]);
        });

        test("multiple turtles maintain isolated wrap state, stacks, and listeners", () => {
            const turtle1 = createTurtleState(false);
            attachRealListenerSystem({ 0: realTurtle, 1: turtle1 });
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            activity.blocks.blockList[20] = { name: "wrap", connections: [null, null, 3, 21] };
            const block = new activity.blocks.wrap();

            // Turtle 0: on (blk 10) -> off (blk 20)
            block.flow(["on", 2], logo, 0, 10);
            block.flow(["off", 3], logo, 0, 20);

            // Turtle 1: off (blk 10) -> on (blk 20)
            block.flow(["off", 2], logo, 1, 10);
            block.flow(["on", 3], logo, 1, 20);

            expect(realTurtle.painter.wrap).toBe(false);
            expect(turtle1.painter.wrap).toBe(true);

            // Exit turtle 0 clamps in LIFO order; turtle 1 stays unaffected
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBe(true);
            expect(turtle1.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBeNull();
            expect(turtle1.painter.wrap).toBe(true);

            // Exit turtle 1 clamps in LIFO order
            stage.dispatchEvent("_wrap_1_20");
            expect(turtle1.painter.wrap).toBe(false);
            stage.dispatchEvent("_wrap_1_10");
            expect(turtle1.painter.wrap).toBe(false);
        });

        function withRealLogo(fn) {
            const savedGlobals = new Map();
            const installGlobal = (key, value) => {
                if (!savedGlobals.has(key)) {
                    savedGlobals.set(key, {
                        existed: Object.prototype.hasOwnProperty.call(global, key),
                        value: global[key]
                    });
                }
                global[key] = value;
            };

            try {
                installGlobal(
                    "Notation",
                    jest.fn().mockImplementation(() => ({
                        notationStaging: {},
                        notationDrumStaging: {},
                        pickupPoint: {},
                        pickupPOW2: {}
                    }))
                );
                installGlobal(
                    "Synth",
                    jest.fn().mockImplementation(() => ({
                        stop: jest.fn(),
                        stopSound: jest.fn(),
                        disposeAllInstruments: jest.fn(),
                        recorder: null,
                        transport: { isAvailable: false }
                    }))
                );
                installGlobal("Singer", {});
                installGlobal(
                    "EmbeddedGraphicsScheduler",
                    require("../../embedded-graphics-scheduler").EmbeddedGraphicsScheduler
                );
                const logoConstants = require("../../logoconstants");
                for (const [key, value] of Object.entries(logoConstants)) {
                    installGlobal(key, value);
                }

                let RealLogo;
                jest.isolateModules(() => {
                    RealLogo = require("../../logo").Logo;
                });

                fn(RealLogo);
            } finally {
                for (const [key, snapshot] of savedGlobals.entries()) {
                    if (snapshot.existed) {
                        global[key] = snapshot.value;
                    } else {
                        delete global[key];
                    }
                }
            }
        }

        test("Stop inside Wrap on clamp preserves pre-clamp baseline for subsequent Wrap off + Forward(6000)", () => {
            withRealLogo(RealLogo => {
                const tur0 = {
                    ...createTurtleState(null),
                    painter: {
                        wrap: null,
                        doForward: jest.fn(),
                        closeSVG: jest.fn()
                    },
                    singer: {
                        inNoteBlock: [],
                        backward: [],
                        suppressOutput: false,
                        justCounting: [],
                        embeddedGraphics: [[]],
                        runningFromEvent: false,
                        dropPendingNotes: jest.fn(),
                        killAllVoices: jest.fn()
                    }
                };
                const realActivity = {
                    blocks: {
                        blockList: {
                            10: { name: "wrap", connections: [null, null, 20, 15] },
                            15: { name: "hidden", connections: [10, null] },
                            20: { name: "forward", connections: [10, null, null] },
                            30: { name: "wrap", connections: [null, null, 31, 35] },
                            31: { name: "forward", connections: [30, null, null] },
                            35: { name: "hidden", connections: [30, null] },
                            40: { name: "forward", connections: [35, null, null] }
                        },
                        sameGeneration: jest.fn(() => false),
                        visible: false,
                        bringToTop: jest.fn()
                    },
                    turtles: {
                        turtleList: [tur0],
                        ithTurtle: jest.fn(() => tur0),
                        getTurtle: jest.fn(() => tur0),
                        companionTurtle: jest.fn(() => 0),
                        running: jest.fn(() => false),
                        markAllAsStopped: jest.fn()
                    },
                    stage,
                    errorMsg: jest.fn(),
                    onStopTurtle: jest.fn()
                };

                setupGraphicsBlocks(realActivity);
                const realLogo = new RealLogo(realActivity);
                const wrapBlock = new realActivity.blocks.wrap();
                const forwardBlock = new realActivity.blocks.forward();

                // Register an unrelated persistent Listen handler and another clamp listener to ensure
                // Stop restores Wrap baseline without dispatching unrelated clamp signals.
                const persistentListener = jest.fn();
                const unrelatedClampListener = jest.fn();
                realLogo.setTurtleListener(0, "click_listen", persistentListener, true);
                realLogo.setTurtleListener(0, "_volume_0_99", unrelatedClampListener, false);

                // Toolbar Wrap off, so the restored null baseline means off
                global.WRAP = false;

                // Run 1: enter Wrap "on", then press Stop before the clamp finishes
                wrapBlock.flow(["on", 20], realLogo, 0, 10);
                expect(tur0.painter.wrap).toBe(true);
                realLogo.doStopTurtles();
                // Repeated Stop stays idempotent and keeps baseline & persistent listener intact
                realLogo.doStopTurtles();

                expect(tur0.painter.wrap).toBeNull();
                expect(unrelatedClampListener).not.toHaveBeenCalled();
                expect(persistentListener).not.toHaveBeenCalled();
                expect(tur0.listeners).toEqual({ click_listen: persistentListener });

                // Immediate unclamped Forward(6000) BEFORE any subsequent Wrap must be rejected
                forwardBlock.flow([6000], realLogo, 0, 40);
                expect(realActivity.errorMsg).toHaveBeenCalledTimes(1);
                expect(realActivity.errorMsg).toHaveBeenCalledWith(
                    "Value must be within -5000 to 5000 when Wrap Mode is off.",
                    40
                );
                expect(tur0.painter.doForward).not.toHaveBeenCalled();

                // Run 2: run Wrap "off" without manually resetting painter.wrap
                wrapBlock.flow(["off", 31], realLogo, 0, 30);
                expect(tur0.painter.wrap).toBe(false);
                // Exit Wrap "off" clamp -> must restore pre-Run-1 baseline (null), NOT true
                stage.dispatchEvent("_wrap_0_30");
                expect(tur0.painter.wrap).toBeNull();

                // Subsequent unclamped Forward(6000) is still rejected
                forwardBlock.flow([6000], realLogo, 0, 40);
                expect(realActivity.errorMsg).toHaveBeenCalledTimes(2);
                expect(tur0.painter.doForward).not.toHaveBeenCalled();

                // Non-null baseline (false): Stop inside Wrap("on") restores false baseline
                tur0.painter.wrap = false;
                tur0.painter._wrapStack = [];
                wrapBlock.flow(["on", 20], realLogo, 0, 10);
                expect(tur0.painter.wrap).toBe(true);
                realLogo.doStopTurtles();
                expect(tur0.painter.wrap).toBe(false);
                expect(tur0.painter._wrapStack).toEqual([]);
            });
        });

        test("nested distinct Wrap blocks preserve outer wrap state after inner exit through real Logo execution", () => {
            withRealLogo(RealLogo => {
                const tur0 = {
                    ...createTurtleState(null),
                    painter: {
                        wrap: null,
                        doForward: jest.fn(),
                        closeSVG: jest.fn()
                    }
                };
                const observations = [];

                const makeLogoBlock = (
                    name,
                    connections,
                    flowFn,
                    args = 0,
                    dockTypes = [null]
                ) => ({
                    name,
                    connections,
                    protoblock: {
                        args,
                        dockTypes,
                        flow: flowFn
                    },
                    isValueBlock: () => false,
                    isArgBlock: () => false
                });

                const realActivity = {
                    blocks: {
                        blockList: {},
                        sameGeneration: jest.fn(() => false),
                        visible: false,
                        unhighlight: jest.fn(),
                        highlight: jest.fn()
                    },
                    turtles: {
                        turtleList: [tur0],
                        ithTurtle: jest.fn(() => tur0),
                        getTurtle: jest.fn(() => tur0),
                        companionTurtle: jest.fn(() => 0),
                        running: jest.fn(() => false)
                    },
                    stage,
                    errorMsg: jest.fn(),
                    onStopTurtle: jest.fn()
                };

                setupGraphicsBlocks(realActivity);
                const wrapInstance = new realActivity.blocks.wrap();
                const forwardInstance = new realActivity.blocks.forward();

                // Outer Wrap (10, "on") -> Inner Wrap (20, "off") -> Inner hidden (25) -> Forward(6000) -> Outer hidden (15)
                realActivity.blocks.blockList = {
                    10: makeLogoBlock(
                        "wrap",
                        [null, 11, 20, 15],
                        (args, l, t, b) => {
                            const res = wrapInstance.flow([args[0], args[1]], l, t, b);
                            observations.push({ event: "enterOuter", wrap: tur0.painter.wrap });
                            return res;
                        },
                        2,
                        [null, "textin", "in"]
                    ),
                    11: {
                        name: "wrapmode",
                        value: "on",
                        connections: [10],
                        protoblock: { args: 0, dockTypes: ["textout"] },
                        isValueBlock: () => true,
                        isArgBlock: () => true
                    },
                    15: makeLogoBlock("hidden", [10, null], () => undefined),
                    20: makeLogoBlock(
                        "wrap",
                        [10, 21, 22, 25],
                        (args, l, t, b) => {
                            const res = wrapInstance.flow([args[0], args[1]], l, t, b);
                            observations.push({ event: "enterInner", wrap: tur0.painter.wrap });
                            return res;
                        },
                        2,
                        [null, "textin", "in"]
                    ),
                    21: {
                        name: "wrapmode",
                        value: "off",
                        connections: [20],
                        protoblock: { args: 0, dockTypes: ["textout"] },
                        isValueBlock: () => true,
                        isArgBlock: () => true
                    },
                    22: makeLogoBlock("noop", [20, null], () => undefined),
                    25: makeLogoBlock("hidden", [20, 40], () => undefined),
                    40: makeLogoBlock(
                        "forward",
                        [25, 41, null],
                        (args, l, t, b) => {
                            observations.push({
                                event: "afterInnerBeforeOuter",
                                wrap: tur0.painter.wrap
                            });
                            return forwardInstance.flow([6000], l, t, b);
                        },
                        1,
                        [null, "numberin"]
                    ),
                    41: {
                        name: "number",
                        value: 6000,
                        connections: [40],
                        protoblock: { args: 0, dockTypes: ["numberout"] },
                        isValueBlock: () => true,
                        isArgBlock: () => true
                    }
                };

                const realLogo = new RealLogo(realActivity);
                realLogo.turtleDelay = 0;

                for (const baseline of [null, false, true]) {
                    observations.length = 0;
                    tur0.painter.wrap = baseline;
                    tur0.painter._wrapStack = [];
                    tur0.painter.doForward.mockClear();
                    realActivity.errorMsg.mockClear();
                    realLogo.clearTurtleListeners();

                    realLogo.runFromBlockNow(realLogo, 0, 10, 1, null, 0);

                    expect(observations).toEqual([
                        { event: "enterOuter", wrap: true },
                        { event: "enterInner", wrap: false },
                        { event: "afterInnerBeforeOuter", wrap: true }
                    ]);
                    expect(tur0.painter.wrap).toBe(baseline);
                    expect(tur0.painter._wrapStack).toEqual([]);
                    expect(realActivity.errorMsg).not.toHaveBeenCalled();
                    expect(tur0.painter.doForward).toHaveBeenCalledTimes(1);
                    expect(tur0.painter.doForward).toHaveBeenCalledWith(6000);
                }
            });
        });

        test("return inside nested Wrap action unwinds inner clamp and restores outer wrap state", () => {
            withRealLogo(RealLogo => {
                const tur0 = {
                    ...createTurtleState(null),
                    painter: {
                        wrap: null,
                        doForward: jest.fn(),
                        closeSVG: jest.fn()
                    }
                };
                let wrapAfterReturn = "unset";

                const makeLogoBlock = (
                    name,
                    connections,
                    flowFn,
                    args = 0,
                    dockTypes = [null]
                ) => ({
                    name,
                    connections,
                    protoblock: { args, dockTypes, flow: flowFn },
                    isValueBlock: () => false,
                    isArgBlock: () => false
                });

                const realActivity = {
                    blocks: {
                        blockList: {},
                        sameGeneration: jest.fn(() => false),
                        visible: false,
                        unhighlight: jest.fn(),
                        highlight: jest.fn()
                    },
                    turtles: {
                        turtleList: [tur0],
                        ithTurtle: jest.fn(() => tur0),
                        getTurtle: jest.fn(() => tur0),
                        companionTurtle: jest.fn(() => 0),
                        running: jest.fn(() => false)
                    },
                    stage,
                    errorMsg: jest.fn(),
                    onStopTurtle: jest.fn()
                };

                setupGraphicsBlocks(realActivity);
                const wrapInstance = new realActivity.blocks.wrap();

                // Outer Wrap (10, "on") -> do(25) -> action Wrap (20, "off") -> return(30); then noop(40) inside outer Wrap
                realActivity.blocks.blockList = {
                    10: makeLogoBlock(
                        "wrap",
                        [null, 11, 25, 15],
                        (args, l, t, b) => wrapInstance.flow([args[0], args[1]], l, t, b),
                        2,
                        [null, "textin", "in"]
                    ),
                    11: {
                        name: "wrapmode",
                        value: "on",
                        connections: [10],
                        protoblock: { args: 0, dockTypes: ["textout"] },
                        isValueBlock: () => true,
                        isArgBlock: () => true
                    },
                    15: makeLogoBlock("hidden", [10, null], () => undefined),
                    20: makeLogoBlock(
                        "wrap",
                        [null, 21, 30, 29],
                        (args, l, t, b) => wrapInstance.flow([args[0], args[1]], l, t, b),
                        2,
                        [null, "textin", "in"]
                    ),
                    21: {
                        name: "wrapmode",
                        value: "off",
                        connections: [20],
                        protoblock: { args: 0, dockTypes: ["textout"] },
                        isValueBlock: () => true,
                        isArgBlock: () => true
                    },
                    25: makeLogoBlock("do", [10, 40], () => [20, 1]),
                    29: makeLogoBlock("hidden", [20, null], () => undefined),
                    30: makeLogoBlock("return", [20, null], () => [null, null, true]),
                    40: makeLogoBlock("noop", [25, null], () => {
                        wrapAfterReturn = tur0.painter.wrap;
                    })
                };

                const realLogo = new RealLogo(realActivity);
                realLogo.turtleDelay = 0;
                realLogo.runFromBlockNow(realLogo, 0, 10, 1, null, 0);

                expect(wrapAfterReturn).toBe(true);
                expect(tur0.painter.wrap).toBeNull();
                expect(tur0.painter._wrapStack).toEqual([]);
            });
        });

        test("run termination via real Logo.dispatchUnissuedSignals and Logo.stopTurtleRun restores baseline wrap state", () => {
            withRealLogo(RealLogo => {
                const tur0 = createTurtleState(null);
                const realActivity = {
                    blocks: {
                        blockList: {
                            // Outer wrap (blk 10) has nextBlock = 15 (smaller than inner nextBlock = 25)
                            // so dispatchUnissuedSignals() dispatches outer BEFORE inner.
                            10: { name: "wrap", connections: [null, null, 20, 15] },
                            15: { name: "hidden", connections: [10, null] },
                            20: { name: "wrap", connections: [10, null, null, 25] },
                            25: { name: "hidden", connections: [20, null] }
                        },
                        sameGeneration: jest.fn(() => false)
                    },
                    turtles: {
                        turtleList: [tur0],
                        ithTurtle: jest.fn(() => tur0),
                        getTurtle: jest.fn(() => tur0),
                        companionTurtle: jest.fn(() => 0),
                        running: jest.fn(() => false)
                    },
                    stage,
                    errorMsg: jest.fn(),
                    onStopTurtle: jest.fn()
                };

                setupGraphicsBlocks(realActivity);
                const realLogo = new RealLogo(realActivity);
                const wrapBlock = new realActivity.blocks.wrap();

                // Scenario A: Distinct nested wrap clamps terminated with unissued signals
                wrapBlock.flow(["on", 20], realLogo, 0, 10);
                wrapBlock.flow(["off", null], realLogo, 0, 20);
                expect(tur0.painter.wrap).toBe(false);
                expect(Object.keys(tur0.endOfClampSignals)).toEqual(["15", "25"]);

                // dispatchUnissuedSignals iterates ascending keys ("15" then "25") and unwinds _wrapStack to baseline
                realLogo.dispatchUnissuedSignals(tur0);
                expect(tur0.painter.wrap).toBeNull();
                expect(tur0.painter._wrapStack).toEqual([]);

                // Scenario B: Recursive same-block wrap clamps interrupted via stopTurtleRun
                tur0.endOfClampSignals = {};
                tur0.butNotThese = {};
                tur0.painter.wrap = false;
                tur0.painter._wrapStack = [];

                wrapBlock.flow(["on", 20], realLogo, 0, 10);
                wrapBlock.flow(["off", null], realLogo, 0, 10);
                expect(tur0.painter.wrap).toBe(false);
                expect(tur0.endOfClampSignals[15]).toHaveLength(2);

                realLogo.stopTurtleRun(0);
                expect(tur0.painter.wrap).toBe(false);
                expect(tur0.painter._wrapStack).toEqual([]);
                expect(tur0.endOfClampSignals).toEqual({});
            });
        });
    });

    // ── StatusMatrix Connection Tests ────────────────
    describe("StatusMatrix & Print Connection Behavior", () => {
        test("HeadingBlock pushes statusField when parent is print in status matrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList = {
                0: { connections: [1] },
                1: { name: "print" }
            };
            const block = new activity.blocks.heading();
            block.arg(logo, turtle, 0);
            expect(logo.statusFields).toContainEqual([0, "heading"]);
        });

        test("XBlock pushes statusField when parent is print in status matrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList = {
                0: { connections: [1] },
                1: { name: "print" }
            };
            const block = new activity.blocks.x();
            block.arg(logo, turtle, 0);
            expect(logo.statusFields).toContainEqual([0, "x"]);
        });

        test("YBlock pushes statusField when parent is print in status matrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList = {
                0: { connections: [1] },
                1: { name: "print" }
            };
            const block = new activity.blocks.y();
            block.arg(logo, turtle, 0);
            expect(logo.statusFields).toContainEqual([0, "y"]);
        });
    });

    // ── Help String Context Tests ────────────────────
    describe("Help String Terminology Contexts", () => {
        test("HeadingBlock asserts mouse vs turtle terminology based on _THIS_IS_MUSIC_BLOCKS_", () => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            const mouseBlock = new activity.blocks.heading();
            expect(mouseBlock.setHelpString).toHaveBeenCalledWith([
                "The Heading block returns the orientation of the mouse.",
                "documentation",
                ""
            ]);

            global._THIS_IS_MUSIC_BLOCKS_ = false;
            const turtleBlock = new activity.blocks.heading();
            expect(turtleBlock.setHelpString).toHaveBeenCalledWith([
                "The Heading block returns the orientation of the turtle.",
                "documentation",
                ""
            ]);
        });

        test("XBlock asserts mouse vs turtle terminology based on _THIS_IS_MUSIC_BLOCKS_", () => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            const mouseBlock = new activity.blocks.x();
            expect(mouseBlock.setHelpString).toHaveBeenCalledWith([
                "The X block returns the horizontal position of the mouse.",
                "documentation",
                null,
                "xyhelp"
            ]);

            global._THIS_IS_MUSIC_BLOCKS_ = false;
            const turtleBlock = new activity.blocks.x();
            expect(turtleBlock.setHelpString).toHaveBeenCalledWith([
                "The X block returns the horizontal position of the turtle.",
                "documentation",
                null,
                "xyhelp"
            ]);
        });

        test("YBlock asserts mouse vs turtle terminology based on _THIS_IS_MUSIC_BLOCKS_", () => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            const mouseBlock = new activity.blocks.y();
            expect(mouseBlock.setHelpString).toHaveBeenCalledWith([
                "The Y block returns the vertical position of the mouse.",
                "documentation",
                null,
                "xyhelp"
            ]);

            global._THIS_IS_MUSIC_BLOCKS_ = false;
            const turtleBlock = new activity.blocks.y();
            expect(turtleBlock.setHelpString).toHaveBeenCalledWith([
                "The Y block returns the vertical position of the turtle.",
                "documentation",
                null,
                "xyhelp"
            ]);
        });
    });
});
