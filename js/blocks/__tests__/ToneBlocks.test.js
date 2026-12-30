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

global._ = s => s;
global.NOINPUTERRORMSG = "No input error";
global.DEFAULTOSCILLATORTYPE = "defaultOsc";
global.OSCTYPES = {
    triangle: ["triangle", "triangle"],
    sine: ["sine", "sine"]
};
global.DEFAULTVOICE = "defaultVoice";

class DummyFlowBlock {
    constructor(type, label) {
        this.type = type;
        this.label = label;
        this.capabilities = Object.create(null);
    }
    setPalette(palette, activity) {
        this.palette = palette;
        this.activity = activity;
    }
    setHelpString(help) {
        this.help = help;
    }
    formBlock(opts) {
        this.form = opts;
    }
    setup(activity) {
        if (!activity.blockInstances) {
            activity.blockInstances = {};
        }
        activity.blockInstances[this.type] = this;
        if (!activity.blockTypes) activity.blockTypes = [];
        activity.blockTypes.push(this.type);
    }
    beginnerBlock(bool) {
        this.beginner = bool;
    }
    makeMacro(fn) {
        this.macro = fn;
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

class DummyValueBlock extends DummyFlowBlock {
    constructor(type, label) {
        super(type, label);
    }
}

class DummyFlowClampBlock extends DummyFlowBlock {
    constructor(type) {
        super(type, type);
    }
}

class DummyLeftBlock extends DummyFlowBlock {
    constructor(type, label) {
        super(type, label);
    }
}

global.FlowBlock = DummyFlowBlock;
global.ValueBlock = DummyValueBlock;
global.FlowClampBlock = DummyFlowClampBlock;
global.LeftBlock = DummyLeftBlock;

global.last = arr => (arr && arr.length ? arr[arr.length - 1] : undefined);

global.Singer = {
    ToneActions: {
        defDuoSynth: jest.fn(),
        defAMSynth: jest.fn(),
        defFMSynth: jest.fn(),
        doHarmonic: jest.fn(),
        doDistortion: jest.fn(),
        doTremolo: jest.fn(),
        doPhaser: jest.fn(),
        doChorus: jest.fn(),
        doVibrato: jest.fn(),
        setTimbre: jest.fn()
    }
};

global.instrumentsEffects = {};
global.VOICENAMES = {
    violin: ["violin", "violin"],
    piano: ["piano", "piano"]
};
global.DRUMNAMES = {
    drum: ["drum", "drum"]
};

const createMockActivity = () => {
    const turtleStore = {};
    return {
        blockTypes: [],
        blockInstances: {},
        turtles: {
            ithTurtle: jest.fn(t => {
                if (!turtleStore[t]) {
                    turtleStore[t] = {
                        listeners: {},
                        singer: {
                            inHarmonic: [],
                            partials: [],
                            distortionAmount: [],
                            tremoloFrequency: [],
                            tremoloDepth: [],
                            rate: [],
                            octaves: [],
                            baseFrequency: [],
                            chorusRate: [],
                            delayTime: [],
                            chorusDepth: [],
                            vibratoIntensity: [],
                            vibratoRate: [],
                            instrumentNames: [],
                            voices: []
                        }
                    };
                }
                return turtleStore[t];
            })
        },
        blocks: {
            blockList: {},
            updateBlockText: jest.fn()
        },
        errorMsg: jest.fn()
    };
};

const createMockLogo = (opts = {}) => {
    return {
        inTimbre: opts.inTimbre !== undefined ? opts.inTimbre : true,
        inRhythmRuler: opts.inRhythmRuler || false,
        inSample: opts.inSample || false,
        timbre: {
            osc: [],
            oscParams: [],
            distortionEffect: [],
            distortionParams: [],
            tremoloEffect: [],
            tremoloParams: [],
            phaserEffect: [],
            phaserParams: [],
            chorusEffect: [],
            chorusParams: [],
            vibratoEffect: [],
            vibratoParams: [],
            instrumentName: "testInstrument",
            synthVals: undefined
        },
        synth: {
            createSynth: jest.fn()
        },
        constructListenerName: jest.fn((prefix, blk, turtle) =>
            Logo.constructListenerName(prefix, blk, turtle)
        ),
        setDispatchBlock: jest.fn(),
        setTurtleListener: jest.fn(),
        statusFields: [],
        sample: {},
        stopTurtle: false
    };
};

const { Logo } = require("../../logo");
const { setupToneBlocks } = require("../ToneBlocks");

describe("setupToneBlocks", () => {
    let activity;
    let logo;

    beforeEach(() => {
        activity = createMockActivity();
        logo = createMockLogo();
        global.instrumentsEffects[0] = {};
        global.instrumentsEffects[0][logo.timbre.instrumentName] = {};
        setupToneBlocks(activity);
    });

    const getBlock = type => activity.blockInstances[type];

    const attachRealStageListeners = () => {
        const stageListeners = new Map();
        logo.turtles = activity.turtles;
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
        logo.setTurtleListener = Logo.prototype.setTurtleListener.bind(logo);
        return stageListeners;
    };

    describe("MultisampleBlock", () => {
        const { validateMultisample } = require("../../utils/synthutils");
        const Block = require("../../block");
        const music = require("../../utils/musicutils");
        const previous = {};
        beforeAll(() => {
            for (const key of ["validateMultisample", "Tone", "normalizeNoteAccidentals"]) {
                previous[key] = global[key];
            }
            global.validateMultisample = validateMultisample;
            global.normalizeNoteAccidentals = music.normalizeNoteAccidentals;
            global.Tone = { Frequency: () => ({ toMidi: () => 48 }) };
        });
        afterAll(() => {
            for (const [key, value] of Object.entries(previous)) {
                if (value === undefined) delete global[key];
                else global[key] = value;
            }
        });

        const instrument = () => ({
            type: "multisample",
            version: 1,
            name: "<strings> & 弦",
            samples: [
                { name: "same.wav", root: "C3", data: "data:audio/wav;base64,UklGRgQAAABXQVZF" }
            ]
        });
        const owner = value => {
            const block = Object.create(Block.prototype);
            block.value = value;
            activity.blocks.blockList[0] = block;
            return block;
        };

        it("validates recordings once per saved value and execution", () => {
            const block = owner(instrument());
            const frequency = jest.spyOn(global.Tone, "Frequency");
            try {
                logo._executionRequest = { multisampleSnapshots: new WeakMap() };
                const read = () => getBlock("multisample").arg(logo, 0, 0);
                read();
                read();
                expect(frequency).toHaveBeenCalledTimes(1);
                block.value = instrument();
                read();
                expect(frequency).toHaveBeenCalledTimes(2);
                logo._executionRequest = { multisampleSnapshots: new WeakMap() };
                read();
                expect(frequency).toHaveBeenCalledTimes(3);
            } finally {
                frequency.mockRestore();
                delete logo._executionRequest;
            }
        });

        it("returns the owned supported value without deriving persistent runtime state", () => {
            const block = owner(instrument());
            expect(getBlock("multisample").arg(logo, 0, 0)).toBe(block.value);
            expect(block.getMultisampleLabel()).toBe("<strings> & 弦");
            expect(block.value).toEqual(instrument());
            expect(logo.stopTurtle).toBe(false);
        });

        it.each([
            { ...instrument(), version: 2, extra: { future: [1] } },
            { ...instrument(), samples: [], extra: ["damaged"] },
            null
        ])("retains an opaque payload while reporting actual use: %p", value => {
            const block = owner(value);
            expect(getBlock("multisample").arg(logo, 0, 0)).toBe(value);
            expect(block.value).toEqual(value);
            expect(logo.stopTurtle).toBe(true);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                expect.stringMatching(/Invalid|Unsupported/),
                0
            );
            expect(logo.synth.createSynth).not.toHaveBeenCalled();
        });
    });

    it("aborts Set Instrument after argument validation has stopped execution", () => {
        logo.stopTurtle = true;
        Singer.ToneActions.setTimbre.mockClear();
        expect(getBlock("settimbre").flow([{ samples: [] }, 88], logo, 0, 0)).toEqual([null, 0]);
        expect(Singer.ToneActions.setTimbre).not.toHaveBeenCalled();
    });

    describe("OscillatorBlock", () => {
        it("should create synth if no oscillator exists", () => {
            const oscBlock = getBlock("oscillator");
            logo.timbre.osc = [];
            const args = ["triangle", 6];
            oscBlock.flow(args, logo, 0, "oscBlk");
            expect(logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                logo.timbre.instrumentName,
                "triangle",
                logo.timbre.synthVals
            );
            expect(logo.timbre.osc).toContain("oscBlk");
            expect(logo.timbre.oscParams).toEqual(["triangle", 6]);
        });

        it("should not create synth if oscillator exists and show error", () => {
            logo.timbre.osc = ["existingOsc"];
            const oscBlock = getBlock("oscillator");
            const args = ["sine", 8];
            oscBlock.flow(args, logo, 0, "oscBlk2");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You are adding multiple oscillator blocks."
            );
            expect(logo.timbre.osc).toContain("existingOsc");
        });
        it("should match oscillator type by value", () => {
            const osc = getBlock("oscillator");
            logo.inTimbre = true;
            logo.timbre.osc = [];
            logo.timbre.oscParams = [];
            const oscType = Object.values(OSCTYPES)[0][1];
            osc.flow([oscType, 4], logo, 0, "oscBlk");
            expect(logo.timbre.oscParams).toContain(oscType);
            logo.inTimbre = false;
        });
    });

    describe("FillerTypeBlock and OscillatorTypeBlock", () => {
        it("should setup filler type block (value block)", () => {
            const filler = getBlock("filtertype");
            expect(activity.blockTypes).toContain("filtertype");
            expect(filler.form).toEqual({ outType: "textout" });
        });
        it("should setup oscillator type block (value block)", () => {
            const oscType = getBlock("oscillatortype");
            expect(activity.blockTypes).toContain("oscillatortype");
            expect(oscType.form).toEqual({ outType: "textout" });
        });
    });

    describe("DuoSynthBlock", () => {
        it("should call defDuoSynth with proper arguments", () => {
            const duoSynth = getBlock("duosynth");
            const args = [10, 5];
            duoSynth.flow(args, logo, 0, "duoBlk");
            expect(Singer.ToneActions.defDuoSynth).toHaveBeenCalledWith(10, 5, 0, "duoBlk");
        });
    });

    describe("AMSynth", () => {
        it("should call defAMSynth with proper argument", () => {
            const amSynth = getBlock("amsynth");
            const args = [1];
            amSynth.flow(args, logo, 0, "amBlk");
            expect(Singer.ToneActions.defAMSynth).toHaveBeenCalledWith(1, 0, "amBlk");
        });
    });

    describe("FMSynth", () => {
        it("should call defFMSynth with proper argument", () => {
            const fmSynth = getBlock("fmsynth");
            const args = [10];
            fmSynth.flow(args, logo, 0, "fmBlk");
            expect(Singer.ToneActions.defFMSynth).toHaveBeenCalledWith(10, 0, "fmBlk");
        });
    });

    describe("PartialBlock", () => {
        it("should error and stop turtle if weight is out of range", () => {
            const partial = getBlock("partial");
            partial.flow([1.5], logo, 0, "partialBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Partial weight must be between 0 and 1."
            );
            expect(logo.stopTurtle).toBe(true);
        });

        it("should update partial in harmonic when inHarmonic is non-empty", () => {
            const partial = getBlock("partial");
            const args = [0.5];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.inHarmonic.push("dummyHarmonic");
            tur.singer.partials.push([]);
            partial.flow(args, logo, turtle, "partialBlk2");
            expect(tur.singer.partials[tur.singer.partials.length - 1]).toContain(0.5);
        });

        it("should error if no harmonic context exists", () => {
            const partial = getBlock("partial");
            const args = [0.3];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            expect(tur.singer.inHarmonic.length).toBe(0);
            partial.flow(args, logo, turtle, "partialBlk3");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Partial block should be used inside of a Weighted-partials block."
            );
        });
    });

