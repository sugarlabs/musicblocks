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
                arpeggio: [],
                inDuplicate: false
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
            connectionStore: { 0: {} },
            connectionStoreLock: false,
            runFromBlockNow: jest.fn(),
            runWithoutNotation: jest.fn((_turtle, run) => run()),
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
            activity.blocks.blockList.conn1 = { name: "number", value: -5 };
            createdBlocks.ratiointerval.flow([-5, "childBlk"], logo, turtleIndex, "blkRatio");
            expect(Singer.IntervalsActions.setRatioInterval).toHaveBeenCalledWith(
                1,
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
        it("defers the outer Arpeggio until the second visit to its exit", () => {
            const { Logo } = require("../../logo");
            activity.blocks.blockList = {
                0: { name: "arpeggio", connections: [null, null, 1, 2] },
                1: { name: "note", connections: [0, null] },
                2: { name: "hidden", connections: [0, null] }
            };
            activity.blocks.findBottomBlock.mockReturnValue(1);
            turtleState.singer.backward = [];
            turtleState.listeners = {};
            logo.turtles = activity.turtles;
            logo.blockList = activity.blocks.blockList;
            logo.deps = { utils: { last: global.last } };
            logo.stage = {
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                dispatchEvent: name => turtleState.listeners[name]()
            };
            logo.constructListenerName = Logo.constructListenerName;
            logo.setDispatchBlock = Logo.prototype.setDispatchBlock;
            logo.setTurtleListener = Logo.prototype.setTurtleListener;

            jest.replaceProperty(global, "CHORDNAMES", ["major", "outer"]);
            jest.replaceProperty(global, "CHORDVALUES", [
                global.CHORDVALUES[0],
                Array.from({ length: 3 }, () => [0, 0])
            ]);

            createdBlocks.arpeggio.flow(["outer", 1], logo, 0, 0, "arg");
            createdBlocks.arpeggio.flow(["major", 1], logo, 0, 0, "arg");
            const signals = turtleState.endOfClampSignals[2];
            expect(turtleState.singer.duplicateFactor).toBe(6);

            Logo.dispatchClampSignals(signals, logo.stage, turtleState.listeners);
            expect(turtleState.singer.duplicateFactor).toBe(3);
            expect(signals).toHaveLength(1);

            Logo.dispatchClampSignals(signals, logo.stage, turtleState.listeners);
            expect(turtleState.singer.duplicateFactor).toBe(1);
            expect(signals).toHaveLength(0);
        });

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
            expect(turtleState.singer.inDuplicate).toBe(false);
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
                expect(turtleState.singer.inDuplicate).toBe(true);
                expect(turtleState.singer.arpeggio).toEqual(global.CHORDVALUES[1]);
                expect(turtleState.singer.arpeggioIndex).toBe(1);
                listeners.get(outerSignal)();
                expect(logo.connectionStore[0]).toEqual({});
                expect(turtleState.singer.duplicateFactor).toBe(1);
                expect(turtleState.singer.arpeggio).toEqual([]);
                expect(turtleState.singer.arpeggioIndex).toBe(0);
                expect(turtleState.singer.inDuplicate).toBe(false);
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
            "%s holds back the enclosing clamp signals by index",
            blockName => {
                logo.turtleHeaps = { [turtleIndex]: [] };
                logo.turtleDicts = { [turtleIndex]: {} };
                turtleState.endOfClampSignals = { 7: ["_transposition_0", "_multiplybeat_0"] };
                let skipped;
                logo.runFromBlockNow = jest.fn(() => {
                    skipped = JSON.parse(JSON.stringify(turtleState.butNotThese));
                });

                createdBlocks[blockName].arg(logo, turtleIndex, "blkMeasure");

                expect(skipped).toEqual({ 7: [0, 1] });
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
    });
});
