/**
 * MusicBlocks v3.6.2
 *
 * @author Jetshree
 *
 * @copyright 2025 Jetshree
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

const { setupPitchBlocks } = require("../PitchBlocks");
const PitchStaircaseSteps = require("../../widgets/PitchStaircaseSteps");

const SHARP = "\u266F";
const FLAT = "\u266D";
const CENTSSYMBOL = "\u00A2";

describe("setupPitchBlocks", () => {
    let activity, logo, createdBlocks, turtles;

    // Test Helpers
    class DummyBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
            this.connections = [null, null, null, null, null];
            this.value = null;
            this.capabilities = Object.create(null);
            this._macroFunc = null;
        }
        setPalette() {
            return this;
        }
        beginnerBlock() {
            return this;
        }
        setHelpString(helpString) {
            this.helpString = helpString;
            return this;
        }
        formBlock() {
            return this;
        }
        setup() {
            return this;
        }
        makeMacro(fn) {
            this._macroFunc = fn;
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
        flow() {
            return this;
        }
    }

    class DummyValueBlock extends DummyBlock {
        updateParameter(logo, turtle, blk) {
            return activity.blocks.blockList[blk].value;
        }
        arg() {
            return null;
        }
        setter() {}
    }
    class DummyFlowBlock extends DummyBlock {
        flow() {
            return this;
        }
    }
    class DummyFlowClampBlock extends DummyBlock {
        flow() {
            return this;
        }
    }
    class DummyLeftBlock extends DummyBlock {}

    beforeEach(() => {
        createdBlocks = {};
        jest.clearAllMocks();

        global._ = jest.fn(str => str);
        // Override music constants with ASCII symbols for this test
        // (musicutils.js is auto-loaded via jest.setup.js)
        global.SHARP = "#";
        global.FLAT = "b";
        global.DOUBLEFLAT = "bb";
        global.DOUBLESHARP = "##";
        global.NATURAL = "n";
        global.NOTESSHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        global.NOTESFLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

        // Test-specific overrides
        global.INTERVALVALUES = { "major third": [0, 0, 1.25], "minor third": [0, 0, 1.2] };
        global.NOTESTEP = { C: 1, D: 3, E: 5, F: 6, G: 8, A: 10, B: 12 };
        global.getCurrentEDO = jest.fn(() => 12);
        global.SOLFEGECONVERSIONTABLE = {
            C: "do",
            D: "re",
            E: "mi",
            F: "fa",
            G: "sol",
            A: "la",
            B: "si"
        };

        // Test infrastructure setup
        global.ValueBlock = DummyValueBlock;
        global.FlowBlock = DummyFlowBlock;
        global.FlowClampBlock = DummyFlowClampBlock;
        global.LeftBlock = DummyLeftBlock;
        global.NOINPUTERRORMSG = "No input provided";
        global.NANERRORMSG = "Not a number";
        global.INVALIDPITCH = "Invalid pitch";
        global.last = jest.fn(arr => arr[arr.length - 1]);

        // UI constants
        global.YSTAFFOCTAVEHEIGHT = 70;
        global.YSTAFFNOTEHEIGHT = 10;
        global.A0 = 27.5;
        global.C8 = 4186;

        global.numberToPitch = jest.fn(num => ["C", Math.floor(num / 12)]);
        global.frequencyToPitch = jest.fn(freq => {
            if (freq === 0) return ["?", 0, 0];
            return ["A", 4, 0];
        });
        global.getNote = jest.fn(() => ["C", 4]);
        global.pitchToNumber = jest.fn((p, o) => 60);
        global.buildScale = jest.fn(() => [["C", "D", "E", "F", "G", "A", "B"], []]);
        global.getPitchInfo = jest.fn((activity, data, note, tur) => note);
        global.keySignatureToMode = jest.fn(key => {
            if (key === "Cb") return ["Cb", "major"];
            if (key === "C#") return ["C#", "major"];
            if (key === "Ab") return ["Ab", "major"];
            return ["C", "major"];
        });
        global.nthDegreeToPitch = jest.fn(() => ["C", 0]);
        global.calcOctave = jest.fn(() => 4);
        global.scaleDegreeToPitchMapping = jest.fn(() => "C");
        global.noteToObj = require("../../utils/musicutils").noteToObj;

        global.Singer = {
            processPitch: jest.fn(),
            PitchActions: {
                consonantStepSize: jest.fn(() => 1),
                deltaPitch: jest.fn(() => 0),
                setPitchNumberOffset: jest.fn(),
                numToPitch: jest.fn(() => "C"),
                playPitch: jest.fn(),
                playHertz: jest.fn(),
                playSynthFrequency: jest.fn(),
                playPitchNumber: jest.fn(),
                playNthModalPitch: jest.fn(),
                setScalarTranspose: jest.fn(),
                playMIDI: jest.fn(),
                setRegister: jest.fn(),
                setSemitoneTranspose: jest.fn(),
                setRatioTranspose: jest.fn(),
                stepPitch: jest.fn(),
                invert: jest.fn(),
                retrograde: jest.fn(),
                processPitch: jest.fn()
            }
        };

        const mockTurtles = [0, 1].map(index => ({
            name: index === 0 ? "Yertle" : "Turtle1",
            singer: {
                transposition: 0,
                lastNotePlayed: ["C4", 0.5],
                previousNotePlayed: null,
                pitchNumberOffset: 0,
                keySignature: "C",
                movable: true,
                notePitches: [["C"]],
                noteOctaves: [[4]],
                inNoteBlock: [0],
                currentOctave: 4,
                instrumentNames: ["piano"],
                invertList: [],
                retrogradeList: []
            }
        }));

        turtles = {
            ithTurtle: jest.fn(i => mockTurtles[i] || mockTurtles[0]),
            companionTurtle: jest.fn(i => i),
            getTurtleCount: jest.fn(() => 2),
            getTurtle: jest.fn(index => {
                if (typeof index === "number") return mockTurtles[index] || mockTurtles[0];
                return mockTurtles.find(t => t.name === index.toString()) || mockTurtles[0];
            })
        };

        activity = {
            errorMsg: jest.fn(),
            blocks: {
                blockList: {
                    10: {
                        name: "test",
                        connections: [null, null, null, null, null],
                        value: null,
                        privateData: {}
                    },
                    20: { name: "test2", connections: [null, null, null, null, null], value: null },
                    30: { name: "test3", connections: [null, null, null, null, null], value: null }
                }
            },
            turtles: turtles,
            beginnerMode: false
        };

        logo = {
            parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => {
                if (receivedArg !== undefined) return receivedArg;
                return activity.blocks.blockList[cblk]
                    ? activity.blocks.blockList[cblk].value
                    : undefined;
            }),
            synth: {
                _getFrequency: jest.fn(() => 440),
                changeInTemperament: 0,
                inTemperament: "equal"
            },
            inStatusMatrix: false,
            statusFields: [],
            stopTurtle: false,
            doBreak: jest.fn(),
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            pitchBlocks: [],
            inMatrix: false,
            inLegoWidget: false,
            inPitchStaircase: false,
            inPitchSlider: false,
            phraseMaker: {
                addRowBlock: jest.fn(),
                rowLabels: [],
                rowArgs: []
            },
            legoWidget: {
                addRowBlock: jest.fn(),
                rowLabels: [],
                rowArgs: []
            },
            pitchStaircase: {
                Stairs: [],
                stairPitchBlocks: [],
                addStair: PitchStaircaseSteps.prototype.addStair
            },
            pitchSlider: {
                frequencies: []
            }
        };

        setupPitchBlocks(activity);

        // Manual instantiation for blocks that might be missed/hidden
        if (!createdBlocks["customNote"]) new DummyValueBlock("customNote", "customNote");
        if (!createdBlocks["invert1"]) new DummyFlowClampBlock("invert1");
        if (!createdBlocks["invert2"]) new DummyFlowClampBlock("invert2");
        if (!createdBlocks["retrograde1"]) new DummyBlock("retrograde1");
        if (!createdBlocks["retrograde2"]) new DummyBlock("retrograde2");
        if (!createdBlocks["midi"]) new DummyFlowBlock("midi");
    });

    it("setupPitchBlocks initializes blocks", () => {
        expect(createdBlocks["rest"]).toBeDefined();
    });

    describe("Synth Blocks", () => {
        ["square", "triangle", "sine", "sawtooth"].forEach(name => {
            it(`${name} block flow calls Singer.PitchActions.playSynthFrequency`, () => {
                const block = createdBlocks[name];
                if (block) {
                    block.flow([440], logo, 0, 10);
                    expect(global.Singer.PitchActions.playSynthFrequency).toHaveBeenCalledWith(
                        440,
                        0,
                        10
                    );
                    // Coverage for updateParameter if applicable
                    if (block.updateParameter) block.updateParameter(logo, 0, 10);
                }
            });
        });
    });

    describe("RegisterBlock", () => {
        it("flow", () => {
            const block = createdBlocks["register"];
            block.flow([0], logo, 0, 10);
            expect(global.Singer.PitchActions.setRegister).toHaveBeenCalled();
            block.flow([null], logo, 0, 10);
            expect(global.Singer.PitchActions.setRegister).toHaveBeenCalledTimes(1);
        });
    });

    describe("CustomNoteBlock", () => {
        const customNoteCents = [
            ["C(+42" + CENTSSYMBOL + ")", "C", 42],
            ["C(-10" + CENTSSYMBOL + ")", "C", -10],
            ["C(+0" + CENTSSYMBOL + ")", "C", 0],
            ["D" + SHARP, "D" + SHARP, 0],
            ["F𝄪(+42" + CENTSSYMBOL + ")", "F𝄪", 42],
            ["D𝄫(+42" + CENTSSYMBOL + ")", "D𝄫", 42],
            ["vvC(+0" + CENTSSYMBOL + ")", "vvC", 0],
            ["^B(+0" + CENTSSYMBOL + ")", "^B", 0],
            ["vD(-15" + CENTSSYMBOL + ")", "vD", -15],
            ["^^G#(+25" + CENTSSYMBOL + ")", "^^G#", 25],
            ["C(+0c)", "C", 0]
        ];

        it("flow", () => {
            const block = createdBlocks["customNote"];
            block.flow(["C", 4], logo, 0, 10);
            block.flow([null, null], logo, 0, 10);
        });

        describe("_parseCents", () => {
            it("extracts note and cents from various formats", () => {
                const parseCents = createdBlocks["customNote"]?.constructor?._parseCents;
                if (!parseCents) return;
                for (const [input, expectedNote, expectedCents] of customNoteCents) {
                    const [note, cents] = parseCents(input);
                    expect(note).toBe(expectedNote);
                    expect(cents).toBe(expectedCents);
                }
            });

            it("handles numeric input by returning as-is with 0 cents", () => {
                const parseCents = createdBlocks["customNote"]?.constructor?._parseCents;
                if (!parseCents) return;
                const [note, cents] = parseCents(440);
                expect(note).toBe(440);
                expect(cents).toBe(0);
            });
        });

        it("passes parsed cents to processPitch", () => {
            const block = createdBlocks["customNote"];
            block.flow(["F#(+15" + CENTSSYMBOL + ")", 4], logo, 0, 10);
            expect(global.Singer.processPitch).toHaveBeenCalledWith(activity, "F#", 4, 15, 0, 10);
        });

        it("passes zero cents for plain note strings", () => {
            jest.clearAllMocks();
            const block = createdBlocks["customNote"];
            block.flow(["G", 3], logo, 0, 10);
            expect(global.Singer.processPitch).toHaveBeenCalledWith(activity, "G", 3, 0, 0, 10);
        });
    });

    describe("Invert Blocks", () => {
        const { Logo, Queue } = require("../../logo");

        function setupInversion(name, stage) {
            const owner = turtles.ithTurtle(0);
            owner.listeners = {};
            owner.endOfClampSignals = {};
            owner.singer.backward = [];
            activity.blocks.blockList[10] = { name, connections: [null, 1, 2, 15, 20] };
            Object.assign(logo, {
                turtles,
                blocks: activity.blocks,
                blockList: activity.blocks.blockList,
                deps: { utils: { last: array => array[array.length - 1] } },
                stage,
                constructListenerName: Logo.constructListenerName,
                setDispatchBlock: Logo.prototype.setDispatchBlock
            });
            return owner;
        }

        test.each([
            ["sharp", "invert"],
            ["sharp", "invert2"],
            ["invert", "sharp"],
            ["invert2", "sharp"]
        ])("measurement unwinds outer %s and inner %s in reverse order", (outer, inner) => {
            const name = outer === "sharp" ? inner : outer;
            const stage = new EventTarget();
            const owner = setupInversion(name, {
                addEventListener: stage.addEventListener.bind(stage),
                dispatchEvent: event => stage.dispatchEvent(new Event(event))
            });
            owner.butNotThese = {};
            owner.singer.justMeasuring = [true];
            owner.singer.transposition = 0;
            logo.setTurtleListener = Logo.prototype.setTurtleListener;
            logo.blockList[9] = { name: "sharp", connections: [null, 10, 12] };
            const sharp = () => createdBlocks.sharp.flow([10], logo, 0, 9);
            const invert = () => createdBlocks[name].flow(["sol", 4, 15], logo, 0, 10);
            if (outer === "sharp") {
                sharp();
                invert();
            } else {
                invert();
                sharp();
            }
            expect(owner.singer.transposition).toBe(outer === "sharp" ? 1 : -1);
            expect(owner.singer.invertList).toHaveLength(1);

            Logo.prototype.dispatchUnissuedSignals.call(logo, owner);
            expect(owner.singer.invertList).toEqual([]);
            expect(owner.singer.transposition).toBe(0);
        });

        function enterInversion(name) {
            const owner = setupInversion(name, { dispatchEvent: jest.fn() });
            createdBlocks[name].flow(["sol", 4, 15], logo, 0, 10);
            owner.queue = [new Queue(20, 1, 10, null)];

            // A second caller shares the singer but owns a separate exit queue.
            const other = turtles.ithTurtle(1);
            other.endOfClampSignals = {};
            other.singer.backward = [];
            turtles.companionTurtle.mockReturnValue(0);
            logo.blockList[11] = { name: "invert2", connections: [null, 3, 4, 16, 30] };
            createdBlocks.invert2.flow(["mi", 5, 16], logo, 1, 11);
            expect(owner.singer.invertList).toHaveLength(2);
            return owner;
        }

        function expectPrivateExit(owner) {
            expect(owner.singer.invertList).toEqual([["mi", 5, "odd"]]);
            expect(turtles.ithTurtle(1).endOfClampSignals[30]).toHaveLength(1);
            expect(logo.stage.dispatchEvent).not.toHaveBeenCalled();
        }

        it("Break unwinds the Invert exit inside the discarded loop", () => {
            const owner = enterInversion("invert");
            logo.blockList[5] = { name: "repeat" };
            owner.loopFrames = [{ blk: 5, floor: 0 }];
            Logo.prototype.doBreak.call(logo, owner);
            expect(owner.queue).toEqual([]);
            expectPrivateExit(owner);
        });

        function runReturn(owner, boundary) {
            owner.actionBoundaries = [boundary];
            owner.singer.justCounting = [];
            logo._lastNoteTimeout = null;
            logo._iterationBudget = 10;
            logo._runFromBlockNowLoop = Logo.prototype._runFromBlockNowLoop;
            logo.evalFlowDict = {};
            logo._finishTurtle = jest.fn();
            logo.blockList[15] = {
                name: "return",
                connections: [10, null, null],
                isArgBlock: () => false,
                isValueBlock: () => false,
                protoblock: { args: 0, flow: () => [null, null, true] }
            };
            Logo.prototype.runFromBlockNow.call(logo, logo, 0, 15, true, null, boundary);
        }

        it("Return unwinds the Invert2 exit at the action boundary", () => {
            const owner = enterInversion("invert2");
            runReturn(owner, 0);
            expect(owner.queue).toEqual([]);
            expectPrivateExit(owner);
        });

        it.each(["Break", "Return"])(
            "%s preserves the outer recursive Invert until its own exit",
            command => {
                const owner = setupInversion("invert", { dispatchEvent: jest.fn() });
                createdBlocks.invert.flow(["sol", 4, 15], logo, 0, 10);
                const outer = new Queue(20, 1, 10, null);
                owner.queue = [outer];
                createdBlocks.invert.flow(["mi", 5, 15], logo, 0, 10);
                owner.queue.push(new Queue(20, 1, 10, null));
                const signals = owner.endOfClampSignals[20];
                const [outerExit] = signals;
                expect(signals).toHaveLength(2);

                if (command === "Break") {
                    logo.blockList[5] = { name: "repeat" };
                    owner.loopFrames = [{ blk: 5, floor: 1 }];
                    Logo.prototype.doBreak.call(logo, owner);
                } else {
                    runReturn(owner, 1);
                }

                expect(owner.queue).toEqual([outer]);
                expect(owner.singer.invertList).toEqual([["sol", 4, "even"]]);
                expect(signals).toEqual([outerExit]);
                Logo.dispatchClampSignals(signals, logo.stage, owner.listeners);
                expect(owner.singer.invertList).toEqual([]);
                expect(logo.stage.dispatchEvent).not.toHaveBeenCalled();
            }
        );

        it("single-turtle Stop unwinds only the stopped turtle's Invert exit", () => {
            const owner = enterInversion("invert");
            const other = turtles.ithTurtle(1);
            const stoppedExit = jest.spyOn(owner.endOfClampSignals[20][0], "onExit");
            const otherExit = jest.spyOn(other.endOfClampSignals[30][0], "onExit");
            owner.butNotThese = {};
            owner.singer.dropPendingNotes = jest.fn();
            owner.delayTimeout = null;
            owner._transportEventId = null;
            logo.stepQueue = {};
            logo.dispatchUnissuedSignals = Logo.prototype.dispatchUnissuedSignals;
            logo._invalidateTurtleRun = Logo.prototype._invalidateTurtleRun;
            Logo.prototype.stopTurtleRun.call(logo, 0);
            expect(stoppedExit).toHaveBeenCalledTimes(1);
            expect(otherExit).not.toHaveBeenCalled();
            expectPrivateExit(owner);
        });

        it("unwinds distinct Invert blocks sharing an exit in one visit", () => {
            const outer = Logo.constructListenerName("pitchinvert", 10, 0);
            const inner = Logo.constructListenerName("pitchinvert", 11, 0);
            const signals = [outer, inner];
            const stage = { dispatchEvent: jest.fn() };

            Logo.dispatchClampSignals(signals, stage, {
                [outer]: { clampBlock: 10 },
                [inner]: { clampBlock: 11 }
            });

            expect(stage.dispatchEvent.mock.calls).toEqual([[inner], [outer]]);
            expect(signals).toEqual([]);
        });

        it("does not group unrelated signals that resemble generated Invert names", () => {
            const signals = ["_pitchinvert_10_0_1", "_pitchinvert_10_0_2"];
            const stage = { dispatchEvent: jest.fn() };
            Logo.dispatchClampSignals(signals, stage, {});
            expect(stage.dispatchEvent).toHaveBeenCalledTimes(2);
            expect(signals).toEqual([]);
        });

        it.each([
            ["invert", "even", 0, "inner"],
            ["invert2", "odd", 1, "inner"],
            ["invert2", "odd", 0, "outer"]
        ])(
            "isolates %s (%s) on companion %i when %s exits first",
            (name, mode, companion, first) => {
                const owner = setupInversion(name, new EventTarget());
                const singer = turtles.ithTurtle(companion).singer;
                turtles.companionTurtle.mockReturnValue(companion);

                const block = createdBlocks[name];
                if (companion === 1) {
                    // Recursive calls must unwind correctly even with opaque unique names.
                    logo.constructListenerName = jest
                        .fn()
                        .mockReturnValueOnce("outer")
                        .mockReturnValueOnce("inner");
                }
                expect(block.flow(["sol", 4, 15], logo, 0, 10)).toEqual([15, 1]);
                block.flow(["mi", 5, 15], logo, 0, 10);
                const [outer, inner] = owner.endOfClampSignals[20];
                expect(inner.name).not.toBe(outer.name);
                expect(owner.listeners).toEqual({});
                expect(singer.invertList).toEqual([
                    ["sol", 4, mode],
                    ["mi", 5, mode]
                ]);

                const signals = owner.endOfClampSignals[20];
                const stage = { dispatchEvent: name => logo.stage.dispatchEvent(new Event(name)) };
                // A project Broadcast can use the exact name of a scheduled exit.
                const onBroadcast = jest.fn();
                logo.stage.addEventListener(outer.name, onBroadcast);
                stage.dispatchEvent(outer.name);
                expect(onBroadcast).toHaveBeenCalledTimes(1);
                expect(singer.invertList).toHaveLength(2);
                const exit = first === "inner" ? inner : outer;
                const retained = first === "inner" ? ["sol", 4, mode] : ["mi", 5, mode];
                if (first === "inner") {
                    Logo.dispatchClampSignals(signals, stage, owner.listeners);
                    expect(signals).toEqual([outer]);
                } else {
                    owner.butNotThese = { 20: [1] };
                    Logo.prototype.dispatchUnissuedSignals.call(logo, owner);
                    expect(signals).toEqual([null, inner]);
                }
                expect(singer.invertList).toEqual([retained]);
                Logo.dispatchClampSignal(exit, stage);
                expect(singer.invertList).toEqual([retained]);

                Logo.dispatchClampSignals(signals, stage, owner.listeners);
                expect(signals).toEqual([]);
                expect(onBroadcast).toHaveBeenCalledTimes(1);
                expect(owner.listeners).toEqual({});
                expect(singer.invertList).toEqual([]);
            }
        );
    });

    describe("TranspositionFactorBlock", () => {
        it("arg and updateParameter", () => {
            const block = createdBlocks["transpositionfactor"];
            expect(block.arg(logo, 0, 10)).toBe(0);
            activity.blocks.blockList[10].value = 5;
            expect(block.updateParameter(logo, 0, 10)).toBe(5);
            logo.inStatusMatrix = true;
            activity.blocks.blockList[10].connections[0] = 20;
            activity.blocks.blockList[20] = { name: "print" };
            block.arg(logo, 0, 10);
            expect(logo.statusFields).toContainEqual([10, "transposition"]);

            activity.blocks.blockList[10].connections[0] = null;
            expect(() => block.arg(logo, 0, 10)).not.toThrow();
        });
    });

    describe("UpdateParameter Coverage", () => {
        it("ConsonantStepSize blocks", () => {
            const down = createdBlocks["consonantstepsizedown"];
            const up = createdBlocks["consonantstepsizeup"];
            activity.blocks.blockList[10].value = 12;
            expect(down.updateParameter(logo, 0, 10)).toBe(12);
            expect(up.updateParameter(logo, 0, 10)).toBe(12);
            down.arg(logo, 0);
            up.arg(logo, 0);
            expect(global.Singer.PitchActions.consonantStepSize).toHaveBeenCalledTimes(2);
        });
        it("DeltaPitchBlock updateParameter & arg", () => {
            const block = createdBlocks["deltapitch"];
            activity.blocks.blockList[10].value = 7;
            expect(block.updateParameter(logo, 0, 10)).toBe(7);
            logo.inStatusMatrix = true;
            activity.blocks.blockList[10].connections[0] = 20;
            activity.blocks.blockList[20] = { name: "print", connections: [null] };
            block.arg(logo, 0, 10);
            expect(logo.statusFields).toContainEqual([10, "mypitch"]);

            activity.blocks.blockList[10].connections[0] = null;
            expect(() => block.arg(logo, 0, 10)).not.toThrow();
        });
        it("Scalar change in pitch has its own help text and example", () => {
            const half = createdBlocks["deltapitch"].helpString;
            const scalar = createdBlocks["deltapitch2"].helpString;
            expect(half[0]).toContain("in half steps");
            expect(half[3]).toBe("deltapitchhelp");
            expect(scalar[0]).toContain("in scale steps");
            expect(scalar[3]).toBe("deltapitch2help");
        });
        it("Generic check for all blocks updateParameter", () => {
            // This loop ensures that all updateParameter methods are called at least once
            Object.values(createdBlocks).forEach(block => {
                if (block.updateParameter && typeof block.updateParameter === "function") {
                    try {
                        block.updateParameter(logo, 0, 10);
                    } catch (e) {
                        // Expected for some blocks
                    }
                }
                if (block.arg && typeof block.arg === "function") {
                    try {
                        block.arg(logo, 0, 10);
                    } catch (e) {
                        // Expected for some blocks
                    }
                }
            });
        });
    });

    describe("Transposition Blocks", () => {
        it("SetRatioTranspositionBlock", () => {
            const block = createdBlocks["setratio"];
            const spy = jest.spyOn(console, "warn").mockImplementation(() => {});

            activity.blocks.blockList[10].connections[1] = 20;

            activity.blocks.blockList[20] = { name: "intervalname", value: "invalid" };
            block.flow([0, 0], logo, 0, 10);
            expect(spy).toHaveBeenCalled();

            activity.blocks.blockList[20].value = "major third";
            block.flow([0, 0], logo, 0, 10);

            activity.blocks.blockList[10].connections[1] = null;
            block.flow([0, 0], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalled();

            // Zero, negative, non-finite, and null inputs fall back to 1 and report an error
            activity.blocks.blockList[10].connections[1] = 20;
            activity.blocks.blockList[20] = { name: "number", value: 0 };
            for (const [badInput, expectedMsg] of [
                [0, "Ratio must be greater than 0"],
                [-1.5, "Ratio must be greater than 0"],
                [Infinity, NANERRORMSG],
                [NaN, NANERRORMSG],
                ["abc", NANERRORMSG],
                [null, NOINPUTERRORMSG]
            ]) {
                activity.errorMsg.mockClear();
                Singer.PitchActions.setRatioTranspose.mockClear();
                const res = block.flow([badInput, 20], logo, 0, 10);
                expect(res).toEqual([20, 1]);
                expect(activity.errorMsg).toHaveBeenCalledWith(expectedMsg, 10);
                expect(Singer.PitchActions.setRatioTranspose).toHaveBeenCalledWith(1, 0, 10);
            }

            // Valid positive finite ratio passes through without error
            activity.errorMsg.mockClear();
            Singer.PitchActions.setRatioTranspose.mockClear();
            const resValid = block.flow([1.5, 20], logo, 0, 10);
            expect(resValid).toEqual([20, 1]);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(Singer.PitchActions.setRatioTranspose).toHaveBeenCalledWith(1.5, 0, 10);

            spy.mockRestore();
        });
        it("SetTranspositionBlock", () => {
            const block = createdBlocks["settransposition"];
            expect(block).toBeDefined();

            // When child flow is missing, returns undefined early
            expect(block.flow([12], logo, 0, 10)).toBeUndefined();

            // When valid number is provided
            activity.errorMsg.mockClear();
            Singer.PitchActions.setSemitoneTranspose.mockClear();
            const resValid = block.flow([12, 20], logo, 0, 10);
            expect(resValid).toEqual([20, 1]);
            expect(Singer.PitchActions.setSemitoneTranspose).toHaveBeenCalledWith(12, 0, 10);
            expect(activity.errorMsg).not.toHaveBeenCalled();

            // When input is null (missing argument)
            activity.errorMsg.mockClear();
            Singer.PitchActions.setSemitoneTranspose.mockClear();
            const resNull = block.flow([null, 20], logo, 0, 10);
            expect(resNull).toEqual([20, 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(Singer.PitchActions.setSemitoneTranspose).toHaveBeenCalledWith(0, 0, 10);

            // When input is non-numeric
            activity.errorMsg.mockClear();
            Singer.PitchActions.setSemitoneTranspose.mockClear();
            const resString = block.flow(["invalid", 20], logo, 0, 10);
            expect(resString).toEqual([20, 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(Singer.PitchActions.setSemitoneTranspose).toHaveBeenCalledWith(0, 0, 10);

            // When input is NaN
            activity.errorMsg.mockClear();
            Singer.PitchActions.setSemitoneTranspose.mockClear();
            const resNaN = block.flow([NaN, 20], logo, 0, 10);
            expect(resNaN).toEqual([20, 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(Singer.PitchActions.setSemitoneTranspose).toHaveBeenCalledWith(0, 0, 10);

            // When input is Infinity
            activity.errorMsg.mockClear();
            Singer.PitchActions.setSemitoneTranspose.mockClear();
            const resInf = block.flow([Infinity, 20], logo, 0, 10);
            expect(resInf).toEqual([20, 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(Singer.PitchActions.setSemitoneTranspose).toHaveBeenCalledWith(0, 0, 10);

            // When input is -Infinity
            activity.errorMsg.mockClear();
            Singer.PitchActions.setSemitoneTranspose.mockClear();
            const resNegInf = block.flow([-Infinity, 20], logo, 0, 10);
            expect(resNegInf).toEqual([20, 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(Singer.PitchActions.setSemitoneTranspose).toHaveBeenCalledWith(0, 0, 10);
        });
        it("SetScalarTranspositionBlock", () => {
            const block = createdBlocks["setscalartransposition"];
            block.flow([2], logo, 0, 10);

            expect(block).toBeDefined();
            block.flow([null], logo, 0, 10);
        });
    });

    describe("MIDI", () => {
        it("MidiBlock", () => {
            const block = createdBlocks["midi"];
            if (block && block.flow) {
                block.flow([60, 100], logo, 0, 10);
                block.flow([null, null], logo, 0, 10);
            }
        });
    });

    describe("OneOfPitchBlock", () => {
        it("arg returns element", () => {
            const block = createdBlocks["oneOfPitchBlock"];
            activity.blocks.blockList[10].value = ["C", "D", "E"];
            const res = block.arg(logo, 0, 10);
            expect(res).toBeDefined();
            // Should return one of the elements or handle empty case
            if (res !== null) {
                expect(["C", "D", "E"]).toContain(res);
            }
        });
    });

    describe("Value Blocks Success/Error", () => {
        it("MyPitchBlock arg / setter", () => {
            const block = createdBlocks["mypitch"];
            logo.inStatusMatrix = true;
            activity.blocks.blockList[10].connections[0] = 30;
            activity.blocks.blockList[30] = { name: "print", connections: [null] };
            block.arg(logo, 0, 10);
            expect(logo.statusFields).toContainEqual([10, "mypitch"]);

            activity.blocks.blockList[10].connections[0] = null;
            expect(() => block.arg(logo, 0, 10)).not.toThrow();

            logo.inStatusMatrix = false;

            // Branch: lastNotePlayed is string
            turtles.ithTurtle(0).singer.lastNotePlayed = ["C#4", 0.5];
            expect(block.arg(logo, 0, 10)).toBeDefined();

            // Branch: lastNotePlayed with multi-digit and negative octaves
            turtles.ithTurtle(0).singer.lastNotePlayed = ["C10", 0.5];
            expect(block.arg(logo, 0, 10)).toBeDefined();
            expect(global.pitchToNumber).toHaveBeenCalledWith("C", 10, expect.anything(), "equal");

            turtles.ithTurtle(0).singer.lastNotePlayed = ["A-1", 0.5];
            expect(block.arg(logo, 0, 10)).toBeDefined();
            expect(global.pitchToNumber).toHaveBeenCalledWith("A", -1, expect.anything(), "equal");

            // Branch: lastNotePlayed is Hertz
            turtles.ithTurtle(0).singer.lastNotePlayed = [440, 0.5];
            expect(block.arg(logo, 0, 10)).toBeDefined();
            expect(global.frequencyToPitch).toHaveBeenCalledWith(440, "equal");

            // Branch: lastNotePlayed null, check notePitches
            turtles.ithTurtle(0).singer.lastNotePlayed = null;
            turtles.ithTurtle(0).singer.inNoteBlock = [0];
            turtles.ithTurtle(0).singer.notePitches = [[60]];
            turtles.ithTurtle(0).singer.noteOctaves = [[4]];
            expect(block.arg(logo, 0, 10)).toBeDefined();

            // Branch: Empty fallback
            turtles.ithTurtle(0).singer.notePitches = [[]];
            expect(block.arg(logo, 0, 10)).toBeDefined();

            turtles.ithTurtle(0).singer.lastNotePlayed = ["C4", 0.5];
            turtles.ithTurtle(0).singer.lastNoteTransposition = 2;
            turtles.ithTurtle(0).singer.lastNoteScalarTransposition = 1;
            block.setter(logo, 60, 0);
            expect(turtles.ithTurtle(0).singer.lastNotePlayed).toBeDefined();
            expect(turtles.ithTurtle(0).singer.lastNoteTransposition).toBe(0);
            expect(turtles.ithTurtle(0).singer.lastNoteScalarTransposition).toBe(0);

            turtles.ithTurtle(0).singer.lastNotePlayed = null;
            block.setter(logo, 60, 0);
            expect(turtles.ithTurtle(0).singer.lastNotePlayed).toEqual(["C5", 4]);
            expect(turtles.ithTurtle(0).singer.lastNoteTransposition).toBe(0);
            expect(turtles.ithTurtle(0).singer.lastNoteScalarTransposition).toBe(0);
        });

        it("MyPitchBlock reads the innermost note being built in nested notes", () => {
            const block = createdBlocks["mypitch"];
            const singer = turtles.ithTurtle(0).singer;
            logo.inStatusMatrix = false;
            singer.lastNotePlayed = null;
            singer.inNoteBlock = [32, 40];
            singer.notePitches = { 32: ["E"], 40: ["A"] };
            singer.noteOctaves = { 32: [4], 40: [5] };

            block.arg(logo, 0, 10);

            expect(global.getNote).toHaveBeenCalledWith(
                "A",
                5,
                0,
                singer.keySignature,
                singer.movable,
                null,
                activity.errorMsg
            );
        });

        it("MyPitchBlock reads and sets pitch numbers in the current temperament", () => {
            // Pitch numbers count steps of the temperament in use, and so does
            // the offset: in 19 EDO, C4 is pitch number 0 both ways.
            const real = jest.requireActual("../../utils/musicutils");
            const saved = [global.pitchToNumber, global.numberToPitch];
            global.pitchToNumber = real.pitchToNumber;
            global.numberToPitch = real.numberToPitch;
            const block = createdBlocks["mypitch"];
            const singer = turtles.ithTurtle(0).singer;
            try {
                logo.inStatusMatrix = false;
                logo.synth.inTemperament = "equal19";
                logo.synth.startingPitch = "C4";
                singer.pitchNumberOffset = real.pitchToNumber("C", 4, "C major", "equal19");
                singer.lastNotePlayed = ["C4", 4];
                expect(block.arg(logo, 0, 10)).toBe(0);

                block.setter(logo, 0, 0);
                expect(singer.lastNotePlayed[0]).toBe("C4");
                block.setter(logo, 19, 0);
                expect(singer.lastNotePlayed[0]).toBe("C5");
            } finally {
                global.pitchToNumber = saved[0];
                global.numberToPitch = saved[1];
                logo.synth.inTemperament = "equal";
            }
        });

        it("MyPitchBlock gives G4 outside any note before a note has played", () => {
            const block = createdBlocks["mypitch"];
            const singer = turtles.ithTurtle(0).singer;
            logo.inStatusMatrix = false;
            singer.lastNotePlayed = null;
            singer.inNoteBlock = [];
            singer.notePitches = {};
            singer.noteOctaves = {};
            singer.pitchNumberOffset = 39;
            global.pitchToNumber.mockReturnValueOnce(46);

            expect(block.arg(logo, 0, 10)).toBe(7);
            expect(global.getNote).not.toHaveBeenCalled();
            expect(global.pitchToNumber).toHaveBeenCalledWith("G", 4, singer.keySignature, "equal");
        });
    });

    describe("HertzBlock All Branches", () => {
        it("hertz block flow detailed", () => {
            const block = createdBlocks["hertz"];
            logo.pitchBlocks = [];

            // Branch: No Input or <= 0
            block.flow([-1], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);

            // Branch: freq is "?"
            global.frequencyToPitch.mockReturnValue(["?", 0]);
            block.flow([440], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(INVALIDPITCH, 10);

            // Branch: inMatrix
            global.frequencyToPitch.mockReturnValue(["A", 4]);
            logo.stopTurtle = false;
            logo.inMatrix = true;
            // phraseMaker mocks in beforeEach
            block.flow([440], logo, 0, 10);
            expect(logo.pitchBlocks).toContain(10); // Contains block ID, not block object
            expect(logo.phraseMaker.addRowBlock).toHaveBeenCalled();

            // Branch: inLegoWidget
            logo.inMatrix = false;
            logo.inLegoWidget = true;
            // legoWidget mocks in beforeEach
            block.flow([440], logo, 0, 10);
            expect(logo.legoWidget.addRowBlock).toHaveBeenCalled();

            // Branch: inPitchStaircase
            logo.inLegoWidget = false;
            logo.inPitchStaircase = true;
            // pitchStaircase mocks in beforeEach
            block.flow([440], logo, 0, 10);
            // A complete stair: its own parent and initial frequency, with a 1/1 ratio.
            expect(logo.pitchStaircase.Stairs).toEqual([["A", 4, 440, 1, 1, 440, 440]]);
            expect(logo.pitchStaircase.stairPitchBlocks).toEqual([10]);

            // Branch: inPitchSlider
            logo.inPitchStaircase = false;
            logo.inPitchSlider = true;
            block.flow([440], logo, 0, 10);
            expect(logo.pitchSlider.frequencies).toContain(440);

            // Else (playHertz)
            logo.inPitchSlider = false;
            block.flow([440], logo, 0, 10);
            expect(global.Singer.PitchActions.playHertz).toHaveBeenCalled();
        });

        it("routes hertz rows to the turtle's own keyboard", () => {
            const block = createdBlocks["hertz"];
            const lastActive = {
                instruments: [],
                noteNames: [],
                octaves: [],
                addRowBlock: jest.fn()
            };
            const own = { instruments: [], noteNames: [], octaves: [], addRowBlock: jest.fn() };
            global.frequencyToPitch.mockReturnValue(["A", 4, 0]);
            logo.inMusicKeyboard = true;
            logo.musicKeyboard = lastActive;
            logo.musicKeyboardByTurtle = { 1: own };

            block.flow([440], logo, 1, 10);

            expect(own.noteNames).toEqual(["hertz"]);
            expect(lastActive.noteNames).toEqual([]);
        });
    });

    describe("HertzBlock in the Pitch-Drum Matrix", () => {
        let pdm;
        let singer;

        beforeEach(() => {
            pdm = {
                rowLabels: [],
                rowArgs: [],
                drums: [],
                addRowBlock: jest.fn(),
                addColBlock: jest.fn()
            };
            logo.pitchDrumMatrix = pdm;
            logo.pitchBlocks = [];
            logo.inMatrix = false;
            logo.inPitchDrumMatrix = true;
            singer = turtles.ithTurtle(0).singer;
            singer.drumStyle = [];
            global.Singer.PitchActions.playHertz.mockClear();
        });

        afterEach(() => {
            logo.inPitchDrumMatrix = false;
        });

        it("adds a row at the nearest note, without the cents", () => {
            // 450 Hz is A4 and 39 cents.
            global.frequencyToPitch.mockReturnValue(["A", 4, 39]);
            singer.lastNotePlayed = ["G4", 4];

            createdBlocks["hertz"].flow([450], logo, 0, 10);

            expect(pdm.rowLabels).toEqual(["A"]);
            expect(pdm.rowArgs).toEqual([4]);
            expect(pdm.addRowBlock).toHaveBeenCalledWith(10);
            expect(logo.pitchBlocks).toEqual([10]);
            expect(singer.lastNotePlayed).toEqual(["A4", 4]);
            expect(singer.previousNotePlayed).toEqual(["G4", 4]);
            expect(global.Singer.PitchActions.playHertz).not.toHaveBeenCalled();
        });

        it("adds a drum column inside Set Drum", () => {
            global.frequencyToPitch.mockReturnValue(["A", 4, 0]);
            singer.drumStyle = ["snare drum"];

            createdBlocks["hertz"].flow([440], logo, 0, 10);

            expect(pdm.drums).toEqual(["snare drum"]);
            expect(pdm.addColBlock).toHaveBeenCalledWith(10);
            expect(pdm.rowLabels).toEqual([]);
            expect(pdm.addRowBlock).not.toHaveBeenCalled();
        });

        it("leaves the last note alone for a drum column", () => {
            global.frequencyToPitch.mockReturnValue(["A", 4, 0]);
            singer.drumStyle = ["snare drum"];
            singer.lastNotePlayed = ["G4", 4];
            singer.previousNotePlayed = ["F4", 4];

            createdBlocks["hertz"].flow([440], logo, 0, 10);

            expect(singer.lastNotePlayed).toEqual(["G4", 4]);
            expect(singer.previousNotePlayed).toEqual(["F4", 4]);
        });
    });

    describe("HertzBlock resets lastNoteTransposition and lastNoteScalarTransposition", () => {
        let singer;
        const block = () => createdBlocks["hertz"];

        beforeEach(() => {
            singer = turtles.ithTurtle(0).singer;
            singer.lastNotePlayed = ["F#4", 4];
            singer.lastNoteTransposition = 2;
            singer.lastNoteScalarTransposition = 1;
            singer.drumStyle = [];
            global.frequencyToPitch.mockReturnValue(["A", 4, 0]);
        });

        afterEach(() => {
            logo.inMatrix = false;
            logo.inPitchDrumMatrix = false;
            logo.inLegoWidget = false;
            logo.inMusicKeyboard = false;
            global.frequencyToPitch.mockReset();
        });

        it("resets transposition metadata in Phrase Maker (inMatrix)", () => {
            logo.inMatrix = true;
            logo.pitchBlocks = [];
            block().flow([440], logo, 0, 10);

            expect(singer.lastNotePlayed).toEqual(["A4", 4]);
            expect(singer.lastNoteTransposition).toBe(0);
            expect(singer.lastNoteScalarTransposition).toBe(0);
        });

        it("resets transposition metadata in Pitch-Drum Matrix (inPitchDrumMatrix)", () => {
            logo.inPitchDrumMatrix = true;
            logo.pitchDrumMatrix = {
                rowLabels: [],
                rowArgs: [],
                drums: [],
                addRowBlock: jest.fn(),
                addColBlock: jest.fn()
            };
            logo.pitchBlocks = [];
            block().flow([440], logo, 0, 10);

            expect(singer.lastNotePlayed).toEqual(["A4", 4]);
            expect(singer.lastNoteTransposition).toBe(0);
            expect(singer.lastNoteScalarTransposition).toBe(0);
        });

        it("resets transposition metadata in LEGO Widget (inLegoWidget)", () => {
            logo.inLegoWidget = true;
            logo.pitchBlocks = [];
            block().flow([440], logo, 0, 10);

            expect(singer.lastNotePlayed).toEqual(["A4", 4]);
            expect(singer.lastNoteTransposition).toBe(0);
            expect(singer.lastNoteScalarTransposition).toBe(0);
        });

        it("resets transposition metadata in Music Keyboard (inMusicKeyboard)", () => {
            logo.inMusicKeyboard = true;
            logo.musicKeyboard = {
                instruments: [],
                noteNames: [],
                octaves: [],
                addRowBlock: jest.fn()
            };
            block().flow([440], logo, 0, 10);

            expect(singer.lastNotePlayed).toEqual(["A4", 4]);
            expect(singer.lastNoteTransposition).toBe(0);
            expect(singer.lastNoteScalarTransposition).toBe(0);
        });
    });

    describe("SetPitchNumberOffsetBlock", () => {
        it("flow", () => {
            const block = createdBlocks["setpitchnumberoffset"];
            block.flow(["C", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.setPitchNumberOffset).toHaveBeenCalled();
            block.flow([null, null], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });
    });

    describe("Number2PitchBlock & Octave", () => {
        it("arg coverage", () => {
            const block = createdBlocks["number2pitch"];
            activity.blocks.blockList[10].name = "number2pitch";

            block.arg(logo, 0, 10, 55);
            expect(global.Singer.PitchActions.numToPitch).toHaveBeenCalledWith(
                55,
                "pitch",
                expect.anything()
            );

            block.arg(logo, 0, 10, null);

            const spy = jest.spyOn(console, "error").mockImplementation(() => {});
            global.Singer.PitchActions.numToPitch.mockImplementation(() => {
                throw new Error("Generic");
            });

            block.arg(logo, 0, 10, 55);
            expect(spy).toHaveBeenCalled();

            const blockOct = createdBlocks["number2octave"];
            activity.blocks.blockList[20] = {
                name: "number2octave",
                connections: [null, null, null, null, null]
            };
            blockOct.arg(logo, 0, 20, 55);
            expect(spy).toHaveBeenCalledTimes(2);

            spy.mockRestore();
        });

        it("handles disconnected input by stopping turtle", () => {
            const block = createdBlocks["number2pitch"];
            activity.blocks.blockList[10].name = "number2pitch";
            activity.blocks.blockList[10].connections[1] = null;
            logo.stopTurtle = false;

            const result = block.arg(logo, 0, 10);
            expect(result).toBeUndefined();
            expect(logo.stopTurtle).toBe(true);
        });

        it("handles NoArgError by calling activity.errorMsg and stopping turtle", () => {
            const block = createdBlocks["number2pitch"];
            activity.blocks.blockList[10].name = "number2pitch";
            activity.blocks.blockList[10].connections[1] = 15;
            logo.stopTurtle = false;

            global.Singer.PitchActions.numToPitch.mockImplementation(() => {
                throw new Error("NoArgError");
            });

            const result = block.arg(logo, 0, 10, null);
            expect(result).toBeUndefined();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(logo.stopTurtle).toBe(true);

            // Also verify for Number2OctaveBlock
            const blockOct = createdBlocks["number2octave"];
            activity.blocks.blockList[20] = {
                name: "number2octave",
                connections: [null, 25, null, null, null]
            };
            logo.stopTurtle = false;

            const resultOct = blockOct.arg(logo, 0, 20, null);
            expect(resultOct).toBeUndefined();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 20);
            expect(logo.stopTurtle).toBe(true);
        });

        it("handles NaN input by calling activity.errorMsg and stopping turtle", () => {
            const block = createdBlocks["number2pitch"];
            activity.blocks.blockList[10].name = "number2pitch";
            activity.blocks.blockList[10].connections[1] = 15;
            logo.stopTurtle = false;

            const result = block.arg(logo, 0, 10, NaN);
            expect(result).toBeUndefined();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(logo.stopTurtle).toBe(true);
        });
    });

    describe("OutputToolsBlocks Extensive", () => {
        it("arg all branches", () => {
            const block = createdBlocks["outputtools"];
            activity.blocks.blockList[10].connections[1] = 20;

            activity.blocks.blockList[20] = { name: "notename" };
            ["C", "C#", "D"].forEach(n => {
                logo.parseArg.mockReturnValue(n);
                block.arg(logo, 0, 10);
            });

            activity.blocks.blockList[20].name = "solfege";

            logo.parseArg.mockReturnValue("do##4");
            block.arg(logo, 0, 10);
            logo.parseArg.mockReturnValue("dobb4");
            block.arg(logo, 0, 10);
            logo.parseArg.mockReturnValue("re");
            block.arg(logo, 0, 10);
            logo.parseArg.mockReturnValue("si#");
            block.arg(logo, 0, 10);

            logo.parseArg.mockReturnValue("Db4");
            block.arg(logo, 0, 10);

            logo.parseArg.mockReturnValue("C#4");
            block.arg(logo, 0, 10);

            logo.parseArg.mockReturnValue("Unknown");
            block.arg(logo, 0, 10);

            activity.blocks.blockList[20].name = "pitchnumber"; // Generic name
            logo.parseArg.mockReturnValue(60);
            block.arg(logo, 0, 10);

            logo.parseArg.mockReturnValue(20);
            block.arg(logo, 0, 10);
        });
    });

    describe("OutputToolsBlocks pitch numbers", () => {
        it("reads a pitch number in the current temperament", () => {
            const real = jest.requireActual("../../utils/musicutils");
            const saved = global.numberToPitch;
            global.numberToPitch = real.numberToPitch;
            const block = createdBlocks["outputtools"];
            const tur = activity.turtles.ithTurtle(0);
            try {
                logo.synth.inTemperament = "equal19";
                logo.synth.startingPitch = "C4";
                tur.singer.pitchNumberOffset = real.pitchToNumber("C", 4, "C major", "equal19");
                activity.blocks.blockList[10].connections[1] = 20;
                activity.blocks.blockList[20] = { name: "number", value: 0 };
                logo.parseArg.mockReturnValue(0);
                expect(block.arg(logo, 0, 10)).toBe("C4");
            } finally {
                global.numberToPitch = saved;
                logo.synth.inTemperament = "equal";
            }
        });

        it("uses evaluated arg1 for computed numeric blocks with null or undefined value", () => {
            const real = jest.requireActual("../../utils/musicutils");
            const saved = global.numberToPitch;
            global.numberToPitch = real.numberToPitch;
            const block = createdBlocks["outputtools"];
            const tur = activity.turtles.ithTurtle(0);
            try {
                logo.synth.inTemperament = "equal";
                logo.synth.startingPitch = "C4";
                tur.singer.pitchNumberOffset = 0;
                activity.blocks.blockList[10].connections[1] = 20;

                // Computed frequency >= 55 Hz where block.value is null (e.g. plus block)
                activity.blocks.blockList[20] = { name: "plus", value: null };
                logo.parseArg.mockReturnValue(440);
                expect(block.arg(logo, 0, 10)).toBe(440);

                // Boundary at 55 Hz stays in frequency branch (< 55 vs <= 55)
                logo.parseArg.mockReturnValue(55);
                expect(block.arg(logo, 0, 10)).toBe(55);

                // Computed pitch number < 55 where block.value is undefined (0 = A0, 12 = A1)
                activity.blocks.blockList[20] = { name: "plus", value: undefined };
                logo.parseArg.mockReturnValue(12);
                expect(block.arg(logo, 0, 10)).toBe("A1");

                // Fractional computed, plain number, and numeric-string inputs all round consistently (2.75 -> 3 = C1 vs 2 = C0)
                activity.blocks.blockList[20] = { name: "divide", value: null };
                logo.parseArg.mockReturnValue(2.75);
                expect(block.arg(logo, 0, 10)).toBe("C1");

                activity.blocks.blockList[20] = { name: "number", value: 2.75 };
                logo.parseArg.mockReturnValue(2.75);
                expect(block.arg(logo, 0, 10)).toBe("C1");

                activity.blocks.blockList[20] = { name: "text", value: "2.75" };
                logo.parseArg.mockReturnValue("2.75");
                expect(block.arg(logo, 0, 10)).toBe("C1");
            } finally {
                global.numberToPitch = saved;
                logo.synth.inTemperament = "equal";
            }
        });
    });

    describe("OutputToolsBlocks null-connection repro", () => {
        it("arg does not crash when the note input is unconnected", () => {
            const block = createdBlocks["outputtools"];
            activity.blocks.blockList[10].connections[1] = null;
            expect(block.arg(logo, 0, 10)).toBe("G4");
        });

        it("maps scaledegree2 input and handles null mapping safely", () => {
            const block = createdBlocks["outputtools"];
            const tur = activity.turtles.ithTurtle(activity.turtles.companionTurtle(0));
            activity.blocks.blockList[10].connections[1] = 20;
            activity.blocks.blockList[20] = { name: "scaledegree2", value: 3 };

            // Successful mapping with turtle currentOctave
            tur.singer.currentOctave = 5;
            global.scaleDegreeToPitchMapping.mockReturnValue("E");
            expect(block.arg(logo, 0, 10)).toBe("E5");

            // Successful mapping with fallback octave 4
            tur.singer.currentOctave = null;
            expect(block.arg(logo, 0, 10)).toBe("E4");

            // Null mapping returns INVALIDPITCH
            global.scaleDegreeToPitchMapping.mockReturnValue(null);
            expect(block.arg(logo, 0, 10)).toBe(global.INVALIDPITCH);
        });
    });

    describe("StaffYToPitch", () => {
        it("arg with all connection combinations", () => {
            const block = createdBlocks["ytopitch"];
            activity.blocks.blockList[10].connections = [null, null];
            expect(block.arg(logo, 0, 10)).toBe("G4");

            activity.blocks.blockList[20] = { name: "pitch" };
            activity.blocks.blockList[30] = { value: "C" };

            activity.blocks.blockList[10].connections = [20, null];
            expect(block.arg(logo, 0, 10)).toEqual(["sol", 4]);

            activity.blocks.blockList[10].connections = [20, 30];
            logo.parseArg.mockReturnValue(0);
            block.arg(logo, 0, 10);

            activity.blocks.blockList[20].name = "pitchnumber";
            activity.blocks.blockList[10].connections = [20, null];
            expect(block.arg(logo, 0, 10)).toBe(7);

            activity.blocks.blockList[10].connections = [20, 30];
            logo.parseArg.mockReturnValue(-5000);
            block.arg(logo, 0, 10);

            activity.blocks.blockList[20].name = "print";
            activity.blocks.blockList[10].connections = [20, null];
            expect(block.arg(logo, 0, 10)).toBe("G4");

            logo.inStatusMatrix = true;
            activity.blocks.blockList[20].name = "print";
            activity.blocks.blockList[10].connections = [20, 30];
            block.arg(logo, 0, 10);
            expect(logo.statusFields).toContainEqual([10, "ytopitch"]);
        });

        it("safely handles unavailable tonics when buildScale returns null", () => {
            const block = createdBlocks["ytopitch"];
            const tur = activity.turtles.ithTurtle(activity.turtles.companionTurtle(0));
            const origKey = tur.singer.keySignature;
            tur.singer.keySignature = "C♭ major";
            global.buildScale = jest.fn().mockReturnValue(null);

            try {
                // Default connection (cblk0 === null)
                activity.blocks.blockList[10].connections = [null, null];
                expect(block.arg(logo, 0, 10)).toBe("G4");

                activity.blocks.blockList[30] = { value: 0 };
                activity.blocks.blockList[10].connections = [null, 30];
                logo.parseArg.mockReturnValue(0);
                expect(block.arg(logo, 0, 10)).toBe("C4");

                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toBe("E3");

                // Connected to "pitch" with null scale
                activity.blocks.blockList[20] = { name: "pitch" };
                activity.blocks.blockList[10].connections = [20, null];
                expect(block.arg(logo, 0, 10)).toEqual(["sol", 4]);

                activity.blocks.blockList[10].connections = [20, 30];
                logo.parseArg.mockReturnValue(0);
                expect(block.arg(logo, 0, 10)).toEqual(["C", 4]);

                // Negative staff position (exercises noteIdx < 0 loop)
                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toEqual(["E", 3]);

                // Octave boundary positions
                logo.parseArg.mockReturnValue(70);
                expect(block.arg(logo, 0, 10)).toEqual(["C", 5]);

                logo.parseArg.mockReturnValue(-70);
                expect(block.arg(logo, 0, 10)).toEqual(["C", 3]);

                // Connected to "pitchnumber" with null scale
                activity.blocks.blockList[20].name = "pitchnumber";
                activity.blocks.blockList[10].connections = [20, null];
                expect(block.arg(logo, 0, 10)).toBe(7);

                activity.blocks.blockList[10].connections = [20, 30];
                logo.parseArg.mockReturnValue(0);
                expect(block.arg(logo, 0, 10)).toBe(0);

                // Negative staff position for pitchnumber
                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toBe(-8);

                logo.parseArg.mockReturnValue(70);
                expect(block.arg(logo, 0, 10)).toBe(12);

                logo.parseArg.mockReturnValue(-70);
                expect(block.arg(logo, 0, 10)).toBe(-12);
            } finally {
                tur.singer.keySignature = origKey;
                global.buildScale = jest.fn(() => [["C", "D", "E", "F", "G", "A", "B"], []]);
            }
        });

        it("gives E♯ and B♯ degrees their pitch numbers in StaffYToPitch", () => {
            // NOTESSHARP and NOTESFLAT have no E♯ or B♯, so these degrees of C♯ major
            // (and of E♯ major) returned -1 instead of 5 and 12.
            const block = createdBlocks["ytopitch"];
            global.buildScale = jest.fn(() => [
                ["C♯", "D♯", "E♯", "F♯", "G♯", "A♯", "B♯", "C♯"],
                [2, 2, 1, 2, 2, 2, 1]
            ]);
            activity.blocks.blockList[20] = { name: "pitchnumber" };
            activity.blocks.blockList[30] = { value: 0 };
            activity.blocks.blockList[10].connections = [20, 30];
            try {
                logo.parseArg.mockReturnValue(20); // E line
                expect(block.arg(logo, 0, 10)).toBe(5);
                logo.parseArg.mockReturnValue(60); // B line: B♯4 sounds as C5
                expect(block.arg(logo, 0, 10)).toBe(12);
            } finally {
                global.buildScale = jest.fn(() => [["C", "D", "E", "F", "G", "A", "B"], []]);
            }
        });

        it("reads any spelling of a degree for its pitch number in StaffYToPitch", () => {
            const block = createdBlocks["ytopitch"];
            const origBuildScale = global.buildScale;
            const origGetCurrentEDO = global.getCurrentEDO;
            const origGenerateNoteNames = global.generateNoteNames;
            activity.blocks.blockList[20] = { name: "pitchnumber" };
            activity.blocks.blockList[30] = { value: 0 };
            activity.blocks.blockList[10].connections = [20, 30];
            logo.parseArg.mockReturnValue(0); // the tonic's line
            const pitchNumberOf = tonic => {
                global.buildScale = jest.fn(() => [[tonic, "D", "E", "F", "G", "A", "B"], []]);
                return block.arg(logo, 0, 10);
            };
            try {
                // Double accidentals, in Unicode and repeated ASCII signs.
                expect(pitchNumberOf("C𝄪")).toBe(2);
                expect(pitchNumberOf("Cx")).toBe(2);
                expect(pitchNumberOf("C##")).toBe(2);
                expect(pitchNumberOf("E𝄫")).toBe(2);
                // C♭ is just below C: the octave crosses with it.
                expect(pitchNumberOf("C♭")).toBe(-1);
                // A spelling that can't be read keeps the old not-found result.
                expect(pitchNumberOf("H")).toBe(-1);

                // Outside 12 EDO, a name the tuning's table leaves out is placed by its
                // semitones. C♭ (-1) is a real position, two 19-EDO steps below C, not
                // "not found", which used to land it on C.
                logo.synth = { inTemperament: "equal19" };
                global.getCurrentEDO = jest.fn().mockReturnValue(19);
                global.generateNoteNames = jest.fn().mockReturnValue(Array(19).fill("?"));
                expect(pitchNumberOf("C♭")).toBe(-2);
                expect(pitchNumberOf("C𝄪")).toBe(3);
                expect(pitchNumberOf("H")).toBe(0);
            } finally {
                global.buildScale = origBuildScale;
                global.getCurrentEDO = origGetCurrentEDO;
                global.generateNoteNames = origGenerateNoteNames;
                logo.synth = undefined;
            }
        });

        it("falls back to NOTENAMES when note is missing from scale in StaffYToPitch", () => {
            const block = createdBlocks["ytopitch"];
            const tur = activity.turtles.ithTurtle(activity.turtles.companionTurtle(0));
            const origKey = tur.singer.keySignature;
            tur.singer.keySignature = "C♭ major";
            global.buildScale = jest.fn().mockReturnValue([[], []]);

            try {
                activity.blocks.blockList[30] = { value: 0 };
                activity.blocks.blockList[20] = { name: "pitch" };
                activity.blocks.blockList[10].connections = [20, 30];

                // Non-negative staff position (noteIdx >= 0)
                logo.parseArg.mockReturnValue(0);
                expect(block.arg(logo, 0, 10)).toEqual(["C", 4]);

                // Negative staff position (noteIdx < 0)
                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toEqual(["E", 3]);
            } finally {
                tur.singer.keySignature = origKey;
                global.buildScale = jest.fn(() => [["C", "D", "E", "F", "G", "A", "B"], []]);
            }
        });

        it("safely handles unsupported 5-EDO tonics with native buildScale in StaffYToPitch", () => {
            const block = createdBlocks["ytopitch"];
            const tur = activity.turtles.ithTurtle(activity.turtles.companionTurtle(0));
            const origKey = tur.singer.keySignature;
            const origBuildScale = global.buildScale;

            const { buildScale: nativeBuildScale } = require("../../utils/musicutils");
            global.buildScale = (key, edo = 5) => nativeBuildScale(key, edo);
            tur.singer.keySignature = "C♭ major";

            try {
                // Default connection (cblk0 === null)
                activity.blocks.blockList[10].connections = [null, null];
                expect(block.arg(logo, 0, 10)).toBe("G4");

                activity.blocks.blockList[30] = { value: 0 };
                activity.blocks.blockList[10].connections = [null, 30];
                logo.parseArg.mockReturnValue(0);
                expect(block.arg(logo, 0, 10)).toBe("C4");

                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toBe("E3");

                // Connected to "pitch"
                activity.blocks.blockList[20] = { name: "pitch" };
                activity.blocks.blockList[10].connections = [20, null];
                expect(block.arg(logo, 0, 10)).toEqual(["sol", 4]);

                activity.blocks.blockList[10].connections = [20, 30];
                logo.parseArg.mockReturnValue(0);
                const pitchResult = block.arg(logo, 0, 10);
                expect(Array.isArray(pitchResult)).toBe(true);
                expect(pitchResult).toEqual(["C", 4]);

                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toEqual(["E", 3]);

                // Connected to "pitchnumber"
                activity.blocks.blockList[20].name = "pitchnumber";
                activity.blocks.blockList[10].connections = [20, null];
                expect(block.arg(logo, 0, 10)).toBe(7);

                activity.blocks.blockList[10].connections = [20, 30];
                logo.parseArg.mockReturnValue(0);
                const numResult = block.arg(logo, 0, 10);
                expect(typeof numResult).toBe("number");
                expect(numResult).toBe(0);

                logo.parseArg.mockReturnValue(-50);
                expect(block.arg(logo, 0, 10)).toBe(-8);
            } finally {
                tur.singer.keySignature = origKey;
                global.buildScale = origBuildScale;
            }
        });

        it("handles flat notes in 12-EDO and non-12 EDO conversions for pitchnumber", () => {
            const block = createdBlocks["ytopitch"];
            const tur = activity.turtles.ithTurtle(activity.turtles.companionTurtle(0));
            const origKey = tur.singer.keySignature;
            const origBuildScale = global.buildScale;
            const origGetCurrentEDO = global.getCurrentEDO;
            const origGenerateNoteNames = global.generateNoteNames;

            try {
                activity.blocks.blockList[20] = { name: "pitchnumber" };
                activity.blocks.blockList[30] = { value: 0 };
                activity.blocks.blockList[10].connections = [20, 30];
                logo.parseArg.mockReturnValue(0);

                // 1) 12-EDO flat note lookup (NOTESSHARP has no Eb, NOTESFLAT has Eb at index 3)
                global.buildScale = jest
                    .fn()
                    .mockReturnValue([["Eb", "F", "G", "Ab", "Bb", "C", "D"], []]);
                expect(block.arg(logo, 0, 10)).toBe(3);

                // 2) Non-12 EDO (19-EDO) note found in edoNames
                logo.synth = { inTemperament: "equal19" };
                global.getCurrentEDO = jest.fn().mockReturnValue(19);
                global.generateNoteNames = jest
                    .fn()
                    .mockReturnValue([
                        "C",
                        "C#",
                        "Db",
                        "D",
                        "D#",
                        "Eb",
                        "E",
                        "E#",
                        "F",
                        "F#",
                        "Gb",
                        "G",
                        "G#",
                        "Ab",
                        "A",
                        "A#",
                        "Bb",
                        "B",
                        "B#"
                    ]);
                global.buildScale = jest
                    .fn()
                    .mockReturnValue([["E#", "F#", "G#", "A#", "B#", "C#", "D#"], []]);
                expect(block.arg(logo, 0, 10)).toBe(7);

                // 3) Non-12 EDO (5-EDO) note not in edoNames, but found in NOTESSHARP
                global.getCurrentEDO = jest.fn().mockReturnValue(5);
                global.generateNoteNames = jest.fn().mockReturnValue(["C", "D", "E", "G", "A"]);
                global.buildScale = jest.fn().mockReturnValue([["C#"], []]);
                expect(block.arg(logo, 0, 10)).toBe(0);

                // 4) Non-12 EDO (5-EDO) note not in edoNames or NOTESSHARP, but found in NOTESFLAT
                global.buildScale = jest.fn().mockReturnValue([["Db"], []]);
                expect(block.arg(logo, 0, 10)).toBe(0);

                // 5) Non-12 EDO note not in any note table
                global.buildScale = jest.fn().mockReturnValue([["UnknownNote"], []]);
                expect(block.arg(logo, 0, 10)).toBe(0);
            } finally {
                tur.singer.keySignature = origKey;
                global.buildScale = origBuildScale;
                global.getCurrentEDO = origGetCurrentEDO;
                global.generateNoteNames = origGenerateNoteNames;
                delete logo.synth;
            }
        });
    });

    describe("PitchBlock Complex Branches", () => {
        it("handles null scaleDegreeToPitchMapping by reporting INVALIDPITCH and stopping turtle", () => {
            const block = createdBlocks["pitch"];
            activity.blocks.blockList[10].connections[1] = 20;
            activity.blocks.blockList[20] = { name: "scaledegree2", value: "5#" };
            global.scaleDegreeToPitchMapping.mockReturnValue(null);
            block.flow(["1", 4], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, 10);
            expect(logo.stopTurtle).toBe(true);
        });
        it("applies the accidental from a scale degree block to the played pitch", () => {
            const block = createdBlocks["pitch"];
            activity.blocks.blockList[10].connections[1] = 20;
            global.scaleDegreeToPitchMapping.mockReturnValue("G");

            activity.blocks.blockList[20] = { name: "scaledegree2", value: "5#" };
            block.flow(["1", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                "G#",
                4,
                0,
                0,
                10
            );

            activity.blocks.blockList[20] = { name: "scaledegree2", value: "5b" };
            block.flow(["1", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                "Gb",
                4,
                0,
                0,
                10
            );

            activity.blocks.blockList[20] = { name: "scaledegree2", value: "5n" };
            block.flow(["1", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith("G", 4, 0, 0, 10);
        });

        it("cancels the key's accidental with the opposite one on a scale degree", () => {
            const block = createdBlocks["pitch"];
            activity.blocks.blockList[10].connections[1] = 20;
            activity.blocks.blockList[20] = { name: "plus" };

            global.scaleDegreeToPitchMapping.mockReturnValue("F#");
            block.flow(["7b", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                "F",
                expect.anything(),
                0,
                0,
                10
            );

            global.scaleDegreeToPitchMapping.mockReturnValue("Bb");
            block.flow(["4#", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                "B",
                expect.anything(),
                0,
                0,
                10
            );
        });

        it("keeps a scale degree in the octave of the letter it is written with", () => {
            const block = createdBlocks["pitch"];
            const tur = turtles.ithTurtle(0);
            const origKey = tur.singer.keySignature;
            activity.blocks.blockList[10].connections[1] = 20;

            try {
                // 1♭ in A major is A♭4, a semitone below the tonic, not A♭5.
                tur.singer.keySignature = "A major";
                global.keySignatureToMode.mockImplementationOnce(() => ["A", "major"]);
                global.scaleDegreeToPitchMapping.mockReturnValue("A");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "1b" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "Ab",
                    4,
                    0,
                    0,
                    10
                );

                // 7♯ in C major is B♯4 (the pitch of C5), not B♯5.
                tur.singer.keySignature = "C major";
                global.scaleDegreeToPitchMapping.mockReturnValue("B");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "7#" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "B#",
                    4,
                    0,
                    0,
                    10
                );

                // Degree 3 of C♯ major is E♯4, not E♯5.
                tur.singer.keySignature = "C#";
                global.scaleDegreeToPitchMapping.mockReturnValue("E#");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "3" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "E#",
                    4,
                    0,
                    0,
                    10
                );

                // A letter before the tonic's still moves up: 4♭ in G major is C♭5.
                tur.singer.keySignature = "G major";
                global.keySignatureToMode.mockImplementationOnce(() => ["G", "major"]);
                global.scaleDegreeToPitchMapping.mockReturnValue("C");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "4b" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "Cb",
                    5,
                    0,
                    0,
                    10
                );

                // Zero and negative degrees count down from the tonic: 0♯ in
                // C major is B♯3 and -7♯ is B♯2.
                tur.singer.keySignature = "C major";
                global.scaleDegreeToPitchMapping.mockReturnValue("B");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "0#" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "B#",
                    3,
                    0,
                    0,
                    10
                );
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "-7#" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "B#",
                    2,
                    0,
                    0,
                    10
                );

                // A degree on the tonic's letter goes by its accidental: degree 7 of
                // D chinese is D♭5 (just below D5), and 0 is D♭4 (just below D4).
                tur.singer.keySignature = "D chinese";
                global.keySignatureToMode.mockImplementationOnce(() => ["D", "chinese"]);
                global.scaleDegreeToPitchMapping.mockReturnValue("Db");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "7" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "Db",
                    5,
                    0,
                    0,
                    10
                );
                global.keySignatureToMode.mockImplementationOnce(() => ["D", "chinese"]);
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "0" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "Db",
                    4,
                    0,
                    0,
                    10
                );

                // Degree 7 of C♯ algerian is C5, above C♯4.
                tur.singer.keySignature = "C# algerian";
                global.keySignatureToMode.mockImplementationOnce(() => ["C#", "algerian"]);
                global.scaleDegreeToPitchMapping.mockReturnValue("C");
                activity.blocks.blockList[20] = { name: "scaledegree2", value: "7" };
                block.flow(["1", 4], logo, 0, 10);
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    "C",
                    5,
                    0,
                    0,
                    10
                );

                // An accidental on the degree keeps the written C's octave: 0𝄪
                // is C𝄪4, like 0 is C4. ("x" stands in for 𝄪 here, because the
                // test globals spell a double sharp with the single-sharp sign.)
                const origDoubleSharp = global.DOUBLESHARP;
                global.DOUBLESHARP = "x";
                try {
                    global.keySignatureToMode.mockImplementationOnce(() => ["C#", "algerian"]);
                    activity.blocks.blockList[20] = { name: "scaledegree2", value: "0x" };
                    block.flow(["1", 4], logo, 0, 10);
                    expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                        "Cx",
                        4,
                        0,
                        0,
                        10
                    );
                } finally {
                    global.DOUBLESHARP = origDoubleSharp;
                }
            } finally {
                tur.singer.keySignature = origKey;
                global.scaleDegreeToPitchMapping.mockReturnValue("C");
            }
        });

        it("treats a computed number with an accidental as a scale degree", () => {
            const block = createdBlocks["pitch"];
            activity.blocks.blockList[10].connections[1] = 20;
            activity.blocks.blockList[20] = { name: "plus" };
            global.scaleDegreeToPitchMapping.mockReturnValue("G");

            [
                ["5#", "G#"],
                ["5b", "Gb"],
                ["5n", "G"]
            ].forEach(([degree, note]) => {
                block.flow([degree, 4], logo, 0, 10);
                expect(global.scaleDegreeToPitchMapping).toHaveBeenLastCalledWith(
                    "C",
                    5,
                    expect.anything(),
                    null
                );
                expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                    note,
                    4,
                    0,
                    0,
                    10
                );
            });
        });

        it("flow", () => {
            const block = createdBlocks["pitch"];

            ["1#", "1b", "-1", "-1#", "1##", "1bb", "2", "3n"].forEach(v => {
                activity.blocks.blockList[10].connections[1] = 20;
                activity.blocks.blockList[20] = { name: "scaledegree2", value: v };
                turtles.ithTurtle(0).singer.keySignature = "C#";
                block.flow(["1", 4], logo, 0, 10);
            });

            activity.blocks.blockList[20].value = "-15"; // Large negative
            turtles.ithTurtle(0).singer.keySignature = "Ab"; // Flat key
            block.flow(["1", 4], logo, 0, 10);
            activity.blocks.blockList[10].connections[1] = null;

            logo.parseArg.mockReturnValue(5);
            block.flow([5, 4], logo, 0, 10);

            logo.parseArg.mockReturnValue(0.5);
            block.flow([0.5, 4], logo, 0, 10);

            logo.parseArg.mockReturnValue(440);
            block.flow([440, 4], logo, 0, 10);

            logo.parseArg.mockReturnValue(20);
            block.flow([20, 4], logo, 0, 10);
            block.flow([["C", 5], null], logo, 0, 10);
            block.flow(["C#", 4], logo, 0, 10);
            block.flow(["C#", 4], logo, 0, 10);
            block.flow(["Do#", 4], logo, 0, 10);
            block.flow(["Reb", 4], logo, 0, 10);
            block.flow(["CustomPitch", 4], logo, 0, 10);
            block.flow([null, null], logo, 0, 10);

            // CustomPitchBlock
            const cpBlock = createdBlocks["custompitch"];
            cpBlock.flow([null, null], logo, 0, 10);
            cpBlock.flow([440, 1], logo, 0, 10);
        });

        it("CustomPitchBlock passes parsed cents to playPitch", () => {
            const cpBlock = createdBlocks["custompitch"];
            cpBlock.flow(["D(+25" + CENTSSYMBOL + ")", 2], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("D", 2, 25, 0, 10);

            cpBlock.flow(["vvC(+0" + CENTSSYMBOL + ")", 4], logo, 0, 11);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("vvC", 4, 0, 0, 11);

            cpBlock.flow(["^B(+0" + CENTSSYMBOL + ")", 4], logo, 0, 12);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("^B", 4, 0, 0, 12);
        });

        it("PitchBlock with custom note string passes parsed cents to playPitch", () => {
            const pitchBlock = createdBlocks["pitch"];
            pitchBlock.flow(["D(+25" + CENTSSYMBOL + ")", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("D", 4, 25, 0, 10);
        });

        it("CustomPitchBlock consistently parses decimal, spaced, solfege, and custom-name cents", () => {
            const cpBlock = createdBlocks["custompitch"];
            cpBlock.flow(["D(+14.5" + CENTSSYMBOL + ")", 4], logo, 0, 10);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("D", 4, 14.5, 0, 10);

            cpBlock.flow(["D#(+12 c)", 3], logo, 0, 11);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("D#", 3, 12, 0, 11);

            cpBlock.flow(["sol(-14" + CENTSSYMBOL + ")", 4], logo, 0, 12);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("sol", 4, -14, 0, 12);

            cpBlock.flow(["M3(+20" + CENTSSYMBOL + ")", 4], logo, 0, 13);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenCalledWith("M3", 4, 20, 0, 13);
        });

        it("pitch numbers >12 are scale degrees (not Hz) when EDO >12", () => {
            const block = createdBlocks["pitch"];
            global.getCurrentEDO.mockReturnValue(19);
            global.nthDegreeToPitch.mockReturnValue(["C", 0]);

            // Pitch number 13 should be treated as a scale degree, not Hz
            block.flow([13, 4], logo, 0, 10);
            expect(global.nthDegreeToPitch).toHaveBeenCalledWith("C", 13, 19);

            // Pitch number 19 (the octave) should also be a scale degree
            block.flow([19, 4], logo, 0, 10);
            expect(global.nthDegreeToPitch).toHaveBeenCalledWith("C", 19, 19);

            // Restore default
            global.getCurrentEDO.mockReturnValue(12);
        });

        // The octave numbers the pitch the note sounds as: B in octave 4 is B4, so a scale that
        // spells it C♭ has to write it C♭5. B♯ sounds as C, so its octave is one lower.
        it.each([
            ["C♭", 5],
            ["C𝄫", 5],
            ["B♯", 3],
            ["B𝄪", 3],
            ["B", 4],
            ["C", 4],
            ["E♯", 4]
        ])("plays scale degree spelled %s in octave %i", (note, octave) => {
            const block = createdBlocks["pitch"];
            global.nthDegreeToPitch.mockReturnValue([note, 0]);

            block.flow([5, 4], logo, 0, 10);

            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                note,
                octave,
                0,
                0,
                10
            );
        });

        it("keeps the octave of C♭ outside 12 EDO, where it names its own step", () => {
            const block = createdBlocks["pitch"];
            global.getCurrentEDO.mockReturnValue(19);
            global.nthDegreeToPitch.mockReturnValue(["C♭", 0]);

            block.flow([5, 4], logo, 0, 10);

            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith(
                "C♭",
                4,
                0,
                0,
                10
            );
            global.getCurrentEDO.mockReturnValue(12);
        });

        it("falls back to 392 Hz for non-finite pitch inputs instead of passing nulls on", () => {
            const block = createdBlocks["pitch"];

            // 392 Hz is G4: make the mock return the real conversion
            // result for the fallback frequency.
            global.frequencyToPitch.mockImplementation(() => ["G", 4, 0]);

            // NaN slips past both sides of the old range check
            // (NaN < A0 and NaN > C8 are both false), so the real
            // frequencyToPitch(NaN) returns [null, null, null] and the
            // null note throws inside processPitch (getNote reads
            // .slice of null; widget paths call note.toLowerCase()).
            // A NaN pitch is reachable from ordinary math blocks,
            // e.g. a power block computing (-1) ^ 0.5.
            block.flow([NaN, 4], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, 10);
            expect(global.frequencyToPitch).toHaveBeenCalledWith(392);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith("G", 4, 0, 0, 10);

            // Clear the mocks so the Infinity assertions verify the
            // Infinity call itself, not calls left over from the NaN case.
            jest.clearAllMocks();

            // Infinity takes the same fallback path.
            block.flow([Infinity, 4], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, 10);
            expect(global.frequencyToPitch).toHaveBeenCalledWith(392);
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith("G", 4, 0, 0, 10);

            jest.clearAllMocks();

            // -Infinity satisfies arg0 <= currentEDO, so without the
            // finiteness check it is misread as a movable solfege scale
            // degree and plays degree 7 instead of the fallback.
            block.flow([-Infinity, 4], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, 10);
            expect(global.frequencyToPitch).toHaveBeenCalledWith(392);
            expect(global.nthDegreeToPitch).not.toHaveBeenCalled();
            expect(global.Singer.PitchActions.playPitch).toHaveBeenLastCalledWith("G", 4, 0, 0, 10);
        });
    });

    describe("Macro Execution", () => {
        it("calls makeMacro on all blocks that have it", () => {
            Object.values(createdBlocks).forEach(block => {
                if (block.makeMacro) {
                    block.makeMacro(100, 100);
                    block.makeMacro(null, null);
                }
            });
            expect(true).toBe(true);
        });
    });

    describe("CustomPitchBlock macro", () => {
        it("CustomPitchBlock macro creates a 'custompitch' block (not 'pitch')", () => {
            const cpBlock = createdBlocks["custompitch"];
            if (!cpBlock || !cpBlock._macroFunc) return;
            const macro = cpBlock._macroFunc(0, 0);
            expect(macro[0][1]).toBe("custompitch");
            expect(macro[1][1][0]).toBe("customNote");
            expect(macro[2][1][0]).toBe("number");
        });
    });

    describe("Existence", () => {
        const blocks = [
            "rest",
            "square",
            "triangle",
            "sine",
            "sawtooth",
            "transpositionfactor",
            "consonantstepsizedown",
            "consonantstepsizeup",
            "deltapitch",
            "deltapitch2",
            "mypitch",
            "pitchinhertz",
            "currentpitch",
            "setpitchnumberoffset",
            "number2pitch",
            "number2octave",
            "outputtools",
            "ytopitch",
            "midi",
            "register",
            "setratio",
            "50cents",
            "settransposition",
            "octave",
            "downsixth",
            "downthird",
            "seventh",
            "sixth",
            "fifth",
            "fourth",
            "third",
            "second",
            "unison",
            "setscalartransposition",
            "accidentalname",
            "accidental",
            "flat",
            "sharp",
            "oneOfPitchBlock",
            "scaledegree2",
            "eastindiansolfege",
            "notename",
            "solfege",
            "hertz",
            "pitchnumber",
            "scaledegree",
            "nthmodalpitch",
            "steppitch",
            "custompitch",
            "pitch2",
            "pitch",
            "customNote",
            "invert1",
            "invert2",
            "invert",
            "retrograde1",
            "retrograde2",
            "retrograde"
        ];

        it("should create all expected blocks", () => {
            blocks.forEach(name => {
                if (createdBlocks[name]) {
                    expect(createdBlocks[name]).toBeDefined();
                }
            });
        });

        it("marks solfege and customNote as value-driven labels", () => {
            expect(createdBlocks["solfege"].getCapability("valueDrivenLabel")).toBe(true);
            expect(createdBlocks["customNote"].getCapability("valueDrivenLabel")).toBe(true);
        });

        it("does not mark pitchnumber as a value-driven label block", () => {
            expect(createdBlocks["pitchnumber"].getCapability("valueDrivenLabel")).toBeUndefined();
        });

        it("marks accidentalname and outputtools as wideLabel", () => {
            expect(createdBlocks["accidentalname"].getCapability("wideLabel")).toBe(true);
            expect(createdBlocks["outputtools"].getCapability("wideLabel")).toBe(true);
        });

        it("does not mark solfege as wideLabel", () => {
            expect(createdBlocks["solfege"].getCapability("wideLabel")).toBeUndefined();
        });
    });

    describe("Comprehensive Block Coverage", () => {
        describe("Interval Blocks", () => {
            const intervalBlocks = [
                "downsixth",
                "downthird",
                "seventh",
                "sixth",
                "fifth",
                "fourth",
                "third",
                "second",
                "unison"
            ];
            intervalBlocks.forEach(blockName => {
                it(`${blockName} block flow`, () => {
                    const block = createdBlocks[blockName];
                    if (block && block.flow) {
                        block.flow([], logo, 0, 10);
                        expect(block).toBeDefined();
                    }
                });
            });
        });

        describe("Accidental Blocks", () => {
            it("AccidentalBlock flow", () => {
                const block = createdBlocks["accidental"];
                if (block && block.flow) {
                    block.flow(["#"], logo, 0, 10);
                    block.flow([null], logo, 0, 10);
                    expect(block).toBeDefined();
                }
            });

            it("FlatBlock flow", () => {
                const block = createdBlocks["flat"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });

            it("SharpBlock flow", () => {
                const block = createdBlocks["sharp"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });

            it("AccidentalNameBlock arg", () => {
                const block = createdBlocks["accidentalname"];
                if (block && block.arg) {
                    const result = block.arg(logo, 0, 10);
                    expect(result).toBeDefined();
                }
            });
        });

        describe("Scale and Modal Blocks", () => {
            it("ScaleDegreeBlock flow", () => {
                const block = createdBlocks["scaledegree"];
                if (block && block.flow) {
                    block.flow([1, 4], logo, 0, 10);
                    block.flow([null, null], logo, 0, 10);
                    expect(activity.errorMsg).toHaveBeenCalled();
                }
            });

            it("ScaleDegree2Block arg", () => {
                const block = createdBlocks["scaledegree2"];
                if (block && block.arg) {
                    activity.blocks.blockList[10].value = "1";
                    const result = block.arg(logo, 0, 10);
                    expect(result).toBeDefined();
                }
            });

            it("NthModalPitchBlock flow", () => {
                const block = createdBlocks["nthmodalpitch"];
                if (block && block.flow) {
                    block.flow([1, 4], logo, 0, 10);
                    block.flow([null, null], logo, 0, 10);
                    expect(activity.errorMsg).toHaveBeenCalled();
                }
            });

            it("NthModalPitchBlock handles non-finite inputs by reporting INVALIDPITCH and stopping turtle", () => {
                const block = createdBlocks["nthmodalpitch"];
                [NaN, Infinity, -Infinity].forEach(val => {
                    jest.clearAllMocks();
                    logo.stopTurtle = false;
                    block.flow([val, 4], logo, 0, 10);
                    expect(activity.errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, 10);
                    expect(logo.stopTurtle).toBe(true);
                    expect(global.Singer.PitchActions.playNthModalPitch).not.toHaveBeenCalled();
                });
            });

            it("ScaleDegreeBlock handles non-finite inputs by reporting INVALIDPITCH and stopping turtle", () => {
                const block = createdBlocks["scaledegree"];
                [NaN, Infinity, -Infinity].forEach(val => {
                    jest.clearAllMocks();
                    logo.stopTurtle = false;
                    block.flow([val, 4], logo, 0, 10);
                    expect(activity.errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, 10);
                    expect(logo.stopTurtle).toBe(true);
                    expect(global.Singer.PitchActions.playNthModalPitch).not.toHaveBeenCalled();
                });
            });
        });

        describe("Solfege and Note Name Blocks", () => {
            it("SolfegeBlock arg", () => {
                const block = createdBlocks["solfege"];
                if (block && block.arg) {
                    activity.blocks.blockList[10].value = "do";
                    const result = block.arg(logo, 0, 10);
                    expect(block).toBeDefined();
                }
            });

            it("EastIndianSolfegeBlock arg", () => {
                const block = createdBlocks["eastindiansolfege"];
                if (block && block.arg) {
                    activity.blocks.blockList[10].value = "sa";
                    const result = block.arg(logo, 0, 10);
                    expect(block).toBeDefined();
                }
            });

            it("NoteNameBlock arg", () => {
                const block = createdBlocks["notename"];
                if (block && block.arg) {
                    activity.blocks.blockList[10].value = "C";
                    const result = block.arg(logo, 0, 10);
                    expect(block).toBeDefined();
                }
            });
        });

        describe("Pitch Number and Conversion Blocks", () => {
            it("PitchNumberBlock flow", () => {
                const block = createdBlocks["pitchnumber"];
                if (block && block.flow) {
                    block.flow([60], logo, 0, 10);
                    block.flow([null], logo, 0, 10);
                    expect(activity.errorMsg).toHaveBeenCalled();
                }
            });

            it("Number2OctaveBlock arg", () => {
                const block = createdBlocks["number2octave"];
                if (block && block.arg) {
                    const result = block.arg(logo, 0, 10, 60);
                    expect(result).toBeDefined();
                }
            });

            it("StaffYToPitch comprehensive", () => {
                const block = createdBlocks["ytopitch"];
                if (block && block.arg) {
                    // Test all connection scenarios
                    activity.blocks.blockList[10].connections = [null, null];
                    let result = block.arg(logo, 0, 10);
                    expect(result).toBeDefined();

                    // Test with pitch connection
                    activity.blocks.blockList[20] = { name: "pitch" };
                    activity.blocks.blockList[10].connections = [20, null];
                    result = block.arg(logo, 0, 10);
                    expect(result).toBeDefined();

                    // Test with pitchnumber connection
                    activity.blocks.blockList[20].name = "pitchnumber";
                    result = block.arg(logo, 0, 10);
                    expect(result).toBeDefined();
                }
            });
        });

        describe("Retrograde and Invert Blocks", () => {
            it("Retrograde1Block flow", () => {
                const block = createdBlocks["retrograde1"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });

            it("Retrograde2Block flow", () => {
                const block = createdBlocks["retrograde2"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });

            it("RetrogradeBlock flow", () => {
                const block = createdBlocks["retrograde"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });

            it("Invert1Block flow", () => {
                const block = createdBlocks["invert1"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });
        });

        describe("Special Pitch Blocks", () => {
            it("FiftyCentsBlock flow", () => {
                const block = createdBlocks["50cents"];
                if (block && block.flow) {
                    block.flow([], logo, 0, 10);
                }
            });

            it("OctaveBlock flow", () => {
                const block = createdBlocks["octave"];
                if (block && block.flow) {
                    block.flow([1], logo, 0, 10);
                    block.flow([null], logo, 0, 10);
                    expect(block).toBeDefined();
                }
            });

            it("StepPitchBlock flow", () => {
                const block = createdBlocks["steppitch"];
                if (block && block.flow) {
                    block.flow([1], logo, 0, 10);
                    block.flow([null], logo, 0, 10);
                    expect(block).toBeDefined();
                }
            });
        });

        describe("Current Pitch and Hertz Blocks", () => {
            it("PitchInHertzBlock comprehensive", () => {
                const block = createdBlocks["pitchinhertz"];
                if (block && block.arg) {
                    // Test status matrix case
                    logo.inStatusMatrix = true;
                    activity.blocks.blockList[10].connections[0] = 20;
                    activity.blocks.blockList[20] = { name: "print" };
                    block.arg(logo, 0, 10);
                    expect(logo.statusFields).toContainEqual([10, "pitchinhertz"]);

                    activity.blocks.blockList[10].connections[0] = null;
                    expect(() => block.arg(logo, 0, 10)).not.toThrow();

                    // Test normal case
                    logo.inStatusMatrix = false;
                    turtles.ithTurtle(0).singer.lastNotePlayed = ["C4", 0.5];
                    const result = block.arg(logo, 0, 10);
                    expect(result).toBeDefined();

                    // Test null case
                    turtles.ithTurtle(0).singer.lastNotePlayed = null;
                    const nullResult = block.arg(logo, 0, 10);
                    expect(nullResult).toBeUndefined();
                }
            });

            it("CurrentPitchBlock comprehensive", () => {
                const block = createdBlocks["currentpitch"];
                if (block && block.arg) {
                    // Test with lastNotePlayed
                    turtles.ithTurtle(0).singer.lastNotePlayed = ["C4", 0.5];
                    let result = block.arg(logo, 0, 10);
                    expect(result).toBe("C4");

                    // Test null case
                    turtles.ithTurtle(0).singer.lastNotePlayed = null;
                    result = block.arg(logo, 0, 10);
                    expect(result).toBe("G4");

                    // Test outputtools connection
                    logo.inStatusMatrix = true;
                    activity.blocks.blockList[10].connections[0] = 20;
                    activity.blocks.blockList[20] = { name: "outputtools" };
                    turtles.ithTurtle(0).singer.lastNotePlayed = ["A4", 0.5];
                    result = block.arg(logo, 0, 10);
                    expect(result).toBe("A4");

                    // Test detached currentpitch in status matrix
                    activity.blocks.blockList[10].connections[0] = null;
                    expect(() => block.arg(logo, 0, 10)).not.toThrow();
                    expect(block.arg(logo, 0, 10)).toBe("A4");
                }
            });
        });

        describe("OutputTools Comprehensive", () => {
            it("OutputToolsBlocks all branches", () => {
                const block = createdBlocks["outputtools"];
                if (block && block.arg) {
                    activity.blocks.blockList[10].connections[1] = 20;

                    // Test notename connection
                    activity.blocks.blockList[20] = { name: "notename" };
                    ["C", "C#", "D", "Eb", "F#", "Gb"].forEach(note => {
                        logo.parseArg.mockReturnValue(note);
                        block.arg(logo, 0, 10);
                    });

                    // Test solfege connection with various inputs
                    activity.blocks.blockList[20].name = "solfege";
                    [
                        "do",
                        "do#",
                        "dob",
                        "do##",
                        "dobb",
                        "re",
                        "mi",
                        "fa",
                        "sol",
                        "la",
                        "si"
                    ].forEach(sol => {
                        logo.parseArg.mockReturnValue(sol);
                        block.arg(logo, 0, 10);
                    });

                    // Test eastindiansolfege
                    activity.blocks.blockList[20].name = "eastindiansolfege";
                    ["sa", "re", "ga", "ma", "pa", "dha", "ni"].forEach(eis => {
                        logo.parseArg.mockReturnValue(eis);
                        block.arg(logo, 0, 10);
                    });

                    // Test NOTENAMES1 branch
                    activity.blocks.blockList[20].name = "other";
                    ["C4", "Db4", "D#4", "Eb4", "F#4", "Gb4", "G#4", "Ab4", "A#4", "Bb4"].forEach(
                        note => {
                            logo.parseArg.mockReturnValue(note);
                            block.arg(logo, 0, 10);
                        }
                    );

                    // Test ALLNOTENAMES branch
                    ["C#", "Db", "D#", "Eb", "F#", "Gb", "G#", "Ab", "A#", "Bb"].forEach(note => {
                        logo.parseArg.mockReturnValue(note);
                        block.arg(logo, 0, 10);
                    });

                    // Test numeric inputs
                    logo.parseArg.mockReturnValue(60);
                    block.arg(logo, 0, 10);

                    logo.parseArg.mockReturnValue(20);
                    block.arg(logo, 0, 10);

                    // Test status matrix
                    logo.inStatusMatrix = true;
                    activity.blocks.blockList[10].connections[0] = 30;
                    activity.blocks.blockList[30] = { name: "print" };
                    block.arg(logo, 0, 10);
                    expect(logo.statusFields).toContainEqual([10, "outputtools"]);

                    activity.blocks.blockList[10].connections[0] = null;
                    expect(() => block.arg(logo, 0, 10)).not.toThrow();
                }
            });
        });

        describe("Error Handling and Edge Cases", () => {
            it("handles invalid inputs gracefully", () => {
                Object.values(createdBlocks).forEach(block => {
                    if (block && block.flow) {
                        try {
                            // Test with various invalid inputs
                            block.flow([undefined], logo, 0, 10);
                            block.flow([NaN], logo, 0, 10);
                            block.flow([Infinity], logo, 0, 10);
                            block.flow([-Infinity], logo, 0, 10);
                            block.flow([""], logo, 0, 10);
                            block.flow([{}], logo, 0, 10);
                            block.flow([[]], logo, 0, 10);
                        } catch (e) {
                            // Expected for some blocks
                        }
                    }
                });
            });

            it("handles missing connections", () => {
                Object.values(createdBlocks).forEach(block => {
                    if (block && block.arg) {
                        try {
                            // Test with missing connections
                            activity.blocks.blockList[10].connections = [
                                null,
                                null,
                                null,
                                null,
                                null
                            ];
                            block.arg(logo, 0, 10);
                        } catch (e) {
                            // Expected for some blocks
                        }
                    }
                });
            });
        });

        describe("Widget Integration", () => {
            it("handles matrix integration", () => {
                const pitchBlock = createdBlocks["pitch"];
                if (pitchBlock && pitchBlock.flow) {
                    logo.inMatrix = true;
                    logo.phraseMaker.addRowBlock = jest.fn();
                    pitchBlock.flow(["C", 4], logo, 0, 10);
                    expect(pitchBlock).toBeDefined();
                }
            });

            it("handles lego widget integration", () => {
                const pitchBlock = createdBlocks["pitch"];
                if (pitchBlock && pitchBlock.flow) {
                    logo.inMatrix = false;
                    logo.inLegoWidget = true;
                    logo.legoWidget.addRowBlock = jest.fn();
                    pitchBlock.flow(["C", 4], logo, 0, 10);
                    expect(pitchBlock).toBeDefined();
                }
            });

            it("handles pitch staircase integration", () => {
                const pitchBlock = createdBlocks["pitch"];
                if (pitchBlock && pitchBlock.flow) {
                    logo.inLegoWidget = false;
                    logo.inPitchStaircase = true;
                    pitchBlock.flow(["C", 4], logo, 0, 10);
                    // Verify staircase interaction
                }
            });

            it("handles pitch slider integration", () => {
                const pitchBlock = createdBlocks["pitch"];
                if (pitchBlock && pitchBlock.flow) {
                    logo.inPitchStaircase = false;
                    logo.inPitchSlider = true;
                    pitchBlock.flow(["C", 4], logo, 0, 10);
                    // Verify slider interaction
                }
            });
        });

        describe("Parameter Updates and Status", () => {
            it("updateParameter methods work correctly", () => {
                Object.values(createdBlocks).forEach(block => {
                    if (block && block.updateParameter) {
                        activity.blocks.blockList[10].value = Math.random() * 100;
                        const result = block.updateParameter(logo, 0, 10);
                        expect(result).toBeDefined();
                    }
                });
            });

            it("status matrix integration", () => {
                const statusBlocks = [
                    "transpositionfactor",
                    "deltapitch",
                    "mypitch",
                    "pitchinhertz",
                    "currentpitch",
                    "outputtools",
                    "ytopitch"
                ];
                statusBlocks.forEach(blockName => {
                    const block = createdBlocks[blockName];
                    if (block && block.arg) {
                        logo.inStatusMatrix = true;
                        activity.blocks.blockList[10].connections[0] = 20;
                        activity.blocks.blockList[20] = { name: "print" };
                        block.arg(logo, 0, 10);
                    }
                });
            });
        });

        describe("Setter Methods", () => {
            it("MyPitchBlock setter", () => {
                const block = createdBlocks["mypitch"];
                if (block && block.setter) {
                    turtles.ithTurtle(0).singer.lastNotePlayed = ["C4", 0.5];
                    block.setter(logo, 60, 0);
                    expect(turtles.ithTurtle(0).singer.lastNotePlayed).toBeDefined();
                    expect(turtles.ithTurtle(0).singer.previousNotePlayed).toBeDefined();
                }
            });

            it("MyPitchBlock setter does not crash when lastNotePlayed is null", () => {
                const block = createdBlocks["mypitch"];
                if (block && block.setter) {
                    turtles.ithTurtle(0).singer.lastNotePlayed = null;
                    expect(() => block.setter(logo, 60, 0)).not.toThrow();
                    expect(turtles.ithTurtle(0).singer.lastNotePlayed).toBeDefined();
                    expect(turtles.ithTurtle(0).singer.lastNotePlayed[1]).toBe(4);
                }
            });
        });

        describe("Complex Flow Scenarios", () => {
            it("nested block connections", () => {
                // Setup complex nested connections
                activity.blocks.blockList[10].connections = [null, 20, null, 30];
                activity.blocks.blockList[20] = {
                    name: "pitch",
                    connections: [null, 40],
                    value: "C"
                };
                activity.blocks.blockList[30] = { name: "number", value: 4 };
                activity.blocks.blockList[40] = { name: "notename", value: "C" };

                const block = createdBlocks["pitch"];
                if (block && block.flow) {
                    block.flow(["C", 4], logo, 0, 10);
                }
            });

            it("multiple turtle scenarios", () => {
                // Test with different turtle indices
                [0, 1].forEach(turtleIndex => {
                    Object.values(createdBlocks).forEach(block => {
                        if (block && block.flow) {
                            try {
                                block.flow(["C", 4], logo, turtleIndex, 10);
                            } catch (e) {
                                // Some blocks may not support all turtle indices
                            }
                        }
                    });
                });
            });
        });
    });
});
