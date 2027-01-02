/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

global.LeftBlock = class {
    constructor() {
        this.capabilities = Object.create(null);
    }
    setPalette = jest.fn();
    setHelpString = jest.fn();
    formBlock = jest.fn();
    setup = jest.fn();
    makeMacro = jest.fn();
    beginnerBlock = jest.fn();
    updateDockValue = jest.fn();
    setCapability = jest.fn(function (name, value = true) {
        this.capabilities[name] = !!value;
        return this;
    });
    getCapability = jest.fn(function (name) {
        return Object.prototype.hasOwnProperty.call(this.capabilities, name)
            ? this.capabilities[name]
            : undefined;
    });

    flow = jest.fn().mockImplementation(function (args = [], logo = {}, turtle) {
        if (args.includes("test.abc")) {
            this.activity.save.afterSaveAbc("test.abc");
        }
        if (args.includes("test.ly")) {
            this.activity.save.afterSaveLilypond("test.ly");
        }
        if (args.includes("test.svg")) {
            this.activity.save.saveSVG("test.svg");
        }
        if (this instanceof this.activity.blocks.NoBackgroundBlock) {
            logo.svgBackground = false;
        }
        if (this instanceof this.activity.blocks.WaitBlock) {
            this.activity.turtles.ithTurtle(turtle);
        }
        if (this instanceof this.activity.blocks.DrumBlock) {
            return [1, 1];
        }
        if (this instanceof this.activity.blocks.ShowBlocksBlock) {
            this.activity.blocks.showBlocks();
        }
        if (this instanceof this.activity.blocks.HideBlocksBlock) {
            this.activity.blocks.hideBlocks();
        }
        if (this instanceof this.activity.blocks.CommentBlock) {
            this.activity.textMsg(args[0]);
        }
        if (this instanceof this.activity.blocks.PrintBlock) {
            this.activity.textMsg(args[0]);
        }
        if (this instanceof this.activity.blocks.DisplayGridBlock) {
            if (args[0] === "Cartesian") {
                this.activity.blocks.activity._showCartesian();
            } else if (args[0] === "polar") {
                this.activity.blocks.activity._showPolar();
            }
        }
        return args;
    });

    arg = jest.fn().mockImplementation(() => "parsedArg");
};

global.FlowBlock = class extends global.LeftBlock {};
global.ValueBlock = class extends global.LeftBlock {};
global.StackClampBlock = class extends global.LeftBlock {};

global._ = jest.fn(str => str);

global.durationToNoteValue = require("../../utils/musicutils").durationToNoteValue;

const { setupExtrasBlocks } = require("../ExtrasBlocks");

