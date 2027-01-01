/**
 * MusicBlocks v3.6.2
 *
 * @author Anubhab
 *
 * @copyright 2025 Anubhab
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

const { setupIntervalsBlocks } = require("../IntervalsBlocks");

describe("setupIntervalsBlocks", () => {
    let activity;
    let logo;
    let createdBlocks;
    let turtleIndex;
    let turtleState;

    class DummyValueBlock {
        constructor(name) {
            this.name = name;
            createdBlocks[name] = this;
            this.capabilities = Object.create(null);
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
            this.macro = arguments[0];
            return this;
        }
        setup() {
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
    }

    class DummyFlowBlock extends DummyValueBlock {}
    class DummyFlowClampBlock extends DummyValueBlock {}
    class DummyLeftBlock extends DummyValueBlock {}

    beforeEach(() => {
        jest.clearAllMocks();
        createdBlocks = {};

        global._ = jest.fn(msg => msg);
        global.last = jest.fn(arr => arr[arr.length - 1]);
        global.deepClone = obj => JSON.parse(JSON.stringify(obj));

        global.ValueBlock = DummyValueBlock;
        global.FlowBlock = DummyFlowBlock;
        global.FlowClampBlock = DummyFlowClampBlock;
        global.LeftBlock = DummyLeftBlock;
        global.Queue = jest.fn((child, factor, blk, receivedArg) => ({
            child,
            factor,
            blk,
            receivedArg
        }));

        global.NOINPUTERRORMSG = "No input";
        global.NANERRORMSG = "Not a number";
        global.DEFAULTCHORD = "major";
        global.CHORDNAMES = ["major"];
        global.CHORDVALUES = [
            [
                [0, 4],
                [0, 7]
            ]
        ];
        global.INTERVALVALUES = {
            fifth: [0, 0, 1.5]
        };
        const rhythm = require("../../utils/musicutils-rhythm");
        global.saveMeterState = rhythm.saveMeterState;
        global.restoreMeterState = rhythm.restoreMeterState;

        global.Singer = {
            IntervalsActions: {
                setTemperament: jest.fn(),
                getTemperamentLength: jest.fn(() => 12),
                GetIntervalNumber: jest.fn(() => 5),
                GetCurrentInterval: jest.fn(() => 7),
                setSemitoneInterval: jest.fn(),
                setScalarInterval: jest.fn(),
                setChordInterval: jest.fn(),
                setRatioInterval: jest.fn(),
                defineMode: jest.fn(),
                setMovableDo: jest.fn(),
                GetModename: jest.fn(() => "major"),
                getModeLength: jest.fn(() => 7),
                getCurrentMode: jest.fn(() => "major"),
                getCurrentKey: jest.fn(() => "C"),
                setKey: jest.fn()
            },
            scalarDistance: jest.fn(() => 3)
        };

        turtleState = {
            x: 10,
            y: 20,
            orientation: 90,
            singer: {
                suppressOutput: false,
                justCounting: [],
                justMeasuring: [],
                firstPitch: [],
                lastPitch: [],
                notesPlayed: 0,
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                pickup: 0,
                meterAnchor: null,
                beatList: [1, 3],
                defaultStrongBeats: true,
                duplicateFactor: 1,
                arpeggioIndex: 0,
                arpeggio: []
            },
            painter: {
                color: "blue",
                value: 50,
                chroma: 25,
                stroke: 3,
                canvasAlpha: 1,
                penState: true,
                doPenUp: jest.fn(),
                doSetXY: jest.fn(),
                doSetHeading: jest.fn()
            },
            endOfClampSignals: {},
            butNotThese: {},
            queue: [],
            parentFlowQueue: []
        };

        activity = {
            errorMsg: jest.fn(),
            blocks: {
                blockList: {},
                findBottomBlock: jest.fn(() => null)
            },
            turtles: {
                ithTurtle() {
                    return turtleState;
                }
            }
        };

        logo = {
            inStatusMatrix: false,
            statusFields: [],
            boxes: {},
            turtleHeaps: { 0: [] },
            turtleDicts: { 0: {} },
            mouseDicts: { 0: {} },
            connectionStore: { 0: {} },
            connectionStoreLock: false,
            runFromBlockNow: jest.fn(),
            runWithoutNotation: jest.fn((_turtle, run) => run()),
            dispatchUnissuedSignals: jest.fn(),
            synth: {},
            temperamentSelected: [],
            parseArg: jest.fn((l, t, c, b, r) => r),
            constructListenerName: jest.fn(
                (prefix, blk, turtle) =>
                    `_${prefix}_${turtle}_${blk}_${logo.constructListenerName.mock.calls.length}`
            ),
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            notation: {
                notationKey: jest.fn()
            }
        };

        turtleIndex = 0;
        global.MUSICALMODES = { custom: [1] };
        setupIntervalsBlocks(activity);
    });

    describe("valueDrivenLabel capability", () => {
        it("marks temperamentname as value-driven", () => {
            expect(createdBlocks["temperamentname"].getCapability("valueDrivenLabel")).toBe(true);
        });

        it("marks modename as value-driven", () => {
            expect(createdBlocks["modename"].getCapability("valueDrivenLabel")).toBe(true);
        });

        it("does not mark intervalnumber as value-driven", () => {
            expect(
                createdBlocks["intervalnumber"].getCapability("valueDrivenLabel")
            ).toBeUndefined();
        });
    });

    describe("inlineCollapsible capability", () => {
        it("interval declares collapsible and inlineCollapsible", () => {
            expect(createdBlocks.interval.getCapability("collapsible")).toBe(true);
            expect(createdBlocks.interval.getCapability("inlineCollapsible")).toBe(true);
        });

        // definemode was historically in INLINECOLLAPSIBLES and already declares
        // inlineCollapsible; size/toggle paths must treat it like other inline blocks.
        it("definemode declares collapsible and inlineCollapsible", () => {
            expect(createdBlocks.definemode.getCapability("collapsible")).toBe(true);
            expect(createdBlocks.definemode.getCapability("inlineCollapsible")).toBe(true);
        });
    });

    describe("wideLabel capability", () => {
        it("marks temperament/mode/chord/interval name blocks as wideLabel", () => {
            expect(createdBlocks["temperamentname"].getCapability("wideLabel")).toBe(true);
            expect(createdBlocks["modename"].getCapability("wideLabel")).toBe(true);
            expect(createdBlocks["chordname"].getCapability("wideLabel")).toBe(true);
            expect(createdBlocks["intervalname"].getCapability("wideLabel")).toBe(true);
        });

        it("does not mark intervalnumber as wideLabel", () => {
            expect(createdBlocks["intervalnumber"].getCapability("wideLabel")).toBeUndefined();
        });
    });

    describe("Setup", () => {
        it("registers interval blocks", () => {
            expect(Object.keys(createdBlocks).length).toBeGreaterThan(0);
        });

        it("executes macro builders for interval blocks", () => {
            const macroBlocks = [
                "settemperament",
                "major3",
                "semitoneinterval",
                "arpeggio",
                "chordinterval",
                "ratiointerval",
                "interval",
                "definemode",
                "movable",
                "setkey2"
            ];

            for (const blockName of macroBlocks) {
                expect(typeof createdBlocks[blockName].macro).toBe("function");
                const macroResult = createdBlocks[blockName].macro(10, 20);
                expect(Array.isArray(macroResult)).toBe(true);
                expect(macroResult.length).toBeGreaterThan(0);
            }
        });

        it("Value blocks updateParameter returns block value", () => {
            activity.blocks.blockList.blkIntervalNumber = { value: 12 };
            activity.blocks.blockList.blkCurrentInterval = { value: 8 };
            activity.blocks.blockList.blkModeLength = { value: 7 };
            activity.blocks.blockList.blkCurrentMode = { value: "minor" };
            activity.blocks.blockList.blkKey = { value: "G" };

            expect(
                createdBlocks.intervalnumber.updateParameter(logo, turtleIndex, "blkIntervalNumber")
            ).toBe(12);
            expect(
                createdBlocks.currentinterval.updateParameter(
                    logo,
                    turtleIndex,
                    "blkCurrentInterval"
                )
            ).toBe(8);
            expect(
                createdBlocks.modelength.updateParameter(logo, turtleIndex, "blkModeLength")
            ).toBe(7);
            expect(
                createdBlocks.currentmode.updateParameter(logo, turtleIndex, "blkCurrentMode")
            ).toBe("minor");
            expect(createdBlocks.key.updateParameter(logo, turtleIndex, "blkKey")).toBe("G");
        });
    });

    describe("IntervalNumberBlock", () => {
        it("returns interval number", () => {
            const blk = "blk1";
            activity.blocks.blockList[blk] = { connections: [null] };

            expect(createdBlocks.intervalnumber.arg(logo, turtleIndex, blk)).toBe(5);
        });

        it("pushes to statusFields when inStatusMatrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList.blk1 = { connections: ["print1"] };
            activity.blocks.blockList.print1 = { name: "print" };
            createdBlocks.intervalnumber.arg(logo, turtleIndex, "blk1");
            expect(logo.statusFields).toContainEqual(["blk1", "intervalnumber"]);
        });
    });

    describe("CurrentIntervalBlock", () => {
        it("returns current interval", () => {
            const blk = "blk2";
            activity.blocks.blockList[blk] = { connections: [null] };

            expect(createdBlocks.currentinterval.arg(logo, turtleIndex, blk)).toBe(7);
        });

        it("pushes to statusFields when inStatusMatrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList.blk1 = { connections: ["print1"] };
            activity.blocks.blockList.print1 = { name: "print" };
            createdBlocks.currentinterval.arg(logo, turtleIndex, "blk1");
            expect(logo.statusFields).toContainEqual(["blk1", "currentinterval"]);
        });
    });

    describe("ModeLengthBlock", () => {
        it("returns mode length", () => {
            const blk = "blk4";
            activity.blocks.blockList[blk] = { connections: [null] };

            expect(createdBlocks.modelength.arg(logo, turtleIndex, blk)).toBe(7);
        });

        it("pushes to statusFields when inStatusMatrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList.blk1 = { connections: ["print1"] };
            activity.blocks.blockList.print1 = { name: "print" };
            createdBlocks.modelength.arg(logo, turtleIndex, "blk1");
            expect(logo.statusFields).toContainEqual(["blk1", "modelength"]);
        });
    });

    describe("CurrentModeBlock", () => {
        it("returns current mode", () => {
            const blk = "blk6";
            activity.blocks.blockList[blk] = { connections: [null] };
            expect(createdBlocks.currentmode.arg(logo, turtleIndex, blk)).toBe("major");
        });

        it("pushes to statusFields when inStatusMatrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList.blk1 = { connections: ["print1"] };
            activity.blocks.blockList.print1 = { name: "print" };
            createdBlocks.currentmode.arg(logo, turtleIndex, "blk1");
            expect(logo.statusFields).toContainEqual(["blk1", "currentmode"]);
        });
    });

    describe("KeyBlock", () => {
        it("returns current key", () => {
            const blk = "blk5";
            activity.blocks.blockList[blk] = { connections: [null] };

            expect(createdBlocks.key.arg(logo, turtleIndex, blk)).toBe("C");
        });

        it("pushes to statusFields when inStatusMatrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList.blk1 = { connections: ["print1"] };
            activity.blocks.blockList.print1 = { name: "print" };
            createdBlocks.key.arg(logo, turtleIndex, "blk1");
            expect(logo.statusFields).toContainEqual(["blk1", "key"]);
        });
    });

    describe("SetTemperamentBlock", () => {
        it("calls setTemperament", () => {
            createdBlocks.settemperament.flow(["equal", "C", 4], logo, turtleIndex, "blk");
            expect(Singer.IntervalsActions.setTemperament).toHaveBeenCalledWith("equal", "C", 4);
        });
    });

    describe("TemperamentLengthBlock", () => {
        it("creates the temperamentlength block", () => {
            expect(createdBlocks.temperamentlength).toBeDefined();
        });

        it("returns temperament length via arg()", () => {
            Singer.IntervalsActions.getTemperamentLength = jest.fn(() => 19);
            const result = createdBlocks.temperamentlength.arg(logo, turtleIndex, "blk");
            expect(result).toBe(19);
        });

        it("registers status field when under print in status matrix", () => {
            logo.inStatusMatrix = true;
            activity.blocks.blockList.blk = { connections: ["print1"] };
            activity.blocks.blockList.print1 = { name: "print" };
            createdBlocks.temperamentlength.arg(logo, turtleIndex, "blk");
            expect(logo.statusFields).toContainEqual(["blk", "temperamentlength"]);
            logo.inStatusMatrix = false;
        });
    });

    describe("SemitoneIntervalBlock", () => {
        it("sets interval and returns child block", () => {
            const result = createdBlocks.semitoneinterval.flow(
                [5, "childBlk"],
                logo,
                turtleIndex,
                "blk"
            );
            expect(Singer.IntervalsActions.setSemitoneInterval).toHaveBeenCalledWith(
                5,
                turtleIndex,
                "blk"
            );
            expect(result).toEqual(["childBlk", 1]);
        });

        it("returns undefined when child block is missing", () => {
            const result = createdBlocks.semitoneinterval.flow(
                [5, undefined],
                logo,
                turtleIndex,
                "blk"
            );
            expect(result).toBeUndefined();
        });
    });

    describe("DoublyBlock", () => {
        it("returns 0 and shows error on null connection", () => {
            activity.blocks.blockList.blk1 = { connections: [null, null] };
            const result = createdBlocks.doubly.arg(logo, turtleIndex, "blk1", null);
            expect(result).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input", "blk1");
        });

        it("adds 1 for augmented intervalname", () => {
            activity.blocks.blockList.blk1 = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "intervalname", value: "augmented" };
            logo.parseArg = jest.fn(() => 5);
            const result = createdBlocks.doubly.arg(logo, turtleIndex, "blk1", null);
            expect(result).toBe(6); // 5 + 1
        });

        it("subtracts 1 for diminished intervalname", () => {
            activity.blocks.blockList.blk1 = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "intervalname", value: "diminished" };
            logo.parseArg = jest.fn(() => 5);
            const result = createdBlocks.doubly.arg(logo, turtleIndex, "blk1", null);
            expect(result).toBe(4); // 5 - 1
        });

        it("doubles number values", () => {
            activity.blocks.blockList.blk1 = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "number", connections: [null, null] };
            logo.parseArg = jest.fn(() => 3);
            const result = createdBlocks.doubly.arg(logo, turtleIndex, "blk1", null);
            expect(result).toBe(6); // 3 * 2
        });

        it("duplicates string values", () => {
            activity.blocks.blockList.blk1 = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "text", connections: [null, null] };
            logo.parseArg = jest.fn(() => "la");
            const result = createdBlocks.doubly.arg(logo, turtleIndex, "blk1", null);
            expect(result).toBe("lala");
        });

        it("returns 0 for trailing doubly chain", () => {
            activity.blocks.blockList.blk1 = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "doubly", connections: [null, null] };
            const result = createdBlocks.doubly.arg(logo, turtleIndex, "blk1", null);
            expect(result).toBe(0);
        });
    });

    describe("ScalarIntervalBlock", () => {
        it("sets interval and returns child block", () => {
            const result = createdBlocks.interval.flow([3, "childBlk"], logo, turtleIndex, "blk");
            expect(Singer.IntervalsActions.setScalarInterval).toHaveBeenCalledWith(
                3,
                turtleIndex,
                "blk"
            );
            expect(result).toEqual(["childBlk", 1]);
        });

        it("returns undefined when child block is missing", () => {
            const result = createdBlocks.interval.flow([3, undefined], logo, turtleIndex, "blk");
            expect(result).toBeUndefined();
        });
    });

    describe("ChordIntervalBlock", () => {
        it("sets intervals and returns child block", () => {
            global.CHORDNAMES = ["major"];
            global.CHORDVALUES = [
                [
                    [0, 0],
                    [Number.NaN, 4],
                    [0, 7]
                ]
            ];
            const result = createdBlocks.chordinterval.flow(
                ["major", "childBlk"],
                logo,
                turtleIndex,
                "blk"
            );
            expect(Singer.IntervalsActions.setChordInterval).toHaveBeenCalledTimes(1);
            expect(Singer.IntervalsActions.setChordInterval).toHaveBeenCalledWith(
                [0, 7],
                turtleIndex,
                "blk"
            );
            expect(result).toEqual(["childBlk", 1]);
        });

        it("falls back to default chord", () => {
            global.CHORDNAMES = ["major"];
            global.CHORDVALUES = [
                [
                    [0, 4],
                    [0, 7]
                ]
            ];
            createdBlocks.chordinterval.flow(["unknown", "childBlk"], logo, turtleIndex, "blk");
            expect(Singer.IntervalsActions.setChordInterval).toHaveBeenCalledTimes(2);
        });
    });

    describe("RatioIntervalBlock", () => {
        it("shows error when input block is missing", () => {
            activity.blocks.blockList.blkRatio = { connections: [null, null] };
            const result = createdBlocks.ratiointerval.flow(
                [2, "childBlk"],
                logo,
                turtleIndex,
                "blkRatio"
            );
            expect(activity.errorMsg).toHaveBeenCalledWith("No input", "blkRatio");
            expect(Singer.IntervalsActions.setRatioInterval).toHaveBeenCalledWith(
                1,
                turtleIndex,
                "blkRatio"
            );
            expect(result).toEqual(["childBlk", 1]);
        });

        it("uses intervalname ratio value", () => {
            activity.blocks.blockList.blkRatio = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "intervalname", value: "fifth" };
            createdBlocks.ratiointerval.flow([9, "childBlk"], logo, turtleIndex, "blkRatio");
            expect(Singer.IntervalsActions.setRatioInterval).toHaveBeenCalledWith(
                1.5,
                turtleIndex,
                "blkRatio"
            );
        });

        it("normalizes invalid ratios", () => {
            activity.blocks.blockList.blkRatio = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "number", value: 0 };
            for (const [badInput, expectedMsg] of [
                [0, "Ratio must be a number greater than 0"],
                [-5, "Ratio must be a number greater than 0"],
                [Infinity, NANERRORMSG],
                [-Infinity, NANERRORMSG],
                [NaN, NANERRORMSG],
                ["abc", NANERRORMSG],
                [null, NOINPUTERRORMSG],
                [undefined, NOINPUTERRORMSG]
            ]) {
                activity.errorMsg.mockClear();
                Singer.IntervalsActions.setRatioInterval.mockClear();
                const res = createdBlocks.ratiointerval.flow(
                    [badInput, "childBlk"],
                    logo,
                    turtleIndex,
                    "blkRatio"
                );
                expect(res).toEqual(["childBlk", 1]);
                expect(activity.errorMsg).toHaveBeenCalledWith(expectedMsg, "blkRatio");
                expect(Singer.IntervalsActions.setRatioInterval).toHaveBeenCalledWith(
                    1,
                    turtleIndex,
                    "blkRatio"
                );
            }
        });

        it("passes valid positive finite ratio without error", () => {
            activity.blocks.blockList.blkRatio = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "number", value: 1.5 };
            const res = createdBlocks.ratiointerval.flow(
                [1.5, "childBlk"],
                logo,
                turtleIndex,
                "blkRatio"
            );
            expect(res).toEqual(["childBlk", 1]);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(Singer.IntervalsActions.setRatioInterval).toHaveBeenCalledWith(
                1.5,
                turtleIndex,
                "blkRatio"
            );
        });

        it("falls back when interval name is unknown", () => {
            activity.blocks.blockList.blkRatio = { connections: [null, "conn1"] };
            activity.blocks.blockList.conn1 = { name: "intervalname", value: "unknown-interval" };
            const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});

            createdBlocks.ratiointerval.flow([9, "childBlk"], logo, turtleIndex, "blkRatio");

            expect(Singer.IntervalsActions.setRatioInterval).toHaveBeenCalledWith(
                1,
                turtleIndex,
                "blkRatio"
            );
            logSpy.mockRestore();
        });
    });

    describe("MovableBlock", () => {
        it("sets movable do", () => {
            createdBlocks.movable.flow([true], logo, turtleIndex, "blk3");

            expect(Singer.IntervalsActions.setMovableDo).toHaveBeenCalledWith(true, turtleIndex);
        });

        it("ignores invalid arg length", () => {
            createdBlocks.movable.flow([], logo, turtleIndex, "blk");
            expect(Singer.IntervalsActions.setMovableDo).not.toHaveBeenCalled();
        });
    });

    describe("SetKeyBlock", () => {
        it("updates turtle key signature", () => {
            const turtle = { singer: { keySignature: "" } };
            activity.turtles.ithTurtle = jest.fn(() => turtle);
            createdBlocks.setkey.flow(["D minor"], logo, turtleIndex);
            expect(turtle.singer.keySignature).toBe("D minor");
        });

        it("ignores invalid arg length", () => {
            const turtle = { singer: { keySignature: "C major" } };
            activity.turtles.ithTurtle = jest.fn(() => turtle);
            createdBlocks.setkey.flow([], logo, turtleIndex);
            expect(turtle.singer.keySignature).toBe("C major");
        });
    });

    describe("SetKey2Block", () => {
        it("constructor handles beginner Japanese help branch", () => {
            createdBlocks = {};
            activity.beginnerMode = true;
            DummyFlowBlock.prototype.lang = "ja";

            setupIntervalsBlocks(activity);

            expect(createdBlocks.setkey2).toBeDefined();

            DummyFlowBlock.prototype.lang = undefined;
        });

        it("sets key and mode", () => {
            activity.blocks.blockList.blkKey2 = { connections: [null, null, "modeConn"] };
            createdBlocks.setkey2.flow(["D", "minor"], logo, turtleIndex, "blkKey2");
            expect(logo.modeBlock).toBe("modeConn");
            expect(Singer.IntervalsActions.setKey).toHaveBeenCalledWith(
                "D",
                "minor",
                turtleIndex,
                "blkKey2"
            );
        });

        it("updates notation inside mode widget", () => {
            const turtle = { singer: { keySignature: "" } };
            activity.turtles.ithTurtle = jest.fn(() => turtle);
            logo.insideModeWidget = true;
            activity.blocks.blockList.blkKey2 = { connections: [null, null, "modeConn"] };
            createdBlocks.setkey2.flow(["E", "dorian"], logo, turtleIndex, "blkKey2");
            expect(turtle.singer.keySignature).toBe("E major");
            expect(logo.notation.notationKey).toHaveBeenCalledWith(0, "E", "major");
        });

        it("ignores invalid arg length", () => {
            activity.blocks.blockList.blkKey2 = { connections: [null, null, "modeConn"] };
            createdBlocks.setkey2.flow(["C"], logo, turtleIndex, "blkKey2");
            expect(Singer.IntervalsActions.setKey).not.toHaveBeenCalled();
        });

        it("reports missing input instead of setting a key when the key slot is empty", () => {
            activity.blocks.blockList.blkKey2 = { connections: [null, null, "modeConn"] };
            createdBlocks.setkey2.flow([null, "major"], logo, turtleIndex, "blkKey2");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input", "blkKey2");
            expect(Singer.IntervalsActions.setKey).not.toHaveBeenCalled();
        });
    });

    describe("DefineModeBlock", () => {
        it("sets mode and returns child block", () => {
            const result = createdBlocks.definemode.flow(
                ["custom", "childBlk"],
                logo,
                turtleIndex,
                "blk"
            );
            expect(Singer.IntervalsActions.defineMode).toHaveBeenCalledWith(
                "custom",
                turtleIndex,
                "blk"
            );
            expect(result).toEqual(["childBlk", 1]);
        });

        it("returns undefined when child block is missing", () => {
            const result = createdBlocks.definemode.flow(
                ["custom", undefined],
                logo,
                turtleIndex,
                "blk"
            );
            expect(result).toBeUndefined();
        });
    });

    describe("MeasureIntervalSemitonesBlock", () => {
        it("errors when no input block", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, null] };
            const result = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );
            expect(result).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input", "blkMeasure");
        });

        it("returns measured semitone distance", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
            });

            const result = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );

            expect(result).toBe(7);
            expect(turtleState.painter.doPenUp).toHaveBeenCalled();
            expect(turtleState.painter.doSetXY).toHaveBeenCalledWith(10, 20);
            expect(turtleState.painter.doSetHeading).toHaveBeenCalledWith(90);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(
                logo,
                turtleIndex,
                "child",
                true,
                [],
                0
            );
            expect(logo.runWithoutNotation).toHaveBeenCalledWith(turtleIndex, expect.any(Function));
        });

        it("asks the singer for semi-tones and rounds what it measures", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            let marker;
            logo.runFromBlockNow = jest.fn(() => {
                marker = last(turtleState.singer.justMeasuring);
                // C4 and E4 in 19 EDO, in semi-tones from A4.
                turtleState.singer.firstPitch.push(-9.0);
                turtleState.singer.lastPitch.push(-5.21);
            });

            const result = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );

            expect(marker).toBe("semitones");
            expect(result).toBe(4);
        });

        it("shows error when two pitches are missing", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn();

            const result = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );

            expect(result).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You must use two pitch blocks when measuring an interval."
            );
        });

        it("cleans up orphan pitch and prevents poisoning subsequent measurements when only one pitch is provided", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(50);
            });

            const res1 = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );
            expect(res1).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You must use two pitch blocks when measuring an interval."
            );
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);

            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
            });

            const res2 = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );
            expect(res2).toBe(7);
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);
        });

        it("restores turtle state, suppressOutput and measuring flags when execution throws", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            turtleState.running = false;
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
                throw new Error("Execution aborted");
            });

            expect(() => {
                createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");
            }).toThrow("Execution aborted");

            expect(turtleState.singer.suppressOutput).toBe(false);
            expect(turtleState.singer.justMeasuring).toEqual([]);
            expect(turtleState.singer.justCounting).toEqual([]);
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);
            expect(turtleState.running).toBe(false);
        });

        it("preserves pre-existing pitch and measuring entries after measurement", () => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            turtleState.singer.firstPitch.push(40);
            turtleState.singer.lastPitch.push(41);
            turtleState.singer.justMeasuring.push(true);
            turtleState.singer.justCounting.push(true);
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
            });

            const res = createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");

            expect(res).toBe(7);
            expect(turtleState.singer.firstPitch).toEqual([40]);
            expect(turtleState.singer.lastPitch).toEqual([41]);
            expect(turtleState.singer.justMeasuring).toEqual([true]);
            expect(turtleState.singer.justCounting).toEqual([true]);
        });
    });

    describe("MeasureIntervalScalarBlock", () => {
        it("errors when no input block", () => {
            activity.blocks.blockList.blkMeasureScalar = { connections: [null, null] };
            const result = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasureScalar"
            );
            expect(result).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input", "blkMeasureScalar");
        });

        it("returns measured scalar distance", () => {
            activity.blocks.blockList.blkMeasureScalar = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
            });

            const result = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasureScalar"
            );

            expect(result).toBe(3);
            expect(Singer.scalarDistance).toHaveBeenCalledWith(logo, turtleIndex, 60, 67);
            expect(logo.runWithoutNotation).toHaveBeenCalledWith(turtleIndex, expect.any(Function));
        });

        it("shows error when two pitches are missing", () => {
            activity.blocks.blockList.blkMeasureScalar = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn();

            const result = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasureScalar"
            );

            expect(result).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You must use two pitch blocks when measuring an interval."
            );
        });

        it("cleans up orphan pitch and prevents poisoning subsequent scalar measurements when only one pitch is provided", () => {
            activity.blocks.blockList.blkMeasureScalar = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(50);
            });

            const res1 = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasureScalar"
            );
            expect(res1).toBe(0);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You must use two pitch blocks when measuring an interval."
            );
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);

            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
            });

            const res2 = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasureScalar"
            );
            expect(res2).toBe(3);
            expect(Singer.scalarDistance).toHaveBeenCalledWith(logo, turtleIndex, 60, 67);
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);
        });

        it("restores turtle state, suppressOutput and measuring flags when scalar execution throws", () => {
            activity.blocks.blockList.blkMeasureScalar = { connections: [null, "child"] };
            turtleState.running = false;
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
                throw new Error("Execution aborted");
            });

            expect(() => {
                createdBlocks.measureintervalscalar.arg(logo, turtleIndex, "blkMeasureScalar");
            }).toThrow("Execution aborted");

            expect(turtleState.singer.suppressOutput).toBe(false);
            expect(turtleState.singer.justMeasuring).toEqual([]);
            expect(turtleState.singer.justCounting).toEqual([]);
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);
            expect(turtleState.running).toBe(false);
        });

        it("preserves pre-existing pitch and measuring entries after scalar measurement", () => {
            activity.blocks.blockList.blkMeasureScalar = { connections: [null, "child"] };
            turtleState.singer.firstPitch.push(40);
            turtleState.singer.lastPitch.push(41);
            turtleState.singer.justMeasuring.push(true);
            turtleState.singer.justCounting.push(true);
            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
            });

            const res = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasureScalar"
            );

            expect(res).toBe(3);
            expect(Singer.scalarDistance).toHaveBeenCalledWith(logo, turtleIndex, 60, 67);
            expect(turtleState.singer.firstPitch).toEqual([40]);
            expect(turtleState.singer.lastPitch).toEqual([41]);
            expect(turtleState.singer.justMeasuring).toEqual([true]);
            expect(turtleState.singer.justCounting).toEqual([true]);
        });
    });

    describe("ArpeggioBlock", () => {
        it("returns undefined when child block is missing", () => {
            const result = createdBlocks.arpeggio.flow(
                ["major", undefined],
                logo,
                turtleIndex,
                "blkArp",
                null
            );
            expect(result).toBeUndefined();
        });

        it("queues blocks and stores disconnected connections", () => {
            activity.blocks.blockList.blkArp = { name: "arpeggio", connections: [null] };
            activity.blocks.blockList.child1 = {
                name: "note",
                connections: ["blkArp", null, "child2"]
            };
            activity.blocks.blockList.child2 = {
                name: "note",
                connections: ["child1", null, null]
            };
            activity.blocks.findBottomBlock = jest.fn(() => "child2");

            createdBlocks.arpeggio.flow(["major", "child1"], logo, turtleIndex, "blkArp", "arg");

            expect(turtleState.singer.duplicateFactor).toBe(2);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "blkArp",
                turtleIndex,
                "_duplicate_0_blkArp_1"
            );
            expect(logo.setTurtleListener).toHaveBeenCalled();
            expect(global.Queue).toHaveBeenCalled();
            expect(logo.connectionStore[0].blkArp.length).toBeGreaterThan(0);
        });

        it("reuses another turtle connectionStore", () => {
            logo.connectionStore = {
                0: {},
                1: {
                    blkArp: [["hidden1", 1, "real1"]]
                }
            };
            activity.blocks.blockList.blkArp = { name: "arpeggio", connections: [null] };
            activity.blocks.blockList.hidden1 = {
                name: "hidden",
                connections: ["real1", null, null]
            };
            activity.blocks.blockList.real1 = { name: "note", connections: [null, null, null] };

            createdBlocks.arpeggio.flow(
                ["major", "childIgnored"],
                logo,
                turtleIndex,
                "blkArp",
                "arg"
            );

            expect(global.Queue).toHaveBeenCalledWith("real1", 2, "blkArp", "arg");
            expect(logo.connectionStore[0].blkArp.length).toBe(1);
        });

        it("handles hidden block disconnection path", () => {
            activity.blocks.blockList.blkArp = { name: "arpeggio", connections: [null] };
            activity.blocks.blockList.child1 = {
                name: "note",
                connections: ["blkArp", null, "hidden1"]
            };
            activity.blocks.blockList.hidden1 = {
                name: "hidden",
                connections: ["child1", "child2", null]
            };
            activity.blocks.blockList.child2 = {
                name: "note",
                connections: ["hidden1", null, null]
            };
            activity.blocks.findBottomBlock = jest.fn(() => "child2");

            createdBlocks.arpeggio.flow(["major", "child1"], logo, turtleIndex, "blkArp", "arg");

            expect(logo.connectionStore[0].blkArp.length).toBeGreaterThan(0);
            expect(activity.blocks.blockList.hidden1.connections[1]).toBeNull();
        });

        it("listener restores disconnected links synchronously without polling", () => {
            activity.blocks.blockList.blkArp = { name: "arpeggio", connections: [null] };
            activity.blocks.blockList.child1 = {
                name: "note",
                connections: ["blkArp", null, "child2"]
            };
            activity.blocks.blockList.child2 = {
                name: "note",
                connections: ["child1", null, null]
            };
            activity.blocks.findBottomBlock = jest.fn(() => "child2");

            createdBlocks.arpeggio.flow(["major", "child1"], logo, turtleIndex, "blkArp", "arg");

            activity.blocks.blockList.child1.connections[2] = null;
            activity.blocks.blockList.child2.connections[0] = null;
            const listener =
                logo.setTurtleListener.mock.calls[logo.setTurtleListener.mock.calls.length - 1][2];

            jest.useFakeTimers();
            expect(listener()).toBeUndefined();
            expect(jest.getTimerCount()).toBe(0);
            jest.useRealTimers();

            expect(activity.blocks.blockList.child1.connections[2]).toBe("child2");
            expect(activity.blocks.blockList.child2.connections[0]).toBe("child1");
            expect(turtleState.singer.duplicateFactor).toBe(1);
            expect(logo.connectionStoreLock).toBe(false);
        });

        it.each(["sequential", "first exits first", "second exits first"])(
            "queues the shared arpeggio body for both turtles (%s)",
            order => {
                activity.blocks.blockList = {
                    blkArp: { name: "arpeggio", connections: [null] },
                    child1: { name: "note", connections: ["blkArp", null, "child2"] },
                    child2: { name: "note", connections: ["child1", null, null] }
                };
                activity.blocks.findBottomBlock.mockReturnValue("child2");
                logo.connectionStore[1] = {};
                const secondTurtle = {
                    ...turtleState,
                    singer: { ...turtleState.singer },
                    queue: [],
                    parentFlowQueue: []
                };
                activity.turtles.ithTurtle = id => (id === 0 ? turtleState : secondTurtle);

                const enter = turtle => {
                    global.Queue.mockClear();
                    createdBlocks.arpeggio.flow(["major", "child1"], logo, turtle, "blkArp", "arg");
                    expect(global.Queue.mock.calls).toEqual([
                        ["child2", 2, "blkArp", "arg"],
                        ["child1", 2, "blkArp", "arg"]
                    ]);
                    return logo.setTurtleListener.mock.lastCall[2];
                };

                const finishFirst = enter(0);
                if (order === "sequential") {
                    finishFirst();
                    enter(1)();
                } else {
                    const finishSecond = enter(1);
                    const secondExitsFirst = order === "second exits first";
                    (secondExitsFirst ? finishSecond : finishFirst)();
                    expect(activity.blocks.blockList.child1.connections[2]).toBeNull();
                    const remaining = secondExitsFirst ? 0 : 1;
                    expect(logo.connectionStore[remaining].blkArp).toHaveLength(2);
                    (secondExitsFirst ? finishFirst : finishSecond)();
                }

                expect(activity.blocks.blockList.child1.connections[2]).toBe("child2");
                expect(activity.blocks.blockList.child2.connections[0]).toBe("child1");
                expect(logo.connectionStore).toEqual({ 0: {}, 1: {} });
            }
        );

        test.each([2, 3])(
            "Arpeggio handles recursive completion with outer factor %i",
            outerFactor => {
                jest.replaceProperty(global, "CHORDNAMES", ["major", "outer"]);
                jest.replaceProperty(global, "CHORDVALUES", [
                    global.CHORDVALUES[0],
                    Array.from({ length: outerFactor }, () => [0, 0])
                ]);
                activity.blocks.blockList = {
                    0: { name: "arpeggio", connections: [null, null, 1, 2] },
                    1: { name: "if", connections: [0, null, null, null] },
                    2: { name: "hidden", connections: [0, null] }
                };
                activity.blocks.findBottomBlock.mockReturnValue(1);

                // A recursive Action re-enters the same clamp on the same turtle.
                createdBlocks.arpeggio.flow(["outer", 1], logo, 0, 0, "arg");
                turtleState.singer.arpeggioIndex = 1;
                createdBlocks.arpeggio.flow(["major", 1], logo, 0, 0, "arg");
                expect(turtleState.singer.duplicateFactor).toBe(outerFactor * 2);

                const [[, , outerSignal], [, , innerSignal]] = logo.setDispatchBlock.mock.calls;
                expect(outerSignal).not.toBe(innerSignal);
                const listeners = new Map(
                    logo.setTurtleListener.mock.calls.map(([, name, listener]) => [name, listener])
                );
                listeners.get(innerSignal)();
                expect(logo.connectionStore[0][0]).toEqual([[1, 3, null]]);
                expect(turtleState.singer.duplicateFactor).toBe(outerFactor);
                expect(turtleState.singer.arpeggio).toEqual(global.CHORDVALUES[1]);
                expect(turtleState.singer.arpeggioIndex).toBe(1);
                listeners.get(outerSignal)();
                expect(logo.connectionStore[0]).toEqual({});
                expect(turtleState.singer.duplicateFactor).toBe(1);
                expect(turtleState.singer.arpeggio).toEqual([]);
                expect(turtleState.singer.arpeggioIndex).toBe(0);
                expect(logo.connectionStoreLock).toBe(false);
            }
        );

        it("listener releases lock when restoration throws", () => {
            activity.blocks.blockList.blkArp = { name: "arpeggio", connections: [null] };
            activity.blocks.blockList.child1 = {
                name: "note",
                connections: ["blkArp", null, null]
            };
            activity.blocks.findBottomBlock = jest.fn(() => "child1");

            createdBlocks.arpeggio.flow(["major", "child1"], logo, turtleIndex, "blkArp", "arg");
            logo.connectionStore[0].blkArp = [["missing", 0, null]];
            const listener =
                logo.setTurtleListener.mock.calls[logo.setTurtleListener.mock.calls.length - 1][2];

            expect(() => listener()).toThrow();
            expect(logo.connectionStoreLock).toBe(false);
        });
    });

    describe("Pattern D Save/Restore Logic (Heap/Dict)", () => {
        beforeEach(() => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            logo.runFromBlockNow = jest.fn();
        });

        it.each(["measureintervalsemitones", "measureintervalscalar"])(
            "%s restores the meter state along with notesPlayed",
            blockName => {
                logo.turtleHeaps = { [turtleIndex]: [] };
                logo.turtleDicts = { [turtleIndex]: {} };
                const anchor = { wholeNotes: 0.75, measures: 1 };
                turtleState.singer.meterAnchor = anchor;
                // The measured stack changes to 3/4 and stays there.
                logo.runFromBlockNow = jest.fn(() => {
                    Object.assign(turtleState.singer, {
                        beatsPerMeasure: 3,
                        meterAnchor: { wholeNotes: 2, measures: 3 },
                        beatList: [1]
                    });
                });

                createdBlocks[blockName].arg(logo, turtleIndex, "blkMeasure");

                expect(turtleState.singer).toMatchObject({
                    beatsPerMeasure: 4,
                    noteValuePerBeat: 4,
                    meterAnchor: anchor,
                    beatList: [1, 3],
                    defaultStrongBeats: true
                });
            }
        );

        it.each(["measureintervalsemitones", "measureintervalscalar"])(
            "%s isolates enclosing clamp signals and their exclusions",
            blockName => {
                logo.turtleHeaps = { [turtleIndex]: [] };
                logo.turtleDicts = { [turtleIndex]: {} };
                const enclosingSignals = { 7: ["_transposition_0", "_multiplybeat_0"] };
                const enclosingExclusions = { 7: [0] };
                turtleState.endOfClampSignals = enclosingSignals;
                turtleState.butNotThese = enclosingExclusions;
                logo.runFromBlockNow = jest.fn(() => {
                    expect(turtleState.endOfClampSignals).toEqual({});
                    expect(turtleState.butNotThese).toEqual({});
                    turtleState.endOfClampSignals[7] = ["_inner"];
                });

                createdBlocks[blockName].arg(logo, turtleIndex, "blkMeasure");

                expect(turtleState.endOfClampSignals).toBe(enclosingSignals);
                expect(turtleState.butNotThese).toBe(enclosingExclusions);
            }
        );

        it("Heap absent before measurement: the heap is restored as an empty array, not an object", () => {
            logo.turtleHeaps = {};
            logo.turtleDicts = { [turtleIndex]: {} };
            // The measured run fills a heap the turtle did not have; restoring
            // it must leave an empty array behind, not an object.
            logo.runFromBlockNow = jest.fn(() => {
                logo.turtleHeaps[turtleIndex] = [8, 9];
            });

            createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");

            expect(logo.turtleHeaps[turtleIndex]).toEqual([]);
            expect(Array.isArray(logo.turtleHeaps[turtleIndex])).toBe(true);

            // The restored heap must still behave like a heap: an object fallback
            // makes the next push block throw "push is not a function".
            logo.turtleHeaps[turtleIndex].push(42);
            expect(logo.turtleHeaps[turtleIndex]).toEqual([42]);
        });

        it("Heap absent before a scalar measurement: the heap is restored as an empty array", () => {
            logo.turtleHeaps = {};
            logo.turtleDicts = { [turtleIndex]: {} };
            logo.runFromBlockNow = jest.fn(() => {
                logo.turtleHeaps[turtleIndex] = [8, 9];
            });

            createdBlocks.measureintervalscalar.arg(logo, turtleIndex, "blkMeasure");

            expect(logo.turtleHeaps[turtleIndex]).toEqual([]);
            expect(Array.isArray(logo.turtleHeaps[turtleIndex])).toBe(true);
        });

        it("Empty heap before measurement: heap entries added while measuring are discarded", () => {
            logo.turtleHeaps = { [turtleIndex]: [] };
            logo.turtleDicts = { [turtleIndex]: {} };
            logo.runFromBlockNow = jest.fn(() => {
                logo.turtleHeaps[turtleIndex].push(1, 2);
            });

            createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");

            expect(logo.turtleHeaps[turtleIndex]).toEqual([]);
            expect(Array.isArray(logo.turtleHeaps[turtleIndex])).toBe(true);
        });

        it("Heap present before measurement: logo.turtleHeaps[turtle] is [1, 2, 3] and should be deep cloned", () => {
            const originalHeap = [1, 2, 3];
            logo.turtleHeaps = { [turtleIndex]: originalHeap };
            logo.turtleDicts = { [turtleIndex]: {} };
            // Mutate in place and by reassignment so the assertions below fail
            // if restoration is skipped.
            logo.runFromBlockNow = jest.fn(() => {
                logo.turtleHeaps[turtleIndex].push(99);
                logo.turtleHeaps[turtleIndex][0] = -1;
            });

            createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");

            // Compared against a literal: the run above mutates originalHeap,
            // and the restored heap must be the pre-run snapshot, not that.
            expect(logo.turtleHeaps[turtleIndex]).toEqual([1, 2, 3]);
            expect(logo.turtleHeaps[turtleIndex]).not.toBe(originalHeap);
        });

        it("Dict absent before measurement: logo.turtleDicts[turtle] is not set (key absent) and should be {} after cycle", () => {
            logo.turtleHeaps = { [turtleIndex]: [] };
            logo.turtleDicts = {};

            createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");

            expect(logo.turtleDicts[turtleIndex]).toEqual({});
        });

        it("Dict present before measurement: logo.turtleDicts[turtle] is {a: 1} and should be deep cloned", () => {
            logo.turtleHeaps = { [turtleIndex]: [] };
            const originalDict = { a: 1 };
            logo.turtleDicts = { [turtleIndex]: originalDict };

            createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure");

            expect(logo.turtleDicts[turtleIndex]).toEqual(originalDict);
            expect(logo.turtleDicts[turtleIndex]).not.toBe(originalDict);
        });

        it.each([
            ["existing entries, normal run", 42, false],
            ["existing entries, aborted run", 42, true],
            ["no entries yet, normal run", undefined, false],
            ["no entries yet, aborted run", undefined, true]
        ])(
            "Changes to a mouse's own entries while measuring are discarded: %s",
            (_case, score, aborts) => {
                logo.mouseDicts = score ? { [turtleIndex]: { 0: { score } } } : {};
                const scoresAtStart = [];
                logo.runFromBlockNow = jest.fn(() => {
                    const entries = (logo.mouseDicts[turtleIndex] ??= {});
                    scoresAtStart.push(entries[0]?.score);
                    (entries[0] ??= {}).score = -1;
                    if (aborts) throw new Error("Inner failure");
                });

                // The second measurement must not see what the first one changed.
                for (let run = 0; run < 2; run++) {
                    const measurement = expect(() =>
                        createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure")
                    );
                    if (aborts) measurement.toThrow("Inner failure");
                    else measurement.not.toThrow();

                    expect(logo.mouseDicts[turtleIndex]).toEqual(score ? { 0: { score } } : {});
                }
                expect(scoresAtStart).toEqual([score, score]);
            }
        );
    });

    describe("Musical and Painter state restoration during measurement", () => {
        beforeEach(() => {
            activity.blocks.blockList.blkMeasure = { connections: [null, "child"] };
            Object.assign(turtleState.singer, {
                keySignature: "C major",
                movable: false,
                transposition: 2,
                scalarTransposition: 1,
                lastNotePlayed: ["E4", 4],
                previousNotePlayed: ["C4", 4],
                lastNoteTransposition: 2,
                lastNoteScalarTransposition: 1,
                currentOctave: 4,
                register: 0,
                _pitchNumberOffset: {
                    pitch: "C",
                    octave: 4,
                    keySignature: "C major",
                    temperament: "equal:12",
                    value: 39
                }
            });
            turtleState.painter.canvasColor = "#ff0031";
        });

        it.each(["measureintervalsemitones", "measureintervalscalar"])(
            "%s restores musical context, pitch-number offset, and canvasColor after measurement",
            blockName => {
                const origLastNote = turtleState.singer.lastNotePlayed;
                const origPrevNote = turtleState.singer.previousNotePlayed;
                const origOffset = turtleState.singer._pitchNumberOffset;

                logo.runFromBlockNow = jest.fn(() => {
                    turtleState.singer.firstPitch.push(60);
                    turtleState.singer.lastPitch.push(64);
                    turtleState.singer.keySignature = "D major";
                    turtleState.singer.movable = true;
                    turtleState.singer.transposition = 7;
                    turtleState.singer.scalarTransposition = 3;
                    turtleState.singer.lastNotePlayed[0] = "A5";
                    turtleState.singer.previousNotePlayed[0] = "G5";
                    turtleState.singer.lastNoteTransposition = 0;
                    turtleState.singer.lastNoteScalarTransposition = 0;
                    turtleState.singer.currentOctave = 6;
                    turtleState.singer.register = 2;
                    turtleState.singer._pitchNumberOffset.pitch = "E";
                    turtleState.singer._pitchNumberOffset.octave = 5;
                    turtleState.singer._pitchNumberOffset.value = 55;
                    turtleState.painter.color = 30;
                    turtleState.painter.value = 80;
                    turtleState.painter.chroma = 90;
                    turtleState.painter.canvasColor = "#f6ee00";
                });

                const result = createdBlocks[blockName].arg(logo, turtleIndex, "blkMeasure");

                expect(result).toBe(blockName === "measureintervalsemitones" ? 4 : 3);
                expect(turtleState.singer.keySignature).toBe("C major");
                expect(turtleState.singer.movable).toBe(false);
                expect(turtleState.singer.transposition).toBe(2);
                expect(turtleState.singer.scalarTransposition).toBe(1);
                expect(turtleState.singer.lastNotePlayed).toEqual(["E4", 4]);
                expect(turtleState.singer.lastNotePlayed).not.toBe(origLastNote);
                expect(turtleState.singer.previousNotePlayed).toEqual(["C4", 4]);
                expect(turtleState.singer.previousNotePlayed).not.toBe(origPrevNote);
                expect(turtleState.singer.lastNoteTransposition).toBe(2);
                expect(turtleState.singer.lastNoteScalarTransposition).toBe(1);
                expect(turtleState.singer.currentOctave).toBe(4);
                expect(turtleState.singer.register).toBe(0);
                expect(turtleState.singer._pitchNumberOffset).toEqual({
                    pitch: "C",
                    octave: 4,
                    keySignature: "C major",
                    temperament: "equal:12",
                    value: 39
                });
                expect(turtleState.singer._pitchNumberOffset).not.toBe(origOffset);
                expect(turtleState.painter.color).toBe("blue");
                expect(turtleState.painter.value).toBe(50);
                expect(turtleState.painter.chroma).toBe(25);
                expect(turtleState.painter.canvasColor).toBe("#ff0031");
            }
        );

        it("measureintervalscalar evaluates scalarDistance using the temporary measurement context before restoring", () => {
            let keyDuringScalarDistance;
            let movableDuringScalarDistance;
            let offsetDuringScalarDistance;
            Singer.scalarDistance = jest.fn(() => {
                keyDuringScalarDistance = turtleState.singer.keySignature;
                movableDuringScalarDistance = turtleState.singer.movable;
                offsetDuringScalarDistance = turtleState.singer._pitchNumberOffset.pitch;
                return 2;
            });

            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(64);
                turtleState.singer.keySignature = "F minor";
                turtleState.singer.movable = true;
                turtleState.singer._pitchNumberOffset = {
                    pitch: "F",
                    octave: 3,
                    keySignature: "F minor",
                    temperament: "equal:12",
                    value: 32
                };
            });

            const distance = createdBlocks.measureintervalscalar.arg(
                logo,
                turtleIndex,
                "blkMeasure"
            );

            expect(distance).toBe(2);
            expect(keyDuringScalarDistance).toBe("F minor");
            expect(movableDuringScalarDistance).toBe(true);
            expect(offsetDuringScalarDistance).toBe("F");
            expect(turtleState.singer.keySignature).toBe("C major");
            expect(turtleState.singer.movable).toBe(false);
            expect(turtleState.singer._pitchNumberOffset.pitch).toBe("C");
        });

        it.each(["measureintervalsemitones", "measureintervalscalar"])(
            "%s restores musical state and canvasColor when inner execution throws",
            blockName => {
                const origButNotThese = turtleState.butNotThese;
                turtleState.endOfClampSignals = { 5: ["_transposition_0_5"] };

                logo.runFromBlockNow = jest.fn(() => {
                    turtleState.singer.firstPitch.push(60);
                    turtleState.singer.keySignature = "G major";
                    turtleState.singer.movable = true;
                    turtleState.singer.transposition = 9;
                    turtleState.singer.scalarTransposition = 4;
                    turtleState.singer.lastNotePlayed = ["B5", 8];
                    turtleState.singer.previousNotePlayed = ["A5", 8];
                    turtleState.singer.lastNoteTransposition = 5;
                    turtleState.singer.lastNoteScalarTransposition = 2;
                    turtleState.singer.currentOctave = 6;
                    turtleState.singer.register = 1;
                    turtleState.singer._pitchNumberOffset = {
                        pitch: "G",
                        octave: 5,
                        keySignature: "G major",
                        temperament: "equal:12",
                        value: 58
                    };
                    turtleState.painter.canvasColor = "#00ff00";
                    throw new Error("Inner failure");
                });

                expect(() => {
                    createdBlocks[blockName].arg(logo, turtleIndex, "blkMeasure");
                }).toThrow("Inner failure");

                expect(turtleState.singer.keySignature).toBe("C major");
                expect(turtleState.singer.movable).toBe(false);
                expect(turtleState.singer.transposition).toBe(2);
                expect(turtleState.singer.scalarTransposition).toBe(1);
                expect(turtleState.singer.lastNotePlayed).toEqual(["E4", 4]);
                expect(turtleState.singer.previousNotePlayed).toEqual(["C4", 4]);
                expect(turtleState.singer.lastNoteTransposition).toBe(2);
                expect(turtleState.singer.lastNoteScalarTransposition).toBe(1);
                expect(turtleState.singer.currentOctave).toBe(4);
                expect(turtleState.singer.register).toBe(0);
                expect(turtleState.singer._pitchNumberOffset.pitch).toBe("C");
                expect(turtleState.painter.canvasColor).toBe("#ff0031");
                expect(turtleState.butNotThese).toBe(origButNotThese);
            }
        );

        it.each(["measureintervalsemitones", "measureintervalscalar"])(
            "%s preserves plain numeric pitchNumberOffset on singer mocks",
            blockName => {
                delete turtleState.singer._pitchNumberOffset;
                turtleState.singer.pitchNumberOffset = 39;

                logo.runFromBlockNow = jest.fn(() => {
                    turtleState.singer.firstPitch.push(60);
                    turtleState.singer.lastPitch.push(67);
                    turtleState.singer.pitchNumberOffset = 55;
                });

                createdBlocks[blockName].arg(logo, turtleIndex, "blkMeasure");

                expect(turtleState.singer.pitchNumberOffset).toBe(39);
            }
        );

        it("nested measurements preserve outer measurement musical state and stack entries", () => {
            activity.blocks.blockList.blkOuter = { connections: [null, "outerChild"] };
            activity.blocks.blockList.blkInner = { connections: [null, "innerChild"] };
            let keyAfterInner;

            logo.runFromBlockNow = jest.fn((_l, _t, blk) => {
                if (blk === "outerChild") {
                    turtleState.singer.keySignature = "G major";
                    turtleState.singer.movable = true;
                    turtleState.singer.firstPitch.push(55);
                    createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkInner");
                    keyAfterInner = turtleState.singer.keySignature;
                    turtleState.singer.lastPitch.push(62);
                } else if (blk === "innerChild") {
                    turtleState.singer.keySignature = "F minor";
                    turtleState.singer.movable = false;
                    turtleState.singer.firstPitch.push(60);
                    turtleState.singer.lastPitch.push(63);
                }
            });

            const outerDistance = createdBlocks.measureintervalsemitones.arg(
                logo,
                turtleIndex,
                "blkOuter"
            );

            expect(outerDistance).toBe(7);
            expect(keyAfterInner).toBe("G major");
            expect(turtleState.singer.keySignature).toBe("C major");
            expect(turtleState.singer.movable).toBe(false);
            expect(turtleState.singer.firstPitch).toEqual([]);
            expect(turtleState.singer.lastPitch).toEqual([]);
            expect(turtleState.singer.justMeasuring).toEqual([]);
            expect(turtleState.singer.justCounting).toEqual([]);
        });

        it("removes musical state created during measurement from a sparse singer", () => {
            const { singer } = turtleState;
            delete singer.register;
            delete singer.previousNotePlayed;
            delete singer._pitchNumberOffset;
            Object.setPrototypeOf(singer, { register: 0, previousNotePlayed: null });

            logo.runFromBlockNow = jest.fn(() => {
                singer.firstPitch.push(60);
                singer.lastPitch.push(67);
                Object.assign(singer, {
                    register: 2,
                    previousNotePlayed: ["G4", 4],
                    _pitchNumberOffset: { pitch: "G", octave: 4 },
                    pitchNumberOffset: 46
                });
            });

            expect(
                createdBlocks.measureintervalsemitones.arg(logo, turtleIndex, "blkMeasure")
            ).toBe(7);
            expect(Object.keys(singer)).not.toContain("register");
            expect(Object.keys(singer)).not.toContain("previousNotePlayed");
            expect(singer.register).toBe(0);
            expect(singer.previousNotePlayed).toBeNull();
            expect(singer).not.toHaveProperty("_pitchNumberOffset");
            expect(singer).not.toHaveProperty("pitchNumberOffset");
        });

        it("restores Turtle 0's inherited key after measurement on another turtle", () => {
            const firstSinger = Object.create({ keySignature: "G major" });
            activity.turtles.ithTurtle = index =>
                index === 0 ? { singer: firstSinger } : turtleState;
            logo.modeBlock = "outer";

            logo.runFromBlockNow = jest.fn(() => {
                turtleState.singer.firstPitch.push(60);
                turtleState.singer.lastPitch.push(67);
                firstSinger.keySignature = "D minor";
                logo.modeBlock = "inner";
            });

            expect(createdBlocks.measureintervalsemitones.arg(logo, 1, "blkMeasure")).toBe(7);
            expect(Object.keys(firstSinger)).not.toContain("keySignature");
            expect(firstSinger.keySignature).toBe("G major");
            expect(logo.modeBlock).toBe("outer");
        });
    });
});

describe("MeasureInterval runtime integration (Logo + Singer + Painter + Actions)", () => {
    const savedGlobals = new Map();

    beforeAll(() => {
        for (const key of Object.keys(global)) {
            savedGlobals.set(key, global[key]);
        }
    });

    afterAll(() => {
        for (const key of Object.keys(global)) {
            if (savedGlobals.has(key)) {
                if (global[key] !== savedGlobals.get(key)) {
                    global[key] = savedGlobals.get(key);
                }
            } else {
                delete global[key];
            }
        }
    });

    function buildRuntime() {
        jest.resetModules();

        global._ = str => str;
        global.i18nSolfege = str => str;
        global.requestAnimationFrame = () => 0;
        global.createjs = {
            Container: function () {
                return { addChild: () => {}, getBounds: () => ({ width: 10 }) };
            },
            Text: function () {
                return {};
            }
        };
        global.DEFAULTBLOCKSCALE = 1.0;
        global.STANDARDBLOCKHEIGHT = 20;

        const utils = require("../../utils/utils");
        const utilsLogic = require("../../utils/utils-logic");
        const munsell = require("../../utils/munsell");
        const musicConstants = require("../../utils/musicutils-constants");
        const musicI18n = require("../../utils/musicutils-i18n");
        const musicUtils = require("../../utils/musicutils");
        const musicRhythm = require("../../utils/musicutils-rhythm");
        const ProtoBlock = require("../../protoblocks");
        const logoconstants = require("../../logoconstants");

        Object.assign(
            global,
            utils,
            utilsLogic,
            munsell,
            musicConstants,
            musicI18n,
            musicUtils,
            musicRhythm,
            logoconstants
        );
        global.BaseBlock = ProtoBlock.BaseBlock;
        global.ValueBlock = ProtoBlock.ValueBlock;
        global.FlowBlock = ProtoBlock.FlowBlock;
        global.LeftBlock = ProtoBlock.LeftBlock;
        global.FlowClampBlock = ProtoBlock.FlowClampBlock;
        global.NOINPUTERRORMSG = "No input";
        global.NANERRORMSG = "NaN error";
        global.INVALIDPITCH = "Invalid pitch";
        global.EDOBOUNDEXCEEDED = "EDO bound exceeded";
        global.DEFAULTVOICE = "electronic synth";
        global.DEFAULTVOLUME = 100;
        global.DEFAULTDRUM = "kick";
        global.PREVIEWVOLUME = 80;
        global.DEFAULTFONT = "sans-serif";
        global.DRUMNAMES = {};
        global.NOISENAMES = {};
        global.instruments = {};
        global.instrumentsFilters = {};
        global.instrumentsEffects = {};
        global.MusicBlocks = { isRun: false };
        global.Mouse = { getMouseFromTurtle: () => ({ MB: { listeners: [] } }) };
        global.getIntervalDirection = () => 1;
        global.getIntervalNumber = () => 5;
        global.mixedNumber = n => n.toString();
        global.rationalToFraction = n => [1, Math.round(1 / n)];
        global.doStopVideoCam = () => {};
        global.CAMERAVALUE = "camera:";
        global.VIDEOVALUE = "video:";
        global.doUseCamera = () => {};
        global.delayExecution = () => Promise.resolve();
        global.getStatsFromNotation = () => {};
        global.StatusMatrix = function () {};
        global.ErrorHandler = { warn: () => {} };
        global.STROKECOLORS = {};
        global.FILLCOLORS = {};
        global.TURTLESVG = "";
        global.WRAP = false;
        global.DEFAULTCHORD = "major";
        global.CHORDNAMES = ["major"];
        global.CHORDVALUES = [
            [
                [0, 4],
                [0, 7]
            ]
        ];
        global.INTERVALVALUES = { fifth: [0, 0, 1.5] };

        global.Notation = require("../../notation");
        global.Synth = function () {
            return {
                inTemperament: "equal",
                startingPitch: "C4",
                newTone: () => {},
                createDefaultSynth: () => {},
                loadSynth: () => {},
                start: () => {},
                stop: () => {},
                stopSound: () => {},
                disposeAllInstruments: () => {},
                changeInTemperament: false,
                recorder: null,
                trigger: () => {},
                transport: { isAvailable: false, cancel: () => {}, seconds: 0 }
            };
        };
        global.EmbeddedGraphicsScheduler =
            require("../../embedded-graphics-scheduler").EmbeddedGraphicsScheduler;

        const { Logo, Queue } = require("../../logo");
        global.Queue = Queue;
        global.Singer = require("../../turtle-singer");
        const Painter = require("../../turtle-painter");
        const { setupIntervalsActions } = require("../../turtleactions/IntervalsActions");
        const setupPitchActions = require("../../turtleactions/PitchActions");
        const setupRhythmActions = require("../../turtleactions/RhythmActions");
        const { setupIntervalsBlocks: setupIntBlocks } = require("../IntervalsBlocks");
        const { setupPitchBlocks } = require("../PitchBlocks");
        const { setupPenBlocks } = require("../PenBlocks");
        const { setupRhythmBlocks } = require("../RhythmBlocks");

        const protoBlocks = {};
        const errors = [];
        const activity = {
            beginnerMode: false,
            errorMsg: msg => errors.push(msg),
            palettes: {
                dict: new Proxy({}, { get: () => ({ add: () => {} }) })
            },
            blocks: {
                blockList: [],
                sameGeneration: () => false,
                findBottomBlock: () => null,
                updateParameterBlock: () => false,
                visible: false
            },
            stage: {
                addEventListener: () => {},
                removeEventListener: () => {},
                dispatchEvent: name => {
                    if (typeof name === "string" && turtle.listeners[name]) {
                        turtle.listeners[name]();
                    }
                }
            },
            onStopTurtle: () => {}
        };

        const origSetup = ProtoBlock.BaseBlock.prototype.setup;
        ProtoBlock.BaseBlock.prototype.setup = function () {
            protoBlocks[this.name] = this;
            return this;
        };

        const mockCtx = {
            canvas: { width: 100, height: 100 },
            strokeStyle: "",
            fillStyle: "",
            lineWidth: 1,
            lineCap: "round",
            beginPath: () => {},
            clearRect: () => {},
            moveTo: () => {},
            lineTo: () => {},
            stroke: () => {},
            closePath: () => {}
        };

        const turtle = {
            id: 0,
            activity,
            turtles: null,
            x: 0,
            y: 0,
            orientation: 0,
            running: true,
            muted: true,
            waitTime: 0,
            queue: [],
            parentFlowQueue: [],
            listeners: {},
            endOfClampSignals: {},
            butNotThese: {},
            actionBoundaries: [],
            loopFrames: [],
            parameterQueue: [],
            unhighlightQueue: [],
            companionTurtle: null,
            canvas: { width: 100, height: 100 },
            ctx: mockCtx,
            container: { x: 0, y: 0, rotation: 0 },
            decorationContainer: { x: 0, y: 0, rotation: 0 },
            penstrokes: { image: null },
            resize: () => {},
            doWait: () => {},
            blink: () => {},
            updateCache: () => {}
        };

        const turtlesObj = {
            activity,
            scale: 1,
            stage: { width: 1000, height: 800, update: () => {} },
            turtleList: [turtle],
            ithTurtle: () => turtle,
            getTurtle: () => turtle,
            companionTurtle: i => i,
            running: () => false,
            getTurtleCount: () => 1,
            screenX2turtleX: x => x,
            screenY2turtleY: y => y,
            turtleX2screenX: x => x,
            turtleY2screenY: y => y,
            updateStage: () => {}
        };
        turtle.turtles = turtlesObj;
        activity.turtles = turtlesObj;
        turtle.singer = new global.Singer(turtle);
        turtle.painter = new Painter(turtle);

        const logo = new Logo(activity);
        activity.logo = logo;
        logo.synth = new global.Synth();
        logo.notation = new global.Notation(activity);

        setupIntervalsActions(activity);
        setupPitchActions(activity);
        setupRhythmActions(activity);
        setupIntBlocks(activity);
        setupPitchBlocks(activity);
        setupPenBlocks(activity);
        setupRhythmBlocks(activity);

        ProtoBlock.BaseBlock.prototype.setup = origSetup;

        const blocks = [];
        const addBlock = (name, connections, value = null, customFlow = null) => {
            const id = blocks.length;
            const isRegistered = Object.prototype.hasOwnProperty.call(protoBlocks, name);
            const proto = customFlow
                ? { args: 0, dockTypes: [null], parameter: false, flow: customFlow }
                : isRegistered
                  ? protoBlocks[name]
                  : { args: 0, dockTypes: ["anyout"], parameter: false, flow: () => null };
            blocks.push({
                id,
                name,
                value,
                connections,
                protoblock: proto,
                isValueBlock: () =>
                    !customFlow &&
                    (value !== null ||
                        proto instanceof ProtoBlock.ValueBlock ||
                        proto instanceof ProtoBlock.LeftBlock),
                isArgBlock: () => !customFlow && proto instanceof ProtoBlock.LeftBlock
            });
            return id;
        };

        logo.blockList = blocks;
        activity.blocks.blockList = blocks;

        return { activity, logo, turtle, protoBlocks, addBlock, errors };
    }

    it.each([
        ["measureintervalsemitones", 2],
        ["measureintervalscalar", 1]
    ])(
        "%s measures in temporary key/movable/transposition context and leaves original musical and canvasColor state intact",
        (measureBlockName, expectedDistance) => {
            const { activity, logo, turtle, protoBlocks, addBlock, errors } = buildRuntime();

            turtle.painter.doSetColor(0);
            const initialCanvasColor = turtle.painter.canvasColor;
            logo.modeBlock = "outerModeBlock";
            logo.modeBlock = "outerModeBlock";

            // Inner stack:
            // setkey2(D, major) -> movable(true) -> setcolor(30) -> setpitchnumberoffset(E, 5)
            // -> settransposition(+2, [pitch(do, 4)]) -> pitch(mi, 4)
            addBlock(measureBlockName, [null, 1]); // 0
            addBlock("setkey2", [null, 2, 3, 4]); // 1
            addBlock("notename", [1], "D"); // 2
            addBlock("modename", [1], "major"); // 3
            addBlock("movable", [1, 5, 6]); // 4
            addBlock("boolean", [4], true); // 5
            addBlock("setcolor", [4, 7, 8]); // 6
            addBlock("number", [6], 30); // 7
            addBlock("setpitchnumberoffset", [6, 9, 10, 11]); // 8
            addBlock("notename", [8], "E"); // 9
            addBlock("number", [8], 5); // 10
            addBlock("settransposition", [8, 12, 13, 16]); // 11
            addBlock("number", [11], 2); // 12
            addBlock("pitch", [11, 14, 15, null]); // 13
            addBlock("solfege", [13], "do"); // 14
            addBlock("number", [13], 4); // 15
            addBlock("hidden", [11, 17]); // 16
            addBlock("pitch", [16, 18, 19, null]); // 17
            addBlock("solfege", [17], "mi"); // 18
            addBlock("number", [17], 4); // 19

            // Outer pitch block executed after measurement: pitch("do", 4)
            addBlock("pitch", [null, 21, 22, null]); // 20
            addBlock("solfege", [20], "do"); // 21
            addBlock("number", [20], 4); // 22

            const measured = protoBlocks[measureBlockName].arg(logo, 0, 0);

            expect(errors).toEqual([]);
            expect(measured).toBe(expectedDistance);
            expect(turtle.singer.keySignature).toBe("C major");
            expect(turtle.singer.movable).toBe(false);
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.scalarTransposition).toBe(0);
            expect(turtle.singer.pitchNumberOffset).toBe(39);
            expect(turtle.painter.color).toBe(0);
            expect(turtle.painter.canvasColor).toBe(initialCanvasColor);
            expect(logo.modeBlock).toBe("outerModeBlock");
            turtle.painter.doForward(10);
            expect(turtle.ctx.strokeStyle).toBe("rgba(255,0,126,1)");

            const resolvedAfter = [];
            const origGetNote = global.getNote;
            const origProcessPitch = global.Singer.processPitch;
            global.Singer.processPitch = function (act, note, octave) {
                resolvedAfter.push(
                    origGetNote(
                        note,
                        octave,
                        turtle.singer.transposition,
                        turtle.singer.keySignature,
                        turtle.singer.movable,
                        null,
                        act.errorMsg,
                        act.logo.synth.inTemperament
                    )
                );
                return origProcessPitch.apply(this, arguments);
            };

            logo.runFromBlockNow(logo, 0, 20, true, null, 0);

            expect(resolvedAfter).toEqual([["C", 4, 0]]);
            expect(activity.turtles.ithTurtle(0).singer.lastNotePlayed).toEqual(["C4", 4]);
        }
    );

    it.each([
        ["measureintervalsemitones", 2],
        ["measureintervalscalar", 1]
    ])(
        "%s preserves enclosing clamp listener and clamp exclusion when nested inside settransposition",
        (measureBlockName, expectedDistance) => {
            const { logo, turtle, protoBlocks, addBlock } = buildRuntime();

            let measuredDistance;
            let transpositionRightAfterMeasure;
            let transpositionValuesRightAfterMeasure;
            let scalarTranspositionRightAfterMeasure;

            // Outer stack: settransposition(+3) -> [checkpoint(runs measureBlock), hidden]
            // Inner stack inside measureBlock: setscalartransposition(+1) -> pitch("C", 4) -> hidden -> pitch("E", 4)
            // With active +3 semitone transposition:
            //   inside +1 scalar: C4 -> D4 + 3 semitones = F4
            //   after hidden:     E4 + 3 semitones = G4
            // Distance F4 -> G4 = 2 semitones, 1 scalar step.
            addBlock("settransposition", [null, 1, 2, 11]); // 0
            addBlock("number", [0], 3); // 1
            addBlock("checkpoint", [0, null], null, () => {
                measuredDistance = protoBlocks[measureBlockName].arg(logo, 0, 3);
                transpositionRightAfterMeasure = turtle.singer.transposition;
                transpositionValuesRightAfterMeasure = turtle.singer.transpositionValues.slice();
                scalarTranspositionRightAfterMeasure = turtle.singer.scalarTransposition;
            }); // 2
            addBlock(measureBlockName, [null, 4]); // 3
            addBlock("setscalartransposition", [null, 5, 6, 9]); // 4
            addBlock("number", [4], 1); // 5
            addBlock("pitch", [4, 7, 8, null]); // 6
            addBlock("notename", [6], "C"); // 7
            addBlock("number", [6], 4); // 8
            addBlock("hidden", [4, 12]); // 9
            addBlock("noop", [0, null]); // 10 (unused spacer)
            addBlock("hidden", [0, null]); // 11
            addBlock("pitch", [9, 13, 14, null]); // 12
            addBlock("notename", [12], "E"); // 13
            addBlock("number", [12], 4); // 14

            logo.runFromBlockNow(logo, 0, 0, true, null, 0);

            expect(measuredDistance).toBe(expectedDistance);
            // Enclosing settransposition(+3) must NOT have been dispatched during measurement
            expect(transpositionRightAfterMeasure).toBe(3);
            expect(transpositionValuesRightAfterMeasure).toEqual([3]);
            // Inner setscalartransposition(+1) must have been torn down cleanly
            expect(scalarTranspositionRightAfterMeasure).toBe(0);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);
            // Enclosing settransposition(+3) closes cleanly at its own hidden block (11)
            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.transpositionValues).toEqual([]);
        }
    );

    it.each([
        ["measureintervalsemitones", "settransposition", "transposition"],
        ["measureintervalscalar", "setscalartransposition", "scalarTransposition"]
    ])(
        "%s preserves the enclosing signal when %s re-enters its own exit",
        (measure, clamp, total) => {
            const { logo, turtle, protoBlocks, addBlock } = buildRuntime();
            let measuring = false;

            addBlock(clamp, [null, 1, 2, 3]); // 0
            addBlock("number", [0], 1); // 1
            addBlock("checkpoint", [0, null], null, () => {
                if (measuring) {
                    expect(turtle.singer[total]).toBe(2);
                    return;
                }
                measuring = true;
                const [outerSignal] = turtle.endOfClampSignals[3];
                protoBlocks[measure].arg(logo, 0, 4);
                expect(turtle.singer[total]).toBe(1);
                expect(turtle.endOfClampSignals[3]).toEqual([outerSignal]);
                expect(turtle.singer[`${total}Values`]).toEqual([1]);
            }); // 2
            addBlock("hidden", [0, null]); // 3
            addBlock(measure, [null, 0]); // 4

            logo.runFromBlockNow(logo, 0, 0, true, null, 0);

            expect(turtle.singer[total]).toBe(0);
            expect(turtle.singer[`${total}Values`]).toEqual([]);
        }
    );

    it.each([
        [6, 7],
        [7, 6]
    ])(
        "unwinds nested arpeggios innermost first when the outer exit is %s and the inner exit is %s",
        (outerExit, innerExit) => {
            const { activity, logo, turtle, protoBlocks, addBlock } = buildRuntime();
            activity.blocks.findBottomBlock = child => child;
            logo.connectionStore[0] = {};
            const originalArpeggio = turtle.singer.arpeggio;

            addBlock("measureintervalsemitones", [null, 1]); // 0
            addBlock("abort", [0, null], null, () => {
                protoBlocks.arpeggio.flow(["major", 3], logo, 0, 2);
                expect(turtle.singer.duplicateFactor).toBe(2);
                protoBlocks.arpeggio.flow(["major", 5], logo, 0, 4);
                expect(turtle.singer.duplicateFactor).toBe(4);
                expect(Object.keys(logo.connectionStore[0]).sort()).toEqual(["2", "4"]);
                throw new Error("Aborted nested arpeggios");
            }); // 1
            addBlock("arpeggio", [null, null, 3, outerExit]); // 2
            addBlock("noop", [2, null]); // 3
            addBlock("arpeggio", [null, null, 5, innerExit]); // 4
            addBlock("noop", [4, null]); // 5
            addBlock("hidden", [outerExit === 6 ? 2 : 4, null]); // 6
            addBlock("hidden", [outerExit === 7 ? 2 : 4, null]); // 7

            expect(() => protoBlocks.measureintervalsemitones.arg(logo, 0, 0)).toThrow(
                "Aborted nested arpeggios"
            );
            expect(turtle.singer.arpeggio).toBe(originalArpeggio);
            expect(turtle.singer.duplicateFactor).toBe(1);
            expect(logo.connectionStore[0]).toEqual({});
        }
    );

    it.each(["measureintervalsemitones", "measureintervalscalar"])(
        "%s restores all musical and painter state when real inner blocks throw",
        measureBlockName => {
            const { logo, turtle, protoBlocks, addBlock } = buildRuntime();

            turtle.running = false;
            turtle.singer.runningFromEvent = measureBlockName === "measureintervalscalar";
            turtle.painter.doSetColor(0);
            const initialCanvasColor = turtle.painter.canvasColor;
            logo.modeBlock = "outerModeBlock";
            logo.modeBlock = "outerModeBlock";
            turtle.singer.lastNotePlayed = ["E4", 4];
            turtle.singer.previousNotePlayed = ["C4", 4];
            turtle.singer.lastNoteTransposition = 2;
            turtle.singer.lastNoteScalarTransposition = 1;
            turtle.singer.scalarTransposition = 1;
            turtle.singer.currentOctave = 5;

            // Inner stack mutates key, movable, color, pitchNumberOffset, transpositions, steppitch, then throws
            addBlock(measureBlockName, [null, 1]); // 0
            addBlock("setkey2", [null, 2, 3, 4]); // 1
            addBlock("notename", [1], "G"); // 2
            addBlock("modename", [1], "minor"); // 3
            addBlock("movable", [1, 5, 6]); // 4
            addBlock("boolean", [4], true); // 5
            addBlock("setcolor", [4, 7, 8]); // 6
            addBlock("number", [6], 40); // 7
            addBlock("setpitchnumberoffset", [6, 9, 10, 11]); // 8
            addBlock("notename", [8], "F"); // 9
            addBlock("number", [8], 5); // 10
            addBlock("settransposition", [8, 12, 13, 18]); // 11
            addBlock("number", [11], 4); // 12
            addBlock("setscalartransposition", [11, 14, 15, 19]); // 13
            addBlock("number", [13], 2); // 14
            addBlock("steppitch", [13, 16, 17]); // 15
            addBlock("number", [15], 1); // 16
            addBlock("boom", [15, null], null, () => {
                throw new Error("Inner crash");
            }); // 17
            addBlock("hidden", [11, null]); // 18
            addBlock("hidden", [13, null]); // 19
            const outerClamp = addBlock("settransposition", [null, null, null, 21]); // 20
            addBlock("hidden", [outerClamp, null]); // 21
            global.Singer.PitchActions.setSemitoneTranspose(1, 0, outerClamp);
            const [outerSignal] = turtle.endOfClampSignals[21];

            expect(() => protoBlocks[measureBlockName].arg(logo, 0, 0)).toThrow("Inner crash");

            expect(turtle.singer.keySignature).toBe("C major");
            expect(turtle.singer.movable).toBe(false);
            expect(turtle.singer.transposition).toBe(1);
            expect(turtle.singer.scalarTransposition).toBe(1);
            expect(turtle.singer.lastNotePlayed).toEqual(["E4", 4]);
            expect(turtle.singer.previousNotePlayed).toEqual(["C4", 4]);
            expect(turtle.singer.lastNoteTransposition).toBe(2);
            expect(turtle.singer.lastNoteScalarTransposition).toBe(1);
            expect(turtle.singer.currentOctave).toBe(5);
            expect(turtle.singer.pitchNumberOffset).toBe(39);
            expect(turtle.painter.color).toBe(0);
            expect(turtle.painter.canvasColor).toBe(initialCanvasColor);
            expect(logo.modeBlock).toBe("outerModeBlock");
            turtle.painter.doForward(10);
            expect(turtle.ctx.strokeStyle).toBe("rgba(255,0,126,1)");
            expect(turtle.singer.suppressOutput).toBe(false);
            expect(turtle.singer.firstPitch).toEqual([]);
            expect(turtle.singer.lastPitch).toEqual([]);
            expect(turtle.singer.justMeasuring).toEqual([]);
            expect(turtle.singer.justCounting).toEqual([]);
            expect(Object.keys(turtle.listeners)).toEqual([outerSignal]);
            expect(turtle.singer.transpositionValues).toEqual([1]);
            expect(turtle.singer.scalarTranspositionValues).toEqual([]);

            logo.stopTurtleRun(0);

            expect(turtle.singer.transposition).toBe(0);
            expect(turtle.singer.scalarTransposition).toBe(1);
            expect(turtle.singer.transpositionValues).toEqual([]);
        }
    );

    it.each([
        ["measureintervalsemitones", false, 2],
        ["measureintervalsemitones", true, null],
        ["measureintervalscalar", false, 1],
        ["measureintervalscalar", true, null]
    ])("%s restores tuning state (throws: %s)", (measureBlockName, throws, distance) => {
        const { logo, protoBlocks, addBlock } = buildRuntime();
        const noteFrequencies = { A: [4, 440] };
        logo.synth.inTemperament = "equal19";
        logo.synth.startingPitch = "A3";
        logo.synth.noteFrequencies = noteFrequencies;
        logo._userTemperament = "equal19";
        logo.temperamentSelected.push("equal19");
        global.MUSICALMODES.custom = [3, 3, 2, 3, 3, 3, 2];

        addBlock(measureBlockName, [null, 1]); // 0
        addBlock("settemperament", [0, 2, 3, 4, 5]); // 1
        addBlock("temperamentname", [1], "equal"); // 2
        addBlock("notename", [1], "C"); // 3
        addBlock("number", [1], 4); // 4
        addBlock("checkTuning", [1, 6], null, () => {
            expect(logo.synth.inTemperament).toBe("equal");
            expect(logo.synth.startingPitch).toBe("C4");
            expect(logo.synth.changeInTemperament).toBe(true);
            expect(global.MUSICALMODES.custom).toEqual(new Array(12).fill(1));
            // Frequency lookup replaces the table when it consumes a tuning change.
            logo.synth.noteFrequencies = { C: [4, 261.63] };
            if (throws) {
                throw new Error("Tuning check failed");
            }
        }); // 5
        addBlock("pitch", [5, 7, 8, 9]); // 6
        addBlock("notename", [6], "C"); // 7
        addBlock("number", [6], 4); // 8
        addBlock("pitch", [6, 10, 11, null]); // 9
        addBlock("notename", [9], "D"); // 10
        addBlock("number", [9], 4); // 11

        const measure = () => protoBlocks[measureBlockName].arg(logo, 0, 0);
        if (throws) {
            expect(measure).toThrow("Tuning check failed");
        } else {
            expect(measure()).toBe(distance);
        }

        expect(logo.synth).toMatchObject({
            inTemperament: "equal19",
            startingPitch: "A3",
            changeInTemperament: false,
            noteFrequencies
        });
        expect(logo._userTemperament).toBe("equal19");
        expect(logo.temperamentSelected).toEqual(["equal19"]);
        expect(global.MUSICALMODES.custom).toEqual([3, 3, 2, 3, 3, 3, 2]);
    });

    it.each([
        ["measureintervalsemitones", 2],
        ["measureintervalscalar", 1]
    ])(
        "%s isolates newnote, steppitch, setregister, and noteDirection without poisoning outer steppitch",
        (measureBlockName, expectedDistance) => {
            const { logo, turtle, protoBlocks, addBlock, errors } = buildRuntime();

            // Seed outer note history and register before measurement
            turtle.singer.lastNotePlayed = ["C4", 4];
            turtle.singer.previousNotePlayed = ["B3", 4];
            turtle.singer.lastNoteTransposition = 0;
            turtle.singer.lastNoteScalarTransposition = 0;
            turtle.singer.register = 0;
            turtle.singer.tallyNotes = 2;
            turtle.singer.turtleTime = 1.5;
            turtle.singer.previousTurtleTime = 1.0;

            // Inner stack:
            // setregister(1) -> newnote(1/4, [steppitch(1)]) -> newnote(1/4, [steppitch(1)]) -> intervalname("up")
            // Note: Singer.justMeasuring intercepts steppitch inside newnote:
            //   1st steppitch(1) from C4 -> D4
            //   2nd steppitch(1) from C4 -> E4 (or D4 -> E4 depending on note update)
            // Wait: inside justMeasuring, processPitch does not overwrite lastNotePlayed, so
            // steppitch steps from C4 (+1 -> D4) and with a 2nd pitch block (pitch "E", 4) -> D4 to E4!
            addBlock(measureBlockName, [null, 1]); // 0
            addBlock("setregister", [null, 2, 3]); // 1
            addBlock("number", [1], 1); // 2
            addBlock("newnote", [1, 4, 5, 8]); // 3
            addBlock("number", [3], 0.25); // 4
            addBlock("steppitch", [3, 6, null]); // 5 -> D4
            addBlock("number", [5], 1); // 6
            addBlock("hidden", [3, 9]); // 7
            addBlock("hidden", [3, 9]); // 8
            addBlock("newnote", [8, 10, 11, 14]); // 9
            addBlock("number", [9], 0.25); // 10
            addBlock("pitch", [9, 12, 13, null]); // 11 -> E4
            addBlock("notename", [11], "E"); // 12
            addBlock("number", [11], 4); // 13
            addBlock("hidden", [9, 15]); // 14
            addBlock("semitoneinterval", [14, 16, 17, 18]); // 15
            addBlock("intervalname", [15], "major 3"); // 16 -> sets noteDirection via getIntervalDirection
            addBlock("vspace", [15, null]); // 17
            addBlock("hidden", [15, null]); // 18

            const measured = protoBlocks[measureBlockName].arg(logo, 0, 0);

            expect(errors).toEqual([]);
            expect(measured).toBe(expectedDistance);
            expect(turtle.singer.register).toBe(0);
            expect(turtle.singer.tallyNotes).toBe(2);
            expect(turtle.singer.turtleTime).toBe(1.5);
            expect(turtle.singer.previousTurtleTime).toBe(1.0);
            expect(turtle.singer.lastNotePlayed).toEqual(["C4", 4]);
            expect(turtle.singer.previousNotePlayed).toEqual(["B3", 4]);
            expect(turtle.singer.noteDirection).toBe(0);

            // Outer newnote(1/4, [steppitch(1)]) must step from original C4 -> D4 (not register +1!)
            addBlock("newnote", [null, 20, 21, 23]); // 19
            addBlock("number", [19], 0.25); // 20
            addBlock("steppitch", [19, 22, null]); // 21
            addBlock("number", [21], 1); // 22
            addBlock("hidden", [19, null]); // 23
            logo.runFromBlockNow(logo, 0, 19, true, null, 0);

            expect(turtle.singer.lastNotePlayed[0]).toBe("D4");
            expect(turtle.singer.previousNotePlayed).toEqual(["C4", 4]);
        }
    );

    it.each([
        ["measureintervalsemitones", 12],
        ["measureintervalscalar", 7]
    ])(
        "%s preserves temperament-aware _pitchNumberOffset in 19-EDO",
        (measureBlockName, expectedDistance) => {
            const { logo, turtle, protoBlocks, addBlock, errors } = buildRuntime();

            logo.synth.inTemperament = "equal19";
            const expectedC4Offset19 = global.pitchToNumber("C", 4, "C major", "equal19");

            // Measure C4 -> C5 in 19-EDO after temporarily changing offset to G3 inside measurement
            addBlock(measureBlockName, [null, 1]); // 0
            addBlock("setpitchnumberoffset", [null, 2, 3, 4]); // 1
            addBlock("notename", [1], "G"); // 2
            addBlock("number", [1], 3); // 3
            addBlock("pitch", [1, 5, 6, 7]); // 4
            addBlock("notename", [4], "C"); // 5
            addBlock("number", [4], 4); // 6
            addBlock("pitch", [4, 8, 9, null]); // 7
            addBlock("notename", [7], "C"); // 8
            addBlock("number", [7], 5); // 9

            const measured = protoBlocks[measureBlockName].arg(logo, 0, 0);

            expect(errors).toEqual([]);
            expect(measured).toBe(expectedDistance);
            expect(turtle.singer.pitchNumberOffset).toBe(expectedC4Offset19);
            expect(turtle.singer._pitchNumberOffset.pitch).toBe("C");
            expect(turtle.singer._pitchNumberOffset.octave).toBe(4);
        }
    );

    it("real nested scalar measurement inside semitone measurement preserves outer key and computes both intervals accurately", () => {
        const { logo, turtle, protoBlocks, addBlock, errors } = buildRuntime();

        let innerScalarDistance;

        // Outer semitone measurement sets D major and measures D4 -> A4 (7 semitones),
        // while invoking an inner scalar measurement that sets F minor and measures F4 -> Ab4 (2 steps).
        addBlock("measureintervalsemitones", [null, 1]); // 0
        addBlock("setkey2", [null, 2, 3, 4]); // 1
        addBlock("notename", [1], "D"); // 2
        addBlock("modename", [1], "major"); // 3
        addBlock("movable", [1, 5, 6]); // 4
        addBlock("boolean", [4], true); // 5
        addBlock("pitch", [4, 7, 8, 9]); // 6: do in D major = D4
        addBlock("solfege", [6], "do"); // 7
        addBlock("number", [6], 4); // 8
        addBlock("runInner", [6, 10], null, () => {
            innerScalarDistance = protoBlocks.measureintervalscalar.arg(logo, 0, 13);
            expect(turtle.singer.keySignature).toBe("D major");
            expect(turtle.singer.movable).toBe(true);
        }); // 9
        addBlock("pitch", [9, 11, 12, null]); // 10: sol in D major = A4
        addBlock("solfege", [10], "sol"); // 11
        addBlock("number", [10], 4); // 12

        // Inner scalar measurement stack (root 13): F minor, movable=true, do (F4) -> mi (Ab4)
        addBlock("measureintervalscalar", [null, 14]); // 13
        addBlock("setkey2", [null, 15, 16, 17]); // 14
        addBlock("notename", [14], "F"); // 15
        addBlock("modename", [14], "minor"); // 16
        addBlock("pitch", [14, 18, 19, 20]); // 17
        addBlock("solfege", [17], "do"); // 18
        addBlock("number", [17], 4); // 19
        addBlock("pitch", [17, 21, 22, null]); // 20
        addBlock("solfege", [20], "mi"); // 21
        addBlock("number", [20], 4); // 22

        const outerSemitones = protoBlocks.measureintervalsemitones.arg(logo, 0, 0);

        expect(errors).toEqual([]);
        expect(innerScalarDistance).toBe(2);
        expect(outerSemitones).toBe(7);
        expect(turtle.singer.keySignature).toBe("C major");
        expect(turtle.singer.movable).toBe(false);
    });

    it.each([
        ["measureintervalsemitones", 2],
        ["measureintervalscalar", 1]
    ])(
        "%s restores Turtle 0 keySignature alongside logo.modeBlock when measuring on another turtle inside mode widget",
        (measureBlockName, expectedDistance) => {
            const {
                activity,
                logo,
                turtle: turtle0,
                protoBlocks,
                addBlock,
                errors
            } = buildRuntime();
            const Singer = global.Singer;
            const Painter = global.Painter;

            const turtle1 = {
                ...turtle0,
                listeners: {},
                endOfClampSignals: {},
                butNotThese: {},
                queue: [],
                parentFlowQueue: [],
                actionBoundaries: [],
                loopFrames: [],
                parameterQueue: [],
                unhighlightQueue: [],
                container: { x: 0, y: 0, rotation: 0 },
                decorationContainer: { x: 0, y: 0, rotation: 0 },
                penstrokes: { image: null }
            };
            turtle1.singer = new Singer(turtle1);
            turtle1.painter = new Painter(turtle1);

            activity.turtles.turtleList = [turtle0, turtle1];
            activity.turtles.ithTurtle = i => (i === 0 ? turtle0 : turtle1);
            activity.turtles.getTurtle = i => (i === 0 ? turtle0 : turtle1);
            activity.turtles.getTurtleCount = () => 2;
            logo.turtleHeaps[1] = [];
            logo.turtleDicts[1] = {};
            logo.connectionStore[1] = {};
            logo.notation._notationStaging[0] = [];
            logo.notation._notationDrumStaging[0] = [];
            logo.notation._markup[0] = [];
            logo.notation._pickupPOW2[0] = undefined;
            logo.notation._pickupPoint[0] = null;
            logo.notation._notationStaging[1] = [];
            logo.notation._notationDrumStaging[1] = [];
            logo.notation._markup[1] = [];
            logo.notation._pickupPOW2[1] = undefined;
            logo.notation._pickupPoint[1] = null;

            logo.insideModeWidget = true;
            // Outer setkey2(G, major) run on turtle 1 before measurement
            addBlock("setkey2", [null, 1, 2, null]); // 0
            addBlock("notename", [0], "G"); // 1
            addBlock("modename", [0], "major"); // 2

            // Measured stack on turtle 1: setkey2(D, minor) -> pitch(D, 4) -> pitch(E, 4)
            addBlock(measureBlockName, [null, 4]); // 3
            addBlock("setkey2", [null, 5, 6, 7]); // 4
            addBlock("notename", [4], "D"); // 5
            addBlock("modename", [4], "minor"); // 6
            addBlock("pitch", [4, 8, 9, 10]); // 7
            addBlock("notename", [7], "D"); // 8
            addBlock("number", [7], 4); // 9
            addBlock("pitch", [7, 11, 12, null]); // 10
            addBlock("notename", [10], "E"); // 11
            addBlock("number", [10], 4); // 12

            logo.runFromBlockNow(logo, 1, 0, true, null, 0);
            expect(logo.modeBlock).toBe(2);
            expect(turtle0.singer.keySignature).toBe("G major");
            expect(turtle1.singer.keySignature).toBe("G major");

            const measured = protoBlocks[measureBlockName].arg(logo, 1, 3);

            expect(errors).toEqual([]);
            expect(measured).toBe(expectedDistance);
            expect(logo.modeBlock).toBe(2);
            expect(turtle0.singer.keySignature).toBe("G major");
            expect(turtle1.singer.keySignature).toBe("G major");
        }
    );
});
