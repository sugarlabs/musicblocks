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

const { setupMediaBlocks } = require("../MediaBlocks");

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
global._ = jest.fn(str => str);

global.NOINPUTERRORMSG = "No input provided";
global.NANERRORMSG = "Not a number";

global.toFixed2 = val => Number(val).toFixed(2);

global.calcOctave = (currentOctave, val, lastNote, noteValue) => currentOctave + parseInt(val, 10);
global.pitchToFrequency = (note, octave, cents, keySig) => 440;
global.doStopVideoCam = jest.fn();

global.Howl = function (config) {
    this.urls = config.urls;
    this.play = jest.fn();
    this.stop = jest.fn();
};
global.last = arr => arr[arr.length - 1];
global._THIS_IS_MUSIC_BLOCKS_ = true;

const createDummyTurtle = () => ({
    id: "T1",
    container: { x: 50, y: 100, visible: true },
    painter: { doClearMedia: jest.fn() },
    singer: { inNoteBlock: [], embeddedGraphics: {} },
    doWait: jest.fn(),
    doTurtleShell: jest.fn()
});

const dummyActivity = {
    turtleBlocksScale: 1,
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
    },
    _canvas: { width: 800, height: 600 },
    scale: 1
};

const dummyLogo = {
    sounds: [],
    boxes: {},
    statusFields: [],
    parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => receivedArg),
    processShow: jest.fn(),
    processSpeak: jest.fn(),
    setDispatchBlock: jest.fn(),
    setTurtleListener: jest.fn(),
    cameraID: null
};