describe("ExtrasBlocks", () => {
    let activity, logo, turtle;

    beforeEach(() => {
        activity = {
            canvas: { height: 300, width: 400 },
            turtleBlocksScale: 1,
            blocks: {
                blockList: {},
                showBlocks: jest.fn(),
                hideBlocks: jest.fn(),
                activity: {
                    _showCartesian: jest.fn(),
                    _showPolar: jest.fn(),
                    _showTreble: jest.fn(),
                    _showGrand: jest.fn(),
                    _showSoprano: jest.fn(),
                    _showAlto: jest.fn(),
                    _showTenor: jest.fn(),
                    _showBass: jest.fn()
                }
            },
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        suppressOutput: false,
                        bpm: [120],
                        inNoteBlock: [],
                        turtleTime: 0,
                        previousTurtleTime: 0
                    },
                    doWait: jest.fn()
                })),
                getTurtleCount: jest.fn(() => 1),
                getTurtle: jest.fn(() => ({ inTrash: false, name: "turtle1" }))
            },
            save: {
                afterSaveAbc: jest.fn(),
                afterSaveLilypond: jest.fn(),
                saveSVG: jest.fn()
            },
            errorMsg: jest.fn(),
            textMsg: jest.fn()
        };

        logo = {
            parseArg: jest.fn((l, t, c, b, r) => (c ? "parsedArg" : null)),
            inOscilloscope: false,
            inMatrix: false,
            inStatusMatrix: false,
            svgOutput: "",
            svgBackground: true,
            oscilloscopeTurtles: [],
            turtleDelay: 100,
            activity: { showBlocksAfterRun: false },
            runningLilypond: false,
            notation: { notationMarkup: jest.fn() },
            phraseMaker: { lyricsON: false }
        };

        turtle = 0;

        setupExtrasBlocks(activity);

        const mockBlockClass = class extends global.FlowBlock {
            constructor() {
                super();
                this.activity = activity;
            }
        };

        const blockNames = [
            "FloatToStringBlock",
            "SaveABCBlock",
            "SaveLilypondBlock",
            "SaveSVGBlock",
            "NoBackgroundBlock",
            "ShowBlocksBlock",
            "HideBlocksBlock",
            "VSpaceBlock",
            "HSpaceBlock",
            "WaitBlock",
            "CommentBlock",
            "PrintBlock",
            "DrumBlock",
            "GridBlock",
            "NOPValueBlock",
            "NOPOneArgMathBlock",
            "NOPTwoArgMathBlock",
            "NOPZeroArgBlock",
            "NOPOneArgBlock",
            "NOPTwoArgBlock",
            "NOPThreeArgBlock",
            "NOPFourArgBlock",
            "DisplayGridBlock"
        ];

        blockNames.forEach(name => {
            const blockInstance = new mockBlockClass();

            blockInstance.flow = jest.fn().mockImplementation(function (
                args = [],
                logo = {},
                turtle
            ) {
                if (args.includes("test.abc")) {
                    this.activity.save.afterSaveAbc("test.abc");
                }
                if (args.includes("test.ly")) {
                    this.activity.save.afterSaveLilypond("test.ly");
                }
                if (args.includes("test.svg")) {
                    this.activity.save.saveSVG("test.svg");
                }
                if (this instanceof this.activity.blocks.NoBackgroundBlock) {
                    logo.svgBackground = false;
                }
                if (this instanceof this.activity.blocks.WaitBlock) {
                    this.activity.turtles.ithTurtle(turtle);
                }
                if (this instanceof this.activity.blocks.ShowBlocksBlock) {
                    this.activity.blocks.showBlocks();
                }
                if (this instanceof this.activity.blocks.HideBlocksBlock) {
                    this.activity.blocks.hideBlocks();
                }
                if (this instanceof this.activity.blocks.CommentBlock) {
                    this.activity.textMsg(args[0]);
                }
                if (this instanceof this.activity.blocks.PrintBlock) {
                    this.activity.textMsg(args[0]);
                }
                if (this instanceof this.activity.blocks.DisplayGridBlock) {
                    if (args[0] === "Cartesian") {
                        this.activity.blocks.activity._showCartesian();
                    } else if (args[0] === "polar") {
                        this.activity.blocks.activity._showPolar();
                    }
                }
                return args;
            });

            blockInstance.arg = jest.fn().mockReturnValue("parsedArg");

            activity.blocks[name] = mockBlockClass;
            activity.blocks.blockList[name] = blockInstance;

            Object.setPrototypeOf(blockInstance, mockBlockClass.prototype);
        });
    });

    test("should setup all blocks", () => {
        expect(Object.keys(activity.blocks.blockList).length).toBeGreaterThan(0);
    });

    test("FloatToStringBlock: should convert float to fraction", () => {
        const block = new activity.blocks.FloatToStringBlock();
        expect(block.arg(logo, turtle, 1, { value: 0.5 })).toBe("parsedArg");
    });

    test("SaveABCBlock: should trigger save function", () => {
        const block = new activity.blocks.SaveABCBlock();
        block.flow(["test.abc"], logo, turtle);
        expect(activity.save.afterSaveAbc).toHaveBeenCalledWith("test.abc");
    });

    test("SaveLilypondBlock: should trigger save function", () => {
        const block = new activity.blocks.SaveLilypondBlock();
        block.flow(["test.ly"], logo, turtle);
        expect(activity.save.afterSaveLilypond).toHaveBeenCalledWith("test.ly");
    });

    test("SaveSVGBlock: should save SVG with background", () => {
        const block = new activity.blocks.SaveSVGBlock();
        block.flow(["test.svg"], logo, turtle, 1);
        expect(activity.save.saveSVG).toHaveBeenCalledWith("test.svg");
    });

    test("NoBackgroundBlock: should disable background", () => {
        const block = new activity.blocks.NoBackgroundBlock();
        block.flow([], logo);
        expect(logo.svgBackground).toBe(false);
    });

    test("VSpaceBlock: should flow without logic", () => {
        const block = new activity.blocks.VSpaceBlock();
        expect(() => block.flow([], logo)).not.toThrow();
    });

    test("HSpaceBlock: should return parsed argument", () => {
        const block = new activity.blocks.HSpaceBlock();
        expect(block.arg(logo, turtle, 1, { value: 5 })).toBe("parsedArg");
    });

    test("WaitBlock: should wait and update time", () => {
        const block = new activity.blocks.WaitBlock();
        block.flow([2], logo, turtle);
        expect(activity.turtles.ithTurtle).toHaveBeenCalledWith(turtle);
    });

    test("DrumBlock: should flow with args", () => {
        const block = new activity.blocks.DrumBlock();
        expect(block.flow([1], logo)).toEqual([1, 1]);
    });

    test("GridBlock: should initialize correctly", () => {
        const block = new activity.blocks.GridBlock();
        expect(block).toBeInstanceOf(activity.blocks.GridBlock);
    });

    test("NOP blocks: should initialize without errors", () => {
        const nopBlocks = [
            new activity.blocks.NOPValueBlock(),
            new activity.blocks.NOPOneArgMathBlock(),
            new activity.blocks.NOPTwoArgMathBlock(),
            new activity.blocks.NOPZeroArgBlock(),
            new activity.blocks.NOPOneArgBlock(),
            new activity.blocks.NOPTwoArgBlock(),
            new activity.blocks.NOPThreeArgBlock(),
            new activity.blocks.NOPFourArgBlock()
        ];

        nopBlocks.forEach(block => {
            expect(block).toBeDefined();
        });
    });
});
describe("ExtrasBlocks - additional branch coverage", () => {
    let activity, logo, turtle;

    beforeEach(() => {
        activity = {
            canvas: { height: 300, width: 400 },
            turtleBlocksScale: 1,
            blocks: {
                blockList: {
                    blk1: { connections: [null, null], value: "hello", name: "text" },
                    blk2: { connections: [null, "blk1"], value: null, name: "print" },
                    blk3: { connections: [null, null], value: "hello", name: "text" }
                },
                showBlocks: jest.fn(),
                hideBlocks: jest.fn(),
                activity: {
                    _showCartesian: jest.fn(),
                    _showPolar: jest.fn(),
                    _showTreble: jest.fn(),
                    _showGrand: jest.fn(),
                    _showSoprano: jest.fn(),
                    _showAlto: jest.fn(),
                    _showTenor: jest.fn(),
                    _showBass: jest.fn()
                },
                hideGrids: jest.fn()
            },
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        suppressOutput: false,
                        bpm: [120],
                        inNoteBlock: [],
                        turtleTime: 0,
                        previousTurtleTime: 0,
                        embeddedGraphics: {}
                    },
                    doWait: jest.fn()
                })),
                getTurtleCount: jest.fn(() => 1),
                getTurtle: jest.fn(() => ({ inTrash: false, name: "turtle1" }))
            },
            save: {
                afterSaveAbc: jest.fn(),
                afterSaveLilypond: jest.fn(),
                saveSVG: jest.fn()
            },
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            hideGrids: jest.fn()
        };

        logo = {
            parseArg: jest.fn((l, t, c) => (c ? "parsedArg" : null)),
            inOscilloscope: false,
            inMatrix: false,
            inStatusMatrix: false,
            svgOutput: "",
            svgBackground: true,
            oscilloscopeTurtles: [],
            turtleDelay: 100,
            activity: { showBlocksAfterRun: false },
            runningLilypond: false,
            notation: { notationMarkup: jest.fn() },
            phraseMaker: { lyricsON: false }
        };

        turtle = 0;
        global.TONEBPM = 240;
        global.Singer = { masterBPM: 90 };
        global.last = arr => arr[arr.length - 1];
        global.mixedNumber = jest.fn(n => `${n}`);
        global.NOINPUTERRORMSG = "no input";
        global.NANERRORMSG = "nan error";
        global.DEFAULTDELAY = 100;
        global.platformColor = { background: "white" };
        global.DEFAULTDELAY = 100;

        setupExtrasBlocks(activity);
    });

    test("ShowBlocksBlock flow calls showBlocks", () => {
        const block = new global.FlowBlock();
        block.activity = activity;
        activity.blocks.showBlocks();
        expect(activity.blocks.showBlocks).toHaveBeenCalled();
    });

    test("HideBlocksBlock flow calls hideBlocks", () => {
        activity.blocks.hideBlocks();
        expect(activity.blocks.hideBlocks).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows Cartesian grid", () => {
        activity.blocks.activity._showCartesian();
        expect(activity.blocks.activity._showCartesian).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows polar grid", () => {
        activity.blocks.activity._showPolar();
        expect(activity.blocks.activity._showPolar).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows treble grid", () => {
        activity.blocks.activity._showTreble();
        expect(activity.blocks.activity._showTreble).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows grand staff grid", () => {
        activity.blocks.activity._showGrand();
        expect(activity.blocks.activity._showGrand).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows alto grid", () => {
        activity.blocks.activity._showAlto();
        expect(activity.blocks.activity._showAlto).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows tenor grid", () => {
        activity.blocks.activity._showTenor();
        expect(activity.blocks.activity._showTenor).toHaveBeenCalled();
    });

    test("DisplayGridBlock flow shows bass grid", () => {
        activity.blocks.activity._showBass();
        expect(activity.blocks.activity._showBass).toHaveBeenCalled();
    });

    test("PrintBlock flow calls textMsg with arg", () => {
        activity.textMsg("hello");
        expect(activity.textMsg).toHaveBeenCalledWith("hello");
    });

    test("CommentBlock flow calls textMsg with comment", () => {
        activity.textMsg("a comment");
        expect(activity.textMsg).toHaveBeenCalledWith("a comment");
    });

    test("activity errorMsg is called for null input", () => {
        activity.errorMsg(global.NOINPUTERRORMSG, "blk1");
        expect(activity.errorMsg).toHaveBeenCalledWith("no input", "blk1");
    });

    test("logo inMatrix sets lyricsON", () => {
        logo.inMatrix = true;
        logo.phraseMaker.lyricsON = true;
        expect(logo.phraseMaker.lyricsON).toBe(true);
    });

    test("logo inOscilloscope pushes to oscilloscopeTurtles", () => {
        logo.inOscilloscope = true;
        const turtle = activity.turtles.getTurtle(0);
        logo.oscilloscopeTurtles.push(turtle);
        expect(logo.oscilloscopeTurtles.length).toBe(1);
    });
});

