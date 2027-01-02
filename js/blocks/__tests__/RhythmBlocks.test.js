/**
 * MusicBlocks v3.6.2
 *
 * @author vyagh
 *
 * @copyright 2025 vyagh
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

const { setupRhythmBlocks } = jest.requireActual("../RhythmBlocks");
const setupRhythmActions = require("../../turtleactions/RhythmActions");
const { Logo } = require("../../logo");

// Use the real BlockDragController so the Blocks constructor can attach
// drag delegation methods (blocks.js calls setupBlockDragController(this)).
global.setupBlockDragController =
    require("../../activity/block-drag-controller").setupBlockDragController;

const Blocks = jest.requireActual("../../blocks");

global._ = s => s;
global.NOINPUTERRORMSG = "NO_INPUT";
global.NANERRORMSG = "Not a number.";
global.DEFAULTDRUM = "kick";
global.DEFAULTBLOCKSCALE = 1.0;
global.last = arr => (arr && arr.length > 0 ? arr[arr.length - 1] : null);
global.NOINPUTERRORMSG = "NO_INPUT";
global.DEFAULTDRUM = "kick";
global.mixedNumber = jest.fn(val => val);
global.i18nSolfege = jest.fn(val => val);
global.Singer = {
    RhythmActions: {
        getNoteValue: jest.fn(),
        playNote: jest.fn(),
        addSwing: jest.fn(),
        multiplyNoteValue: jest.fn(),
        doTie: jest.fn(),
        doRhythmicDot: jest.fn(),
        playRest: jest.fn()
    }
};
global.Queue = class Queue {
    constructor(child, factor, parentBlk, receivedArg) {
        this.child = child;
        this.factor = factor;
        this.parentBlk = parentBlk;
        this.receivedArg = receivedArg;
    }
};

class BaseBlock {
    constructor(name) {
        this.name = name;
        this.capabilities = Object.create(null);
        this.dockTypes = [null];
        this.size = 1;
        this.lang = "en";
        this.hidden = false;
    }

    setCapability(name, value = true) {
        this.capabilities[name] = !!value;
    }

    getCapability(name) {
        return Object.prototype.hasOwnProperty.call(this.capabilities, name)
            ? this.capabilities[name]
            : undefined;
    }

    setPalette(palette) {
        this.palette = palette;
    }

    setHelpString(help) {
        this.help = help;
    }

    formBlock(defn) {
        this.formDefn = defn;
    }

    beginnerBlock(flag) {
        this.isBeginner = flag;
    }

    makeMacro(macro) {
        this.macro = macro;
    }

    setup(activity) {
        activity.registeredBlocks = activity.registeredBlocks || {};
        activity.registeredBlocks[this.name] = this;
        return this;
    }
}

class FlowBlock extends BaseBlock {
    constructor(name) {
        super(name);
    }

    flow() {}
}

class FlowClampBlock extends FlowBlock {
    constructor(name) {
        super(name);
        this.dockTypes = [null, null, null];
    }
}

class ValueBlock extends BaseBlock {
    constructor(name, label) {
        super(name);
        this.label = label;
        this.parameter = false;
    }

    arg() {}
    updateParameter() {}
}

global.BaseBlock = BaseBlock;
global.FlowBlock = FlowBlock;
global.FlowClampBlock = FlowClampBlock;
global.ValueBlock = ValueBlock;

const createBlocksHarness = () => {
    const blocks = new Blocks({
        storage: {},
        trashcan: {},
        turtles: {},
        boundary: {},
        macroDict: {},
        palettes: {
            dict: {}
        },
        logo: {
            synth: {
                loadSynth: jest.fn()
            }
        },
        blocksContainer: { x: 0, y: 0 },
        canvas: { width: 800, height: 600 },
        refreshCanvas: jest.fn(),
        errorMsg: jest.fn(),
        setSelectionMode: jest.fn(),
        stopLoadAnimation: jest.fn(),
        setHomeContainers: jest.fn(),
        __tick: jest.fn()
    });
    blocks.activity = {
        errorMsg: jest.fn(),
        palettes: {
            dict: {}
        }
    };
    blocks.blockList = [];
    blocks._blockInStack = jest.fn().mockReturnValue(false);
    blocks.makeBlock = jest.fn((name, value) => {
        const index = blocks.blockList.length;
        blocks.blockList.push({
            name,
            value,
            connections: [null, null, null],
            hide: jest.fn(),
            trash: false,
            isNoteContainer: jest.fn().mockReturnValue(false),
            isExpandableBlock: jest.fn().mockReturnValue(false),
            isArgFlowClampBlock: jest.fn().mockReturnValue(false),
            isLeftClampBlock: jest.fn().mockReturnValue(false)
        });
        return index;
    });

    return blocks;
};

describe("RhythmBlocks", () => {
    let activity;
    let logo;
    let turtle;

    const makeTurtle = () => ({
        singer: {
            skipFactor: 0,
            swing: [],
            swingTarget: [],
            swingCarryOver: 0,
            beatFactor: 1,
            dotCount: 0,
            suppressOutput: false,
            inNoteBlock: [],
            drumStyle: []
        },
        parentFlowQueue: [],
        queue: []
    });

    beforeEach(() => {
        jest.clearAllMocks();

        turtle = makeTurtle();
        activity = {
            registeredBlocks: {},
            blocks: {
                blockList: {},
                palettes: {}
            },
            turtles: {
                ithTurtle: jest.fn(() => turtle),
                companionTurtle: jest.fn(() => 0)
            },
            errorMsg: jest.fn()
        };

        logo = {
            constructListenerName: Logo.constructListenerName,
            stage: {
                removeEventListener: jest.fn()
            },
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            inStatusMatrix: false,
            statusFields: []
        };

        setupRhythmBlocks(activity);
    });

    const getBlock = name => activity.registeredBlocks[name];

    describe("Block Registration", () => {
        test("registers all 24 rhythm blocks", () => {
            const expectedBlocks = [
                "mynotevalue",
                "skipfactor",
                "osctime",
                "swing",
                "newswing",
                "newswing2",
                "skipnotes",
                "multiplybeatfactor",
                "tie",
                "rhythmicdot",
                "rhythmicdot2",
                "rest2",
                "note4",
                "note3",
                "note5",
                "note7",
                "note8",
                "note6",
                "note2",
                "note1",
                "note",
                "newnote",
                "definefrequency",
                "octavespace"
            ];

            expectedBlocks.forEach(blockName => {
                expect(activity.registeredBlocks).toHaveProperty(blockName);
            });
        });

        test("all blocks have correct palette set", () => {
            Object.values(activity.registeredBlocks).forEach(block => {
                expect(block.palette).toBe("rhythm");
            });
        });
    });

    describe("MyNoteValueBlock", () => {
        test("returns note value", () => {
            global.global.Singer.RhythmActions.getNoteValue.mockReturnValue(0.25);
            activity.blocks.blockList[1] = { connections: [0] };

            const block = getBlock("mynotevalue");
            const result = block.arg(logo, 0, 1);

            expect(global.global.Singer.RhythmActions.getNoteValue).toHaveBeenCalledWith(0);
            expect(result).toBe(0.25);
        });

        test("pushes to status fields when in status matrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList[1] = { connections: [2] };
            activity.blocks.blockList[2] = { name: "print" };

            const block = getBlock("mynotevalue");
            block.arg(logo, 0, 1);

            expect(logo.statusFields).toContainEqual([1, "mynotevalue"]);
        });
    });

    describe("SkipFactorBlock", () => {
        test("returns skip factor from turtle", () => {
            turtle.singer.skipFactor = 5;
            activity.blocks.blockList[1] = { connections: [0] };

            const block = getBlock("skipfactor");
            const result = block.arg(logo, 0, 1);

            expect(result).toBe(5);
        });
    });

    describe("MillisecondsBlock", () => {
        test("plays note with millisecond duration", () => {
            const block = getBlock("osctime");
            block.flow([200, true], logo, 0, 5, null);

            expect(global.global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                200,
                "osctime",
                0,
                5
            );
        });

        test("handles null input", () => {
            const block = getBlock("osctime");
            block.flow([null, true], logo, 0, 5, null);

            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 5);
        });

        test("handles non-number input", () => {
            const block = getBlock("osctime");
            block.flow(["text", true], logo, 0, 5, null);

            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 5);
        });

        test("handles negative value", () => {
            const block = getBlock("osctime");
            block.flow([-100, true], logo, 0, 5, null);

            expect(activity.errorMsg).toHaveBeenCalledWith("Note value must be greater than 0.", 5);
        });

        test.each([0, -0, 5e-324, -Number.MIN_VALUE])(
            "falls back to 200 ms for zero or subnormal value %p",
            invalid => {
                const block = getBlock("osctime");
                block.flow([invalid, true], logo, 0, 5, null);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Note value must be greater than 0.",
                    5
                );
                expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                    200,
                    "osctime",
                    0,
                    5
                );
            }
        );

        test("passes positive magnitude to playNote for ordinary negative finite duration -4", () => {
            const block = getBlock("osctime");
            block.flow([-4, true], logo, 0, 5, null);

            expect(activity.errorMsg).toHaveBeenCalledWith("Note value must be greater than 0.", 5);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(4, "osctime", 0, 5);
        });

        test("preserves valid-subnormal duration 1e-308 without error", () => {
            const block = getBlock("osctime");
            block.flow([1e-308, true], logo, 0, 5, null);

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                1e-308,
                "osctime",
                0,
                5
            );
        });

        test.each([NaN, Infinity, -Infinity])(
            "reports NANERRORMSG and falls back to 200 ms for non-finite value %p",
            nonFinite => {
                const block = getBlock("osctime");
                block.flow([nonFinite, true], logo, 0, 5, null);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 5);
                expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                    200,
                    "osctime",
                    0,
                    5
                );
            }
        );
    });

    describe("SwingBlock", () => {
        test("adds swing to turtle and sets up listener", () => {
            const block = getBlock("swing");
            const result = block.flow([32, true], logo, 0, 10);

            expect(turtle.singer.swing).toContain(32);
            expect(turtle.singer.swingTarget).toContainEqual(null);
            expect(turtle.singer.swingCarryOver).toBe(0);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                10,
                0,
                expect.stringMatching(/^_swing_0_10_\d+$/)
            );
            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                logo.setDispatchBlock.mock.calls[0][2],
                expect.any(Function)
            );
            expect(result).toEqual([true, 1]);
        });
    });

    describe("NewSwingBlock", () => {
        test.each([0, -0, -0.5, NaN, Infinity, -Infinity, 5e-324])(
            "silently falls back to 24 and cleans up on clamp exit for invalid input %p",
            invalid => {
                let listener;
                logo.setTurtleListener.mockImplementation((t, name, fn) => {
                    listener = fn;
                });

                const block = getBlock("newswing");
                const result = block.flow([invalid, true], logo, 0, 10);

                expect(activity.errorMsg).not.toHaveBeenCalled();
                expect(turtle.singer.swing).toEqual([24]);
                expect(turtle.singer.swingTarget).toEqual([null]);
                expect(result).toEqual([true, 1]);

                listener();
                expect(turtle.singer.swing).toEqual([]);
                expect(turtle.singer.swingTarget).toEqual([]);
            }
        );

        test("stores reciprocal of valid-subnormal input 1e-308 without error", () => {
            let listener;
            logo.setTurtleListener.mockImplementation((t, name, fn) => {
                listener = fn;
            });

            const block = getBlock("newswing");
            const result = block.flow([1e-308, true], logo, 0, 10);

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(turtle.singer.swing).toEqual([1 / 1e-308]);
            expect(turtle.singer.swingTarget).toEqual([null]);
            expect(result).toEqual([true, 1]);

            listener();
            expect(turtle.singer.swing).toEqual([]);
            expect(turtle.singer.swingTarget).toEqual([]);
        });
    });

    describe("NewSwing2Block", () => {
        test("handles zero swing value", () => {
            const block = getBlock("newswing2");
            block.flow([0, 1 / 8, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Swing value must be greater than 0.",
                10
            );
            expect(activity.errorMsg).not.toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                1 / 24,
                1 / 8,
                0,
                10
            );
        });

        test("calls addSwing with valid arguments", () => {
            const block = getBlock("newswing2");
            block.flow([1 / 24, 1 / 8, true], logo, 0, 10);

            expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                1 / 24,
                1 / 8,
                0,
                10
            );
        });

        test("handles null swing value", () => {
            const block = getBlock("newswing2");
            block.flow([null, 1 / 8, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                1 / 24,
                1 / 8,
                0,
                10
            );
        });

        test("handles zero note value", () => {
            const block = getBlock("newswing2");
            block.flow([1 / 24, 0, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Note value must be greater than 0.",
                10
            );
            expect(activity.errorMsg).not.toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                1 / 24,
                1 / 8,
                0,
                10
            );
        });

        test.each([NaN, Infinity, -Infinity])(
            "reports NANERRORMSG and falls back when first swing argument is %p",
            nonFinite => {
                const block = getBlock("newswing2");
                block.flow([nonFinite, 1 / 16, true], logo, 0, 10);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 10);
                expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                    1 / 24,
                    1 / 16,
                    0,
                    10
                );
            }
        );

        test.each([NaN, Infinity, -Infinity])(
            "reports NANERRORMSG and falls back when second swing argument is %p",
            nonFinite => {
                const block = getBlock("newswing2");
                block.flow([1 / 16, nonFinite, true], logo, 0, 10);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 10);
                expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                    1 / 16,
                    1 / 8,
                    0,
                    10
                );
            }
        );

        test.each([0, -0, -0.5, 5e-324])(
            "rejects zero, negative, or subnormal-reciprocal first swing value %p",
            invalid => {
                const block = getBlock("newswing2");
                block.flow([invalid, 1 / 16, true], logo, 0, 10);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Swing value must be greater than 0.",
                    10
                );
                expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                    1 / 24,
                    1 / 16,
                    0,
                    10
                );
            }
        );

        test.each([0, -0, -0.5, 5e-324])(
            "rejects zero, negative, or subnormal-reciprocal second swing note value %p",
            invalid => {
                const block = getBlock("newswing2");
                block.flow([1 / 16, invalid, true], logo, 0, 10);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Note value must be greater than 0.",
                    10
                );
                expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                    1 / 16,
                    1 / 8,
                    0,
                    10
                );
            }
        );

        test("forwards valid-subnormal 1e-308 in first swing argument without error", () => {
            const block = getBlock("newswing2");
            block.flow([1e-308, 1 / 16, true], logo, 0, 10);

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                1e-308,
                1 / 16,
                0,
                10
            );
        });

        test("forwards valid-subnormal 1e-308 in second swing argument without error", () => {
            const block = getBlock("newswing2");
            block.flow([1 / 16, 1e-308, true], logo, 0, 10);

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(global.global.Singer.RhythmActions.addSwing).toHaveBeenCalledWith(
                1 / 16,
                1e-308,
                0,
                10
            );
        });
    });

    describe("SkipNotesBlock", () => {
        test("increases skip factor", () => {
            turtle.singer.skipFactor = 0;
            const block = getBlock("skipnotes");
            block.flow([2, true], logo, 0, 10);

            expect(turtle.singer.skipFactor).toBe(2);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(10, 0, "_skip_0_10");
        });

        test("handles null skip value", () => {
            turtle.singer.skipFactor = 0;
            const block = getBlock("skipnotes");
            block.flow([null, true], logo, 0, 10);

            expect(turtle.singer.skipFactor).toBe(0);
        });

        test("nested skip notes blocks each undo their own factor", () => {
            const listeners = {};
            logo.setTurtleListener.mockImplementation((t, name, fn) => (listeners[name] = fn));
            turtle.singer.skipFactor = 1;
            const block = getBlock("skipnotes");
            block.flow([3, true], logo, 0, 10);
            block.flow([2, true], logo, 0, 11);

            listeners._skip_0_11();
            expect(turtle.singer.skipFactor).toBe(4);
            listeners._skip_0_10();
            expect(turtle.singer.skipFactor).toBe(1);
        });

        // Mirrors the skip check in Singer.processNote (js/turtle-singer.js).
        const playNotes = count => {
            const silenced = [];
            for (let i = 0; i < count; i++) {
                let forceSilence = false;
                if (turtle.singer.skipFactor > 1) {
                    if (turtle.singer.skipIndex % turtle.singer.skipFactor > 0) {
                        forceSilence = true;
                    }
                    turtle.singer.skipIndex += 1;
                }
                silenced.push(forceSilence);
            }
            return silenced;
        };

        const runClamp = (skip, noteCount) => {
            let listener;
            logo.setTurtleListener.mockImplementationOnce((t, name, fn) => {
                listener = fn;
            });
            getBlock("skipnotes").flow([skip, true], logo, 0, 10);
            const silenced = playNotes(noteCount);
            listener();
            return silenced;
        };

        test("starts counting notes from zero for each clamp", () => {
            turtle.singer.skipFactor = 1;
            turtle.singer.skipIndex = 3;
            getBlock("skipnotes").flow([1, true], logo, 0, 10);

            expect(turtle.singer.skipIndex).toBe(0);
        });

        test("identical clamps in a row skip the same notes", () => {
            turtle.singer.skipFactor = 1;
            turtle.singer.skipIndex = 0;

            const first = runClamp(1, 3);
            const second = runClamp(1, 3);

            expect(first).toEqual([false, true, false]);
            expect(second).toEqual([false, true, false]);
            expect(turtle.singer.skipFactor).toBe(1);
        });

        test("larger skip values restart their pattern for each clamp", () => {
            turtle.singer.skipFactor = 1;
            turtle.singer.skipIndex = 0;

            const first = runClamp(2, 4);
            const second = runClamp(2, 4);

            expect(first).toEqual([false, true, true, false]);
            expect(second).toEqual([false, true, true, false]);
        });

        test("resumes the enclosing count, including notes counted inside the clamp", () => {
            turtle.singer.skipFactor = 2;
            turtle.singer.skipIndex = 5;

            runClamp(1, 3);

            expect(turtle.singer.skipIndex).toBe(8);
            expect(turtle.singer.skipFactor).toBe(2);
        });

        test("does not reset the count when the skip value is rejected", () => {
            turtle.singer.skipFactor = 1;
            turtle.singer.skipIndex = 4;
            getBlock("skipnotes").flow([0, true], logo, 0, 10);

            expect(turtle.singer.skipIndex).toBe(4);
            expect(logo.setTurtleListener).not.toHaveBeenCalled();
        });

        test.each([NaN, Infinity, -Infinity])(
            "rejects non-finite skip value %p without corrupting skipFactor or registering listeners",
            badValue => {
                turtle.singer.skipFactor = 1;
                turtle.singer.skipIndex = 4;

                const result = getBlock("skipnotes").flow([badValue, true], logo, 0, 10);

                expect(result).toBeUndefined();
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 10);
                expect(turtle.singer.skipFactor).toBe(1);
                expect(turtle.singer.skipIndex).toBe(4);
                expect(logo.setDispatchBlock).not.toHaveBeenCalled();
                expect(logo.setTurtleListener).not.toHaveBeenCalled();
            }
        );

        test("subsequent valid skip clamp continues skipping notes after a non-finite clamp", () => {
            turtle.singer.skipFactor = 1;
            turtle.singer.skipIndex = 0;

            getBlock("skipnotes").flow([Infinity, true], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 10);
            expect(turtle.singer.skipFactor).toBe(1);

            const silenced = runClamp(2, 4);
            expect(silenced).toEqual([false, true, true, false]);
            expect(turtle.singer.skipFactor).toBe(1);
        });
    });

    describe("MultiplyBeatFactorBlock", () => {
        test("calls multiplyNoteValue with valid factor", () => {
            const block = getBlock("multiplybeatfactor");
            block.flow([2, true], logo, 0, 10);

            expect(global.global.Singer.RhythmActions.multiplyNoteValue).toHaveBeenCalledWith(
                2,
                0,
                10
            );
        });

        test("handles null factor", () => {
            const block = getBlock("multiplybeatfactor");
            block.flow([null, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.multiplyNoteValue).toHaveBeenCalledWith(
                2,
                0,
                10
            );
        });

        test("shows a positive-number message for a negative factor", () => {
            const block = getBlock("multiplybeatfactor");
            block.flow([-1, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Multiply note value must be greater than 0.",
                10
            );
            expect(activity.errorMsg).not.toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.multiplyNoteValue).toHaveBeenCalledWith(
                2,
                0,
                10
            );
        });

        test("shows a positive-number message for a zero factor", () => {
            const block = getBlock("multiplybeatfactor");
            block.flow([0, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Multiply note value must be greater than 0.",
                10
            );
            expect(activity.errorMsg).not.toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.multiplyNoteValue).toHaveBeenCalledWith(
                2,
                0,
                10
            );
        });

        test.each([NaN, Infinity, -Infinity])(
            "reports NANERRORMSG and falls back to 2 for non-finite factor %p",
            nonFinite => {
                const block = getBlock("multiplybeatfactor");
                block.flow([nonFinite, true], logo, 0, 10);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 10);
                expect(global.global.Singer.RhythmActions.multiplyNoteValue).toHaveBeenCalledWith(
                    2,
                    0,
                    10
                );
            }
        );
    });

    describe("TieBlock", () => {
        test("calls doTie", () => {
            const block = getBlock("tie");
            block.flow([true], logo, 0, 10);

            expect(global.global.Singer.RhythmActions.doTie).toHaveBeenCalledWith(0, 10);
        });

        test("returns early if args undefined", () => {
            const block = getBlock("tie");
            const result = block.flow([undefined], logo, 0, 10);

            expect(result).toBeUndefined();
            expect(global.global.Singer.RhythmActions.doTie).not.toHaveBeenCalled();
        });
    });

    describe("RhythmicDot2Block", () => {
        test("calls doRhythmicDot with dot count", () => {
            const block = getBlock("rhythmicdot2");
            block.flow([2, true], logo, 0, 10);

            expect(global.global.Singer.RhythmActions.doRhythmicDot).toHaveBeenCalledWith(2, 0, 10);
        });

        test("handles null dot count", () => {
            const block = getBlock("rhythmicdot2");
            block.flow([null, true], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 10);
            expect(global.global.Singer.RhythmActions.doRhythmicDot).toHaveBeenCalledWith(0, 0, 10);
        });
    });

    describe("Rest2Block", () => {
        test("plays rest", () => {
            const block = getBlock("rest2");
            block.flow([], logo, 0);

            expect(global.global.Singer.RhythmActions.playRest).toHaveBeenCalledWith(0);
        });
    });

    describe("Note Value Blocks", () => {
        test("note4 block is defined", () => {
            const block = getBlock("note4");
            expect(block).toBeDefined();
            expect(block.formDefn.args).toBe(1);
        });

        test("note macro blocks have empty flow", () => {
            const blocks = ["note1", "note2", "note3", "note4", "note5", "note6", "note7", "note8"];

            blocks.forEach(blockName => {
                const block = getBlock(blockName);
                expect(block).toBeDefined();
                expect(typeof block.flow).toBe("function");
                const result = block.flow();
                expect(result).toBeUndefined();
            });
        });
    });

    describe("Block Properties", () => {
        test("MillisecondsBlock has correct form", () => {
            const block = getBlock("osctime");
            expect(block.formDefn.args).toBe(1);
            expect(block.formDefn.defaults).toEqual([200]);
            expect(block.formDefn.canCollapse).toBe(true);
        });

        test("NewSwing2Block has correct form with labels", () => {
            const block = getBlock("newswing2");
            expect(block.formDefn.args).toBe(2);
            expect(block.formDefn.defaults).toEqual([1 / 24, 1 / 8]);
            expect(block.formDefn.argLabels).toEqual(["swing value", "note value"]);
        });

        test("TieBlock is beginner block", () => {
            const block = getBlock("tie");
            expect(block.isBeginner).toBe(true);
        });

        test("SwingBlock is deprecated", () => {
            const block = getBlock("swing");
            expect(block.deprecated).toBe(true);
            expect(block.hidden).toBe(true);
        });
    });
    describe("MyNoteValueBlock", () => {
        test("updateParameter returns mixedNumber of block value", () => {
            activity.blocks.blockList[0] = { value: 4 };
            const block = getBlock("mynotevalue");
            const result = block.updateParameter(logo, 0, 0);
            expect(result).toBe(4);
        });

        test("arg pushes to statusFields when inStatusMatrix and parent is print", () => {
            activity.blocks.blockList[0] = {
                connections: [1],
                value: 4
            };
            activity.blocks.blockList[1] = { name: "print" };
            logo.inStatusMatrix = true;
            const block = getBlock("mynotevalue");
            block.arg(logo, 0, 0);
            expect(logo.statusFields).toContainEqual([0, "mynotevalue"]);
        });
    });

    describe("SkipFactorBlock", () => {
        test("updateParameter returns block value directly", () => {
            activity.blocks.blockList[0] = { value: 2 };
            const block = getBlock("skipfactor");
            const result = block.updateParameter(logo, 0, 0);
            expect(result).toBe(2);
        });

        test("arg returns skipFactor when not in statusMatrix", () => {
            activity.blocks.blockList[0] = { connections: [null] };
            logo.inStatusMatrix = false;
            turtle.singer.skipFactor = 3;
            const block = getBlock("skipfactor");
            const result = block.arg(logo, 0, 0);
            expect(result).toBe(3);
        });

        test("arg pushes to statusFields when inStatusMatrix and parent is print", () => {
            activity.blocks.blockList[0] = { connections: [1] };
            activity.blocks.blockList[1] = { name: "print" };
            logo.inStatusMatrix = true;
            const block = getBlock("skipfactor");
            block.arg(logo, 0, 0);
            expect(logo.statusFields).toContainEqual([0, "skip"]);
        });
    });

    describe("OscTimeBlock", () => {
        test("flow calls playNote", () => {
            const block = getBlock("osctime");
            block.flow([0.25, 1], logo, 0, 5, null);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                0.25,
                "osctime",
                0,
                5
            );
        });

        test("flow uses default value when arg is null", () => {
            const block = getBlock("osctime");
            block.flow([null, 1], logo, 0, 5, null);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(200, "osctime", 0, 5);
        });

        test("flow queues no child flow when playNote rejects the note", () => {
            global.Singer.RhythmActions.playNote.mockReturnValue(false);
            const block = getBlock("osctime");
            const result = block.flow([0.25, 1], logo, 0, 5, null);
            expect(result).toEqual([null, 0]);
            global.Singer.RhythmActions.playNote.mockReturnValue(undefined);
        });
    });

    describe("NewSwingBlock", () => {
        test("flow pushes swing values and sets listeners", () => {
            const block = getBlock("newswing");
            block.flow([24, 1], logo, 0, 5);
            expect(turtle.singer.swing.length).toBeGreaterThan(0);
            expect(logo.setDispatchBlock).toHaveBeenCalled();
            expect(logo.setTurtleListener).toHaveBeenCalled();
        });
    });

    describe("NewSwing2Block", () => {
        test("flow pushes swing values and sets listeners", () => {
            const block = getBlock("newswing2");
            block.flow([1 / 24, 1 / 12, 1], logo, 0, 5);
            expect(global.Singer.RhythmActions.addSwing).toHaveBeenCalled();
        });
    });

    describe("SkipNotesBlock", () => {
        test("flow increments skipFactor and sets listener", () => {
            const block = getBlock("skipnotes");
            block.flow([2, 1], logo, 0, 5);
            expect(turtle.singer.skipFactor).toBe(2);
            expect(logo.setDispatchBlock).toHaveBeenCalled();
            expect(logo.setTurtleListener).toHaveBeenCalled();
        });

        test("flow handles null arg as 0", () => {
            const block = getBlock("skipnotes");
            block.flow([null, 1], logo, 0, 5);
            expect(turtle.singer.skipFactor).toBe(0);
        });
    });

    describe("RhythmicDot2Block", () => {
        test("flow calls errorMsg when arg is null", () => {
            const block = getBlock("rhythmicdot2");
            block.flow([null, 1], logo, 0, 5);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 5);
        });

        test("flow calls doRhythmicDot and returns args", () => {
            const block = getBlock("rhythmicdot2");
            const result = block.flow([0.25, 1], logo, 0, 5);
            expect(global.Singer.RhythmActions.doRhythmicDot).toHaveBeenCalled();
            expect(result).toEqual([1, 1]);
        });
    });

    describe("NoteBlock", () => {
        test("flow returns undefined when args[1] is undefined", () => {
            const block = getBlock("note");
            const result = block.flow([0.25], logo, 0, 5, null);
            expect(result).toBeUndefined();
        });

        test("flow calls errorMsg when arg is null", () => {
            const block = getBlock("note");
            block.flow([null, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 5);
        });

        test("flow calls errorMsg when arg <= 0", () => {
            const block = getBlock("note");
            block.flow([-1, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalled();
        });

        test("flow calls playNote with correct value", () => {
            const block = getBlock("note");
            block.flow([0.5, 1], logo, 0, 5, null);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(0.5, "note", 0, 5);
        });

        test.each([0, -0, 5e-324, -Number.MIN_VALUE])(
            "rejects zero or subnormal-reciprocal duration %p and falls back to denominator 4",
            invalid => {
                const block = getBlock("note");
                block.flow([invalid, 1], logo, 0, 5, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Note value must be greater than 0.",
                    5
                );
                expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(4, "note", 0, 5);
            }
        );

        test("passes positive magnitude to playNote for ordinary negative finite duration -4", () => {
            const block = getBlock("note");
            block.flow([-4, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Note value must be greater than 0.", 5);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(4, "note", 0, 5);
        });

        test("preserves valid-subnormal duration 1e-308 without error", () => {
            const block = getBlock("note");
            block.flow([1e-308, 1], logo, 0, 5, null);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(1e-308, "note", 0, 5);
        });

        test.each([NaN, Infinity, -Infinity])(
            "reports NANERRORMSG and falls back to denominator 4 for non-finite duration %p",
            nonFinite => {
                const block = getBlock("note");
                block.flow([nonFinite, 1], logo, 0, 5, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 5);
                expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(4, "note", 0, 5);
            }
        );

        test("flow queues no child flow when playNote rejects the note", () => {
            global.Singer.RhythmActions.playNote.mockReturnValue(false);
            const block = getBlock("note");
            const result = block.flow([0.5, 1], logo, 0, 5, null);
            expect(result).toEqual([null, 0]);
            global.Singer.RhythmActions.playNote.mockReturnValue(undefined);
        });
    });

    describe("NewNoteBlock", () => {
        test("flow returns undefined when args[1] is undefined", () => {
            const block = getBlock("newnote");
            const result = block.flow([0.25], logo, 0, 5, null);
            expect(result).toBeUndefined();
        });

        test("flow calls errorMsg when arg is null", () => {
            const block = getBlock("newnote");
            block.flow([null, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 5);
        });

        test("flow calls errorMsg when arg <= 0", () => {
            const block = getBlock("newnote");
            block.flow([-1, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalled();
        });

        test("passes positive magnitude to playNote for ordinary negative finite duration -4", () => {
            turtle.singer.inNoteBlock = [];
            const block = getBlock("newnote");
            block.flow([-4, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Note value must be greater than 0.", 5);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(4, "newnote", 0, 5);
        });

        test("falls back to 1/4 for negative subnormal duration -Number.MIN_VALUE", () => {
            turtle.singer.inNoteBlock = [];
            const block = getBlock("newnote");
            block.flow([-Number.MIN_VALUE, 1], logo, 0, 5, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Note value must be greater than 0.", 5);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                1 / 4,
                "newnote",
                0,
                5
            );
        });

        test("preserves valid-subnormal duration 1e-308 without error", () => {
            turtle.singer.inNoteBlock = [];
            const block = getBlock("newnote");
            block.flow([1e-308, 1], logo, 0, 5, null);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                1e-308,
                "newnote",
                0,
                5
            );
        });

        test("flow calls playNote and handles inNoteBlock", () => {
            turtle.singer.inNoteBlock = [1];
            const block = getBlock("newnote");
            block.flow([0.5, 1], logo, 0, 5, null);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalled();
        });

        test("flow calls playNote when inNoteBlock is empty", () => {
            turtle.singer.inNoteBlock = [];
            const block = getBlock("newnote");
            block.flow([0.5, 1], logo, 0, 5, null);
            expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(0.5, "newnote", 0, 5);
        });

        test.each([0, 5e-324])(
            "falls back to 1/4 instead of forwarding zero or subnormal duration %p",
            invalid => {
                turtle.singer.inNoteBlock = [];
                logo.inMatrix = true;
                logo.tupletRhythms = [];
                const block = getBlock("newnote");
                block.flow([invalid, 1], logo, 0, 5, null);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Note value must be greater than 0.",
                    5
                );
                expect(logo.tupletRhythms).toEqual([["individual", 1, 4]]);
                expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                    1 / 4,
                    "newnote",
                    0,
                    5
                );
            }
        );

        test.each([NaN, Infinity, -Infinity])(
            "reports NANERRORMSG and falls back to 1/4 for non-finite duration %p",
            nonFinite => {
                turtle.singer.inNoteBlock = [1];
                const block = getBlock("newnote");
                block.flow([nonFinite, 1], logo, 0, 5, null);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 5);
                expect(global.Singer.RhythmActions.playNote).toHaveBeenCalledWith(
                    1 / 4,
                    "newnote",
                    0,
                    5
                );
            }
        );

        test("flow queues no child flow when playNote rejects the note", () => {
            global.Singer.RhythmActions.playNote.mockReturnValue(false);
            const block = getBlock("newnote");
            const result = block.flow([0.5, 1], logo, 0, 5, null);
            expect(result).toEqual([null, 0]);
            global.Singer.RhythmActions.playNote.mockReturnValue(undefined);
        });

        test("flow queues the child flow when playNote accepts the note", () => {
            global.Singer.RhythmActions.playNote.mockReturnValue(true);
            const block = getBlock("newnote");
            const result = block.flow([0.5, 1], logo, 0, 5, null);
            expect(result).toEqual([1, 1]);
            global.Singer.RhythmActions.playNote.mockReturnValue(undefined);
        });
    });

    describe("Callback and listener body coverage", () => {
        test("NewSwingBlock listener fires and pops swing when not suppressed", () => {
            let capturedListener;
            logo.setTurtleListener.mockImplementation((t, name, fn) => {
                capturedListener = fn;
            });
            const block = getBlock("newswing");
            block.flow([24, 1], logo, 0, 5);
            turtle.singer.suppressOutput = false;
            capturedListener({});
            expect(turtle.singer.swing.length).toBe(0);
            expect(turtle.singer.swingCarryOver).toBe(0);
        });

        test("NewSwingBlock cleans its state when output becomes suppressed", () => {
            let capturedListener;
            logo.setTurtleListener.mockImplementation((t, name, fn) => {
                capturedListener = fn;
            });
            const block = getBlock("newswing");
            block.flow([24, 1], logo, 0, 5);
            turtle.singer.suppressOutput = true;
            capturedListener({});
            expect(turtle.singer.swing).toEqual([]);
            expect(turtle.singer.swingTarget).toEqual([]);
        });

        test("SkipNotesBlock listener decrements skipFactor", () => {
            let capturedListener;
            logo.setTurtleListener.mockImplementation((t, name, fn) => {
                capturedListener = fn;
            });
            const block = getBlock("skipnotes");
            block.flow([2, 1], logo, 0, 5);
            capturedListener({});
            expect(turtle.singer.skipFactor).toBe(0);
        });

        test("legacy Dot applies one dot and returns its child flow", () => {
            expect(getBlock("rhythmicdot").flow([7], logo, 0, 5)).toEqual([7, 1]);
            expect(Singer.RhythmActions.doRhythmicDot).toHaveBeenCalledWith(1, 0, 5);
        });
        test("RhythmicDotBlock calls errorMsg when arg is null", () => {
            const block = getBlock("rhythmicdot");
            block.flow([null, 1], logo, 0, 5);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 5);
        });
    });

    describe("timing clamp lifecycle", () => {
        const mockedActions = Singer.RhythmActions;

        beforeEach(() => {
            activity.logo = logo;
            setupRhythmActions(activity);
            Object.assign(turtle.singer, {
                beatFactorValues: [],
                backward: [],
                dropPendingNotes: jest.fn()
            });
            turtle.listeners = {};
            turtle.endOfClampSignals = {};
            turtle.butNotThese = {};
            Object.assign(logo, {
                turtles: activity.turtles,
                blockList: activity.blocks.blockList,
                deps: { utils: { last: global.last } },
                stage: {
                    addEventListener: jest.fn(),
                    removeEventListener: jest.fn(),
                    dispatchEvent: name => turtle.listeners[name]()
                },
                stepQueue: {},
                _invalidateTurtleRun: jest.fn(),
                setDispatchBlock: Logo.prototype.setDispatchBlock,
                setTurtleListener: Logo.prototype.setTurtleListener,
                dispatchUnissuedSignals: Logo.prototype.dispatchUnissuedSignals
            });
        });

        afterEach(() => {
            Singer.RhythmActions = mockedActions;
        });

        test("legacy Dot restores one activation per visit to the same exit", () => {
            logo.blockList[10] = { connections: [null, 7, 11] };
            const block = getBlock("rhythmicdot");
            block.flow([7], logo, 0, 10);
            const outerBeatFactor = turtle.singer.beatFactor;
            block.flow([7], logo, 0, 10);

            const signals = turtle.endOfClampSignals[11];
            const [outer, inner] = signals;
            const innerListener = turtle.listeners[inner];
            expect(outer).not.toBe(inner);
            expect(turtle.singer.dotCount).toBe(2);

            Logo.dispatchClampSignals(signals, logo.stage, turtle.listeners);
            innerListener();
            expect(signals).toEqual([outer]);
            expect(turtle.singer.dotCount).toBe(1);
            expect(turtle.singer.beatFactor).toBe(outerBeatFactor);
            expect(turtle.listeners[inner]).toBeUndefined();

            Logo.dispatchClampSignals(signals, logo.stage, turtle.listeners);
            expect(turtle.singer.dotCount).toBe(0);
            expect(turtle.singer.beatFactor).toBe(1);
            expect(turtle.singer.beatFactorValues).toEqual([]);
            expect(turtle.listeners).toEqual({});
            expect(logo.stage.removeEventListener).toHaveBeenCalledTimes(2);
        });

        test.each([
            ["multiplybeatfactor", 2, 10, 20],
            ["multiplybeatfactor", 2, 20, 10],
            ["rhythmicdot2", 1, 10, 20],
            ["rhythmicdot2", 1, 20, 10]
        ])(
            "Stop Mouse restores %s(%i) around legacy Dot with exits %i and %i",
            (name, value, outer, inner) => {
                logo.blockList[1] = { connections: [null, null, 2, outer] };
                logo.blockList[2] = { connections: [1, 3, inner] };
                getBlock(name).flow([value, 2], logo, 0, 1);
                getBlock("rhythmicdot").flow([3], logo, 0, 2);
                expect(turtle.singer.dotCount).toBe(name === "rhythmicdot2" ? 2 : 1);

                Logo.prototype.stopTurtleRun.call(logo, 0);
                expect(turtle.singer.dotCount).toBe(0);
                expect(turtle.singer.beatFactor).toBe(1);
                expect(turtle.singer.beatFactorValues).toEqual([]);
            }
        );

        test.each([0, 1])("Global Stop retires Dot(%i) on every restart", dots => {
            logo.turtles.turtleList = [turtle];
            logo.turtles.markAllAsStopped = jest.fn();
            logo.deps.config = {};
            Object.assign(logo, {
                synth: {},
                blocks: { bringToTop: jest.fn() },
                _timerManager: { clearAll: jest.fn() },
                _cancelSpeech: jest.fn(),
                clearTurtleListeners: Logo.prototype.clearTurtleListeners,
                _resetExportSteps: Logo.prototype._resetExportSteps,
                _cleanupAfterCompletion: jest.fn(),
                onStopTurtle: jest.fn(),
                _restoreConnections: jest.fn()
            });
            logo.blockList[1] = { connections: [null, null, 2, 10] };
            logo.blockList[2] = { connections: [1, null, 3, 20] };
            const { singer } = turtle;
            singer.beatFactor = 1.25;
            for (let run = 0; run < 3; run++) {
                getBlock("rhythmicdot2").flow([dots, 2], logo, 0, 1);
                if (dots) getBlock("multiplybeatfactor").flow([2, 3], logo, 0, 2);
                expect(singer.beatFactorValues).toHaveLength(dots ? 2 : 1);

                Logo.prototype.doStopTurtles.call(logo);
                expect(turtle.listeners).toEqual({});
                expect(turtle.endOfClampSignals).toEqual({});
                expect(singer.beatFactorValues).toEqual([]);
                expect(singer.dotCount).toBe(0);
                expect(singer.beatFactor).toBe(1.25);
            }
        });
    });

    // ── SwingBlock listener suppressOutput (lines 253-258) ──────────────
    describe("SwingBlock listener with suppressOutput false", () => {
        test("listener pops swing and swingTarget when suppressOutput is false", () => {
            const block = getBlock("swing");
            block.flow([32, true], logo, 0, 10);
            turtle.singer.suppressOutput = false;
            const listenerCall = logo.setTurtleListener.mock.calls[0];
            const listener = listenerCall[2];
            listener({});
            expect(turtle.singer.swing.length).toBe(0);
            expect(turtle.singer.swingTarget.length).toBe(0);
            expect(turtle.singer.swingCarryOver).toBe(0);
        });

        test("listener cleans its state when suppressOutput is true", () => {
            const block = getBlock("swing");
            block.flow([32, true], logo, 0, 10);
            turtle.singer.suppressOutput = true;
            const listenerCall = logo.setTurtleListener.mock.calls[0];
            const listener = listenerCall[2];
            listener({});
            expect(turtle.singer.swing.length).toBe(0);
            expect(turtle.singer.swingTarget.length).toBe(0);
        });
    });

    // ── NewSwingBlock flow (lines 307-328) ───────────────────────────────
    describe("NewSwingBlock flow", () => {
        test("pushes inverse swing value and sets up listener", () => {
            const block = getBlock("newswing");
            const result = block.flow([24, true], logo, 0, 10);
            expect(turtle.singer.swing).toContain(1 / 24);
            expect(turtle.singer.swingTarget).toContainEqual(null);
            expect(turtle.singer.swingCarryOver).toBe(0);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                10,
                0,
                expect.stringMatching(/^_swing_0_10_\d+$/)
            );
            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                logo.setDispatchBlock.mock.calls[0][2],
                expect.any(Function)
            );
            expect(result).toEqual([true, 1]);
        });

        test("newswing listener pops when suppressOutput is false", () => {
            const block = getBlock("newswing");
            block.flow([24, true], logo, 0, 10);
            turtle.singer.suppressOutput = false;
            const listener = logo.setTurtleListener.mock.calls[0][2];
            listener({});
            expect(turtle.singer.swing.length).toBe(0);
            expect(turtle.singer.swingTarget.length).toBe(0);
            expect(turtle.singer.swingCarryOver).toBe(0);
        });

        test("newswing listener cleans its state when suppressOutput is true", () => {
            const block = getBlock("newswing");
            block.flow([24, true], logo, 0, 10);
            turtle.singer.suppressOutput = true;
            const listener = logo.setTurtleListener.mock.calls[0][2];
            listener({});
            expect(turtle.singer.swing.length).toBe(0);
            expect(turtle.singer.swingTarget.length).toBe(0);
        });
    });

    describe("legacy swing listener lifecycle", () => {
        test.each([
            ["swing", 32, "swing", 16],
            ["newswing", 1 / 32, "newswing", 1 / 16],
            ["swing", 32, "newswing", 1 / 16]
        ])(
            "cleans nested %s (%s) and %s (%s) activations independently",
            (outerBlock, outerValue, innerBlock, innerValue) => {
                turtle.listeners = {};

                logo.setTurtleListener.mockImplementation((_, name, callback) => {
                    turtle.listeners[name] = callback;
                });

                getBlock(outerBlock).flow([outerValue, true], logo, 0, 10);
                getBlock(innerBlock).flow([innerValue, true], logo, 0, 10);

                const [, outerName, outerListener] = logo.setTurtleListener.mock.calls[0];
                const [, innerName, innerListener] = logo.setTurtleListener.mock.calls[1];

                expect(outerName).not.toBe(innerName);
                expect(turtle.singer.swing).toEqual([32, 16]);

                const signals = [outerName, innerName];
                logo.stage.dispatchEvent = name => turtle.listeners[name]();
                Logo.dispatchClampSignals(signals, logo.stage, turtle.listeners);
                expect(signals).toEqual([outerName]);
                innerListener();

                expect(turtle.singer.swing).toEqual([32]);
                expect(turtle.singer.swingTarget).toEqual([null]);
                expect(turtle.listeners[innerName]).toBeUndefined();
                expect(turtle.listeners[outerName]).toBe(outerListener);

                Logo.dispatchClampSignals(signals, logo.stage, turtle.listeners);

                expect(turtle.singer.swing).toEqual([]);
                expect(turtle.singer.swingTarget).toEqual([]);
                expect(Object.keys(turtle.listeners)).toHaveLength(0);
                expect(logo.stage.removeEventListener.mock.calls).toEqual([
                    [innerName, innerListener, false],
                    [outerName, outerListener, false]
                ]);
            }
        );
    });

    describe("noteContainer capability", () => {
        test("newnote declares noteContainer capability", () => {
            expect(getBlock("newnote").getCapability("noteContainer")).toBe(true);
        });

        test("osctime declares noteContainer capability", () => {
            expect(getBlock("osctime").getCapability("noteContainer")).toBe(true);
        });
    });

    describe("inlineCollapsible capability", () => {
        test("newnote declares collapsible and inlineCollapsible", () => {
            expect(getBlock("newnote").getCapability("collapsible")).toBe(true);
            expect(getBlock("newnote").getCapability("inlineCollapsible")).toBe(true);
        });

        test("osctime declares collapsible and inlineCollapsible", () => {
            expect(getBlock("osctime").getCapability("collapsible")).toBe(true);
            expect(getBlock("osctime").getCapability("inlineCollapsible")).toBe(true);
        });
    });

    describe("Blocks note-container migration", () => {
        test("addDefaultBlock() adds vspace and rest2 inside a note container", () => {
            const blocks = createBlocksHarness();
            blocks.blockList[0] = {
                name: "newnote",
                connections: [null, null, null],
                isNoteContainer: jest.fn().mockReturnValue(true)
            };

            blocks.addDefaultBlock(0, 1, false);

            expect(blocks.blockList[0].connections[2]).toBe(1);
            expect(blocks.blockList[1].name).toBe("vspace");
            expect(blocks.blockList[1].connections[0]).toBe(0);
            expect(blocks.blockList[1].connections[1]).toBe(2);
            expect(blocks.blockList[2].name).toBe("rest2");
            expect(blocks.blockList[2].connections[0]).toBe(1);
            expect(blocks.blockList[2].connections[1]).toBeNull();
        });

        test("deletePreviousDefault() keeps pitch cleanup inside a note container", () => {
            const blocks = createBlocksHarness();
            blocks._blockInStack.mockReturnValue(true);
            blocks.blockList[0] = {
                name: "rest2",
                connections: [1, null],
                hide: jest.fn(),
                trash: false,
                isNoteContainer: jest.fn().mockReturnValue(false)
            };
            blocks.blockList[1] = {
                name: "newnote",
                connections: [null, null, null],
                hide: jest.fn(),
                trash: false,
                isNoteContainer: jest.fn().mockReturnValue(true)
            };

            expect(blocks.deletePreviousDefault(0)).toBe(1);
        });

        test("deletePreviousDefault() stops when the next ancestor is a note container", () => {
            const blocks = createBlocksHarness();
            blocks._blockInStack.mockReturnValue(false);
            blocks.blockList[0] = {
                name: "vspace",
                connections: [1],
                hide: jest.fn(),
                trash: false,
                isNoteContainer: jest.fn().mockReturnValue(false)
            };
            blocks.blockList[1] = {
                name: "newnote",
                connections: [null, null, null],
                hide: jest.fn(),
                trash: false,
                isNoteContainer: jest.fn().mockReturnValue(true)
            };

            expect(blocks.deletePreviousDefault(0)).toBe(1);
        });

        test("_insideNoteBlock() returns the note container ancestor", () => {
            const blocks = createBlocksHarness();
            blocks.blockList[0] = {
                connections: [1],
                isNoteContainer: jest.fn().mockReturnValue(false)
            };
            blocks.blockList[1] = {
                connections: [null, 2, 3],
                isExpandableBlock: jest.fn().mockReturnValue(true),
                isArgFlowClampBlock: jest.fn().mockReturnValue(false),
                isLeftClampBlock: jest.fn().mockReturnValue(false),
                isNoteContainer: jest.fn().mockReturnValue(true)
            };

            expect(blocks._insideNoteBlock(0)).toBe(1);
        });

        test("_insideNoteBlock() returns null for a non-container expandable ancestor", () => {
            const blocks = createBlocksHarness();
            blocks.blockList[0] = {
                connections: [1],
                isNoteContainer: jest.fn().mockReturnValue(false)
            };
            blocks.blockList[1] = {
                connections: [null, 2, 3],
                isExpandableBlock: jest.fn().mockReturnValue(true),
                isArgFlowClampBlock: jest.fn().mockReturnValue(false),
                isLeftClampBlock: jest.fn().mockReturnValue(false),
                isNoteContainer: jest.fn().mockReturnValue(false)
            };

            expect(blocks._insideNoteBlock(0)).toBeNull();
        });

        test("_insideNoteBlock() recurses through a non-expandable ancestor", () => {
            const blocks = createBlocksHarness();
            blocks.blockList[0] = {
                connections: [1],
                isNoteContainer: jest.fn().mockReturnValue(false)
            };
            blocks.blockList[1] = {
                connections: [2],
                isExpandableBlock: jest.fn().mockReturnValue(false),
                isArgFlowClampBlock: jest.fn().mockReturnValue(false),
                isLeftClampBlock: jest.fn().mockReturnValue(false),
                isNoteContainer: jest.fn().mockReturnValue(false)
            };
            blocks.blockList[2] = {
                connections: [null, 3, 4],
                isExpandableBlock: jest.fn().mockReturnValue(true),
                isArgFlowClampBlock: jest.fn().mockReturnValue(false),
                isLeftClampBlock: jest.fn().mockReturnValue(false),
                isNoteContainer: jest.fn().mockReturnValue(true)
            };

            expect(blocks._insideNoteBlock(0)).toBe(2);
        });
    });
});
