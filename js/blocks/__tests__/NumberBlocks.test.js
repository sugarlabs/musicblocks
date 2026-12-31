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

const { setupNumberBlocks } = require("../NumberBlocks");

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
        this.capabilities = Object.create(null);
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
    setCapability(name, value = true) {
        this.capabilities[name] = !!value;
        return this;
    }
    getCapability(name) {
        return Object.prototype.hasOwnProperty.call(this.capabilities, name)
            ? this.capabilities[name]
            : undefined;
    }
    arg(logo, turtle, blk) {
        return global.activity.blocks.blockList[blk].value;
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
    arg(logo, turtle, blk) {
        return global.activity.blocks.blockList[blk].value;
    }
}

global.FlowBlock = DummyFlowBlock;
global.ValueBlock = DummyValueBlock;
global.LeftBlock = DummyLeftBlock;
// The rest of what ActionBlocks needs, for the action argument test.
for (const Dummy of [DummyFlowBlock, DummyLeftBlock]) {
    Dummy.prototype.setCapability = Dummy.prototype.changeName = function () {
        return this;
    };
}
global.FlowClampBlock = DummyFlowBlock;
global.StackClampBlock = DummyFlowBlock;
global._ = jest.fn(str => str);

global.NOINPUTERRORMSG = "No input provided";
global.NANERRORMSG = "Not a number";
global.NOSQRTERRORMSG = "No square root";
global.ZERODIVIDEERRORMSG = "Division by zero";

global.MathUtility = {
    doInt: x => Math.floor(Number(x)),
    doMod: (a, b) => Number(a) % Number(b),
    doPower: (a, b) => Math.pow(Number(a), Number(b)),
    doSqrt: a => {
        if (Number(a) < 0) throw new Error("NoSqrtError");
        return Math.sqrt(Number(a));
    },
    doAbs: a => Math.abs(Number(a)),
    doCalculateDistance: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
    doDivide: (a, b) => {
        if (Number(b) === 0) throw new Error("DivByZeroError");
        return Number(a) / Number(b);
    },
    doMultiply: (a, b) => Number(a) * Number(b),
    doNegate: a => -Number(a),
    doPlus: (a, b) => {
        if (!isNaN(a) && !isNaN(b)) {
            return Number(a) + Number(b);
        } else {
            return "" + a + b;
        }
    },
    doOneOf: (a, b) => a,
    doRandom: (a, b, octave) => a,
    doMinus: (a, b) => Number(a) - Number(b),
    clampNumber: (a, min, max) => Math.max(min, Math.min(a, max)),
    doSin: a => Math.sin((Number(a) * Math.PI) / 180),
    doCos: a => Math.cos((Number(a) * Math.PI) / 180),
    doTan: a => Math.tan((Number(a) * Math.PI) / 180),
    doArcSin: a => (Math.asin(Number(a)) * 180) / Math.PI,
    doArcCos: a => (Math.acos(Number(a)) * 180) / Math.PI,
    doArcTan: a => (Math.atan(Number(a)) * 180) / Math.PI,
    doLn: a => Math.log(Number(a)),
    doLog: a => Math.log10(Number(a)),
    doPi: () => Math.PI,
    doE: () => Math.E
};

global.calcOctave = (currentOctave, val, lastNote, noteValue) => currentOctave + parseInt(val, 10);

global.toFixed2 = val => Number(val).toFixed(2);

const createDummyTurtle = () => ({
    id: "T1",
    container: { x: 50, y: 100, visible: true },
    singer: {
        currentOctave: 4,
        lastNotePlayed: "C",
        drumStyle: [],
        inNoteBlock: [],
        notePitches: {},
        noteOctaves: {},
        noteCents: {}
    },
    doWait: jest.fn()
});

const dummyActivity = {
    errorMsg: jest.fn(),
    textMsg: jest.fn(),
    blocks: { blockList: {} }
};

dummyActivity.turtles = {
    turtleObjs: {},
    getTurtle(turtle) {
        if (!this.turtleObjs[turtle]) {
            this.turtleObjs[turtle] = createDummyTurtle();
        }
        return this.turtleObjs[turtle];
    },
    ithTurtle(turtle) {
        return this.getTurtle(turtle);
    }
};

const dummyLogo = {
    inStatusMatrix: false,
    stopTurtle: false,
    parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => receivedArg),
    statusFields: []
};

