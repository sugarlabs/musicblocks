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

// What MeterActions.setBPM and setMasterBPM return: null for a bpm or beat value they
// reject, otherwise the tempo clamped to 30-1000 quarter notes, counted in the beat value.
const tempoInUse = (bpm, beat) => {
    if (!Number.isFinite(bpm) || bpm <= 0 || !Number.isFinite(beat) || beat <= 0) {
        return null;
    }
    return Math.min(Math.max((bpm * beat) / 0.25, 30), 1000) * (0.25 / beat);
};

describe("MeterBlocks setup", () => {
    let activity;
    let logo;
    let blockRegistry;
    let Singer;
    let setupMeterBlocks;

    const expectedBlocks = [
        "currentmeter",
        "beatfactor",
        "bpmfactor",
        "measurevalue",
        "beatvalue",
        "notecounter",
        "notecounter2",
        "elapsednotes",
        "elapsednotes2",
        "drift",
        "offbeatdo",
        "onbeatdo",
        "everybeatdonew",
        "everybeatdo",
        "setmasterbpm2",
        "setmasterbpm",
        "setbpm3",
        "setbpm2",
        "setbpm",
        "pickup",
        "meter"
    ];

    const setupGlobals = () => {
        blockRegistry = {};

        global._ = message => message;
        global.NOINPUTERRORMSG = "NO_INPUT";
        global.NOACTIONERRORMSG = "NO_ACTION";
        global.TONEBPM = 600;
        global.TARGETBPM = 90;
        global.clampNumber = require("../../utils/utils-logic").clampNumber;

        class BaseBlock {
            constructor(name, label) {
                this.name = name;
                this.label = label;
                this.lang = "en";
                blockRegistry[this.name] = this;
            }

            setPalette(palette, activityRef) {
                this.palette = palette;
                this.activityRef = activityRef;
            }

            setHelpString(help) {
                this.help = help;
            }

            formBlock(schema) {
                this.schema = schema;
            }

            makeMacro(factory) {
                this.macroFactory = factory;
            }

            beginnerBlock(flag) {
                this.beginnerFlag = flag;
            }

            setup(activityRef) {
                this.setupActivity = activityRef;
            }

            set extraWidth(value) {
                this._extraWidth = value;
            }

            get extraWidth() {
                return this._extraWidth;
            }
        }

        global.ValueBlock = class extends BaseBlock {};
        global.LeftBlock = class extends BaseBlock {};
        global.FlowBlock = class extends BaseBlock {};
        global.FlowClampBlock = class extends global.FlowBlock {};

        Singer = {
            MeterActions: {
                getCurrentMeter: jest.fn(() => "current-meter"),
                getBeatFactor: jest.fn(() => 0.5),
                getBPM: jest.fn(() => 120),
                getMeasureCount: jest.fn(() => 3),
                getBeatCount: jest.fn(() => 2),
                getWholeNotesPlayed: jest.fn(() => 4),
                getNotesPlayed: jest.fn(() => 8),
                setNoClock: jest.fn(),
                onWeakBeatDo: jest.fn(),
                onStrongBeatDo: jest.fn(),
                onEveryBeatDo: jest.fn(),
                onEveryNoteDo: jest.fn(),
                setMasterBPM: jest.fn(tempoInUse),
                setBPM: jest.fn(tempoInUse),
                setPickup: jest.fn(),
                setMeter: jest.fn()
            },
            noteCounter: jest.fn(() => 11),
            numberOfNotes: jest.fn(() => 12),
            masterBPM: 0,
            defaultBPMFactor: 0
        };

        global.Singer = Singer;
    };

    const setupActivityAndLogo = () => {
        activity = {
            beginnerMode: false,
            blocks: {
                blockList: {}
            },
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        beatFactor: 0,
                        bpm: []
                    }
                }))
            },
            errorMsg: jest.fn()
        };

        logo = {
            inStatusMatrix: false,
            statusFields: [],
            actions: {},
            notation: {
                notationTempo: jest.fn()
            },
            tempo: {
                BPMBlocks: [],
                BPMs: [],
                BPMTurtles: [],
                beatValues: []
            },
            inTempo: false,
            insideMeterWidget: false,
            inMusicKeyboard: false,
            musicKeyboard: {},
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            parseArg: jest.fn().mockReturnValue(0.25)
        };
    };

    const loadModule = () => {
        setupMeterBlocks = require("../MeterBlocks");
        setupMeterBlocks(activity);
    };

    const getBlock = name => blockRegistry[name];

    beforeEach(() => {
        jest.resetModules();
        setupGlobals();
        setupActivityAndLogo();
        loadModule();
    });

    it("registers every meter block prototype", () => {
        expectedBlocks.forEach(name => {
            expect(getBlock(name)).toBeDefined();
        });
    });

    it("returns stored values via updateParameter for parameterized blocks", () => {
        const parameterBlocks = [
            "currentmeter",
            "beatfactor",
            "bpmfactor",
            "measurevalue",
            "beatvalue",
            "notecounter",
            "notecounter2",
            "elapsednotes",
            "elapsednotes2"
        ];

        parameterBlocks.forEach((name, index) => {
            const block = getBlock(name);
            activity.blocks.blockList[name] = { value: index };
            expect(block.updateParameter({}, 0, name)).toBe(index);
        });
    });

    it("handles status reporting and meter retrieval", () => {
        const block = getBlock("currentmeter");
        activity.blocks.blockList.current = {
            value: "4/4",
            connections: ["printBlock"]
        };
        activity.blocks.blockList.printBlock = { name: "print" };

        logo.inStatusMatrix = true;
        block.arg(logo, 0, "current");

        expect(logo.statusFields).toContainEqual(["current", "currentmeter"]);

        logo.inStatusMatrix = false;
        const value = block.arg(logo, 7, "current");
        expect(value).toBe("current-meter");
        expect(Singer.MeterActions.getCurrentMeter).toHaveBeenCalledWith(7);
    });

    it("reads and writes beat factor data", () => {
        const block = getBlock("beatfactor");
        const turtle = { singer: { beatFactor: 0 } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        block.setter(logo, 0.75, 2);
        expect(turtle.singer.beatFactor).toBe(0.75);

        activity.blocks.blockList.beatfactor = {
            value: 99,
            connections: ["printBlock"]
        };
        logo.inStatusMatrix = false;
        expect(block.arg(logo, 2, "beatfactor")).toBe(0.5);
        expect(Singer.MeterActions.getBeatFactor).toHaveBeenCalledWith(2);

        logo.inStatusMatrix = true;
        activity.blocks.blockList.printBlock = { name: "print" };
        block.arg(logo, 2, "beatfactor");
        expect(logo.statusFields).toContainEqual(["beatfactor", "beatfactor"]);
    });

    it("manages BPM factor stack", () => {
        const block = getBlock("bpmfactor");
        const turtle = { singer: { bpm: [60] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        block.setter(logo, 120, 0);
        expect(turtle.singer.bpm).toEqual([120]);

        turtle.singer.bpm = [];
        block.setter(logo, 90, 0);
        expect(turtle.singer.bpm).toEqual([90]);

        activity.blocks.blockList.bpmfactor = {
            value: 1,
            connections: ["printBlock"]
        };
        logo.inStatusMatrix = false;
        expect(block.arg(logo, 0, "bpmfactor")).toBe(120);
        expect(Singer.MeterActions.getBPM).toHaveBeenCalledWith(0);
    });

    it("reports measure and beat values through status matrix", () => {
        const measureBlock = getBlock("measurevalue");
        const beatBlock = getBlock("beatvalue");
        activity.blocks.blockList.measureBlk = {
            value: 1,
            connections: ["printBlock"]
        };
        activity.blocks.blockList.beatBlk = {
            value: 1,
            connections: ["printBlock"]
        };
        activity.blocks.blockList.printBlock = { name: "print" };

        logo.inStatusMatrix = true;
        measureBlock.arg(logo, 1, "measureBlk");
        beatBlock.arg(logo, 1, "beatBlk");

        expect(logo.statusFields).toEqual([
            ["measureBlk", "measurevalue"],
            ["beatBlk", "beatvalue"]
        ]);

        logo.inStatusMatrix = false;
        expect(measureBlock.arg(logo, 1, "measureBlk")).toBe(3);
        expect(beatBlock.arg(logo, 1, "beatBlk")).toBe(2);
    });
    it("setter clamps BPM to 60 when NaN", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [120] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, "notanumber", 0);
        expect(tur.singer.bpm[0]).toBe(60);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("setter clamps BPM to 30 when below minimum", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [120] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, 10, 0);
        expect(tur.singer.bpm[0]).toBe(30);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("setter clamps BPM to 1000 when above maximum", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [120] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, 9999, 0);
        expect(tur.singer.bpm[0]).toBe(1000);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("setter pushes BPM when bpm stack is empty", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, 120, 0);
        expect(tur.singer.bpm[0]).toBe(120);
    });

    it("counts notes and guards against missing inputs", () => {
        const noteCounter = getBlock("notecounter");
        const noteCounter2 = getBlock("notecounter2");
        activity.blocks.blockList.nc = { connections: [null, null], value: 0 };
        activity.blocks.blockList.nc2 = { connections: [null, "child"], value: 0 };
        activity.blocks.blockList.child = {};

        const result = noteCounter.arg(logo, 1, "nc");
        expect(result).toBe(0);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "nc");

        noteCounter2.arg(logo, 1, "nc2");
        expect(Singer.numberOfNotes).toHaveBeenCalledWith(logo, 1, "child");

        noteCounter.arg(logo, 1, "nc2");
        expect(Singer.noteCounter).toHaveBeenCalledWith(logo, 1, "child");
    });

    it("reports elapsed notes and beats with optional parsing", () => {
        const elapsedBlock = getBlock("elapsednotes");
        const elapsed2Block = getBlock("elapsednotes2");
        activity.blocks.blockList.elapsed = {
            value: 0,
            connections: ["printBlock"]
        };
        activity.blocks.blockList.elapsed2 = {
            value: 0,
            connections: ["printBlock", "child"]
        };
        activity.blocks.blockList.child = {};
        activity.blocks.blockList.printBlock = { name: "print" };

        logo.inStatusMatrix = true;
        elapsedBlock.arg(logo, 0, "elapsed");
        elapsed2Block.arg(logo, 0, "elapsed2");

        expect(logo.statusFields).toContainEqual(["elapsed", "elapsednotes"]);
        expect(logo.statusFields).toContainEqual(["elapsed2", "elapsednotes2"]);

        logo.inStatusMatrix = false;
        logo.parseArg.mockReturnValue(0.5);

        const value = elapsed2Block.arg(logo, 0, "elapsed2", 0.25);
        expect(value).toBe(8);
        expect(logo.parseArg).toHaveBeenCalled();
        expect(Singer.MeterActions.getNotesPlayed).toHaveBeenCalledWith(0.5, 0);
    });

    it("handles drift and beat-trigger flow blocks", () => {
        const driftBlock = getBlock("drift");
        driftBlock.flow([], logo, 0, "drift");
        expect(Singer.MeterActions.setNoClock).not.toHaveBeenCalled();

        const result = driftBlock.flow(["next"], logo, 0, "drift");
        expect(Singer.MeterActions.setNoClock).toHaveBeenCalledWith(0, "drift");
        expect(result).toEqual(["next", 1]);

        const offBeat = getBlock("offbeatdo");
        const onBeat = getBlock("onbeatdo");
        const everyBeatNew = getBlock("everybeatdonew");
        const everyBeat = getBlock("everybeatdo");

        logo.actions = { action: jest.fn(), clap: jest.fn() };

        offBeat.flow(["missing"], logo, 0, "off");
        expect(activity.errorMsg).toHaveBeenCalledWith(NOACTIONERRORMSG, "off", "missing");
        expect(Singer.MeterActions.onWeakBeatDo).not.toHaveBeenCalled();

        offBeat.flow(["action"], logo, 0, "off", null, null, true);
        expect(Singer.MeterActions.onWeakBeatDo).toHaveBeenCalledWith(
            "action",
            true,
            null,
            0,
            "off"
        );

        onBeat.flow([1, "clap"], logo, 0, "on", undefined, undefined, false);
        expect(Singer.MeterActions.onStrongBeatDo).toHaveBeenCalledWith(
            1,
            "clap",
            false,
            undefined,
            0,
            "on"
        );

        everyBeatNew.flow(["action"], logo, 0, "every", undefined, undefined, true);
        expect(Singer.MeterActions.onEveryBeatDo).toHaveBeenCalledWith(
            "action",
            true,
            undefined,
            0,
            "every"
        );

        everyBeat.flow(["action"], logo, 0, "everyNote", undefined, undefined, false);
        expect(Singer.MeterActions.onEveryNoteDo).toHaveBeenCalledWith(
            "action",
            false,
            undefined,
            0,
            "everyNote"
        );
    });

    it("configures master BPM with shared tempo metadata", () => {
        const block = getBlock("setmasterbpm2");
        activity.blocks.blockList.master = { connections: [null, "bpmText"] };
        activity.blocks.blockList.bpmText = { text: { text: "90" } };

        logo.inTempo = true;
        block.flow([120, 0.5], logo, 0, "master");

        expect(Singer.MeterActions.setMasterBPM).toHaveBeenCalledWith(120, 0.5, "master");
        expect(logo.notation.notationTempo).toHaveBeenCalledWith(0, 120, 0.5);
        expect(logo.tempo.BPMBlocks).toContain("master");
        expect(logo.tempo.BPMs).toEqual([120]);
    });

    it("clamps legacy master BPM values and records tempo entries", () => {
        const block = getBlock("setmasterbpm");
        activity.blocks.blockList.legacy = { connections: [null, "legacyText"] };
        activity.blocks.blockList.legacyText = { text: { text: "legacy" } };

        logo.inTempo = true;

        block.flow([20], logo, 0, "legacy");
        expect(activity.errorMsg).toHaveBeenCalledWith("Beats per minute must be > 30.", "legacy");
        expect(Singer.masterBPM).toBe(30);

        block.flow([1500], logo, 0, "legacy");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Maximum beats per minute is 1000.",
            "legacy"
        );
        expect(Singer.masterBPM).toBe(1000);

        block.flow([120], logo, 0, "legacy");
        expect(Singer.masterBPM).toBe(120);
        expect(Singer.defaultBPMFactor).toBe(TONEBPM / 120);
        expect(logo.tempo.BPMBlocks).toContain("legacy");
        // The clamped tempo the block actually set.
        expect(logo.tempo.BPMs).toEqual([30, 1000, 120]);
    });

    it("sets per-turtle BPM values and tempo metadata", () => {
        const block = getBlock("setbpm3");
        activity.blocks.blockList.bpm3 = { connections: [null, "text"] };
        activity.blocks.blockList.text = { text: { text: "text" } };

        logo.inTempo = true;
        block.flow([100, 0.25], logo, 1, "bpm3");

        expect(Singer.MeterActions.setBPM).toHaveBeenCalledWith(100, 0.25, 1, "bpm3");
        expect(logo.notation.notationTempo).toHaveBeenCalledWith(1, 100, 0.25);
        expect(logo.tempo.BPMBlocks).toContain("bpm3");
        expect(logo.tempo.BPMs).toEqual([100]);
    });

    it.each(["setmasterbpm2", "setbpm3"])(
        "%s notates the clamped tempo that plays, not the raw bpm",
        name => {
            const block = getBlock(name);
            activity.blocks.blockList.clamped = { connections: [null, "clampedText"] };
            activity.blocks.blockList.clampedText = { text: { text: "2000" } };

            block.flow([2000, 0.25], logo, 0, "clamped");
            expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 1000, 0.25);

            block.flow([10, 0.5], logo, 0, "clamped");
            expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 15, 0.5);

            // A tempo the setter rejects is not notated.
            logo.notation.notationTempo.mockClear();
            block.flow([0, 0.25], logo, 0, "clamped");
            block.flow([-60, 0.25], logo, 0, "clamped");
            block.flow([120, 0], logo, 0, "clamped");
            block.flow([NaN, 0.25], logo, 0, "clamped");
            block.flow([Infinity, 0.25], logo, 0, "clamped");
            block.flow([-Infinity, 0.25], logo, 0, "clamped");
            block.flow([120, NaN], logo, 0, "clamped");
            block.flow([120, Infinity], logo, 0, "clamped");
            block.flow([120, -Infinity], logo, 0, "clamped");
            expect(logo.notation.notationTempo).not.toHaveBeenCalled();

            // Nor is a block with missing arguments.
            block.flow([], logo, 0, "clamped");
            block.flow([120], logo, 0, "clamped");
            expect(logo.notation.notationTempo).not.toHaveBeenCalled();
        }
    );

    describe("the BPM given to the Tempo widget", () => {
        beforeEach(() => {
            logo.inTempo = true;
            // An operator block in the BPM slot has no number in its label.
            activity.blocks.blockList.slotBlock = { name: "multiply", text: { text: "" } };
        });

        it.each([
            ["setmasterbpm2", [120, 0.25]],
            ["setmasterbpm", [120]],
            ["setbpm3", [120, 0.25]]
        ])("%s gives the evaluated BPM, not the label of the block in the slot", (name, args) => {
            const block = getBlock(name);
            activity.blocks.blockList.bpmBlock = { connections: [null, "slotBlock"] };

            block.flow(args, logo, 0, "bpmBlock");

            expect(logo.tempo.BPMs).toEqual([120]);
            expect(logo.tempo.BPMBlocks).toEqual(["bpmBlock"]);
        });

        it.each([Infinity, NaN])("treats a %s BPM like an empty label", bpm => {
            const block = getBlock("setmasterbpm2");
            activity.blocks.blockList.bpmBlock = { connections: [null, "slotBlock"] };

            block.flow([bpm, 0.25], logo, 0, "bpmBlock");

            expect(logo.tempo.BPMs).toEqual([""]);
        });

        it("falls back to the slot's label when the BPM isn't a number", () => {
            const block = getBlock("setmasterbpm2");
            activity.blocks.blockList.bpmBlock = { connections: [null, "slotBlock"] };
            activity.blocks.blockList.slotBlock.text.text = "90";

            block.flow(["90", 0.25], logo, 0, "bpmBlock");

            expect(logo.tempo.BPMs).toEqual(["90"]);
        });
    });

    it("records the turtle that ran each BPM block for the Tempo widget", () => {
        activity.blocks.blockList.bpmBlock = { connections: [null, "num"] };
        activity.blocks.blockList.num = { text: { text: "120" } };
        const turtles = [{ name: "t0" }, { name: "t1" }, { name: "t2" }];
        activity.turtles.ithTurtle.mockImplementation(i => turtles[i]);
        logo.inTempo = true;

        getBlock("setmasterbpm2").flow([120, 0.25], logo, 0, "bpmBlock");
        getBlock("setbpm3").flow([200, 0.25], logo, 2, "bpmBlock");
        getBlock("setmasterbpm").flow([90], logo, 1, "bpmBlock");

        // One turtle per row, in step with BPMBlocks and BPMs. The turtle itself, not its index,
        // which shifts when a turtle is removed.
        expect(logo.tempo.BPMTurtles).toEqual([turtles[0], turtles[2], turtles[1]]);
        expect(logo.tempo.BPMTurtles[1]).toBe(turtles[2]);
        expect(logo.tempo.BPMBlocks).toHaveLength(3);
        expect(logo.tempo.BPMs).toHaveLength(3);
    });

    it("records no turtle outside a Tempo block", () => {
        activity.blocks.blockList.bpmBlock = { connections: [null, "num"] };
        activity.blocks.blockList.num = { text: { text: "120" } };
        logo.inTempo = false;

        getBlock("setbpm3").flow([200, 0.25], logo, 2, "bpmBlock");

        expect(logo.tempo.BPMTurtles).toEqual([]);
    });

    describe("the beat value given to the Tempo widget", () => {
        beforeEach(() => {
            logo.inTempo = true;
            activity.blocks.blockList.bpmBlock = { connections: [null, "slotBlock"] };
            activity.blocks.blockList.slotBlock = { name: "number", text: { text: "120" } };
        });

        it.each(["setmasterbpm2", "setbpm3"])("%s gives its evaluated beat value", name => {
            getBlock(name).flow([120, 1 / 8], logo, 0, "bpmBlock");

            expect(logo.tempo.BPMs).toEqual([120]);
            expect(logo.tempo.beatValues).toEqual([1 / 8]);
        });

        it.each([0, -0.25, NaN, Infinity, "1/8"])("gives 1/4 for a beat value of %s", beatValue => {
            getBlock("setmasterbpm2").flow([120, beatValue], logo, 0, "bpmBlock");

            expect(logo.tempo.beatValues).toEqual([0.25]);
        });

        it("gives 1/4 for the legacy master BPM block, which has no beat value", () => {
            getBlock("setmasterbpm").flow([120], logo, 0, "bpmBlock");

            expect(logo.tempo.beatValues).toEqual([0.25]);
        });

        it("keeps one beat value for each recorded BPM block", () => {
            getBlock("setmasterbpm").flow([90], logo, 0, "bpmBlock");
            getBlock("setbpm3").flow([120, 1 / 8], logo, 0, "bpmBlock");
            getBlock("setmasterbpm2").flow([60, 1 / 2], logo, 0, "bpmBlock");

            expect(logo.tempo.BPMs).toEqual([90, 120, 60]);
            expect(logo.tempo.beatValues).toEqual([0.25, 1 / 8, 1 / 2]);
        });
    });

    it("clamps BPM ranges inside FlowClamp blocks and cleans up listeners", () => {
        const block = getBlock("setbpm2");
        const turtle = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        const listenerCalls = [];
        logo.setTurtleListener.mockImplementation((_turtle, _name, handler) => {
            listenerCalls.push(handler);
        });

        let response = block.flow([20, 0.25, "next"], logo, 0, "flow");
        expect(activity.errorMsg).toHaveBeenCalledWith("Beats per minute must be > 30.");
        expect(turtle.singer.bpm).toEqual([30]);
        expect(response).toEqual(["next", 1]);

        response = block.flow([2000, 0.25, "next"], logo, 0, "flow");
        expect(activity.errorMsg).toHaveBeenCalledWith("Maximum beats per minute is 1000.");
        expect(turtle.singer.bpm[turtle.singer.bpm.length - 1]).toBe(1000);
        expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 1000, 0.25);

        response = block.flow([120, 0.5, "next"], logo, 0, "flow");
        expect(turtle.singer.bpm[turtle.singer.bpm.length - 1]).toBe((120 * 0.5) / 0.25);
        expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 120, 0.5);
        expect(logo.setDispatchBlock).toHaveBeenCalledWith("flow", 0, "_bpm_0_flow");
        expect(listenerCalls).toHaveLength(3);
        listenerCalls.forEach(handler => handler());
        expect(turtle.singer.bpm).toEqual([]);
    });

    it("clamps setbpm2 against the computed tempo, not the raw bpm arg", () => {
        const block = getBlock("setbpm2");
        const turtle = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        // raw bpm (20) is below 30, but with beat value 1 the computed tempo
        // is 80, which is valid and should not be clamped
        block.flow([20, 1, "next"], logo, 0, "flow");
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.bpm[turtle.singer.bpm.length - 1]).toBe(80);

        // raw bpm (40) is within 30-1000, but with beat value 0.125 the
        // computed tempo is 20, which is below the minimum and must clamp
        block.flow([40, 0.125, "next"], logo, 0, "flow");
        expect(activity.errorMsg).toHaveBeenCalledWith("Beats per minute must be > 30.");
        expect(turtle.singer.bpm[turtle.singer.bpm.length - 1]).toBe(30);

        // raw bpm (900) is within 30-1000, but with beat value 2 the
        // computed tempo is 7200, which is above the maximum and must clamp
        block.flow([900, 2, "next"], logo, 0, "flow");
        expect(activity.errorMsg).toHaveBeenCalledWith("Maximum beats per minute is 1000.");
        expect(turtle.singer.bpm[turtle.singer.bpm.length - 1]).toBe(1000);
    });

    it("rejects non-positive and non-finite setbpm2 inputs but still runs the clamp", () => {
        const block = getBlock("setbpm2");
        const turtle = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        [0, -2, NaN, Infinity].forEach(beatValue => {
            activity.errorMsg.mockClear();
            expect(block.flow([90, beatValue, "next"], logo, 0, "flow")).toEqual(["next", 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Beat value must be a positive number.",
                "flow"
            );
        });

        [0, -90, NaN, Infinity].forEach(bpm => {
            activity.errorMsg.mockClear();
            expect(block.flow([bpm, 0.25, "next"], logo, 0, "flow")).toEqual(["next", 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "BPM must be a positive number.",
                "flow"
            );
        });

        expect(logo.notation.notationTempo).not.toHaveBeenCalled();
        expect(turtle.singer.bpm).toEqual([]);
        expect(logo.setTurtleListener).not.toHaveBeenCalled();
    });

    it("handles missing and non-numeric inputs in setbpm2 with default fallback and continues child flow", () => {
        const block = getBlock("setbpm2");
        const turtle = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        const listeners = [];
        logo.setTurtleListener.mockImplementation((_turtle, _name, handler) =>
            listeners.push(handler)
        );

        // Missing BPM argument (null) falls back to default BPM (90)
        activity.errorMsg.mockClear();
        expect(block.flow([null, 0.25, "childNext"], logo, 0, "flowBpm")).toEqual(["childNext", 1]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "flowBpm");
        expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 90, 0.25);
        expect(turtle.singer.bpm).toEqual([90]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([]);

        // Missing BPM with custom valid beat value preserves beat value
        activity.errorMsg.mockClear();
        expect(block.flow([null, 0.5, "childNext"], logo, 0, "flowBpm")).toEqual(["childNext", 1]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "flowBpm");
        expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 90, 0.5);
        expect(turtle.singer.bpm).toEqual([180]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([]);

        // Missing beat value argument (null) preserves valid BPM and defaults beat value to 1/4
        activity.errorMsg.mockClear();
        expect(block.flow([120, null, "childNext"], logo, 0, "flowBpm")).toEqual(["childNext", 1]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "flowBpm");
        expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 120, 0.25);
        expect(turtle.singer.bpm).toEqual([120]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([]);

        // Both arguments missing (null / undefined) and non-numeric strings fall back to 90 and 1/4
        [
            [null, null, "childNext"],
            [undefined, undefined, "childNext"],
            ["fast", 0.25, "childNext"],
            [90, "quarter", "childNext"]
        ].forEach(args => {
            activity.errorMsg.mockClear();
            expect(block.flow(args, logo, 0, "flowBpm")).toEqual(["childNext", 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "flowBpm");
            expect(logo.notation.notationTempo).toHaveBeenLastCalledWith(0, 90, 0.25);
            expect(turtle.singer.bpm).toEqual([90]);
            listeners.pop()();
            expect(turtle.singer.bpm).toEqual([]);
        });

        // Numeric child block ID 0 is treated as a valid child flow
        activity.errorMsg.mockClear();
        expect(block.flow([null, 0.25, 0], logo, 0, "flowBpm")).toEqual([0, 1]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "flowBpm");
        expect(turtle.singer.bpm).toEqual([90]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([]);

        // Preserves outer tempo stack when nested fallback clamp runs and exits
        turtle.singer.bpm = [140];
        activity.errorMsg.mockClear();
        expect(block.flow([null, 0.25, "childNext"], logo, 0, "nestedFlowBpm")).toEqual([
            "childNext",
            1
        ]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "nestedFlowBpm");
        expect(turtle.singer.bpm).toEqual([140, 90]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([140]);

        // Missing BPM paired with invalid beat value rejects without mutating tempo stack
        turtle.singer.bpm = [140];
        activity.errorMsg.mockClear();
        logo.notation.notationTempo.mockClear();
        const prevListenerCount = listeners.length;
        expect(block.flow([null, 0, "childNext"], logo, 0, "flowBpm")).toEqual(["childNext", 1]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "flowBpm");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Beat value must be a positive number.",
            "flowBpm"
        );
        expect(logo.notation.notationTempo).not.toHaveBeenCalled();
        expect(turtle.singer.bpm).toEqual([140]);
        expect(listeners).toHaveLength(prevListenerCount);

        // No child flow connected (undefined or null)
        turtle.singer.bpm = [];
        activity.errorMsg.mockClear();
        expect(block.flow([null, 0.25], logo, 0, "flowBpm")).toBeUndefined();
        expect(block.flow([null, 0.25, null], logo, 0, "flowBpm")).toBeUndefined();
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(logo.notation.notationTempo).not.toHaveBeenCalled();
        expect(turtle.singer.bpm).toEqual([]);
    });

    it("pushes and pops BPM values with the older setbpm block", () => {
        const block = getBlock("setbpm");
        const turtle = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        const listeners = [];
        logo.setTurtleListener.mockImplementation((_turtle, _name, handler) =>
            listeners.push(handler)
        );

        block.flow([20, "next"], logo, 0, "legacyBpm");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Beats per minute must be > 30.",
            "legacyBpm"
        );
        expect(turtle.singer.bpm).toEqual([30]);

        block.flow([5000, "next"], logo, 0, "legacyBpm");
        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Maximum beats per minute is 1000.",
            "legacyBpm"
        );

        const response = block.flow([180, "next"], logo, 0, "legacyBpm");
        expect(response).toEqual(["next", 1]);
        expect(logo.setDispatchBlock).toHaveBeenCalledWith("legacyBpm", 0, "_bpm_0_legacyBpm");
        listeners.forEach(handler => handler());
        expect(turtle.singer.bpm).toEqual([]);
    });

    it("handles missing, non-numeric, and non-finite inputs in legacy setbpm with default fallback and continues child flow", () => {
        const block = getBlock("setbpm");
        const turtle = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(turtle);

        const listeners = [];
        logo.setTurtleListener.mockImplementation((_turtle, _name, handler) =>
            listeners.push(handler)
        );

        // Missing and non-numeric arguments report NOINPUTERRORMSG and fall back to default BPM (90)
        [
            [null, "childNext"],
            [undefined, "childNext"],
            ["allegro", "childNext"]
        ].forEach(args => {
            activity.errorMsg.mockClear();
            expect(block.flow(args, logo, 0, "legacyFlow")).toEqual(["childNext", 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "legacyFlow");
            expect(turtle.singer.bpm).toEqual([90]);
            listeners.pop()();
            expect(turtle.singer.bpm).toEqual([]);
        });

        // Numeric child block ID 0 is treated as a valid child flow
        activity.errorMsg.mockClear();
        expect(block.flow([null, 0], logo, 0, "legacyFlow")).toEqual([0, 1]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "legacyFlow");
        expect(turtle.singer.bpm).toEqual([90]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([]);

        // Preserves outer tempo stack when nested fallback clamp runs and exits
        turtle.singer.bpm = [140];
        activity.errorMsg.mockClear();
        expect(block.flow([null, "childNext"], logo, 0, "nestedLegacyFlow")).toEqual([
            "childNext",
            1
        ]);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "nestedLegacyFlow");
        expect(turtle.singer.bpm).toEqual([140, 90]);
        listeners.pop()();
        expect(turtle.singer.bpm).toEqual([140]);

        // Non-positive and non-finite numeric arguments reject without modifying existing BPM stack
        turtle.singer.bpm = [120];
        const prevListenerCount = listeners.length;
        [0, -50, NaN, Infinity, -Infinity].forEach(bpm => {
            activity.errorMsg.mockClear();
            expect(block.flow([bpm, "childNext"], logo, 0, "legacyFlow")).toEqual(["childNext", 1]);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "BPM must be a positive number.",
                "legacyFlow"
            );
        });
        expect(turtle.singer.bpm).toEqual([120]);
        expect(listeners).toHaveLength(prevListenerCount);

        // No child flow connected (undefined or null)
        turtle.singer.bpm = [];
        activity.errorMsg.mockClear();
        expect(block.flow([null], logo, 0, "legacyFlow")).toBeUndefined();
        expect(block.flow([null, null], logo, 0, "legacyFlow")).toBeUndefined();
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(turtle.singer.bpm).toEqual([]);
    });

    it("validates pickup values and sets meters", () => {
        const pickup = getBlock("pickup");
        pickup.flow(["invalid"], logo, 0, "pickup");
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "pickup");

        pickup.flow([2], logo, 0, "pickup");
        expect(Singer.MeterActions.setPickup).toHaveBeenCalledWith(2, 0, activity);
    });

    it("shows a clear message for a negative pickup value", () => {
        const pickup = getBlock("pickup");
        activity.errorMsg.mockClear();
        Singer.MeterActions.setPickup.mockClear();

        pickup.flow([-1], logo, 0, "pickup");

        expect(activity.errorMsg).toHaveBeenCalledWith(
            "Pickup value cannot be negative.",
            "pickup"
        );
        expect(activity.errorMsg).not.toHaveBeenCalledWith(NOINPUTERRORMSG, "pickup");
        expect(Singer.MeterActions.setPickup).not.toHaveBeenCalled();
    });

    it("handles meter changes with defaults and widget state", () => {
        const block = getBlock("meter");
        logo.insideMeterWidget = true;
        logo.inMusicKeyboard = true;

        block.flow([null, null], logo, 1, "meterBlk");
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "meterBlk");
        expect(logo._meterBlock).toBe("meterBlk");
        expect(logo.musicKeyboard.meterArgs).toEqual([null, null]);
        expect(Singer.MeterActions.setMeter).toHaveBeenCalledWith(4, 0.25, 1);

        block.flow([6, 0.125], logo, 1, "meterBlk");
        expect(Singer.MeterActions.setMeter).toHaveBeenCalledWith(6, 0.125, 1);
    });

    it("sets meterArgs on the turtle's own keyboard", () => {
        const block = getBlock("meter");
        const own = {};
        const lastActive = {};
        logo.inMusicKeyboard = true;
        logo.musicKeyboard = lastActive;
        logo.musicKeyboardByTurtle = { 1: own };

        block.flow([4, 0.25], logo, 1, "meterBlk");

        expect(own.meterArgs).toEqual([4, 0.25]);
        expect(lastActive.meterArgs).toBeUndefined();
    });
    it("bpmfactor arg pushes to statusFields when inStatusMatrix", () => {
        const block = getBlock("bpmfactor");
        activity.blocks.blockList.bpmBlk = { connections: ["printBlock"], value: 120 };
        activity.blocks.blockList.printBlock = { name: "print" };
        logo.inStatusMatrix = true;
        block.arg(logo, 0, "bpmBlk");
        expect(logo.statusFields).toContainEqual(["bpmBlk", "bpm"]);
    });

    it("notecounter arg returns 0 when connection is null", () => {
        const block = getBlock("notecounter");
        activity.blocks.blockList.ncBlk = { connections: [null, null] };
        const result = block.arg(logo, 0, "ncBlk");
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "ncBlk");
        expect(result).toBe(0);
    });

    it("notecounter2 arg returns 0 when connection is null", () => {
        const block = getBlock("notecounter2");
        activity.blocks.blockList.nc2Blk = { connections: [null, null] };
        const result = block.arg(logo, 0, "nc2Blk");
        expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "nc2Blk");
        expect(result).toBe(0);
    });

    it("elapsednotes2 arg pushes to statusFields when inStatusMatrix", () => {
        const block = getBlock("elapsednotes2");
        activity.blocks.blockList.en2Blk = { connections: ["printBlock3"], value: 0 };
        activity.blocks.blockList.printBlock3 = { name: "print" };
        logo.inStatusMatrix = true;
        block.arg(logo, 0, "en2Blk");
        expect(logo.statusFields).toContainEqual(["en2Blk", "elapsednotes2"]);
    });

    it("offbeatdo shows error when action not found", () => {
        const block = getBlock("offbeatdo");
        logo.actions = {};
        block.flow(["missingActionForRegressionTest"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            NOACTIONERRORMSG,
            "blk",
            "missingActionForRegressionTest"
        );
        expect(Singer.MeterActions.onWeakBeatDo).not.toHaveBeenCalled();
    });

    it("onbeatdo shows error when action not found", () => {
        const block = getBlock("onbeatdo");
        logo.actions = {};
        block.flow([1, "missingActionForRegressionTest"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            NOACTIONERRORMSG,
            "blk",
            "missingActionForRegressionTest"
        );
        expect(Singer.MeterActions.onStrongBeatDo).not.toHaveBeenCalled();
    });

    it("everybeatdonew shows error when action not found", () => {
        const block = getBlock("everybeatdonew");
        logo.actions = {};
        block.flow(["missingActionForRegressionTest"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            NOACTIONERRORMSG,
            "blk",
            "missingActionForRegressionTest"
        );
        expect(Singer.MeterActions.onEveryBeatDo).not.toHaveBeenCalled();
    });

    it("everybeatdo shows error when action not found", () => {
        const block = getBlock("everybeatdo");
        logo.actions = {};
        block.flow(["missingActionForRegressionTest"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            NOACTIONERRORMSG,
            "blk",
            "missingActionForRegressionTest"
        );
        expect(Singer.MeterActions.onEveryNoteDo).not.toHaveBeenCalled();
    });

    it("offbeatdo shows error for 'toString' with no such action", () => {
        const block = getBlock("offbeatdo");
        logo.actions = {};
        block.flow(["toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOACTIONERRORMSG, "blk", "toString");
        expect(Singer.MeterActions.onWeakBeatDo).not.toHaveBeenCalled();
    });

    it("onbeatdo shows error for 'toString' with no such action", () => {
        const block = getBlock("onbeatdo");
        logo.actions = {};
        block.flow([1, "toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOACTIONERRORMSG, "blk", "toString");
        expect(Singer.MeterActions.onStrongBeatDo).not.toHaveBeenCalled();
    });

    it("everybeatdonew shows error for 'toString' with no such action", () => {
        const block = getBlock("everybeatdonew");
        logo.actions = {};
        block.flow(["toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOACTIONERRORMSG, "blk", "toString");
        expect(Singer.MeterActions.onEveryBeatDo).not.toHaveBeenCalled();
    });

    it("everybeatdo shows error for 'toString' with no such action", () => {
        const block = getBlock("everybeatdo");
        logo.actions = {};
        block.flow(["toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).toHaveBeenCalledWith(NOACTIONERRORMSG, "blk", "toString");
        expect(Singer.MeterActions.onEveryNoteDo).not.toHaveBeenCalled();
    });

    it("everybeatdonew still runs an action actually named 'toString'", () => {
        const block = getBlock("everybeatdonew");
        logo.actions = { toString: 7 };
        block.flow(["toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(Singer.MeterActions.onEveryBeatDo).toHaveBeenCalledWith(
            "toString",
            false,
            null,
            0,
            "blk"
        );
    });

    it("everybeatdo still runs an action actually named 'toString'", () => {
        const block = getBlock("everybeatdo");
        logo.actions = { toString: 7 };
        block.flow(["toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(Singer.MeterActions.onEveryNoteDo).toHaveBeenCalledWith(
            "toString",
            false,
            null,
            0,
            "blk"
        );
    });

    it("offbeatdo still runs an action actually named 'toString'", () => {
        const block = getBlock("offbeatdo");
        logo.actions = { toString: 7 };
        block.flow(["toString"], logo, 0, "blk", null, [], false);
        expect(activity.errorMsg).not.toHaveBeenCalled();
        expect(Singer.MeterActions.onWeakBeatDo).toHaveBeenCalledWith(
            "toString",
            false,
            null,
            0,
            "blk"
        );
    });

    it("setter clamps BPM to 60 when value is not a number", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [120] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, "notanumber", 0);
        expect(tur.singer.bpm[0]).toBe(60);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("setter clamps BPM to minimum of 30", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [120] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, 10, 0);
        expect(tur.singer.bpm[0]).toBe(30);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("setter clamps BPM to maximum of 1000", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [120] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, 9999, 0);
        expect(tur.singer.bpm[0]).toBe(1000);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("setter pushes BPM to empty stack", () => {
        const block = getBlock("bpmfactor");
        const tur = { singer: { bpm: [] } };
        activity.turtles.ithTurtle.mockReturnValue(tur);
        block.setter(logo, 120, 0);
        expect(tur.singer.bpm[0]).toBe(120);
    });

    describe("nested tempo clamp isolation", () => {
        it("nested setbpm2 clamps register distinct block-scoped listeners and pop in order", () => {
            const block = getBlock("setbpm2");
            const turtle = { singer: { bpm: [] } };
            activity.turtles.ithTurtle.mockReturnValue(turtle);

            const callbacks = {};
            logo.setTurtleListener.mockImplementation((turtleId, name, cb) => {
                callbacks[name] = cb;
            });

            // Outer clamp: 60 BPM with 1/4 note value (blk 1)
            block.flow([60, 0.25, "outerChild"], logo, 0, 1);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_bpm_0_1");
            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                "_bpm_0_1",
                expect.any(Function)
            );
            expect(turtle.singer.bpm).toEqual([60]);

            // Inner clamp: 120 BPM with 1/4 note value (blk 2)
            block.flow([120, 0.25, "innerChild"], logo, 0, 2);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(2, 0, "_bpm_0_2");
            expect(logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                "_bpm_0_2",
                expect.any(Function)
            );
            expect(turtle.singer.bpm).toEqual([60, 120]);

            // Inner completes first
            callbacks["_bpm_0_2"]();
            expect(turtle.singer.bpm).toEqual([60]);

            // Outer completes
            callbacks["_bpm_0_1"]();
            expect(turtle.singer.bpm).toEqual([]);
        });

        it("nested setbpm legacy clamps register distinct block-scoped listeners and pop in order", () => {
            const block = getBlock("setbpm");
            const turtle = { singer: { bpm: [] } };
            activity.turtles.ithTurtle.mockReturnValue(turtle);

            const callbacks = {};
            logo.setTurtleListener.mockImplementation((turtleId, name, cb) => {
                callbacks[name] = cb;
            });

            // Outer clamp: 80 BPM (blk 10)
            block.flow([80, "outerChild"], logo, 0, 10);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(10, 0, "_bpm_0_10");
            expect(turtle.singer.bpm).toEqual([80]);

            // Inner clamp: 140 BPM (blk 20)
            block.flow([140, "innerChild"], logo, 0, 20);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(20, 0, "_bpm_0_20");
            expect(turtle.singer.bpm).toEqual([80, 140]);

            // Inner completes
            callbacks["_bpm_0_20"]();
            expect(turtle.singer.bpm).toEqual([80]);

            // Outer completes
            callbacks["_bpm_0_10"]();
            expect(turtle.singer.bpm).toEqual([]);
        });

        it("nested tempo clamps preserve outer stage event listener with real setTurtleListener", () => {
            const block = getBlock("setbpm2");
            const stageListeners = {};
            activity.stage = {
                addEventListener: jest.fn((name, fn) => {
                    stageListeners[name] = stageListeners[name] || [];
                    stageListeners[name].push(fn);
                }),
                removeEventListener: jest.fn((name, fn) => {
                    if (stageListeners[name]) {
                        stageListeners[name] = stageListeners[name].filter(f => f !== fn);
                    }
                })
            };
            const turtle = { singer: { bpm: [] }, listeners: {} };
            activity.turtles.ithTurtle.mockReturnValue(turtle);
            logo.setTurtleListener = (turtleId, listenerName, listener) => {
                const tur = activity.turtles.ithTurtle(turtleId);
                if (listenerName in tur.listeners) {
                    activity.stage.removeEventListener(
                        listenerName,
                        tur.listeners[listenerName],
                        false
                    );
                }
                tur.listeners[listenerName] = listener;
                activity.stage.addEventListener(listenerName, listener, false);
            };

            // Outer clamp (blk 1)
            block.flow([60, 0.25, "outerChild"], logo, 0, 1);
            expect(turtle.listeners["_bpm_0_1"]).toBeDefined();
            expect(stageListeners["_bpm_0_1"]).toHaveLength(1);

            // Inner clamp (blk 2)
            block.flow([120, 0.25, "innerChild"], logo, 0, 2);
            expect(turtle.listeners["_bpm_0_2"]).toBeDefined();
            expect(stageListeners["_bpm_0_2"]).toHaveLength(1);

            // Verify outer stage listener was NOT detached when inner clamp registered
            expect(stageListeners["_bpm_0_1"]).toHaveLength(1);
        });
    });
});