    describe("HarmonicBlock", () => {
        it("should push block onto harmonic stack and set listener", () => {
            const harmonic = getBlock("harmonic");
            const args = [42];
            const ret = harmonic.flow(args, logo, 0, "harmonicBlk");
            const tur = activity.turtles.ithTurtle(0);
            expect(tur.singer.inHarmonic).toContain("harmonicBlk");
            expect(tur.singer.partials).toContainEqual([]);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "harmonicBlk",
                0,
                expect.stringContaining("_harmonic_")
            );
            expect(ret).toEqual([42, 1]);
        });
        it("should pop harmonic and partials when listener fires", () => {
            const harmonic = getBlock("harmonic");
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.inHarmonic = [];
            tur.singer.partials = [];
            let capturedListener = null;
            logo.setTurtleListener = jest.fn((turtle, name, fn) => {
                capturedListener = fn;
            });
            harmonic.flow([42], logo, 0, "harmonicBlk");
            capturedListener({});
            expect(tur.singer.inHarmonic).toEqual([]);
            expect(tur.singer.partials).toEqual([]);
        });
        it("should assign unique listener names and unwind stack on recursive entry", () => {
            const harmonic = getBlock("harmonic");
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.inHarmonic = [];
            tur.singer.partials = [];

            const activeListeners = new Map();
            const dispatchedNames = [];
            logo.setDispatchBlock.mockImplementation((blk, turtle, name) => {
                dispatchedNames.push(name);
            });
            logo.setTurtleListener.mockImplementation((turtle, name, fn) => {
                activeListeners.set(name, fn);
            });

            harmonic.flow([42], logo, 0, "harmonicBlk");
            harmonic.flow([43], logo, 0, "harmonicBlk");

            expect(logo.constructListenerName).toHaveBeenCalledTimes(2);
            expect(logo.constructListenerName).toHaveBeenNthCalledWith(
                1,
                "harmonic",
                "harmonicBlk",
                0
            );
            expect(logo.constructListenerName).toHaveBeenNthCalledWith(
                2,
                "harmonic",
                "harmonicBlk",
                0
            );
            expect(dispatchedNames).toHaveLength(2);
            expect(dispatchedNames[0]).not.toBe(dispatchedNames[1]);
            expect(activeListeners.size).toBe(2);
            expect(tur.singer.inHarmonic).toEqual(["harmonicBlk", "harmonicBlk"]);
            expect(tur.singer.partials).toHaveLength(2);

            const innerName = dispatchedNames[1];
            activeListeners.get(innerName)({});
            activeListeners.delete(innerName);
            expect(tur.singer.inHarmonic).toEqual(["harmonicBlk"]);
            expect(tur.singer.partials).toHaveLength(1);

            const outerName = dispatchedNames[0];
            expect(activeListeners.has(outerName)).toBe(true);
            activeListeners.get(outerName)({});
            activeListeners.delete(outerName);
            expect(tur.singer.inHarmonic).toEqual([]);
            expect(tur.singer.partials).toEqual([]);
        });
        it("should unregister stage and turtle listeners after repeated loop iterations", () => {
            const harmonic = getBlock("harmonic");
            const tur = activity.turtles.ithTurtle(0);
            const stageListeners = attachRealStageListeners();
            const dispatchedNames = [];
            logo.setDispatchBlock.mockImplementation((blk, turtle, name) => {
                dispatchedNames.push(name);
            });

            expect(stageListeners.size).toBe(0);
            expect(Object.keys(tur.listeners)).toHaveLength(0);

            for (let i = 0; i < 5; i++) {
                harmonic.flow([42], logo, 0, "harmonicBlk");
                expect(stageListeners.size).toBe(1);
                expect(Object.keys(tur.listeners)).toHaveLength(1);

                const name = dispatchedNames[i];
                logo.stage.dispatchEvent(name);
                expect(stageListeners.size).toBe(0);
                expect(Object.keys(tur.listeners)).toHaveLength(0);
                expect(tur.singer.inHarmonic).toEqual([]);
                expect(tur.singer.partials).toEqual([]);
            }

            expect(new Set(dispatchedNames).size).toBe(5);
        });
    });

    describe("Harmonic2Block", () => {
        it("should call doHarmonic and return proper flow", () => {
            const harmonic2 = getBlock("harmonic2");
            const args = [7, 1];
            const ret = harmonic2.flow(args, logo, 0, "harmonic2Blk");
            expect(Singer.ToneActions.doHarmonic).toHaveBeenCalledWith(7, 0, "harmonic2Blk");
            expect(ret).toEqual([1, 1]);
        });
    });

    describe("DisBlock", () => {
        it("should call doDistortion and update distortion effect if in timbre", () => {
            const dis = getBlock("dis");
            const args = [40, 1];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.distortionAmount = [0.5];
            logo.inTimbre = true;
            const ret = dis.flow(args, logo, turtle, "disBlk");
            expect(Singer.ToneActions.doDistortion).toHaveBeenCalledWith(40, turtle, "disBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].distortionActive
            ).toBe(true);
            expect(logo.timbre.distortionEffect).toContain("disBlk");
            expect(logo.timbre.distortionParams).toContain(0.5 * 100);
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].distortionAmount
            ).toEqual(0.5);
            expect(ret).toEqual([1, 1]);
        });

        it("should not update timbre distortion state when effect is rejected", () => {
            const dis = getBlock("dis");
            const turtle = 0;
            logo.inTimbre = true;
            Singer.ToneActions.doDistortion.mockImplementationOnce(() => {
                logo.stopTurtle = true;
            });
            const ret = dis.flow([NaN, 1], logo, turtle, "disBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].distortionActive
            ).toBeUndefined();
            expect(logo.timbre.distortionEffect).toEqual([]);
            expect(logo.timbre.distortionParams).toEqual([]);
            expect(ret).toEqual([1, 1]);
        });
    });

    describe("TremoloBlock", () => {
        it("should call doTremolo and update tremolo effect if in timbre", () => {
            const tremolo = getBlock("tremolo");
            const args = [10, 50, 99];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.tremoloFrequency = [5];
            tur.singer.tremoloDepth = [0.7];
            logo.inTimbre = true;
            const ret = tremolo.flow(args, logo, turtle, "tremoloBlk");
            expect(Singer.ToneActions.doTremolo).toHaveBeenCalledWith(10, 50, turtle, "tremoloBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].tremoloActive
            ).toBe(true);
            expect(logo.timbre.tremoloEffect).toContain("tremoloBlk");
            expect(logo.timbre.tremoloParams).toContain(5);
            expect(logo.timbre.tremoloParams).toContain(0.7 * 100);
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].tremoloFrequency
            ).toEqual(10);
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].tremoloDepth
            ).toEqual(0.7);
            expect(ret).toEqual([99, 1]);
        });

        it("should not update timbre tremolo state when effect is rejected", () => {
            const tremolo = getBlock("tremolo");
            const turtle = 0;
            logo.inTimbre = true;
            Singer.ToneActions.doTremolo.mockImplementationOnce(() => {
                logo.stopTurtle = true;
            });
            const ret = tremolo.flow([0, 50, 99], logo, turtle, "tremoloBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].tremoloActive
            ).toBeUndefined();
            expect(logo.timbre.tremoloEffect).toEqual([]);
            expect(logo.timbre.tremoloParams).toEqual([]);
            expect(ret).toEqual([99, 1]);
        });
    });

    describe("PhaserBlock", () => {
        it("should call doPhaser and update phaser effect if in timbre", () => {
            const phaser = getBlock("phaser");
            const args = [0.5, 3, 392, 88];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.rate = [0.5];
            tur.singer.octaves = [3];
            tur.singer.baseFrequency = [392];
            logo.inTimbre = true;
            const ret = phaser.flow(args, logo, turtle, "phaserBlk");
            expect(Singer.ToneActions.doPhaser).toHaveBeenCalledWith(
                0.5,
                3,
                392,
                turtle,
                "phaserBlk"
            );
            expect(global.instrumentsEffects[turtle][logo.timbre.instrumentName].phaserActive).toBe(
                true
            );
            expect(logo.timbre.phaserEffect).toContain("phaserBlk");
            expect(logo.timbre.phaserParams).toContain(0.5);
            expect(logo.timbre.phaserParams).toContain(3);
            expect(logo.timbre.phaserParams).toContain(392);
            expect(ret).toEqual([88, 1]);
        });

        it("should not update timbre phaser state when effect is rejected", () => {
            const phaser = getBlock("phaser");
            const turtle = 0;
            logo.inTimbre = true;
            Singer.ToneActions.doPhaser.mockImplementationOnce(() => {
                logo.stopTurtle = true;
            });
            const ret = phaser.flow([0, 3, 392, 88], logo, turtle, "phaserBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].phaserActive
            ).toBeUndefined();
            expect(logo.timbre.phaserEffect).toEqual([]);
            expect(logo.timbre.phaserParams).toEqual([]);
            expect(ret).toEqual([88, 1]);
        });
    });

    describe("ChorusBlock", () => {
        it("should call doChorus and update chorus effect if in timbre", () => {
            const chorus = getBlock("chorus");
            const args = [1.5, 3.5, 70, 77];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.chorusRate = [1.5];
            tur.singer.delayTime = [3.5];
            tur.singer.chorusDepth = [0.7];
            logo.inTimbre = true;
            const ret = chorus.flow(args, logo, turtle, "chorusBlk");
            expect(Singer.ToneActions.doChorus).toHaveBeenCalledWith(
                1.5,
                3.5,
                70,
                turtle,
                "chorusBlk"
            );
            expect(global.instrumentsEffects[turtle][logo.timbre.instrumentName].chorusActive).toBe(
                true
            );
            expect(logo.timbre.chorusEffect).toContain("chorusBlk");
            expect(logo.timbre.chorusParams).toContain(1.5);
            expect(logo.timbre.chorusParams).toContain(3.5);
            expect(logo.timbre.chorusParams).toContain(0.7 * 100);
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].chorusDepth
            ).toEqual(0.7);
            expect(ret).toEqual([77, 1]);
        });

        it("should not update timbre chorus state when effect is rejected", () => {
            const chorus = getBlock("chorus");
            const turtle = 0;
            logo.inTimbre = true;
            Singer.ToneActions.doChorus.mockImplementationOnce(() => {
                logo.stopTurtle = true;
            });
            const ret = chorus.flow([0, 3.5, 70, 77], logo, turtle, "chorusBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].chorusActive
            ).toBeUndefined();
            expect(logo.timbre.chorusEffect).toEqual([]);
            expect(logo.timbre.chorusParams).toEqual([]);
            expect(ret).toEqual([77, 1]);
        });
    });

    // These clamps end their effect through a listener on the block after
    // them (Logo.setDispatchBlock), so from the palette they come with a
    // hidden block there, as Vibrato and Tremolo do.
    describe.each([
        ["dis", [40]],
        ["phaser", [0.5, 3, 392]],
        ["chorus", [1.5, 3.5, 70]]
    ])("%s macro", (name, defaults) => {
        it("makes the clamp with its defaults and a hidden block after it", () => {
            const macro = getBlock(name).macro(10, 20);
            const clamp = macro[0];
            expect(clamp.slice(0, 4)).toEqual([0, name, 10, 20]);

            const connections = clamp[4];
            expect(connections).toHaveLength(defaults.length + 3);
            expect(connections[0]).toBeNull();
            defaults.forEach((value, i) => {
                const arg = macro[connections[i + 1]];
                expect(arg[1]).toEqual(["number", { value }]);
                expect(arg[4]).toEqual([0]);
            });
            expect(connections[defaults.length + 1]).toBeNull();

            const hidden = macro[connections[defaults.length + 2]];
            expect(hidden[1]).toBe("hidden");
            expect(hidden[4]).toEqual([0, null]);
        });
    });

    describe("VibratoBlock", () => {
        it("should call doVibrato and return correct flow", () => {
            const vibrato = getBlock("vibrato");
            const args = [5, 1 / 16, 33];
            const ret = vibrato.flow(args, logo, 0, "vibratoBlk");
            expect(Singer.ToneActions.doVibrato).toHaveBeenCalledWith(5, 1 / 16, 0, "vibratoBlk");
            expect(ret).toEqual([33, 1]);
        });

        it("should call doVibrato and update vibrato effect if in timbre", () => {
            const vibrato = getBlock("vibrato");
            const args = [5, 1 / 16, 33];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.vibratoIntensity = [0.05];
            tur.singer.vibratoRate = [16];
            logo.inTimbre = true;
            const ret = vibrato.flow(args, logo, turtle, "vibratoBlk");
            expect(Singer.ToneActions.doVibrato).toHaveBeenCalledWith(
                5,
                1 / 16,
                turtle,
                "vibratoBlk"
            );
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].vibratoActive
            ).toBe(true);
            expect(logo.timbre.vibratoEffect).toContain("vibratoBlk");
            expect(logo.timbre.vibratoParams).toContain(0.05 * 100);
            expect(logo.timbre.vibratoParams).toContain(16);
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].vibratoIntensity
            ).toEqual(0.05);
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].vibratoRate
            ).toEqual(16);
            expect(ret).toEqual([33, 1]);
        });

        it("should not update timbre vibrato state when effect is rejected", () => {
            const vibrato = getBlock("vibrato");
            const turtle = 0;
            logo.inTimbre = true;
            Singer.ToneActions.doVibrato.mockImplementationOnce(() => {
                logo.stopTurtle = true;
            });
            const ret = vibrato.flow([NaN, 1 / 16, 33], logo, turtle, "vibratoBlk");
            expect(
                global.instrumentsEffects[turtle][logo.timbre.instrumentName].vibratoActive
            ).toBeUndefined();
            expect(logo.timbre.vibratoEffect).toEqual([]);
            expect(logo.timbre.vibratoParams).toEqual([]);
            expect(ret).toEqual([33, 1]);
        });
    });

    describe("SetVoiceBlock", () => {
        it("should push valid voice into turtle's voices and set listener", () => {
            const setVoice = getBlock("setvoice");
            const args = ["violin", 44];
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            setVoice.flow(args, logo, turtle, "setVoiceBlk");
            expect(tur.singer.voices).toContain("violin");
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "setVoiceBlk",
                turtle,
                expect.stringMatching("_setvoice_")
            );
        });
        it("should error if provided voice is not found", () => {
            const setVoice = getBlock("setvoice");
            const args = ["nonexistent", 55];
            setVoice.flow(args, logo, 0, "setVoiceBlk2");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input error", "setVoiceBlk2");
        });
        it("should match voice by internal name", () => {
            const setVoice = getBlock("setvoice");
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.voices = [];
            const voiceVal = Object.values(VOICENAMES)[0][1];
            setVoice.flow([voiceVal, 44], logo, 0, "setVoiceBlk3");
            expect(tur.singer.voices).toContain(voiceVal);
        });
        it("should assign unique listener names and unwind voices on nested and recursive clamps", () => {
            const setVoice = getBlock("setvoice");
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.voices = ["defaultVoice"];

            const activeListeners = new Map();
            const dispatchedNames = [];
            logo.setDispatchBlock.mockImplementation((blk, turtle, name) => {
                dispatchedNames.push(name);
            });
            logo.setTurtleListener.mockImplementation((turtle, name, fn) => {
                activeListeners.set(name, fn);
            });

            setVoice.flow(["violin", 44], logo, 0, "outerBlk");
            setVoice.flow(["piano", 45], logo, 0, "innerBlk");
            setVoice.flow(["piano", 46], logo, 0, "innerBlk");

            expect(logo.constructListenerName).toHaveBeenCalledTimes(3);
            expect(logo.constructListenerName).toHaveBeenNthCalledWith(
                1,
                "setvoice",
                "outerBlk",
                0
            );
            expect(logo.constructListenerName).toHaveBeenNthCalledWith(
                2,
                "setvoice",
                "innerBlk",
                0
            );
            expect(logo.constructListenerName).toHaveBeenNthCalledWith(
                3,
                "setvoice",
                "innerBlk",
                0
            );
            expect(new Set(dispatchedNames).size).toBe(3);
            expect(activeListeners.size).toBe(3);
            expect(tur.singer.voices).toEqual(["defaultVoice", "violin", "piano", "piano"]);

            for (let i = dispatchedNames.length - 1; i >= 0; i--) {
                const name = dispatchedNames[i];
                expect(activeListeners.has(name)).toBe(true);
                activeListeners.get(name)({});
                activeListeners.delete(name);
            }
            expect(tur.singer.voices).toEqual(["defaultVoice"]);
        });
        it("should unregister stage and turtle listeners after repeated loop iterations", () => {
            const setVoice = getBlock("setvoice");
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.voices = ["defaultVoice"];
            const stageListeners = attachRealStageListeners();
            const dispatchedNames = [];
            logo.setDispatchBlock.mockImplementation((blk, turtle, name) => {
                dispatchedNames.push(name);
            });

            expect(stageListeners.size).toBe(0);
            expect(Object.keys(tur.listeners)).toHaveLength(0);

            for (let i = 0; i < 5; i++) {
                setVoice.flow(["violin", 44], logo, 0, "setVoiceBlk");
                expect(stageListeners.size).toBe(1);
                expect(Object.keys(tur.listeners)).toHaveLength(1);

                const name = dispatchedNames[i];
                logo.stage.dispatchEvent(name);
                expect(stageListeners.size).toBe(0);
                expect(Object.keys(tur.listeners)).toHaveLength(0);
                expect(tur.singer.voices).toEqual(["defaultVoice"]);
            }

            expect(new Set(dispatchedNames).size).toBe(5);
        });
    });

    describe("SynthNameBlock", () => {
        it("should push status field if inStatusMatrix and connection is print", () => {
            activity.blocks.blockList["blkPrint"] = { name: "print" };
            activity.blocks.blockList["synthNameBlk"] = { connections: ["blkPrint"] };
            const synthName = getBlock("synthname");
            logo.inStatusMatrix = true;
            synthName.arg(logo, 0, "synthNameBlk");
            expect(logo.statusFields).toContainEqual(["synthNameBlk", "synthname"]);
        });
        it("should handle detached synthname block in status matrix without throwing", () => {
            activity.blocks.blockList["synthNameBlkDetached"] = { connections: [null] };
            const synthName = getBlock("synthname");
            logo.inStatusMatrix = true;
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.instrumentNames = ["first", "second"];
            let retVal;
            expect(() => {
                retVal = synthName.arg(logo, turtle, "synthNameBlkDetached");
            }).not.toThrow();
            expect(retVal).toEqual("second");
        });
        it("should return last instrument name otherwise", () => {
            const synthName = getBlock("synthname");
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.instrumentNames = ["first", "second"];
            const retVal = synthName.arg(logo, turtle, "synthNameBlk2");
            expect(retVal).toEqual("second");
        });
    });

    describe("SetDefaultVoiceBlock", () => {
        it("refuses a multisample without changing the default voice", () => {
            const singer = activity.turtles.ithTurtle(0).singer;
            singer.instrumentNames = ["flute"];
            getBlock("setdefaultinstrument").flow([{ type: "multisample" }], logo, 0, 12);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("Set Instrument"),
                12
            );
            expect(logo.stopTurtle).toBe(true);
            expect(singer.instrumentNames).toEqual(["flute"]);
        });
        it("should error if argument is null", () => {
            const setDefVoice = getBlock("setdefaultinstrument");
            setDefVoice.flow([null], logo, 0, "setDefVoiceBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input error", "setDefVoiceBlk");
        });
        it("should update default instrument name", () => {
            const setDefVoice = getBlock("setdefaultinstrument");
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            tur.singer.instrumentNames = [];
            setDefVoice.flow(["piano"], logo, turtle, "setDefVoiceBlk2");
            expect(tur.singer.instrumentNames[0]).toEqual("piano");
        });
        it("should update existing instrument name when list is non-empty", () => {
            const setDefVoice = getBlock("setdefaultinstrument");
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.instrumentNames = ["flute"];
            setDefVoice.flow(["piano"], logo, 0, "setDefVoiceBlk3");
            expect(tur.singer.instrumentNames[0]).toEqual("piano");
        });
    });

    describe("VoiceNameBlock", () => {
        it("should be a value block with extra width", () => {
            const voiceName = getBlock("voicename");
            // Call setup again to update extraWidth if needed.
            voiceName.setup(activity);
            expect(voiceName.extraWidth).toEqual(50);
        });

        it("declares the wideLabel capability", () => {
            expect(getBlock("voicename").getCapability("wideLabel")).toBe(true);
        });
    });

    describe("SetTimbreBlock", () => {
        it("aborts before child flow or specialized capture when selection refuses", () => {
            logo.inSample = true;
            logo.sample = { sampleName: "kept", sampleData: "audio", timbreBlock: 12 };
            Singer.ToneActions.setTimbre.mockReturnValueOnce(false);
            expect(getBlock("settimbre").flow([{ type: "multisample" }, 88], logo, 0, 9)).toEqual([
                null,
                0
            ]);
            expect(logo.sample).toEqual({
                sampleName: "kept",
                sampleData: "audio",
                timbreBlock: 12
            });
        });
        it("should error if argument is null", () => {
            const setTimbre = getBlock("settimbre");
            setTimbre.flow([null, 66], logo, 0, "setTimbreBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input error", "setTimbreBlk");
        });
        it("should set timbre when inRhythmRuler is false and inSample is false", () => {
            const setTimbre = getBlock("settimbre");
            const turtle = 0;
            setTimbre.flow(["customTimbre", 77], logo, turtle, "setTimbreBlk2");
            expect(Singer.ToneActions.setTimbre).toHaveBeenCalledWith(
                "customTimbre",
                turtle,
                "setTimbreBlk2"
            );
        });
        it("should update sample properties if inSample is true", () => {
            logo.inSample = true;
            const setTimbre = getBlock("settimbre");
            setTimbre.flow([["sampleName", "sampleData", "la", 5], 88], logo, 0, "setTimbreBlk3");
            expect(logo.sample.sampleName).toEqual("sampleName");
            expect(logo.sample.sampleData).toEqual("sampleData");
            expect(logo.sample.samplePitch).toEqual("la");
            expect(logo.sample.sampleOctave).toEqual(5);
        });
        it("should set inRhythmRuler block when inRhythmRuler is true", () => {
            logo.inRhythmRuler = true;
            logo.rhythmRuler = { Drums: [], Rulers: [] };
            const setTimbre = getBlock("settimbre");
            setTimbre.flow(["drumkit", 77], logo, 0, "setTimbreBlk4");
            expect(logo.rhythmRuler.Drums).toContain("setTimbreBlk4");
            logo.inRhythmRuler = false;
        });
        it("should set default sample properties when inSample and args is not object", () => {
            logo.inSample = true;
            logo.sample = {};
            const setTimbre = getBlock("settimbre");
            setTimbre.flow(["stringValue", 88], logo, 0, "setTimbreBlk5");
            expect(logo.sample.sampleName).toEqual("");
            expect(logo.sample.samplePitch).toEqual("la");
            logo.inSample = false;
        });

        it("should set sample properties when inSample and args length is 2", () => {
            logo.inSample = true;
            logo.sample = {};
            const setTimbre = getBlock("settimbre");
            setTimbre.flow([["sampleName", "sampleData"], 88], logo, 0, "setTimbreBlk6");
            expect(logo.sample.samplePitch).toEqual("la");
            expect(logo.sample.sampleOctave).toEqual(4);
            logo.inSample = false;
        });
    });

    describe("CustomSampleBlock", () => {
        it("should update parameter correctly", () => {
            const customSample = getBlock("customsample");
            activity.blocks.blockList["csBlk"] = { value: "initial" };
            const ret = customSample.updateParameter(logo, 0, "csBlk");
            expect(ret).toEqual("initial");
        });
        it("should update its value based on connected blocks", () => {
            activity.blocks.blockList["csBlk2"] = {
                value: ["", "", "do", 4],
                connections: { 1: "nameBlk", 2: "solfegeBlk", 3: "numBlk" }
            };
            activity.blocks.blockList["nameBlk"] = { value: ["newName", "newData"] };
            activity.blocks.blockList["solfegeBlk"] = { value: "re" };
            activity.blocks.blockList["numBlk"] = { value: 7 };
            const customSample = getBlock("customsample");
            const ret = customSample.arg(logo, 0, "csBlk2");
            expect(ret).toEqual(["newName", "newData", "re", 7]);
        });
        it("should push to statusFields when inStatusMatrix and connected to print", () => {
            const customSample = getBlock("customsample");
            activity.blocks.blockList.csBlk3 = {
                connections: ["printBlk"],
                value: ["", "", "do", 4]
            };
            activity.blocks.blockList.printBlk = { name: "print" };
            logo.inStatusMatrix = true;
            customSample.arg(logo, 0, "csBlk3");
            expect(logo.statusFields).toContainEqual(["csBlk3", "customsample"]);
            logo.inStatusMatrix = false;
        });
        it("should handle detached customsample block in status matrix without throwing", () => {
            const customSample = getBlock("customsample");
            activity.blocks.blockList.csBlkDetached = {
                connections: [null, null, null, null],
                value: ["name", "data", "do", 4]
            };
            logo.inStatusMatrix = true;
            let ret;
            expect(() => {
                ret = customSample.arg(logo, 0, "csBlkDetached");
            }).not.toThrow();
            expect(ret).toEqual(["name", "data", "do", 4]);
            logo.inStatusMatrix = false;
        });
    });

    describe("AudioFileBlock", () => {
        it("should update parameter by calling updateBlockText", () => {
            activity.blocks.blockList["afBlk"] = { value: "audioValue" };
            const audioFile = getBlock("audiofile");
            const ret = audioFile.updateParameter(logo, 0, "afBlk");
            expect(activity.blocks.updateBlockText).toHaveBeenCalledWith("afBlk");
            expect(ret).toEqual("audioValue");
        });
    });
});