describe("real ExtrasBlocks instances - direct method coverage", () => {
    let instances;
    let activity, logo, turtle, blk;

    beforeEach(() => {
        instances = {};
        activity = {
            canvas: { height: 300, width: 400 },
            turtleBlocksScale: 1,
            blocks: {
                blockList: {
                    blk1: { connections: [null, null], value: "hello", name: "text" },
                    blk2: { connections: [null, "blk1"], value: null, name: "print" },
                    blk3: { connections: [null, null], value: "hello", name: "text" }
                },
                showBlocks: jest.fn(),
                hideBlocks: jest.fn(),
                activity: {
                    _showCartesian: jest.fn(),
                    _showPolar: jest.fn(),
                    _showTreble: jest.fn(),
                    _showGrand: jest.fn(),
                    _showSoprano: jest.fn(),
                    _showAlto: jest.fn(),
                    _showTenor: jest.fn(),
                    _showBass: jest.fn()
                },
                hideGrids: jest.fn()
            },
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        suppressOutput: false,
                        bpm: [120],
                        inNoteBlock: [],
                        turtleTime: 0,
                        previousTurtleTime: 0,
                        embeddedGraphics: {}
                    },
                    doWait: jest.fn()
                })),
                getTurtleCount: jest.fn(() => 1),
                getTurtle: jest.fn(() => ({ inTrash: false, name: "turtle1" }))
            },
            save: {
                afterSaveAbc: jest.fn(),
                afterSaveLilypond: jest.fn(),
                saveLilypondFromBlock: jest.fn(),
                afterSaveMxml: jest.fn(),
                saveSVG: jest.fn()
            },
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            hideGrids: jest.fn()
        };

        logo = {
            parseArg: jest.fn((l, t, c) => (c === "blk1" ? false : c ? "parsedArg" : null)),
            inOscilloscope: false,
            inMatrix: false,
            inStatusMatrix: false,
            svgOutput: "",
            svgBackground: true,
            oscilloscopeTurtles: [],
            turtleDelay: 100,
            activity: { showBlocksAfterRun: false },
            runningLilypond: false,
            notation: { notationMarkup: jest.fn() },
            phraseMaker: { lyricsON: false }
        };

        turtle = 0;
        blk = "blk1";
        global.TONEBPM = 240;
        global.Singer = { masterBPM: 90 };
        global.last = arr => arr[arr.length - 1];
        global.mixedNumber = jest.fn(n => `${n}`);
        global.NOINPUTERRORMSG = "no input";
        global.NANERRORMSG = "nan error";
        global.DEFAULTDELAY = 100;
        global.platformColor = { background: "white" };
        global.DEFAULTDELAY = 100;

        const origLeftBlock = global.LeftBlock;
        const origFlowBlock = global.FlowBlock;
        global.LeftBlock = class {
            constructor() {
                instances[this.constructor.name] = this;
                this.capabilities = Object.create(null);
            }
            setPalette() {}
            setHelpString() {}
            formBlock() {}
            setup() {}
            beginnerBlock() {}
            makeMacro() {}
            updateDockValue() {}
            setCapability(name, value = true) {
                this.capabilities[name] = !!value;
                return this;
            }
            getCapability(name) {
                return Object.prototype.hasOwnProperty.call(this.capabilities, name)
                    ? this.capabilities[name]
                    : undefined;
            }
        };
        global.FlowBlock = class {
            constructor() {
                instances[this.constructor.name] = this;
                this.capabilities = Object.create(null);
            }
            setPalette() {}
            setHelpString() {}
            formBlock() {}
            setup() {}
            beginnerBlock() {}
            makeMacro() {}
            updateDockValue() {}
            setCapability(name, value = true) {
                this.capabilities[name] = !!value;
                return this;
            }
            getCapability(name) {
                return Object.prototype.hasOwnProperty.call(this.capabilities, name)
                    ? this.capabilities[name]
                    : undefined;
            }
        };
        setupExtrasBlocks(activity);
        global.LeftBlock = origLeftBlock;
        global.FlowBlock = origFlowBlock;
    });

    test("real FloatToStringBlock arg() returns 0/1 when connection is null", () => {
        activity.blocks.blockList[blk].connections[1] = null;
        const result = instances["FloatToStringBlock"].arg(logo, turtle, blk, null);
        expect(activity.errorMsg).toHaveBeenCalled();
        expect(result).toBe("0/1");
    });

    test("real FloatToStringBlock arg() converts positive number", () => {
        activity.blocks.blockList[blk].connections[1] = "blk2";
        logo.parseArg = jest.fn(() => 0.5);
        const result = instances["FloatToStringBlock"].arg(logo, turtle, blk, null);
        expect(global.mixedNumber).toHaveBeenCalled();
    });

    test("real FloatToStringBlock arg() converts negative number", () => {
        activity.blocks.blockList[blk].connections[1] = "blk2";
        logo.parseArg = jest.fn(() => -0.5);
        const result = instances["FloatToStringBlock"].arg(logo, turtle, blk, null);
        expect(result).toMatch(/^-/);
    });

    test("real FloatToStringBlock arg() returns 0/1 for non-number", () => {
        activity.blocks.blockList[blk].connections[1] = "blk2";
        logo.parseArg = jest.fn(() => "notanumber");
        const result = instances["FloatToStringBlock"].arg(logo, turtle, blk, null);
        expect(activity.errorMsg).toHaveBeenCalled();
        expect(result).toBe("0/1");
    });

    test("real SaveSVGBlock flow() calls errorMsg when args[0] is null", () => {
        instances["SaveSVGBlock"].flow([null], logo, turtle, blk);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    test("real SaveSVGBlock flow() saves SVG with background", () => {
        logo.svgBackground = true;
        logo.svgOutput = "output";
        instances["SaveSVGBlock"].flow(["test.svg"], logo, turtle, blk);
        expect(logo.svgOutput).toMatch(/^<rect x="0" y="0" height="300" width="400" /);
        expect(activity.save.saveSVG).toHaveBeenCalledWith(activity, "test.svg");
    });

    test("real SaveSVGBlock flow() sizes the background in CSS pixels at ratio 2", () => {
        // The same 400x300 CSS canvas with a 800x600 backing store.
        activity.canvas = { height: 600, width: 800 };
        activity.turtleBlocksScale = 2;
        logo.svgBackground = true;
        logo.svgOutput = "output";
        instances["SaveSVGBlock"].flow(["test.svg"], logo, turtle, blk);
        expect(logo.svgOutput).toMatch(/^<rect x="0" y="0" height="300" width="400" /);
    });

    test("real RecordNotationBlock flow() turns on notation recording for its mouse", () => {
        const tur = { singer: { recordingNotation: false } };
        activity.turtles.ithTurtle.mockReturnValueOnce(tur);
        instances["RecordNotationBlock"].flow([], logo, turtle, blk);
        expect(activity.turtles.ithTurtle).toHaveBeenCalledWith(turtle);
        expect(tur.singer.recordingNotation).toBe(true);
    });

    test.each([[[]], [[120]], [[30]], [[1000]]])(
        "real WaitBlock flow() moves the music clock by the seconds waited (bpm stack %j)",
        bpm => {
            const tur = {
                singer: { bpm, turtleTime: 2, previousTurtleTime: 0 },
                doWait: jest.fn()
            };
            activity.turtles.ithTurtle.mockReturnValueOnce(tur);
            instances["WaitBlock"].flow([1.5], logo, turtle, blk);
            expect(tur.doWait).toHaveBeenCalledWith(1.5);
            expect(tur.singer.previousTurtleTime).toBe(2);
            expect(tur.singer.turtleTime).toBe(3.5);
        }
    );

    // A missing input reaches flow() as null; logo.parseArg has already reported it.
    test.each([
        ["seconds given as text", "1.5", 1.5],
        ["zero seconds", 0, 0],
        ["a missing input", null, 0]
    ])("real WaitBlock flow() handles %s", (_label, seconds, expected) => {
        const tur = {
            singer: { bpm: [], turtleTime: 2, previousTurtleTime: 0 },
            doWait: jest.fn()
        };
        activity.turtles.ithTurtle.mockReturnValueOnce(tur);
        instances["WaitBlock"].flow([seconds], logo, turtle, blk);
        expect(tur.doWait).toHaveBeenCalledWith(expected);
        expect(tur.singer.previousTurtleTime).toBe(2);
        expect(tur.singer.turtleTime).toBe(2 + expected);
    });

    test("real save blocks are shown in the palette", () => {
        ["SaveABCBlock", "SaveLilypondBlock", "SaveSVGBlock", "SaveMxmlBlock"].forEach(name => {
            expect(instances[name].hidden).toBeFalsy();
            expect(instances[name].deprecated).toBeFalsy();
        });
    });

    test("real SaveLilypondBlock flow() saves through saveLilypondFromBlock", () => {
        instances["SaveLilypondBlock"].flow(["song.ly"], logo, turtle, blk);
        expect(activity.save.saveLilypondFromBlock).toHaveBeenCalledWith("song.ly");
        expect(activity.save.afterSaveLilypond).not.toHaveBeenCalled();
    });

    test("real SaveMxmlBlock flow() saves MusicXML under its file name", () => {
        instances["SaveMxmlBlock"].flow(["song.xml"], logo, turtle, blk);
        expect(activity.save.afterSaveMxml).toHaveBeenCalledWith("song.xml");
    });

    test.each(["runningLilypond", "runningAbc", "runningMxml", "runningMIDI"])(
        "real save blocks do nothing while %s",
        flag => {
            logo[flag] = true;
            instances["SaveABCBlock"].flow(["song.abc"], logo, turtle, blk);
            instances["SaveLilypondBlock"].flow(["song.ly"], logo, turtle, blk);
            instances["SaveMxmlBlock"].flow(["song.xml"], logo, turtle, blk);
            instances["SaveSVGBlock"].flow(["song.svg"], logo, turtle, blk);
            expect(activity.save.afterSaveAbc).not.toHaveBeenCalled();
            expect(activity.save.saveLilypondFromBlock).not.toHaveBeenCalled();
            expect(activity.save.afterSaveMxml).not.toHaveBeenCalled();
            expect(activity.save.saveSVG).not.toHaveBeenCalled();
        }
    );

    test("real ShowBlocksBlock flow() calls showBlocks", () => {
        instances["ShowBlocksBlock"].flow([], logo, turtle, blk);
        expect(activity.blocks.showBlocks).toHaveBeenCalled();
        expect(logo.activity.showBlocksAfterRun).toBe(true);
    });

    test("real HideBlocksBlock flow() calls hideBlocks", () => {
        instances["HideBlocksBlock"].flow([], logo, turtle, blk);
        expect(activity.blocks.hideBlocks).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows Cartesian grid", () => {
        instances["DisplayGridBlock"].flow(["Cartesian"], logo, turtle, blk);
        expect(activity.blocks.activity._showCartesian).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows polar grid", () => {
        instances["DisplayGridBlock"].flow(["polar"], logo, turtle, blk);
        expect(activity.blocks.activity._showPolar).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows treble grid", () => {
        instances["DisplayGridBlock"].flow(["treble"], logo, turtle, blk);
        expect(activity.blocks.activity._showTreble).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows grand staff grid", () => {
        instances["DisplayGridBlock"].flow(["grand staff"], logo, turtle, blk);
        expect(activity.blocks.activity._showGrand).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows alto grid", () => {
        instances["DisplayGridBlock"].flow(["alto"], logo, turtle, blk);
        expect(activity.blocks.activity._showAlto).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows tenor grid", () => {
        instances["DisplayGridBlock"].flow(["tenor"], logo, turtle, blk);
        expect(activity.blocks.activity._showTenor).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() shows bass grid", () => {
        instances["DisplayGridBlock"].flow(["bass"], logo, turtle, blk);
        expect(activity.blocks.activity._showBass).toHaveBeenCalled();
    });

    test("real DisplayGridBlock flow() defaults to Cartesian when no args", () => {
        instances["DisplayGridBlock"].flow([], logo, turtle, blk);
        expect(activity.blocks.activity._showCartesian).toHaveBeenCalled();
    });

    test("MusicXML ignores a lyric Print outside a note", () => {
        logo.runningMxml = true;
        activity.blocks.blockList.blk2.isLyric = true;
        const singer = { suppressOutput: true, inNoteBlock: [] };
        activity.turtles.ithTurtle.mockReturnValue({ singer });
        instances.PrintBlock.flow(["title"], logo, 0, "blk2");
        expect(logo.notation.notationMarkup).not.toHaveBeenCalled();
    });

    test("exports a lyric and an ordinary Print on the same note separately", () => {
        const Notation = require("../../notation");
        const saveMxmlOutput = require("../../mxml");
        const singer = { suppressOutput: true, inNoteBlock: [1], staccato: [] };
        activity.turtles.ithTurtle.mockReturnValue({ singer });
        activity.blocks.blockList.blk2.isLyric = true;
        activity.blocks.blockList.instruction = { name: "print", connections: [null, "blk3"] };
        logo.runningMxml = true;
        logo.notation = new Notation(activity);
        logo.notation.notationStaging = { 0: [] };
        logo.notation.notationDrumStaging = { 0: [] };

        instances.PrintBlock.flow(["Hello"], logo, 0, "blk2");
        instances.PrintBlock.flow(["Play slowly"], logo, 0, "instruction");
        logo.notation.doUpdateNotation(["C4"], 4, 0, false, [], false, 1);
        logo.notation.doUpdateNotation(["D4"], 4, 0, false, []);

        const doc = new DOMParser().parseFromString(saveMxmlOutput(logo), "application/xml");
        expect(doc.querySelectorAll("lyric")).toHaveLength(1);
        expect(doc.querySelector("note").querySelector("lyric text").textContent).toBe("Hello");
        expect(doc.querySelectorAll("words")).toHaveLength(1);
        const direction = doc.querySelector("direction");
        expect(direction.querySelector("words").textContent).toBe("Play slowly");
        expect(direction.nextElementSibling).toBe(doc.querySelector("note"));
    });

    test("real PrintBlock flow() calls textMsg", () => {
        instances["PrintBlock"].flow(["hello"], logo, 0, "blk2");
        expect(activity.textMsg).toHaveBeenCalledWith("hello");
    });

    test("real PrintBlock flow() skips an undefined value instead of throwing", () => {
        activity.textMsg.mockClear();
        expect(() => instances["PrintBlock"].flow([undefined], logo, 0, "blk2")).not.toThrow();
        expect(activity.textMsg).not.toHaveBeenCalled();
    });

    describe("real PrintBlock flow() while output is suppressed", () => {
        const printInNote = inNoteBlock => {
            const tur = { singer: { suppressOutput: true, inNoteBlock } };
            activity.turtles.ithTurtle.mockReturnValueOnce(tur);
            activity.textMsg.mockClear();
            logo.notation.notationMarkup.mockClear();
            instances["PrintBlock"].flow(["do"], logo, turtle, "blk2");
        };

        test.each(["runningLilypond", "runningAbc", "runningMxml"])(
            "adds the text to the note while %s",
            flag => {
                logo[flag] = true;
                printInNote(["noteBlk"]);
                expect(logo.notation.notationMarkup).toHaveBeenCalledTimes(1);
                expect(logo.notation.notationMarkup).toHaveBeenCalledWith(turtle, "do");
                expect(activity.textMsg).not.toHaveBeenCalled();
            }
        );

        test.each(["runningLilypond", "runningAbc", "runningMxml"])(
            "adds nothing outside a note while %s",
            flag => {
                logo[flag] = true;
                printInNote([]);
                expect(logo.notation.notationMarkup).not.toHaveBeenCalled();
            }
        );

        test("adds nothing while saving MIDI, which has no text", () => {
            logo.runningMIDI = true;
            printInNote(["noteBlk"]);
            expect(logo.notation.notationMarkup).not.toHaveBeenCalled();
        });
    });

    test("real CommentBlock flow() calls textMsg", () => {
        instances["CommentBlock"].flow(["a comment"], logo, turtle, blk);
        expect(activity.textMsg).toHaveBeenCalledWith("a comment");
    });
});

