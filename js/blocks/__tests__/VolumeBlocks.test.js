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

const { Logo } = require("../../logo");
const { setupVolumeBlocks } = require("../VolumeBlocks");

describe("setupVolumeBlocks", () => {
    let activity, logo, createdBlocks, turtleIndex;

    // Dummy base classes.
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
            // In a real system, this registers the block.
            return this;
        }
    }

    class DummyFlowBlock extends DummyValueBlock {
        // Inherits from DummyValueBlock.
    }

    class DummyFlowClampBlock extends DummyValueBlock {
        // Inherits from DummyValueBlock.
    }

    class DummyLeftBlock extends DummyValueBlock {
        // Inherits from DummyValueBlock.
    }

    beforeEach(() => {
        createdBlocks = {};

        // Global dummy internationalization function.
        global._ = jest.fn(str => str);

        // Dummy base classes.
        global.ValueBlock = DummyValueBlock;
        global.FlowBlock = DummyFlowBlock;
        global.FlowClampBlock = DummyFlowClampBlock;
        global.LeftBlock = DummyLeftBlock;

        global.NOINPUTERRORMSG = "No input provided";
        global.NANERRORMSG = "Not a number";
        global.last = arr => arr[arr.length - 1];

        // Constants.
        global.DEFAULTVOLUME = 70;
        global.DEFAULTVOICE = "piano";
        global.DEFAULTDRUM = "drum";
        global.VOICENAMES = {
            piano: ["piano", "piano"],
            guitar: ["guitar", "guitar"]
        };
        global.DRUMNAMES = {
            drum: ["drum", "drum"]
        };
        global.instruments = { 0: {} };

        // Dummy Singer with the required functions.
        global.Singer = {
            VolumeActions: {
                getSynthVolume: jest.fn((targetSynth, turtle) => 80),
                setSynthVolume: jest.fn((synth, volume, turtle, blk) => {}),
                // Added setMasterVolume inside VolumeActions.
                setMasterVolume: jest.fn((value, turtle, blk) => {}),
                setPanning: jest.fn(),
                doCrescendo: jest.fn(),
                setRelativeVolume: jest.fn()
            },
            masterVolume: [],
            // Also define top-level setSynthVolume so that SetSynthVolume2Block works.
            setSynthVolume: jest.fn((logo, turtle, synth, volume) => {}),
            setMasterVolume: jest.fn((logo, value) => {})
        };

        // Dummy activity.
        activity = {
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            blocks: { blockList: {} }
        };

        // Define a dummy turtles property on activity.
        activity.turtles = {
            turtleObjs: {},
            ithTurtle(turtle) {
                if (!this.turtleObjs[turtle]) {
                    // Each turtle gets a singer with default properties.
                    this.turtleObjs[turtle] = {
                        listeners: {},
                        endOfClampSignals: {},
                        singer: {
                            staccato: [],
                            backward: [],
                            synthVolume: {},
                            instrumentNames: [],
                            suppressOutput: false,
                            justCounting: [],
                            crescendoInitialVolume: {}
                        }
                    };
                }
                return this.turtleObjs[turtle];
            }
        };

        // Dummy logo.
        logo = {
            inStatusMatrix: false,
            statusFields: [],
            stopTurtle: false,
            synth: {
                loadSynth: jest.fn()
            },
            constructListenerName: jest.fn((prefix, blk, turtle) =>
                Logo.constructListenerName(prefix, blk, turtle)
            ),
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn(),
            notation: {
                notationBeginSlur: jest.fn(),
                notationEndSlur: jest.fn()
            },
            // Dummy parseArg returns the received argument.
            parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => receivedArg)
        };

        turtleIndex = 0;

        // Initialize the volume blocks.
        setupVolumeBlocks(activity);
    });

    const attachRealStageListeners = () => {
        const stageListeners = new Map();
        logo.turtles = activity.turtles;
        logo.blockList = activity.blocks.blockList;
        logo.deps = { utils: { last } };
        logo.stage = {
            addEventListener: jest.fn((name, fn) => {
                if (!stageListeners.has(name)) {
                    stageListeners.set(name, new Set());
                }
                stageListeners.get(name).add(fn);
            }),
            removeEventListener: jest.fn((name, fn) => {
                const set = stageListeners.get(name);
                if (set) {
                    set.delete(fn);
                    if (set.size === 0) {
                        stageListeners.delete(name);
                    }
                }
            }),
            dispatchEvent: name => {
                const set = stageListeners.get(name);
                if (!set) return;
                for (const fn of [...set]) {
                    fn({});
                }
            }
        };
        logo.setDispatchBlock = Logo.prototype.setDispatchBlock.bind(logo);
        logo.setTurtleListener = Logo.prototype.setTurtleListener.bind(logo);
        return stageListeners;
    };

    describe("SynthVolumeBlock", () => {
        it("should push status when in status matrix", () => {
            const blk = "blkSynthVol1";
            activity.blocks.blockList[blk] = { connections: [10, 20] };
            activity.blocks.blockList[10] = { name: "print" };
            logo.inStatusMatrix = true;
            const synthVolBlock = createdBlocks["synthvolumefactor"];
            synthVolBlock.arg(logo, turtleIndex, blk, "piano");
            expect(logo.statusFields).toContainEqual([blk, "synth volume"]);
        });

        it("should handle detached synth volume block in status matrix without throwing", () => {
            const blk = "blkSynthVolDetached";
            activity.blocks.blockList[blk] = { connections: [null, null] };
            logo.inStatusMatrix = true;
            const synthVolBlock = createdBlocks["synthvolumefactor"];
            let ret;
            expect(() => {
                ret = synthVolBlock.arg(logo, turtleIndex, blk, "piano");
            }).not.toThrow();
            expect(ret).toEqual(0);
        });

        it("should call getSynthVolume when connection is valid", () => {
            const blk = "blkSynthVol2";
            activity.blocks.blockList[blk] = { connections: [null, 30] };
            activity.blocks.blockList[30] = { name: "dummy" };
            logo.inStatusMatrix = false;
            logo.parseArg.mockReturnValue("piano");
            const synthVolBlock = createdBlocks["synthvolumefactor"];
            const ret = synthVolBlock.arg(logo, turtleIndex, blk, "piano");
            expect(Singer.VolumeActions.getSynthVolume).toHaveBeenCalledWith("piano", turtleIndex);
            expect(ret).toEqual(80);
        });

        it("should return 0 when second connection is null", () => {
            const blk = "blkSynthVol3";
            activity.blocks.blockList[blk] = { connections: [null, null] };
            logo.inStatusMatrix = false;
            const synthVolBlock = createdBlocks["synthvolumefactor"];
            const ret = synthVolBlock.arg(logo, turtleIndex, blk, "piano");
            expect(ret).toEqual(0);
        });

        it("updateParameter should return block value", () => {
            const blk = "blkSynthVol4";
            activity.blocks.blockList[blk] = { value: "testValue" };
            const synthVolBlock = createdBlocks["synthvolumefactor"];
            const ret = synthVolBlock.updateParameter(logo, turtleIndex, blk);
            expect(ret).toEqual("testValue");
        });
    });

    describe("MasterVolumeBlock", () => {
        it("should push status when in status matrix", () => {
            const blk = "blkMasterVol1";
            activity.blocks.blockList[blk] = { connections: [15] };
            activity.blocks.blockList[15] = { name: "print" };
            logo.inStatusMatrix = true;
            const masterVolBlock = createdBlocks["notevolumefactor"];
            masterVolBlock.arg(logo, turtleIndex, blk);
            expect(logo.statusFields).toContainEqual([blk, "volume"]);
        });

        it("should handle detached master volume block in status matrix without throwing", () => {
            const blk = "blkMasterVolDetached";
            activity.blocks.blockList[blk] = { connections: [null] };
            logo.inStatusMatrix = true;
            Singer.VolumeActions.masterVolume = 85;
            const masterVolBlock = createdBlocks["notevolumefactor"];
            let ret;
            expect(() => {
                ret = masterVolBlock.arg(logo, turtleIndex, blk);
            }).not.toThrow();
            expect(ret).toEqual(85);
        });

        it("should return master volume when not in status matrix", () => {
            logo.inStatusMatrix = false;
            Singer.VolumeActions.masterVolume = 85;
            const masterVolBlock = createdBlocks["notevolumefactor"];
            const ret = masterVolBlock.arg(logo, turtleIndex, "blkMasterVol2");
            expect(ret).toEqual(85);
        });

        it("updateParameter should return block value", () => {
            const blk = "blkMasterVol3";
            activity.blocks.blockList[blk] = { value: 95 };
            const masterVolBlock = createdBlocks["notevolumefactor"];
            const ret = masterVolBlock.updateParameter(logo, turtleIndex, blk);
            expect(ret).toEqual(95);
        });

        describe("setter", () => {
            const blk = "blkMasterVolSetter";

            beforeEach(() => {
                // Production initialises this to [DEFAULTVOLUME].
                Singer.masterVolume = [50];
            });

            it("hands setMasterVolume the volume, the turtle and the block", () => {
                createdBlocks["notevolumefactor"].setter(logo, 60, turtleIndex, blk);

                expect(Singer.VolumeActions.setMasterVolume).toHaveBeenCalledWith(
                    60,
                    turtleIndex,
                    blk
                );
            });

            it("does not pass the logo object where a volume is expected", () => {
                createdBlocks["notevolumefactor"].setter(logo, 60, turtleIndex, blk);

                const [volumeArg, turtleArg] = Singer.VolumeActions.setMasterVolume.mock.calls[0];
                expect(typeof volumeArg).toBe("number");
                expect(volumeArg).toBe(60);
                expect(turtleArg).toBe(turtleIndex);
            });

            // Guard, not a regression case: this line is unchanged by the argument
            // fix, so it passes either way. It pins the state update in place.
            it("records the new volume in Singer.masterVolume", () => {
                createdBlocks["notevolumefactor"].setter(logo, 60, turtleIndex, blk);

                expect(Singer.masterVolume[Singer.masterVolume.length - 1]).toBe(60);
            });

            // Guard, not a regression case: the suppressed branch never reaches the
            // action, so it passes either way. It pins the branch that must not call.
            it("skips the action but still records the value when output is suppressed", () => {
                activity.turtles.ithTurtle(turtleIndex).singer.suppressOutput = true;

                createdBlocks["notevolumefactor"].setter(logo, 60, turtleIndex, blk);

                expect(Singer.VolumeActions.setMasterVolume).not.toHaveBeenCalled();
                expect(Singer.masterVolume[Singer.masterVolume.length - 1]).toBe(60);
            });

            it("forwards boundary values unchanged, leaving clamping to the action", () => {
                for (const value of [0, 100, 150, -50]) {
                    Singer.VolumeActions.setMasterVolume.mockClear();
                    Singer.masterVolume = [50];

                    createdBlocks["notevolumefactor"].setter(logo, value, turtleIndex, blk);

                    expect(Singer.VolumeActions.setMasterVolume).toHaveBeenCalledWith(
                        value,
                        turtleIndex,
                        blk
                    );
                }
            });
        });
    });

    describe("SetSynthVolume2Block", () => {
        it("extends FlowClampBlock and defines its display name in formBlock", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            expect(setSynthVol2Block).toBeInstanceOf(FlowClampBlock);
            expect(setSynthVol2Block.blockParams).toMatchObject({
                name: "set synth volume",
                args: 2,
                argTypes: ["textin", "numberin"]
            });
        });

        it("should return undefined if third argument is undefined", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const ret = setSynthVol2Block.flow(["piano", 80], logo, turtleIndex, "blkSSV2");
            expect(ret).toBeUndefined();
        });

        it("should process valid synth volume and register a listener", () => {
            const blk = "blkSSV2";
            const args = ["piano", 90, 100];
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = [];
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();
            const ret = setSynthVol2Block.flow(args, logo, turtleIndex, blk);
            expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "piano");
            expect(turtleObj.singer.instrumentNames).toEqual([]);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                blk,
                turtleIndex,
                expect.stringMatching(/^_synthvolume_/)
            );
            expect(logo.setTurtleListener).toHaveBeenCalled();
            expect(ret).toEqual([100, 1]);
        });

        it("does not throw when the voice is already in instrumentNames without a synthVolume entry", () => {
            const blk = "blkSSV2";
            const args = ["piano", 90, 100];
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            // A voice selected via "set default instrument" lands in
            // instrumentNames with no synthVolume entry. The push must still
            // find an array to push onto.
            turtleObj.singer.instrumentNames = ["piano"];
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();

            expect(() => setSynthVol2Block.flow(args, logo, turtleIndex, blk)).not.toThrow();
            expect(last(turtleObj.singer.synthVolume.piano)).toBe(90);
            expect(turtleObj.singer.instrumentNames).toEqual(["piano"]);
        });

        it("keeps the current instrument while and after the clamp runs", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = ["piano"];
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();
            logo.setTurtleListener = jest.fn();

            setSynthVol2Block.flow(["guitar", 40, 100], logo, turtleIndex, "blkSSV2");
            expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "guitar");
            expect(last(turtleObj.singer.instrumentNames)).toBe("piano");

            const listener = logo.setTurtleListener.mock.calls[0][2];
            listener();
            expect(turtleObj.singer.instrumentNames).toEqual(["piano"]);
        });

        it("does not reload a synth the turtle already has", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = ["piano"];
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();
            instruments[turtleIndex].guitar = {};

            setSynthVol2Block.flow(["guitar", 40, 100], logo, turtleIndex, "blkSSV2");

            expect(logo.synth.loadSynth).not.toHaveBeenCalled();
            expect(last(turtleObj.singer.synthVolume.guitar)).toBe(40);
        });

        it("isolates nested synth volume clamp listeners and restores independent voice volumes", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = ["piano", "guitar"];
            turtleObj.singer.synthVolume = {
                piano: [50],
                guitar: [50]
            };
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();
            logo.setDispatchBlock = jest.fn();
            logo.setTurtleListener = jest.fn();

            setSynthVol2Block.flow(["piano", 80, 100], logo, turtleIndex, "outer_blk");
            setSynthVol2Block.flow(["guitar", 40, 101], logo, turtleIndex, "inner_blk");

            expect(logo.setDispatchBlock).toHaveBeenNthCalledWith(
                1,
                "outer_blk",
                turtleIndex,
                expect.stringMatching(new RegExp(`^_synthvolume_${turtleIndex}_outer_blk_\\d+$`))
            );
            expect(logo.setDispatchBlock).toHaveBeenNthCalledWith(
                2,
                "inner_blk",
                turtleIndex,
                expect.stringMatching(new RegExp(`^_synthvolume_${turtleIndex}_inner_blk_\\d+$`))
            );

            const outerName = logo.setDispatchBlock.mock.calls[0][2];
            const innerName = logo.setDispatchBlock.mock.calls[1][2];
            expect(outerName).not.toBe(innerName);

            const innerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === innerName
            )[2];
            innerListener();
            expect(last(turtleObj.singer.synthVolume.guitar)).toBe(50);
            expect(last(turtleObj.singer.synthVolume.piano)).toBe(80);

            const outerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === outerName
            )[2];
            outerListener();
            expect(last(turtleObj.singer.synthVolume.piano)).toBe(50);
        });

        it("isolates recursive synth volume clamps and unregisters listeners across repeated loops", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = ["piano"];
            turtleObj.singer.synthVolume = { piano: [50] };
            turtleObj.singer.crescendoInitialVolume = { piano: [50] };
            activity.blocks.blockList["rec_blk"] = {
                connections: [null, null, null, 100, "rec_end"]
            };
            activity.blocks.blockList["loop_blk"] = {
                connections: [null, null, null, 100, "loop_end"]
            };
            const stageListeners = attachRealStageListeners();

            // Recursive entry on the same block ID and turtle shares the same end block
            setSynthVol2Block.flow(["piano", 80, 100], logo, turtleIndex, "rec_blk");
            setSynthVol2Block.flow(["piano", 40, 101], logo, turtleIndex, "rec_blk");
            const recSignals = turtleObj.endOfClampSignals["rec_end"];
            expect(recSignals).toHaveLength(2);
            expect(recSignals[0]).not.toBe(recSignals[1]);
            expect(stageListeners.size).toBe(2);
            expect(Object.keys(turtleObj.listeners)).toHaveLength(2);

            const innerListener = turtleObj.listeners[recSignals[1]];
            Logo.dispatchClampSignals(recSignals, logo.stage);
            // Inner exit must leave the outer signal queued and preserve outer volume (80)
            expect(recSignals).toHaveLength(1);
            // Repeated callback execution must be a safe no-op
            innerListener({});
            expect(last(turtleObj.singer.synthVolume.piano)).toBe(80);
            expect(Singer.setSynthVolume).toHaveBeenLastCalledWith(logo, turtleIndex, "piano", 80);
            expect(stageListeners.size).toBe(1);
            expect(Object.keys(turtleObj.listeners)).toHaveLength(1);

            Logo.dispatchClampSignals(recSignals, logo.stage);
            expect(recSignals).toHaveLength(0);
            expect(last(turtleObj.singer.synthVolume.piano)).toBe(50);
            expect(Singer.setSynthVolume).toHaveBeenLastCalledWith(logo, turtleIndex, "piano", 50);
            expect(stageListeners.size).toBe(0);
            expect(Object.keys(turtleObj.listeners)).toHaveLength(0);

            // Repeated loop iterations must return listener counts to baseline
            const seenNames = new Set();
            for (let i = 0; i < 5; i++) {
                setSynthVol2Block.flow(["piano", 60, 100], logo, turtleIndex, "loop_blk");
                const loopSignals = turtleObj.endOfClampSignals["loop_end"];
                expect(loopSignals).toHaveLength(1);
                seenNames.add(loopSignals[0]);
                expect(stageListeners.size).toBe(1);
                expect(Object.keys(turtleObj.listeners)).toHaveLength(1);

                Logo.dispatchClampSignals(loopSignals, logo.stage);
                expect(loopSignals).toHaveLength(0);
                expect(stageListeners.size).toBe(0);
                expect(Object.keys(turtleObj.listeners)).toHaveLength(0);
                expect(turtleObj.singer.synthVolume.piano).toEqual([50]);
            }
            expect(seenNames.size).toBe(5);
        });

        it("matches drum names case-insensitively and stores under canonical technicalName", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = ["piano"];
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();

            DRUMNAMES.HiHat = ["hi-hat", "hihat"];
            DRUMNAMES.BassDrum = ["bass drum", "bass-drum"];
            DRUMNAMES.GrosseCaisse = ["grosse caisse", "caisse-claire"];
            DRUMNAMES.Taiko = ["taiko", "japanese drum"];
            try {
                setSynthVol2Block.flow(["Hi Hat", 75, 100], logo, turtleIndex, "blkSSV2");
                expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "hihat");
                expect(last(turtleObj.singer.synthVolume.hihat)).toBe(75);

                setSynthVol2Block.flow(["hi-hat", 80, 100], logo, turtleIndex, "blkSSV2");
                expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "hihat");
                expect(last(turtleObj.singer.synthVolume.hihat)).toBe(80);

                setSynthVol2Block.flow(["Bass Drum", 65, 100], logo, turtleIndex, "blkSSV2");
                expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "bass-drum");
                expect(last(turtleObj.singer.synthVolume["bass-drum"])).toBe(65);

                setSynthVol2Block.flow(["bass-drum", 70, 100], logo, turtleIndex, "blkSSV2");
                expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "bass-drum");
                expect(last(turtleObj.singer.synthVolume["bass-drum"])).toBe(70);

                // Hyphenated technicalName must resolve to canonical key regardless of input spelling.
                setSynthVol2Block.flow(["caisse claire", 55, 100], logo, turtleIndex, "blkSSV2");
                expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "caisse-claire");
                expect(last(turtleObj.singer.synthVolume["caisse-claire"])).toBe(55);
                expect(turtleObj.singer.synthVolume["caisse claire"]).toBeUndefined();

                setSynthVol2Block.flow([" JAPANESE-DRUM ", 60, 100], logo, turtleIndex, "blkSSV2");
                expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, "japanese drum");
                expect(last(turtleObj.singer.synthVolume["japanese drum"])).toBe(60);

                expect(activity.errorMsg).not.toHaveBeenCalledWith("Synth not found", "blkSSV2");
            } finally {
                delete DRUMNAMES.HiHat;
                delete DRUMNAMES.BassDrum;
                delete DRUMNAMES.GrosseCaisse;
                delete DRUMNAMES.Taiko;
            }
        });

        it("treats whitespace-only synth input as unknown and falls back to DEFAULTVOICE", () => {
            const setSynthVol2Block = createdBlocks["setsynthvolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.instrumentNames = ["piano"];
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();

            setSynthVol2Block.flow(["   ", 70, 100], logo, turtleIndex, "blkSSV2");

            expect(activity.errorMsg).toHaveBeenCalledWith("Synth not found", "blkSSV2");
            expect(logo.synth.loadSynth).toHaveBeenCalledWith(turtleIndex, DEFAULTVOICE);
            expect(last(turtleObj.singer.synthVolume[DEFAULTVOICE])).toBe(70);
        });
    });

    describe("SetSynthVolumeBlock", () => {
        it("should call setSynthVolume after validating arguments", () => {
            const blk = "blkSSV";
            const args = ["piano", 95];
            const setSynthVolBlock = createdBlocks["setsynthvolume"];
            setSynthVolBlock.flow(args, logo, turtleIndex, blk);
            expect(Singer.VolumeActions.setSynthVolume).toHaveBeenCalledWith(
                "piano",
                95,
                turtleIndex,
                blk
            );
        });
    });

    describe("SetPanBlock", () => {
        it("should call errorMsg if argument is not a number", () => {
            const panBlock = createdBlocks["setpanning"];
            panBlock.flow(["not a number"], logo, turtleIndex, "blkPan");
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, "blkPan");
        });

        it("should warn when panning is extreme and call setPanning", () => {
            const panBlock = createdBlocks["setpanning"];
            panBlock.flow([100], logo, turtleIndex, "blkPan2");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Warning: Sound is coming out from only the left or right side.",
                "blkPan2"
            );
            expect(Singer.VolumeActions.setPanning).toHaveBeenCalledWith(100, turtleIndex);
        });
    });

    describe("SetNoteVolumeBlock", () => {
        it("should call errorMsg if argument is not a number", () => {
            const noteVolBlock = createdBlocks["setnotevolume"];
            noteVolBlock.flow(["NaN"], logo, turtleIndex, "blkNoteVol");
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, "blkNoteVol");
        });

        it("should call setMasterVolume with a valid number", () => {
            const noteVolBlock = createdBlocks["setnotevolume"];
            noteVolBlock.flow([75], logo, turtleIndex, "blkNoteVol2");
            expect(Singer.VolumeActions.setMasterVolume).toHaveBeenCalledWith(
                75,
                turtleIndex,
                "blkNoteVol2"
            );
        });
    });

    describe("SetNoteVolume2Block", () => {
        it("should return undefined if second argument is undefined", () => {
            const noteVol2Block = createdBlocks["setnotevolume2"];
            const ret = noteVol2Block.flow([50], logo, turtleIndex, "blkNoteVol2");
            expect(ret).toBeUndefined();
        });

        it("should process master volume change and register a listener", () => {
            const blk = "blkNoteVol22";
            const args = [60, 100];
            const noteVol2Block = createdBlocks["setnotevolume2"];
            Singer.masterVolume = [];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.suppressOutput = false;
            const ret = noteVol2Block.flow(args, logo, turtleIndex, blk);
            expect(Singer.masterVolume).toContain(60);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                blk,
                turtleIndex,
                expect.stringMatching(/^_volume_/)
            );
            expect(logo.setTurtleListener).toHaveBeenCalled();
            expect(ret).toEqual([100, 1]);
        });

        it("isolates nested master volume clamp listeners across distinct block IDs", () => {
            const noteVol2Block = createdBlocks["setnotevolume2"];
            Singer.masterVolume = [50];
            logo.setDispatchBlock = jest.fn();
            logo.setTurtleListener = jest.fn();

            noteVol2Block.flow([80, 100], logo, turtleIndex, "outer_vol_blk");
            noteVol2Block.flow([40, 101], logo, turtleIndex, "inner_vol_blk");

            expect(logo.setDispatchBlock).toHaveBeenNthCalledWith(
                1,
                "outer_vol_blk",
                turtleIndex,
                expect.stringMatching(new RegExp(`^_volume_${turtleIndex}_outer_vol_blk_\\d+$`))
            );
            expect(logo.setDispatchBlock).toHaveBeenNthCalledWith(
                2,
                "inner_vol_blk",
                turtleIndex,
                expect.stringMatching(new RegExp(`^_volume_${turtleIndex}_inner_vol_blk_\\d+$`))
            );

            const outerName = logo.setDispatchBlock.mock.calls[0][2];
            const innerName = logo.setDispatchBlock.mock.calls[1][2];
            expect(outerName).not.toBe(innerName);

            const innerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === innerName
            )[2];
            innerListener();
            expect(last(Singer.masterVolume)).toBe(80);

            const outerListener = logo.setTurtleListener.mock.calls.find(
                call => call[1] === outerName
            )[2];
            outerListener();
            expect(last(Singer.masterVolume)).toBe(50);
        });

        it("isolates recursive master volume clamps and unregisters listeners across repeated loops", () => {
            const noteVol2Block = createdBlocks["setnotevolume2"];
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            Singer.masterVolume = [50];
            activity.blocks.blockList["rec_vol_blk"] = {
                connections: [null, null, 100, "rec_vol_end"]
            };
            activity.blocks.blockList["loop_vol_blk"] = {
                connections: [null, null, 100, "loop_vol_end"]
            };
            const stageListeners = attachRealStageListeners();

            // Recursive entry on the same block ID and turtle shares the same end block
            noteVol2Block.flow([80, 100], logo, turtleIndex, "rec_vol_blk");
            noteVol2Block.flow([40, 101], logo, turtleIndex, "rec_vol_blk");
            const recSignals = turtleObj.endOfClampSignals["rec_vol_end"];
            expect(recSignals).toHaveLength(2);
            expect(recSignals[0]).not.toBe(recSignals[1]);
            expect(stageListeners.size).toBe(2);
            expect(Object.keys(turtleObj.listeners)).toHaveLength(2);

            const innerListener = turtleObj.listeners[recSignals[1]];
            Logo.dispatchClampSignals(recSignals, logo.stage);
            // Inner exit must leave the outer signal queued and preserve outer volume (80)
            expect(recSignals).toHaveLength(1);
            // Repeated callback execution must be a safe no-op
            innerListener({});
            expect(last(Singer.masterVolume)).toBe(80);
            expect(Singer.setMasterVolume).toHaveBeenLastCalledWith(logo, 80);
            expect(stageListeners.size).toBe(1);
            expect(Object.keys(turtleObj.listeners)).toHaveLength(1);

            Logo.dispatchClampSignals(recSignals, logo.stage);
            expect(recSignals).toHaveLength(0);
            expect(last(Singer.masterVolume)).toBe(50);
            expect(Singer.setMasterVolume).toHaveBeenLastCalledWith(logo, 50);
            expect(stageListeners.size).toBe(0);
            expect(Object.keys(turtleObj.listeners)).toHaveLength(0);

            // Repeated loop iterations must return listener counts to baseline
            const seenNames = new Set();
            for (let i = 0; i < 5; i++) {
                noteVol2Block.flow([60, 100], logo, turtleIndex, "loop_vol_blk");
                const loopSignals = turtleObj.endOfClampSignals["loop_vol_end"];
                expect(loopSignals).toHaveLength(1);
                seenNames.add(loopSignals[0]);
                expect(stageListeners.size).toBe(1);
                expect(Object.keys(turtleObj.listeners)).toHaveLength(1);

                Logo.dispatchClampSignals(loopSignals, logo.stage);
                expect(loopSignals).toHaveLength(0);
                expect(stageListeners.size).toBe(0);
                expect(Object.keys(turtleObj.listeners)).toHaveLength(0);
                expect(Singer.masterVolume).toEqual([50]);
            }
            expect(seenNames.size).toBe(5);
        });
    });

    describe("ArticulationBlock", () => {
        it("should return undefined if second argument is undefined", () => {
            const artBlock = createdBlocks["articulation"];
            const ret = artBlock.flow([30], logo, turtleIndex, "blkArt");
            expect(ret).toBeUndefined();
        });

        it("should call setRelativeVolume and return an array", () => {
            const artBlock = createdBlocks["articulation"];
            const ret = artBlock.flow([25, 50], logo, turtleIndex, "blkArt2");
            expect(Singer.VolumeActions.setRelativeVolume).toHaveBeenCalledWith(
                25,
                turtleIndex,
                "blkArt2"
            );
            expect(ret).toEqual([50, 1]);
        });
    });

    describe("DecrescendoBlock", () => {
        it("should call doCrescendo and return expected array when value is nonzero", () => {
            const decBlock = createdBlocks["decrescendo"];
            activity.blocks.blockList["blkDec"] = { name: "decrescendo" };
            const ret = decBlock.flow([5, 99], logo, turtleIndex, "blkDec");
            expect(Singer.VolumeActions.doCrescendo).toHaveBeenCalledWith(
                "decrescendo",
                5,
                turtleIndex,
                "blkDec"
            );
            expect(ret).toEqual([99, 1]);
        });

        it("should still play the notes inside when the value is 0", () => {
            const decBlock = createdBlocks["decrescendo"];
            activity.blocks.blockList["blkDec0"] = { name: "decrescendo" };
            const ret = decBlock.flow([0, 99], logo, turtleIndex, "blkDec0");
            expect(Singer.VolumeActions.doCrescendo).not.toHaveBeenCalled();
            expect(ret).toEqual([99, 1]);
        });
    });

    describe("CrescendoBlock", () => {
        it("should behave like decrescendo with block name 'crescendo'", () => {
            const cresBlock = createdBlocks["crescendo"];
            activity.blocks.blockList["blkCres"] = { name: "crescendo" };
            const ret = cresBlock.flow([5, 88], logo, turtleIndex, "blkCres");
            expect(Singer.VolumeActions.doCrescendo).toHaveBeenCalledWith(
                "crescendo",
                5,
                turtleIndex,
                "blkCres"
            );
            expect(ret).toEqual([88, 1]);
        });

        it("should still play the notes inside when the value is 0", () => {
            const cresBlock = createdBlocks["crescendo"];
            activity.blocks.blockList["blkCres0"] = { name: "crescendo" };
            const ret = cresBlock.flow([0, 88], logo, turtleIndex, "blkCres0");
            expect(Singer.VolumeActions.doCrescendo).not.toHaveBeenCalled();
            expect(ret).toEqual([88, 1]);
        });
    });

    describe("NaN inputs", () => {
        it("master volume clamp reports NaN and uses 50 instead of muting", () => {
            Singer.masterVolume = [];
            createdBlocks["setnotevolume2"].flow([NaN, 100], logo, turtleIndex, "blkNaN1");
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkNaN1");
            expect(Singer.masterVolume).toEqual([50]);
            expect(Singer.setMasterVolume).toHaveBeenCalledWith(logo, 50);
        });

        it("synth volume clamp reports NaN and uses 50 instead of muting", () => {
            const turtleObj = activity.turtles.ithTurtle(turtleIndex);
            turtleObj.singer.synthVolume = {};
            turtleObj.singer.crescendoInitialVolume = {};
            logo.synth.loadSynth = jest.fn();
            createdBlocks["setsynthvolume2"].flow(
                ["piano", NaN, 100],
                logo,
                turtleIndex,
                "blkNaN2"
            );
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkNaN2");
            expect(last(turtleObj.singer.synthVolume.piano)).toBe(50);
        });

        it("set synth volume reports NaN and uses 50", () => {
            createdBlocks["setsynthvolume"].flow(["piano", NaN], logo, turtleIndex, "blkNaN3");
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkNaN3");
            expect(Singer.VolumeActions.setSynthVolume).toHaveBeenCalledWith(
                "piano",
                50,
                turtleIndex,
                "blkNaN3"
            );
        });

        it("set master volume reports NaN", () => {
            createdBlocks["setnotevolume"].flow([NaN], logo, turtleIndex, "blkNaN4");
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, "blkNaN4");
            expect(Singer.VolumeActions.setMasterVolume).not.toHaveBeenCalled();
        });

        it("set panning reports NaN", () => {
            createdBlocks["setpanning"].flow([NaN], logo, turtleIndex, "blkNaN5");
            expect(activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG, "blkNaN5");
            expect(Singer.VolumeActions.setPanning).not.toHaveBeenCalled();
        });

        it("relative volume reports NaN and changes nothing", () => {
            createdBlocks["articulation"].flow([NaN, 50], logo, turtleIndex, "blkNaN6");
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, "blkNaN6");
            expect(Singer.VolumeActions.setRelativeVolume).toHaveBeenCalledWith(
                0,
                turtleIndex,
                "blkNaN6"
            );
        });
    });
});
