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

const { setupEnsembleBlocks, getTargetTurtle, _blockFindTurtle } = require("../EnsembleBlocks");

describe("setupEnsembleBlocks", () => {
    let activity, logo, createdBlocks, turtles;

    class DummyValueBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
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
        setup() {
            return this;
        }
    }

    class DummyFlowBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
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
        setup() {
            return this;
        }
    }

    class DummyFlowClampBlock {
        constructor(name) {
            this.name = name;
            createdBlocks[name] = this;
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
        setup() {
            return this;
        }
    }

    class DummyLeftBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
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
        setup() {
            return this;
        }
    }

    class DummyBooleanBlock {
        constructor(name) {
            this.name = name;
            createdBlocks[name] = this;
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
        setup() {
            return this;
        }
    }

    beforeEach(() => {
        createdBlocks = {};
        jest.clearAllMocks();

        global._ = jest.fn(str => str);
        global._THIS_IS_MUSIC_BLOCKS_ = false;
        global.ValueBlock = DummyValueBlock;
        global.FlowBlock = DummyFlowBlock;
        global.FlowClampBlock = DummyFlowClampBlock;
        global.LeftBlock = DummyLeftBlock;
        global.BooleanBlock = DummyBooleanBlock;
        global.NOINPUTERRORMSG = "No input provided";
        global.NANERRORMSG = "Not a number";
        global.INVALIDPITCH = "Invalid pitch";
        global.last = jest.fn(arr => arr[arr.length - 1]);
        global.getNote = jest.fn(() => ["C", 4]);
        global.pitchToNumber = jest.fn(() => 40);
        global.getMunsellColor = jest.fn((hue, chroma, value) => `#${hue}${chroma}${value}`);
        global.TURTLESVG = "<svg>fill_color stroke_color</svg>";
        global.base64Encode = jest.fn(str => str);
        global.noteToObj = require("../../utils/musicutils").noteToObj;
        global.frequencyToPitch = require("../../utils/musicutils").frequencyToPitch;

        const mockTurtles = [0, 1, 2].map(index => ({
            name: index === 0 ? "Yertle" : index === 1 ? "Turtle1" : "Turtle2",
            inTrash: false,
            running: false,
            queue: [1, 2, 3],
            parentFlowQueue: [],
            unhighlightQueue: [],
            parameterQueue: [],
            startBlock: { name: "start" },
            painter: {
                color: "#FF0000",
                doSetXY: jest.fn(),
                doSetHeading: jest.fn()
            },
            container: {
                x: 100,
                y: 200
            },
            orientation: 90,
            singer: {
                notesPlayed: [10, 20],
                turtleTime: 100,
                lastNotePlayed: ["C4", 0.5],
                notePitches: [["C"]],
                noteOctaves: [[4]],
                noteValue: { 0: 4 },
                noteBeat: [0.25],
                inNoteBlock: [0],
                keySignature: "C",
                movable: true,
                pitchNumberOffset: 0
            },
            rename: jest.fn(),
            doTurtleShell: jest.fn()
        }));

        turtles = {
            turtleList: [0, 1, 2],
            ithTurtle: jest.fn(i => {
                if (i && typeof i === "object" && i.singer) return i;
                const index = typeof i === "string" ? parseInt(i, 10) : i;
                return mockTurtles[index];
            }),
            getTurtle: jest.fn(i => {
                if (i && typeof i === "object" && i.singer) return i;
                const index = typeof i === "string" ? parseInt(i, 10) : i;
                return mockTurtles[index];
            }),
            getTurtleCount: jest.fn(() => 3),
            getCountableTurtles: jest.fn(() => {
                const claimed = new Set();
                mockTurtles.forEach((turtle, index) => {
                    const companion = turtle.companionTurtle;
                    if (companion !== undefined && companion !== index) {
                        claimed.add(companion);
                    }
                });
                return mockTurtles.filter(
                    (turtle, index) => !turtle.inTrash && !claimed.has(index)
                );
            }),
            companionTurtle: jest.fn(i => i),
            screenX2turtleX: jest.fn(x => x),
            screenY2turtleY: jest.fn(y => y),
            turtleX2screenX: jest.fn(x => x),
            turtleY2screenY: jest.fn(y => y),
            turtleCount: jest.fn(() => 3)
        };

        activity = {
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            blocks: {
                blockList: {}
            },
            turtles: turtles,
            stage: {
                dispatchEvent: jest.fn()
            },
            logo: null
        };

        logo = {
            turtleHeaps: {},
            parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => {
                if (receivedArg !== undefined) return receivedArg;
                return "Yertle";
            }),
            runFromBlock: jest.fn(),
            doBreak: jest.fn(),
            stopTurtleRun: jest.fn(),
            initTurtle: jest.fn(),
            firstNoteTime: null,
            synth: {
                inTemperament: "equal"
            }
        };

        activity.logo = logo;

        activity.blocks.blockList = {
            10: { connections: [null, 20, null], name: "test" },
            20: { name: "text", value: "Yertle" },
            30: { connections: [null, 40, null], name: "test2" },
            40: { name: "number", value: 1 }
        };

        const { PubSub } = require("../../pubsub");
        global.pubsub = new PubSub();

        // Mock window.btoa
        global.window = {
            btoa: jest.fn(str => Buffer.from(str).toString("base64"))
        };

        setupEnsembleBlocks(activity);
    });

    describe("getTargetTurtle", () => {
        it("should find turtle by string name", () => {
            const result = getTargetTurtle(turtles, "Yertle");
            expect(result).toBe("0");
        });

        it("should find turtle by number converted to string", () => {
            turtles.ithTurtle.mockImplementation(i => ({
                name: i.toString(),
                inTrash: false
            }));
            const result = getTargetTurtle(turtles, 1);
            expect(result).toBe("1");
        });

        it("should return null if turtle not found", () => {
            const result = getTargetTurtle(turtles, "NonExistent");
            expect(result).toBeNull();
        });

        it("should skip turtles in trash", () => {
            turtles.ithTurtle.mockImplementation(i => ({
                name: i === 0 ? "Yertle" : "Other",
                inTrash: i === 0 ? true : false
            }));
            const result = getTargetTurtle(turtles, "Yertle");
            expect(result).toBeNull();
        });

        it("should return null when targetTurtle is null or undefined without throwing", () => {
            expect(getTargetTurtle(turtles, null)).toBeNull();
            expect(getTargetTurtle(turtles, undefined)).toBeNull();
            expect(getTargetTurtle(null, "Yertle")).toBeNull();
        });
    });

    describe("_blockFindTurtle", () => {
        const blk = 50;

        beforeEach(() => {
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return null if block not found in blockList", () => {
            delete activity.blocks.blockList[blk];
            const result = _blockFindTurtle(activity, 0, blk, undefined);
            expect(result).toBeNull();
        });

        it("should return null if turtle name connection is null", () => {
            activity.blocks.blockList[blk].connections[1] = null;
            const result = _blockFindTurtle(activity, 0, blk, undefined);
            expect(result).toBeNull();
        });

        it("should return null if parsed turtle name is null", () => {
            logo.parseArg.mockReturnValue(null);
            const result = _blockFindTurtle(activity, 0, blk, undefined);
            expect(result).toBeNull();
        });

        it("should call errorMsg and return null when target turtle not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            const result = _blockFindTurtle(activity, 0, blk, undefined);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", blk);
            expect(result).toBeNull();
        });

        it("should return turtle object when turtle found", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = _blockFindTurtle(activity, 0, blk, undefined);
            expect(result).toBeDefined();
            expect(result.name).toBe("Yertle");
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should pass receivedArg to parseArg", () => {
            logo.parseArg.mockReturnValue("Turtle1");
            _blockFindTurtle(activity, 0, blk, "Turtle1");
            expect(logo.parseArg).toHaveBeenCalledWith(activity.logo, 0, 100, blk, "Turtle1");
        });
    });

    describe("TurtleHeapBlock", () => {
        let turtleHeapBlock;
        const blk = 50;

        beforeEach(() => {
            turtleHeapBlock = createdBlocks["turtleheap"];
            activity.blocks.blockList[blk] = { connections: [null, 100, 200] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
            activity.blocks.blockList[200] = { name: "number", value: 1 };
            logo.turtleHeaps[0] = [10, 20, 30];
        });

        it("should return error if turtle name connection is null", () => {
            activity.blocks.blockList[blk].connections[1] = null;
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
            expect(result).toBe(-1);
        });

        it("should report an error if target turtle is not found", () => {
            logo.parseArg.mockReturnValueOnce("NonExistent").mockReturnValueOnce(1);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", blk);
            expect(result).toBe(-1);
            expect(logo.turtleHeaps).not.toHaveProperty("null");
        });

        it("should return an error value if the turtle name evaluates to null", () => {
            logo.parseArg.mockReturnValueOnce(null);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(result).toBe(-1);
            expect(logo.turtleHeaps).not.toHaveProperty("null");
        });

        it("should return error if index connection is null", () => {
            activity.blocks.blockList[blk].connections[2] = null;
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(null);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, blk);
            expect(result).toBe(0);
        });

        it("should return value at valid index", () => {
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(2);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(result).toBe(20);
        });

        it("should adjust index < 1 to 1", () => {
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(0);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(result).toBe(10);
        });

        it.each([1001, -1])("reads the target heap's existing last entry at %i", index => {
            logo.turtleHeaps[0] = [...Array(1000).fill(0), 42];
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(index);

            expect(turtleHeapBlock.arg(logo, 0, blk, null)).toBe(42);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("allows the last index but prevents growth on a full target heap", () => {
            logo.turtleHeaps[0] = [...Array(999).fill(0), 42];
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(1000);
            expect(turtleHeapBlock.arg(logo, 0, blk, null)).toBe(42);
            expect(activity.errorMsg).not.toHaveBeenCalled();

            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(1001);
            expect(turtleHeapBlock.arg(logo, 0, blk, null)).toBe(42);
            expect(activity.errorMsg).toHaveBeenCalledWith("Maximum heap size is 1000.");
            expect(logo.turtleHeaps[0]).toHaveLength(1000);
        });

        it("should adjust index > 1000 to 1000", () => {
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(1500);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Maximum heap size is 1000.");
            expect(logo.turtleHeaps[0].length).toBe(1000);
        });

        it("should grow heap if index > heap length", () => {
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(5);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(logo.turtleHeaps[0].length).toBe(5);
            expect(result).toBe(0);
        });

        it("should create heap if it doesn't exist", () => {
            delete logo.turtleHeaps[0];
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(1);
            turtleHeapBlock.arg(logo, 0, blk, null);
            expect(logo.turtleHeaps[0]).toBeDefined();
        });

        it("should return error if index is not a number", () => {
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce("not a number");
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, blk);
            expect(result).toBe(0);
        });

        it("should return error if index is NaN", () => {
            logo.turtleHeaps[0] = [10, 20, 30];
            logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(NaN);
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, blk);
            expect(result).toBe(0);
            expect(logo.turtleHeaps[0]).toEqual([10, 20, 30]);
        });

        it.each([Infinity, -Infinity])(
            "should return error and leave the heap alone if index is %s",
            nonFinite => {
                logo.turtleHeaps[0] = [10, 20, 30];
                logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(nonFinite);
                const result = turtleHeapBlock.arg(logo, 0, blk, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, blk);
                expect(result).toBe(0);
                expect(logo.turtleHeaps[0]).toEqual([10, 20, 30]);
            }
        );

        it.each([NaN, Infinity, -Infinity])(
            "should return error and keep target heap absent if index is %s",
            nonFinite => {
                delete logo.turtleHeaps[0];
                logo.parseArg.mockReturnValueOnce("Yertle").mockReturnValueOnce(nonFinite);
                const result = turtleHeapBlock.arg(logo, 0, blk, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, blk);
                expect(result).toBe(0);
                expect(0 in logo.turtleHeaps).toBe(false);
            }
        );
    });

    describe("StopTurtleBlock", () => {
        let stopTurtleBlock;

        beforeEach(() => {
            stopTurtleBlock = createdBlocks["stopTurtle"];
        });

        it("should return error if args[0] is null", () => {
            stopTurtleBlock.flow([null], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        it("should return error if turtle not found", () => {
            logo.parseArg = jest.fn(() => "NonExistent");
            stopTurtleBlock.flow(["NonExistent"], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", 10);
        });

        it("should stop turtle when found", () => {
            const tur = turtles.ithTurtle(0);
            tur.queue = [1, 2, 3];
            tur.running = true;
            stopTurtleBlock.flow(["Yertle"], logo, 0, 10);
            expect(tur.queue).toEqual([]);
            expect(tur.parentFlowQueue).toEqual([]);
            expect(tur.unhighlightQueue).toEqual([]);
            expect(tur.parameterQueue).toEqual([]);
            expect(tur.running).toBe(false);
            expect(logo.doBreak).toHaveBeenCalledWith(tur);
            expect(logo.stopTurtleRun).not.toHaveBeenCalled();
        });

        it("should stop another turtle and keep the caller running", () => {
            const caller = turtles.ithTurtle(1);
            caller.running = true;
            stopTurtleBlock.flow(["Yertle"], logo, 1, 10);
            expect(logo.stopTurtleRun).toHaveBeenCalledWith("0");
            expect(caller.running).toBe(true);
            expect(caller.queue).toEqual([1, 2, 3]);
            expect(logo.doBreak).not.toHaveBeenCalled();
        });
    });

    describe("StartTurtleBlock", () => {
        let startTurtleBlock;
        const blk = 50;

        beforeEach(() => {
            startTurtleBlock = createdBlocks["startTurtle"];
            const tur = turtles.ithTurtle(0);
            tur.startBlock = activity.blocks.blockList[50];
            activity.blocks.blockList[50] = tur.startBlock;
        });

        it("should return error if args[0] is null", () => {
            startTurtleBlock.flow([null], logo, 0, 10, null, [], false);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        it("should return error if turtle not found", () => {
            startTurtleBlock.flow(["NonExistent"], logo, 0, 10, null, [], false);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", 10);
        });

        it("should return error if turtle is already running", () => {
            const tur = turtles.ithTurtle(0);
            tur.running = true;
            startTurtleBlock.flow(["Yertle"], logo, 0, 10, null, [], false);
            expect(activity.errorMsg).toHaveBeenCalledWith("Turtle is already running.", 10);
        });

        it("should start turtle when found and not running", () => {
            const tur = turtles.ithTurtle(0);
            tur.running = false;
            tur.startBlock = activity.blocks.blockList[50];
            activity.blocks.blockList[50] = tur.startBlock;
            startTurtleBlock.flow(["Yertle"], logo, 0, 50, null, [], false);
            expect(tur.running).toBe(true);
            expect(tur.queue).toEqual([]);
        });

        it("should return error if start block not found", () => {
            const tur = turtles.ithTurtle(0);
            tur.running = false;
            tur.startBlock = { name: "other" };
            startTurtleBlock.flow(["Yertle"], logo, 0, 10, null, [], false);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find start block Yertle", 10);
        });
    });

    describe("music clock of a turtle that starts to play again", () => {
        const NOW = 1000000;
        let target;
        let caller;
        let timeAtRun;

        // Turtle1 runs the block and Yertle starts to play.
        const run = name => {
            const arg = name === "startTurtle" ? [] : [100];
            createdBlocks[name].flow(["Yertle", ...arg], logo, 1, 10, null, [], false);
        };

        beforeEach(() => {
            jest.spyOn(Date, "now").mockReturnValue(NOW);
            target = turtles.ithTurtle(0);
            caller = turtles.ithTurtle(1);
            caller.running = true;
            activity.blocks.blockList = [target.startBlock];
            timeAtRun = null;
            logo.runFromBlock.mockImplementation(() => {
                timeAtRun = target.singer.turtleTime;
            });
            // The first note was 9 seconds ago.
            logo.firstNoteTime = NOW - 9000;
            caller.singer.turtleTime = 2;
        });

        afterEach(() => {
            Date.now.mockRestore();
        });

        it.each(["startTurtle", "setturtle"])("%s moves an old clock to the present", name => {
            target.singer.turtleTime = 5;
            run(name);
            expect(timeAtRun).toBe(9);
            expect(caller.singer.turtleTime).toBe(2);
        });

        it.each(["startTurtle", "setturtle"])(
            "%s uses the clock of the turtle that runs it when that is ahead",
            name => {
                target.singer.turtleTime = 5;
                caller.singer.turtleTime = 9.05;
                run(name);
                expect(timeAtRun).toBe(9.05);
            }
        );

        it("startTurtle moves back the clock of a turtle that was stopped during a note", () => {
            target.singer.turtleTime = 12;
            run("startTurtle");
            expect(timeAtRun).toBe(9);
        });

        it("startTurtle starts from 0 before the first note", () => {
            logo.firstNoteTime = null;
            target.singer.turtleTime = 5;
            run("startTurtle");
            expect(timeAtRun).toBe(0);
        });

        it("setturtle never moves the clock back", () => {
            target.singer.turtleTime = 12;
            run("setturtle");
            expect(timeAtRun).toBe(12);
        });

        it("setturtle leaves the clock of a running turtle alone", () => {
            target.running = true;
            target.singer.turtleTime = 5;
            run("setturtle");
            expect(timeAtRun).toBe(5);
        });

        it.each(["startTurtle", "setturtle"])("%s uses the export time in an export", name => {
            logo._exportingNotation = true;
            logo._exportTime = 7;
            logo._exportClock = {};
            target.singer.turtleTime = 5;
            run(name);
            expect(timeAtRun).toBe(7);
        });
    });

    describe("TurtleColorBlock", () => {
        let turtleColorBlock;
        const blk = 50;

        beforeEach(() => {
            turtleColorBlock = createdBlocks["turtlecolor"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return color of target turtle", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = turtleColorBlock.arg(logo, 0, blk, null);
            expect(result).toBe("#FF0000");
        });

        it("should return color of current turtle if target not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            activity.blocks.blockList[blk].connections[1] = null;
            const result = turtleColorBlock.arg(logo, 0, blk, null);
            expect(result).toBe("#FF0000");
        });
    });

    describe("TurtleHeadingBlock", () => {
        let turtleHeadingBlock;
        const blk = 50;

        beforeEach(() => {
            turtleHeadingBlock = createdBlocks["turtleheading"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return heading of target turtle", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = turtleHeadingBlock.arg(logo, 0, blk, null);
            expect(result).toBe(90);
        });

        it("should return heading of current turtle if target not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            activity.blocks.blockList[blk].connections[1] = null;
            const result = turtleHeadingBlock.arg(logo, 0, blk, null);
            expect(result).toBe(90);
        });
    });

    describe("SetXYTurtleBlock", () => {
        let setXYTurtleBlock;

        beforeEach(() => {
            setXYTurtleBlock = createdBlocks["setxyturtle"];
        });

        it("should return error if args[0] is null", () => {
            setXYTurtleBlock.flow([null, 10, 20], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(turtles.getTurtle(0).painter.doSetXY).not.toHaveBeenCalled();
        });

        it("should return error if turtle not found", () => {
            setXYTurtleBlock.flow(["NonExistent", 10, 20], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", 10);
        });

        it("should set XY position for valid turtle", () => {
            setXYTurtleBlock.flow(["Yertle", 10, 20], logo, 0, 10);
            const tur = turtles.getTurtle(0);
            expect(tur.painter.doSetXY).toHaveBeenCalledWith(10, 20);
        });

        it("should return error if x or y is string", () => {
            setXYTurtleBlock.flow(["Yertle", "10", 20], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, 10);
            expect(logo.stopTurtle).toBe(true);
        });
    });

    describe("SetTurtleBlock", () => {
        let setTurtleBlock;

        beforeEach(() => {
            setTurtleBlock = createdBlocks["setturtle"];
        });

        it("should return error if args[0] is null", () => {
            setTurtleBlock.flow([null, 100], logo, 0, 10, null, [], false);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(logo.runFromBlock).not.toHaveBeenCalled();
        });

        it("should run from block for valid turtle", () => {
            setTurtleBlock.flow(["Yertle", 100], logo, 0, 10, null, [], false);
            expect(logo.runFromBlock).toHaveBeenCalledWith(logo, "0", 100, false, null);
        });

        it("should return error if turtle not found", () => {
            setTurtleBlock.flow(["NonExistent", 100], logo, 0, 10, null, [], false);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", 10);
        });
    });

    describe("YTurtleBlock", () => {
        let yTurtleBlock;
        const blk = 50;

        beforeEach(() => {
            yTurtleBlock = createdBlocks["yturtle"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return Y position of target turtle", () => {
            logo.parseArg.mockReturnValue("Yertle");
            turtles.screenY2turtleY.mockReturnValue(200);
            const result = yTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(200);
        });

        it("should return Y position of current turtle if target not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            activity.blocks.blockList[blk].connections[1] = null;
            turtles.screenY2turtleY.mockReturnValue(200);
            const result = yTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(200);
        });
    });

    describe("XTurtleBlock", () => {
        let xTurtleBlock;
        const blk = 50;

        beforeEach(() => {
            xTurtleBlock = createdBlocks["xturtle"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return X position of target turtle", () => {
            logo.parseArg.mockReturnValue("Yertle");
            turtles.screenX2turtleX.mockReturnValue(100);
            const result = xTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(100);
        });

        it("should return X position of current turtle if target not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            activity.blocks.blockList[blk].connections[1] = null;
            turtles.screenX2turtleX.mockReturnValue(100);
            const result = xTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(100);
        });
    });

    describe("TurtleElapsedNotesBlock", () => {
        let turtleElapsedNotesBlock;
        const blk = 50;

        beforeEach(() => {
            turtleElapsedNotesBlock = createdBlocks["turtleelapsednotes"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return elapsed notes ratio for target turtle", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = turtleElapsedNotesBlock.arg(logo, 0, blk, null);
            expect(result).toBe(10 / 20);
        });

        it("should return elapsed notes ratio for current turtle if target not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            activity.blocks.blockList[blk].connections[1] = null;
            const result = turtleElapsedNotesBlock.arg(logo, 0, blk, null);
            expect(result).toBe(10 / 20);
        });
    });

    describe("TurtlePitchBlock", () => {
        let turtlePitchBlock;
        const blk = 50;

        beforeEach(() => {
            turtlePitchBlock = createdBlocks["turtlepitch"];
            activity.blocks.blockList[blk] = { connections: [null, 100], value: null };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return pitch number from lastNotePlayed", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = turtlePitchBlock.arg(logo, 0, blk, null);
            expect(result).toBe(40);
            expect(activity.blocks.blockList[blk].value).toBeDefined();
        });

        it("should return pitch number from notePitches if lastNotePlayed is null", () => {
            const tur = turtles.ithTurtle(0);
            tur.singer.lastNotePlayed = null;
            logo.parseArg.mockReturnValue("Yertle");
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(getNote).toHaveBeenCalled();
        });

        it("should return default pitch if no notes available", () => {
            const tur = turtles.ithTurtle(0);
            tur.singer.lastNotePlayed = null;
            tur.singer.notePitches = [];
            logo.parseArg.mockReturnValue("Yertle");
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(INVALIDPITCH, blk);
        });

        it("should return error if turtle not found and use current turtle", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", blk);
        });
    });

    describe("TurtleNoteBlock", () => {
        let turtleNoteBlock;
        const blk = 50;

        beforeEach(() => {
            turtleNoteBlock = createdBlocks["turtlenote"];
            activity.blocks.blockList[blk] = {
                connections: [null, 100],
                name: "turtlenote",
                value: null
            };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return note value from inNoteBlock", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = turtleNoteBlock.arg(logo, 0, blk, null);
            expect(result).toBe(0.25);
            expect(activity.blocks.blockList[blk].value).toBe(1 / 4);
        });

        it("should return note value from lastNotePlayed", () => {
            const tur = turtles.ithTurtle(0);
            tur.singer.inNoteBlock = [];
            logo.parseArg.mockReturnValue("Yertle");
            turtleNoteBlock.arg(logo, 0, blk, null);
            expect(activity.blocks.blockList[blk].value).toBe(0.5);
        });

        it("should return note value from noteBeat", () => {
            const tur = turtles.ithTurtle(0);
            tur.singer.inNoteBlock = [0];
            tur.singer.lastNotePlayed = null;
            logo.parseArg.mockReturnValue("Yertle");
            const result = turtleNoteBlock.arg(logo, 0, blk, null);
            expect(result).toBe(0.25);
            expect(activity.blocks.blockList[blk].value).toBe(0.25);
        });

        it("should return -1 if no notes available", () => {
            const tur = turtles.ithTurtle(0);
            tur.singer.inNoteBlock = [];
            tur.singer.lastNotePlayed = null;
            tur.singer.notePitches = [];
            logo.parseArg.mockReturnValue("Yertle");
            turtleNoteBlock.arg(logo, 0, blk, null);
            expect(activity.blocks.blockList[blk].value).toBe(-1);
        });

        it("should return error if turtle not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            turtleNoteBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", blk);
            expect(activity.blocks.blockList[blk].value).toBe(-1);
        });
    });

    describe("TurtleNote2Block", () => {
        it("should be created and have correct properties", () => {
            const turtleNote2Block = createdBlocks["turtlenote2"];
            expect(turtleNote2Block).toBeDefined();
            expect(turtleNote2Block.hidden).toBe(true);
            expect(turtleNote2Block.deprecated).toBe(true);
        });
    });

    describe("legacy ensemble reporters through Logo.parseArg", () => {
        const { Logo } = require("../../logo");

        it.each([
            ["turtlepitch", "Yertle", 40],
            ["turtlepitch", "Missing", 40],
            ["turtlenote", "Yertle", 0.25],
            ["turtlenote2", "Yertle", 4],
            ["turtlenote", "Missing", -1],
            ["turtlenote2", "Missing", -1]
        ])("evaluates %s for %s as %p", (name, target, expected) => {
            const blk = 50;
            activity.blocks.blockList[blk] = {
                name,
                connections: [null, 100],
                protoblock: createdBlocks[name],
                value: null
            };
            logo.turtles = turtles;
            logo.blockList = activity.blocks.blockList;
            logo.parseArg.mockReturnValue(target);

            expect(Logo.prototype.parseArg(logo, 0, blk, null, null)).toBe(expected);
            expect(activity.blocks.blockList[blk].value).toBe(expected);
        });

        it("returns zero for a zero-valued reciprocal note reporter", () => {
            const blk = 50;
            activity.blocks.blockList[blk] = {
                name: "turtlenote2",
                connections: [null, 100],
                protoblock: createdBlocks.turtlenote2
            };
            const tur = turtles.ithTurtle(0);
            tur.singer.inNoteBlock = [];
            tur.singer.lastNotePlayed = ["C4", 0];
            logo.turtles = turtles;
            logo.blockList = activity.blocks.blockList;
            logo.parseArg.mockReturnValue("Yertle");

            expect(Logo.prototype.parseArg(logo, 0, blk, null, null)).toBe(0);
            expect(activity.blocks.blockList[blk].value).toBe(0);
        });
    });

    describe("TurtleSyncBlock", () => {
        let turtleSyncBlock;

        beforeEach(() => {
            turtleSyncBlock = createdBlocks["turtlesync"];
        });

        it("should return error if args[0] is null", () => {
            turtleSyncBlock.flow([null], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        it("should return error if turtle not found", () => {
            turtleSyncBlock.flow(["NonExistent"], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", 10);
        });

        it("should sync turtleTime when turtle found", () => {
            const tur1 = turtles.ithTurtle(0);
            const tur2 = turtles.ithTurtle(1);
            tur2.singer.turtleTime = 200;
            turtleSyncBlock.flow(["Turtle1"], logo, 0, 10);
            expect(tur1.singer.turtleTime).toBe(200);
        });
    });

    describe("FoundTurtleBlock", () => {
        let foundTurtleBlock;
        const blk = 50;

        beforeEach(() => {
            foundTurtleBlock = createdBlocks["foundturtle"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
        });

        it("should return true if turtle found", () => {
            logo.parseArg.mockReturnValue("Yertle");
            const result = foundTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(true);
        });

        it("should return false if turtle not found", () => {
            logo.parseArg.mockReturnValue("NonExistent");
            const result = foundTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(false);
        });

        it("should return false if the name slot is empty", () => {
            // Empty the slot and mirror logo.parseArg, which reports the
            // missing argument and returns null for an empty connection.
            activity.blocks.blockList[blk].connections = [null, null];
            logo.parseArg.mockImplementation((l, t, cblk, parentBlk) => {
                if (cblk === null) {
                    activity.errorMsg(NOINPUTERRORMSG, parentBlk);
                    return null;
                }
                return "Yertle";
            });
            const result = foundTurtleBlock.arg(logo, 0, blk, null);
            expect(result).toBe(false);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
        });
    });

    describe("NewTurtleBlock", () => {
        let newTurtleBlock;
        const blk = 50;

        beforeEach(() => {
            newTurtleBlock = createdBlocks["newturtle"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "NewTurtle" };
            activity.blocks.loadNewBlocks = jest.fn();
            turtles.turtleX2screenX.mockReturnValue(100);
            turtles.turtleY2screenY.mockReturnValue(200);
        });

        it("uses the name already popped by the interpreter without consuming another entry", () => {
            const heap = ["Bass", "Lead"];
            activity.blocks.blockList[100] = { name: "pop" };
            logo.parseArg.mockImplementation(() => heap.pop());

            const name = logo.parseArg(logo, 0, 100, blk, null);
            newTurtleBlock.flow([name], logo, 0, blk, null);

            expect(heap).toEqual(["Bass"]);
            const [stack] = activity.blocks.loadNewBlocks.mock.calls[0];
            expect(stack[2][1]).toEqual(["text", { value: "Lead" }]);
        });

        it("should dispatch event if turtle already exists", () => {
            newTurtleBlock.flow(["Yertle"], logo, 0, blk, null);
            expect(activity.stage.dispatchEvent).toHaveBeenCalledWith("Yertle");
            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        it("should not report an empty name slot twice or create a turtle", () => {
            activity.blocks.blockList[blk].connections = [null, null];
            logo.parseArg.mockImplementation((l, t, cblk, parentBlk) => {
                activity.errorMsg(NOINPUTERRORMSG, parentBlk);
                return null;
            });

            const name = logo.parseArg(logo, 0, null, blk, null);
            newTurtleBlock.flow([name], logo, 0, blk, null);

            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledTimes(1);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
        });
    });

    describe("SetTurtleColorBlock", () => {
        let setTurtleColorBlock;

        beforeEach(() => {
            setTurtleColorBlock = createdBlocks["setturtlecolor"];
        });

        it("should return error if args[0] is null", () => {
            setTurtleColorBlock.flow([null], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        it("should set color for number input", () => {
            const tur = turtles.ithTurtle(0);
            tur.doTurtleShell = jest.fn();
            setTurtleColorBlock.flow([50], logo, 0, 10);
            expect(getMunsellColor).toHaveBeenCalledWith(50, 50, 100);
            expect(tur.doTurtleShell).toHaveBeenCalled();
        });

        it("should set default color for non-number input", () => {
            const tur = turtles.ithTurtle(0);
            tur.doTurtleShell = jest.fn();
            setTurtleColorBlock.flow(["red"], logo, 0, 10);
            expect(getMunsellColor).toHaveBeenCalledWith(0, 50, 100);
            expect(tur.doTurtleShell).toHaveBeenCalled();
        });

        it.each([[-Infinity], [Infinity], [NaN]])(
            "should set the default color for a non-finite number (%p)",
            hue => {
                const tur = turtles.ithTurtle(0);
                tur.doTurtleShell = jest.fn();
                getMunsellColor.mockClear();
                setTurtleColorBlock.flow([hue], logo, 0, 10);
                expect(getMunsellColor).toHaveBeenCalledWith(0, 50, 100);
                expect(getMunsellColor).toHaveBeenCalledWith(0, 70, 80);
                expect(getMunsellColor).not.toHaveBeenCalledWith(hue, 50, 100);
                expect(tur.doTurtleShell).toHaveBeenCalled();
            }
        );
    });

    describe("TurtleNameBlock", () => {
        let turtleNameBlock;

        beforeEach(() => {
            turtleNameBlock = createdBlocks["turtlename"];
        });

        it("should return name of turtle", () => {
            const result = turtleNameBlock.arg(logo, 0);
            expect(result).toBe("Yertle");
        });
    });

    describe("NumberOfTurtlesBlock", () => {
        let numberOfTurtlesBlock;

        beforeEach(() => {
            numberOfTurtlesBlock = createdBlocks["turtlecount"];
        });

        it("should return turtle count", () => {
            const result = numberOfTurtlesBlock.arg();
            expect(result).toBe(3);
        });
    });

    describe("NthTurtleNameBlock", () => {
        let nthTurtleNameBlock;
        const blk = 50;

        beforeEach(() => {
            nthTurtleNameBlock = createdBlocks["nthturtle"];
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "number", value: 1 };
        });

        it("should return error if connection is null", () => {
            activity.blocks.blockList[blk].connections[1] = null;
            const result = nthTurtleNameBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, blk);
            expect(result).toBe(0);
        });

        it("should return name of nth turtle", () => {
            logo.parseArg.mockReturnValue(1);
            const result = nthTurtleNameBlock.arg(logo, 0, blk, null);
            expect(result).toBe("Yertle");
        });

        it.each([
            [1.2, "Yertle"],
            [1.99, "Yertle"],
            [2.5, "Turtle1"]
        ])("uses the turtle at the floored one-based index %p", (index, expected) => {
            logo.parseArg.mockReturnValue(index);
            expect(nthTurtleNameBlock.arg(logo, 0, blk, null)).toBe(expected);
        });

        it("should return error if index is out of range", () => {
            logo.parseArg.mockReturnValue(10);
            const result = nthTurtleNameBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle");
            expect(result).toBe("");
        });

        it("skips a trashed turtle, matching mouse count", () => {
            turtles.getTurtle(1).inTrash = true;
            logo.parseArg.mockReturnValue(2);
            expect(nthTurtleNameBlock.arg(logo, 0, blk, null)).toBe("Turtle2");
        });

        it("errors past the countable turtles even if a trashed one exists", () => {
            turtles.getTurtle(2).inTrash = true;
            logo.parseArg.mockReturnValue(3);
            expect(nthTurtleNameBlock.arg(logo, 0, blk, null)).toBe("");
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle");
        });

        it("skips a companion turtle, matching mouse count", () => {
            turtles.getTurtle(0).companionTurtle = 1;
            logo.parseArg.mockReturnValue(2);
            expect(nthTurtleNameBlock.arg(logo, 0, blk, null)).toBe("Turtle2");
        });

        it("should return error if index is not a number", () => {
            logo.parseArg.mockReturnValue("not a number");
            const result = nthTurtleNameBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(result).toBe("");
        });
    });

    describe("SetTurtleNameBlock", () => {
        let setTurtleNameBlock;

        beforeEach(() => {
            setTurtleNameBlock = createdBlocks["setturtlename"];
        });

        it("should return error if args are null", () => {
            setTurtleNameBlock.flow([null, "NewName"], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        it("should rename current turtle if args[0] is -1", () => {
            const tur = turtles.getTurtle(0);
            setTurtleNameBlock.flow([-1, "NewName"], logo, 0, 10);
            expect(tur.rename).toHaveBeenCalledWith("NewName");
            expect(tur.rename).toHaveBeenCalledTimes(1);
        });

        it.each([1, "Turtle1"])("renames only the selected mouse %p", source => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            for (let i = 0; i < turtles.getTurtleCount(); i++) {
                const mouse = turtles.getTurtle(i);
                mouse.rename.mockImplementation(name => {
                    mouse.name = name;
                });
            }

            setTurtleNameBlock.flow([source, "Melody"], logo, 0, 10);

            expect(turtles.getTurtle(0).name).toBe("Yertle");
            expect(turtles.getTurtle(0).rename).not.toHaveBeenCalled();
            expect(turtles.getTurtle(1).name).toBe("Melody");
            expect(turtles.getTurtle(1).rename).toHaveBeenCalledTimes(1);
            expect(turtles.getTurtle(2).rename).not.toHaveBeenCalled();
            expect(getTargetTurtle(turtles, "Melody")).toBe("1");
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should rename turtle by index", () => {
            const tur = turtles.getTurtle(1);
            setTurtleNameBlock.flow([1, "NewName"], logo, 0, 10);
            expect(tur.rename).toHaveBeenCalledWith("NewName");
        });

        it("should rename the last turtle by index", () => {
            const lastTurtle = turtles.getTurtle(2);
            setTurtleNameBlock.flow([2, "NewName"], logo, 0, 10);

            expect(lastTurtle.rename).toHaveBeenCalledWith("NewName");
            expect(lastTurtle.rename).toHaveBeenCalledTimes(1);
            expect(turtles.getTurtle(0).rename).not.toHaveBeenCalled();
            expect(turtles.getTurtle(1).rename).not.toHaveBeenCalled();
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should return an error for the first out-of-range index", () => {
            setTurtleNameBlock.flow([3, "NewName"], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle 3", 10);
            expect(turtles.getTurtle(0).rename).not.toHaveBeenCalled();
            expect(turtles.getTurtle(1).rename).not.toHaveBeenCalled();
            expect(turtles.getTurtle(2).rename).not.toHaveBeenCalled();
        });

        it("should return an error if the new name is null", () => {
            setTurtleNameBlock.flow([1, null], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
            expect(turtles.getTurtle(0).rename).not.toHaveBeenCalled();
            expect(turtles.getTurtle(1).rename).not.toHaveBeenCalled();
            expect(turtles.getTurtle(2).rename).not.toHaveBeenCalled();
        });

        it("should rename turtle by name", () => {
            const tur = turtles.getTurtle(0);
            setTurtleNameBlock.flow(["Yertle", "NewName"], logo, 0, 10);
            expect(tur.rename).toHaveBeenCalledWith("NewName");
        });

        it("should return error if turtle not found", () => {
            setTurtleNameBlock.flow(["NonExistent", "NewName"], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle NonExistent", 10);
        });
    });

    describe("SetTurtleName2Block", () => {
        let setTurtleName2Block;

        beforeEach(() => {
            setTurtleName2Block = createdBlocks["setturtlename2"];
        });

        it("should return error if args[0] is null", () => {
            setTurtleName2Block.flow([null], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        it("should rename current turtle", () => {
            const tur = turtles.getTurtle(0);
            setTurtleName2Block.flow(["NewName"], logo, 0, 10);
            expect(tur.rename).toHaveBeenCalledWith("NewName");
        });
    });

    describe("Music Blocks mode", () => {
        beforeEach(() => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            createdBlocks = {};
            activity.blocks.blockList = {
                10: { connections: [null, 20, null], name: "test" },
                20: { name: "text", value: "Yertle" },
                50: { connections: [null, 100, null], name: "test2" },
                100: { name: "number", value: 1 }
            };
            // Setup additional blockList entries for the terminology loop
            [10, 50].forEach(idx => {
                activity.blocks.blockList[idx].connections = [null, 20, 40];
            });
            activity.blocks.blockList[40] = { name: "number", value: 1 };

            setupEnsembleBlocks(activity);
        });

        it("should use mouse terminology in various blocks", () => {
            const blocksToTest = [
                { name: "stopTurtle", type: "flow", args: ["NonExistent"] },
                { name: "startTurtle", type: "flow", args: ["NonExistent"] },
                { name: "setxyturtle", type: "flow", args: ["NonExistent", 0, 0] },
                { name: "setturtle", type: "flow", args: ["NonExistent", 100] },
                { name: "turtlesync", type: "flow", args: ["NonExistent"] },
                { name: "setturtlename", type: "flow", args: ["NonExistent", "NewName"] }
            ];

            blocksToTest.forEach(config => {
                const block = createdBlocks[config.name];
                block.flow(config.args, logo, 0, 10);
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    expect.stringContaining("mouse"),
                    10
                );
            });

            const argBlocks = [
                { name: "turtlepitch" },
                { name: "turtlenote" },
                { name: "turtleheap" }
            ];

            argBlocks.forEach(config => {
                const block = createdBlocks[config.name];
                logo.parseArg.mockReturnValue("NonExistent");
                block.arg(logo, 0, 50, null);
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    expect.stringContaining("mouse"),
                    50
                );
            });
        });

        it("should show error for already running mouse", () => {
            const startTurtleBlock = createdBlocks["startTurtle"];
            const tur = turtles.ithTurtle(0);
            tur.running = true;
            startTurtleBlock.flow(["Yertle"], logo, 0, 10);
            expect(activity.errorMsg).toHaveBeenCalledWith("Mouse is already running.", 10);
        });
    });
    describe("StartTurtleBlock foundStartBlock=true (lines 286-289)", () => {
        it("should call runFromBlock when startBlock found in blockList array", () => {
            const startTurtleBlock = createdBlocks["startTurtle"];
            const tur = turtles.ithTurtle(0);
            tur.running = false;
            const startBlkObj = { name: "start" };
            tur.startBlock = startBlkObj;
            activity.blocks.blockList = [startBlkObj];
            startTurtleBlock.flow(["Yertle"], logo, 0, 0, null, [], false);
            expect(logo.runFromBlock).toHaveBeenCalled();
        });
    });

    describe("NthTurtleNameBlock _THIS_IS_MUSIC_BLOCKS_ (line 1213)", () => {
        it("should show mouse error when index out of range in music blocks mode", () => {
            global._THIS_IS_MUSIC_BLOCKS_ = true;
            createdBlocks = {};
            setupEnsembleBlocks(activity);
            const nthTurtleNameBlock = createdBlocks["nthturtle"];
            activity.blocks.blockList[50] = { connections: [null, 100] };
            logo.parseArg.mockReturnValue(10);
            nthTurtleNameBlock.arg(logo, 0, 50, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("mouse"));
            global._THIS_IS_MUSIC_BLOCKS_ = false;
        });
    });

    describe("NewTurtleBlock __afterLoad callback", () => {
        it("should init and run turtle after finishedLoading event", () => {
            const newTurtleBlock = createdBlocks["newturtle"];

            activity.blocks.blockList = [];
            activity.blocks.blockList[0] = { connections: [null, 1] };
            activity.blocks.blockList[1] = { name: "text", value: "BrandNewTurtle" };
            activity.blocks.loadNewBlocks = jest.fn();
            activity.turtles.getTurtle = jest.fn(() => ({ x: 0, y: 0 }));

            newTurtleBlock.flow(["BrandNewTurtle"], logo, 0, 0, null);

            activity.blocks.blockList[2] = { value: 0 };

            global.pubsub.emit("finishedLoading");

            expect(logo.initTurtle).toHaveBeenCalled();
            expect(logo.runFromBlock).toHaveBeenCalled();
        });
    });
    describe("getHelperTurtle null targetTurtle (line 54)", () => {
        it("should return null when parseArg returns null", () => {
            const turtleColorBlock = createdBlocks["turtlecolor"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
            logo.parseArg.mockReturnValue(null);
            const result = turtleColorBlock.arg(logo, 0, blk, null);
            expect(result).toBe("#FF0000"); // falls back to current turtle
        });
    });

    describe("TurtlePitchBlock lastNotePlayed branch (lines 735-749)", () => {
        it("should compute pitch from lastNotePlayed string", () => {
            const turtlePitchBlock = createdBlocks["turtlepitch"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100], value: null };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
            const tur = turtles.ithTurtle(0);
            tur.singer.lastNotePlayed = ["C4", 0.25];
            logo.parseArg.mockReturnValue("Yertle");
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(pitchToNumber).toHaveBeenCalled();
        });

        it("should parse multi-digit and negative octaves correctly for matched turtle", () => {
            const turtlePitchBlock = createdBlocks["turtlepitch"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100], value: null };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
            const tur = turtles.ithTurtle(0);
            logo.parseArg.mockReturnValue("Yertle");

            tur.singer.lastNotePlayed = ["C10", 0.25];
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(pitchToNumber).toHaveBeenCalledWith("C", 10, "C", "equal");

            tur.singer.lastNotePlayed = ["A-1", 0.25];
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(pitchToNumber).toHaveBeenCalledWith("A", -1, "C", "equal");
        });

        it("should parse multi-digit and negative octaves correctly in fallback path", () => {
            const turtlePitchBlock = createdBlocks["turtlepitch"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100], value: null };
            activity.blocks.blockList[100] = { name: "text", value: "UnknownTurtle" };
            const tur = turtles.ithTurtle(0);
            logo.parseArg.mockReturnValue("UnknownTurtle");

            tur.singer.lastNotePlayed = ["Gb12", 0.25];
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(pitchToNumber).toHaveBeenCalledWith("Gb", 12, "C", "equal");

            tur.singer.lastNotePlayed = ["F#-2", 0.25];
            turtlePitchBlock.arg(logo, 0, blk, null);
            expect(pitchToNumber).toHaveBeenCalledWith("F#", -2, "C", "equal");
        });

        it("should read a Hertz note as its nearest pitch for matched turtle", () => {
            const turtlePitchBlock = createdBlocks["turtlepitch"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100], value: null };
            activity.blocks.blockList[100] = { name: "text", value: "Yertle" };
            const tur = turtles.ithTurtle(0);
            logo.parseArg.mockReturnValue("Yertle");

            tur.singer.lastNotePlayed = [450, 0.25];
            expect(turtlePitchBlock.arg(logo, 0, blk, null)).toBe(40);
            expect(pitchToNumber).toHaveBeenLastCalledWith("A", 4, "C", "equal");

            tur.singer.lastNotePlayed = [460, 0.25];
            expect(turtlePitchBlock.arg(logo, 0, blk, null)).toBe(40);
            expect(pitchToNumber).toHaveBeenLastCalledWith("B♭", 4, "C", "equal");
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should read a Hertz note as its nearest pitch in fallback path", () => {
            const turtlePitchBlock = createdBlocks["turtlepitch"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100], value: null };
            activity.blocks.blockList[100] = { name: "text", value: "UnknownTurtle" };
            const tur = turtles.ithTurtle(0);
            logo.parseArg.mockReturnValue("UnknownTurtle");

            tur.singer.lastNotePlayed = [450, 0.25];
            expect(turtlePitchBlock.arg(logo, 0, blk, null)).toBe(40);
            expect(pitchToNumber).toHaveBeenLastCalledWith("A", 4, "C", "equal");
            expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find turtle UnknownTurtle", blk);
        });
    });

    describe("TurtleHeapBlock", () => {
        it("should floor fractional index", () => {
            const turtleHeapBlock = createdBlocks["turtleheap"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100, 101] };
            logo.parseArg.mockImplementation((lg, turtle, cblk) => {
                if (cblk === 100) return "Yertle";
                if (cblk === 101) return 2.5;
            });
            logo.turtleHeaps[0] = [10, 20, 30];
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(result).toBe(20);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should support negative indices down to -heap_length", () => {
            const turtleHeapBlock = createdBlocks["turtleheap"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100, 101] };
            logo.turtleHeaps[0] = [10, 20, 30];

            logo.parseArg.mockImplementation((lg, turtle, cblk) => {
                if (cblk === 100) return "Yertle";
                if (cblk === 101) return -1;
            });
            expect(turtleHeapBlock.arg(logo, 0, blk, null)).toBe(30);

            logo.parseArg.mockImplementation((lg, turtle, cblk) => {
                if (cblk === 100) return "Yertle";
                if (cblk === 101) return -2;
            });
            expect(turtleHeapBlock.arg(logo, 0, blk, null)).toBe(20);

            logo.parseArg.mockImplementation((lg, turtle, cblk) => {
                if (cblk === 100) return "Yertle";
                if (cblk === 101) return -3;
            });
            expect(turtleHeapBlock.arg(logo, 0, blk, null)).toBe(10);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should report empty heap and return 0 on empty heap with negative index", () => {
            const turtleHeapBlock = createdBlocks["turtleheap"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100, 101] };
            logo.turtleHeaps[0] = [];
            logo.parseArg.mockImplementation((lg, turtle, cblk) => {
                if (cblk === 100) return "Yertle";
                if (cblk === 101) return -1;
            });
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("empty heap");
            expect(result).toBe(0);
        });

        it("should adjust negative index < -heap_length and call errorMsg", () => {
            const turtleHeapBlock = createdBlocks["turtleheap"];
            const blk = 50;
            activity.blocks.blockList[blk] = { connections: [null, 100, 101] };
            logo.turtleHeaps[0] = [10, 20, 30];
            logo.parseArg.mockImplementation((lg, turtle, cblk) => {
                if (cblk === 100) return "Yertle";
                if (cblk === 101) return -4;
            });
            const result = turtleHeapBlock.arg(logo, 0, blk, null);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(result).toBe(10);
        });
    });
});