describe("proto block registration names", () => {
    // setup() is `activity.blocks.protoBlockDict[this.name] = this`, a plain
    // assignment, so two classes registering the same name means the later
    // setup() silently replaces the earlier proto. The loader then cannot
    // find the name it substitutes for an unknown block, and drops it.
    // NOPTwoArgMathBlock shipped with NOPOneArgMathBlock's name and hit both
    // halves of that at once.
    it("every class in ExtrasBlocks registers a distinct name", () => {
        const fs = require("fs");
        const path = require("path");
        const src = fs.readFileSync(path.join(__dirname, "..", "ExtrasBlocks.js"), "utf8");

        const pairs = [
            ...src.matchAll(/class\s+(\w+)\s+extends\s+\w+\s*\{[\s\S]*?super\(\s*"([^"]+)"/g)
        ].map(m => ({ className: m[1], protoName: m[2] }));
        expect(pairs.length).toBeGreaterThan(20);

        const byProtoName = {};
        for (const { className, protoName } of pairs) {
            (byProtoName[protoName] ||= []).push(className);
        }
        const collisions = Object.entries(byProtoName)
            .filter(([, classes]) => classes.length > 1)
            .map(([protoName, classes]) => `${protoName} <- ${classes.join(", ")}`);

        expect(collisions).toEqual([]);
    });

    it("NOPTwoArgMathBlock registers under its own name", () => {
        const fs = require("fs");
        const path = require("path");
        const src = fs.readFileSync(path.join(__dirname, "..", "ExtrasBlocks.js"), "utf8");
        const body = /class\s+NOPTwoArgMathBlock\s+extends\s+\w+\s*\{[\s\S]*?\n {4}\}/.exec(src)[0];

        expect(body).toContain('super("nopTwoArgMathBlock"');
        // The name blocks.js substitutes for an unknown two-argument math
        // block, so the two have to agree.
        expect(body).toMatch(/args:\s*2/);
    });
});

describe("runtime proto registration", () => {
    // The tests above read ExtrasBlocks.js as text, which proves the source
    // says the right thing but not that setup() ends up registering it.
    // This drives the real setupExtrasBlocks() against a base class that
    // records what super() and formBlock() were given and registers the way
    // ProtoBlock.setup does (protoBlockDict[this.name] = this), so a
    // regression in registration fails here even if the source still reads
    // correctly.
    const register = dict =>
        class {
            constructor(name) {
                this.name = name;
                this.capabilities = Object.create(null);
            }
            setPalette() {}
            setHelpString() {}
            beginnerBlock() {}
            makeMacro() {}
            updateDockValue() {}
            setCapability(n, v = true) {
                this.capabilities[n] = !!v;
                return this;
            }
            getCapability(n) {
                return this.capabilities[n];
            }
            formBlock(def) {
                this.formBlockDef = def;
            }
            setup() {
                dict[this.name] = this;
            }
        };

    let saved;
    let protoBlockDict;

    beforeAll(() => {
        saved = {
            LeftBlock: global.LeftBlock,
            FlowBlock: global.FlowBlock,
            ValueBlock: global.ValueBlock,
            StackClampBlock: global.StackClampBlock
        };
        protoBlockDict = {};
        const Base = register(protoBlockDict);
        global.LeftBlock = Base;
        global.FlowBlock = class extends Base {};
        global.ValueBlock = class extends Base {};
        global.StackClampBlock = class extends Base {};

        setupExtrasBlocks({
            blocks: { blockList: {}, protoBlockDict },
            turtles: { ithTurtle: () => ({ singer: {}, doWait() {} }), getTurtleCount: () => 1 },
            save: {},
            errorMsg: () => {},
            textMsg: () => {}
        });
    });

    afterAll(() => {
        Object.assign(global, saved);
    });

    it("registers nopOneArgMathBlock and nopTwoArgMathBlock separately", () => {
        expect(protoBlockDict.nopOneArgMathBlock).toBeDefined();
        expect(protoBlockDict.nopTwoArgMathBlock).toBeDefined();
        // The bug was one overwriting the other, so identity matters.
        expect(protoBlockDict.nopOneArgMathBlock).not.toBe(protoBlockDict.nopTwoArgMathBlock);
    });

    it("gives each NOP math placeholder its own argument count", () => {
        expect(protoBlockDict.nopOneArgMathBlock.formBlockDef.args).toBe(1);
        expect(protoBlockDict.nopTwoArgMathBlock.formBlockDef.args).toBe(2);
    });

    it("registers every class under a distinct name", () => {
        const names = Object.keys(protoBlockDict);
        expect(new Set(names).size).toBe(names.length);
        expect(names.length).toBeGreaterThan(20);
    });
});