describe("setupNumberBlocks", () => {
    let activity, logo, turtleIndex;

    beforeEach(() => {
        createdBlocks = {};
        DummyFlowBlock.createdBlocks = {};
        DummyValueBlock.createdBlocks = {};
        DummyLeftBlock.createdBlocks = {};
        dummyActivity.errorMsg.mockClear();
        dummyActivity.blocks.blockList = {};
        dummyActivity.turtles.turtleObjs = {};
        activity = dummyActivity;
        global.activity = activity;
        logo = { ...dummyLogo };
        turtleIndex = 0;
        setupNumberBlocks(activity);
    });
    describe("IntBlock - inStatusMatrix branch", () => {
        it("should push to statusFields when inStatusMatrix is true and connected to print", () => {
            activity.blocks.blockList[300] = {
                connections: [301, 302],
                name: "int"
            };
            activity.blocks.blockList[301] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const intBlock = createdBlocks["int"];
            intBlock.arg(logo, 0, 300, null);
            expect(logo.statusFields).toContainEqual([300, "int"]);
            logo.inStatusMatrix = false;
        });

        it("should return safely when status-matrix parent is missing (isInStatusMatrix safety)", () => {
            activity.blocks.blockList[300] = {
                connections: [null, 302],
                name: "int"
            };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const intBlock = createdBlocks["int"];
            const result = intBlock.arg(logo, 0, 300, null);
            expect(result).toBe(0);
            expect(logo.statusFields.length).toBe(0);
            logo.inStatusMatrix = false;
        });

        it("should call errorMsg and return 0 when MathUtility.doInt throws", () => {
            activity.blocks.blockList[100] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => "not-a-number");
            global.MathUtility.doInt = () => {
                throw new Error("NanError");
            };
            const intBlock = createdBlocks["int"];
            const result = intBlock.arg(logo, 0, 100, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 100);
            expect(result).toEqual(0);
            global.MathUtility.doInt = x => Math.floor(Number(x));
        });
    });

    describe("ClampBlock", () => {
        it("should push to statusFields when inStatusMatrix is true", () => {
            activity.blocks.blockList[310] = {
                connections: [311, "c1", "c2", "c3"],
                name: "clampNumber"
            };
            activity.blocks.blockList[311] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const clampBlock = createdBlocks["clampNumber"];
            clampBlock.arg(logo, 0, 310, null);
            expect(logo.statusFields).toContainEqual([310, "clampNumber"]);
            logo.inStatusMatrix = false;
        });

        it("should handle string inputs by parsing them without truncating fractions", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2", "c3"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "100.75"; // val
                if (c === "c2") return "0.5"; // min
                if (c === "c3") return "50.25"; // max
            });
            const clampBlock = createdBlocks["clampNumber"];
            const result = clampBlock.arg(logo, 0, 110, null);
            expect(result).toEqual(50.25);
        });

        it("should reject invalid numeric-prefix strings", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2", "c3"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "5abc"; // val
                if (c === "c2") return "0"; // min
                if (c === "c3") return "50"; // max
            });
            const clampBlock = createdBlocks["clampNumber"];
            const result = clampBlock.arg(logo, 0, 110, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 110);
            expect(result).toEqual(0);
        });

        it("should reject empty strings", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2", "c3"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "   "; // val
                if (c === "c2") return "0"; // min
                if (c === "c3") return "50"; // max
            });
            const clampBlock = createdBlocks["clampNumber"];
            const result = clampBlock.arg(logo, 0, 110, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 110);
            expect(result).toEqual(0);
        });

        it("should call errorMsg when clampNumber throws", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2", "c3"] };
            logo.parseArg = jest.fn(() => 5);
            const originalClampNumber = global.clampNumber;
            global.clampNumber = () => {
                throw new Error("NanError");
            };
            const clampBlock = createdBlocks["clampNumber"];
            const result = clampBlock.arg(logo, 0, 110, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 110);
            expect(result).toEqual(0);
            global.clampNumber = originalClampNumber;
        });
    });

    describe("ModBlock - inStatusMatrix branch", () => {
        it("should push to statusFields when inStatusMatrix is true", () => {
            activity.blocks.blockList[310] = {
                connections: [311, "c1", "c2"],
                name: "mod"
            };
            activity.blocks.blockList[311] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const modBlock = createdBlocks["mod"];
            modBlock.arg(logo, 0, 310, null);
            expect(logo.statusFields).toContainEqual([310, "mod"]);
            logo.inStatusMatrix = false;
        });

        it("should handle string inputs by parsing them as integers", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "100";
                if (c === "c2") return "12";
            });
            const modBlock = createdBlocks["mod"];
            const result = modBlock.arg(logo, 0, 110, null);
            expect(result).toEqual(100 % 12);
        });

        it("should call errorMsg when MathUtility.doMod throws", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => 5);
            global.MathUtility.doMod = () => {
                throw new Error("NanError");
            };
            const modBlock = createdBlocks["mod"];
            const result = modBlock.arg(logo, 0, 110, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 110);
            expect(result).toEqual(0);
            global.MathUtility.doMod = (a, b) => Number(a) % Number(b);
        });

        it("should call errorMsg with ZERODIVIDEERRORMSG when MathUtility.doMod throws DivByZeroError", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => 5);
            global.MathUtility.doMod = () => {
                throw new Error("DivByZeroError");
            };
            const modBlock = createdBlocks["mod"];
            const result = modBlock.arg(logo, 0, 110, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.ZERODIVIDEERRORMSG, 110);
            expect(result).toEqual(0);
            global.MathUtility.doMod = (a, b) => Number(a) % Number(b);
        });
    });

    describe("PowerBlock - extra branches", () => {
        it("should return cblk1 value when cblk2 is null", () => {
            activity.blocks.blockList[120] = { connections: [null, "c1", null] };
            logo.parseArg = jest.fn(() => 5);
            const powerBlock = createdBlocks["power"];
            const result = powerBlock.arg(logo, 0, 120, null);
            expect(result).toEqual(5);
        });

        it("should return 0 when both connections are null", () => {
            activity.blocks.blockList[120] = { connections: [null, null, null] };
            const powerBlock = createdBlocks["power"];
            const result = powerBlock.arg(logo, 0, 120, null);
            expect(result).toEqual(0);
        });

        it("should call errorMsg when MathUtility.doPower throws", () => {
            activity.blocks.blockList[120] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => 2);
            const originalDoPower = global.MathUtility.doPower;
            try {
                global.MathUtility.doPower = () => {
                    throw new Error("NanError");
                };
                const powerBlock = createdBlocks["power"];
                const result = powerBlock.arg(logo, 0, 120, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 120);
                expect(result).toEqual(0);
            } finally {
                global.MathUtility.doPower = originalDoPower;
            }
        });

        it("should call errorMsg with ZERODIVIDEERRORMSG when MathUtility.doPower throws DivByZeroError", () => {
            activity.blocks.blockList[120] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => 0);
            const originalDoPower = global.MathUtility.doPower;
            try {
                global.MathUtility.doPower = () => {
                    throw new Error("DivByZeroError");
                };
                const powerBlock = createdBlocks["power"];
                const result = powerBlock.arg(logo, 0, 120, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.ZERODIVIDEERRORMSG, 120);
                expect(result).toEqual(0);
            } finally {
                global.MathUtility.doPower = originalDoPower;
            }
        });
    });

    describe("SqrtBlock - error branches", () => {
        it("should call errorMsg with NOSQRTERRORMSG for negative input", () => {
            activity.blocks.blockList[130] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => -9);
            global.MathUtility.doSqrt = a => {
                if (Number(a) < 0) throw new Error("NoSqrtError");
                return Math.sqrt(Number(a));
            };
            const sqrtBlock = createdBlocks["sqrt"];
            sqrtBlock.arg(logo, 0, 130, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOSQRTERRORMSG, 130);
        });

        it("should call errorMsg with NANERRORMSG when NanError thrown", () => {
            activity.blocks.blockList[130] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => "bad");
            global.MathUtility.doSqrt = () => {
                throw new Error("NanError");
            };
            const sqrtBlock = createdBlocks["sqrt"];
            const result = sqrtBlock.arg(logo, 0, 130, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 130);
            expect(result).toEqual(0);
            global.MathUtility.doSqrt = a => Math.sqrt(Number(a));
        });
    });

    describe("AbsBlock - extra branches", () => {
        it("should call errorMsg if connection is null", () => {
            activity.blocks.blockList[140] = { connections: [null, null] };
            const absBlock = createdBlocks["abs"];
            const result = absBlock.arg(logo, 0, 140, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 140);
            expect(result).toEqual(0);
        });

        it("should call errorMsg when MathUtility.doAbs throws", () => {
            activity.blocks.blockList[140] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => "bad");
            global.MathUtility.doAbs = () => {
                throw new Error("NanError");
            };
            const absBlock = createdBlocks["abs"];
            const result = absBlock.arg(logo, 0, 140, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 140);
            expect(result).toEqual(0);
            global.MathUtility.doAbs = a => Math.abs(Number(a));
        });
    });

    describe("DivideBlock - extra branches", () => {
        it("should return cblk1 value when cblk2 is null", () => {
            activity.blocks.blockList[160] = { connections: [null, "c1", null] };
            logo.parseArg = jest.fn(() => 42);
            const divideBlock = createdBlocks["divide"];
            const result = divideBlock.arg(logo, 0, 160, null);
            expect(result).toEqual(42);
        });

        it("should return 0 when both connections are null", () => {
            activity.blocks.blockList[160] = { connections: [null, null, null] };
            const divideBlock = createdBlocks["divide"];
            const result = divideBlock.arg(logo, 0, 160, null);
            expect(result).toEqual(0);
        });

        it("should handle string inputs by parsing them as integers", () => {
            activity.blocks.blockList[160] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "20";
                if (c === "c2") return "4";
            });
            const divideBlock = createdBlocks["divide"];
            const result = divideBlock.arg(logo, 0, 160, null);
            expect(result).toEqual(5);
        });

        it("should call errorMsg with NANERRORMSG on NanError", () => {
            activity.blocks.blockList[160] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => 5);
            global.MathUtility.doDivide = () => {
                throw new Error("NanError");
            };
            const divideBlock = createdBlocks["divide"];
            const result = divideBlock.arg(logo, 0, 160, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 160);
            expect(result).toEqual(0);
            global.MathUtility.doDivide = (a, b) => {
                if (Number(b) === 0) throw new Error("DivByZeroError");
                return Number(a) / Number(b);
            };
        });
    });

    describe("MultiplyBlock - extra branches", () => {
        it("should return cblk1 value when cblk2 is null", () => {
            activity.blocks.blockList[170] = { connections: [null, "c1", null] };
            logo.parseArg = jest.fn(() => 7);
            const multiplyBlock = createdBlocks["multiply"];
            const result = multiplyBlock.arg(logo, 0, 170, null);
            expect(result).toEqual(7);
        });

        it("should return cblk2 value when cblk1 is null", () => {
            activity.blocks.blockList[170] = { connections: [null, null, "c2"] };
            logo.parseArg = jest.fn(() => 9);
            const multiplyBlock = createdBlocks["multiply"];
            const result = multiplyBlock.arg(logo, 0, 170, null);
            expect(result).toEqual(9);
        });

        it("should return 0 when both connections are null", () => {
            activity.blocks.blockList[170] = { connections: [null, null, null] };
            const multiplyBlock = createdBlocks["multiply"];
            const result = multiplyBlock.arg(logo, 0, 170, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 170);
            expect(result).toEqual(0);
        });

        it("should handle string inputs by parsing them as integers", () => {
            activity.blocks.blockList[170] = { connections: [null, "c1", "c2"] };
            activity.blocks.blockList["c1"] = { value: 3 };
            activity.blocks.blockList["c2"] = { value: 4 };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "3";
                if (c === "c2") return "4";
            });
            const multiplyBlock = createdBlocks["multiply"];
            const result = multiplyBlock.arg(logo, 0, 170, null);
            expect(result).toEqual(12);
        });

        it("should handle pitch block connection with numeric values", () => {
            activity.blocks.blockList[170] = {
                connections: ["pitch_blk", "c1", "c2"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, "note_blk"]
            };
            activity.blocks.blockList["note_blk"] = { value: "C" };
            activity.blocks.blockList["c1"] = { value: 2 };
            activity.blocks.blockList["c2"] = { value: 3 };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 2;
                if (c === "c2") return 3;
            });
            const multiplyBlock = createdBlocks["multiply"];
            const result = multiplyBlock.arg(logo, 0, 170, null);
            expect(result).toEqual(6);
        });
    });

    describe("NegBlock - string input branch", () => {
        it("should parse string input as integer before negating", () => {
            activity.blocks.blockList[180] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => "5");
            const negBlock = createdBlocks["neg"];
            const result = negBlock.arg(logo, 0, 180, null);
            expect(result).toEqual(-5);
        });
    });

    describe("MinusBlock - extra branches", () => {
        it("should return cblk1 value when cblk2 is null", () => {
            activity.blocks.blockList[190] = { connections: [null, "c1", null] };
            logo.parseArg = jest.fn(() => 10);
            const minusBlock = createdBlocks["minus"];
            const result = minusBlock.arg(logo, 0, 190, null);
            expect(result).toEqual(10);
        });

        it("should return negated cblk2 when cblk1 is null", () => {
            activity.blocks.blockList[190] = { connections: [null, null, "c2"] };
            logo.parseArg = jest.fn(() => 5);
            const minusBlock = createdBlocks["minus"];
            const result = minusBlock.arg(logo, 0, 190, null);
            expect(result).toEqual(-5);
        });

        it("should return 0 when both connections are null", () => {
            activity.blocks.blockList[190] = { connections: [null, null, null] };
            const minusBlock = createdBlocks["minus"];
            const result = minusBlock.arg(logo, 0, 190, null);
            expect(result).toEqual(0);
        });

        it("should handle string inputs by parsing them as integers", () => {
            activity.blocks.blockList[190] = { connections: [null, "c1", "c2"] };
            activity.blocks.blockList["c1"] = { value: 10 };
            activity.blocks.blockList["c2"] = { value: 3 };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return "10";
                if (c === "c2") return "3";
            });
            const minusBlock = createdBlocks["minus"];
            const result = minusBlock.arg(logo, 0, 190, null);
            expect(result).toEqual(7);
        });

        it("should handle pitch block with numeric values", () => {
            activity.blocks.blockList[190] = {
                connections: ["pitch_blk", "c1", "c2"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, "note_blk"]
            };
            activity.blocks.blockList["note_blk"] = { value: "C" };
            activity.blocks.blockList["c1"] = { value: 5 };
            activity.blocks.blockList["c2"] = { value: 3 };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 5;
                if (c === "c2") return 3;
            });
            const minusBlock = createdBlocks["minus"];
            const result = minusBlock.arg(logo, 0, 190, null);
            expect(result).toEqual(2);
        });
    });

    describe("PlusBlock - extra branches", () => {
        it("should return cblk1 value when cblk2 is null", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", null] };
            logo.parseArg = jest.fn(() => 99);
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, 0, 200, null);
            expect(result).toEqual(99);
        });

        it("should return cblk2 value when cblk1 is null", () => {
            activity.blocks.blockList[200] = { connections: [null, null, "c2"] };
            logo.parseArg = jest.fn(() => 88);
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, 0, 200, null);
            expect(result).toEqual(88);
        });

        it("should return 0 when both connections are null", () => {
            activity.blocks.blockList[200] = { connections: [null, null, null] };
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, 0, 200, null);
            expect(result).toEqual(0);
        });

        it("should handle pitch block with accidentalname (scaledegree branch)", () => {
            activity.blocks.blockList[200] = {
                connections: ["pitch_blk", "c1", "c2"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, "note_blk"]
            };
            activity.blocks.blockList["note_blk"] = { value: "C" };
            activity.blocks.blockList["c1"] = { name: "number", value: 3 };
            activity.blocks.blockList["c2"] = { name: "accidentalname", value: "sharp ♯" };
            logo.parseArg = jest.fn(() => 3);
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, 0, 200, null);
            expect(result).toContain("♯");
        });

        it.each(["plus", "namedarg"])("should evaluate a %s used as the scale degree", name => {
            activity.blocks.blockList[200] = { connections: ["pitch_blk", "c1", "c2"] };
            activity.blocks.blockList["pitch_blk"] = { name: "pitch", connections: [null, 200] };
            activity.blocks.blockList["c1"] = { name, value: null };
            activity.blocks.blockList["c2"] = { name: "accidentalname", value: "flat ♭" };
            logo.parseArg = jest.fn(() => 3);

            expect(createdBlocks["plus"].arg(logo, 0, 200, [3])).toBe("3♭");
            expect(logo.parseArg).toHaveBeenCalledWith(logo, 0, "c1", 200, [3]);
        });

        describe("a sum as the scale degree, with the real parseArg", () => {
            const { Logo } = require("../../logo");

            const flatOf = (first, second) => {
                const plus = createdBlocks["plus"];
                const sum = { name: "plus", protoblock: plus, connections: [200, first, second] };
                const number = value => ({
                    name: "number",
                    value,
                    protoblock: { args: 0, dockTypes: ["numberout"] },
                    connections: ["c1"],
                    isValueBlock: () => true
                });
                Object.assign(activity.blocks.blockList, {
                    200: { connections: ["pitch_blk", "c1", "c2"] },
                    pitch_blk: { name: "pitch", connections: [null, 200] },
                    c1: sum,
                    c2: { name: "accidentalname", value: "flat ♭" },
                    two: number(2),
                    one: number(1)
                });
                logo.blockList = activity.blocks.blockList;
                logo.turtles = activity.turtles;
                logo.deps = { utils: {} };
                logo.parseArg = Logo.prototype.parseArg;
                return plus.arg(logo, 0, 200, null);
            };

            it("adds the accidental to the result", () => {
                expect(flatOf("two", "one")).toBe("3♭");
                expect(activity.errorMsg).not.toHaveBeenCalled();
            });

            it("evaluates a block with a side effect only once", () => {
                flatOf("two", "one");
                const heap = [6, 3];
                const pop = jest.fn(() => heap.pop());
                activity.blocks.blockList.c1 = {
                    name: "pop",
                    protoblock: { args: 0, dockTypes: ["anyout"], arg: pop },
                    connections: [200]
                };

                expect(createdBlocks["plus"].arg(logo, 0, 200, null)).toBe("3♭");
                expect(pop).toHaveBeenCalledTimes(1);
                expect(heap).toEqual([6]);
            });

            it("reads the argument an action received", () => {
                flatOf("two", "one");
                const { setupActionBlocks } = require("../ActionBlocks");
                setupActionBlocks(activity);
                activity.blocks.blockList.c1 = {
                    name: "namedarg",
                    privateData: "1",
                    protoblock: createdBlocks["namedarg"],
                    connections: [200]
                };

                expect(createdBlocks["plus"].arg(logo, 0, 200, [3])).toBe("3♭");
                expect(activity.errorMsg).not.toHaveBeenCalled();
            });

            it("reports an empty sum and uses 0", () => {
                expect(flatOf(null, null)).toBe("0♭");
                expect(activity.errorMsg).toHaveBeenCalledTimes(1);
                expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "c1");
            });
        });

        it("updateParameter should return string value directly", () => {
            activity.blocks.blockList[200] = { value: "hello" };
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.updateParameter(logo, 0, 200);
            expect(result).toEqual("hello");
        });

        it("updateParameter should return toFixed2 for numeric value", () => {
            activity.blocks.blockList[200] = { value: 3.14159 };
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.updateParameter(logo, 0, 200);
            expect(result).toEqual(Number(3.14159).toFixed(2));
        });

        const MathUtility = require("../../utils/mathutils");

        it("should show the no-input error instead of crashing when an operand is null", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return null;
                if (c === "c2") return "5";
            });
            const defaultDoPlus = global.MathUtility.doPlus;
            try {
                global.MathUtility.doPlus = MathUtility.doPlus;
                const plusBlock = createdBlocks["plus"];
                const result = plusBlock.arg(logo, 0, 200, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 200);
                expect(result).toEqual("5");
            } finally {
                global.MathUtility.doPlus = defaultDoPlus;
            }
        });

        it("should show the no-input error instead of crashing when an operand is undefined", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return undefined;
                if (c === "c2") return "5";
            });
            const defaultDoPlus = global.MathUtility.doPlus;
            try {
                global.MathUtility.doPlus = MathUtility.doPlus;
                const plusBlock = createdBlocks["plus"];
                const result = plusBlock.arg(logo, 0, 200, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 200);
                expect(result).toEqual("5");
            } finally {
                global.MathUtility.doPlus = defaultDoPlus;
            }
        });

        it("should show the no-input error when an operand is null and the other is a number", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return null;
                if (c === "c2") return 5;
            });
            const defaultDoPlus = global.MathUtility.doPlus;
            try {
                global.MathUtility.doPlus = MathUtility.doPlus;
                const plusBlock = createdBlocks["plus"];
                const result = plusBlock.arg(logo, 0, 200, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 200);
                expect(result).toEqual(5);
            } finally {
                global.MathUtility.doPlus = defaultDoPlus;
            }
        });

        it("should show the no-input error when an operand is undefined and the other is a number", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return undefined;
                if (c === "c2") return 5;
            });
            const defaultDoPlus = global.MathUtility.doPlus;
            try {
                global.MathUtility.doPlus = MathUtility.doPlus;
                const plusBlock = createdBlocks["plus"];
                const result = plusBlock.arg(logo, 0, 200, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 200);
                expect(result).toEqual(5);
            } finally {
                global.MathUtility.doPlus = defaultDoPlus;
            }
        });

        it("should show the no-input error when an operand is NaN and the other is a number", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return NaN;
                if (c === "c2") return 5;
            });
            const defaultDoPlus = global.MathUtility.doPlus;
            try {
                global.MathUtility.doPlus = MathUtility.doPlus;
                const plusBlock = createdBlocks["plus"];
                const result = plusBlock.arg(logo, 0, 200, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 200);
                expect(result).toEqual(5);
            } finally {
                global.MathUtility.doPlus = defaultDoPlus;
            }
        });
    });

    describe("OneOfBlock - extra branches", () => {
        it("should call errorMsg and return cblk1 value when cblk2 is null", () => {
            activity.blocks.blockList[210] = { connections: [null, "c1", null] };
            logo.parseArg = jest.fn(() => 55);
            const oneOfBlock = createdBlocks["oneOf"];
            const result = oneOfBlock.arg(logo, 0, 210, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 210);
            expect(result).toEqual(55);
        });

        it("should call errorMsg and return cblk2 value when cblk1 is null", () => {
            activity.blocks.blockList[210] = { connections: [null, null, "c2"] };
            logo.parseArg = jest.fn(() => 77);
            const oneOfBlock = createdBlocks["oneOf"];
            const result = oneOfBlock.arg(logo, 0, 210, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 210);
            expect(result).toEqual(77);
        });

        it("should return 0 when both connections are null", () => {
            activity.blocks.blockList[210] = { connections: [null, null, null] };
            const oneOfBlock = createdBlocks["oneOf"];
            const result = oneOfBlock.arg(logo, 0, 210, null);
            expect(result).toEqual(0);
        });
    });

    describe("RandomBlock - extra branches", () => {
        it("should call errorMsg and return 0 when cblk1 is null", () => {
            activity.blocks.blockList[220] = { connections: [null, null, "c2"] };
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 220);
            expect(result).toEqual(0);
        });

        it("should handle pitch block connection and read octave", () => {
            activity.blocks.blockList[220] = {
                connections: ["pitch_blk", "c1", "c2"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, null, "oct_blk"]
            };
            activity.blocks.blockList["oct_blk"] = { value: 4 };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 0;
                if (c === "c2") return 12;
            });
            global.MathUtility.doRandom = (a, b, octave) => (octave !== undefined ? octave : a);
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(result).toEqual(4);
            global.MathUtility.doRandom = (a, b, octave) => a;
        });

        it("should handle hspace block traversal to reach pitch", () => {
            activity.blocks.blockList[220] = {
                connections: ["hspace_blk", "c1", "c2"]
            };
            activity.blocks.blockList["hspace_blk"] = {
                name: "hspace",
                connections: ["pitch_blk"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, null, "oct_blk"]
            };
            activity.blocks.blockList["oct_blk"] = { value: 5 };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 0;
                if (c === "c2") return 12;
            });
            global.MathUtility.doRandom = (a, b, octave) => (octave !== undefined ? octave : a);
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(result).toEqual(5);
            global.MathUtility.doRandom = (a, b, octave) => a;
        });

        it("should handle hspace block with missing parent connection (null hspace parent)", () => {
            activity.blocks.blockList[220] = {
                connections: ["hspace_blk", "c1", "c2"]
            };
            activity.blocks.blockList["hspace_blk"] = {
                name: "hspace",
                connections: [null]
            };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 0;
                if (c === "c2") return 12;
            });
            global.MathUtility.doRandom = jest.fn((a, b, octave) =>
                octave !== undefined ? octave : a
            );
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(global.MathUtility.doRandom).toHaveBeenCalledWith(0, 12, undefined);
            expect(result).toEqual(0);
            global.MathUtility.doRandom = (a, b, octave) => a;
        });

        it("should handle pitch block with no octave connection", () => {
            activity.blocks.blockList[220] = {
                connections: ["pitch_blk", "c1", "c2"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, null, null]
            };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 0;
                if (c === "c2") return 12;
            });
            global.MathUtility.doRandom = jest.fn((a, b, octave) =>
                octave !== undefined ? octave : a
            );
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(global.MathUtility.doRandom).toHaveBeenCalledWith(0, 12, undefined);
            expect(result).toEqual(0);
            global.MathUtility.doRandom = (a, b, octave) => a;
        });

        it("should handle when doRandom returns an object (array)", () => {
            activity.blocks.blockList[220] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => {
                if (c === "c1") return 1;
                if (c === "c2") return 5;
            });
            global.MathUtility.doRandom = () => [3, "extra"];
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(result).toEqual(3);
            global.MathUtility.doRandom = (a, b, octave) => a;
        });

        it("should call errorMsg when doRandom throws", () => {
            activity.blocks.blockList[220] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => 1);
            global.MathUtility.doRandom = () => {
                throw new Error("NanError");
            };
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, 0, 220, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 220);
            expect(result).toEqual(0);
            global.MathUtility.doRandom = (a, b, octave) => a;
        });
    });
    describe("IntBlock", () => {
        it("should return integer using MathUtility.doInt", () => {
            activity.blocks.blockList[100] = { connections: [null, 200], value: 100 };
            logo.parseArg = jest.fn(() => 123.45);
            const intBlock = createdBlocks["int"];
            const result = intBlock.arg(logo, turtleIndex, 100, 123.45);
            expect(result).toEqual(Math.floor(123.45));
        });
        it("should call errorMsg and return 0 if connection is null", () => {
            activity.blocks.blockList[100] = { connections: [null, null] };
            const intBlock = createdBlocks["int"];
            const result = intBlock.arg(logo, turtleIndex, 100, 0);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 100);
            expect(result).toEqual(0);
        });
    });

    describe("ModBlock", () => {
        it("updateParameter should return value using toFixed2", () => {
            activity.blocks.blockList[110] = { value: 123.456 };
            const modBlock = createdBlocks["mod"];
            const param = modBlock.updateParameter(logo, turtleIndex, 110);
            expect(param).toEqual(toFixed2(123.456));
        });
        it("should return mod value when valid", () => {
            activity.blocks.blockList[110] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 100;
                if (c === "c2") return 12;
            });
            const modBlock = createdBlocks["mod"];
            const result = modBlock.arg(logo, turtleIndex, 110, null);
            expect(result).toEqual(100 % 12);
        });
    });

    describe("PowerBlock", () => {
        it("should return power using MathUtility.doPower", () => {
            activity.blocks.blockList[120] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 2;
                if (c === "c2") return 3;
            });
            const powerBlock = createdBlocks["power"];
            const result = powerBlock.arg(logo, turtleIndex, 120, null);
            expect(result).toEqual(Math.pow(2, 3));
        });
        it("should call errorMsg if a connection is missing", () => {
            activity.blocks.blockList[120] = { connections: [null, "c1", null] };
            const powerBlock = createdBlocks["power"];
            const result = powerBlock.arg(logo, turtleIndex, 120, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 120);
        });
    });

    describe("SqrtBlock", () => {
        it("should return square root for valid input", () => {
            activity.blocks.blockList[130] = { connections: [null, "c1"], value: 64 };
            logo.parseArg = jest.fn(() => 64);
            const sqrtBlock = createdBlocks["sqrt"];
            const result = sqrtBlock.arg(logo, turtleIndex, 130, null);
            expect(result).toEqual(Math.sqrt(64));
        });
        it("should call errorMsg if input is missing", () => {
            activity.blocks.blockList[130] = { connections: [null, null] };
            const sqrtBlock = createdBlocks["sqrt"];
            const result = sqrtBlock.arg(logo, turtleIndex, 130, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 130);
            expect(result).toEqual(0);
        });
    });

    describe("AbsBlock", () => {
        it("should return absolute value", () => {
            activity.blocks.blockList[140] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => -123);
            const absBlock = createdBlocks["abs"];
            const result = absBlock.arg(logo, turtleIndex, 140, null);
            expect(result).toEqual(Math.abs(-123));
        });
    });

    describe("DistanceBlock", () => {
        it("should calculate distance between two points", () => {
            activity.blocks.blockList[150] = {
                connections: [null, "c1", "c2", "c3", "c4"]
            };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 0;
                if (c === "c2") return 0;
                if (c === "c3") return 3;
                if (c === "c4") return 4;
            });
            const distanceBlock = createdBlocks["distance"];
            const result = distanceBlock.arg(logo, turtleIndex, 150, null);
            expect(result).toEqual(5);
        });
        it("should call errorMsg if any connection is missing", () => {
            activity.blocks.blockList[150] = {
                connections: [null, "c1", null, "c3", "c4"]
            };
            const distanceBlock = createdBlocks["distance"];
            const result = distanceBlock.arg(logo, turtleIndex, 150, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 150);
            expect(result).toEqual(0);
        });
    });

    describe("DivideBlock", () => {
        it("should perform division", () => {
            activity.blocks.blockList[160] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 100;
                if (c === "c2") return 4;
            });
            const divideBlock = createdBlocks["divide"];
            const result = divideBlock.arg(logo, turtleIndex, 160, null);
            expect(result).toEqual(25);
        });
        it("should call errorMsg on division by zero", () => {
            activity.blocks.blockList[160] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 100;
                if (c === "c2") return 0;
            });
            const divideBlock = createdBlocks["divide"];
            const result = divideBlock.arg(logo, turtleIndex, 160, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Division by zero", 160);
            expect(result).toEqual(0);
        });
    });

    describe("MultiplyBlock", () => {
        it("should perform multiplication", () => {
            activity.blocks.blockList[170] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 5;
                if (c === "c2") return 6;
            });
            const multiplyBlock = createdBlocks["multiply"];
            const result = multiplyBlock.arg(logo, turtleIndex, 170, null);
            expect(result).toEqual(30);
        });
    });

    describe("NegBlock", () => {
        it("should return the negated value", () => {
            activity.blocks.blockList[180] = { connections: [null, "c1"] };
            logo.parseArg = jest.fn(() => 7);
            const negBlock = createdBlocks["neg"];
            const result = negBlock.arg(logo, turtleIndex, 180, null);
            expect(result).toEqual(-7);
        });
        it("should call errorMsg if connection is missing", () => {
            activity.blocks.blockList[180] = { connections: [null, null] };
            const negBlock = createdBlocks["neg"];
            const result = negBlock.arg(logo, turtleIndex, 180, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 180);
            expect(result).toEqual(0);
        });
    });

    describe("MinusBlock", () => {
        it("should subtract second value from first", () => {
            activity.blocks.blockList[190] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 10;
                if (c === "c2") return 4;
            });
            const minusBlock = createdBlocks["minus"];
            const result = minusBlock.arg(logo, turtleIndex, 190, null);
            expect(result).toEqual(10 - 4);
        });
    });

    describe("PlusBlock", () => {
        it("should add two numbers", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 3;
                if (c === "c2") return 7;
            });
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, turtleIndex, 200, null);
            expect(result).toEqual(3 + 7);
        });
        it("should handle numeric strings by converting them", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn(() => "5");
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, turtleIndex, 200, null);
            expect(result).toEqual(10);
        });
        it("should concatenate two strings", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return "Hello ";
                if (c === "c2") return "world";
            });
            global.MathUtility.doPlus = (a, b) => {
                if (!isNaN(a) && !isNaN(b)) {
                    return Number(a) + Number(b);
                } else {
                    return "" + a + b;
                }
            };
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, turtleIndex, 200, null);
            expect(result).toEqual("Hello world");
        });
        it("should handle mixed string and number concatenation", () => {
            activity.blocks.blockList[200] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return "Count: ";
                if (c === "c2") return 5;
            });
            global.MathUtility.doPlus = (a, b) => {
                if (!isNaN(a) && !isNaN(b)) {
                    return Number(a) + Number(b);
                } else {
                    return "" + a + b;
                }
            };
            const plusBlock = createdBlocks["plus"];
            const result = plusBlock.arg(logo, turtleIndex, 200, null);
            expect(result).toEqual("Count: 5");
        });
    });

    describe("OneOfBlock", () => {
        it("should return one of the two values", () => {
            activity.blocks.blockList[210] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 100;
                if (c === "c2") return 200;
            });
            const oneOfBlock = createdBlocks["oneOf"];
            const result = oneOfBlock.arg(logo, turtleIndex, 210, null);
            expect([100, 200]).toContain(result);
        });
    });

    describe("RandomBlock", () => {
        it("should return a random number (deterministic stub)", () => {
            activity.blocks.blockList[220] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return 0;
                if (c === "c2") return 10;
            });
            const randomBlock = createdBlocks["random"];
            const result = randomBlock.arg(logo, turtleIndex, 220, null);
            expect(result).toEqual(0);
        });
    });

    describe("NumberBlock", () => {
        it("declares the valueDrivenLabel capability", () => {
            expect(createdBlocks["number"].getCapability("valueDrivenLabel")).toBe(true);
        });

        it("should return the block's numeric value", () => {
            activity.blocks.blockList[230] = { value: "123.45" };
            const numberBlock = createdBlocks["number"];
            const result = numberBlock.arg(logo, turtleIndex, 230, null);
            expect(Number(result)).toEqual(123.45);
        });
    });
    describe("inStatusMatrix branches", () => {
        afterEach(() => {
            logo.inStatusMatrix = false;
        });

        it("PowerBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[400] = { connections: [401, "c1", "c2"] };
            activity.blocks.blockList[401] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["power"].arg(logo, 0, 400, null);
            expect(logo.statusFields).toContainEqual([400, "power"]);
        });

        it("SqrtBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[410] = { connections: [411, "c1"], name: "sqrt" };
            activity.blocks.blockList[411] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["sqrt"].arg(logo, 0, 410, null);
            expect(logo.statusFields).toContainEqual([410, "sqrt"]);
        });

        it("AbsBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[420] = { connections: [421, "c1"], name: "abs" };
            activity.blocks.blockList[421] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["abs"].arg(logo, 0, 420, null);
            expect(logo.statusFields).toContainEqual([420, "abs"]);
        });

        it("DistanceBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[430] = { connections: [431, "c1", "c2", "c3", "c4"] };
            activity.blocks.blockList[431] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["distance"].arg(logo, 0, 430, null);
            expect(logo.statusFields).toContainEqual([430, "distance"]);
        });

        it("DivideBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[440] = { connections: [441, "c1", "c2"] };
            activity.blocks.blockList[441] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["divide"].arg(logo, 0, 440, null);
            expect(logo.statusFields).toContainEqual([440, "divide"]);
        });

        it("MultiplyBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[450] = { connections: [451, "c1", "c2"] };
            activity.blocks.blockList[451] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["multiply"].arg(logo, 0, 450, null);
            expect(logo.statusFields).toContainEqual([450, "multiply"]);
        });

        it("NegBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[460] = { connections: [461, "c1"] };
            activity.blocks.blockList[461] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["neg"].arg(logo, 0, 460, null);
            expect(logo.statusFields).toContainEqual([460, "neg"]);
        });

        it("MinusBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[470] = { connections: [471, "c1", "c2"] };
            activity.blocks.blockList[471] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["minus"].arg(logo, 0, 470, null);
            expect(logo.statusFields).toContainEqual([470, "minus"]);
        });

        it("PlusBlock should push to statusFields when inStatusMatrix", () => {
            activity.blocks.blockList[480] = { connections: [481, "c1", "c2"] };
            activity.blocks.blockList[481] = { name: "print" };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            createdBlocks["plus"].arg(logo, 0, 480, null);
            expect(logo.statusFields).toContainEqual([480, "plus"]);
        });
    });
    describe("updateParameter methods", () => {
        it("PowerBlock updateParameter should return toFixed2", () => {
            activity.blocks.blockList[120] = { value: 8.333 };
            const result = createdBlocks["power"].updateParameter(logo, 0, 120);
            expect(result).toEqual(Number(8.333).toFixed(2));
        });

        it("SqrtBlock updateParameter should return toFixed2", () => {
            activity.blocks.blockList[130] = { value: 64.5 };
            const result = createdBlocks["sqrt"].updateParameter(logo, 0, 130);
            expect(result).toEqual(Number(64.5).toFixed(2));
        });

        it("AbsBlock updateParameter should return toFixed2", () => {
            activity.blocks.blockList[140] = { value: 9.99 };
            const result = createdBlocks["abs"].updateParameter(logo, 0, 140);
            expect(result).toEqual(Number(9.99).toFixed(2));
        });

        it("DistanceBlock updateParameter should return toFixed2", () => {
            activity.blocks.blockList[150] = { value: 5.5 };
            const result = createdBlocks["distance"].updateParameter(logo, 0, 150);
            expect(result).toEqual(Number(5.5).toFixed(2));
        });

        it("NegBlock updateParameter should return value directly", () => {
            activity.blocks.blockList[180] = { value: -7 };
            const result = createdBlocks["neg"].updateParameter(logo, 0, 180);
            expect(result).toEqual(-7);
        });

        it("MinusBlock updateParameter should return toFixed2", () => {
            activity.blocks.blockList[190] = { value: 6.789 };
            const result = createdBlocks["minus"].updateParameter(logo, 0, 190);
            expect(result).toEqual(Number(6.789).toFixed(2));
        });

        it("Trig and Log blocks updateParameter should return toFixed2", () => {
            ["sin", "cos", "tan", "arcsin", "arccos", "arctan", "ln", "log"].forEach(name => {
                activity.blocks.blockList[200] = { value: 3.14159 };
                const result = createdBlocks[name].updateParameter(logo, 0, 200);
                expect(result).toEqual(Number(3.14159).toFixed(2));
            });
        });
    });

    describe("Trig and Log blocks execution", () => {
        const blocksToTest = [
            { name: "sin", method: "doSin", input: 90, expected: 1 },
            { name: "cos", method: "doCos", input: 0, expected: 1 },
            { name: "tan", method: "doTan", input: 45, expected: 1 },
            { name: "arcsin", method: "doArcSin", input: 1, expected: 90 },
            { name: "arccos", method: "doArcCos", input: 1, expected: 0 },
            { name: "arctan", method: "doArcTan", input: 1, expected: 45 },
            { name: "ln", method: "doLn", input: Math.E, expected: 1 },
            { name: "log", method: "doLog", input: 100, expected: 2 }
        ];

        blocksToTest.forEach(({ name, method, input, expected }) => {
            describe(`${name} block`, () => {
                it(`should calculate correct value for ${input}`, () => {
                    activity.blocks.blockList[210] = { name, connections: [null, "c1"] };
                    logo.parseArg = jest.fn(() => input);
                    const block = createdBlocks[name];
                    const result = block.arg(logo, 0, 210, null);
                    expect(result).toBeCloseTo(expected);
                });

                it("should report NOINPUTERRORMSG and return 0 when connection is null", () => {
                    activity.blocks.blockList[210] = { name, connections: [null, null] };
                    const block = createdBlocks[name];
                    const result = block.arg(logo, 0, 210, null);
                    expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 210);
                    expect(result).toEqual(0);
                });

                it("should report NANERRORMSG and return 0 when math utility throws NanError", () => {
                    activity.blocks.blockList[210] = { name, connections: [null, "c1"] };
                    logo.parseArg = jest.fn(() => "invalid");
                    const origFn = global.MathUtility[method];
                    global.MathUtility[method] = () => {
                        throw new Error("NanError");
                    };
                    const block = createdBlocks[name];
                    const result = block.arg(logo, 0, 210, null);
                    expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 210);
                    expect(result).toEqual(0);
                    global.MathUtility[method] = origFn;
                });

                it("should return 0 and push to statusFields in status matrix context", () => {
                    activity.blocks.blockList[210] = { name, connections: [10, "c1"] };
                    activity.blocks.blockList[10] = { name: "print", connections: [null] };
                    logo.inStatusMatrix = true;
                    logo.statusFields = [];
                    const block = createdBlocks[name];
                    const result = block.arg(logo, 0, 210, null);
                    expect(result).toEqual(0);
                    expect(logo.statusFields).toContainEqual([210, name]);
                    logo.inStatusMatrix = false;
                });
            });
        });

        describe("Pi and E blocks execution", () => {
            it("PiBlock should return Math.PI", () => {
                activity.blocks.blockList[220] = { name: "pi", connections: [null] };
                const block = createdBlocks["pi"];
                expect(block.arg(logo, 0, 220)).toBe(Math.PI);
            });

            it("PiBlock updateParameter should return toFixed2", () => {
                const block = createdBlocks["pi"];
                expect(block.updateParameter()).toEqual(toFixed2(Math.PI));
            });

            it("PiBlock should return 0 and push to statusFields in status matrix context", () => {
                activity.blocks.blockList[220] = { name: "pi", connections: [10] };
                activity.blocks.blockList[10] = { name: "print", connections: [null] };
                logo.inStatusMatrix = true;
                logo.statusFields = [];
                const block = createdBlocks["pi"];
                expect(block.arg(logo, 0, 220)).toBe(0);
                expect(logo.statusFields).toContainEqual([220, "pi"]);
                logo.inStatusMatrix = false;
            });

            it("EBlock should return Math.E", () => {
                activity.blocks.blockList[221] = { name: "e", connections: [null] };
                const block = createdBlocks["e"];
                expect(block.arg(logo, 0, 221)).toBe(Math.E);
            });

            it("EBlock updateParameter should return toFixed2", () => {
                const block = createdBlocks["e"];
                expect(block.updateParameter()).toEqual(toFixed2(Math.E));
            });

            it("EBlock should return 0 and push to statusFields in status matrix context", () => {
                activity.blocks.blockList[221] = { name: "e", connections: [10] };
                activity.blocks.blockList[10] = { name: "print", connections: [null] };
                logo.inStatusMatrix = true;
                logo.statusFields = [];
                const block = createdBlocks["e"];
                expect(block.arg(logo, 0, 221)).toBe(0);
                expect(logo.statusFields).toContainEqual([221, "e"]);
                logo.inStatusMatrix = false;
            });
        });
    });

    describe("disconnected pitch note slot", () => {
        const setupPitchChild = (blkId, noteConn) => {
            activity.blocks.blockList[blkId] = {
                connections: ["pitch_blk", "c1", "c2"]
            };
            activity.blocks.blockList["pitch_blk"] = {
                name: "pitch",
                connections: [null, noteConn]
            };
            activity.blocks.blockList["c1"] = { value: "1" };
            activity.blocks.blockList["c2"] = { value: "2" };
            logo.parseArg = jest.fn(() => 1);
        };

        it.each([
            ["multiply", null, 30],
            ["multiply", "missing_note", 30],
            ["minus", null, -1],
            ["minus", "missing_note", -1],
            ["plus", null, 11],
            ["plus", "missing_note", 11]
        ])("%s handles %s note slot without throwing", (blockName, noteConn, expected) => {
            setupPitchChild(500, noteConn);
            const spy = jest.spyOn(global, "calcOctave");
            try {
                expect(createdBlocks[blockName].arg(logo, 0, 500, null)).toBe(expected);
                expect(spy).toHaveBeenCalledWith(4, "1", "C", "sol");
                expect(spy).toHaveBeenCalledWith(4, "2", "C", "sol");
            } finally {
                spy.mockRestore();
            }
        });
    });

    describe("numbers given as text (#9864)", () => {
        const RealMathUtility = require("../../utils/mathutils");
        let mockMathUtility;

        beforeEach(() => {
            mockMathUtility = global.MathUtility;
            global.MathUtility = RealMathUtility;
        });

        afterEach(() => {
            global.MathUtility = mockMathUtility;
        });

        // Runs a block with each input coming from a block that holds the given value.
        const run = (name, values) => {
            activity.blocks.blockList[900] = {
                name,
                connections: [null, ...values.map((_, i) => "in" + i)]
            };
            logo.stopTurtle = false;
            logo.parseArg = jest.fn((l, t, cblk) => values[Number(cblk.slice(2))]);
            return createdBlocks[name].arg(logo, 0, 900, null);
        };

        it.each([
            ["multiply", ["2.5", 2], 5],
            ["multiply", ["1e3", 2], 2000],
            ["divide", ["7.5", 2], 3.75],
            ["minus", ["10", "0.5"], 9.5],
            ["mod", ["7.5", 2], 1.5],
            ["power", ["2.5", 2], 6.25],
            ["sqrt", ["6.25"], 2.5],
            ["abs", ["-1.5"], 1.5],
            ["int", ["2.7"], 3],
            ["neg", ["1.5"], -1.5],
            ["distance", ["0", "0", "3", "4"], 5],
            ["clampNumber", ["2.5", "0", "10"], 2.5]
        ])("%s keeps the whole number in %j", (name, values, expected) => {
            expect(run(name, values)).toBe(expected);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("gives the same result for text and for a number", () => {
            expect(run("multiply", ["2.5", "4"])).toBe(run("multiply", [2.5, 4]));
            expect(run("divide", [" 9 ", "0.25"])).toBe(run("divide", [9, 0.25]));
        });

        it("keeps a zero given as text as a real result", () => {
            expect(run("multiply", ["0", 2])).toBe(0);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(logo.stopTurtle).toBe(false);
        });

        it("stops with the division by zero error for a zero given as text", () => {
            expect(run("divide", ["1", "0"])).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.ZERODIVIDEERRORMSG, 900);
            expect(logo.stopTurtle).toBe(true);
        });

        it.each([
            ["multiply", ["3 apples", 2]],
            ["divide", ["7.5x", 2]],
            ["minus", ["10", "0.5.1"]],
            ["mod", ["", 2]],
            ["power", ["2", "two"]],
            ["sqrt", ["6.25x"]],
            ["abs", ["   "]],
            ["int", ["2.7x"]],
            ["neg", ["2.7x"]],
            ["neg", ["   "]],
            ["distance", ["0", "0", "3", "4 units"]]
        ])("%s stops with the NaN error for %j", (name, values) => {
            expect(run(name, values)).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 900);
            expect(logo.stopTurtle).toBe(true);
        });

        it.each([
            ["Infinity", -Infinity],
            ["-Infinity", Infinity]
        ])("neg negates %j like the other blocks read it", (value, expected) => {
            expect(run("neg", [value])).toBe(expected);
            expect(run("multiply", [value, 1])).toBe(-expected);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("neg reverses a word instead of stopping", () => {
            expect(run("neg", ["hello"])).toBe("olleh");
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        // A pop from a heap loaded with [null] gives null.
        it.each([
            ["power", [null, 2]],
            ["distance", [null, "0", "3", "4"]]
        ])("%s still reports the NaN error once for a null input in %j", (name, values) => {
            expect(run(name, values)).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledTimes(1);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.NANERRORMSG, 900);
        });

        it("power reports text that is not a number only once", () => {
            expect(run("power", ["two", 2])).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledTimes(1);
        });

        it("neg gives 0 for a null input", () => {
            expect(run("neg", [null])).toBe(0);
        });

        it("leaves plus joining text as before", () => {
            expect(run("plus", ["2.5", 1])).toBe("2.51");
        });
    });
});
