/**
 * MusicBlocks v3.6.2
 *
 * @author Alok Dangre
 *
 * @copyright 2026 Alok Dangre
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

global._ = s => s;
global.NOINPUTERRORMSG = "No input error";
global.DEFAULTVOICE = "defaultVoice";
global.DEFAULTMODE = "major";
global.DEFAULTFILTERTYPE = "lowpass";
global.FILTERTYPES = {
    lowpass: ["lowpass", "lowpass"],
    highpass: ["highpass", "highpass"]
};
global._THIS_IS_MUSIC_BLOCKS_ = true;

class DummyFlowBlock {
    constructor(type, label) {
        this.type = type;
        this.label = label;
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
        this.macroFunc = fn;
    }
    setCapability(name, value = true) {
        if (!this.capabilities) {
            this.capabilities = Object.create(null);
        }
        this.capabilities[name] = !!value;
    }
    hasCapability(name) {
        return Object.prototype.hasOwnProperty.call(this.capabilities || {}, name)
            ? !!this.capabilities[name]
            : false;
    }
}

class DummyStackClampBlock extends DummyFlowBlock {
    constructor(type) {
        super(type, type);
    }
}

class DummyValueBlock extends DummyFlowBlock {
    constructor(type, label) {
        super(type, label);
    }
}

global.FlowBlock = DummyFlowBlock;
global.StackClampBlock = DummyStackClampBlock;
global.ValueBlock = DummyValueBlock;

global.last = arr => (arr && arr.length ? arr[arr.length - 1] : undefined);

// Mock widget classes
global.MeterWidget = jest.fn();
global.MeterWidget.dependencies = ["widgets/meterwidget"];
global.Oscilloscope = jest.fn();
global.Oscilloscope.dependencies = ["widgets/oscilloscope"];
global.ModeWidget = jest.fn();
global.ModeWidget.dependencies = ["widgets/modewidget"];
global.ChordBuilderWidget = jest.fn();
global.ChordBuilderWidget.dependencies = ["widgets/ChordBuilderAudio", "widgets/chordbuilder"];
global.StatusMatrix = jest.fn(() => ({ init: jest.fn() }));
global.Tempo = jest.fn(() => ({ BPMBlocks: [], BPMs: [], init: jest.fn() }));
global.Tempo.dependencies = [
    "widgets/TempoWindow",
    "widgets/TempoRows",
    "widgets/TempoKeyboard",
    "widgets/TempoTap",
    "widgets/TempoControls",
    "widgets/TempoMetronome",
    "widgets/TempoSave",
    "widgets/tempo"
];
global.TimbreWidget = jest.fn(() => ({
    instrumentName: "testInstrument",
    blockNo: null,
    env: [],
    ENVs: [],
    fil: [],
    filterParams: [],
    osc: [],
    oscParams: [],
    tremoloEffect: [],
    tremoloParams: [],
    vibratoEffect: [],
    vibratoParams: [],
    chorusEffect: [],
    chorusParams: [],
    phaserEffect: [],
    phaserParams: [],
    distortionEffect: [],
    distortionParams: [],
    AMSynthesizer: [],
    AMSynthParams: [],
    FMSynthesizer: [],
    FMSynthParams: [],
    duoSynthesizer: [],
    duoSynthParams: [],
    notesToPlay: [],
    synthVals: {
        oscillator: { source: "sine" },
        envelope: {}
    },
    init: jest.fn()
}));
global.TimbreWidget.dependencies = [
    "widgets/TimbreState",
    "widgets/TimbrePanels",
    "widgets/TimbreAudio",
    "widgets/TimbreBlocks",
    "widgets/timbre"
];
global.SampleWidget = jest.fn(() => ({ init: jest.fn() }));
global.SampleWidget.dependencies = [
    "widgets/tuner",
    "widgets/SamplerBlocks",
    "widgets/SamplerPlayback",
    "widgets/SamplerPitch",
    "widgets/SamplerFiles",
    "widgets/SamplerUI",
    "widgets/SamplerPieMenu",
    "widgets/SamplerCanvas",
    "widgets/SamplerTuner",
    "widgets/sampler"
];
global.AIDebuggerWidget = jest.fn(() => ({ init: jest.fn() }));
global.AIDebuggerWidget.dependencies = ["widgets/aidebugger"];
global.TemperamentWidget = jest.fn(() => ({
    inTemperament: null,
    scale: null,
    init: jest.fn()
}));
global.TemperamentWidget.dependencies = ["widgets/TemperamentUI", "widgets/temperament"];

global.MusicKeyboard = jest.fn();
global.MusicKeyboard.dependencies = [
    "widgets/MusicKeyboardEditing",
    "widgets/MusicKeyboardRendering",
    "widgets/MusicKeyboardPlayback",
    "widgets/MusicKeyboardInput",
    "widgets/musickeyboard"
];
global.PhraseMaker = jest.fn();
global.PhraseMaker.dependencies = [
    "widgets/PhraseMakerUtils",
    "widgets/PhraseMakerGrid",
    "widgets/PhraseMakerUI",
    "widgets/PhraseMakerAudio",
    "widgets/phrasemaker"
];
global.Arpeggio = jest.fn();
global.Arpeggio.dependencies = ["widgets/arpeggio"];
global.PitchDrumMatrix = jest.fn();
global.PitchDrumMatrix.dependencies = [
    "widgets/PitchDrumMatrixWindow",
    "widgets/PitchDrumMatrixGrid",
    "widgets/PitchDrumMatrixBlocks",
    "widgets/PitchDrumMatrixCells",
    "widgets/PitchDrumMatrixPlayback",
    "widgets/PitchDrumMatrixSave",
    "widgets/pitchdrummatrix"
];
global.PitchSlider = jest.fn();
global.PitchSlider.dependencies = ["widgets/pitchslider"];
global.PitchStaircase = jest.fn();
global.PitchStaircase.dependencies = [
    "widgets/PitchStaircaseTimers",
    "widgets/PitchStaircaseLayout",
    "widgets/PitchStaircaseSteps",
    "widgets/PitchStaircasePlayback",
    "widgets/PitchStaircaseSave",
    "widgets/PitchStaircaseWindow",
    "widgets/pitchstaircase"
];
global.RhythmRuler = jest.fn();
global.RhythmRuler.dependencies = [
    "widgets/RhythmRulerLayout",
    "widgets/RhythmRulerHistory",
    "widgets/RhythmRulerEditing",
    "widgets/RhythmRulerPlayback",
    "widgets/RhythmRulerSave",
    "widgets/RhythmRulerCircular",
    "widgets/rhythmruler"
];
global.ReflectionMatrix = jest.fn(() => ({ init: jest.fn() }));
global.ReflectionMatrix.dependencies = ["widgets/reflection"];
global.LegoWidget = jest.fn();
global.LegoWidget.dependencies = [
    "widgets/LegoBricksRows",
    "widgets/LegoBricksLayout",
    "widgets/LegoBricksExport",
    "widgets/LegoBricksMedia",
    "widgets/LegoBricksEyeDropper",
    "widgets/LegoBricksColor",
    "widgets/LegoBricksPlayback",
    "widgets/LegoBricksVisualization",
    "widgets/legobricks"
];
global.AIWidget = jest.fn(() => ({ init: jest.fn() }));
global.AIWidget.dependencies = ["widgets/aiwidget"];

global.platformColor = jest.fn();
global.docById = jest.fn();
global.docBySelector = jest.fn();
global.MATRIXSOLFEHEIGHT = 10;
global.MATRIXSOLFEWIDTH = 10;
global.toFraction = jest.fn();
global.Singer = jest.fn();
global.SOLFEGECONVERSIONTABLE = {};
global.slicePath = jest.fn();
global.wheelnav = jest.fn();
global.delayExecution = jest.fn();
global.getDrumName = jest.fn();
global.getDrumIcon = jest.fn();
global.noteIsSolfege = jest.fn();
global.isCustomTemperament = jest.fn();
global.i18nSolfege = jest.fn();
global.getNote = jest.fn();
global.DEFAULTDRUM = "drum";
global.DRUMS = [];
global.SHARP = "#";
global.FLAT = "b";
global.PREVIEWVOLUME = 0.5;
global.DEFAULTVOLUME = 0.8;
global.noteToFrequency = jest.fn();
global.LCD = jest.fn();
global.calcNoteValueToDisplay = jest.fn();
global.NOTESYMBOLS = [];
global.EIGHTHNOTEWIDTH = 20;
global.getTemperament = jest.fn();

global.instrumentsEffects = {};
global.instrumentsFilters = {};

const createMockActivity = () => {
    const turtleStore = {};
    return {
        blockTypes: [],
        blockInstances: {},
        turtles: {
            ithTurtle: jest.fn(t => {
                if (!turtleStore[t]) {
                    turtleStore[t] = {
                        singer: {
                            attack: [],
                            decay: [],
                            sustain: [],
                            release: [],
                            instrumentNames: []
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

const createMockLogo = () => {
    return {
        inTimbre: false,
        insideMeterWidget: false,
        inOscilloscope: false,
        insideModeWidget: false,
        inTempo: false,
        inSample: false,
        insideTemperament: false,
        tempo: null,
        timbre: null,
        sample: null,
        aiDebugger: null,
        temperament: null,
        meterWidget: null,
        modeWidget: null,
        Oscilloscope: null,
        oscilloscopeTurtles: [],
        synth: {
            createSynth: jest.fn(),
            startingPitch: null
        },
        setDispatchBlock: jest.fn(),
        setTurtleListener: jest.fn(),
        runFromBlockNow: jest.fn()
    };
};

const { setupWidgetBlocks } = require("../WidgetBlocks");

describe("setupWidgetBlocks", () => {
    let activity;
    let logo;

    beforeEach(() => {
        activity = createMockActivity();
        logo = createMockLogo();
        global.SampleWidget.mockClear();
        global.AIDebuggerWidget.mockClear();
        global.instrumentsEffects[0] = {};
        global.instrumentsFilters[0] = {};
        setupWidgetBlocks(activity);
    });

    const getBlock = type => activity.blockInstances[type];

    describe("nested widget collection", () => {
        let listeners;
        const enter = (type, blk, args = ["child"], turtle = 0) => {
            const result = getBlock(type).flow(args, logo, turtle, blk);
            if (result?.[2] === true) getBlock(type).flow(args, logo, turtle, blk);
            return logo.setTurtleListener.mock.calls.at(-1)[1];
        };

        beforeEach(() => {
            listeners = {};
            logo.setTurtleListener.mockImplementation((turtle, name, listener) => {
                listeners[name] = listener;
            });
        });

        it("collects 90, 100, and 120 BPM across nested Tempo completion", () => {
            const record = bpm => {
                if (logo.inTempo) logo.tempo.BPMs.push(bpm);
            };
            const outer = enter("tempo", 10);
            record(90);
            const inner = enter("tempo", 20);
            record(100);
            listeners[inner]();
            record(120);
            expect(logo.inTempo).toBe(true);
            expect(logo.tempo.init).not.toHaveBeenCalled();
            listeners[outer]();
            listeners[outer]();
            expect(logo.tempo.BPMs).toEqual([90, 100, 120]);
            expect(logo.tempo.init).toHaveBeenCalledTimes(1);
            expect(logo.inTempo).toBe(false);
            const single = enter("tempo", 10);
            record(80);
            listeners[single]();
            expect(logo.tempo.BPMs).toEqual([80]);
            expect(logo.inTempo).toBe(false);
        });

        it("pairs recursive Tempo activations with actual Logo signal dispatch", () => {
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.backward = [];
            tur.queue = [{ blk: 99 }];
            tur.endOfClampSignals = {};
            logo.turtles = activity.turtles;
            logo.blockList = { 10: { connections: [null, null, 99] } };
            logo.deps = { utils: { last: a => a.at(-1) } };
            logo.stage = { dispatchEvent: name => listeners[name]() };
            logo.setDispatchBlock = Logo.prototype.setDispatchBlock.bind(logo);
            enter("tempo", 10);
            logo.tempo.BPMs.push(90);
            tur.queue.push({ blk: 99 });
            enter("tempo", 10);
            const names = Object.keys(listeners);
            expect(names).toHaveLength(2);
            logo.tempo.BPMs.push(100);
            tur.queue.pop();
            Logo.prototype.dispatchClampSignals.call(logo, tur, 99);
            expect(logo.inTempo).toBe(true);
            logo.tempo.BPMs.push(120);
            tur.queue.pop();
            Logo.prototype.dispatchClampSignals.call(logo, tur, 99);
            expect(logo.inTempo).toBe(false);
            expect(logo.tempo.BPMs).toEqual([90, 100, 120]);
            expect(logo.tempo.init).toHaveBeenCalledTimes(1);
        });

        it("bounds retained listeners when a live outer Tempo repeatedly recurses", () => {
            const outer = enter("tempo", 10);
            const firstInner = enter("tempo", 10);
            const deeper = enter("tempo", 10);
            expect(new Set([outer, firstInner, deeper]).size).toBe(3);
            listeners[firstInner]();
            const reused = enter("tempo", 10);
            expect(reused).toBe(firstInner);
            listeners[reused]();
            listeners[deeper]();
            for (let i = 0; i < 100; i++) {
                const inner = enter("tempo", 10);
                listeners[inner]();
            }
            expect(Object.keys(listeners)).toHaveLength(3);
            expect(logo.inTempo).toBe(true);
            listeners[outer]();
            expect(logo.tempo.init).toHaveBeenCalledTimes(1);
        });

        it.each([
            [1, 2, 0],
            [0, 2, 1],
            [2, 1, 0]
        ])("restores only live Timbre scopes for completion order %j", (...order) => {
            global.instrumentsEffects[1] = {};
            global.instrumentsFilters[1] = {};
            const names = [];
            const timbres = [];
            ["piano", "flute", "violin"].forEach((instrument, i) => {
                names.push(enter("timbre", 10 + i, [instrument, "child"], i === 2 ? 1 : 0));
                timbres.push(logo.timbre);
            });
            const active = new Set([0, 1, 2]);
            const envelopes = [[], [], []];
            order.forEach(i => {
                listeners[names[i]]();
                active.delete(i);
                if (active.size) {
                    const current = Array.from(active).at(-1);
                    expect(logo.timbre).toBe(timbres[current]);
                    logo.timbre.env.push("after " + i);
                    envelopes[current].push("after " + i);
                }
                expect(logo.inTimbre).toBe(active.size > 0);
            });
            timbres.forEach(timbre => expect(timbre.init).toHaveBeenCalledTimes(1));
            timbres.forEach((timbre, i) => expect(timbre.env).toEqual(envelopes[i]));
        });

        it("ignores completions from a replaced run", () => {
            logo.runGeneration = 1;
            const outer = enter("tempo", 10);
            const oldListener = listeners[outer];
            logo.runGeneration = 2;
            logo.inTempo = false;
            const current = enter("tempo", 10);
            logo.tempo.BPMs.push(120);
            oldListener();
            expect(logo.inTempo).toBe(true);
            expect(logo.tempo.init).not.toHaveBeenCalled();
            listeners[current]();
            expect(logo.tempo.BPMs).toEqual([120]);
        });

        it("does not orphan an outer Mode scope when an older window clears its flag", () => {
            const outer = enter("modewidget", 10);
            logo.insideModeWidget = false;
            const inner = enter("modewidget", 20);
            listeners[inner]();
            expect(logo.insideModeWidget).toBe(true);
            listeners[outer]();
            expect(logo.insideModeWidget).toBe(false);
            expect(logo.modeWidget).toBeTruthy();
        });

        it("keeps collection active when another turtle completes first", () => {
            const outer = enter("tempo", 10);
            const other = enter("tempo", 20, ["child"], 1);
            expect(logo.inTempoTurtles).toEqual(new Set([0, 1]));
            listeners[outer]();
            expect(logo.inTempo).toBe(true);
            expect(logo.inTempoTurtles).toEqual(new Set([1]));
            expect(logo.tempo.init).not.toHaveBeenCalled();
            listeners[other]();
            expect(logo.inTempo).toBe(false);
            expect(logo.inTempoTurtles.size).toBe(0);
            expect(logo.tempo.init).toHaveBeenCalledTimes(1);
        });

        it("releases a Tempo scope when no completion block is connected", () => {
            getBlock("tempo").flow(["first"], logo, 0, 10);
            logo.turtles = activity.turtles;
            logo.blockList = { 10: { connections: [null, 99, null] } };
            logo.deps = { utils: { last: connections => connections.at(-1) } };
            logo.setDispatchBlock = Logo.prototype.setDispatchBlock.bind(logo);
            const tur = activity.turtles.ithTurtle(0);
            tur.singer.backward = [];
            tur.singer.inDuplicate = true;
            tur.endOfClampSignals = {};
            logo.setTurtleListener.mockClear();
            const result = getBlock("tempo").flow(["first"], logo, 0, 10);
            expect(result).toEqual(["first", 1]);
            expect(logo.inTempo).toBe(false);
            expect(logo.inTempoTurtles.size).toBe(0);
            expect(tur.endOfClampSignals).toEqual({});
            expect(logo.setTurtleListener).not.toHaveBeenCalled();
            tur.singer.inDuplicate = false;
            logo.blockList[20] = { connections: [null, 99, 100] };
            tur.queue = [{ blk: 100 }];
            const second = enter("tempo", 20);
            listeners[second]();
            expect(logo.tempo.init).toHaveBeenCalledTimes(1);
        });

        it("does not retain a non-Tempo scope without a completion block", () => {
            getBlock("pitchslider").flow(["first"], logo, 0, 10);
            logo.pitchSlider.init = jest.fn();
            logo.setDispatchBlock.mockReturnValue(false);
            logo.setTurtleListener.mockClear();
            getBlock("pitchslider").flow(["first"], logo, 0, 10);
            expect(logo.inPitchSlider).toBe(false);
            expect(logo.setTurtleListener).not.toHaveBeenCalled();
            logo.setDispatchBlock.mockReturnValue(undefined);
            const listener = enter("pitchslider", 20);
            listeners[listener]();
            expect(logo.pitchSlider.init).toHaveBeenCalledTimes(1);
        });

        it("restores the active Timbre when a nested clamp has no completion block", () => {
            const outer = enter("timbre", 10, ["piano", "child"]);
            const outerTimbre = logo.timbre;
            logo.setDispatchBlock.mockReturnValue(false);
            logo.setTurtleListener.mockClear();
            getBlock("timbre").flow(["flute", "child"], logo, 0, 20);
            expect(logo.timbre).toBe(outerTimbre);
            expect(logo.inTimbre).toBe(true);
            expect(logo.setTurtleListener).not.toHaveBeenCalled();
            listeners[outer]();
            expect(logo.inTimbre).toBe(false);
        });

        it("keeps nested Timbre instruments and parameter references separate", () => {
            const outer = enter("timbre", 10, ["piano", "child"]);
            const piano = logo.timbre;
            piano.env.push("outerEnvelope");
            const inner = enter("timbre", 20, ["flute", "child"]);
            const flute = logo.timbre;
            flute.env.push("innerEnvelope");
            listeners[inner]();
            expect(logo.timbre).toBe(piano);
            expect(logo.inTimbre).toBe(true);
            piano.env.push("laterOuterEnvelope");
            listeners[outer]();
            expect(piano.instrumentName).toBe("piano");
            expect(piano.blockNo).toBe(10);
            expect(piano.env).toEqual(["outerEnvelope", "laterOuterEnvelope"]);
            expect(flute.instrumentName).toBe("flute");
            expect(flute.blockNo).toBe(20);
            expect(flute.env).toEqual(["innerEnvelope"]);
            expect(piano.init).toHaveBeenCalledTimes(1);
            expect(flute.init).toHaveBeenCalledTimes(1);
            expect(logo.inTimbre).toBe(false);
        });

        it("opens one PitchDrumMatrix window owned by the outer block", () => {
            const pdm = {
                clearBlocks: jest.fn(),
                hasPitchRows: () => true,
                init: jest.fn(),
                makeClickable: jest.fn()
            };
            logo.pitchDrumMatrix = pdm;
            const outer = enter("pitchdrummatrix", 10);
            pdm.rowLabels.push("do");
            pdm.drums.push("kick");
            const inner = enter("pitchdrummatrix", 20);
            listeners[inner]();
            expect(logo.inPitchDrumMatrix).toBe(true);
            expect(pdm.init).not.toHaveBeenCalled();
            pdm.rowLabels.push("re");
            listeners[outer]();
            expect(pdm.blockNo).toBe(10);
            expect(pdm.rowLabels).toEqual(["do", "re"]);
            expect(pdm.init).toHaveBeenCalledTimes(1);
        });

        it.each([
            ["sampler", "inSample", "sample"],
            ["pitchslider", "inPitchSlider", "pitchSlider"],
            ["pitchstaircase", "inPitchStaircase", "pitchStaircase"],
            ["reflection", "inReflectionMatrix", "reflection"],
            ["rhythmruler2", "inRhythmRuler", "rhythmRuler"]
        ])("keeps %s active until the last scope finishes", (type, flag, key) => {
            logo[key] = { init: jest.fn() };
            const outer = enter(type, 10);
            const inner = enter(type, 20);
            listeners[inner]();
            expect(logo[flag]).toBe(true);
            expect(logo[key].init).not.toHaveBeenCalled();
            listeners[outer]();
            expect(logo[flag]).toBe(false);
            expect(logo[key].init).toHaveBeenCalledTimes(1);
        });
    });

    describe("Block Registration", () => {
        it("registers widget blocks", () => {
            expect(Object.keys(activity.blockInstances).length).toBeGreaterThan(0);
            expect(getBlock("envelope")).toBeDefined();
            expect(getBlock("filter")).toBeDefined();
            expect(getBlock("timbre")).toBeDefined();
            expect(getBlock("tempo")).toBeDefined();
            expect(getBlock("meterwidget")).toBeDefined();
            expect(getBlock("chordbuilder")).toBeDefined();
            expect(activity.blockTypes).toEqual([
                "aidebugger",
                "envelope",
                "filter",
                "reflection",
                "aimusic",
                "legobricks",
                "timbre",
                "temperament",
                "modewidget",
                "chordbuilder",
                "meterwidget",
                "tempo",
                "sampler",
                "oscilloscope",
                "pitchdrummatrix",
                "arpeggiomatrix",
                "pitchstaircase",
                "pitchslider",
                "chromatic",
                "musickeyboard2",
                "musickeyboard",
                "rhythmruler3",
                "rhythmruler2",
                "matrixgmajor",
                "matrixcmajor",
                "matrix",
                "status"
            ]);
        });
    });

    describe("EnvelopeBlock", () => {
        it("pushes ADSR values to singer", () => {
            const envelope = getBlock("envelope");
            const turtle = 0;
            const tur = activity.turtles.ithTurtle(turtle);
            envelope.flow([50, 60, 70, 80], logo, turtle, "envBlk");
            expect(tur.singer.attack).toContain(0.5);
            expect(tur.singer.decay).toContain(0.6);
            expect(tur.singer.sustain).toContain(0.7);
            expect(tur.singer.release).toContain(0.8);
        });

        it("shows error for attack out of range", () => {
            const envelope = getBlock("envelope");
            envelope.flow([150, 50, 50, 50], logo, 0, "envBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith("Attack value should be from 0 to 100.");
        });

        it("shows error for decay out of range", () => {
            const envelope = getBlock("envelope");
            envelope.flow([50, -10, 50, 50], logo, 0, "envBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith("Decay value should be from 0 to 100.");
        });

        it("shows error for sustain out of range", () => {
            const envelope = getBlock("envelope");
            envelope.flow([50, 50, 150, 50], logo, 0, "envBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Sustain value should be from 0 to 100."
            );
        });

        it("shows error for release out of range", () => {
            const envelope = getBlock("envelope");
            envelope.flow([50, 50, 50, -5], logo, 0, "envBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith("Release value should be from 0-100.");
        });
    });

    describe("FilterBlock", () => {
        it("shows error for invalid rolloff", () => {
            const filter = getBlock("filter");
            filter.flow(["highpass", -10, 400], logo, 0, "filterBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Rolloff value should be either -12, -24, -48, or -96 decibels/octave."
            );
        });

        it("accepts valid rolloff value -12", () => {
            const filter = getBlock("filter");
            activity.errorMsg.mockClear();
            filter.flow(["highpass", -12, 400], logo, 0, "filterBlk");
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("accepts valid rolloff value -24", () => {
            const filter = getBlock("filter");
            activity.errorMsg.mockClear();
            filter.flow(["lowpass", -24, 800], logo, 0, "filterBlk");
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });
    });
    describe("TimbreBlock", () => {
        it("initializes with string instrument name", () => {
            const timbre = getBlock("timbre");
            // First call: returns interruption while loading widget
            const interruption = timbre.flow(
                ["customInstrument", "childBlk"],
                logo,
                0,
                "timbreBlk"
            );
            expect(interruption).toEqual([null, 0, true]);
            expect(logo.runFromBlockNow).toHaveBeenCalled();

            // Second call: widget is loaded, so it proceeds
            const result = timbre.flow(["customInstrument", "childBlk"], logo, 0, "timbreBlk");
            expect(logo.inTimbre).toBe(true);
            expect(logo.timbre.instrumentName).toBe("customInstrument");
            expect(result).toEqual(["childBlk", 1]);
        });

        it("uses default voice and shows error for non-string", () => {
            const timbre = getBlock("timbre");
            // First call: interruption
            timbre.flow([123, "childBlk"], logo, 0, "timbreBlk");

            // Second call: actual logic
            timbre.flow([123, "childBlk"], logo, 0, "timbreBlk");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input error", "timbreBlk");
            expect(logo.timbre.instrumentName).toBe(global.DEFAULTVOICE);
        });
    });

    describe("TempoBlock", () => {
        it("initializes tempo widget and returns child block", () => {
            const tempo = getBlock("tempo");
            // First call: interruption
            tempo.flow(["childBlk"], logo, 0, "tempoBlk");

            // Second call: proceeds
            const result = tempo.flow(["childBlk"], logo, 0, "tempoBlk");
            expect(logo.inTempo).toBe(true);
            expect(logo.tempo).toBeDefined();
            expect(result).toEqual(["childBlk", 1]);
        });

        it("sets dispatch block and turtle listener", () => {
            const tempo = getBlock("tempo");
            // First call: interruption
            tempo.flow(["childBlk"], logo, 0, "tempoBlk");

            // Second call: proceeds
            tempo.flow(["childBlk"], logo, 0, "tempoBlk");
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "tempoBlk",
                0,
                "_tempo_0_tempoBlk",
                true
            );
            expect(logo.setTurtleListener).toHaveBeenCalled();
        });

        it("preserves both nested clamp listeners through listener replacement", () => {
            const tempo = getBlock("tempo");
            const turtle = activity.turtles.ithTurtle(0);
            const stageListeners = {};
            turtle.listeners = {};
            activity.stage = {
                addEventListener: jest.fn((name, listener) => {
                    stageListeners[name] = listener;
                }),
                removeEventListener: jest.fn()
            };
            logo.setTurtleListener.mockImplementation((turtleId, name, listener) => {
                const activeTurtle = activity.turtles.ithTurtle(turtleId);
                if (name in activeTurtle.listeners) {
                    activity.stage.removeEventListener(name, activeTurtle.listeners[name], false);
                }
                activeTurtle.listeners[name] = listener;
                activity.stage.addEventListener(name, listener, false);
            });

            // The first call loads the widget; the replay registers the outer listener.
            tempo.flow(["outerChild"], logo, 0, "outerTempo");
            tempo.flow(["outerChild"], logo, 0, "outerTempo");
            tempo.flow(["innerChild"], logo, 0, "innerTempo");

            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "outerTempo",
                0,
                "_tempo_0_outerTempo",
                true
            );
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "innerTempo",
                0,
                "_tempo_0_innerTempo",
                true
            );
            expect(stageListeners._tempo_0_outerTempo).toEqual(expect.any(Function));
            expect(stageListeners._tempo_0_innerTempo).toEqual(expect.any(Function));
            expect(activity.stage.removeEventListener).not.toHaveBeenCalled();

            stageListeners._tempo_0_innerTempo();
            expect(logo.inTempo).toBe(true);
            expect(logo.tempo.init).not.toHaveBeenCalled();
            stageListeners._tempo_0_outerTempo();
            expect(logo.inTempo).toBe(false);
            expect(logo.tempo.init).toHaveBeenCalledTimes(1);
        });

        it("starts each run with no recorded turtles", () => {
            const tempo = getBlock("tempo");
            tempo.flow(["childBlk"], logo, 0, "tempoBlk");
            logo.tempo.BPMTurtles = [3, 4];

            tempo.flow(["childBlk"], logo, 0, "tempoBlk");

            expect(logo.tempo.BPMTurtles).toEqual([]);
            expect(logo.tempo.BPMBlocks).toEqual([]);
            expect(logo.tempo.BPMs).toEqual([]);
        });

        it("stops recording BPM blocks once the widget opens", () => {
            const tempo = getBlock("tempo");
            tempo.flow(["childBlk"], logo, 0, "tempoBlk");
            tempo.flow(["childBlk"], logo, 0, "tempoBlk");
            expect(logo.inTempo).toBe(true);

            const listener = logo.setTurtleListener.mock.calls[0][2];
            listener();

            expect(logo.tempo.init).toHaveBeenCalledWith(activity);
            // A BPM block after the Tempo block must not add a row to the widget.
            expect(logo.inTempo).toBe(false);
        });
    });

    describe("PitchDrumMatrixBlock", () => {
        const runBlock = pitchDrumMatrix => {
            logo.pitchDrumMatrix = pitchDrumMatrix;
            getBlock("pitchdrummatrix").flow(["childBlk"], logo, 0, "pdmBlk");
            return logo.setTurtleListener.mock.calls[0][2];
        };
        const widget = (rowLabels, drums) => ({
            rowLabels,
            rowArgs: [],
            drums,
            rowBlocks: [],
            clearBlocks: jest.fn(),
            addRowBlock(blk) {
                this.rowBlocks.push(blk);
            },
            hasPitchRows() {
                return this.rowBlocks.length > 0;
            },
            init: jest.fn(),
            makeClickable: jest.fn()
        });

        it("records the pitches and drums inside the block", () => {
            runBlock(widget([], []));

            expect(logo.inPitchDrumMatrix).toBe(true);
            // So the selected cells are saved on this block.
            expect(logo.pitchDrumMatrix.blockNo).toBe("pdmBlk");
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "pdmBlk",
                0,
                "_pitchdrummatrix_0_pdmBlk",
                true
            );
        });

        it("stops recording once the block has run, so later notes play", () => {
            const pdm = widget([], []);
            const listener = runBlock(pdm);
            pdm.rowLabels.push("sol");
            pdm.addRowBlock("solBlk");
            pdm.drums.push("kick drum");

            listener();

            expect(logo.inPitchDrumMatrix).toBe(false);
            expect(pdm.init).toHaveBeenCalledWith(activity);
            expect(pdm.makeClickable).toHaveBeenCalled();
        });

        it("stops recording when the block has no pitch or no drum too", () => {
            const pdm = widget([], []);
            const listener = runBlock(pdm);

            listener();

            expect(logo.inPitchDrumMatrix).toBe(false);
            expect(pdm.init).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You must have at least one pitch block and one drum block in the matrix.",
                "pdmBlk"
            );
        });

        it("says there is no pitch block when the block only has rests", () => {
            const pdm = widget([], []);
            const listener = runBlock(pdm);
            // A rest is a label, but not a row.
            pdm.rowLabels.push("rest");
            pdm.drums.push("kick drum");

            listener();

            expect(pdm.init).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "You must have at least one pitch block and one drum block in the matrix.",
                "pdmBlk"
            );
        });
    });

    describe("MeterWidgetBlock", () => {
        it("sets insideMeterWidget and returns child block", () => {
            const meterWidget = getBlock("meterwidget");
            const result = meterWidget.flow(["childBlk"], logo, 0, "meterBlk");
            expect(logo.insideMeterWidget).toBe(true);
            expect(result).toEqual(["childBlk", 1]);
        });

        it("sets dispatch block and listener", () => {
            const meterWidget = getBlock("meterwidget");
            meterWidget.flow(["childBlk"], logo, 0, "meterBlk");
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "meterBlk",
                0,
                "_meterwidget_0_meterBlk",
                true
            );
            expect(logo.setTurtleListener).toHaveBeenCalled();
        });

        // Meter 3 beats with the beat value 1 / 4, or as one number block.
        const openMeterWidget = beatValueBlocks => {
            activity.blocks.blockList = {
                1: { name: "meter", connections: [null, 2, 3] },
                2: { name: "number", value: 3 },
                ...beatValueBlocks
            };
            global.MeterWidget.mockClear();
            getBlock("meterwidget").flow(["childBlk"], logo, 0, "meterBlk");
            logo._meterBlock = 1;
            logo.setTurtleListener.mock.calls[0][2]();
        };

        it("opens the widget for a beat value of 1 / 4", () => {
            openMeterWidget({
                3: { name: "divide", value: 0.25, connections: [1, 4, 5] },
                4: { name: "number", value: 1 },
                5: { name: "number", value: 4 }
            });

            expect(global.MeterWidget).toHaveBeenCalledTimes(1);
        });

        it("opens the widget for a beat value given as one number", () => {
            openMeterWidget({ 3: { name: "number", value: 0.25, connections: [1] } });

            expect(global.MeterWidget).toHaveBeenCalledTimes(1);
            expect(logo.insideMeterWidget).toBe(false);
        });

        it("opens the widget for a beat value of 0 + 0.25", () => {
            openMeterWidget({
                3: { name: "plus", value: 0.25, connections: [1, 4, 5] },
                4: { name: "number", value: 0 },
                5: { name: "number", value: 0.25 }
            });

            expect(global.MeterWidget).toHaveBeenCalledTimes(1);
        });

        it.each([
            ["is 0", { 3: { name: "number", value: 0, connections: [1] } }],
            [
                "is 1 - 1",
                {
                    3: { name: "minus", value: 0, connections: [1, 4, 5] },
                    4: { name: "number", value: 1 },
                    5: { name: "number", value: 1 }
                }
            ],
            [
                "is 0 / 4",
                {
                    3: { name: "divide", value: 0 / 4, connections: [1, 4, 5] },
                    4: { name: "number", value: 0 },
                    5: { name: "number", value: 4 }
                }
            ],
            [
                "is -1 / 4",
                {
                    3: { name: "divide", value: -1 / 4, connections: [1, 4, 5] },
                    4: { name: "number", value: -1 },
                    5: { name: "number", value: 4 }
                }
            ],
            [
                "is 1 / -4",
                {
                    3: { name: "divide", value: 1 / -4, connections: [1, 4, 5] },
                    4: { name: "number", value: 1 },
                    5: { name: "number", value: -4 }
                }
            ],
            [
                "has no denominator",
                {
                    3: { name: "divide", value: 0, connections: [1, 4, null] },
                    4: { name: "number", value: 1 }
                }
            ],
            ["is missing", {}]
        ])("does not open the widget when the beat value %s", (_label, beatValueBlocks) => {
            openMeterWidget(beatValueBlocks);

            expect(global.MeterWidget).not.toHaveBeenCalled();
            expect(logo.insideMeterWidget).toBe(false);
        });
    });

    describe("ModeWidgetBlock", () => {
        it("sets insideModeWidget and returns child block", () => {
            const modeWidget = getBlock("modewidget");
            const result = modeWidget.flow(["childBlk"], logo, 0, "modeBlk");
            expect(logo.insideModeWidget).toBe(true);
            expect(result).toEqual(["childBlk", 1]);
        });
    });

    describe("ChordBuilderBlock", () => {
        it("sets insideChordBuilder and returns child block", () => {
            const chordBuilder = getBlock("chordbuilder");
            const result = chordBuilder.flow(["childBlk"], logo, 0, "chordBlk");
            expect(logo.insideChordBuilder).toBe(true);
            expect(result).toEqual(["childBlk", 1]);
        });

        it("shows existing widget window if widget already exists", () => {
            const chordBuilder = getBlock("chordbuilder");
            chordBuilder.flow(["childBlk"], logo, 0, "chordBlk");

            const showMock = jest.fn();
            logo.chordBuilderWidget = { widgetWindow: { show: showMock } };
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();
            expect(showMock).toHaveBeenCalled();
            expect(logo.insideChordBuilder).toBe(false);
        });

        it("does not trigger second load and resets flag if widget is loading", () => {
            const chordBuilder = getBlock("chordbuilder");
            chordBuilder.flow(["childBlk"], logo, 0, "chordBlk");

            logo.chordBuilderWidget = "loading";
            const listener = logo.setTurtleListener.mock.calls[0][2];
            global.ChordBuilderWidget.mockClear();

            listener();
            expect(global.ChordBuilderWidget).not.toHaveBeenCalled();
            expect(logo.insideChordBuilder).toBe(false);
        });

        it("clears loading placeholder and resets insideChordBuilder if widget construction fails", () => {
            const chordBuilder = getBlock("chordbuilder");
            chordBuilder.flow(["childBlk"], logo, 0, "chordBlk");

            const listener = logo.setTurtleListener.mock.calls[0][2];
            global.ChordBuilderWidget.mockImplementationOnce(() => {
                throw new Error("Load failed");
            });

            listener();
            expect(logo.chordBuilderWidget).toBeNull();
            expect(logo.insideChordBuilder).toBe(false);
        });
    });

    describe("OscilloscopeWidgetBlock", () => {
        it("sets inOscilloscope and returns child block", () => {
            const oscilloscope = getBlock("oscilloscope");
            const result = oscilloscope.flow(["childBlk"], logo, 0, "oscBlk");
            expect(logo.inOscilloscope).toBe(true);
            expect(result).toEqual(["childBlk", 1]);
        });
    });

    describe("SamplerBlock", () => {
        it("lazy-loads sample widget and returns child block on replay", () => {
            const sampler = getBlock("sampler");

            const interruption = sampler.flow(["childBlk"], logo, 0, "samplerBlk", "received");
            expect(interruption).toEqual([null, 0, true]);
            expect(global.SampleWidget).toHaveBeenCalledTimes(1);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(
                logo,
                0,
                "samplerBlk",
                true,
                "received"
            );

            const result = sampler.flow(["childBlk"], logo, 0, "samplerBlk");
            expect(logo.inSample).toBe(true);
            expect(logo.sample).toBeDefined();
            expect(result).toEqual(["childBlk", 1]);
        });

        it("lazy-loads sample widget when logo.sample is undefined", () => {
            const sampler = getBlock("sampler");
            delete logo.sample;

            const result = sampler.flow(["childBlk"], logo, 0, "samplerBlk", "received");

            expect(result).toEqual([null, 0, true]);
            expect(global.SampleWidget).toHaveBeenCalledTimes(1);
            expect(logo.sample).toBeDefined();
        });

        it("stops collecting the timbre once the sampler opens", () => {
            const sampler = getBlock("sampler");
            sampler.flow(["childBlk"], logo, 0, "samplerBlk");
            sampler.flow(["childBlk"], logo, 0, "samplerBlk");
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();

            expect(logo.sample.init).toHaveBeenCalled();
            expect(logo.inSample).toBe(false);
        });
    });

    describe("AIDebuggerBlock", () => {
        it("uses its own widget instance instead of sampler state", () => {
            const sampler = getBlock("sampler");
            const aiDebugger = getBlock("aidebugger");

            sampler.flow(["childBlk"], logo, 0, "samplerBlk");
            sampler.flow(["childBlk"], logo, 0, "samplerBlk");
            aiDebugger.flow(["childBlk"], logo, 0, "debuggerBlk");
            aiDebugger.flow(["childBlk"], logo, 0, "debuggerBlk");

            expect(global.SampleWidget).toHaveBeenCalledTimes(1);
            expect(global.AIDebuggerWidget).toHaveBeenCalledTimes(1);
            expect(logo.sample).toBeDefined();
            expect(logo.aiDebugger).toBeDefined();
            expect(logo.sample).not.toBe(logo.aiDebugger);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "debuggerBlk",
                0,
                "_aidebugger_0_debuggerBlk"
            );
        });

        it("does not depend on sampler state being initialized", () => {
            const aiDebugger = getBlock("aidebugger");

            const interruption = aiDebugger.flow(["childBlk"], logo, 0, "debuggerBlk", "received");
            expect(interruption).toEqual([null, 0, true]);
            expect(global.AIDebuggerWidget).toHaveBeenCalledTimes(1);
            expect(logo.aiDebugger).toBeDefined();
            expect(logo.sample).toBeNull();
            expect(logo.inSample).toBe(false);

            const result = aiDebugger.flow(["childBlk"], logo, 0, "debuggerBlk");
            expect(result).toEqual(["childBlk", 1]);
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "debuggerBlk",
                0,
                "_aidebugger_0_debuggerBlk"
            );
        });

        it.each(["aidebugger", "reflection"])(
            "gives the %s block a hidden block below its clamp to open the window from",
            name => {
                const macro = getBlock(name).macroFunc(0, 0);
                const tail = macro[macro[0][4][2]];
                expect(macro[0][4]).toHaveLength(3);
                expect(tail[1]).toBe("hiddennoflow");
                expect(tail[4]).toEqual([0, null]);
            }
        );
    });

    describe("First-Click Flow (Lazy Loading)", () => {
        it("returns interruption and triggers runFromBlockNow for TemperamentBlock", () => {
            const temperament = getBlock("temperament");
            logo.temperament = null;
            const res = temperament.flow([0, "childBlk"], logo, 0, "tempBlk", "received");
            expect(res).toEqual([null, 0, true]);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, "tempBlk", true, "received");
        });

        it("gives the Music Keyboard the turtle that ran the block (#9337)", () => {
            const keyboard = getBlock("musickeyboard");
            let turtleAtInit = null;
            logo.musicKeyboards = {
                kbdBlk: {
                    init: jest.fn(() => {
                        turtleAtInit = logo.musicKeyboards.kbdBlk.turtle;
                    })
                }
            };

            keyboard.flow(["childBlk"], logo, 2, "kbdBlk");
            logo.setTurtleListener.mock.calls[0][2]();

            expect(turtleAtInit).toBe(activity.turtles.ithTurtle(2));
            expect(turtleAtInit).not.toBe(activity.turtles.ithTurtle(0));
        });

        it("opens each turtle's Music Keyboard with that turtle, whatever ran in between", () => {
            const keyboard = getBlock("musickeyboard");
            const turtlesAtInit = [];
            logo.musicKeyboards = {
                kbdBlk1: {
                    init: jest.fn(() => turtlesAtInit.push(logo.musicKeyboards.kbdBlk1.turtle))
                },
                kbdBlk2: {
                    init: jest.fn(() => turtlesAtInit.push(logo.musicKeyboards.kbdBlk2.turtle))
                }
            };

            // Two turtles run Music Keyboard blocks before either listener fires.
            keyboard.flow(["childBlk"], logo, 1, "kbdBlk1");
            keyboard.flow(["childBlk"], logo, 2, "kbdBlk2");
            logo.setTurtleListener.mock.calls[0][2]();
            logo.setTurtleListener.mock.calls[1][2]();

            // toBe: the mock turtles look alike, so only identity tells them apart.
            expect(turtlesAtInit).toHaveLength(2);
            expect(turtlesAtInit[0]).toBe(activity.turtles.ithTurtle(1));
            expect(turtlesAtInit[1]).toBe(activity.turtles.ithTurtle(2));
        });

        it("returns interruption and triggers runFromBlockNow for MusicKeyboardBlock", () => {
            const keyboard = getBlock("musickeyboard");
            logo.musicKeyboards = {};
            const res = keyboard.flow(["childBlk"], logo, 0, "kbdBlk", "received");
            expect(res).toEqual([null, 0, true]);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, "kbdBlk", true, "received");
        });

        it("gives each Music Keyboard block its own keyboard instance", () => {
            const keyboard = getBlock("musickeyboard");
            logo.musicKeyboards = {};

            // First pass lazy-loads; the re-run (mocked here) sets the instance active.
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk1", "received");
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk1", "received");
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk2", "received");
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk2", "received");

            expect(logo.musicKeyboards.kbdBlk1).toBeDefined();
            expect(logo.musicKeyboards.kbdBlk2).toBeDefined();
            // The second block must not reuse (or overwrite) the first block's keyboard.
            expect(logo.musicKeyboards.kbdBlk1).not.toBe(logo.musicKeyboards.kbdBlk2);
            expect(logo.musicKeyboards.kbdBlk1.blockNo).toBe("kbdBlk1");
            expect(logo.musicKeyboards.kbdBlk2.blockNo).toBe("kbdBlk2");
        });

        it("routes rows to the keyboard of the turtle that ran the block", () => {
            const keyboard = getBlock("musickeyboard");
            const kb1 = { instruments: [], noteNames: [], octaves: [], addRowBlock: jest.fn() };
            const kb2 = { instruments: [], noteNames: [], octaves: [], addRowBlock: jest.fn() };
            logo.musicKeyboards = { kbdBlk1: kb1, kbdBlk2: kb2 };
            logo.musicKeyboardByTurtle = {};

            keyboard.flow(["childBlk"], logo, 1, "kbdBlk1", "received");
            keyboard.flow(["childBlk"], logo, 2, "kbdBlk2", "received");

            // Both blocks ran, but a turtle's rows must resolve to its own keyboard.
            const kb1Sink = logo.musicKeyboardByTurtle[1] || logo.musicKeyboard;
            kb1Sink.instruments.push("snare");

            expect(kb1.instruments).toContain("snare");
            expect(kb2.instruments).not.toContain("snare");
        });

        it("points logo.musicKeyboard at the block that ran, so clamps land on it", () => {
            const keyboard = getBlock("musickeyboard");
            logo.musicKeyboards = {};

            keyboard.flow(["childBlk"], logo, 0, "kbdBlk1", "received");
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk1", "received");
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk2", "received");
            keyboard.flow(["childBlk"], logo, 0, "kbdBlk2", "received");

            // The second block ran last, so its pitch/drum/meter rows must land
            // on the second keyboard, not the first.
            expect(logo.musicKeyboard).toBe(logo.musicKeyboards.kbdBlk2);
            expect(logo.inMusicKeyboard).toBe(true);
        });

        it("returns interruption and triggers runFromBlockNow for MatrixBlock (PhraseMaker)", () => {
            const matrix = getBlock("matrix");
            logo.phraseMaker = null;
            const res = matrix.flow(["childBlk"], logo, 0, "matrixBlk", "received");
            expect(res).toEqual([null, 0, true]);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(
                logo,
                0,
                "matrixBlk",
                true,
                "received"
            );
        });

        it("returns interruption if widget is already loading (guard check)", () => {
            const temperament = getBlock("temperament");
            logo.temperament = "loading";
            const res = temperament.flow([0, "childBlk"], logo, 0, "tempBlk", "received");
            expect(res).toEqual([null, 0, true]);
            // Should not trigger another runFromBlockNow or lazy load callback
            expect(logo.runFromBlockNow).not.toHaveBeenCalled();
        });
    });

    describe("Loading widget modules with RequireJS", () => {
        let loads;
        const failLoad = load => load.ids.forEach(id => load.onError({ requireModules: [id] }));

        beforeEach(() => {
            loads = [];
            global.define = Object.assign(jest.fn(), { amd: {} });
            global.requirejs = Object.assign(
                jest.fn((ids, done, onError) => loads.push({ ids, done, onError })),
                { undef: jest.fn() }
            );
            logo.runGeneration = 0;
            logo.doStopTurtles = jest.fn(() => (logo.runGeneration += 1));
            global.Oscilloscope.mockClear();
            global.ChordBuilderWidget.mockClear();
        });

        afterEach(() => {
            delete global.define;
            delete global.requirejs;
        });

        const runTemperament = receivedArg =>
            getBlock("temperament").flow([0, "childBlk"], logo, 0, "tempBlk", receivedArg);

        it("resumes the block once the modules arrive", () => {
            expect(runTemperament("received")).toEqual([null, 0, true]);
            expect(logo.runFromBlockNow).not.toHaveBeenCalled();

            loads[0].done();

            expect(logo.runFromBlockNow).toHaveBeenCalledWith(logo, 0, "tempBlk", true, "received");
        });

        it("reports a failed load once, stops the run and fetches again on the next try", () => {
            runTemperament("received");
            failLoad(loads[0]);

            expect(global.requirejs.undef.mock.calls).toEqual(loads[0].ids.map(id => [id]));
            expect(activity.errorMsg).toHaveBeenCalledTimes(1);
            expect(logo.doStopTurtles).toHaveBeenCalledTimes(1);
            expect(logo.temperament).toBeNull();

            runTemperament("received");
            // RequireJS also calls back the failed request once the retry loads the modules.
            loads[0].done();
            loads[1].done();

            expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(logo.temperament).not.toBe("loading");
        });

        it("does not resume a block from a run that was stopped while loading", () => {
            runTemperament("received");
            logo.runGeneration += 2;

            loads[0].done();

            expect(logo.runFromBlockNow).not.toHaveBeenCalled();
            expect(logo.temperament).not.toBe("loading");
        });

        it("resumes only the block run again after a stop while loading", () => {
            runTemperament("first run");
            logo.runGeneration += 2;
            runTemperament("second run");

            expect(loads).toHaveLength(1);
            loads[0].done();

            expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(
                logo,
                0,
                "tempBlk",
                true,
                "second run"
            );
        });

        it("does not resume the next waiting block once a resumed one stops the run", () => {
            const temperament = getBlock("temperament");
            temperament.flow([0, "childBlk"], logo, 0, "tempBlk1", "received");
            temperament.flow([0, "childBlk"], logo, 1, "tempBlk2", "received");
            logo.runFromBlockNow.mockImplementation(() => logo.doStopTurtles());

            loads[0].done();

            expect(logo.runFromBlockNow).toHaveBeenCalledTimes(1);
            expect(logo.runFromBlockNow).toHaveBeenCalledWith(
                logo,
                0,
                "tempBlk1",
                true,
                "received"
            );
        });

        it("stays quiet about a failed load from a run that was stopped", () => {
            runTemperament("received");
            logo.runGeneration += 2;

            failLoad(loads[0]);

            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(logo.doStopTurtles).not.toHaveBeenCalled();
            expect(logo.temperament).toBeNull();
        });

        describe("from a clamp listener", () => {
            it.each([
                ["modewidget", "insideModeWidget", "modeWidget", global.ModeWidget],
                [
                    "chordbuilder",
                    "insideChordBuilder",
                    "chordBuilderWidget",
                    global.ChordBuilderWidget
                ],
                ["oscilloscope", "inOscilloscope", "Oscilloscope", global.Oscilloscope]
            ])("%s can retry after its constructor throws", (type, flag, key, Widget) => {
                Widget.mockImplementationOnce(() => {
                    throw new Error("constructor failed");
                });
                const block = getBlock(type);
                block.flow(["child"], logo, 0, 10);
                logo.setTurtleListener.mock.calls.at(-1)[2]();
                loads[0].done();
                expect(logo[flag]).toBe(false);
                expect(logo[key]).toBeNull();
                block.flow(["child"], logo, 0, 20);
                logo.setTurtleListener.mock.calls.at(-1)[2]();
                loads[1].done();
                expect(logo[key]).toBeTruthy();
                expect(logo[flag]).toBe(false);
            });

            it.each(["modewidget", "chordbuilder", "oscilloscope"])(
                "%s loads only after nested collection ends and can retry a failed load",
                type => {
                    const flags = {
                        modewidget: "insideModeWidget",
                        chordbuilder: "insideChordBuilder",
                        oscilloscope: "inOscilloscope"
                    };
                    const block = getBlock(type);
                    block.flow(["child"], logo, 0, 10);
                    const outer = logo.setTurtleListener.mock.calls.at(-1)[2];
                    block.flow(["child"], logo, 0, 20);
                    const inner = logo.setTurtleListener.mock.calls.at(-1)[2];
                    inner();
                    expect(loads).toHaveLength(0);
                    expect(logo[flags[type]]).toBe(true);
                    outer();
                    expect(loads).toHaveLength(1);
                    failLoad(loads[0]);
                    expect(logo[flags[type]]).toBe(false);
                    block.flow(["child"], logo, 0, 30);
                    logo.setTurtleListener.mock.calls.at(-1)[2]();
                    expect(loads).toHaveLength(2);
                    loads[1].done();
                    expect(logo[flags[type]]).toBe(false);
                }
            );

            it.each([true, false])(
                "does not clear a new collection when an earlier deferred load finishes, failure=%s",
                failure => {
                    global.ModeWidget.mockImplementationOnce(() => {
                        logo.insideModeWidget = false;
                        return { widgetWindow: { show: jest.fn() } };
                    });
                    const block = getBlock("modewidget");
                    block.flow(["child"], logo, 0, 10);
                    logo.setTurtleListener.mock.calls.at(-1)[2]();
                    block.flow(["child"], logo, 0, 20);
                    const outer = logo.setTurtleListener.mock.calls.at(-1)[2];
                    block.flow(["child"], logo, 0, 30);
                    const inner = logo.setTurtleListener.mock.calls.at(-1)[2];
                    if (failure) failLoad(loads[0]);
                    else loads[0].done();
                    expect(logo.insideModeWidget).toBe(true);
                    inner();
                    expect(logo.insideModeWidget).toBe(true);
                    outer();
                    if (failure) loads[1].done();
                    expect(logo.insideModeWidget).toBe(false);
                }
            );

            const runOscilloscopeListener = () => {
                getBlock("oscilloscope").flow(["childBlk"], logo, 0, "oscBlk");
                logo.setTurtleListener.mock.calls[0][2]();
            };

            it("opens the widget once the modules arrive", () => {
                runOscilloscopeListener();
                loads[0].done();

                expect(global.Oscilloscope).toHaveBeenCalledTimes(1);
                expect(logo.inOscilloscope).toBe(false);
            });

            it("does not open the widget for a run that was stopped while loading", () => {
                runOscilloscopeListener();
                logo.runGeneration += 1;
                loads[0].done();

                expect(global.Oscilloscope).not.toHaveBeenCalled();
                expect(logo.Oscilloscope).toBeNull();
            });

            it("reports a failed load and leaves the oscilloscope mode", () => {
                runOscilloscopeListener();
                failLoad(loads[0]);

                expect(activity.errorMsg).toHaveBeenCalledTimes(1);
                expect(logo.inOscilloscope).toBe(false);
                expect(global.Oscilloscope).not.toHaveBeenCalled();
            });

            it("lets the Chord Builder load again after a load from a stopped run", () => {
                getBlock("chordbuilder").flow(["childBlk"], logo, 0, "chordBlk");
                logo.setTurtleListener.mock.calls[0][2]();
                logo.runGeneration += 1;
                loads[0].done();

                expect(global.ChordBuilderWidget).not.toHaveBeenCalled();
                expect(logo.chordBuilderWidget).toBeNull();
            });
        });
    });

    describe("TemperamentBlock", () => {
        let temperament;

        beforeEach(() => {
            temperament = getBlock("temperament");
            logo.temperament = { inTemperament: null, scale: null, init: jest.fn() };
            logo.synth.temperamentChanged = jest.fn();
        });

        it("does not throw when the pitch arg has been removed", () => {
            // connections[2] is where the pitch block docks; a user can drag it
            // out of the clamp, leaving the slot empty.
            activity.blocks.blockList["tempBlk"] = {
                connections: [null, "nameBlk", null, "hiddenBlk"]
            };
            expect(() =>
                temperament.flow(["equal", "childBlk"], logo, 0, "tempBlk", "received")
            ).not.toThrow();
            expect(logo.temperament.scale).toBeNull();
        });

        it("does not throw when a block under the pitch arg has been removed", () => {
            // Pitch is still docked, but one of the blocks it reads from (here the
            // set-key notename) has been dragged out, leaving that slot empty.
            activity.blocks.blockList["tempBlk"] = {
                connections: [null, "nameBlk", "pitchBlk", "hiddenBlk"]
            };
            activity.blocks.blockList["pitchBlk"] = {
                name: "pitch",
                connections: ["tempBlk", "noteBlk", "octaveBlk", "setKeyBlk"]
            };
            activity.blocks.blockList["noteBlk"] = { value: "C" };
            activity.blocks.blockList["octaveBlk"] = { value: 4 };
            activity.blocks.blockList["setKeyBlk"] = {
                connections: ["pitchBlk", null, "modeBlk"]
            };
            activity.blocks.blockList["modeBlk"] = { value: "major" };

            expect(() =>
                temperament.flow(["equal", "childBlk"], logo, 0, "tempBlk", "received")
            ).not.toThrow();
            expect(logo.temperament.scale).toBeNull();
        });

        it("sets the scale and starting pitch when the full pitch chain is docked", () => {
            activity.blocks.blockList["tempBlk"] = {
                connections: [null, "nameBlk", "pitchBlk", "hiddenBlk"]
            };
            activity.blocks.blockList["pitchBlk"] = {
                name: "pitch",
                connections: ["tempBlk", "noteBlk", "octaveBlk", "setKeyBlk"]
            };
            activity.blocks.blockList["noteBlk"] = { value: "D" };
            activity.blocks.blockList["octaveBlk"] = { value: 4 };
            activity.blocks.blockList["setKeyBlk"] = {
                connections: ["pitchBlk", "keyNameBlk", "modeBlk"]
            };
            activity.blocks.blockList["keyNameBlk"] = { value: "C" };
            activity.blocks.blockList["modeBlk"] = { value: "major" };

            temperament.flow(["equal", "childBlk"], logo, 0, "tempBlk", "received");

            expect(logo.temperament.scale).toEqual(["C", "major"]);
            expect(logo.synth.startingPitch).toBe("D4");
        });
    });

    describe("StatusBlock", () => {
        it("defines its default macro with all monitors and print wrappers", () => {
            const status = getBlock("status");
            const macro = status.macroFunc(0, 0);
            expect(macro).toHaveLength(13);
            expect(macro[0][1]).toBe("status");
            expect(macro[1][1]).toBe("hiddennoflow");
            expect(macro[2][1]).toBe("print");
            expect(macro[3][1]).toEqual(["outputtools", { value: "letter class" }]);
            expect(macro[4][1]).toBe("currentpitch");
            expect(macro[5][1]).toBe("print");
            expect(macro[6][1]).toBe("beatvalue");
            expect(macro[7][1]).toBe("print");
            expect(macro[8][1]).toBe("measurevalue");
            expect(macro[9][1]).toBe("print");
            expect(macro[10][1]).toBe("elapsednotes");
            expect(macro[11][1]).toBe("print");
            expect(macro[12][1]).toBe("bpmfactor");
        });

        it("returns code 1 to run children once in flow", () => {
            const status = getBlock("status");
            activity.blocks.blockList["statusBlk"] = {
                name: "status",
                connections: [null, null, null]
            };
            const res = status.flow(["childBlk"], logo, 0, "statusBlk");
            expect(res).toEqual(["childBlk", 1]);
        });

        it("deduplicates status fields before initializing the widget", () => {
            const status = getBlock("status");
            const initSnapshots = [];
            logo.statusFields = [
                [3, "outputtools"],
                [3, "outputtools"],
                [6, "beatvalue"],
                [6, "beatvalue"]
            ];
            logo.statusMatrix = {
                isOpen: true,
                init: jest.fn(() => {
                    initSnapshots.push(logo.statusFields.map(field => field.join(":")));
                })
            };
            activity.blocks.blockList["statusBlk"] = {
                name: "status",
                connections: [null, null, null]
            };

            status.flow(["childBlk"], logo, 0, "statusBlk");

            // The widget is only built once the listener fires at the end
            // of the clamp, not eagerly inside flow() itself.
            expect(logo.statusMatrix.init).not.toHaveBeenCalled();

            const listener = logo.setTurtleListener.mock.calls[0][2];
            logo.statusFields = [
                [3, "outputtools"],
                [3, "outputtools"],
                [6, "beatvalue"],
                [6, "beatvalue"]
            ];

            listener();

            expect(logo.statusMatrix.init).toHaveBeenCalledTimes(1);
            expect(initSnapshots[0]).toEqual(["3:outputtools", "6:beatvalue"]);
        });

        it("rebuilds status fields from the stack when runtime registration is empty", () => {
            const status = getBlock("status");
            const initSnapshots = [];

            logo.inStatusMatrix = false;
            logo.statusFields = [];
            logo.parseArg = jest.fn((logoRef, turtleRef, blkRef) => {
                if (blkRef === "field1") {
                    logoRef.statusFields.push(["field1", "beatvalue"]);
                }
            });
            logo.statusMatrix = {
                isOpen: true,
                init: jest.fn(() => {
                    initSnapshots.push(logo.statusFields.map(field => field.join(":")));
                })
            };
            activity.blocks.blockList = {
                statusBlk: {
                    name: "status",
                    connections: [null, "print1", null]
                },
                print1: {
                    name: "print",
                    connections: ["statusBlk", "field1", null]
                },
                field1: {
                    name: "beatvalue",
                    connections: ["print1"]
                }
            };

            status.flow(["childBlk"], logo, 0, "statusBlk");

            // The widget is only built once the listener fires at the end
            // of the clamp, not eagerly inside flow() itself.
            expect(logo.statusMatrix.init).not.toHaveBeenCalled();

            const listener = logo.setTurtleListener.mock.calls[0][2];
            logo.statusFields = [];

            listener();

            expect(logo.statusMatrix.init).toHaveBeenCalledTimes(1);
            expect(initSnapshots[0]).toEqual(["field1:beatvalue"]);
        });
    });

    describe("ReflectionBlock", () => {
        it("does not initialize the widget until its listener fires", () => {
            const reflection = getBlock("reflection");

            // First call: widget lazy-loads, flow() returns before reaching init().
            reflection.flow(["childBlk"], logo, 0, "reflBlk", "received");
            // Second call: widget is now cached, flow() proceeds.
            reflection.flow(["childBlk"], logo, 0, "reflBlk");

            expect(logo.reflection.init).not.toHaveBeenCalled();

            const listener = logo.setTurtleListener.mock.calls[0][2];
            listener();

            expect(logo.reflection.init).toHaveBeenCalledTimes(1);
        });

        it("constructs the widget once and initializes once per open", () => {
            const reflection = getBlock("reflection");

            reflection.flow(["childBlk"], logo, 0, "reflBlk", "received");
            reflection.flow(["childBlk"], logo, 0, "reflBlk");
            const listener = logo.setTurtleListener.mock.calls[0][2];
            listener();

            expect(global.ReflectionMatrix).toHaveBeenCalledTimes(1);
            expect(logo.reflection.init).toHaveBeenCalledTimes(1);
            expect(logo.inReflectionMatrix).toBe(false);
        });

        it("leaves the Status widget's fields alone", () => {
            const reflection = getBlock("reflection");
            const fields = [
                ["xBlk", "x"],
                ["bpmBlk", "bpm"]
            ];
            logo.statusFields = fields;

            reflection.flow(["childBlk"], logo, 0, "reflBlk", "received");
            reflection.flow(["childBlk"], logo, 0, "reflBlk");
            logo.setTurtleListener.mock.calls[0][2]();

            expect(logo.statusFields).toBe(fields);
            expect(logo.statusFields).toEqual([
                ["xBlk", "x"],
                ["bpmBlk", "bpm"]
            ]);
        });
    });

    describe("Widget dependency resolution", () => {
        // _ensureWidget()/_lazyLoadWidget() are local closures inside
        // setupWidgetBlocks() and aren't exported, so their `modules`
        // argument can't be intercepted at runtime without changing the
        // loader itself, and in this non-AMD test environment `_lazyRequire`
        // (which both of them delegate to) ignores `modules` entirely, so no
        // behavioural test can observe it either. As a last resort, a single
        // source-text check confirms every call site resolves dependencies
        // from the widget metadata when available and supplies a fallback
        // module id when the widget is not part of the startup dependency
        // graph. The behavioural tests below cover the loading paths.
        it("resolves widget dependencies with startup-safe fallbacks", () => {
            const widgetBlocksSource = require("fs").readFileSync(
                require("path").join(__dirname, "..", "WidgetBlocks.js"),
                "utf8"
            );
            const ensureWidgetSites = [
                ["temperament", "TemperamentWidget"],
                ["sample", "SampleWidget"],
                ["timbre", "TimbreWidget"],
                ["tempo", "Tempo"],
                ["arpeggio", "Arpeggio"],
                ["pitchDrumMatrix", "PitchDrumMatrix"],
                ["pitchSlider", "PitchSlider"],
                ["pitchStaircase", "PitchStaircase"],
                ["rhythmRuler", "RhythmRuler"],
                ["phraseMaker", "PhraseMaker"],
                ["aiMusic", "AIWidget"],
                ["reflection", "ReflectionMatrix"],
                ["legoWidget", "LegoWidget"],
                ["aiDebugger", "AIDebuggerWidget"]
            ];
            const lazyLoadWidgetSites = [
                ["meterWidget", "MeterWidget"],
                ["Oscilloscope", "Oscilloscope"],
                ["modeWidget", "ModeWidget"],
                ["chordBuilderWidget", "ChordBuilderWidget"]
            ];

            const notWired = [];
            for (const [widgetKey, className] of ensureWidgetSites) {
                const callSite = new RegExp(
                    `_ensureWidget\\(\\s*logo,\\s*"${widgetKey}",\\s*_getWidgetDependencies\\(\\s*typeof ${className} !== "undefined" \\? ${className} : null,`
                );
                if (!callSite.test(widgetBlocksSource)) {
                    notWired.push(`_ensureWidget("${widgetKey}") is missing a dependency fallback`);
                }
            }
            // Music Keyboard lazy-loads per block, not via _ensureWidget.
            const musicKeyboardCallSite = new RegExp(
                `_getWidgetDependencies\\(\\s*typeof MusicKeyboard !== "undefined" \\? MusicKeyboard : null,`
            );
            if (!musicKeyboardCallSite.test(widgetBlocksSource)) {
                notWired.push(`musicKeyboard is missing a dependency fallback`);
            }
            for (const [widgetKey, className] of lazyLoadWidgetSites) {
                const callSite = new RegExp(
                    `_lazyLoadWidget\\(\\s*logo,\\s*"${widgetKey}",\\s*_getWidgetDependencies\\(\\s*typeof ${className} !== "undefined" \\? ${className} : null,`
                );
                if (!callSite.test(widgetBlocksSource)) {
                    notWired.push(
                        `_lazyLoadWidget("${widgetKey}") is missing a dependency fallback`
                    );
                }
            }

            expect(notWired).toEqual([]);
        });

        // Exercise the previously-untested call sites so dependency
        // resolution actually executes, not just gets matched textually above.
        it.each([
            ["arpeggiomatrix", "arpBlk", "arpeggio", global.Arpeggio],
            ["pitchdrummatrix", "pdmBlk", "pitchDrumMatrix", global.PitchDrumMatrix],
            ["pitchslider", "psBlk", "pitchSlider", global.PitchSlider],
            ["pitchstaircase", "pstBlk", "pitchStaircase", global.PitchStaircase],
            ["rhythmruler2", "rrBlk", "rhythmRuler", global.RhythmRuler],
            ["reflection", "reflBlk", "reflection", global.ReflectionMatrix],
            ["legobricks", "legoBlk", "legoWidget", global.LegoWidget]
        ])("%s lazy-loads its widget on first use", (type, blk, logoKey, Widget) => {
            const block = getBlock(type);

            const interruption = block.flow(["childBlk"], logo, 0, blk, "received");

            expect(interruption).toEqual([null, 0, true]);
            expect(Widget).toHaveBeenCalledTimes(1);
            expect(logo[logoKey]).toBeDefined();
        });

        it("tells the Rhythm Maker which block opened it, so its edits are saved there", () => {
            logo.rhythmRuler = { Rulers: [[[1], []]], Drums: [3] };

            getBlock("rhythmruler2").flow(["childBlk"], logo, 0, "rrBlk");

            expect(logo.rhythmRuler.rulerBlock).toBe("rrBlk");
            expect(logo.rhythmRuler.Rulers).toEqual([]);
        });

        it("arpeggiomatrix sets logo.inArpeggio to true and listener resets it to false", () => {
            let capturedListener;
            logo.setTurtleListener = jest.fn((turtle, name, cb) => {
                capturedListener = cb;
            });
            logo.setDispatchBlock = jest.fn();
            logo.arpeggio = { defaultCols: 4, notesToPlay: [], init: jest.fn() };

            const block = getBlock("arpeggiomatrix");
            block.flow([4, "childBlk"], logo, 0, "arpBlk", [null, 0]);

            expect(logo.inArpeggio).toBe(true);
            expect(logo.arpeggioTurtle).toBe(0);
            expect(capturedListener).toBeDefined();

            capturedListener();
            expect(logo.inArpeggio).toBe(false);
            expect(logo.arpeggioTurtle).toBeNull();
            expect(logo.arpeggio.init).toHaveBeenCalledWith(activity);
        });

        it("rejects overlapping arpeggiomatrix clamps to protect active collection state", () => {
            logo.arpeggio = { defaultCols: 4, notesToPlay: ["existing"], init: jest.fn() };
            logo.inArpeggio = true;
            logo.arpeggioTurtle = 0;

            const block = getBlock("arpeggiomatrix");
            const result = block.flow([4, "childBlk"], logo, 1, "arpBlk2", [null, 0]);

            expect(result).toEqual([null, 0]);
            expect(logo.arpeggio.notesToPlay).toEqual(["existing"]);
        });

        it.each([
            ["meterwidget", "meterBlk", "meterWidget", global.MeterWidget],
            ["oscilloscope", "oscBlk", "Oscilloscope", global.Oscilloscope],
            ["modewidget", "modeBlk", "modeWidget", global.ModeWidget],
            ["chordbuilder", "chordBlk", "chordBuilderWidget", global.ChordBuilderWidget]
        ])("%s lazy-loads its widget once its listener fires", (type, blk, logoKey, Widget) => {
            if (type === "meterwidget") {
                activity.blocks.blockList = {
                    1: { connections: [null, 2, 3] },
                    2: { value: 4 },
                    3: { name: "divide", connections: [null, 4, 5] },
                    4: { value: 1 },
                    5: { value: 4 }
                };
            }

            const block = getBlock(type);
            block.flow(["childBlk"], logo, 0, blk);
            if (type === "meterwidget") {
                logo._meterBlock = 1;
            }
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();

            expect(Widget).toHaveBeenCalledTimes(1);
            expect(logo[logoKey]).toBeDefined();
        });

        it("gives the Meter widget the turtle that ran the block", () => {
            activity.blocks.blockList = {
                1: { connections: [null, 2, 3] },
                2: { value: 4 },
                3: { name: "divide", connections: [null, 4, 5] },
                4: { value: 1 },
                5: { value: 4 }
            };

            getBlock("meterwidget").flow(["childBlk"], logo, 3, "meterBlk");
            logo._meterBlock = 1;
            logo.setTurtleListener.mock.calls[0][2]();

            expect(global.MeterWidget).toHaveBeenCalledWith(activity, "meterBlk", 3);
        });

        it("does not open when the meter block input is disconnected", () => {
            activity.blocks.blockList = {
                1: { connections: [null, 2, null] },
                2: { value: 4 }
            };

            const meterWidget = getBlock("meterwidget");
            meterWidget.flow(["childBlk"], logo, 0, "meterBlk");
            logo._meterBlock = 1;
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();

            expect(global.MeterWidget).not.toHaveBeenCalled();
            expect(logo.insideMeterWidget).toBe(false);
        });

        it("does not open when the meter block is missing", () => {
            logo._meterBlock = 1;
            activity.blocks.blockList = {
                1: { connections: [null, 2, 3] },
                2: { value: 4 },
                3: { name: "divide", connections: [null, 4, 5] },
                4: { value: 1 },
                5: { value: 4 }
            };

            const meterWidget = getBlock("meterwidget");
            meterWidget.flow(["childBlk"], logo, 0, "meterBlk");
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();

            expect(global.MeterWidget).not.toHaveBeenCalled();
            expect(logo.insideMeterWidget).toBe(false);
        });

        it("does not open when the note value numerator is disconnected", () => {
            activity.blocks.blockList = {
                1: { connections: [null, 2, 3] },
                2: { value: 4 },
                3: { connections: [null, null, 4] },
                4: { value: 4 }
            };

            const meterWidget = getBlock("meterwidget");
            meterWidget.flow(["childBlk"], logo, 0, "meterBlk");
            logo._meterBlock = 1;
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();

            expect(global.MeterWidget).not.toHaveBeenCalled();
            expect(logo.insideMeterWidget).toBe(false);
        });

        it("aimusic lazy-loads AIWidget once its listener fires", () => {
            const aiMusic = getBlock("aimusic");
            aiMusic.flow(["childBlk"], logo, 0, "aiMusicBlk");
            const listener = logo.setTurtleListener.mock.calls[0][2];

            listener();

            expect(global.AIWidget).toHaveBeenCalledTimes(1);
            expect(logo.aiMusic).toBeDefined();
        });

        it("aimusic does not put the sampler into capture mode", () => {
            const aiMusic = getBlock("aimusic");
            aiMusic.flow(["childBlk"], logo, 0, "aiMusicBlk");

            expect(logo.inSample).toBe(false);
            expect(logo.sample).toBeNull();
            expect(logo.setDispatchBlock).toHaveBeenCalledWith(
                "aiMusicBlk",
                0,
                "_aimusic_0_aiMusicBlk"
            );
        });
    });
});
