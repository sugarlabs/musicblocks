/**
 * MusicBlocks v3.6.2
 *
 * @author Alok Dangre
 *
 * @copyright 2025 Alok Dangre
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

const { setupOrnamentBlocks } = require("../OrnamentBlocks");

describe("setupOrnamentBlocks", () => {
    let activity, logo, createdBlocks;

    class DummyValueBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
        }

        setPalette(palette, activity) {
            this.palette = palette;
            return this;
        }

        beginnerBlock(flag) {
            this.isBeginner = flag;
            return this;
        }

        setHelpString(helpArray) {
            this.help = helpArray;
            return this;
        }

        formBlock(params) {
            this.blockParams = params;
            return this;
        }

        makeMacro(macroFunc) {
            this.macro = macroFunc;
            return this;
        }

        setup(activity) {
            return this;
        }
    }

    class DummyFlowClampBlock extends DummyValueBlock {}

    beforeEach(() => {
        createdBlocks = {};

        global._ = jest.fn(str => str);
        global.ValueBlock = DummyValueBlock;
        global.FlowClampBlock = DummyFlowClampBlock;
        global.NOINPUTERRORMSG = "No input provided";
        global.NANERRORMSG = "Not a number";
        global.last = arr => arr[arr.length - 1];

        global.Singer = {
            OrnamentActions: {
                doNeighbor: jest.fn(),
                setSlur: jest.fn(),
                setStaccato: jest.fn()
            },
            noteCounter: jest.fn((logo, turtle, val) => val)
        };

        activity = {
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            blocks: { blockList: {} }
        };

        activity.turtles = {
            turtleObjs: {},
            ithTurtle(turtle) {
                if (!this.turtleObjs[turtle]) {
                    this.turtleObjs[turtle] = {
                        singer: { staccato: [], glide: [], justCounting: [] }
                    };
                }
                return this.turtleObjs[turtle];
            }
        };

        logo = {
            inStatusMatrix: false,
            statusFields: [],
            stopTurtle: false,
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            notation: {
                notationBeginSlur: jest.fn(),
                notationEndSlur: jest.fn()
            }
        };

        setupOrnamentBlocks(activity);
    });

    describe("StaccatoFactorBlock", () => {
        it('should push "staccato" status when in status matrix', () => {
            const blk = "blkSF1";
            activity.blocks.blockList[blk] = { connections: [10] };
            activity.blocks.blockList[10] = { name: "print" };
            logo.inStatusMatrix = true;
            const staccatoFactorBlock = createdBlocks["staccatofactor"];
            staccatoFactorBlock.arg(logo, 0, blk);
            expect(logo.statusFields).toContainEqual([blk, "staccato"]);
        });

        it("should handle detached staccatofactor block in status matrix without throwing", () => {
            const blk = "blkSF_detached";
            activity.blocks.blockList[blk] = { connections: [null] };
            logo.inStatusMatrix = true;
            const turtleObj = activity.turtles.ithTurtle(0);
            turtleObj.singer.staccato = [5];
            const staccatoFactorBlock = createdBlocks["staccatofactor"];
            let result;
            expect(() => {
                result = staccatoFactorBlock.arg(logo, 0, blk);
            }).not.toThrow();
            expect(result).toBe(5);
        });

        it("should return the last staccato factor if available", () => {
            logo.inStatusMatrix = false;
            const turtleObj = activity.turtles.ithTurtle(0);
            turtleObj.singer.staccato = [5, 10, 15];
            const staccatoFactorBlock = createdBlocks["staccatofactor"];
            const result = staccatoFactorBlock.arg(logo, 0, "blkSF2");
            expect(result).toEqual(15);
        });

        it("should return 0 if no staccato factors exist", () => {
            logo.inStatusMatrix = false;
            const turtleObj = activity.turtles.ithTurtle(0);
            turtleObj.singer.staccato = [];
            const staccatoFactorBlock = createdBlocks["staccatofactor"];
            const result = staccatoFactorBlock.arg(logo, 0, "blkSF3");
            expect(result).toEqual(0);
        });

        it("updateParameter should return the block value from activity", () => {
            const blk = "blkSF4";
            activity.blocks.blockList[blk] = { value: 42 };
            const staccatoFactorBlock = createdBlocks["staccatofactor"];
            const result = staccatoFactorBlock.updateParameter(logo, 0, blk);
            expect(result).toEqual(42);
        });
    });

    describe("SlurFactorBlock", () => {
        it('should push "slur" status when in status matrix', () => {
            const blk = "blkSLF1";
            activity.blocks.blockList[blk] = { connections: [20] };
            activity.blocks.blockList[20] = { name: "print" };
            logo.inStatusMatrix = true;
            const slurFactorBlock = createdBlocks["slurfactor"];
            slurFactorBlock.arg(logo, 0, blk);
            expect(logo.statusFields).toContainEqual([blk, "slur"]);
        });

        it("should handle detached slurfactor block in status matrix without throwing", () => {
            const blk = "blkSLF_detached";
            activity.blocks.blockList[blk] = { connections: [null] };
            logo.inStatusMatrix = true;
            const turtleObj = activity.turtles.ithTurtle(0);
            turtleObj.singer.staccato = [3];
            const slurFactorBlock = createdBlocks["slurfactor"];
            let result;
            expect(() => {
                result = slurFactorBlock.arg(logo, 0, blk);
            }).not.toThrow();
            expect(result).toBe(-3);
        });

        it("should return negative of the last staccato factor if available", () => {
            logo.inStatusMatrix = false;
            const turtleObj = activity.turtles.ithTurtle(0);
            turtleObj.singer.staccato = [3, 6, 9];
            const slurFactorBlock = createdBlocks["slurfactor"];
            const result = slurFactorBlock.arg(logo, 0, "blkSLF2");
            expect(result).toEqual(-9);
        });

        it("should return 0 if no staccato factors exist", () => {
            logo.inStatusMatrix = false;
            const turtleObj = activity.turtles.ithTurtle(0);
            turtleObj.singer.staccato = [];
            const slurFactorBlock = createdBlocks["slurfactor"];
            const result = slurFactorBlock.arg(logo, 0, "blkSLF3");
            expect(result).toEqual(0);
        });

        it("updateParameter should return the block value from activity", () => {
            const blk = "blkSLF4";
            activity.blocks.blockList[blk] = { value: 55 };
            const slurFactorBlock = createdBlocks["slurfactor"];
            const result = slurFactorBlock.updateParameter(logo, 0, blk);
            expect(result).toEqual(55);
        });
    });

    describe("NeighborBlock", () => {
        it("should call doNeighbor and return expected array", () => {
            const neighborBlock = createdBlocks["neighbor"];
            const result = neighborBlock.flow([2, 0.5, 99], logo, 0, "blkNeighbor");
            expect(Singer.OrnamentActions.doNeighbor).toHaveBeenCalledWith(
                2,
                0.5,
                0,
                "blkNeighbor"
            );
            expect(result).toEqual([99, 1]);
        });

        it("should call errorMsg if arguments are not numbers", () => {
            const neighborBlock = createdBlocks["neighbor"];
            neighborBlock.flow(["a", 0.5, 99], logo, 0, "blkNeighbor");
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, "blkNeighbor");
            expect(logo.stopTurtle).toBe(true);
        });
    });

    describe("Neighbor2Block", () => {
        it("should inherit flow behavior from NeighborBlock", () => {
            const neighbor2Block = createdBlocks["neighbor2"];
            const result = neighbor2Block.flow([3, 0.25, 88], logo, 0, "blkNeighbor2");
            expect(Singer.OrnamentActions.doNeighbor).toHaveBeenCalledWith(
                3,
                0.25,
                0,
                "blkNeighbor2"
            );
            expect(result).toEqual([88, 1]);
        });
    });

    describe("GlideBlock", () => {
        const { Logo } = require("../../logo");

        beforeEach(() => {
            logo.constructListenerName = Logo.constructListenerName;
            logo.stage = new EventTarget();
            activity.turtles.ithTurtle(0).listeners = {};
        });

        it.each([0, 3])("restores the outer Glide override of %i on nested exit", remaining => {
            const tur = activity.turtles.ithTurtle(0);
            logo.turtles = activity.turtles;
            logo.setTurtleListener = Logo.prototype.setTurtleListener;
            const glide = createdBlocks.glide;
            glide.flow([0.1, 8], logo, 0, 7);
            // The outer note may already have consumed some or all of its duration.
            tur.singer.glideOverride = remaining;
            glide.flow([0.2, 2], logo, 0, 9);
            expect(tur.singer.glide).toEqual([0.1, 0.2]);
            expect(tur.singer.glideOverride).toBe(2);

            const signals = logo.setDispatchBlock.mock.calls.map(call => call[2]);
            const [outer, inner] = signals;
            const states = [];
            Logo.dispatchClampSignals(
                signals,
                {
                    dispatchEvent(name) {
                        logo.stage.dispatchEvent(new Event(name));
                        states.push([name, tur.singer.glide.slice(), tur.singer.glideOverride]);
                    }
                },
                tur.listeners
            );
            expect(states).toEqual([
                [inner, [0.1], remaining],
                [outer, [], 0]
            ]);
            expect(tur.listeners).toEqual({});
        });

        it("clears the Glide override when stopping dispatches the outer exit first", () => {
            const tur = activity.turtles.ithTurtle(0);
            logo.turtles = activity.turtles;
            logo.setTurtleListener = Logo.prototype.setTurtleListener;
            createdBlocks.glide.flow([0.1, 8], logo, 0, 7);
            createdBlocks.glide.flow([0.2, 2], logo, 0, 9);

            const [outer, inner] = logo.setDispatchBlock.mock.calls.map(call => call[2]);
            tur.endOfClampSignals = { 10: [outer], 20: [inner] };
            tur.butNotThese = {};
            const stage = { dispatchEvent: name => logo.stage.dispatchEvent(new Event(name)) };
            Logo.prototype.dispatchUnissuedSignals.call({ stage }, tur);

            expect(tur.singer.glide).toEqual([]);
            expect(tur.singer.glideOverride).toBe(0);
            expect(tur.listeners).toEqual({});
            expect(logo.notation.notationEndSlur).toHaveBeenCalledTimes(2);
        });

        it("dispatches unmarked signals even when their names resemble Glide callbacks", () => {
            const signals = ["_glide_7_0_1", "_glide_7_0_2"];
            const stage = { dispatchEvent: jest.fn() };
            Logo.dispatchClampSignals(signals, stage, {});
            expect(stage.dispatchEvent.mock.calls).toEqual([["_glide_7_0_2"], ["_glide_7_0_1"]]);
        });

        it.each([7, 0])("keeps outer Glide %i active until the shared exit is revisited", blk => {
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.backward = [];
            tur.endOfClampSignals = {};
            logo.turtles = activity.turtles;
            logo.blockList = { [blk]: { connections: [null, 1, 8, 10] } };
            if (blk === 0) {
                logo.constructListenerName = jest
                    .fn()
                    .mockReturnValueOnce("outer")
                    .mockReturnValueOnce("inner");
            }
            logo.deps = { utils: { last: array => array[array.length - 1] } };
            logo.setDispatchBlock = Logo.prototype.setDispatchBlock;
            logo.setTurtleListener = Logo.prototype.setTurtleListener;
            const stage = { dispatchEvent: name => logo.stage.dispatchEvent(new Event(name)) };
            createdBlocks.glide.flow([0.1, 8], logo, 0, blk);
            createdBlocks.glide.flow([0.2, 2], logo, 0, blk);
            const signals = tur.endOfClampSignals[10];
            const [outer] = signals;
            expect(signals).toHaveLength(2);
            expect(tur.singer.glideOverride).toBe(2);

            Logo.dispatchClampSignals(signals, stage, tur.listeners);
            expect(tur.singer.glide).toEqual([0.1]);
            expect(tur.singer.glideOverride).toBe(8);
            expect(signals).toEqual([outer]);
            expect(Object.keys(tur.listeners)).toEqual([outer]);
            expect(logo.notation.notationEndSlur).toHaveBeenCalledTimes(1);

            Logo.dispatchClampSignals(signals, stage, tur.listeners);
            expect(tur.singer.glide).toEqual([]);
            expect(tur.singer.glideOverride).toBe(0);
            expect(signals).toEqual([]);
            expect(tur.listeners).toEqual({});
            expect(logo.notation.notationEndSlur).toHaveBeenCalledTimes(2);
        });

        it("keeps repeated Glide registrations independent and removes each on exit", () => {
            const tur = activity.turtles.ithTurtle(0);
            logo.turtles = activity.turtles;
            logo.setTurtleListener = Logo.prototype.setTurtleListener;
            const glide = createdBlocks.glide;
            glide.flow([0.1, 8], logo, 0, 7);
            glide.flow([0.2, 8], logo, 0, 7);

            const [outer, inner] = logo.setDispatchBlock.mock.calls.map(call => call[2]);
            expect(inner).not.toBe(outer);
            expect(Object.keys(tur.listeners)).toEqual([outer, inner]);

            logo.stage.dispatchEvent(new Event(inner));
            expect(tur.singer.glide).toEqual([0.1]);
            expect(Object.keys(tur.listeners)).toEqual([outer]);
            logo.stage.dispatchEvent(new Event(inner));
            expect(tur.singer.glide).toEqual([0.1]);

            logo.stage.dispatchEvent(new Event(outer));
            expect(tur.singer.glide).toEqual([]);
            expect(tur.singer.glideOverride).toBe(0);
            expect(tur.listeners).toEqual({});
            expect(logo.notation.notationEndSlur).toHaveBeenCalledTimes(2);
        });

        it("should return undefined if second argument is undefined", () => {
            const glideBlock = createdBlocks["glide"];
            const result = glideBlock.flow([1 / 16], logo, 0, "blkGlide");
            expect(result).toBeUndefined();
        });

        it("should process glide correctly with valid arguments", () => {
            const glideBlock = createdBlocks["glide"];
            const turtleIndex = 0;
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.glide = [];
            const result = glideBlock.flow([0.1, 8], logo, turtleIndex, "blkGlide");
            expect(turtleObj.singer.glide).toContain(0.1);
            expect(Singer.noteCounter).toHaveBeenCalledWith(logo, turtleIndex, 8);
            expect(logo.notation.notationBeginSlur).toHaveBeenCalledWith(turtleIndex);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "blkGlide",
                turtleIndex,
                expect.stringMatching(/^_glide_/)
            );
            expect(logo.setTurtleListener).toHaveBeenCalled();
            expect(result).toEqual([8, 1]);
        });

        it("should default glide argument and call errorMsg if first argument is invalid", () => {
            const glideBlock = createdBlocks["glide"];
            const turtleIndex = 0;
            const result = glideBlock.flow([null, 8], logo, turtleIndex, "blkGlide");
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkGlide");
            expect(result).toEqual([8, 1]);
        });
        it("should call notationEndSlur in __listener when justCounting is empty", () => {
            const glideBlock = createdBlocks["glide"];
            const turtleIndex = 0;
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.glide = []; // ← empty, flow() will push 0.1
            turtleObj.singer.justCounting = [];

            let capturedListener = null;
            logo.setTurtleListener = jest.fn((turtle, name, fn) => {
                capturedListener = fn;
            });

            glideBlock.flow([0.1, 8], logo, turtleIndex, "blkGlide");
            expect(capturedListener).not.toBeNull();
            capturedListener({});

            expect(logo.notation.notationEndSlur).toHaveBeenCalledWith(turtleIndex);
            expect(turtleObj.singer.glide).toHaveLength(0); // pushed 0.1 then popped
        });

        it("should skip notationEndSlur in __listener when justCounting is non-empty", () => {
            const glideBlock = createdBlocks["glide"];
            const turtleIndex = 0;
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.glide = []; // ← empty, flow() will push 0.1
            turtleObj.singer.justCounting = [true];

            let capturedListener = null;
            logo.setTurtleListener = jest.fn((turtle, name, fn) => {
                capturedListener = fn;
            });

            glideBlock.flow([0.1, 8], logo, turtleIndex, "blkGlide");
            expect(capturedListener).not.toBeNull();
            capturedListener({});

            expect(logo.notation.notationEndSlur).not.toHaveBeenCalled();
            expect(turtleObj.singer.glide).toHaveLength(0); // pushed 0.1 then popped
        });
    });

    describe("SlurBlock", () => {
        it("should return undefined if second argument is undefined", () => {
            const slurBlock = createdBlocks["slur"];
            const result = slurBlock.flow([1 / 16], logo, 0, "blkSlur");
            expect(result).toBeUndefined();
        });

        it("should call setSlur with correct arguments", () => {
            const slurBlock = createdBlocks["slur"];
            slurBlock.flow([0.2, 7], logo, 0, "blkSlur");
            expect(Singer.OrnamentActions.setSlur).toHaveBeenCalledWith(0.2, 0, "blkSlur");
        });

        it("should default slur argument and call errorMsg if first argument is invalid", () => {
            const slurBlock = createdBlocks["slur"];
            slurBlock.flow([null, 7], logo, 0, "blkSlur");
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkSlur");
        });
    });

    describe("StaccatoBlock", () => {
        it("should return undefined if second argument is undefined", () => {
            const staccatoBlock = createdBlocks["staccato"];
            const result = staccatoBlock.flow([1 / 32], logo, 0, "blkStaccato");
            expect(result).toBeUndefined();
        });

        it("should call setStaccato with correct arguments", () => {
            const staccatoBlock = createdBlocks["staccato"];
            staccatoBlock.flow([0.05, 5], logo, 0, "blkStaccato");
            expect(Singer.OrnamentActions.setStaccato).toHaveBeenCalledWith(0.05, 0, "blkStaccato");
        });

        it("should default staccato argument and call errorMsg if first argument is invalid", () => {
            const staccatoBlock = createdBlocks["staccato"];
            staccatoBlock.flow([null, 5], logo, 0, "blkStaccato");
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkStaccato");
        });
    });

    describe("NewSlurBlock", () => {
        it("should not be hidden and behave like SlurBlock", () => {
            const newSlurBlock = createdBlocks["newslur"];
            expect(newSlurBlock.hidden).toBe(false);
            newSlurBlock.flow([0.15, 10], logo, 0, "blkNewSlur");
            expect(Singer.OrnamentActions.setSlur).toHaveBeenCalledWith(0.15, 0, "blkNewSlur");
        });
    });

    describe("NewStaccatoBlock", () => {
        it("should not be hidden and behave like StaccatoBlock", () => {
            const newStaccatoBlock = createdBlocks["newstaccato"];
            expect(newStaccatoBlock.hidden).toBe(false);
            newStaccatoBlock.flow([0.08, 12], logo, 0, "blkNewStaccato");
            expect(Singer.OrnamentActions.setStaccato).toHaveBeenCalledWith(
                0.08,
                0,
                "blkNewStaccato"
            );
        });
    });
});
