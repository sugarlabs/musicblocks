/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Justin Charles
 *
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

const setupToneActions = require("../ToneActions");

describe("setupToneActions", () => {
    let activity;
    let targetTurtle;
    let listenerCallbacks = {};

    beforeAll(() => {
        global.Singer = {
            ToneActions: {}
        };
        global.instrumentsEffects = {
            0: {
                "default-voice": {
                    vibratoActive: false,
                    vibratoIntensity: [],
                    vibratoFrequency: 0
                }
            }
        };
        global.VOICENAMES = {
            Piano: ["piano", "grand-piano"],
            Violin: ["violin", "acoustic-violin"]
        };
        global.CUSTOMSAMPLES = {};
        global.DEFAULTVOICE = "default-voice";
        global.safeNumber = require("../../utils/utils-logic").safeNumber;
        global.last = require("../../utils/utils-logic").last;
        global._ = msg => msg;
        global.NOINPUTERRORMSG = "Missing input";
        global.MusicBlocks = { isRun: true };
        global.Mouse = {
            getMouseFromTurtle: _tur => {
                return _tur ? { MB: { listeners: [] } } : null;
            }
        };
    });

    beforeEach(() => {
        listenerCallbacks = {};

        global.VOICENAMES = {
            Piano: ["piano", "grand-piano"],
            Violin: ["violin", "acoustic-violin"]
        };

        const sharedMouse = { MB: { listeners: [] } };
        global.Mouse.getMouseFromTurtle = jest.fn(_tur => sharedMouse);

        activity = {
            turtles: {
                ithTurtle: () => targetTurtle
            },
            blocks: {
                blockList: { 1: {}, 2: {} }
            },
            logo: {
                doStopTurtles: jest.fn(() => {
                    activity.logo.stopTurtle = true;
                }),
                setDispatchBlock: jest.fn(_name => {}),
                // The real one appends a counter; the old fixed name keeps these lookups readable.
                constructListenerName: jest.fn(
                    (prefix, blk, turtle) => `_${prefix}_${turtle}_${blk}`
                ),
                setTurtleListener: jest.fn((_, _name, callback) => {
                    listenerCallbacks[_name] = callback;
                }),
                synth: {
                    getMultisampleName: jest.fn(() => null),
                    loadSynth: jest.fn(),
                    createSynth: jest.fn()
                },
                phraseMaker: {
                    _instrumentName: null
                },
                notation: {
                    notationSwing: jest.fn(),
                    notationVoices: jest.fn(),
                    notationBeginHarmonics: jest.fn(),
                    notationEndHarmonics: jest.fn()
                },
                timbre: {
                    instrumentName: "default-voice",
                    FMSynthParams: [],
                    AMSynthParams: [],
                    duoSynthParams: [],
                    osc: [],
                    fmSynthParamvals: {},
                    amSynthParamvals: {},
                    duoSynthParamVals: {},
                    FMSynthesizer: [],
                    AMSynthesizer: [],
                    duoSynthesizer: [],
                    vibratoEffect: [],
                    vibratoParams: []
                },
                inTimbre: true,
                stopTurtle: false,
                inMatrix: false
            },
            errorMsg: jest.fn()
        };

        targetTurtle = {
            singer: {
                instrumentNames: [],
                synthVolume: { "default-voice": [1] },
                crescendoInitialVolume: { "default-voice": [1] },
                vibratoIntensity: [],
                vibratoRate: [],
                chorusRate: [],
                delayTime: [],
                chorusDepth: [],
                rate: [],
                octaves: [],
                baseFrequency: [],
                tremoloFrequency: [],
                tremoloDepth: [],
                distortionAmount: [],
                inHarmonic: [],
                partials: []
            },
            inSetTimbre: false
        };

        global.instrumentsEffects = {
            0: {
                "default-voice": {
                    vibratoActive: false,
                    vibratoIntensity: [],
                    vibratoFrequency: []
                }
            }
        };

        setupToneActions(activity);
    });

    describe("setTimbre", () => {
        it("should set timbre correctly for known voice", () => {
            Singer.ToneActions.setTimbre("piano", 0, 1);
            expect(targetTurtle.inSetTimbre).toBe(true);
            expect(targetTurtle.singer.instrumentNames).toContain("grand-piano");
            expect(activity.logo.synth.loadSynth).toHaveBeenCalledWith(0, "grand-piano");
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_settimbre_0_1");

            if (listenerCallbacks["_settimbre_0_1"]) {
                listenerCallbacks["_settimbre_0_1"]();
                expect(targetTurtle.inSetTimbre).toBe(false);
                expect(targetTurtle.singer.instrumentNames.length).toBe(0);
            }
        });

        it("should not touch phraseMaker instrument name when not in matrix", () => {
            activity.logo.inMatrix = false;
            Singer.ToneActions.setTimbre("piano", 0, 1);
            expect(activity.logo.phraseMaker._instrumentName).toBeNull();
        });

        it("should not re-initialize synthVolume for a synth that was pushed and popped previously", () => {
            Singer.ToneActions.setTimbre("piano", 0, 1);
            listenerCallbacks["_settimbre_0_1"]();
            expect(targetTurtle.singer.instrumentNames).not.toContain("grand-piano");
            expect(targetTurtle.singer.synthVolume["grand-piano"]).toBeDefined();

            targetTurtle.singer.synthVolume["grand-piano"] = [0.7];
            targetTurtle.singer.synthVolume["default-voice"] = [1];

            Singer.ToneActions.setTimbre("piano", 0, 1);

            expect(targetTurtle.singer.synthVolume["grand-piano"]).toEqual([0.7]);
        });

        it("should not push, load, or pop when the synth is already registered", () => {
            targetTurtle.singer.instrumentNames = ["grand-piano"];
            targetTurtle.singer.synthVolume["grand-piano"] = [0.5];
            targetTurtle.singer.crescendoInitialVolume["grand-piano"] = [0.5];

            Singer.ToneActions.setTimbre("piano", 0, 1);

            expect(activity.logo.synth.loadSynth).not.toHaveBeenCalled();
            expect(targetTurtle.singer.instrumentNames).toEqual(["grand-piano"]);
            expect(targetTurtle.singer.synthVolume["grand-piano"]).toEqual([0.5]);

            listenerCallbacks["_settimbre_0_1"]();
            expect(targetTurtle.inSetTimbre).toBe(false);
            expect(targetTurtle.singer.instrumentNames).toEqual(["grand-piano"]);
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.setTimbre("piano", 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_settimbre_0_999");
        });

        it("should dispatch via neither branch when blk is not in blockList and not running", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.setTimbre("piano", 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).not.toContain("_settimbre_0_999");
            MusicBlocks.isRun = true;
        });

        it.each([
            ["Piano", "grand-piano"],
            ["PIANO", "grand-piano"],
            ["  piano  ", "grand-piano"],
            ["Grand-Piano", "grand-piano"],
            ["acoustic-VIOLIN", "acoustic-violin"],
            ["Violin", "acoustic-violin"]
        ])("should match the typed name %j regardless of case and spaces", (typed, expected) => {
            Singer.ToneActions.setTimbre(typed, 0, 1);
            expect(targetTurtle.singer.instrumentNames).toEqual([expected]);
            expect(activity.logo.synth.loadSynth).toHaveBeenCalledWith(0, expected);
        });

        it.each(["not-a-voice", "  Not-A-Voice  ", "", "   "])(
            "should keep the unknown or blank name %j as typed",
            typed => {
                Singer.ToneActions.setTimbre(typed, 0, 1);
                expect(targetTurtle.singer.instrumentNames).toEqual([typed]);
                expect(activity.logo.synth.loadSynth).toHaveBeenCalledWith(0, typed);
            }
        );

        it("should handle direct synth name", () => {
            Singer.ToneActions.setTimbre("grand-piano", 0, 1);
            expect(targetTurtle.singer.instrumentNames).toContain("grand-piano");
        });

        it("should handle custom sample timbres correctly", () => {
            const customSample = ["custom1", "sample1", "sample2", "sample3"];
            Singer.ToneActions.setTimbre(customSample, 0, 1);
            expect(global.CUSTOMSAMPLES["customsample_custom1"]).toEqual([
                "sample1",
                "sample2",
                "sample3",
                0
            ]);
            expect(targetTurtle.singer.instrumentNames).toContain("customsample_custom1");
        });

        const multisampleValue = () => ({
            type: "multisample",
            version: 1,
            name: "Cello",
            samples: [
                { name: "C4.wav", root: "C4", data: "data:audio/wav;base64,UklGRgQAAABXQVZF" }
            ]
        });

        it("translates a complete capture refusal with reorderable literal names", () => {
            const previousTranslate = global._;
            const message = "Multisample instrument “%1” is not supported in %2.";
            global._ = jest.fn(text => (text === message ? "%2 cannot capture %1." : text));
            try {
                const instrument = { ...multisampleValue(), name: "Cello $& $1 %2" };
                expect(
                    Singer.ToneActions.rejectMultisampleCapture(
                        instrument,
                        0,
                        1,
                        "Phrase Maker $& %1"
                    )
                ).toBe(true);
                expect(global._).toHaveBeenCalledWith(message);
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "Phrase Maker $& %1 cannot capture Cello $& $1 %2.",
                    1
                );
            } finally {
                global._ = previousTranslate;
            }
        });

        it("consumes a prepared pair without loading or changing the legacy registry", () => {
            activity.logo.inTimbre = false;
            const descriptor = multisampleValue();
            const previous = { ...CUSTOMSAMPLES };
            activity.logo.synth.getPreparedMultisample = jest.fn().mockReturnValue("multisample_1");
            Singer.ToneActions.setTimbre(descriptor, 0, 1);
            expect(activity.logo.synth.getPreparedMultisample).toHaveBeenCalledWith(0, descriptor);
            expect(activity.logo.synth.loadSynth).not.toHaveBeenCalled();
            expect(targetTurtle.singer.instrumentNames).toEqual(["multisample_1"]);
            expect(targetTurtle.singer.synthVolume.multisample_1).toEqual([1]);
            expect(CUSTOMSAMPLES).toEqual(previous);
            listenerCallbacks._settimbre_0_1();
            expect(targetTurtle.singer.instrumentNames).toEqual([]);
            expect(targetTurtle.inSetTimbre).toBe(false);
        });

        it.each([multisampleValue(), { type: "multisample", version: 2, name: "Future" }])(
            "aborts unprepared or unsupported values before timbre/listener mutation: %p",
            descriptor => {
                activity.logo.inTimbre = false;
                activity.logo.synth.getPreparedMultisample = jest.fn().mockReturnValue(null);
                const result = Singer.ToneActions.setTimbre(descriptor, 0, 1);
                expect(result).toBe(false);
                expect(activity.errorMsg).toHaveBeenCalledWith(
                    expect.stringContaining(descriptor.name),
                    1
                );
                expect(activity.logo.stopTurtle).toBe(true);
                expect(targetTurtle.inSetTimbre).toBe(false);
                expect(targetTurtle.singer.instrumentNames).toEqual([]);
                expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
                expect(activity.logo.synth.loadSynth).not.toHaveBeenCalled();
            }
        );

        it.each([
            ["inMatrix", "Phrase Maker"],
            ["inMusicKeyboard", "Music Keyboard"],
            ["inSample", "Sampler"],
            ["inRhythmRuler", "Rhythm Ruler"],
            ["inTimbre", "Timbre"]
        ])("refuses %s before consuming or capturing a prepared alias", (flag, destination) => {
            activity.logo.inTimbre = false;
            activity.logo[flag] = true;
            activity.logo.phraseMaker._instrumentName = "violin";
            activity.logo.synth.getPreparedMultisample = jest.fn().mockReturnValue("multisample_1");
            expect(Singer.ToneActions.setTimbre(multisampleValue(), 0, 1)).toBe(false);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                expect.stringMatching(new RegExp("Cello.*" + destination)),
                1
            );
            expect(activity.logo.phraseMaker._instrumentName).toBe("violin");
            expect(activity.logo.synth.getPreparedMultisample).not.toHaveBeenCalled();
            expect(activity.logo.synth.loadSynth).not.toHaveBeenCalled();
            expect(activity.logo.setTurtleListener).not.toHaveBeenCalled();
            expect(targetTurtle.singer.instrumentNames).toEqual([]);
        });

        it("should keep the cent adjustment of a custom sample", () => {
            Singer.ToneActions.setTimbre(["tuned", "data", "la", 4, 50], 0, 1);
            expect(global.CUSTOMSAMPLES["customsample_tuned"]).toEqual(["data", "la", 4, 50]);
        });

        it.each(["notation", "suppressed", "counting"])(
            "validates actual %s use without a prepared alias or audio",
            mode => {
                activity.logo.inTimbre = false;
                activity.logo._exportingNotation = mode === "notation";
                targetTurtle.singer.suppressOutput = mode === "suppressed";
                targetTurtle.singer.justCounting = mode === "counting" ? [true] : [];
                const { validateMultisample } = require("../../utils/synthutils");
                const savedValidator = global.validateMultisample;
                const savedNormalize = global.normalizeNoteAccidentals;
                const savedTone = global.Tone;
                global.validateMultisample = validateMultisample;
                global.normalizeNoteAccidentals =
                    require("../../utils/musicutils").normalizeNoteAccidentals;
                global.Tone = { Frequency: () => ({ toMidi: () => 60 }) };
                activity.logo.synth.getPreparedMultisample = jest.fn(() => null);
                try {
                    expect(Singer.ToneActions.setTimbre(multisampleValue(), 0, 1)).not.toBe(false);
                    expect(activity.errorMsg).not.toHaveBeenCalled();
                    expect(activity.logo.synth.getPreparedMultisample).not.toHaveBeenCalled();
                    expect(activity.logo.synth.loadSynth).not.toHaveBeenCalled();
                    expect(targetTurtle.singer.instrumentNames).toEqual([]);
                    expect(
                        Singer.ToneActions.setTimbre(
                            { type: "multisample", version: 2, name: "Future" },
                            0,
                            1
                        )
                    ).toBe(false);
                    expect(activity.logo.doStopTurtles).toHaveBeenCalledTimes(1);
                    expect(activity.errorMsg).toHaveBeenCalledWith(
                        expect.stringContaining("Future"),
                        1
                    );
                } finally {
                    global.validateMultisample = savedValidator;
                    global.normalizeNoteAccidentals = savedNormalize;
                    global.Tone = savedTone;
                }
            }
        );

        it("does not classify silent notation or counting as widget capture", () => {
            activity.logo.inTimbre = false;
            activity.logo.runningLilypond = true;
            activity.logo.runningAbc = true;
            targetTurtle.singer.justCounting = [true];
            expect(Singer.ToneActions.rejectMultisampleCapture(multisampleValue(), 0, 1)).toBe(
                false
            );
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should handle empty custom sample name", () => {
            const customSample = ["", "sample1", "sample2", "sample3"];
            Singer.ToneActions.setTimbre(customSample, 0, 1);
            expect(targetTurtle.singer.instrumentNames).toContain("default-voice");
        });

        it("should use default voice when synth is undefined", () => {
            Singer.ToneActions.setTimbre("unknown-instrument", 0, 1);
            expect(targetTurtle.singer.instrumentNames).toContain("unknown-instrument");
        });

        it("should handle non-object non-accounted instrument", () => {
            delete global.VOICENAMES.Piano;
            Singer.ToneActions.setTimbre("piano", 0, 1);
            expect(targetTurtle.singer.instrumentNames).toContain("piano");
        });

        it("should set instrument name in phraseMaker when in matrix", () => {
            activity.logo.inMatrix = true;
            Singer.ToneActions.setTimbre("piano", 0, 1);
            const synthName = global.VOICENAMES.Piano[1];
            expect(activity.logo.phraseMaker._instrumentName).toBe(synthName);
        });

        it("should initialize synthVolume when undefined", () => {
            targetTurtle.singer.instrumentNames = [];

            const synthName = global.VOICENAMES.Piano[1];
            delete targetTurtle.singer.synthVolume[synthName];
            delete targetTurtle.singer.crescendoInitialVolume[synthName];

            Singer.ToneActions.setTimbre("piano", 0, 1);

            expect(targetTurtle.singer.synthVolume[synthName]).toBeDefined();
            expect(targetTurtle.singer.synthVolume[synthName]).toEqual([1]);
            expect(targetTurtle.singer.crescendoInitialVolume[synthName]).toEqual([1]);
        });

        it("should fallback to default-voice when instrument is undefined", () => {
            Singer.ToneActions.setTimbre(undefined, 0, 1);
            expect(targetTurtle.singer.instrumentNames).toContain("default-voice");
        });

        it("should fallback to default-voice when instrument is null", () => {
            Singer.ToneActions.setTimbre(null, 0, 1);
            expect(targetTurtle.singer.instrumentNames).toContain("default-voice");
            listenerCallbacks["_settimbre_0_1"]();
            expect(targetTurtle.inSetTimbre).toBe(false);
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.setTimbre("piano", 0);
            expect(mouse.MB.listeners).not.toContain("_settimbre_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.setTimbre("piano", 0);
            expect(mouse.MB.listeners).toContain("_settimbre_0_undefined");
            listenerCallbacks["_settimbre_0_undefined"]();
            expect(targetTurtle.inSetTimbre).toBe(false);
        });

        it("should give nested Set Instrument blocks their own cleanup listener", () => {
            // Set Instrument piano (blk 1) > Set Instrument piano (blk 2). The inner
            // block does not push, so it must not replace the outer block's pop.
            Singer.ToneActions.setTimbre("piano", 0, 1);
            Singer.ToneActions.setTimbre("piano", 0, 2);
            expect(targetTurtle.singer.instrumentNames).toEqual(["grand-piano"]);

            listenerCallbacks["_settimbre_0_2"]();
            expect(targetTurtle.inSetTimbre).toBe(true);
            expect(targetTurtle.singer.instrumentNames).toEqual(["grand-piano"]);

            listenerCallbacks["_settimbre_0_1"]();
            expect(targetTurtle.inSetTimbre).toBe(false);
            expect(targetTurtle.singer.instrumentNames).toEqual([]);
        });

        it("should play the innermost instrument at every depth of any nesting", () => {
            const synths = { piano: "grand-piano", violin: "acoustic-violin" };
            let sequences = [[]];
            let checked = 0;
            for (let depth = 1; depth <= 5; depth++) {
                sequences = sequences.flatMap(seq => [seq.concat("piano"), seq.concat("violin")]);
                for (const seq of sequences) {
                    targetTurtle.singer.instrumentNames = [];
                    targetTurtle.inSetTimbre = false;
                    seq.forEach((name, i) => {
                        activity.blocks.blockList[i + 1] = {};
                        Singer.ToneActions.setTimbre(name, 0, i + 1);
                        expect(last(targetTurtle.singer.instrumentNames)).toBe(synths[name]);
                    });
                    for (let i = seq.length - 1; i >= 0; i--) {
                        listenerCallbacks["_settimbre_0_" + (i + 1)]();
                        const outer = i > 0 ? synths[seq[i - 1]] : null;
                        expect(last(targetTurtle.singer.instrumentNames)).toBe(outer);
                    }
                    expect(targetTurtle.singer.instrumentNames).toEqual([]);
                    expect(targetTurtle.inSetTimbre).toBe(false);
                    checked++;
                }
            }
            expect(checked).toBe(62);
        });

        it("should play piano again inside piano > violin > piano and unwind the stack", () => {
            activity.blocks.blockList[3] = {};
            Singer.ToneActions.setTimbre("piano", 0, 1);
            Singer.ToneActions.setTimbre("violin", 0, 2);
            activity.logo.synth.loadSynth.mockClear();
            Singer.ToneActions.setTimbre("piano", 0, 3);
            // Notes play the last entry; piano is already loaded.
            expect(targetTurtle.singer.instrumentNames).toEqual([
                "grand-piano",
                "acoustic-violin",
                "grand-piano"
            ]);
            expect(activity.logo.synth.loadSynth).not.toHaveBeenCalled();

            listenerCallbacks["_settimbre_0_3"]();
            expect(targetTurtle.singer.instrumentNames).toEqual(["grand-piano", "acoustic-violin"]);
            listenerCallbacks["_settimbre_0_2"]();
            expect(targetTurtle.singer.instrumentNames).toEqual(["grand-piano"]);
            expect(targetTurtle.inSetTimbre).toBe(true);

            listenerCallbacks["_settimbre_0_1"]();
            expect(targetTurtle.singer.instrumentNames).toEqual([]);
            expect(targetTurtle.inSetTimbre).toBe(false);
        });

        describe("volume clamp integration", () => {
            const setupVolumeActions = require("../VolumeActions");
            let savedGlobals;

            beforeEach(() => {
                savedGlobals = {
                    DEFAULTVOLUME: global.DEFAULTVOLUME,
                    clampNumber: global.clampNumber,
                    VolumeActions: global.Singer.VolumeActions,
                    setSynthVolume: global.Singer.setSynthVolume
                };
                global.DEFAULTVOLUME = 50;
                global.clampNumber = require("../../utils/utils-logic").clampNumber;
                global.Singer.VolumeActions = {};
                global.Singer.setSynthVolume = jest.fn();

                targetTurtle.singer.synthVolume = { "default-voice": [50] };
                targetTurtle.singer.crescendoInitialVolume = { "default-voice": [50] };
                targetTurtle.singer.volumeClamps = [];
                targetTurtle.singer.crescendoDelta = [];
                targetTurtle.singer.inCrescendo = [];
                targetTurtle.singer.justCounting = [];
                targetTurtle.singer.suppressOutput = false;
                targetTurtle.singer.instrumentNames = [];
                activity.logo.constructListenerName = (name, blk, turtle) =>
                    `_${name}_${turtle}_${blk}`;
                activity.logo.notation = {
                    notationBeginArticulation: jest.fn(),
                    notationEndCrescendo: jest.fn(),
                    notationEndArticulation: jest.fn()
                };
                activity.logo.unsetTurtleListener = jest.fn();
                setupVolumeActions(activity);
            });

            afterEach(() => {
                global.DEFAULTVOLUME = savedGlobals.DEFAULTVOLUME;
                global.clampNumber = savedGlobals.clampNumber;
                global.Singer.VolumeActions = savedGlobals.VolumeActions;
                global.Singer.setSynthVolume = savedGlobals.setSynthVolume;
            });

            it("applies nested volume clamps to an already prepared sampler and restores it", () => {
                activity.logo.inTimbre = false;
                const alias = "multisample_1";
                activity.logo.synth.getPreparedMultisample = jest.fn(() => alias);
                Singer.VolumeActions.setRelativeVolume(-50, 0, 10);
                Singer.VolumeActions.setRelativeVolume(-100, 0, 11);
                Singer.setSynthVolume.mockClear();
                Singer.ToneActions.setTimbre(multisampleValue(), 0, 12);
                expect(Singer.setSynthVolume).toHaveBeenCalledTimes(1);
                expect(Singer.setSynthVolume).toHaveBeenCalledWith(activity.logo, 0, alias, 0);
                listenerCallbacks["_settimbre_0_12"]();
                listenerCallbacks["_articulation_0_11"]();
                expect(Singer.setSynthVolume).toHaveBeenCalledWith(activity.logo, 0, alias, 25);
                listenerCallbacks["_articulation_0_10"]();
                expect(Singer.setSynthVolume).toHaveBeenCalledWith(activity.logo, 0, alias, 50);
            });

            it("registers a newly loaded instrument with an active decrescendo and restores its base volume", () => {
                const synthName = global.VOICENAMES.Piano[1];
                Singer.VolumeActions.doCrescendo("decrescendo", 50, 0, 10);
                Singer.ToneActions.setTimbre("piano", 0, 11);

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 50]);
                expect(targetTurtle.singer.volumeClamps[0].synths).toContain(synthName);

                // Simulate a note mutating the active clamp level to 0.
                targetTurtle.singer.synthVolume[synthName][1] = 0;

                listenerCallbacks["_settimbre_0_11"]();
                listenerCallbacks["_crescendo_0_10"]();

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50]);
                expect(global.Singer.setSynthVolume).toHaveBeenCalledWith(
                    activity.logo,
                    0,
                    synthName,
                    50
                );
            });

            it("applies an enclosing setRelativeVolume clamp once without double-scaling", () => {
                const synthName = global.VOICENAMES.Piano[1];
                Singer.VolumeActions.setRelativeVolume(-50, 0, 20);
                expect(targetTurtle.singer.synthVolume["default-voice"]).toEqual([50, 25]);

                Singer.ToneActions.setTimbre("piano", 0, 21);
                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 25]);
                expect(targetTurtle.singer.volumeClamps[0].synths).toContain(synthName);

                listenerCallbacks["_settimbre_0_21"]();
                listenerCallbacks["_articulation_0_20"]();

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50]);
            });

            it("plays a newly loaded instrument at the enclosing setRelativeVolume level", () => {
                const synthName = global.VOICENAMES.Piano[1];
                Singer.VolumeActions.setRelativeVolume(-80, 0, 30);
                global.Singer.setSynthVolume.mockClear();

                Singer.ToneActions.setTimbre("piano", 0, 31);

                expect(global.Singer.setSynthVolume).toHaveBeenCalledWith(
                    activity.logo,
                    0,
                    synthName,
                    10
                );
            });

            it("does not set the volume of a newly loaded instrument during a silent run", () => {
                const synthName = global.VOICENAMES.Piano[1];
                Singer.VolumeActions.setRelativeVolume(-80, 0, 32);
                targetTurtle.singer.suppressOutput = true;

                Singer.ToneActions.setTimbre("piano", 0, 33);

                expect(global.Singer.setSynthVolume).not.toHaveBeenCalledWith(
                    activity.logo,
                    0,
                    synthName,
                    expect.anything()
                );
            });

            it("preserves an explicit default-voice baseline pushed before setRelativeVolume", () => {
                const synthName = global.VOICENAMES.Piano[1];
                targetTurtle.singer.synthVolume["default-voice"] = [50, 80];
                Singer.VolumeActions.setRelativeVolume(-50, 0, 22);
                expect(targetTurtle.singer.synthVolume["default-voice"]).toEqual([50, 80, 40]);

                Singer.ToneActions.setTimbre("piano", 0, 23);
                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 80, 40]);

                listenerCallbacks["_settimbre_0_23"]();
                listenerCallbacks["_articulation_0_22"]();

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 80]);
                expect(global.Singer.setSynthVolume).toHaveBeenCalledWith(
                    activity.logo,
                    0,
                    synthName,
                    80
                );
            });

            it("preserves decrescendo progress when setTimbre runs after earlier notes", () => {
                const synthName = global.VOICENAMES.Piano[1];
                Singer.VolumeActions.doCrescendo("decrescendo", 10, 0, 24);
                // Simulate one note advancing the active decrescendo from 50 to 40.
                targetTurtle.singer.synthVolume["default-voice"][1] = 40;

                Singer.ToneActions.setTimbre("piano", 0, 25);

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 40]);
                expect(targetTurtle.singer.volumeClamps[0].synths).toContain(synthName);

                listenerCallbacks["_settimbre_0_25"]();
                listenerCallbacks["_crescendo_0_24"]();

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50]);
            });

            it("falls back to DEFAULTVOLUME when default-voice entry is missing or empty", () => {
                const synthName = global.VOICENAMES.Piano[1];
                delete targetTurtle.singer.synthVolume["default-voice"];

                Singer.ToneActions.setTimbre("piano", 0, 27);
                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50]);

                delete targetTurtle.singer.synthVolume[synthName];
                targetTurtle.singer.instrumentNames = [];
                targetTurtle.singer.synthVolume["default-voice"] = [];
                Singer.ToneActions.setTimbre("piano", 0, 29);
                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50]);
            });

            it("registers with nested volume clamps and restores each level on exit", () => {
                const synthName = global.VOICENAMES.Piano[1];
                Singer.VolumeActions.setRelativeVolume(-50, 0, 32);
                Singer.VolumeActions.doCrescendo("decrescendo", 10, 0, 33);
                // Simulate one note advancing the inner decrescendo from 25 to 15.
                targetTurtle.singer.synthVolume["default-voice"][2] = 15;

                Singer.ToneActions.setTimbre("piano", 0, 34);

                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 25, 15]);
                expect(targetTurtle.singer.volumeClamps[0].synths).toContain(synthName);
                expect(targetTurtle.singer.volumeClamps[1].synths).toContain(synthName);

                listenerCallbacks["_settimbre_0_34"]();
                listenerCallbacks["_crescendo_0_33"]();
                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50, 25]);

                listenerCallbacks["_articulation_0_32"]();
                expect(targetTurtle.singer.synthVolume[synthName]).toEqual([50]);
            });
        });

        it("should unwind a Set Instrument block that runs inside itself", () => {
            // An action that calls itself runs the same block again before the first run ends.
            let count = 0;
            activity.logo.constructListenerName.mockImplementation(
                (prefix, blk, turtle) => `_${prefix}_${turtle}_${blk}_${++count}`
            );
            Singer.ToneActions.setTimbre("violin", 0, 1);
            // Violin is already last, so the inner run pushes nothing and must pop nothing.
            Singer.ToneActions.setTimbre("violin", 0, 1);
            expect(targetTurtle.singer.instrumentNames).toEqual(["acoustic-violin"]);

            // setTurtleListener keeps one listener per name, as the map does.
            const outerEnd = listenerCallbacks["_settimbre_0_1_1"];
            const innerEnd = listenerCallbacks["_settimbre_0_1_2"];
            expect(Object.keys(listenerCallbacks)).toHaveLength(2);
            expect(typeof outerEnd).toBe("function");
            expect(typeof innerEnd).toBe("function");
            // Logo ends one run per visit by the block the listeners belong to.
            expect([outerEnd.clampBlock, innerEnd.clampBlock]).toEqual([1, 1]);
            innerEnd();
            expect(targetTurtle.singer.instrumentNames).toEqual(["acoustic-violin"]);
            outerEnd();
            expect(targetTurtle.singer.instrumentNames).toEqual([]);
            expect(targetTurtle.inSetTimbre).toBe(false);
        });
    });

    describe("doVibrato", () => {
        it("should apply vibrato correctly with valid parameters", () => {
            const intensity = 50;
            const rate = 10;
            const blk = 1;

            Singer.ToneActions.doVibrato(intensity, rate, 0, blk);

            expect(targetTurtle.singer.vibratoIntensity).toContain(intensity / 100);
            expect(targetTurtle.singer.vibratoRate).toContain(1 / rate);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_vibrato_0_1");

            if (listenerCallbacks["_vibrato_0_1"]) {
                listenerCallbacks["_vibrato_0_1"]();
                expect(targetTurtle.singer.vibratoIntensity.length).toBe(0);
                expect(targetTurtle.singer.vibratoRate.length).toBe(0);
            }
        });

        it("should accept vibrato intensity at the lower boundary (1)", () => {
            Singer.ToneActions.doVibrato(1, 10, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.vibratoIntensity).toContain(0.01);
        });

        it("should accept vibrato intensity at the upper boundary (100)", () => {
            Singer.ToneActions.doVibrato(100, 10, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.vibratoIntensity).toContain(1);
        });

        it("should accept valid numeric strings and coerce them properly", () => {
            Singer.ToneActions.doVibrato("50", "10", 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.vibratoIntensity).toContain(0.5);
            expect(targetTurtle.singer.vibratoRate).toContain(0.1);
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doVibrato(50, 10, 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_vibrato_0_999");
        });

        it("should reject truly invalid/missing inputs (NaN, Infinity, undefined, etc)", () => {
            const invalidInputs = [NaN, Infinity, -Infinity, undefined, null, "", "   ", "abc"];
            invalidInputs.forEach(invalidVal => {
                activity.errorMsg.mockClear();
                activity.logo.stopTurtle = false;
                Singer.ToneActions.doVibrato(invalidVal, 10, 0, 1);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 1);
                expect(activity.logo.stopTurtle).toBe(true);
                expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
                expect(targetTurtle.singer.vibratoRate).toEqual([]);

                activity.errorMsg.mockClear();
                activity.logo.stopTurtle = false;
                Singer.ToneActions.doVibrato(50, invalidVal, 0, 1);

                expect(activity.errorMsg).toHaveBeenCalledWith(global.NOINPUTERRORMSG, 1);
                expect(activity.logo.stopTurtle).toBe(true);
                expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
                expect(targetTurtle.singer.vibratoRate).toEqual([]);
            });
        });

        it("should show error for vibrato intensity below the lower boundary (0)", () => {
            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doVibrato(0, 5, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Vibrato intensity must be between 1 and 100.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
            expect(targetTurtle.singer.vibratoRate).toEqual([]);
        });

        it("should show error for vibrato intensity above the upper boundary (101)", () => {
            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doVibrato(101, 5, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Vibrato intensity must be between 1 and 100.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
            expect(targetTurtle.singer.vibratoRate).toEqual([]);
        });

        it("should show error for invalid vibrato rate (0)", () => {
            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doVibrato(50, 0, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Vibrato rate must be greater than 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
            expect(targetTurtle.singer.vibratoRate).toEqual([]);
        });

        it("should show error for negative vibrato rate", () => {
            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doVibrato(50, -5, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Vibrato rate must be greater than 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
            expect(targetTurtle.singer.vibratoRate).toEqual([]);
        });

        it("should apply vibrato effect correctly on singer stacks", () => {
            Singer.ToneActions.doVibrato(50, 10, 0, 1);
            expect(targetTurtle.singer.vibratoIntensity).toContain(0.5);
            expect(targetTurtle.singer.vibratoRate).toContain(0.1);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_vibrato_0_1");
            if (listenerCallbacks["_vibrato_0_1"]) {
                listenerCallbacks["_vibrato_0_1"]();
                expect(targetTurtle.singer.vibratoIntensity.length).toBe(0);
                expect(targetTurtle.singer.vibratoRate.length).toBe(0);
            }
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doVibrato(50, 5, 0);
            expect(mouse.MB.listeners).not.toContain("_vibrato_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doVibrato(50, 5, 0);
            expect(mouse.MB.listeners).toContain("_vibrato_0_undefined");
            listenerCallbacks["_vibrato_0_undefined"]();
            expect(targetTurtle.singer.vibratoIntensity.length).toBe(0);
        });

        it("should give nested Vibrato blocks their own cleanup listener", () => {
            Singer.ToneActions.doVibrato(50, 10, 0, 1);
            Singer.ToneActions.doVibrato(25, 5, 0, 2);
            expect(targetTurtle.singer.vibratoIntensity).toEqual([0.5, 0.25]);
            expect(targetTurtle.singer.vibratoRate).toEqual([0.1, 0.2]);

            listenerCallbacks["_vibrato_0_2"]();
            expect(targetTurtle.singer.vibratoIntensity).toEqual([0.5]);
            expect(targetTurtle.singer.vibratoRate).toEqual([0.1]);

            listenerCallbacks["_vibrato_0_1"]();
            expect(targetTurtle.singer.vibratoIntensity).toEqual([]);
            expect(targetTurtle.singer.vibratoRate).toEqual([]);
        });
    });

    describe("doChorus", () => {
        it("should apply chorus effect correctly with valid parameters", () => {
            Singer.ToneActions.doChorus(1.5, 20, 50, 0, 1);
            expect(targetTurtle.singer.chorusRate).toContain(1.5);
            expect(targetTurtle.singer.delayTime).toContain(20);
            expect(targetTurtle.singer.chorusDepth).toContain(0.5);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_chorus_0_1");

            if (listenerCallbacks["_chorus_0_1"]) {
                listenerCallbacks["_chorus_0_1"]();
                expect(targetTurtle.singer.chorusRate.length).toBe(0);
                expect(targetTurtle.singer.delayTime.length).toBe(0);
                expect(targetTurtle.singer.chorusDepth.length).toBe(0);
            }
        });

        it("should show error for invalid chorus depth", () => {
            Singer.ToneActions.doChorus(1.5, 20, 150, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Depth is out of range.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.chorusRate).toEqual([]);
            expect(targetTurtle.singer.delayTime).toEqual([]);
            expect(targetTurtle.singer.chorusDepth).toEqual([]);
        });

        it("should show error for non-finite chorus parameters (NaN)", () => {
            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doChorus(NaN, 20, 50, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.chorusRate).toEqual([]);

            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doChorus(1.5, NaN, 50, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.stopTurtle).toBe(true);

            activity.errorMsg.mockClear();
            activity.logo.stopTurtle = false;
            Singer.ToneActions.doChorus(1.5, 20, NaN, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.stopTurtle).toBe(true);
        });

        it("should show error for negative chorus depth", () => {
            Singer.ToneActions.doChorus(1.5, 20, -10, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Depth is out of range.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.chorusRate).toEqual([]);
            expect(targetTurtle.singer.delayTime).toEqual([]);
            expect(targetTurtle.singer.chorusDepth).toEqual([]);
        });

        it("should accept chorus depth at the lower boundary (0)", () => {
            Singer.ToneActions.doChorus(1.5, 20, 0, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.chorusDepth).toContain(0);
        });

        it("should accept chorus depth at the upper boundary (100)", () => {
            Singer.ToneActions.doChorus(1.5, 20, 100, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.chorusDepth).toContain(1);
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doChorus(1.5, 20, 50, 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_chorus_0_999");
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doChorus(1.5, 20, 50, 0);
            expect(mouse.MB.listeners).not.toContain("_chorus_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doChorus(1.5, 20, 50, 0);
            expect(mouse.MB.listeners).toContain("_chorus_0_undefined");
            listenerCallbacks["_chorus_0_undefined"]();
            expect(targetTurtle.singer.chorusRate.length).toBe(0);
        });

        it("should give nested Chorus blocks their own cleanup listener", () => {
            Singer.ToneActions.doChorus(1.5, 20, 50, 0, 1);
            Singer.ToneActions.doChorus(2.0, 30, 80, 0, 2);
            expect(targetTurtle.singer.chorusRate).toEqual([1.5, 2.0]);
            expect(targetTurtle.singer.delayTime).toEqual([20, 30]);
            expect(targetTurtle.singer.chorusDepth).toEqual([0.5, 0.8]);

            listenerCallbacks["_chorus_0_2"]();
            expect(targetTurtle.singer.chorusRate).toEqual([1.5]);
            expect(targetTurtle.singer.delayTime).toEqual([20]);
            expect(targetTurtle.singer.chorusDepth).toEqual([0.5]);

            listenerCallbacks["_chorus_0_1"]();
            expect(targetTurtle.singer.chorusRate).toEqual([]);
            expect(targetTurtle.singer.delayTime).toEqual([]);
            expect(targetTurtle.singer.chorusDepth).toEqual([]);
        });

        it.each([0, -2])("should reject non-positive chorusRate %p", rate => {
            Singer.ToneActions.doChorus(rate, 2, 50, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Chorus rate must be greater than 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.chorusRate).toEqual([]);
        });

        it("should reject negative delayTime", () => {
            Singer.ToneActions.doChorus(1.5, -1, 50, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Chorus delay time must be greater than or equal to 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.delayTime).toEqual([]);
        });

        it("should accept delayTime of 0", () => {
            Singer.ToneActions.doChorus(1.5, 0, 50, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.stopTurtle).toBe(false);
            expect(targetTurtle.singer.chorusRate).toEqual([1.5]);
            expect(targetTurtle.singer.delayTime).toEqual([0]);
            expect(targetTurtle.singer.chorusDepth).toEqual([0.5]);
        });

        it("should keep JS API listener stack balanced when nested chorus, phaser, or tremolo rejects", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];

            // Outer tremolo registers its listener on mouse.MB.listeners
            Singer.ToneActions.doTremolo(5, 50, 0);
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);

            // Inner rejected chorus, phaser, and tremolo push null placeholders for ENDFLOWCOMMAND
            Singer.ToneActions.doChorus(0, 2, 50, 0);
            expect(mouse.MB.listeners.pop()).toBeNull();
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);

            Singer.ToneActions.doPhaser(0, 3, 100, 0);
            expect(mouse.MB.listeners.pop()).toBeNull();
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);

            Singer.ToneActions.doTremolo(0, 50, 0);
            expect(mouse.MB.listeners.pop()).toBeNull();
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);

            // Non-finite (NaN) rejections also push null placeholders
            Singer.ToneActions.doChorus(NaN, 2, 50, 0);
            expect(mouse.MB.listeners.pop()).toBeNull();
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);

            Singer.ToneActions.doPhaser(NaN, 3, 100, 0);
            expect(mouse.MB.listeners.pop()).toBeNull();
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);

            Singer.ToneActions.doTremolo(NaN, 50, 0);
            expect(mouse.MB.listeners.pop()).toBeNull();
            expect(mouse.MB.listeners).toEqual(["_tremolo_0_undefined"]);
        });
    });

    describe("doPhaser", () => {
        it("should apply phaser effect correctly", () => {
            Singer.ToneActions.doPhaser(2, 3, 100, 0, 1);
            expect(targetTurtle.singer.rate).toContain(2);
            expect(targetTurtle.singer.octaves).toContain(3);
            expect(targetTurtle.singer.baseFrequency).toContain(100);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_phaser_0_1");

            if (listenerCallbacks["_phaser_0_1"]) {
                listenerCallbacks["_phaser_0_1"]();
                expect(targetTurtle.singer.rate.length).toBe(0);
                expect(targetTurtle.singer.octaves.length).toBe(0);
                expect(targetTurtle.singer.baseFrequency.length).toBe(0);
            }
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doPhaser(2, 3, 100, 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_phaser_0_999");
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doPhaser(2, 3, 100, 0);
            expect(mouse.MB.listeners).not.toContain("_phaser_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doPhaser(2, 3, 100, 0);
            expect(mouse.MB.listeners).toContain("_phaser_0_undefined");
            listenerCallbacks["_phaser_0_undefined"]();
            expect(targetTurtle.singer.rate.length).toBe(0);
        });

        it("should give nested Phaser blocks their own cleanup listener", () => {
            Singer.ToneActions.doPhaser(2, 3, 100, 0, 1);
            Singer.ToneActions.doPhaser(4, 5, 200, 0, 2);
            expect(targetTurtle.singer.rate).toEqual([2, 4]);
            expect(targetTurtle.singer.octaves).toEqual([3, 5]);
            expect(targetTurtle.singer.baseFrequency).toEqual([100, 200]);

            listenerCallbacks["_phaser_0_2"]();
            expect(targetTurtle.singer.rate).toEqual([2]);
            expect(targetTurtle.singer.octaves).toEqual([3]);
            expect(targetTurtle.singer.baseFrequency).toEqual([100]);

            listenerCallbacks["_phaser_0_1"]();
            expect(targetTurtle.singer.rate).toEqual([]);
            expect(targetTurtle.singer.octaves).toEqual([]);
            expect(targetTurtle.singer.baseFrequency).toEqual([]);
        });

        it.each([0, -1])("should reject non-positive phaser rate %p", rate => {
            Singer.ToneActions.doPhaser(rate, 3, 100, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Phaser rate must be greater than 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.rate).toEqual([]);
        });

        it("should reject negative phaser octaves", () => {
            Singer.ToneActions.doPhaser(2, -1, 100, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Phaser octaves must be greater than or equal to 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.octaves).toEqual([]);
        });

        it("should accept phaser octaves of 0", () => {
            Singer.ToneActions.doPhaser(2, 0, 100, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.stopTurtle).toBe(false);
            expect(targetTurtle.singer.rate).toEqual([2]);
            expect(targetTurtle.singer.octaves).toEqual([0]);
            expect(targetTurtle.singer.baseFrequency).toEqual([100]);
        });

        it.each([0, -100])("should reject non-positive phaser baseFrequency %p", freq => {
            Singer.ToneActions.doPhaser(2, 3, freq, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Phaser base frequency must be greater than 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.baseFrequency).toEqual([]);
        });
    });

    describe("doTremolo", () => {
        it("should apply tremolo effect correctly", () => {
            Singer.ToneActions.doTremolo(5, 50, 0, 1);
            expect(targetTurtle.singer.tremoloFrequency).toContain(5);
            expect(targetTurtle.singer.tremoloDepth).toContain(0.5);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_tremolo_0_1");
            if (listenerCallbacks["_tremolo_0_1"]) {
                listenerCallbacks["_tremolo_0_1"]();
                expect(targetTurtle.singer.tremoloFrequency.length).toBe(0);
                expect(targetTurtle.singer.tremoloDepth.length).toBe(0);
            }
        });

        it("should show error for invalid tremolo depth", () => {
            Singer.ToneActions.doTremolo(5, 150, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Depth is out of range.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.tremoloFrequency).toEqual([]);
            expect(targetTurtle.singer.tremoloDepth).toEqual([]);
        });

        it("should show error for negative tremolo depth", () => {
            Singer.ToneActions.doTremolo(5, -50, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Depth is out of range.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.tremoloFrequency).toEqual([]);
            expect(targetTurtle.singer.tremoloDepth).toEqual([]);
        });

        it("should accept tremolo depth at the lower boundary (0)", () => {
            Singer.ToneActions.doTremolo(5, 0, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.tremoloDepth).toContain(0);
        });

        it("should accept tremolo depth at the upper boundary (100)", () => {
            Singer.ToneActions.doTremolo(5, 100, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.tremoloDepth).toContain(1);
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doTremolo(5, 50, 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_tremolo_0_999");
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doTremolo(5, 50, 0);
            expect(mouse.MB.listeners).not.toContain("_tremolo_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doTremolo(5, 50, 0);
            expect(mouse.MB.listeners).toContain("_tremolo_0_undefined");
            listenerCallbacks["_tremolo_0_undefined"]();
            expect(targetTurtle.singer.tremoloFrequency.length).toBe(0);
        });

        it("should give nested Tremolo blocks their own cleanup listener", () => {
            Singer.ToneActions.doTremolo(5, 50, 0, 1);
            Singer.ToneActions.doTremolo(10, 80, 0, 2);
            expect(targetTurtle.singer.tremoloFrequency).toEqual([5, 10]);
            expect(targetTurtle.singer.tremoloDepth).toEqual([0.5, 0.8]);

            listenerCallbacks["_tremolo_0_2"]();
            expect(targetTurtle.singer.tremoloFrequency).toEqual([5]);
            expect(targetTurtle.singer.tremoloDepth).toEqual([0.5]);

            listenerCallbacks["_tremolo_0_1"]();
            expect(targetTurtle.singer.tremoloFrequency).toEqual([]);
            expect(targetTurtle.singer.tremoloDepth).toEqual([]);
        });

        it.each([0, -5])("should reject non-positive tremolo frequency %p", freq => {
            Singer.ToneActions.doTremolo(freq, 50, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Tremolo frequency must be greater than 0.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.tremoloFrequency).toEqual([]);
        });
    });

    describe("doDistortion", () => {
        it("should apply distortion effect correctly", () => {
            Singer.ToneActions.doDistortion(50, 0, 1);
            expect(targetTurtle.singer.distortionAmount).toContain(0.5);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_distortion_0_1");
            if (listenerCallbacks["_distortion_0_1"]) {
                listenerCallbacks["_distortion_0_1"]();
                expect(targetTurtle.singer.distortionAmount.length).toBe(0);
            }
        });

        it("should show error for invalid distortion amount", () => {
            Singer.ToneActions.doDistortion(150, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Distortion must be from 0 to 100.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.distortionAmount).toEqual([]);
        });

        it("should show error for negative distortion amount", () => {
            Singer.ToneActions.doDistortion(-10, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Distortion must be from 0 to 100.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.distortionAmount).toEqual([]);
        });

        it("should accept distortion at the lower boundary (0)", () => {
            Singer.ToneActions.doDistortion(0, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.distortionAmount).toContain(0);
        });

        it("should accept distortion at the upper boundary (100)", () => {
            Singer.ToneActions.doDistortion(100, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(targetTurtle.singer.distortionAmount).toContain(1);
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doDistortion(50, 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_distortion_0_999");
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doDistortion(50, 0);
            expect(mouse.MB.listeners).not.toContain("_distortion_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doDistortion(50, 0);
            expect(mouse.MB.listeners).toContain("_distortion_0_undefined");
            listenerCallbacks["_distortion_0_undefined"]();
            expect(targetTurtle.singer.distortionAmount.length).toBe(0);
        });

        it("should give nested Distortion blocks their own cleanup listener", () => {
            Singer.ToneActions.doDistortion(50, 0, 1);
            Singer.ToneActions.doDistortion(80, 0, 2);
            expect(targetTurtle.singer.distortionAmount).toEqual([0.5, 0.8]);

            listenerCallbacks["_distortion_0_2"]();
            expect(targetTurtle.singer.distortionAmount).toEqual([0.5]);

            listenerCallbacks["_distortion_0_1"]();
            expect(targetTurtle.singer.distortionAmount).toEqual([]);
        });
    });

    describe("doHarmonic", () => {
        it("should apply harmonic effect correctly", () => {
            const blk = 1;
            const harmonic = 2;

            Singer.ToneActions.doHarmonic(harmonic, 0, blk);

            expect(activity.logo.notation.notationBeginHarmonics).toHaveBeenCalledWith(0);
            expect(targetTurtle.singer.partials).toHaveLength(1);
            expect(targetTurtle.singer.partials[0]).toEqual([0, 0, 1]);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(1, 0, "_harmonic_0_1");

            if (listenerCallbacks["_harmonic_0_1"]) {
                listenerCallbacks["_harmonic_0_1"]();
                expect(targetTurtle.singer.inHarmonic.length).toBe(0);
                expect(targetTurtle.singer.partials.length).toBe(0);
                expect(activity.logo.notation.notationEndHarmonics).toHaveBeenCalledWith(0);
            }
        });

        it("should show error for invalid harmonic value", () => {
            Singer.ToneActions.doHarmonic(-1, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Partial must be greater than or equal to 0."
            );
            expect(activity.logo.stopTurtle).toBe(true);
        });

        it("should show error for non-numeric harmonic value", () => {
            Singer.ToneActions.doHarmonic("not a number", 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Partial must be greater than or equal to 0."
            );
            expect(activity.logo.stopTurtle).toBe(true);
        });

        it("should show error for NaN harmonic value", () => {
            Singer.ToneActions.doHarmonic(NaN, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Partial must be greater than or equal to 0."
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.partials).toHaveLength(0);
        });

        it.each([1223, 1e9, Infinity])("should reject out-of-range harmonic %p", value => {
            Singer.ToneActions.doHarmonic(value, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Partial must be less than or equal to 1222.",
                1
            );
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.partials).toHaveLength(0);
        });

        it("should accept the largest harmonic value", () => {
            Singer.ToneActions.doHarmonic(1222, 0, 1);
            expect(targetTurtle.singer.partials[0]).toHaveLength(1223);
            expect(last(targetTurtle.singer.partials[0])).toBe(1);
        });

        it("should handle zero harmonic value", () => {
            Singer.ToneActions.doHarmonic(0, 0, 1);
            expect(targetTurtle.singer.partials).toHaveLength(1);
            expect(targetTurtle.singer.partials[0]).toEqual([1]);
        });

        it("should not call setDispatchBlock when blk is not in blockList", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doHarmonic(2, 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mouse.MB.listeners).toContain("_harmonic_0_999");
        });

        it("should NOT register a mouse listener when blk is undefined", () => {
            MusicBlocks.isRun = false;
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doHarmonic(2, 0);
            expect(mouse.MB.listeners).not.toContain("_harmonic_0_undefined");
            MusicBlocks.isRun = true;
        });

        it("should register a mouse listener when blk is undefined and running", () => {
            const mouse = Mouse.getMouseFromTurtle(targetTurtle);
            mouse.MB.listeners = [];
            Singer.ToneActions.doHarmonic(2, 0);
            expect(mouse.MB.listeners).toContain("_harmonic_0_undefined");
            listenerCallbacks["_harmonic_0_undefined"]();
            expect(targetTurtle.singer.inHarmonic.length).toBe(0);
            expect(targetTurtle.singer.partials.length).toBe(0);
        });

        it("should reject fractional harmonic values", () => {
            Singer.ToneActions.doHarmonic(1.5, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Partial must be a whole number.", 1);
            expect(activity.logo.stopTurtle).toBe(true);
            expect(targetTurtle.singer.partials).toHaveLength(0);
        });
    });

    describe("defFMSynth", () => {
        it("should define FM synth correctly", () => {
            Singer.ToneActions.defFMSynth(10, 0, 1);
            expect(activity.logo.timbre.FMSynthParams).toEqual([10]);
            expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "default-voice",
                "fmsynth",
                { modulationIndex: 10 }
            );
        });

        it("should handle null modulationIndex", () => {
            Singer.ToneActions.defFMSynth(null, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.FMSynthParams).toEqual([10]);
        });

        it("should handle non-numeric modulationIndex", () => {
            Singer.ToneActions.defFMSynth("string", 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.FMSynthParams).toEqual([10]);
        });

        it.each([NaN, Infinity, -Infinity])(
            "reports Missing input and falls back to 10 for non-finite modulationIndex %p",
            nonFinite => {
                Singer.ToneActions.defFMSynth(nonFinite, 0, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
                expect(activity.logo.timbre.FMSynthParams).toEqual([10]);
                expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    "default-voice",
                    "fmsynth",
                    { modulationIndex: 10 }
                );
            }
        );

        it("should handle negative modulationIndex", () => {
            Singer.ToneActions.defFMSynth(-10, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("The input cannot be negative.");
            expect(activity.logo.timbre.FMSynthParams).toEqual([10]);
        });

        it("should accept modulationIndex at the boundary (0) without a negative-input error", () => {
            Singer.ToneActions.defFMSynth(0, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.timbre.FMSynthParams).toEqual([0]);
        });

        it("should show error and halt when oscillators exist", () => {
            activity.logo.timbre.osc = [{}];
            Singer.ToneActions.defFMSynth(10, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Unable to use synth due to existing oscillator."
            );
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });

        it("should not create parameters when not in timbre mode", () => {
            activity.logo.inTimbre = false;
            Singer.ToneActions.defFMSynth(10, 0, 1);
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });

        it("should ignore a pre-existing oscillator when not in timbre mode", () => {
            activity.logo.inTimbre = false;
            activity.logo.timbre.osc = [{}];
            Singer.ToneActions.defFMSynth(10, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });
    });

    describe("defAMSynth", () => {
        it("should define AM synth correctly", () => {
            Singer.ToneActions.defAMSynth(5, 0, 1);
            expect(activity.logo.timbre.AMSynthParams).toEqual([5]);
            expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "default-voice",
                "amsynth",
                { harmonicity: 5 }
            );
        });

        it("should handle null harmonicity", () => {
            Singer.ToneActions.defAMSynth(null, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.AMSynthParams).toEqual([1]);
        });

        it("should handle non-numeric harmonicity", () => {
            Singer.ToneActions.defAMSynth("string", 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.AMSynthParams).toEqual([1]);
        });

        it.each([NaN, Infinity, -Infinity])(
            "reports Missing input and falls back to 1 for non-finite harmonicity %p",
            nonFinite => {
                Singer.ToneActions.defAMSynth(nonFinite, 0, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
                expect(activity.logo.timbre.AMSynthParams).toEqual([1]);
                expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    "default-voice",
                    "amsynth",
                    { harmonicity: 1 }
                );
            }
        );

        it("should handle negative harmonicity", () => {
            Singer.ToneActions.defAMSynth(-5, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("The input cannot be negative.");
            expect(activity.logo.timbre.AMSynthParams).toEqual([5]);
        });

        it("should accept harmonicity at the boundary (0) without a negative-input error", () => {
            Singer.ToneActions.defAMSynth(0, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.timbre.AMSynthParams).toEqual([0]);
        });

        it("should show error and halt when oscillators exist", () => {
            activity.logo.timbre.osc = [{}];
            Singer.ToneActions.defAMSynth(5, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Unable to use synth due to existing oscillator."
            );
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });

        it("should not create parameters when not in timbre mode", () => {
            activity.logo.inTimbre = false;
            Singer.ToneActions.defAMSynth(5, 0, 1);
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });

        it("should ignore a pre-existing oscillator when not in timbre mode", () => {
            activity.logo.inTimbre = false;
            activity.logo.timbre.osc = [{}];
            Singer.ToneActions.defAMSynth(5, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });
    });

    describe("defDuoSynth", () => {
        it("should define Duo synth correctly", () => {
            Singer.ToneActions.defDuoSynth(10, 20, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 20]);
            expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "default-voice",
                "duosynth",
                { vibratoRate: 10, vibratoAmount: 0.2 }
            );
        });

        it("should handle null vibratoRate", () => {
            Singer.ToneActions.defDuoSynth(null, 20, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 20]);
        });

        it("should handle non-numeric vibratoRate", () => {
            Singer.ToneActions.defDuoSynth("string", 20, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 20]);
        });

        it("should handle null vibratoAmount", () => {
            Singer.ToneActions.defDuoSynth(10, null, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 50]);
        });

        it("should handle non-numeric vibratoAmount", () => {
            Singer.ToneActions.defDuoSynth(10, "string", 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 50]);
        });

        it("should handle negative inputs correctly", () => {
            Singer.ToneActions.defDuoSynth(-10, -20, 0, 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 20]);
        });

        it.each([NaN, Infinity, -Infinity])(
            "falls back to finite defaults when Duo synth inputs are non-finite %p",
            nonFinite => {
                Singer.ToneActions.defDuoSynth(nonFinite, nonFinite, 0, 1);
                expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
                expect(activity.logo.timbre.duoSynthParams).toEqual([10, 50]);
                expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    "default-voice",
                    "duosynth",
                    { vibratoRate: 10, vibratoAmount: 0.5 }
                );
            }
        );

        it("falls back only vibratoRate when vibratoRate is NaN and vibratoAmount is valid", () => {
            Singer.ToneActions.defDuoSynth(NaN, 20, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([10, 20]);
            expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "default-voice",
                "duosynth",
                { vibratoRate: 10, vibratoAmount: 0.2 }
            );
        });

        it("falls back only vibratoAmount when vibratoAmount is Infinity and vibratoRate is valid", () => {
            Singer.ToneActions.defDuoSynth(7, Infinity, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith("Missing input", 1);
            expect(activity.logo.timbre.duoSynthParams).toEqual([7, 50]);
            expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "default-voice",
                "duosynth",
                { vibratoRate: 7, vibratoAmount: 0.5 }
            );
        });

        it("preserves zero inputs without falling back to defaults", () => {
            Singer.ToneActions.defDuoSynth(0, 0, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.timbre.duoSynthParams).toEqual([0, 0]);
            expect(activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "default-voice",
                "duosynth",
                { vibratoRate: 0, vibratoAmount: 0 }
            );
        });

        it("should show error and halt when oscillators exist", () => {
            activity.logo.timbre.osc = [{}];
            Singer.ToneActions.defDuoSynth(10, 20, 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Unable to use synth due to existing oscillator."
            );
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });

        it("should not create parameters when not in timbre mode", () => {
            activity.logo.inTimbre = false;
            Singer.ToneActions.defDuoSynth(10, 20, 0, 1);
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });

        it("should ignore a pre-existing oscillator when not in timbre mode", () => {
            activity.logo.inTimbre = false;
            activity.logo.timbre.osc = [{}];
            Singer.ToneActions.defDuoSynth(10, 20, 0, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.logo.synth.createSynth).not.toHaveBeenCalled();
        });
    });
});
