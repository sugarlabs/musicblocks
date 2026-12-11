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
    let activity, logo, turtle, turtleObj;

    beforeEach(() => {
        turtle = 0;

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
        test("arg returns true when wrap is on", () => {
            turtleObj.painter.wrap = true;
            const block = new activity.blocks.wrapmode();
            expect(block.arg(logo, turtle, 0)).toBe(true);
        });
        test("arg returns false when wrap is off", () => {
            turtleObj.painter.wrap = false;
            const block = new activity.blocks.wrapmode();
            expect(block.arg(logo, turtle, 0)).toBe(false);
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
        test("WrapBlock isolates listener names across different turtles", () => {
            activity.blocks.blockList[10] = { name: "wrap" };
            const otherTurtle = 1;
            const otherTurtleObj = {
                painter: { wrap: null },
                singer: { embeddedGraphics: {} }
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
    });

    // ── WrapBlock Recursive Re-entry, Dispatch Order & Cleanup ──
    describe("WrapBlock Recursive Re-entry, Arbitrary Dispatch Order & Cleanup", () => {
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
                    inDuplicate: false,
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

        test("same WrapBlock recursively executing itself keeps independent listeners and restores original state", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            // Outer activation of blk 10
            block.flow(["on", 2], logo, 0, 10);
            expect(realTurtle.painter.wrap).toBe(true);
            const listenerKeysAfterOuter = Object.keys(realTurtle.listeners);
            expect(listenerKeysAfterOuter).toHaveLength(1);
            const outerKey = listenerKeysAfterOuter[0];
            expect(stage._listeners[outerKey]).toHaveLength(1);

            // Recursive activation of exact same blk 10 before outer completes
            block.flow(["on", 2], logo, 0, 10);
            expect(realTurtle.painter.wrap).toBe(true);
            const listenerKeysAfterInner = Object.keys(realTurtle.listeners);
            expect(listenerKeysAfterInner).toHaveLength(2);
            const innerKey = listenerKeysAfterInner.find(k => k !== outerKey);
            expect(innerKey).toBeDefined();
            expect(stage._listeners[outerKey]).toHaveLength(1);
            expect(stage._listeners[innerKey]).toHaveLength(1);

            // Complete inner activation: outer remains active and registered
            stage.dispatchEvent(innerKey);
            expect(realTurtle.painter.wrap).toBe(true);
            expect(realTurtle.listeners[innerKey]).toBeUndefined();
            expect(stage._listeners[innerKey]).toBeUndefined();
            expect(realTurtle.listeners[outerKey]).toBeDefined();
            expect(stage._listeners[outerKey]).toHaveLength(1);

            // Complete outer activation: restores initial null and cleans up
            stage.dispatchEvent(outerKey);
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners).toEqual({});
            expect(stage._listeners).toEqual({});
        });

        test("recursive activation of same WrapBlock with opposite modes restores outer mode then baseline", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            // Outer: on (baseline null)
            block.flow(["on", 2], logo, 0, 10);
            expect(realTurtle.painter.wrap).toBe(true);
            const outerKey = Object.keys(realTurtle.listeners)[0];

            // Recursive inner: off
            block.flow(["off", 2], logo, 0, 10);
            expect(realTurtle.painter.wrap).toBe(false);
            const innerKey = Object.keys(realTurtle.listeners).find(k => k !== outerKey);
            expect(innerKey).toBeDefined();

            // Inner finishes -> restores outer's active "on" state (true)
            stage.dispatchEvent(innerKey);
            expect(realTurtle.painter.wrap).toBe(true);

            // Outer finishes -> restores initial baseline (null)
            stage.dispatchEvent(outerKey);
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners).toEqual({});
            expect(stage._listeners).toEqual({});
        });

        test("reverse completion ordering (outer before inner) across distinct blocks preserves inner mode then restores baseline", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 20, 15] };
            activity.blocks.blockList[20] = { name: "wrap", connections: [null, null, 21, 25] };
            const block = new activity.blocks.wrap();

            block.flow(["on", 20], logo, 0, 10);
            expect(realTurtle.painter.wrap).toBe(true);
            block.flow(["off", 21], logo, 0, 20);
            expect(realTurtle.painter.wrap).toBe(false);

            // Dispatch outer completion BEFORE inner completion
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(false);
            expect(realTurtle.listeners["_wrap_0_10"]).toBeUndefined();
            expect(realTurtle.listeners["_wrap_0_20"]).toBeDefined();

            // Dispatch inner completion afterward -> must restore baseline (null), NOT true
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners).toEqual({});
            expect(stage._listeners).toEqual({});
        });

        test("reverse completion ordering (outer before inner) on recursive same block restores baseline", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            block.flow(["on", 2], logo, 0, 10);
            const outerKey = Object.keys(realTurtle.listeners)[0];

            block.flow(["off", 2], logo, 0, 10);
            const innerKey = Object.keys(realTurtle.listeners).find(k => k !== outerKey);
            expect(realTurtle.painter.wrap).toBe(false);

            // Outer completes first
            stage.dispatchEvent(outerKey);
            expect(realTurtle.painter.wrap).toBe(false);

            // Inner completes second -> baseline null
            stage.dispatchEvent(innerKey);
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners).toEqual({});
        });

        test("three-level nesting handles both LIFO and non-LIFO completion orders accurately", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 20, 15] };
            activity.blocks.blockList[20] = { name: "wrap", connections: [null, null, 30, 25] };
            activity.blocks.blockList[30] = { name: "wrap", connections: [null, null, 31, 35] };
            const block = new activity.blocks.wrap();

            // Non-LIFO Order A: outer -> middle -> inner (FIFO)
            realTurtle.painter.wrap = null;
            block.flow(["on", 20], logo, 0, 10);
            block.flow(["off", 30], logo, 0, 20);
            block.flow(["on", 31], logo, 0, 30);
            expect(realTurtle.painter.wrap).toBe(true);

            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_30");
            expect(realTurtle.painter.wrap).toBeNull();

            // Non-LIFO Order B: outer -> inner -> middle
            realTurtle.painter.wrap = null;
            block.flow(["on", 20], logo, 0, 10);
            block.flow(["off", 30], logo, 0, 20);
            block.flow(["on", 31], logo, 0, 30);

            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_30");
            // Middle ("off") is now the remaining active clamp
            expect(realTurtle.painter.wrap).toBe(false);
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBeNull();

            // Non-LIFO Order C: middle -> inner -> outer
            realTurtle.painter.wrap = null;
            block.flow(["on", 20], logo, 0, 10);
            block.flow(["off", 30], logo, 0, 20);
            block.flow(["on", 31], logo, 0, 30);

            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_30");
            // Outer ("on") is now the remaining active clamp
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBeNull();
        });

        test("existing false and true baselines are preserved across nested and reverse-ordered WrapBlocks", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 20, 15] };
            activity.blocks.blockList[20] = { name: "wrap", connections: [null, null, 21, 25] };
            const block = new activity.blocks.wrap();

            // False baseline with LIFO
            realTurtle.painter.wrap = false;
            block.flow(["on", 20], logo, 0, 10);
            block.flow(["off", 21], logo, 0, 20);
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(false);

            // False baseline with reverse order
            realTurtle.painter.wrap = false;
            block.flow(["on", 20], logo, 0, 10);
            block.flow(["off", 21], logo, 0, 20);
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(false);
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBe(false);

            // True baseline with reverse order
            realTurtle.painter.wrap = true;
            block.flow(["off", 20], logo, 0, 10);
            block.flow(["on", 21], logo, 0, 20);
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(true);
            stage.dispatchEvent("_wrap_0_20");
            expect(realTurtle.painter.wrap).toBe(true);
        });

        test("multiple turtles maintain isolated active wrap stacks and listeners under recursive execution", () => {
            const turtle1 = createTurtleState(false);
            attachRealListenerSystem({ 0: realTurtle, 1: turtle1 });
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            // Turtle 0: on -> recursive off
            block.flow(["on", 2], logo, 0, 10);
            const t0Outer = Object.keys(realTurtle.listeners)[0];
            block.flow(["off", 2], logo, 0, 10);
            const t0Inner = Object.keys(realTurtle.listeners).find(k => k !== t0Outer);

            // Turtle 1: off -> recursive on
            block.flow(["off", 2], logo, 1, 10);
            const t1Outer = Object.keys(turtle1.listeners)[0];
            block.flow(["on", 2], logo, 1, 10);
            const t1Inner = Object.keys(turtle1.listeners).find(k => k !== t1Outer);

            expect(realTurtle.painter.wrap).toBe(false);
            expect(turtle1.painter.wrap).toBe(true);

            // Complete turtle 0 in reverse order; turtle 1 must stay unaffected
            stage.dispatchEvent(t0Outer);
            expect(realTurtle.painter.wrap).toBe(false);
            expect(turtle1.painter.wrap).toBe(true);
            stage.dispatchEvent(t0Inner);
            expect(realTurtle.painter.wrap).toBeNull();
            expect(turtle1.painter.wrap).toBe(true);

            // Complete turtle 1 in LIFO order
            stage.dispatchEvent(t1Inner);
            expect(turtle1.painter.wrap).toBe(false);
            stage.dispatchEvent(t1Outer);
            expect(turtle1.painter.wrap).toBe(false);

            expect(realTurtle.listeners).toEqual({});
            expect(turtle1.listeners).toEqual({});
            expect(stage._listeners).toEqual({});
        });

        test("listener cleanup is idempotent, avoids pre-existing listener collisions, and prunes aborted-run entries", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            // Pre-existing foreign listener with the base name must not be evicted
            const foreignFn = jest.fn();
            realTurtle.listeners["_wrap_0_10"] = foreignFn;
            stage.addEventListener("_wrap_0_10", foreignFn, false);

            block.flow(["on", 2], logo, 0, 10);
            const allocatedKey = Object.keys(realTurtle.listeners).find(k => k !== "_wrap_0_10");
            expect(allocatedKey).toBe("_wrap_0_10_1");
            const allocatedListener = realTurtle.listeners[allocatedKey];

            // Complete activation and invoke the saved listener a second time (idempotency)
            stage.dispatchEvent(allocatedKey);
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners["_wrap_0_10"]).toBe(foreignFn);
            expect(foreignFn).not.toHaveBeenCalled();

            realTurtle.painter.wrap = false;
            allocatedListener();
            expect(realTurtle.painter.wrap).toBe(false);

            delete realTurtle.listeners["_wrap_0_10"];
            stage.removeEventListener("_wrap_0_10", foreignFn, false);

            // Aborted run simulation: clearTurtleListeners deletes listener without running it
            realTurtle.painter.wrap = null;
            block.flow(["on", 2], logo, 0, 10);
            const abortedKey = Object.keys(realTurtle.listeners)[0];
            const abortedListener = realTurtle.listeners[abortedKey];
            delete realTurtle.listeners[abortedKey];
            stage.removeEventListener(abortedKey, abortedListener, false);

            // New run starts with wrap stuck true from aborted run; stale entry is pruned
            // and pre-first-activation baseline (null) MUST be preserved, not overwritten with true
            block.flow(["off", 2], logo, 0, 10);
            const newKey = Object.keys(realTurtle.listeners)[0];
            expect(newKey).toBe("_wrap_0_10");

            // Firing a retained reference to the aborted listener must not alter the new run
            abortedListener();
            expect(realTurtle.painter.wrap).toBe(false);

            // Completing the new run restores the pre-first-activation baseline (null)
            stage.dispatchEvent(newKey);
            expect(realTurtle.painter.wrap).toBeNull();
        });

        test("allocates consecutive suffixes cleanly without colliding when outer completes before inner", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            const block = new activity.blocks.wrap();

            // Enter 3 recursive activations of blk 10
            block.flow(["on", 2], logo, 0, 10);
            block.flow(["off", 2], logo, 0, 10);
            block.flow(["on", 2], logo, 0, 10);

            expect(Object.keys(realTurtle.listeners)).toEqual([
                "_wrap_0_10",
                "_wrap_0_10_1",
                "_wrap_0_10_2"
            ]);

            // Complete middle (_1) while base and _2 are still active; next activation advances to _3
            stage.dispatchEvent("_wrap_0_10_1");
            expect(realTurtle.painter.wrap).toBe(true);
            // Complete base while _2 is active; base name becomes available again
            stage.dispatchEvent("_wrap_0_10");
            expect(realTurtle.painter.wrap).toBe(true);
            block.flow(["off", 2], logo, 0, 10);
            expect(realTurtle.listeners["_wrap_0_10"]).toBeDefined();
            // Pre-existing _wrap_0_10_3 in tur.listeners causes allocator to skip past _3 to _4
            const externalFn = jest.fn();
            realTurtle.listeners["_wrap_0_10_3"] = externalFn;
            block.flow(["on", 2], logo, 0, 10);
            expect(realTurtle.listeners["_wrap_0_10_4"]).toBeDefined();
            expect(realTurtle.listeners["_wrap_0_10_3"]).toBe(externalFn);

            stage.dispatchEvent("_wrap_0_10_4");
            stage.dispatchEvent("_wrap_0_10");
            stage.dispatchEvent("_wrap_0_10_2");
            delete realTurtle.listeners["_wrap_0_10_3"];
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners).toEqual({});
        });

        test("concurrent activations with undefined blk allocate unique fallback names and restore cleanly", () => {
            const block = new activity.blocks.wrap();

            block.flow(["on", 2], logo, 0);
            block.flow(["off", 2], logo, 0);

            expect(realTurtle.listeners["_wrap_0"]).toBeDefined();
            expect(realTurtle.listeners["_wrap_0_1"]).toBeDefined();
            expect(realTurtle.painter.wrap).toBe(false);

            stage.dispatchEvent("_wrap_0");
            expect(realTurtle.painter.wrap).toBe(false);

            stage.dispatchEvent("_wrap_0_1");
            expect(realTurtle.painter.wrap).toBeNull();
            expect(realTurtle.listeners).toEqual({});
        });

        test("uses activity.stage fallback when logo.stage is undefined", () => {
            activity.blocks.blockList[10] = { name: "wrap", connections: [null, null, 2, 11] };
            logo.stage = undefined;
            const block = new activity.blocks.wrap();

            block.flow(["on", 2], logo, 0, 10);
            const listener = realTurtle.listeners["_wrap_0_10"];
            stage.addEventListener("_wrap_0_10", listener, false);

            listener();
            expect(realTurtle.painter.wrap).toBeNull();
            expect(stage.removeEventListener).toHaveBeenCalledWith("_wrap_0_10", listener, false);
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
                        inDuplicate: false,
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
            });
        });

        test("step mode carries owned clamp signals per scheduled continuation across interleaved events", () => {
            withRealLogo(RealLogo => {
                const tur0 = {
                    ...createTurtleState(null),
                    waitTime: 0,
                    doWait: jest.fn(),
                    painter: {
                        wrap: null,
                        doForward: jest.fn(),
                        closeSVG: jest.fn()
                    }
                };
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
                const forwardInstance = new realActivity.blocks.forward();

                realActivity.blocks.blockList = {
                    10: makeLogoBlock(
                        "wrap",
                        [null, 11, 12, 15],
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
                    12: makeLogoBlock("noop", [10, null], () => undefined),
                    15: makeLogoBlock("hidden", [10, null], () => undefined),
                    20: makeLogoBlock("eventAction", [null, 21], () => undefined),
                    21: makeLogoBlock("eventEnd", [20, null], () => undefined),
                    40: makeLogoBlock("forward", [15, 41, null], (args, l, t, b) =>
                        forwardInstance.flow([6000], l, t, b)
                    )
                };

                const realLogo = new RealLogo(realActivity);
                realLogo.turtleDelay = global.TURTLESTEP;

                // Start Wrap("on") with isflow = 0 so hidden continuation (15) is scheduled on stepQueue
                realLogo.runFromBlockNow(realLogo, 0, 10, 0, null, 0);
                expect(tur0.painter.wrap).toBe(true);
                expect(realLogo.stepQueue[0]).toHaveLength(1);

                // Step child (12): finishes child and schedules Wrap's hidden continuation (15) with ["_wrap_0_10"]
                realLogo.step();
                expect(realLogo.stepQueue[0]).toHaveLength(1);
                expect(realLogo.stepQueue[0][0].blk).toBe(15);

                // Interleaved persistent Listen event runs directly on the same turtle before next step
                // and schedules its own non-clamp continuation (21) with empty owned signals []
                realLogo.runFromBlockNow(realLogo, 0, 20, 0, null, 0);
                expect(realLogo.stepQueue[0]).toHaveLength(2);

                // Step Wrap's hidden continuation (15): must still pop its own signal and restore baseline
                realLogo.step();
                expect(tur0.painter.wrap).toBeNull();
                expect(tur0.listeners).toEqual({});

                // Verify Forward(6000) is rejected now that baseline is restored
                forwardInstance.flow([6000], realLogo, 0, 40);
                expect(realActivity.errorMsg).toHaveBeenCalledWith(
                    "Value must be within -5000 to 5000 when Wrap Mode is off.",
                    40
                );
                expect(tur0.painter.doForward).not.toHaveBeenCalled();

                // Step the interleaved event continuation (21) to also exercise step item pool recycling
                realLogo.step();
                expect(realLogo.stepQueue[0]).toEqual([]);

                // TLA+ step-mode & yield counterexample: two activations of the same Wrap block
                // sharing bucket [15] must remove and dispatch only their own signal identity.
                const spyRunFromBlockNow = jest.spyOn(realLogo, "runFromBlockNow");
                const spyDispatchEvent = jest.spyOn(realActivity.stage, "dispatchEvent");
                jest.useFakeTimers();
                try {
                    realLogo.turtleDelay = global.TURTLESTEP;
                    realActivity.blocks.blockList[11].value = "on";
                    realLogo.runFromBlockNow(realLogo, 0, 10, 0, null, 0);
                    // Step child (12): schedules outer A's continuation (15) with ["_wrap_0_10"]
                    realLogo.step();
                    expect(realLogo.stepQueue[0]).toHaveLength(1);
                    expect(realLogo.stepQueue[0][0].blk).toBe(15);
                    expect(realLogo.stepQueue[0][0].clampSignals).toEqual(["_wrap_0_10"]);

                    // Interleaved second activation B ("off") on the same block (10 -> bucket 15)
                    // yields past _YIELD_AFTER_SYNC_RUNS right before its blk-15 continuation.
                    realActivity.blocks.blockList[12] = makeLogoBlock(
                        "yieldBeforeEnd",
                        [10, null],
                        () => {
                            realLogo._syncCounter = realLogo._YIELD_AFTER_SYNC_RUNS - 1;
                        }
                    );
                    realActivity.blocks.blockList[11].value = "off";
                    realLogo.runFromBlockNow(realLogo, 0, 10, 1, null, 0);
                    expect(tur0.endOfClampSignals[15]).toEqual(["_wrap_0_10", "_wrap_0_10_1"]);
                    expect(tur0.painter.wrap).toBe(false);

                    // Step A's continuation FIRST (with 15 -> 21 so turtle run stays active):
                    // must remove ONLY "_wrap_0_10" and keep B active.
                    realActivity.blocks.blockList[15].connections = [10, 21];
                    realLogo.step();
                    expect(tur0.endOfClampSignals[15]).toEqual(["_wrap_0_10_1"]);
                    expect(Object.keys(tur0.listeners)).toEqual(["_wrap_0_10_1"]);
                    expect(tur0.painter.wrap).toBe(false);
                    expect(realLogo.stepQueue[0]).toHaveLength(1);
                    expect(realLogo.stepQueue[0][0].blk).toBe(21);

                    // Now resume B's yielded continuation (["_wrap_0_10_1"]): restores null cleanly
                    realActivity.blocks.blockList[15].connections = [10, null];
                    jest.runOnlyPendingTimers();
                    expect(spyRunFromBlockNow).toHaveBeenLastCalledWith(
                        realLogo,
                        0,
                        15,
                        1,
                        null,
                        0,
                        ["_wrap_0_10_1"]
                    );
                    expect(tur0.endOfClampSignals[15]).toEqual([]);
                    expect(tur0.listeners).toEqual({});
                    expect(tur0.painter.wrap).toBeNull();
                    realLogo.step();
                    expect(realLogo.stepQueue[0]).toEqual([]);

                    // Sync-counter yield and _exportingNotation yield preserve owned signals and
                    // handle empty ([]), nonzero (["_wrap_0_10"]), unowned (undefined), and already-flushed cases.
                    realActivity.blocks.blockList[22] = makeLogoBlock(
                        "nextFlowNoClamp",
                        [null, 21],
                        () => undefined
                    );
                    // 1) Sync yield with empty owned signals ([]) does not pop or dispatch foreign signal
                    let emptyYieldObserved = null;
                    realActivity.blocks.blockList[21] = makeLogoBlock(
                        "eventEnd",
                        [20, 23],
                        () => undefined
                    );
                    realActivity.blocks.blockList[23] = makeLogoBlock(
                        "probeAfter21",
                        [21, null],
                        () => {
                            emptyYieldObserved = {
                                endOfClampSignals21: tur0.endOfClampSignals[21].slice(),
                                dispatched: spyDispatchEvent.mock.calls.map(c => c[0])
                            };
                        }
                    );
                    tur0.endOfClampSignals[21] = ["_foreign_sig"];
                    spyDispatchEvent.mockClear();
                    realLogo._syncCounter = realLogo._YIELD_AFTER_SYNC_RUNS - 1;
                    realLogo.turtleDelay = 0;
                    realLogo.runFromBlockNow(realLogo, 0, 22, 1, null, 0);
                    expect(tur0.endOfClampSignals[21]).toEqual(["_foreign_sig"]);
                    expect(emptyYieldObserved).toBeNull();
                    jest.runOnlyPendingTimers();
                    expect(spyRunFromBlockNow).toHaveBeenLastCalledWith(
                        realLogo,
                        0,
                        21,
                        1,
                        null,
                        0,
                        []
                    );
                    expect(emptyYieldObserved).toEqual({
                        endOfClampSignals21: ["_foreign_sig"],
                        dispatched: []
                    });
                    realActivity.blocks.blockList[21] = makeLogoBlock(
                        "eventEnd",
                        [20, null],
                        () => undefined
                    );

                    // 1b) Sync yield for childFlow (unowned -> undefined) preserves 6-arg queueStart call
                    realActivity.blocks.blockList[22] = makeLogoBlock(
                        "childOnly",
                        [null, null],
                        () => [21, 1]
                    );
                    realLogo._syncCounter = realLogo._YIELD_AFTER_SYNC_RUNS - 1;
                    realLogo.turtleDelay = 0;
                    realLogo.runFromBlockNow(realLogo, 0, 22, 1, null, 0);
                    jest.runOnlyPendingTimers();
                    expect(spyRunFromBlockNow).toHaveBeenLastCalledWith(
                        realLogo,
                        0,
                        21,
                        1,
                        null,
                        0
                    );

                    // 2) Export yield with unowned continuation (undefined) drains remaining signals
                    // and skips null slots previously nulled by dispatchUnissuedSignals
                    tur0.endOfClampSignals[21] = [null, "_foreign_sig"];
                    spyDispatchEvent.mockClear();
                    realLogo.runningLilypond = true;
                    realLogo._syncCounter = realLogo._EXPORT_YIELD_AFTER_SYNC_RUNS - 1;
                    realLogo.runFromBlock(realLogo, 0, 21, 0, null);
                    jest.runOnlyPendingTimers();
                    realLogo.runningLilypond = false;
                    expect(spyRunFromBlockNow).toHaveBeenLastCalledWith(realLogo, 0, 21, 0, null);
                    expect(tur0.endOfClampSignals[21]).toEqual([]);
                    expect(spyDispatchEvent).toHaveBeenCalledWith("_foreign_sig");
                    expect(spyDispatchEvent).not.toHaveBeenCalledWith(null);

                    // 3) Sync yield (_YIELD_AFTER_SYNC_RUNS) with nonzero owned signals (["_wrap_0_10_1"])
                    // preserves B ("_wrap_0_10"), B's queued continuation, and queueStart
                    let midRunSnapshot = null;
                    realActivity.blocks.blockList[21] = makeLogoBlock(
                        "probeEnd",
                        [15, null],
                        () => {
                            midRunSnapshot = {
                                endOfClampSignals15: tur0.endOfClampSignals[15].slice(),
                                listeners: Object.keys(tur0.listeners),
                                wrap: tur0.painter.wrap,
                                queueLength: tur0.queue.length,
                                queueHeadSignals: tur0.queue[0]
                                    ? tur0.queue[0]._clampSignals.slice()
                                    : null
                            };
                        }
                    );
                    realActivity.blocks.blockList[15].connections = [10, 21];
                    realActivity.blocks.blockList[12] = makeLogoBlock(
                        "yieldChild",
                        [10, null],
                        () => {
                            realLogo._syncCounter = realLogo._YIELD_AFTER_SYNC_RUNS - 1;
                        }
                    );
                    tur0.endOfClampSignals = {};
                    tur0.queue.length = 0;

                    // Outer B ("off") owns "_wrap_0_10" and queues blk-15 at queue[0]
                    realActivity.blocks.blockList[11].value = "off";
                    wrapInstance.flow(["off", "unused"], realLogo, 0, 10);
                    tur0.queue.push({
                        blk: 15,
                        count: 1,
                        parentBlk: 10,
                        args: null,
                        _clampSignals: ["_wrap_0_10"]
                    });

                    // Inner A ("on") enters at queueStart = 1, owns "_wrap_0_10_1", and yields before blk-15
                    realActivity.blocks.blockList[11].value = "on";
                    realLogo.turtleDelay = 0;
                    realLogo.runFromBlockNow(realLogo, 0, 10, 1, null, 1);
                    expect(tur0.endOfClampSignals[15]).toEqual(["_wrap_0_10", "_wrap_0_10_1"]);
                    expect(tur0.painter.wrap).toBe(true);

                    // Resuming A past _YIELD_AFTER_SYNC_RUNS passes queueStart=1 and ["_wrap_0_10_1"],
                    // removes ONLY "_wrap_0_10_1", and preserves B ("_wrap_0_10") + queue[0]
                    jest.runOnlyPendingTimers();
                    expect(spyRunFromBlockNow).toHaveBeenCalledWith(realLogo, 0, 15, 1, null, 1, [
                        "_wrap_0_10_1"
                    ]);
                    expect(midRunSnapshot).toEqual({
                        endOfClampSignals15: ["_wrap_0_10"],
                        listeners: ["_wrap_0_10"],
                        wrap: false,
                        queueLength: 1,
                        queueHeadSignals: ["_wrap_0_10"]
                    });

                    // Reset cleanly before testing _EXPORT_YIELD_AFTER_SYNC_RUNS with nonzero array
                    tur0.queue.length = 0;
                    tur0.endOfClampSignals = {};
                    realLogo.clearTurtleListeners();
                    expect(tur0.painter.wrap).toBeNull();

                    // 4) Export yield (_EXPORT_YIELD_AFTER_SYNC_RUNS) with nonzero owned signals (["_wrap_0_10"])
                    realActivity.blocks.blockList[11].value = "on";
                    wrapInstance.flow(["on", "unused"], realLogo, 0, 10);
                    realActivity.blocks.blockList[11].value = "off";
                    wrapInstance.flow(["off", "unused"], realLogo, 0, 10);
                    tur0.queue.push({
                        blk: 15,
                        count: 1,
                        parentBlk: 10,
                        args: null,
                        _clampSignals: ["_wrap_0_10_1"]
                    });
                    expect(tur0.endOfClampSignals[15]).toEqual(["_wrap_0_10", "_wrap_0_10_1"]);
                    expect(tur0.painter.wrap).toBe(false);

                    const origProbe = realActivity.blocks.blockList[21];
                    realActivity.blocks.blockList[21] = makeLogoBlock(
                        "probeEnd",
                        [15, null],
                        () => {
                            midRunSnapshot = {
                                endOfClampSignals15: tur0.endOfClampSignals[15].slice(),
                                listeners: Object.keys(tur0.listeners),
                                wrap: tur0.painter.wrap,
                                queueLength: tur0.queue.length,
                                queueHeadSignals: tur0.queue[0]
                                    ? tur0.queue[0]._clampSignals.slice()
                                    : null
                            };
                            realActivity.blocks.blockList[15].connections = [10, null];
                        }
                    );

                    midRunSnapshot = null;
                    spyRunFromBlockNow.mockClear();
                    realLogo.runningLilypond = true;
                    realLogo._syncCounter = realLogo._EXPORT_YIELD_AFTER_SYNC_RUNS - 1;
                    realLogo.runFromBlock(realLogo, 0, 15, 0, null, ["_wrap_0_10"]);
                    expect(midRunSnapshot).toBeNull();
                    jest.runOnlyPendingTimers();
                    realLogo.runningLilypond = false;
                    realActivity.blocks.blockList[21] = origProbe;
                    expect(spyRunFromBlockNow).toHaveBeenCalledWith(
                        realLogo,
                        0,
                        15,
                        0,
                        null,
                        undefined,
                        ["_wrap_0_10"]
                    );
                    expect(midRunSnapshot).toEqual({
                        endOfClampSignals15: ["_wrap_0_10_1"],
                        listeners: ["_wrap_0_10_1"],
                        wrap: false,
                        queueLength: 1,
                        queueHeadSignals: ["_wrap_0_10_1"]
                    });
                    expect(tur0.endOfClampSignals[15]).toEqual([]);
                    expect(tur0.listeners).toEqual({});
                    expect(tur0.painter.wrap).toBeNull();

                    // 5) Continuation whose owned signal was already flushed (null in bucket) is a safe no-op
                    tur0.endOfClampSignals[15] = [null];
                    spyDispatchEvent.mockClear();
                    realLogo.runFromBlockNow(realLogo, 0, 15, 1, null, 0, ["_wrap_0_10"]);
                    expect(spyDispatchEvent).not.toHaveBeenCalled();
                    expect(tur0.endOfClampSignals[15]).toEqual([null]);

                    // 6) Pending stepQueue items keep the turtle active across _finishTurtle and deferred timers
                    realLogo._timerManager.clearAll();
                    realLogo._lastNoteTimeout = null;
                    realLogo._exportNotationFinished = false;
                    tur0.endOfClampSignals = {};
                    realLogo.turtleDelay = global.TURTLESTEP;
                    realActivity.blocks.blockList[11].value = "on";
                    realActivity.blocks.blockList[12] = makeLogoBlock(
                        "noop",
                        [10, null],
                        () => undefined
                    );
                    realLogo.runFromBlockNow(realLogo, 0, 10, 0, null, 0);
                    realLogo.step(); // schedules blk-15 (["_wrap_0_10"]) on stepQueue[0]
                    expect(realLogo.stepQueue[0]).toHaveLength(1);
                    expect(tur0.painter.wrap).toBe(true);

                    // Unrelated direct run ending on the same turtle must NOT dispatch blk-15's signal early
                    realLogo.runFromBlockNow(realLogo, 0, 21, 0, null, 0);
                    jest.advanceTimersByTime(1100);
                    expect(tur0.painter.wrap).toBe(true);
                    expect(Object.keys(tur0.listeners)).toEqual(["_wrap_0_10"]);
                    expect(tur0.endOfClampSignals[15]).toEqual(["_wrap_0_10"]);

                    // Even if _finishTurtle was already scheduled before a step item was queued,
                    // __checkCompletionState (100ms) and _lastNoteTimeout (1000ms) stay deferred
                    const spyCleanup = jest.spyOn(realLogo, "_cleanupAfterCompletion");
                    try {
                        const savedQueue = realLogo.stepQueue[0];
                        realLogo.stepQueue[0] = [];
                        realLogo._finishTurtle(realLogo, 0, 0);
                        realLogo.stepQueue[0] = savedQueue;
                        jest.advanceTimersByTime(150); // triggers __checkCompletionState while stepQueue is non-empty
                        expect(realLogo._lastNoteTimeout).toBeNull();
                        expect(spyCleanup).not.toHaveBeenCalled();

                        realLogo.stepQueue[0] = [];
                        realLogo._finishTurtle(realLogo, 0, 0);
                        jest.advanceTimersByTime(150); // triggers __checkCompletionState -> schedules _lastNoteTimeout
                        expect(realLogo._lastNoteTimeout).not.toBeNull();
                        expect(spyCleanup).not.toHaveBeenCalled();
                        realLogo.stepQueue[0] = savedQueue;
                        jest.advanceTimersByTime(1000); // triggers _lastNoteTimeout while stepQueue is non-empty
                        expect(realLogo._lastNoteTimeout).toBeNull();
                        expect(spyCleanup).not.toHaveBeenCalled();

                        // Re-establish Wrap("on") -> step blk-15 -> final exit restores baseline cleanly
                        realLogo.clearTurtleListeners();
                        tur0.endOfClampSignals = {};
                        realLogo.stepQueue[0] = [];
                        realLogo.runFromBlockNow(realLogo, 0, 10, 0, null, 0);
                        realLogo.step();
                        realLogo.step();
                        expect(tur0.endOfClampSignals[15]).toEqual([]);
                        expect(tur0.listeners).toEqual({});
                        expect(tur0.painter.wrap).toBeNull();
                        jest.advanceTimersByTime(1100);
                        expect(spyCleanup).toHaveBeenCalledTimes(1);
                    } finally {
                        spyCleanup.mockRestore();
                    }
                } finally {
                    spyRunFromBlockNow.mockRestore();
                    spyDispatchEvent.mockRestore();
                    jest.useRealTimers();
                }
            });
        });

        test("recursive action with nested Wrap blocks preserves outer wrap state after inner exit through real Logo execution", () => {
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
                let depth = 0;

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

                realActivity.blocks.blockList = {
                    10: makeLogoBlock(
                        "wrap",
                        [null, 11, 20, 15],
                        (args, l, t, b) => {
                            const mode = depth === 0 ? "on" : "off";
                            const myDepth = depth;
                            depth += 1;
                            const res = wrapInstance.flow([mode, args[1]], l, t, b);
                            observations.push({
                                event: "enter",
                                depth: myDepth,
                                wrap: tur0.painter.wrap
                            });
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
                    20: makeLogoBlock("if", [10, null, 25, null], () => {
                        if (depth === 1) {
                            return [25, 1];
                        }
                        return undefined;
                    }),
                    25: makeLogoBlock("do", [20, 40], () => [10, 1]),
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
                realLogo.runFromBlockNow(realLogo, 0, 10, 1, null, 0);

                expect(observations).toEqual([
                    { event: "enter", depth: 0, wrap: true },
                    { event: "enter", depth: 1, wrap: false },
                    { event: "afterInnerBeforeOuter", wrap: true }
                ]);
                expect(tur0.painter.wrap).toBeNull();
                expect(realActivity.errorMsg).not.toHaveBeenCalled();
                expect(tur0.painter.doForward).toHaveBeenCalledTimes(1);
                expect(tur0.painter.doForward).toHaveBeenCalledWith(6000);
                expect(tur0.listeners).toEqual({});
                expect(stage._listeners).toEqual({});
            });
        });

        test("return inside recursive nested Wrap action unwinds only the inner activation's signal", () => {
            withRealLogo(RealLogo => {
                const tur0 = {
                    ...createTurtleState(null),
                    painter: {
                        wrap: null,
                        doForward: jest.fn(),
                        closeSVG: jest.fn()
                    }
                };
                let depth = 0;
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

                realActivity.blocks.blockList = {
                    10: makeLogoBlock(
                        "wrap",
                        [null, 11, 20, 15],
                        (args, l, t, b) => {
                            const mode = depth === 0 ? "on" : "off";
                            depth += 1;
                            return wrapInstance.flow([mode, args[1]], l, t, b);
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
                    20: makeLogoBlock("if", [10, null, 25, null], () => {
                        if (depth === 1) {
                            return [25, 1];
                        }
                        return [30, 1];
                    }),
                    25: makeLogoBlock("do", [20, 40], () => [10, 1]),
                    30: makeLogoBlock("return", [20, null], () => [null, null, true]),
                    40: makeLogoBlock("noop", [25, null], () => {
                        if (wrapAfterReturn === "unset") {
                            wrapAfterReturn = tur0.painter.wrap;
                        }
                    })
                };

                const realLogo = new RealLogo(realActivity);
                realLogo.turtleDelay = 0;
                realLogo.runFromBlockNow(realLogo, 0, 10, 1, null, 0);

                expect(wrapAfterReturn).toBe(true);
                expect(tur0.painter.wrap).toBeNull();
                expect(tur0.listeners).toEqual({});
                expect(stage._listeners).toEqual({});
            });
        });

        test("run termination via real Logo.dispatchUnissuedSignals and Logo.stopTurtleRun restores baseline wrap state", () => {
            withRealLogo(RealLogo => {
                const tur0 = createTurtleState(null);
                const realActivity = {
                    blocks: {
                        blockList: {
                            // Outer wrap (blk 10) has nextBlock = 15 (smaller than inner nextBlock = 25)
                            // so dispatchUnissuedSignals() dispatches outer BEFORE inner!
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

                // dispatchUnissuedSignals iterates ascending keys: "15" (outer) then "25" (inner)
                realLogo.dispatchUnissuedSignals(tur0);
                expect(tur0.painter.wrap).toBeNull();
                expect(tur0.listeners).toEqual({});
                expect(stage._listeners).toEqual({});

                // Scenario B: Recursive same-block wrap clamps interrupted via stopTurtleRun
                tur0.endOfClampSignals = {};
                tur0.butNotThese = {};
                tur0.painter.wrap = false;

                wrapBlock.flow(["on", 20], realLogo, 0, 10);
                wrapBlock.flow(["off", null], realLogo, 0, 10);
                expect(tur0.painter.wrap).toBe(false);
                expect(tur0.endOfClampSignals[15]).toHaveLength(2);

                realLogo.stopTurtleRun(0);
                expect(tur0.painter.wrap).toBe(false);
                expect(tur0.endOfClampSignals).toEqual({});
                expect(tur0.listeners).toEqual({});
                expect(stage._listeners).toEqual({});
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