describe("setupMediaBlocks", () => {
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
        setupMediaBlocks(activity);
    });

    describe("RightPosBlock", () => {
        it("should return right position based on canvas width", () => {
            const rightPosBlock = createdBlocks["rightpos"];
            const expected = 800 / (2 * 1);
            expect(rightPosBlock.updateParameter()).toEqual(toFixed2(expected));
            expect(rightPosBlock.arg()).toEqual(expected);
        });
        it("should return 0 for updateParameter and arg if canvas is null", () => {
            const saved = activity.turtles._canvas;
            activity.turtles._canvas = null;
            const rightPosBlock = createdBlocks["rightpos"];
            expect(rightPosBlock.updateParameter()).toEqual(0);
            expect(rightPosBlock.arg()).toEqual(0);
            activity.turtles._canvas = saved;
        });
    });

    describe("LeftPosBlock", () => {
        it("should return left position (negative)", () => {
            const leftPosBlock = createdBlocks["leftpos"];
            const expected = -1 * (800 / (2 * 1));
            expect(leftPosBlock.updateParameter()).toEqual(toFixed2(expected));
            expect(leftPosBlock.arg()).toEqual(expected);
        });
        it("should return 0 for updateParameter and arg if canvas is null", () => {
            const saved = activity.turtles._canvas;
            activity.turtles._canvas = null;
            const leftPosBlock = createdBlocks["leftpos"];
            expect(leftPosBlock.updateParameter()).toEqual(0);
            expect(leftPosBlock.arg()).toEqual(0);
            activity.turtles._canvas = saved;
        });
    });

    describe("TopPosBlock", () => {
        it("should return top position based on canvas height", () => {
            const topPosBlock = createdBlocks["toppos"];
            const expected = 600 / (2 * 1);
            expect(topPosBlock.updateParameter()).toEqual(toFixed2(expected));
            expect(topPosBlock.arg()).toEqual(expected);
        });
        it("should return 0 for updateParameter and arg if canvas is null", () => {
            const saved = activity.turtles._canvas;
            activity.turtles._canvas = null;
            const topPosBlock = createdBlocks["toppos"];
            expect(topPosBlock.updateParameter()).toEqual(0);
            expect(topPosBlock.arg()).toEqual(0);
            activity.turtles._canvas = saved;
        });
    });

    describe("BottomPosBlock", () => {
        it("should return bottom position (negative)", () => {
            const bottomPosBlock = createdBlocks["bottompos"];
            const expected = -1 * (600 / (2 * 1));
            expect(bottomPosBlock.updateParameter()).toEqual(toFixed2(expected));
            expect(bottomPosBlock.arg()).toEqual(expected);
        });
        it("should return 0 for updateParameter and arg if canvas is null", () => {
            const saved = activity.turtles._canvas;
            activity.turtles._canvas = null;
            const bottomPosBlock = createdBlocks["bottompos"];
            expect(bottomPosBlock.updateParameter()).toEqual(0);
            expect(bottomPosBlock.arg()).toEqual(0);
            activity.turtles._canvas = saved;
        });
    });

    describe("WidthBlock", () => {
        it("should return canvas width", () => {
            const widthBlock = createdBlocks["width"];
            const expected = 800;
            expect(widthBlock.updateParameter()).toEqual(toFixed2(expected));
            expect(widthBlock.arg()).toEqual(expected);
        });
        it("should return 0 for updateParameter and arg if canvas is null", () => {
            const saved = activity.turtles._canvas;
            activity.turtles._canvas = null;
            const widthBlock = createdBlocks["width"];
            expect(widthBlock.updateParameter()).toEqual(0);
            expect(widthBlock.arg()).toEqual(0);
            activity.turtles._canvas = saved;
        });
    });

    describe("HeightBlock", () => {
        it("should return canvas height", () => {
            const heightBlock = createdBlocks["height"];
            const expected = 600;
            expect(heightBlock.updateParameter()).toEqual(toFixed2(expected));
            expect(heightBlock.arg()).toEqual(expected);
        });
        it("should return 0 for updateParameter and arg if canvas is null", () => {
            const saved = activity.turtles._canvas;
            activity.turtles._canvas = null;
            const heightBlock = createdBlocks["height"];
            expect(heightBlock.updateParameter()).toEqual(0);
            expect(heightBlock.arg()).toEqual(0);
            activity.turtles._canvas = saved;
        });
    });

    describe("dimension blocks at device pixel ratio 2", () => {
        let savedCanvas;

        beforeEach(() => {
            // Same 800x600 CSS canvas, drawn with 2 canvas pixels per CSS pixel.
            savedCanvas = activity.turtles._canvas;
            activity.turtles._canvas = { width: 1600, height: 1200 };
            activity.turtleBlocksScale = 2;
        });

        afterEach(() => {
            activity.turtles._canvas = savedCanvas;
            activity.turtleBlocksScale = 1;
        });

        it.each([
            ["rightpos", 400],
            ["leftpos", -400],
            ["toppos", 300],
            ["bottompos", -300],
            ["width", 800],
            ["height", 600]
        ])("%s returns CSS units (%d)", (name, expected) => {
            expect(createdBlocks[name].arg()).toEqual(expected);
            expect(createdBlocks[name].updateParameter()).toEqual(toFixed2(expected));
        });
    });

    describe("StopPlaybackBlock", () => {
        it("should stop all sounds and clear logo.sounds", () => {
            const dummySound1 = { stop: jest.fn() };
            const dummySound2 = { stop: jest.fn() };
            logo.sounds = [dummySound1, dummySound2];
            const stopPlaybackBlock = createdBlocks["stopplayback"];
            stopPlaybackBlock.flow([], logo);
            expect(dummySound1.stop).toHaveBeenCalled();
            expect(dummySound2.stop).toHaveBeenCalled();
            expect(logo.sounds.length).toEqual(0);
        });
    });

    describe("ClearMediaBlock", () => {
        it("should clear media by calling doClearMedia on turtle's painter", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.painter.doClearMedia = jest.fn();
            const clearMediaBlock = createdBlocks["erasemedia"];
            clearMediaBlock.flow([], logo, turtleIndex);
            expect(turtle.painter.doClearMedia).toHaveBeenCalled();
        });
        it("should queue erasemedia into embeddedGraphics when inside a note", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.painter.doClearMedia = jest.fn();
            turtle.singer.inNoteBlock = [7];
            turtle.singer.embeddedGraphics = { 7: [] };
            try {
                const clearMediaBlock = createdBlocks["erasemedia"];
                clearMediaBlock.flow([], logo, turtleIndex, 12);
                expect(turtle.singer.embeddedGraphics[7]).toEqual([12]);
                expect(turtle.painter.doClearMedia).not.toHaveBeenCalled();
            } finally {
                turtle.singer.inNoteBlock = [];
                turtle.singer.embeddedGraphics = {};
            }
        });
    });

    describe("PlaybackBlock", () => {
        it("should call errorMsg if input is null", () => {
            activity.blocks.blockList[300] = { connections: [null, null] };
            const playbackBlock = createdBlocks["playback"];
            playbackBlock.flow([null], logo, turtleIndex, 300);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 300);
        });
        it("should create a Howl, push it to logo.sounds and play it", () => {
            activity.blocks.blockList[300] = { connections: [null, null], value: "audio.mp3" };
            const playbackBlock = createdBlocks["playback"];
            logo.sounds = [];
            playbackBlock.flow(["audio.mp3"], logo, turtleIndex, 300);
            expect(logo.sounds.length).toBeGreaterThan(0);
            expect(logo.sounds[0].play).toHaveBeenCalled();
        });
    });

    describe("SpeakBlock", () => {
        it("should not be hidden, so it shows up in the palette", () => {
            expect(createdBlocks["speak"].hidden).toBeFalsy();
        });
        it("should call processSpeak when no note block is active", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.inNoteBlock = [];
            logo.processSpeak = jest.fn();
            const speakBlock = createdBlocks["speak"];
            speakBlock.flow(["Hello world"], logo, turtleIndex, 400);
            expect(logo.processSpeak).toHaveBeenCalledWith("Hello world");
        });
        it("should push block id to embeddedGraphics if executed inside a note block", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.inNoteBlock = [999];
            turtle.singer.embeddedGraphics[999] = [];
            const speakBlock = createdBlocks["speak"];
            speakBlock.flow(["Hello world"], logo, turtleIndex, 400);
            expect(turtle.singer.embeddedGraphics[999]).toContain(400);
        });
        it("should stay silent while output is suppressed", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.inNoteBlock = [];
            turtle.singer.suppressOutput = true;
            logo.processSpeak = jest.fn();
            const speakBlock = createdBlocks["speak"];
            speakBlock.flow(["Hello world"], logo, turtleIndex, 400);
            expect(logo.processSpeak).not.toHaveBeenCalled();
            turtle.singer.suppressOutput = false;
        });
        it("should stay silent for a muted mouse", () => {
            const turtle = activity.turtles.ithTurtle(turtleIndex);
            turtle.singer.inNoteBlock = [];
            turtle.muted = true;
            logo.processSpeak = jest.fn();
            const speakBlock = createdBlocks["speak"];
            speakBlock.flow(["Hello world"], logo, turtleIndex, 400);
            expect(logo.processSpeak).not.toHaveBeenCalled();
            turtle.muted = false;
        });
        it("should do nothing when no text is connected", () => {
            logo.processSpeak = jest.fn();
            const speakBlock = createdBlocks["speak"];
            speakBlock.flow([], logo, turtleIndex, 400);
            expect(logo.processSpeak).not.toHaveBeenCalled();
        });
    });

    describe("CameraBlock", () => {
        it("should return its value from blockList", () => {
            activity.blocks.blockList[410] = { value: "cameraInput" };
            const cameraBlock = createdBlocks["camera"];
            const result = cameraBlock.arg(logo, turtleIndex, 410);
            expect(result).toEqual("cameraInput");
        });
    });

    describe("VideoBlock", () => {
        it("should return its value from blockList", () => {
            activity.blocks.blockList[420] = { value: "videoInput" };
            const videoBlock = createdBlocks["video"];
            const result = videoBlock.arg(logo, turtleIndex, 420);
            expect(result).toEqual("videoInput");
        });
    });

    describe("LoadFileBlock", () => {
        it("should return its value from blockList", () => {
            activity.blocks.blockList[430] = { value: "fileInput" };
            const loadFileBlock = createdBlocks["loadFile"];
            const result = loadFileBlock.arg(logo, turtleIndex, 430);
            expect(result).toEqual("fileInput");
        });
    });

    describe("StopVideoCamBlock", () => {
        it("should call doStopVideoCam if logo.cameraID is not null", () => {
            logo.cameraID = "cam1";
            logo.setCameraID = jest.fn();
            const stopVideoCamBlock = createdBlocks["stopvideocam"];
            stopVideoCamBlock.flow([], logo);
            expect(doStopVideoCam).toHaveBeenCalledWith("cam1", logo.setCameraID);
        });

        it("should still call doStopVideoCam when logo.cameraID is null (still-photo mode)", () => {
            doStopVideoCam.mockClear();
            logo.cameraID = null;
            logo.setCameraID = jest.fn();
            const stopVideoCamBlock = createdBlocks["stopvideocam"];
            stopVideoCamBlock.flow([], logo);
            expect(doStopVideoCam).toHaveBeenCalledWith(null, logo.setCameraID);
        });
    });

    describe("ToneBlock", () => {
        it("should return undefined on flow", () => {
            const toneBlock = createdBlocks["tone"];
            const result = toneBlock.flow();
            expect(result).toBeUndefined();
        });

        it("should preserve palette formBlock config and register macro via makeMacro", () => {
            const toneBlock = createdBlocks["tone"];
            expect(toneBlock.config).toEqual({
                args: 2,
                defaults: [392, 1000 / 3],
                argLabels: ["frequency", "duration (MS)"]
            });
            expect(typeof toneBlock.macro).toBe("function");

            const expansion = toneBlock.macro(120, 240);
            expect(expansion[0]).toEqual([0, "drift", 120, 240, [null, 1, 8]]);
            expect(expansion[1]).toEqual([1, "osctime", 0, 0, [0, 3, 2, 9]]);
            expect(expansion[6]).toEqual([6, "hertz", 0, 0, [2, 7, null]]);
            expect(expansion[8]).toEqual([8, "hidden", 0, 0, [0, null]]);
            expect(expansion[9]).toEqual([9, "hidden", 0, 0, [1, null]]);

            const byId = new Map(expansion.map(blk => [blk[0], blk]));
            for (const [id, , , , connections] of expansion) {
                for (const other of connections) {
                    if (other === null) continue;
                    expect(byId.has(other)).toBe(true);
                    expect(byId.get(other)[4]).toContain(id);
                }
            }
        });
    });

    describe("ToFrequencyBlock", () => {
        it("should return frequency given valid connections", () => {
            activity.blocks.blockList[440] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c, blk, r) => {
                if (c === "c1") return "G";
                if (c === "c2") return 4;
            });
            const toFrequencyBlock = createdBlocks["tofrequency"];
            const result = toFrequencyBlock.arg(logo, turtleIndex, 440, null);
            expect(result).toEqual(440);
        });
        it("reports the Hertz the synth plays the note at, in the temperament in use", () => {
            activity.blocks.blockList[440] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => (c === "c1" ? "sol" : 4));
            const singer = activity.turtles.ithTurtle(turtleIndex).singer;
            singer.keySignature = "D major";
            singer.movable = true;
            // The mock calcOctave adds this to the octave argument.
            singer.currentOctave = 0;
            logo.synth = {
                inTemperament: "just intonation",
                changeInTemperament: false,
                _getFrequency: jest.fn(() => 440)
            };
            global.getNote = jest.fn(() => ["A", 4, 0]);
            try {
                const result = createdBlocks["tofrequency"].arg(logo, turtleIndex, 440, null);
                // Named in the key, with movable Do, as a Pitch block names it.
                expect(global.getNote).toHaveBeenCalledWith(
                    "sol",
                    4,
                    0,
                    "D major",
                    true,
                    null,
                    activity.errorMsg,
                    "just intonation"
                );
                expect(logo.synth._getFrequency).toHaveBeenCalledWith("A4", false);
                expect(result).toBe(440);
            } finally {
                delete global.getNote;
                delete singer.keySignature;
                delete singer.movable;
                delete singer.currentOctave;
            }
        });

        it("rounds the synth's Hertz and adds a note's cents", () => {
            activity.blocks.blockList[440] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => (c === "c1" ? "G" : 4));
            logo.synth = {
                inTemperament: "equal19",
                changeInTemperament: true,
                _getFrequency: jest.fn(() => 394.39)
            };
            global.getNote = jest.fn(() => ["G", 4, 0]);
            try {
                expect(createdBlocks["tofrequency"].arg(logo, turtleIndex, 440, null)).toBe(394);
                expect(logo.synth._getFrequency).toHaveBeenCalledWith("G4", true);
                global.getNote = jest.fn(() => ["G", 4, 1200]);
                expect(createdBlocks["tofrequency"].arg(logo, turtleIndex, 440, null)).toBe(789);
            } finally {
                delete global.getNote;
            }
        });

        it("falls back to 12 EDO when the synth has no frequency for the note", () => {
            activity.blocks.blockList[440] = { connections: [null, "c1", "c2"] };
            logo.parseArg = jest.fn((l, t, c) => (c === "c1" ? "G" : 4));
            logo.synth = { inTemperament: "equal", _getFrequency: jest.fn(() => undefined) };
            global.getNote = jest.fn(() => ["G", 4, 0]);
            try {
                expect(createdBlocks["tofrequency"].arg(logo, turtleIndex, 440, null)).toBe(440);
            } finally {
                delete global.getNote;
            }
        });

        it("should call errorMsg if a connection is missing", () => {
            activity.blocks.blockList[440] = { connections: [null, null, "c2"] };
            const toFrequencyBlock = createdBlocks["tofrequency"];
            const result = toFrequencyBlock.arg(logo, turtleIndex, 440, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 440);
        });
        it("should use Japanese label when lang is ja", () => {
            const orig = global.LeftBlock.prototype.lang;
            global.LeftBlock.prototype.lang = "ja";
            createdBlocks = {};
            setupMediaBlocks(activity);
            const toFrequencyBlock = createdBlocks["tofrequency"];
            expect(toFrequencyBlock.config.argLabels[0]).toEqual("name2");
            global.LeftBlock.prototype.lang = orig;
        });
    });

    describe("TurtleShellBlock", () => {
        it("should call doTurtleShell on the turtle if args are valid", () => {
            const turtle = activity.turtles.getTurtle(turtleIndex);
            turtle.doTurtleShell = jest.fn();
            activity.blocks.blockList[500] = { connections: [null, "c1", "c2"] };
            const shellBlock = createdBlocks["turtleshell"];
            shellBlock.flow([30, "avatar.png"], logo, turtleIndex, 500);
            expect(turtle.doTurtleShell).toHaveBeenCalledWith(30, "avatar.png");
        });
        it("should call errorMsg if first argument is a string", () => {
            activity.blocks.blockList[500] = { connections: [null, "c1", "c2"] };
            const shellBlock = createdBlocks["turtleshell"];
            shellBlock.flow(["bad", "avatar.png"], logo, turtleIndex, 500);
            expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", 500);
        });
    });

    describe("ShowBlock", () => {
        it("should push block id to embeddedGraphics if in note block", () => {
            const turtle = activity.turtles.getTurtle(turtleIndex);
            turtle.singer.inNoteBlock = [600];
            turtle.singer.embeddedGraphics[600] = [];
            activity.blocks.blockList[600] = { value: "dummy" };
            const showBlock = createdBlocks["show"];
            showBlock.flow([20, "text"], logo, turtleIndex, 600);
            expect(turtle.singer.embeddedGraphics[600]).toContain(600);
        });
        it("should call processShow if not in note block", () => {
            const turtle = activity.turtles.getTurtle(turtleIndex);
            turtle.singer.inNoteBlock = [];
            logo.processShow = jest.fn();
            const showBlock = createdBlocks["show"];
            showBlock.flow([20, "text"], logo, turtleIndex, 600);
            expect(logo.processShow).toHaveBeenCalledWith(turtleIndex, 600, 20, "text");
        });
    });

    describe("MediaBlock", () => {
        it("should return its value from blockList", () => {
            activity.blocks.blockList[610] = { value: "mediaInput" };
            const mediaBlock = createdBlocks["media"];
            const result = mediaBlock.arg(logo, turtleIndex, 610);
            expect(result).toEqual("mediaInput");
        });
    });

    describe("TextBlock", () => {
        it("declares the valueDrivenLabel capability", () => {
            expect(createdBlocks["text"].getCapability("valueDrivenLabel")).toBe(true);
        });

        it("should return its value from blockList", () => {
            activity.blocks.blockList[620] = { value: "hello world" };
            const textBlock = createdBlocks["text"];
            const result = textBlock.arg(logo, turtleIndex, 620);
            expect(result).toEqual("hello world");
        });
    });
    describe("Non-MusicBlocks Environment", () => {
        beforeEach(() => {
            global._THIS_IS_MUSIC_BLOCKS_ = false;
        });

        afterEach(() => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
        });

        it("should use turtle terminology in help strings", () => {
            const valueSpy = jest.spyOn(global.ValueBlock.prototype, "setHelpString");
            const flowSpy = jest.spyOn(global.FlowBlock.prototype, "setHelpString");
            setupMediaBlocks(activity);
            const valueCalls = valueSpy.mock.calls;
            const hasTurtleValueHelp = valueCalls.some(
                call => call[0] && call[0][0] && call[0][0].includes("turtle moves")
            );
            expect(hasTurtleValueHelp).toBe(true);
            const flowCalls = flowSpy.mock.calls;
            const hasTurtleFlowHelp = flowCalls.some(
                call => call[0] && call[0][0] && call[0][0].includes("appearance of the turtle")
            );
            expect(hasTurtleFlowHelp).toBe(true);
            valueSpy.mockRestore();
            flowSpy.mockRestore();
        });
    });
});
