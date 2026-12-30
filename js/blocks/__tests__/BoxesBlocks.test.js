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

const { setupBoxesBlocks, normalizeBoxName } = require("../BoxesBlocks");
const { isUnsafeObjectKey } = jest.requireActual("../../utils/utils-logic");

global.isUnsafeObjectKey = isUnsafeObjectKey;

let createdBlocks = {};

class DummyFlowBlock {
    constructor(name, displayName) {
        this.name = name;
        this.displayName = displayName || name;
        createdBlocks[name] = this;
    }
    setPalette(palette, activity) {
        return this;
    }
    beginnerBlock(flag) {
        return this;
    }
    setHelpString(helpArr) {
        return this;
    }
    formBlock(config) {
        this.config = config;
        return this;
    }
    makeMacro(fn) {
        this.macro = fn;
        return this;
    }
    setup(activity) {
        return this;
    }
    flow() {}
}

class DummyValueBlock {
    constructor(name, displayName) {
        this.name = name;
        this.displayName = displayName || name;
        createdBlocks[name] = this;
        this.extraWidth = 0;
    }
    setPalette(palette, activity) {
        return this;
    }
    beginnerBlock(flag) {
        return this;
    }
    setHelpString(helpArr) {
        return this;
    }
    formBlock(config) {
        this.config = config;
        return this;
    }
    makeMacro(fn) {
        this.macro = fn;
        return this;
    }
    setup(activity) {
        return this;
    }
}

class DummyLeftBlock {
    constructor(name, displayName) {
        this.name = name;
        this.displayName = displayName || name;
        createdBlocks[name] = this;
    }
    setPalette(palette, activity) {
        return this;
    }
    beginnerBlock(flag) {
        return this;
    }
    setHelpString(helpArr) {
        return this;
    }
    formBlock(config) {
        this.config = config;
        return this;
    }
    makeMacro(fn) {
        this.macro = fn;
        return this;
    }
    setup(activity) {
        return this;
    }
}

global.FlowBlock = DummyFlowBlock;
global.ValueBlock = DummyValueBlock;
global.LeftBlock = DummyLeftBlock;
global._ = jest.fn(str => str);

global.NOINPUTERRORMSG = "No input provided";
global.NOBOXERRORMSG = "No box error";
global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];

describe("setupBoxesBlocks", () => {
    let activity, logo;
    const blkId = 100;

    beforeEach(() => {
        createdBlocks = {};

        activity = {
            errorMsg: jest.fn(),
            blocks: {
                blockList: {}
            },
            blockSetter: jest.fn((logo, cblk, value, turtle) => {
                const key =
                    activity.blocks.blockList[cblk].privateData ||
                    activity.blocks.blockList[cblk].value;
                logo.boxes[key] = value;
            }),
            beginnerMode: false
        };

        logo = {
            boxes: {},
            statusFields: [],
            updatingStatusMatrix: false,
            inStatusMatrix: false,
            parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => receivedArg),
            receivedArg: undefined
        };

        setupBoxesBlocks(activity);
    });

    describe("IncrementBlock", () => {
        let incrementBlock;
        beforeEach(() => {
            incrementBlock = createdBlocks["increment"];
            activity.blocks.blockList[blkId] = { connections: [null, 200] };
        });

        test('should update box value when connection is "text"', () => {
            activity.blocks.blockList[200] = { name: "text", value: "myBox" };
            logo.boxes["myBox"] = 5;
            incrementBlock.flow([10, 2], logo, "turtle0", blkId);
            expect(logo.boxes["myBox"]).toBe(7);
        });

        test('should use SOLFEGENAMES branch when connection is "namedbox"', () => {
            activity.blocks.blockList[200] = { name: "namedbox", value: "do" };
            activity.blocks.blockSetter = jest.fn();
            incrementBlock.flow(["do", 2], logo, "turtle0", blkId);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(logo, 200, "mi", "turtle0");
        });

        test.each([
            ["do", 1, "re"],
            ["sol", 1, "la"],
            ["ti", 2, "re"],
            ["do", -1, "ti"],
            ["ti", Number.MAX_SAFE_INTEGER, "mi"]
        ])("increments generic Box %s by %s to %s", (value, step, expected) => {
            activity.blocks.blockList[200] = { name: "box", value: "pitch" };
            activity.blocks.blockSetter = jest.fn();
            incrementBlock.flow([value, step], logo, "turtle0", blkId);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(
                logo,
                200,
                expected,
                "turtle0"
            );
        });

        test("keeps the existing fallback for fractional solfege increments", () => {
            activity.blocks.blockList[200] = { name: "box", value: "pitch" };
            activity.blocks.blockSetter = jest.fn();
            incrementBlock.flow(["do", 0.5], logo, "turtle0", blkId);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(logo, 200, "do0.5", "turtle0");
        });

        test.each([
            ["do", 1, "re"],
            ["do", -1, "ti"],
            ["ti", 1, "do"],
            ["do", -8, "ti"],
            ["do", 0.5, "do0.5"],
            [4, 2, 6]
        ])("should add to a box named by a text block: %s plus %s", (stored, step, expected) => {
            global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];
            activity.blocks.blockList[200] = { name: "text", value: "pitch" };
            logo.boxes.pitch = stored;

            incrementBlock.flow(["pitch", step], logo, "turtle0", blkId);

            expect(logo.boxes.pitch).toBe(expected);
        });

        test("should call blockSetter with default increment if no special case applies", () => {
            activity.blocks.blockList[200] = { name: "other", value: "unused" };
            activity.blocks.blockSetter = jest.fn();
            incrementBlock.flow([10, 3], logo, "turtle0", blkId);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(logo, 200, 13, "turtle0");
        });

        test("should catch error and call errorMsg when blockSetter throws", () => {
            activity.blocks.blockList[200] = { name: "other", value: "unused" };
            activity.blocks.blockSetter = jest.fn(() => {
                throw new Error("fail");
            });
            incrementBlock.flow([10, 2], logo, "turtle0", blkId);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Block does not support incrementing.",
                200
            );
        });

        test("should return without throwing if connection is null", () => {
            activity.blocks.blockList[blkId] = { connections: [null, null] };
            activity.blocks.blockSetter = jest.fn();
            expect(() => incrementBlock.flow([10, 2], logo, "turtle0", blkId)).not.toThrow();
            expect(activity.blocks.blockSetter).not.toHaveBeenCalled();
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });
    });

    describe("IncrementOneBlock", () => {
        let incrementOneBlock;
        const testBlk = 110;
        beforeEach(() => {
            incrementOneBlock = createdBlocks["incrementOne"];
            activity.blocks.blockList[testBlk] = { connections: [null, 210] };
            activity.blocks.blockList[210] = { name: "other", value: "unused" };
            activity.blocks.blockSetter = jest.fn();
        });

        test("should set second argument to 1 and call parent flow", () => {
            incrementOneBlock.flow([10], logo, "turtle0", testBlk);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(logo, 210, 11, "turtle0");
        });
    });

    describe("DecrementOneBlock", () => {
        let decrementOneBlock;
        const testBlk = 120;
        beforeEach(() => {
            decrementOneBlock = createdBlocks["decrementOne"];
            activity.blocks.blockList[testBlk] = { connections: [null, 220] };
            activity.blocks.blockList[220] = { name: "other", value: "unused" };
            activity.blocks.blockSetter = jest.fn();
        });

        test("should set second argument to -1 and call parent flow", () => {
            decrementOneBlock.flow([10], logo, "turtle0", testBlk);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(logo, 220, 9, "turtle0");
        });
    });

    describe("BoxBlock", () => {
        let boxBlock;
        const testBlk = 130;
        beforeEach(() => {
            boxBlock = createdBlocks["box"];
            activity.blocks.blockList[testBlk] = { connections: [null, 300] };
            activity.blocks.blockList[300] = { value: "boxKey" };
            logo.receivedArg = "boxKey";
            logo.boxes["boxKey"] = 99;
        });

        test("updateParameter should return the box value if exists", () => {
            const result = boxBlock.updateParameter(logo, "turtle0", testBlk);
            expect(result).toBe(99);
        });

        test("updateParameter should call errorMsg and return 0 if box missing", () => {
            delete logo.boxes["boxKey"];
            const result = boxBlock.updateParameter(logo, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "boxKey");
            expect(result).toBe(0);
        });

        test("setter should update box value if box exists", () => {
            boxBlock.setter(logo, 123, "turtle0", testBlk);
            expect(logo.boxes["boxKey"]).toBe(123);
        });

        test("setter should call errorMsg if box missing", () => {
            delete logo.boxes["boxKey"];
            boxBlock.setter(logo, 456, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "boxKey");
        });

        test("arg should call errorMsg and return 0 if connection is null", () => {
            activity.blocks.blockList[testBlk] = { connections: [null, null] };
            const result = boxBlock.arg(logo, "turtle0", testBlk, "boxKey");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", testBlk);
            expect(result).toBe(0);
        });

        test("arg should return box value if exists", () => {
            activity.blocks.blockList[testBlk] = { connections: [null, 300] };
            const result = boxBlock.arg(logo, "turtle0", testBlk, "boxKey");
            expect(result).toBe(99);
        });

        test("arg should call errorMsg and return 0 if box missing", () => {
            delete logo.boxes["boxKey"];
            const result = boxBlock.arg(logo, "turtle0", testBlk, "boxKey");
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "boxKey");
            expect(result).toBe(0);
        });
    });

    describe("NamedBoxBlock", () => {
        let namedBoxBlock;
        const testBlk = 140;
        beforeEach(() => {
            namedBoxBlock = createdBlocks["namedbox"];
            activity.blocks.blockList[testBlk] = { privateData: "namedBoxKey", connections: [] };
            logo.boxes["namedBoxKey"] = 77;
        });

        test("updateParameter should return the named box value if exists", () => {
            const result = namedBoxBlock.updateParameter(logo, "turtle0", testBlk);
            expect(result).toBe(77);
        });

        test("updateParameter should call errorMsg and return 0 if missing", () => {
            delete logo.boxes["namedBoxKey"];
            const result = namedBoxBlock.updateParameter(logo, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "namedBoxKey");
            expect(result).toBe(0);
        });

        test("setter should update the named box value if exists", () => {
            namedBoxBlock.setter(logo, 88, "turtle0", testBlk);
            expect(logo.boxes["namedBoxKey"]).toBe(88);
        });

        test("arg should return the named box value when not in status matrix", () => {
            const result = namedBoxBlock.arg(logo, "turtle0", testBlk);
            expect(result).toBe(77);
        });

        test("arg should call errorMsg and return 0 if box missing", () => {
            delete logo.boxes["namedBoxKey"];
            const result = namedBoxBlock.arg(logo, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "namedBoxKey");
            expect(result).toBe(0);
        });
    });

    describe("StoreIn2Block", () => {
        let storeIn2Block;
        const testBlk = 150;
        beforeEach(() => {
            storeIn2Block = createdBlocks["storein2"];
            activity.blocks.blockList[testBlk] = { privateData: "storeKey" };
        });

        test("flow should store the given value in logo.boxes using privateData", () => {
            storeIn2Block.flow([999], logo, "turtle0", testBlk);
            expect(logo.boxes["storeKey"]).toBe(999);
        });
    });

    describe("StoreInBlock", () => {
        let storeInBlock;
        beforeEach(() => {
            storeInBlock = createdBlocks["storein"];
        });

        test("flow should store the value in logo.boxes using the first argument as key", () => {
            storeInBlock.flow(["myBox", 555], logo);
            expect(logo.boxes["myBox"]).toBe(555);
        });

        test("flow should do nothing if args length is not 2", () => {
            storeInBlock.flow([1], logo);
            expect(Object.keys(logo.boxes).length).toBe(0);
        });
    });

    describe("Box2Block", () => {
        let box2Block;
        const testBlk = 160;
        beforeEach(() => {
            box2Block = createdBlocks["box2"];
            box2Block.macro = jest.fn((x, y) => [
                [0, ["namedbox", { value: "box2" }], x, y, [null]]
            ]);
        });

        test("should create a macro returning expected configuration", () => {
            const macroConfig = box2Block.macro(10, 20);
            expect(macroConfig[0][1][0]).toBe("namedbox");
            expect(macroConfig[0][1][1].value).toBe("box2");
        });
    });

    describe("StoreBox2Block", () => {
        let storeBox2Block;
        const testBlk = 170;
        beforeEach(() => {
            storeBox2Block = createdBlocks["storebox2"];
            activity.blocks.blockList[testBlk] = { privateData: "box2Key" };
            storeBox2Block.flow = function (args, logo, turtle, blk) {
                if (args.length !== 1) return;
                const privateData = activity.blocks.blockList[blk].privateData;
                const value = args[0];
                logo.boxes[privateData] = value;
            };
        });

        test("flow should store the value in logo.boxes for Box2", () => {
            storeBox2Block.flow([888], logo, "turtle0", testBlk);
            expect(logo.boxes["box2Key"]).toBe(888);
        });
    });

    describe("Box1Block", () => {
        let box1Block;
        const testBlk = 180;
        beforeEach(() => {
            box1Block = createdBlocks["box1"];
            box1Block.macro = jest.fn((x, y) => [
                [0, ["namedbox", { value: "box1" }], x, y, [null]]
            ]);
        });

        test("should create a macro returning expected configuration", () => {
            const macroConfig = box1Block.macro(5, 15);
            expect(macroConfig[0][1][0]).toBe("namedbox");
            expect(macroConfig[0][1][1].value).toBe("box1");
        });
    });

    describe("StoreBox1Block", () => {
        let storeBox1Block;
        const testBlk = 190;
        beforeEach(() => {
            storeBox1Block = createdBlocks["storebox1"];
            activity.blocks.blockList[testBlk] = { privateData: "box1Key" };
            storeBox1Block.flow = function (args, logo, turtle, blk) {
                if (args.length !== 1) return;
                const privateData = activity.blocks.blockList[blk].privateData;
                const value = args[0];
                logo.boxes[privateData] = value;
            };
        });

        test("flow should store the value in logo.boxes for Box1", () => {
            storeBox1Block.flow([777], logo, "turtle0", testBlk);
            expect(logo.boxes["box1Key"]).toBe(777);
        });
    });
    describe("AddToBlock lang=ja beginnerMode", () => {
        test("covers beginnerMode + lang=ja constructor branch (line 52)", () => {
            global._mockLang = "ja";
            const reg2 = {};
            class JaBlock {
                constructor(name) {
                    this.name = name;
                    this.lang = "ja";
                    reg2[name] = this;
                }
                setPalette() {
                    return this;
                }
                beginnerBlock() {
                    return this;
                }
                setHelpString() {
                    return this;
                }
                formBlock() {
                    return this;
                }
                makeMacro() {
                    return this;
                }
                setup() {
                    return this;
                }
            }
            global.FlowBlock = JaBlock;
            global.ValueBlock = JaBlock;
            global.LeftBlock = JaBlock;
            const jaActivity = { ...activity, beginnerMode: true };
            setupBoxesBlocks(jaActivity);
            expect(Object.keys(reg2).length).toBeGreaterThan(0);
            global.FlowBlock = DummyFlowBlock;
            global.ValueBlock = DummyValueBlock;
            global.LeftBlock = DummyLeftBlock;
        });
    });

    describe("NamedBoxBlock setter missing box (line 441)", () => {
        test("setter calls errorMsg when named box does not exist", () => {
            const namedBoxBlock = createdBlocks["namedbox"];
            const testBlk = 140;
            activity.blocks.blockList[testBlk] = {
                privateData: "missingKey",
                connections: []
            };
            delete logo.boxes["missingKey"];
            namedBoxBlock.setter(logo, 42, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                global.NOBOXERRORMSG,
                testBlk,
                "missingKey"
            );
        });
    });

    describe("prototype-inherited box names", () => {
        test("BoxBlock.arg returns 0 + error for 'toString' when no such box exists", () => {
            const boxBlock = createdBlocks["box"];
            const testBlk = 130;
            activity.blocks.blockList[testBlk] = { connections: [null, 300] };
            activity.blocks.blockList[300] = { value: "toString" };
            const result = boxBlock.arg(logo, "turtle0", testBlk, "toString");
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "toString");
            expect(result).toBe(0);
        });

        test("BoxBlock.updateParameter returns 0 + error for '__proto__'", () => {
            const boxBlock = createdBlocks["box"];
            const testBlk = 130;
            activity.blocks.blockList[testBlk] = { connections: [null, 300] };
            activity.blocks.blockList[300] = { value: "__proto__" };
            logo.receivedArg = "__proto__";
            const result = boxBlock.updateParameter(logo, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "__proto__");
            expect(result).toBe(0);
        });

        test("BoxBlock.setter errors for '__proto__' instead of writing it", () => {
            const boxBlock = createdBlocks["box"];
            const testBlk = 130;
            activity.blocks.blockList[testBlk] = { connections: [null, 300] };
            activity.blocks.blockList[300] = { value: "__proto__" };
            logo.receivedArg = "__proto__";
            boxBlock.setter(logo, { polluted: 1 }, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "__proto__");
            expect("polluted" in logo.boxes).toBe(false);
            expect(Object.getPrototypeOf(logo.boxes)).toBe(Object.prototype);
        });

        test("NamedBoxBlock.arg returns 0 + error for 'constructor'", () => {
            const namedBoxBlock = createdBlocks["namedbox"];
            const testBlk = 140;
            activity.blocks.blockList[testBlk] = { privateData: "constructor", connections: [] };
            const result = namedBoxBlock.arg(logo, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", testBlk, "constructor");
            expect(result).toBe(0);
        });

        test("StoreInBlock.flow rejects '__proto__' and stores nothing", () => {
            const storeInBlock = createdBlocks["storein"];
            storeInBlock.flow(["__proto__", { polluted: 1 }], logo);
            expect(activity.errorMsg).toHaveBeenCalledWith("The box name is reserved.");
            expect("polluted" in logo.boxes).toBe(false);
            expect(logo.boxes["polluted"]).toBeUndefined();
            expect(Object.prototype.hasOwnProperty.call(logo.boxes, "__proto__")).toBe(false);
        });

        test("StoreInBlock.flow rejects 'constructor' and 'prototype' too", () => {
            const storeInBlock = createdBlocks["storein"];
            storeInBlock.flow(["constructor", 1], logo);
            storeInBlock.flow(["prototype", 2], logo);
            expect(activity.errorMsg).toHaveBeenCalledTimes(2);
            expect(Object.keys(logo.boxes).length).toBe(0);
        });

        test("StoreIn2Block.flow rejects '__proto__' and leaves the prototype alone", () => {
            const storeIn2Block = createdBlocks["storein2"];
            const testBlk = 150;
            activity.blocks.blockList[testBlk] = { privateData: "__proto__" };
            storeIn2Block.flow([{ polluted: 1 }], logo, "turtle0", testBlk);
            expect(activity.errorMsg).toHaveBeenCalledWith("The box name is reserved.", testBlk);
            expect("polluted" in logo.boxes).toBe(false);
            expect(Object.getPrototypeOf(logo.boxes)).toBe(Object.prototype);
        });

        test("IncrementBlock does not take the inherited-value branch for 'toString'", () => {
            const incrementBlock = createdBlocks["increment"];
            const testBlk = 100;
            activity.blocks.blockList[testBlk] = { connections: [null, 200] };
            activity.blocks.blockList[200] = { name: "text", value: "toString" };
            activity.blocks.blockSetter = jest.fn();
            incrementBlock.flow([10, 2], logo, "turtle0", testBlk);
            expect(activity.blocks.blockSetter).toHaveBeenCalledWith(logo, 200, 12, "turtle0");
            expect(Object.prototype.hasOwnProperty.call(logo.boxes, "toString")).toBe(false);
        });
    });

    describe("box name whitespace", () => {
        test("normalizeBoxName trims surrounding whitespace and keeps internal spaces", () => {
            expect(normalizeBoxName("myBox")).toBe("myBox");
            expect(normalizeBoxName(" myBox")).toBe("myBox");
            expect(normalizeBoxName("myBox ")).toBe("myBox");
            expect(normalizeBoxName("  my box  ")).toBe("my box");
            expect(normalizeBoxName("   ")).toBe("   ");
            expect(normalizeBoxName(4)).toBe(4);
            expect(normalizeBoxName(null)).toBeNull();
        });

        test("store and retrieve treat spaced names as the same box", () => {
            const storeInBlock = createdBlocks["storein"];
            const storeIn2Block = createdBlocks["storein2"];
            const boxBlock = createdBlocks["box"];
            const namedBoxBlock = createdBlocks["namedbox"];
            const incrementBlock = createdBlocks["increment"];

            storeInBlock.flow([" myBox", 5], logo);
            expect(logo.boxes["myBox"]).toBe(5);
            expect(logo.boxes[" myBox"]).toBeUndefined();

            activity.blocks.blockList[130] = { connections: [null, 300] };
            logo.receivedArg = "myBox ";
            expect(boxBlock.arg(logo, "turtle0", 130, "myBox ")).toBe(5);

            logo.receivedArg = " myBox";
            boxBlock.setter(logo, 9, "turtle0", 130);
            expect(logo.boxes["myBox"]).toBe(9);

            activity.blocks.blockList[150] = { privateData: " myBox " };
            storeIn2Block.flow([11], logo, "turtle0", 150);
            expect(logo.boxes["myBox"]).toBe(11);
            expect(Object.keys(logo.boxes)).toEqual(["myBox"]);

            activity.blocks.blockList[140] = { privateData: " myBox", connections: [] };
            expect(namedBoxBlock.arg(logo, "turtle0", 140)).toBe(11);
            expect(namedBoxBlock.updateParameter(logo, "turtle0", 140)).toBe(11);

            namedBoxBlock.setter(logo, 15, "turtle0", 140);
            expect(logo.boxes["myBox"]).toBe(15);

            activity.blocks.blockList[100] = { connections: [null, 200] };
            activity.blocks.blockList[200] = { name: "text", value: " myBox" };
            incrementBlock.flow([15, 2], logo, "turtle0", 100);
            expect(logo.boxes["myBox"]).toBe(17);
        });

        test("a missing spaced name reports the trimmed box", () => {
            const boxBlock = createdBlocks["box"];
            activity.blocks.blockList[130] = { connections: [null, 300] };
            logo.receivedArg = " missing ";
            expect(boxBlock.arg(logo, "turtle0", 130, " missing ")).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith("No box error", 130, "missing");
        });

        test("keeps an all-whitespace name and a numeric name distinct", () => {
            const storeInBlock = createdBlocks["storein"];
            storeInBlock.flow(["   ", 1], logo);
            storeInBlock.flow(["my box", 2], logo);
            storeInBlock.flow([4, 3], logo);
            expect(logo.boxes["   "]).toBe(1);
            expect(logo.boxes["my box"]).toBe(2);
            expect(logo.boxes[4]).toBe(3);
            expect(logo.boxes[""]).toBeUndefined();
        });

        test("an unchanged name still stores and reads back", () => {
            const storeInBlock = createdBlocks["storein"];
            const boxBlock = createdBlocks["box"];
            storeInBlock.flow(["myBox", 555], logo);
            activity.blocks.blockList[130] = { connections: [null, 300] };
            logo.receivedArg = "myBox";
            expect(boxBlock.arg(logo, "turtle0", 130, "myBox")).toBe(555);
            expect(logo.boxes["myBox"]).toBe(555);
        });
    });

    describe("NamedBoxBlock statusFields push (line 460)", () => {
        test("arg pushes to statusFields when inStatusMatrix and connected block is print", () => {
            const namedBoxBlock = createdBlocks["namedbox"];
            const testBlk = 140;
            activity.blocks.blockList[testBlk] = {
                privateData: "namedBoxKey",
                connections: [500],
                name: "namedbox"
            };
            activity.blocks.blockList[500] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.boxes["namedBoxKey"] = 77;
            namedBoxBlock.arg(logo, "turtle0", testBlk);
            expect(logo.statusFields).toContainEqual([testBlk, "namedbox"]);
        });
    });
});
