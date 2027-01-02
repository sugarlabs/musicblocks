/**
 * MusicBlocks
 *
 * @author Om-A-osc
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
global.announceToScreenReader = jest.fn();
global.instruments = [{}];
global.TunerUtils = {
    calculatePlaybackRate: jest.fn(),
    frequencyToPitch: jest.fn(),
    frequencyToNote: jest.fn()
};

global.cancelAnimationFrame = jest.fn();
global.setTimeout = setTimeout;
global.Tone = {
    Analyser: jest.fn(() => ({
        connect: jest.fn(),
        dispose: jest.fn()
    }))
};
global.requestAnimationFrame = jest.fn(() => 1);
global.A0 = 27.5;
global.pitchToNumber = jest.fn(() => 57);
global.CUSTOMSAMPLES = [];
global.DRUMS = ["kick", "snare"];
global.platformColor = {
    pitchWheelcolors: ["#111", "#222", "#333", "#444", "#555", "#666", "#777"],
    accidentalsWheelcolors: ["#111", "#222", "#333", "#444", "#555"],
    accidentalsWheelcolorspush: "#999",
    octavesWheelcolors: ["#111", "#222", "#333", "#444", "#555"],
    exitWheelcolors: ["#000", "#000"],
    textColor: "#000"
};
global.slicePath = () => ({
    DonutSlice: "DonutSlice",
    DonutSliceCustomization: () => ({})
});
global.wheelnav = function WheelNav() {
    this.raphael = {};
    this.navItems = [];
    this.colors = [];
    this.createWheel = labels => {
        this.navItems = labels.map(label => ({
            title: label,
            navItem: { hide: jest.fn() }
        }));
    };
    this.setTooltips = jest.fn();
    this.navigateWheel = jest.fn();
    this.removeWheel = jest.fn();
};
global.getVoiceSynthName = jest.fn(() => "voice");
global.Singer = { ToneActions: { setTimbre: jest.fn() } };
global.docById = id => document.getElementById(id);
global.docByClass = cls => document.getElementsByClassName(cls);
global.alert = jest.fn();
// The Sampler's tuner (js/widgets/tuner.js); each widget gets its own.
global.Tuner = function () {
    this.startTuner = jest.fn().mockResolvedValue();
    this.stopTuner = jest.fn();
};
global.TunerDisplay = class {
    constructor(canvas, width, height) {
        this.canvas = canvas;
        this.width = width;
        this.height = height;
        this.update = jest.fn();
    }
};

global.ManagedTimer = require("../../utils/ManagedTimer.js");

// The widget's methods live in these modules and are installed by the constructor,
// so they must be global before a widget is made, as in the browser.
global.SamplerBlocks = require("../SamplerBlocks.js");
global.SamplerPlayback = require("../SamplerPlayback.js");
global.SamplerPitch = require("../SamplerPitch.js");
global.SamplerFiles = require("../SamplerFiles.js");
global.SamplerUI = require("../SamplerUI.js");
global.SamplerPieMenu = require("../SamplerPieMenu.js");
global.SamplerCanvas = require("../SamplerCanvas.js");
global.SamplerTuner = require("../SamplerTuner.js");
const { SampleWidget, PitchSmoother, resolveBackendURL } = require("../sampler.js");
// resolveBackendURL is a top-level function in sampler.js, so it's global in the browser too.
global.resolveBackendURL = resolveBackendURL;

describe("resolveBackendURL", () => {
    test("returns window.AI_SAMPLE_ENDPOINT when defined and strips trailing slashes", () => {
        window.AI_SAMPLE_ENDPOINT = "https://custom.endpoint.org///";
        expect(resolveBackendURL()).toBe("https://custom.endpoint.org");
        delete window.AI_SAMPLE_ENDPOINT;
    });

    test("respects backend query param override and strips trailing slashes", () => {
        expect(resolveBackendURL({ search: "?backend=http://custom-api:9000/" })).toBe(
            "http://custom-api:9000"
        );

        expect(
            resolveBackendURL({
                search: "?backend_url=https://staging.musicblocks.sugarlabs.org///"
            })
        ).toBe("https://staging.musicblocks.sugarlabs.org");
    });

    test("returns empty string when no endpoint is configured", () => {
        delete window.AI_SAMPLE_ENDPOINT;
        expect(resolveBackendURL(null)).toBe("");
        expect(resolveBackendURL({})).toBe("");
        expect(resolveBackendURL({ search: "" })).toBe("");
    });
});

describe("SampleWidget.dependencies", () => {
    test("includes the tuner module used by the sampler", () => {
        expect(SampleWidget.dependencies).toEqual([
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
        ]);
    });
});

describe("Sampler Widget", () => {
    let originalFetch;

    beforeAll(() => {
        originalFetch = global.fetch;
        if (!HTMLCanvasElement.prototype.getContext) {
            HTMLCanvasElement.prototype.getContext = jest.fn();
        }
        HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
            clearRect: jest.fn(),
            fillRect: jest.fn(),
            fillText: jest.fn(),
            beginPath: jest.fn(),
            moveTo: jest.fn(),
            lineTo: jest.fn(),
            stroke: jest.fn()
        }));
    });

    beforeEach(() => {
        jest.clearAllMocks();
        global.instruments = [{}];
        global.CUSTOMSAMPLES = [];
        global.SHARP = "#";
        global.FLAT = "b";
        global.DOUBLESHARP = "x";
        global.DOUBLEFLAT = "bb";
        global.NATURAL = "n";
        window.AI_SAMPLE_ENDPOINT = "https://samples.example";

        document.body.innerHTML = `
            <div id="wheelDiv"></div>
            <div id="wheelDivptm"></div>
            <input id="myOpenAll" type="file" />
        `;
    });

    afterEach(() => {
        global.fetch = originalFetch;
        delete window.AI_SAMPLE_ENDPOINT;
        jest.useRealTimers();
    });

    describe("PitchSmoother", () => {
        test("smooths pitches and drops outliers", () => {
            const smoother = new PitchSmoother(5);
            smoother.addPitch(100);
            smoother.addPitch(101);
            smoother.addPitch(99);
            smoother.addPitch(5000);
            smoother.addPitch(102);

            const smoothed = smoother.getSmoothedPitch();
            expect(smoothed).toBeCloseTo(100.5, 1);
        });

        test("ignores non-positive pitches and resets history", () => {
            const smoother = new PitchSmoother(3);
            smoother.addPitch(0);
            smoother.addPitch(-20);

            expect(smoother.getSmoothedPitch()).toBe(-1);

            smoother.addPitch(200);
            expect(smoother.getSmoothedPitch()).toBe(200);

            smoother.reset();
            expect(smoother.getSmoothedPitch()).toBe(-1);
        });
    });

    describe("SampleWidget methods", () => {
        let widget;
        let mockActivity;
        let widgetWindow;
        let realSetTimbre;
        let realUpdateBlocks;
        let realPlayDelayedSample;
        let realEndPlaying;

        beforeEach(() => {
            widget = new SampleWidget();
            widget.drawVisualIDs = {};
            realSetTimbre = widget.setTimbre;
            realUpdateBlocks = widget._updateBlocks;
            realPlayDelayedSample = widget._playDelayedSample;
            realEndPlaying = widget._endPlaying;
            const widgetBody = document.createElement("div");
            const widgetFrame = document.createElement("div");
            widgetBody.getBoundingClientRect = () => ({ width: 800, height: 500 });
            widgetFrame.getBoundingClientRect = () => ({ height: 500 });
            const toolbar = document.createElement("div");
            document.body.appendChild(document.createElement("canvas"));
            document.body.appendChild(widgetBody);
            const buttons = [];
            widgetWindow = {
                _toolbar: toolbar,
                addButton: jest.fn((icon, size, tip) => {
                    const btn = document.createElement("button");
                    const img = { src: icon };
                    btn.getElementsByTagName = jest.fn(tag => (tag === "img" ? [img] : []));
                    btn.classList = { add: jest.fn(), remove: jest.fn() };
                    btn.tip = tip;
                    buttons.push(btn);
                    return btn;
                }),
                clearScreen: jest.fn(),
                getWidgetBody: jest.fn(() => widgetBody),
                getWidgetFrame: jest.fn(() => widgetFrame),
                isMaximized: jest.fn(() => false),
                clear: jest.fn(),
                show: jest.fn(),
                unroll: jest.fn(),
                sendToCenter: jest.fn(),
                destroy: jest.fn(),
                _buttons: buttons
            };
            window.widgetWindows = {
                windowFor: jest.fn(() => widgetWindow)
            };
            mockActivity = {
                logo: {
                    synth: {
                        trigger: jest.fn(),
                        loadSynth: jest.fn(),
                        startRecording: jest.fn().mockResolvedValue(),
                        stopRecording: jest.fn().mockResolvedValue("recording-url"),
                        LiveWaveForm: jest.fn(),
                        playRecording: jest.fn(),
                        stopPlayBackRecording: jest.fn(),
                        getWaveFormValues: jest.fn(() => [0, 0.5, -0.5]),
                        startRecordingTimer: jest.fn()
                    }
                },
                canvas: { width: 1000, height: 800 },
                getStageScale: () => 1,
                textMsg: jest.fn(),
                errorMsg: jest.fn()
            };
            global.activity = mockActivity;
            widget.activity = mockActivity;
            widget._updateBlocks = jest.fn();
            widget._playDelayedSample = jest.fn();
            widget.setTimbre = jest.fn();
            widget.pitchBtn = { value: "" };
            widget.frequencyDisplay = { textContent: "" };
        });

        test("toggleTuner toggles state, updates icon, and rescales", () => {
            const img = { src: "" };
            widget._tunerBtn = {
                getElementsByTagName: jest.fn(() => [img])
            };
            widget._scale = jest.fn();

            expect(widget.tunerEnabled).toBe(false);
            widget.toggleTuner();
            expect(widget.tunerEnabled).toBe(true);
            expect(img.src).toBe("header-icons/tuner-active.svg");
            expect(widget._scale).toHaveBeenCalledTimes(1);

            widget.toggleTuner();
            expect(widget.tunerEnabled).toBe(false);
            expect(img.src).toBe("header-icons/tuner.svg");
            expect(widget._scale).toHaveBeenCalledTimes(2);
        });

        test("applyCentsAdjustment sets playback rate when instrument exists", () => {
            widget.sampleName = "customsample_test";
            widget.originalSampleName = "test";
            widget.centsValue = 25;

            const playbackRate = { value: 1 };
            global.instruments[0].customsample_test = { playbackRate };
            global.TunerUtils.calculatePlaybackRate.mockReturnValue(1.5);

            widget.applyCentsAdjustment();

            expect(global.TunerUtils.calculatePlaybackRate).toHaveBeenCalledWith(0, 25);
            expect(playbackRate.value).toBe(1.5);
        });

        test("stopPitchDetection releases audio resources", async () => {
            const trackStop = jest.fn();
            const close = jest.fn().mockResolvedValue();
            widget.pitchDetectionAnimationId = 101;
            widget.pitchDetectionStream = { getTracks: () => [{ stop: trackStop }] };
            widget.pitchDetectionAudioContext = { close };
            widget.isPitchDetectionRunning = true;

            widget.stopPitchDetection();

            expect(global.cancelAnimationFrame).toHaveBeenCalledWith(101);
            expect(trackStop).toHaveBeenCalled();
            expect(close).toHaveBeenCalled();
            expect(widget.pitchDetectionAnimationId).toBeNull();
            expect(widget.pitchDetectionStream).toBeNull();
            expect(widget.pitchDetectionAudioContext).toBeNull();
            expect(widget.isPitchDetectionRunning).toBe(false);
        });

        test("applyCentAdjustment updates playbackRate and restarts when playing", () => {
            jest.useFakeTimers();
            const playbackRate = { value: 1 };
            widget.sampleName = "customsample_test";
            widget.originalSampleName = "test";
            global.instruments[0].customsample_test = { playbackRate };
            widget.isMoving = true;
            widget.pause = jest.fn();
            widget._playReferencePitch = jest.fn();

            widget.applyCentAdjustment(120);

            expect(widget.centAdjustmentValue).toBe(120);
            expect(playbackRate.value).toBeCloseTo(Math.pow(2, 120 / 1200), 6);
            expect(widget.pause).toHaveBeenCalled();

            jest.runOnlyPendingTimers();
            expect(widget._playReferencePitch).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("_parseSamplePitch sets pitch, accidental, and octave centers", () => {
            widget.samplePitch = "re#";
            widget.sampleOctave = "3";
            widget._parseSamplePitch();
            expect(widget.pitchCenter).toBe(1);
            expect(widget.accidentalCenter).toBe(3);
            expect(widget.octaveCenter).toBe(3);

            widget.samplePitch = "sobb";
            widget.sampleOctave = "5";
            widget._parseSamplePitch();
            expect(widget.pitchCenter).toBe(4);
            expect(widget.accidentalCenter).toBe(1);
            expect(widget.octaveCenter).toBe(5);
        });

        test("_calculateFrequency uses pitch centers to compute frequency", () => {
            widget.pitchCenter = 5; // A
            widget.accidentalCenter = 2; // natural
            widget.octaveCenter = 4;

            expect(widget._calculateFrequency()).toBe(440);
        });

        test("_calculateFrequency accounts for accidentals", () => {
            widget.pitchCenter = 5; // A
            widget.octaveCenter = 4;
            widget.accidentalCenter = 3; // sharp
            expect(widget._calculateFrequency()).toBe(466);
            widget.accidentalCenter = 1; // flat
            expect(widget._calculateFrequency()).toBe(415);
        });

        test("_updateSamplePitchValues builds sample pitch and octave", () => {
            widget.pitchCenter = 3; // fa
            widget.accidentalCenter = 4; // sharp
            widget.octaveCenter = 6;

            widget._updateSamplePitchValues();
            expect(widget.samplePitch).toBe("fax");
            expect(widget.sampleOctave).toBe("6");
        });

        test("getPitchName updates pitch name and frequency display", () => {
            widget.pitchCenter = 5; // A
            widget.accidentalCenter = 2;
            widget.octaveCenter = 4;

            const name = widget.getPitchName();
            expect(name).toBe("A4");
            expect(widget.pitchBtn.value).toBe("A4");
            expect(widget.frequencyDisplay.textContent).toBe("440 Hz");
        });

        test("_playReferencePitch triggers reference synth and schedules sample", () => {
            widget.pitchCenter = 5;
            widget.accidentalCenter = 2;
            widget.octaveCenter = 4;

            widget._playReferencePitch();

            expect(widget._updateBlocks).toHaveBeenCalled();
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                [440],
                0.5,
                "electronic synth",
                null,
                null,
                false
            );
            expect(widget.setTimbre).toHaveBeenCalled();
            expect(widget._playDelayedSample).toHaveBeenCalled();
        });

        test("_playSample loads synth, computes cent-adjusted frequency, and triggers playback", () => {
            widget.sampleName = "customsample_test";
            widget.originalSampleName = "test";
            widget.sampleLength = 1200;
            widget.centAdjustmentValue = 120;
            widget.reconnectSynthsToAnalyser = jest.fn();

            const instrument = { connect: jest.fn() };
            global.instruments[0] = {};
            global.TunerUtils.frequencyToPitch.mockReturnValue({ note: "A4", cents: 0 });

            mockActivity.logo.synth.loadSynth.mockImplementation(() => {
                global.instruments[0].customsample_test = instrument;
            });

            widget._playSample();

            expect(widget.reconnectSynthsToAnalyser).toHaveBeenCalled();
            expect(global.TunerUtils.frequencyToPitch).toHaveBeenCalled();
            expect(mockActivity.logo.synth.loadSynth).toHaveBeenCalledWith(0, "customsample_test");
            const expectedFrequency = 220 * Math.pow(2, 120 / 1200);
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                [expectedFrequency],
                1.2,
                "customsample_test",
                null,
                null,
                false
            );
        });

        test("_playSample reuses existing instrument without loadSynth", () => {
            widget.sampleName = "customsample_test";
            widget.originalSampleName = "test";
            widget.sampleLength = 1000;
            widget.reconnectSynthsToAnalyser = jest.fn();
            global.instruments[0] = { customsample_test: { connect: jest.fn() } };
            global.TunerUtils.frequencyToPitch.mockReturnValue({ note: "A4", cents: 0 });

            widget._playSample();

            expect(mockActivity.logo.synth.loadSynth).not.toHaveBeenCalled();
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
        });

        test("applyCentAdjustment logs debug when instrument missing", () => {
            const logSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
            widget.sampleName = "customsample_test";
            widget.originalSampleName = "test";
            widget.isMoving = false;

            widget.applyCentAdjustment(100);

            expect(logSpy).toHaveBeenCalled();
            logSpy.mockRestore();
        });

        test("reconnectSynthsToAnalyser sets up analysers and connects instruments", () => {
            widget.originalSampleName = "test";
            global.instruments[0] = {
                "electronic synth": { connect: jest.fn() },
                "customsample_test": { connect: jest.fn() }
            };

            widget.reconnectSynthsToAnalyser();

            expect(global.Tone.Analyser).toHaveBeenCalledTimes(2);
            expect(global.instruments[0]["electronic synth"].connect).toHaveBeenCalled();
            expect(global.instruments[0].customsample_test.connect).toHaveBeenCalled();
        });

        test("_updateBlocks updates related blocks and appends cent text", () => {
            widget._updateBlocks = realUpdateBlocks;
            widget.timbreBlock = 0;
            widget.sampleName = "sample";
            widget.sampleData = "data";
            widget.samplePitch = "la";
            widget.sampleOctave = "4";
            widget.centAdjustmentValue = 10;
            const mainSampleBlock = {
                value: null,
                updateCache: jest.fn(),
                connections: [null, 2, 3, 4],
                text: { text: "Sample" }
            };
            const audiofileBlock = { value: null, updateCache: jest.fn(), text: { text: "" } };
            const solfegeBlock = { value: null, updateCache: jest.fn(), text: { text: "" } };
            const octaveBlock = { value: null, updateCache: jest.fn(), text: { text: "" } };
            widget.activity = {
                blocks: {
                    blockList: [
                        { connections: [null, 1] },
                        mainSampleBlock,
                        audiofileBlock,
                        solfegeBlock,
                        octaveBlock
                    ]
                },
                refreshCanvas: jest.fn(),
                saveLocally: jest.fn()
            };

            widget._updateBlocks();

            expect(mainSampleBlock.value).toEqual(["sample", "data", "la", "4", 10]);
            expect(audiofileBlock.value).toEqual(["sample", "data"]);
            expect(solfegeBlock.value).toBe("la");
            expect(octaveBlock.value).toBe("4");
            expect(mainSampleBlock.text.text).toContain("10¢");
            expect(widget.activity.refreshCanvas).toHaveBeenCalled();
            expect(widget.activity.saveLocally).toHaveBeenCalled();
        });

        test("setTimbre triggers Singer.ToneActions.setTimbre", () => {
            widget.setTimbre = realSetTimbre;
            widget.sampleName = "name";
            widget.sampleData = "data";
            widget.timbreBlock = 3;

            widget.setTimbre();

            expect(global.Singer.ToneActions.setTimbre).toHaveBeenCalledWith(
                ["name_original", "data", "la", 4],
                0,
                3
            );
        });

        test("pause and resume update play state", () => {
            widget.playBtn = document.createElement("button");
            widget.pause();
            expect(widget.isMoving).toBe(false);

            widget.resume();
            expect(widget.isMoving).toBe(true);
        });

        test("pause cancels pending playback timers so they cannot fire after the widget stops", () => {
            jest.useFakeTimers();
            widget._timerManager = null;
            const playSpy = jest.fn();
            const endSpy = jest.fn();

            // Schedule both timers as the play chain would
            widget._playbackWaitTimeout = widget._setWidgetTimeout(playSpy, 500);
            widget._endPlayingTimeout = widget._setWidgetTimeout(endSpy, 1000);

            expect(widget._activeTimeouts.size).toBe(2);

            widget.pause();

            // Both timers must be cancelled and their IDs cleared
            expect(widget._playbackWaitTimeout).toBeNull();
            expect(widget._endPlayingTimeout).toBeNull();
            expect(widget._activeTimeouts.size).toBe(0);

            // Advance past both delays; neither callback should have fired
            jest.advanceTimersByTime(1500);
            expect(playSpy).not.toHaveBeenCalled();
            expect(endSpy).not.toHaveBeenCalled();

            jest.useRealTimers();
        });

        test("_usePitch/_useAccidental/_useOctave update centers", () => {
            widget._usePitch("mi");
            widget._useAccidental(global.SHARP);
            widget._useOctave("5");

            expect(widget.pitchCenter).toBe(2);
            expect(widget.accidentalCenter).toBe(3);
            expect(widget.octaveCenter).toBe(5);
        });

        test("getSampleLength and showSampleTypeError notify activity", () => {
            widget.activity = { errorMsg: jest.fn() };
            widget.sampleData = "x".repeat(1333334);
            widget.getSampleLength();
            expect(widget.activity.errorMsg).toHaveBeenCalled();

            widget.showSampleTypeError();
            expect(widget.activity.errorMsg).toHaveBeenCalledTimes(2);
        });

        test("__save and _saveSample generate blocks with cent adjustment", () => {
            jest.useFakeTimers();
            widget.activity = {
                blocks: { loadNewBlocks: jest.fn() }
            };
            global.activity = { textMsg: jest.fn() };
            widget.sampleName = "sample";
            widget.sampleData = "data";
            widget.samplePitch = "la";
            widget.sampleOctave = "4";
            widget.centAdjustmentValue = 7;
            widget._addSample = jest.fn();

            widget.__save();
            jest.advanceTimersByTime(1000);

            expect(widget._addSample).toHaveBeenCalled();
            expect(widget.activity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(global.activity.textMsg).toHaveBeenCalled();

            const saveSpy = jest.spyOn(widget, "__save");
            widget._saveSample();
            expect(saveSpy).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("_get_save_lock reflects state", () => {
            widget._save_lock = true;
            expect(widget._get_save_lock()).toBe(true);
            widget._save_lock = false;
            expect(widget._get_save_lock()).toBe(false);
        });

        test("_playDelayedSample and _endPlaying await helpers", async () => {
            widget._playDelayedSample = realPlayDelayedSample;
            widget._endPlaying = realEndPlaying;
            widget._waitAndPlaySample = jest.fn().mockResolvedValue("played");
            widget._waitAndEndPlaying = jest.fn().mockResolvedValue("ended");

            await widget._playDelayedSample();
            await widget._endPlaying();

            expect(widget._waitAndPlaySample).toHaveBeenCalled();
            expect(widget._waitAndEndPlaying).toHaveBeenCalled();
        });

        test("_waitAndPlaySample plays then ends after delay", async () => {
            jest.useFakeTimers();
            widget._playSample = jest.fn();
            widget._endPlaying = jest.fn();

            const promise = widget._waitAndPlaySample();
            jest.advanceTimersByTime(500);
            await promise;

            expect(widget._playSample).toHaveBeenCalled();
            expect(widget._endPlaying).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("_waitAndEndPlaying pauses after sample length", async () => {
            jest.useFakeTimers();
            widget.pause = jest.fn();
            widget.sampleLength = 250;

            const promise = widget._waitAndEndPlaying();
            jest.advanceTimersByTime(250);
            await promise;

            expect(widget.pause).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("_waitAndPlaySample cancels previous pending playback timeout before scheduling a new one", () => {
            jest.useFakeTimers();
            const clearTimeoutSpy = jest.spyOn(widget, "_clearWidgetTimeout");
            widget._playSample = jest.fn();
            widget._endPlaying = jest.fn();

            widget._waitAndPlaySample();
            const firstTimeoutId = widget._playbackWaitTimeout;
            expect(firstTimeoutId).not.toBeNull();

            widget._waitAndPlaySample();
            expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimeoutId);
            expect(widget._playbackWaitTimeout).not.toBe(firstTimeoutId);

            jest.advanceTimersByTime(500);
            expect(widget._playSample).toHaveBeenCalledTimes(1);

            jest.useRealTimers();
        });

        test("_waitAndEndPlaying cancels previous pending end timeout before scheduling a new one", () => {
            jest.useFakeTimers();
            const clearTimeoutSpy = jest.spyOn(widget, "_clearWidgetTimeout");
            widget.pause = jest.fn();
            widget.sampleLength = 250;

            widget._waitAndEndPlaying();
            const firstTimeoutId = widget._endPlayingTimeout;
            expect(firstTimeoutId).not.toBeNull();

            widget._waitAndEndPlaying();
            expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimeoutId);
            expect(widget._endPlayingTimeout).not.toBe(firstTimeoutId);

            jest.advanceTimersByTime(250);
            expect(widget.pause).toHaveBeenCalledTimes(1);

            jest.useRealTimers();
        });

        test("cent-adjustment restart followed by play cancels previous playback timeout and pause prevents firing", () => {
            jest.useFakeTimers();
            widget._playDelayedSample = realPlayDelayedSample;
            widget._playSample = jest.fn();
            widget._endPlaying = jest.fn();
            widget.setTimbre = jest.fn();
            widget._updateBlocks = jest.fn();

            // Simulate cent adjustment triggering a restart while playing
            widget.isMoving = true;
            widget.applyCentAdjustment(5);

            // Cent adjustment scheduled restartPitchTimeout for 100ms
            expect(widget._restartPitchTimeout).not.toBeNull();

            // Advance 100ms so restart runs _playReferencePitch -> _playDelayedSample -> _waitAndPlaySample
            jest.advanceTimersByTime(100);
            const firstPlaybackTimeout = widget._playbackWaitTimeout;
            expect(firstPlaybackTimeout).not.toBeNull();

            // User triggers play again before the first 500ms delay fires
            widget._playDelayedSample();
            expect(widget._playbackWaitTimeout).not.toBe(firstPlaybackTimeout);

            // Pause before the replacement timer fires
            widget.pause();
            expect(widget._playbackWaitTimeout).toBeNull();
            expect(widget._endPlayingTimeout).toBeNull();

            // Advance clock; neither callback should fire
            jest.advanceTimersByTime(1000);
            expect(widget._playSample).not.toHaveBeenCalled();

            jest.useRealTimers();
        });

        test("_scale resizes and redraws canvas", () => {
            const canvas = document.createElement("canvas");
            canvas.className = "samplerCanvas";
            widgetWindow.getWidgetBody().appendChild(canvas);
            widget.widgetWindow = widgetWindow;
            widget.makeCanvas = jest.fn();
            widget.reconnectSynthsToAnalyser = jest.fn();

            widget._scale();

            expect(widget.makeCanvas).toHaveBeenCalledWith(800, 400, 0, true);
            expect(widget.reconnectSynthsToAnalyser).toHaveBeenCalled();
        });

        test("_scale uses maximized dimensions", () => {
            const canvas = document.createElement("canvas");
            canvas.className = "samplerCanvas";
            widgetWindow.getWidgetBody().appendChild(canvas);
            widget.widgetWindow = widgetWindow;
            widgetWindow.isMaximized.mockReturnValue(true);
            widget.makeCanvas = jest.fn();
            widget.reconnectSynthsToAnalyser = jest.fn();

            widget._scale();

            expect(widget.makeCanvas).toHaveBeenCalledWith(800, 430, 0, true);
        });

        test("drag_and_drop wires drop handler to call handleFiles", () => {
            const samplerCanvas = document.createElement("canvas");
            samplerCanvas.className = "samplerCanvas";
            const dropHandlers = {};
            samplerCanvas.addEventListener = jest.fn((evt, handler) => {
                dropHandlers[evt] = handler;
            });
            widgetWindow.getWidgetBody().appendChild(samplerCanvas);
            widget.handleFiles = jest.fn();

            widget.drag_and_drop();

            const dropEvent = {
                preventDefault: jest.fn(),
                dataTransfer: { files: ["file"] }
            };
            dropHandlers.drop(dropEvent);
            expect(widget.handleFiles).toHaveBeenCalledWith("file");
        });

        test("_addSample updates or inserts custom samples", () => {
            widget.sampleName = "sample1";
            widget.sampleData = "data1";
            widget.samplePitch = "la";
            widget.sampleOctave = "4";
            widget.centAdjustmentValue = 5;
            widget._addSample();
            expect(global.CUSTOMSAMPLES).toHaveLength(1);
            expect(global.CUSTOMSAMPLES[0][0]).toBe("sample1");

            widget.sampleData = "data2";
            widget._addSample();
            expect(global.CUSTOMSAMPLES).toHaveLength(1);
            expect(global.CUSTOMSAMPLES[0][1]).toBe("data2");
        });

        test("init wires up buttons and handlers", async () => {
            const addSpy = jest.spyOn(HTMLCanvasElement.prototype, "addEventListener");
            const samplerCanvas = document.createElement("canvas");
            samplerCanvas.className = "samplerCanvas";
            widgetWindow.getWidgetBody().appendChild(samplerCanvas);

            const fileChooser = docById("myOpenAll");
            Object.defineProperty(fileChooser, "files", {
                value: [{ name: "sample.wav" }]
            });
            fileChooser.addEventListener = jest.fn((_, cb) => cb({}));
            fileChooser.removeEventListener = jest.fn();
            fileChooser.focus = jest.fn();
            fileChooser.click = jest.fn();
            window.scroll = jest.fn();

            widget.handleFiles = jest.fn();
            widget.resume = jest.fn();
            widget.pause = jest.fn();
            widget._playReferencePitch = jest.fn();

            widget.init(mockActivity, 1);
            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                widget,
                "sampler",
                "sampler"
            );

            widget.sampleName = "test";
            widget.playBtn.onclick();
            expect(widget.resume).toHaveBeenCalled();
            expect(widget._playReferencePitch).toHaveBeenCalled();

            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);

            // Reset for mic denial test
            widget.is_recording = false;
            mockActivity.logo.synth.startRecording.mockRejectedValueOnce(
                new Error("Permission denied")
            );
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(false);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(_("Microphone access denied."));

            // Resume normal recording for subsequent tests
            mockActivity.logo.synth.startRecording.mockResolvedValue();
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(false);

            widget.recordingURL = "recording-url";
            widget._addSample = jest.fn();
            widget._playbackBtn.onclick();
            expect(widget._addSample).toHaveBeenCalled();
            expect(widget._playbackBtn.getAttribute("aria-label")).toBe("Stop");
            widget._playbackBtn.onclick();
            expect(mockActivity.logo.synth.stopPlayBackRecording).toHaveBeenCalled();
            expect(widget._playbackBtn.getAttribute("aria-label")).toBe("Playback");

            await widget._tunerBtn.onclick();
            await widget._tunerBtn.onclick();

            widget.centsSliderBtn.onclick();
            const slider = docById("centAdjustmentContainer").querySelector("input[type=range]");
            slider.value = "10";
            slider.oninput();
            widget.centsSliderBtn.onclick();

            expect(addSpy).toHaveBeenCalled();
            addSpy.mockRestore();
        });

        test("playback resets its button when it completes synchronously", () => {
            widget.init(mockActivity, 1);
            widget.recordingURL = "recording-url";
            widget._addSample = jest.fn();
            mockActivity.logo.synth.playRecording.mockImplementationOnce(onComplete => {
                onComplete();
            });

            widget._playbackBtn.onclick();

            expect(widget.playback).toBe(false);
            expect(widget._playbackBtn.getAttribute("aria-label")).toBe("Playback");
        });

        test("playback resets its button when it completes naturally", () => {
            widget.init(mockActivity, 1);
            widget.recordingURL = "recording-url";
            widget._addSample = jest.fn();
            let onComplete;
            mockActivity.logo.synth.playRecording.mockImplementationOnce(cb => {
                onComplete = cb;
            });

            widget._playbackBtn.onclick();
            expect(widget.playback).toBe(true);
            expect(widget._playbackBtn.getAttribute("aria-label")).toBe("Stop");

            onComplete();

            expect(widget.playback).toBe(false);
            expect(widget._playbackBtn.getAttribute("aria-label")).toBe("Playback");
        });

        test("announces Sampler opened on init", () => {
            widget.init(mockActivity, 1);
            expect(announceToScreenReader).toHaveBeenCalledWith("Sampler opened");
        });

        test("announces Sampler closed on onclose", () => {
            widget.init(mockActivity, 1);
            announceToScreenReader.mockClear();

            widgetWindow.onclose();

            expect(announceToScreenReader).toHaveBeenCalledWith("Sampler closed");
        });

        describe("Upload sample file dialog", () => {
            let fileChooser;
            let uploadButton;
            let originalScroll;

            beforeEach(() => {
                originalScroll = window.scroll;
                window.scroll = jest.fn();
                widget.handleFiles = jest.fn();
                widget.init(mockActivity, 1);
                uploadButton = widgetWindow._buttons.find(btn => btn.tip === "Upload sample");
                fileChooser = docById("myOpenAll");
                fileChooser.click = jest.fn();
                Object.defineProperty(fileChooser, "files", { value: [{ name: "notes.txt" }] });
            });

            afterEach(() => {
                window.scroll = originalScroll;
            });

            test("loads the chosen file once", () => {
                uploadButton.onclick();
                fileChooser.dispatchEvent(new Event("change"));
                fileChooser.dispatchEvent(new Event("change"));

                expect(widget.handleFiles).toHaveBeenCalledTimes(1);
                expect(widget.handleFiles).toHaveBeenCalledWith({ name: "notes.txt" });
            });

            test("does not take a later upload after the dialog was cancelled", () => {
                // Dismissing the OS dialog fires "cancel" and no "change".
                uploadButton.onclick();
                fileChooser.dispatchEvent(new Event("cancel"));

                // An Open file block then uploads through the same shared input.
                fileChooser.dispatchEvent(new Event("change"));

                expect(widget.handleFiles).not.toHaveBeenCalled();
            });

            test("loads a file chosen after an earlier dialog was cancelled", () => {
                uploadButton.onclick();
                fileChooser.dispatchEvent(new Event("cancel"));
                uploadButton.onclick();
                fileChooser.dispatchEvent(new Event("change"));

                expect(widget.handleFiles).toHaveBeenCalledTimes(1);
            });

            test("does not take an upload after the Sampler is closed", () => {
                uploadButton.onclick();
                widgetWindow.onclose();
                fileChooser.dispatchEvent(new Event("change"));

                expect(widget.handleFiles).not.toHaveBeenCalled();
            });
        });

        test("init save button debounces and onclose cleans up", () => {
            widget.init(mockActivity, 1);
            const saveButton = widgetWindow._buttons.find(btn => btn.tip === "Save sample");
            widget._saveSample = jest.fn();
            jest.useFakeTimers();

            saveButton.onclick();
            saveButton.onclick();
            jest.advanceTimersByTime(1000);

            expect(widget._saveSample).toHaveBeenCalledTimes(1);

            widget._scale = jest.fn();
            widget._updateContainerPositions = jest.fn();
            widgetWindow.onmaximize();
            widgetWindow.onrestore();
            expect(widget._scale).toHaveBeenCalledTimes(2);
            expect(widget._updateContainerPositions).toHaveBeenCalledTimes(2);

            widget._pitchWheel = { removeWheel: jest.fn() };
            widget._exitWheel = { removeWheel: jest.fn() };
            widget._accidentalsWheel = { removeWheel: jest.fn() };
            widget._octavesWheel = { removeWheel: jest.fn() };
            widget.stopPitchDetection = jest.fn();
            widget.drawVisualIDs = { 1: 11 };
            const wheelDiv = docById("wheelDiv");
            wheelDiv.style.display = "block";
            const wheelDivptm = docById("wheelDivptm");
            wheelDivptm.style.display = "block";

            widgetWindow.onclose();
            expect(widget.stopPitchDetection).toHaveBeenCalled();
            expect(widgetWindow.destroy).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("onclose stops an active recording and releases the mic", () => {
            widget.init(mockActivity, 1);

            widget.is_recording = true;

            widgetWindow.onclose();

            expect(mockActivity.logo.synth.stopRecording).toHaveBeenCalled();
            expect(widget.is_recording).toBe(false);
        });

        test("onclose stops the tuner and releases the mic", async () => {
            widget.init(mockActivity, 1);

            await widget._tunerBtn.onclick();

            widgetWindow.onclose();

            expect(widget.tuner.stopTuner).toHaveBeenCalled();

            await widget._tunerBtn.onclick();
            expect(widget.tuner.startTuner).toHaveBeenCalledTimes(2);
        });

        test("record button starts waveform draw loop when not running", async () => {
            widget.init(mockActivity, 1);
            widget.drawVisualIDs = { 0: null };
            widget._drawLoop = jest.fn();

            await widget._recordBtn.onclick();

            expect(mockActivity.logo.synth.startRecording).toHaveBeenCalled();
            expect(widget.is_recording).toBe(true);
            expect(mockActivity.logo.synth.LiveWaveForm).toHaveBeenCalled();
            expect(widget._drawLoop).toHaveBeenCalled();
        });

        test("global synth teardown during recording terminates loop and resets state cleanly", async () => {
            widget.init(mockActivity, 1);
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain("record.svg");

            // Synth disposed (returns null from getWaveFormValues)
            mockActivity.logo.synth.getWaveFormValues.mockReturnValue(null);

            expect(() => {
                if (typeof widget._drawLoop === "function") {
                    widget._drawLoop();
                }
            }).not.toThrow();

            // Loop terminates and state resets
            expect(widget.is_recording).toBe(false);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain("mic.svg");
            expect(widget.drawVisualIDs[0]).toBeNull();
            expect(mockActivity.logo.synth.stopRecording).toHaveBeenCalled();

            // Can recover and cleanly record again
            mockActivity.logo.synth.getWaveFormValues.mockReturnValue(
                new Float32Array([0.1, -0.1])
            );
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain("record.svg");
        });

        test("concurrent stop: global Stop and canvas null detection trigger stopRecording concurrently without state corruption", async () => {
            let resolveStop;
            const stopPromise = new Promise(resolve => {
                resolveStop = resolve;
            });
            mockActivity.logo.synth.stopRecording = jest.fn(() => stopPromise);

            widget.init(mockActivity, 1);
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);

            // 1. Global stop starts asynchronous Sampler stop
            mockActivity.logo.synth.stopRecording();

            // 2. Before stop resolves, canvas draw loop detects null analyser while still in recording state
            mockActivity.logo.synth.getWaveFormValues.mockReturnValue(null);
            if (typeof widget._drawLoop === "function") {
                widget._drawLoop();
            }

            // 3. Resolve the in-flight stop
            resolveStop("blob:http://localhost/test");
            await stopPromise;

            expect(widget.is_recording).toBe(false);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain("mic.svg");
            expect(widget.drawVisualIDs[0]).toBeNull();
        });

        test("reopening widget after close reinitializes cleanly without errors", async () => {
            widget.init(mockActivity, 1);
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);

            widgetWindow.onclose();
            expect(widget.running).toBe(false);
            expect(widget.is_recording).toBe(false);
            expect(widget._drawLoop).toBeNull();

            // Reopen
            const reWidget = new SampleWidget();
            reWidget.init(mockActivity, 1);
            expect(reWidget.running).toBe(true);
            expect(typeof reWidget._drawLoop).toBe("function");

            await reWidget._recordBtn.onclick();
            expect(reWidget.is_recording).toBe(true);
        });

        test("closing widget while startRecording is pending cancels startup and prevents recording activation", async () => {
            let resolveStart;
            const pendingStart = new Promise(resolve => {
                resolveStart = resolve;
            });
            mockActivity.logo.synth.startRecording = jest.fn(() => pendingStart);
            mockActivity.logo.synth.isRecordingStarting = jest.fn(() => true);

            widget.init(mockActivity, 1);

            // User clicks Record: startup begins
            const clickPromise = widget._recordBtn.onclick();
            expect(widget.is_recording_starting).toBe(true);
            expect(widget.is_recording).toBe(false);

            // User closes widget before startup completes
            widgetWindow.onclose();
            expect(widget.running).toBe(false);
            expect(mockActivity.logo.synth.stopRecording).toHaveBeenCalled();

            // Startup resolves
            resolveStart();
            await clickPromise;

            // Widget must NOT transition to recording, and icon must remain mic.svg
            expect(widget.is_recording).toBe(false);
            expect(widget.is_recording_starting).toBe(false);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain(
                "header-icons/mic.svg"
            );
            expect(mockActivity.logo.synth.LiveWaveForm).not.toHaveBeenCalled();
        });

        test("stopping via global Stop updates recordingURL from synth.audioURL on playback", async () => {
            widget.init(mockActivity, 1);
            widget._addSample = jest.fn();
            mockActivity.logo.synth.playRecording = jest.fn();

            // Simulate global stop completing a recording and publishing synth.audioURL
            mockActivity.logo.synth.audioURL = "blob:http://localhost/global-stopped-url";
            widget.recordingURL = "blob:http://localhost/old-url";

            widget._playbackBtn.onclick();

            expect(widget.recordingURL).toBe("blob:http://localhost/global-stopped-url");
            expect(widget.sampleData).toBe("blob:http://localhost/global-stopped-url");
            expect(widget._addSample).toHaveBeenCalled();
            expect(mockActivity.logo.synth.playRecording).toHaveBeenCalled();
        });

        test("prefers synth.audioDataURL over revocable blob audioURL on stop and playback", async () => {
            widget.init(mockActivity, 1);
            widget._addSample = jest.fn();
            mockActivity.logo.synth.playRecording = jest.fn();
            mockActivity.logo.synth.stopRecording = jest.fn(async () => {
                mockActivity.logo.synth.audioURL = "blob:http://localhost/take-1";
                mockActivity.logo.synth.audioDataURL = "data:audio/wav;base64,dGFrZTE=";
                return mockActivity.logo.synth.audioURL;
            });

            widget.is_recording = true;
            await widget._recordBtn.onclick();

            expect(widget.recordingURL).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(widget.sampleData).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(widget.sampleName).toMatch(/^Recorded Audio [0-9a-f]{8}$/);
            expect(widget.sampleName).not.toContain("data:");

            // Even after blob URL is revoked, playback uses persistent data URL
            mockActivity.logo.synth.audioURL = null;
            widget._playbackBtn.onclick();

            expect(widget.recordingURL).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(widget.sampleData).toBe("data:audio/wav;base64,dGFrZTE=");
            expect(widget.sampleName).toMatch(/^Recorded Audio [0-9a-f]{8}$/);
            expect(widget.sampleName).not.toContain("data:");
            expect(widget._addSample).toHaveBeenCalled();
        });

        test("rapid start-cancel-start prevents stale request rejection from clearing active start request", async () => {
            let rejectA;
            const pendingA = new Promise((_, reject) => {
                rejectA = reject;
            });
            let resolveB;
            const pendingB = new Promise(resolve => {
                resolveB = resolve;
            });

            let callCount = 0;
            mockActivity.logo.synth.startRecording = jest.fn(() => {
                callCount++;
                return callCount === 1 ? pendingA : pendingB;
            });

            widget.init(mockActivity, 1);

            // 1. User clicks Record (Request A starts)
            const promiseA = widget._recordBtn.onclick();
            expect(widget.is_recording_starting).toBe(true);
            expect(widget._recordingStartToken).toBe(1);

            // 2. User clicks Record again to cancel Request A
            await widget._recordBtn.onclick();
            expect(widget.is_recording_starting).toBe(false);
            expect(widget._recordingStartToken).toBe(2);
            expect(mockActivity.logo.synth.stopRecording).toHaveBeenCalled();

            // 3. User clicks Record again (Request B starts)
            const promiseB = widget._recordBtn.onclick();
            expect(widget.is_recording_starting).toBe(true);
            expect(widget._recordingStartToken).toBe(3);

            // 4. Request A rejects in the background (e.g. AbortError)
            const abortErr = new Error("Aborted");
            abortErr.name = "AbortError";
            rejectA(abortErr);
            await promiseA;

            // Crucial assertion: Request A's finally block must NOT clear Request B's pending flag!
            expect(widget.is_recording_starting).toBe(true);
            expect(widget.is_recording).toBe(false);

            // 5. Request B resolves successfully
            resolveB();
            await promiseB;

            // Request B successfully transitions to active recording
            expect(widget.is_recording).toBe(true);
            expect(widget.is_recording_starting).toBe(false);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain("record.svg");
            expect(mockActivity.logo.synth.LiveWaveForm).toHaveBeenCalled();
        });

        test("isRecordingStarting reflects is_recording_starting state", () => {
            widget.init(mockActivity, 1);
            expect(widget.isRecordingStarting()).toBe(false);
            widget.is_recording_starting = true;
            expect(widget.isRecordingStarting()).toBe(true);
            widget.is_recording_starting = false;
            expect(widget.isRecordingStarting()).toBe(false);
        });

        test("opening prompt while recording stops recording and resets record button icon", () => {
            widget.init(mockActivity, 1);
            widget.is_recording = true;
            widget.drawVisualIDs = { 0: 77 };
            const img = widget._recordBtn.getElementsByTagName("img")[0];
            img.src = "header-icons/record.svg";

            widget._promptBtn.onclick();

            expect(mockActivity.logo.synth.stopRecording).toHaveBeenCalled();
            expect(widget.is_recording).toBe(false);
            expect(widget.is_recording_starting).toBe(false);
            expect(widget.drawVisualIDs[0]).toBeNull();
            expect(global.cancelAnimationFrame).toHaveBeenCalledWith(77);
            expect(img.src).toContain("header-icons/mic.svg");
        });

        test("Save exports the newly selected block after recording", async () => {
            mockActivity.blocks = { loadNewBlocks: jest.fn() };
            widget.timbreBlock = 0;
            widget.init(mockActivity);
            widget._setWidgetTimeout = fn => fn();
            await widget._recordBtn.onclick();
            mockActivity.logo.synth.audioURL = "recording-url";
            await widget._recordBtn.onclick();
            expect(widget._isRecordedSample).toBe(true);

            widget.init(mockActivity);
            expect(widget._isRecordedSample).toBe(true);

            widget.timbreBlock = 1;
            widget.sampleName = "piano.wav";
            widget.sampleData = "piano-data";
            widget.init(mockActivity);
            widget.__save();

            const stack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(stack[2][1][1].value).toEqual(["piano.wav", "piano-data"]);
        });

        test.each([
            [1, "piano-data"],
            [1, "original-data"],
            [0, "piano-data"]
        ])("a pending stop cannot replace block %i with data %s", async (block, data) => {
            widget.timbreBlock = 0;
            widget.sampleData = "original-data";
            widget.init(mockActivity);
            await widget._recordBtn.onclick();
            const stopping = widget._recordBtn.onclick();

            widget.timbreBlock = block;
            widget.sampleName = "piano.wav";
            widget.sampleData = data;
            widget.init(mockActivity);
            await stopping;

            expect(widget.sampleData).toBe(data);
            expect(widget.sampleName).toBe("piano.wav");
            expect(widget._isRecordedSample).toBe(false);
        });

        test("showing the same sample allows a pending stop to finish", async () => {
            widget.timbreBlock = 0;
            widget.init(mockActivity);
            await widget._recordBtn.onclick();
            const stopping = widget._recordBtn.onclick();
            widget.timbreBlock = 0;
            widget.init(mockActivity);
            await stopping;

            expect(widget.sampleData).toBe("recording-url");
            expect(widget._isRecordedSample).toBe(true);
        });

        test("reusing the window updates the pitch and frequency", () => {
            widget.samplePitch = "do";
            widget.sampleOctave = 4;
            widget.init(mockActivity, 0);
            expect(widget.pitchBtn.value).toBe("C4");

            widget.samplePitch = "sol";
            widget.sampleOctave = 5;
            widget.init(mockActivity, 1);
            expect(widget.pitchBtn.value).toBe("G5");
            expect(widget.frequencyDisplay.textContent).toBe("783 Hz");
            expect(window.widgetWindows.windowFor).toHaveBeenCalledTimes(1);
        });

        test("preserves sample imported via handleFiles while stopRecording is pending", async () => {
            let resolveStop;
            const stopPromise = new Promise(resolve => {
                resolveStop = resolve;
            });
            mockActivity.logo.synth.stopRecording = jest.fn(() => stopPromise);
            mockActivity.blocks = { loadNewBlocks: jest.fn() };

            const originalFileReader = global.FileReader;
            global.FileReader = class {
                readAsDataURL(file) {
                    this.result = `data:${file.type};base64,UklGRmZvbw==`;
                    queueMicrotask(() => this.onload());
                }
            };

            try {
                widget.init(mockActivity, 1);
                widget._setWidgetTimeout = fn => fn();

                // 1. Start recording
                await widget._recordBtn.onclick();
                expect(widget.is_recording).toBe(true);

                // 2. Click Stop while stopRecording() stays pending
                const stopClickPromise = widget._recordBtn.onclick();
                expect(widget.is_recording).toBe(false);

                // 3. Import piano.wav before stopRecording resolves
                widget.handleFiles({ name: "piano.wav", type: "audio/wav" });
                await Promise.resolve();

                expect(widget.sampleName).toBe("piano.wav");
                expect(widget.sampleData).toBe("data:audio/wav;base64,UklGRmZvbw==");
                expect(widget._isRecordedSample).toBe(false);

                // 4. Resolve stopRecording() afterward
                mockActivity.logo.synth.audioURL = "blob:http://localhost/delayed-recording";
                resolveStop("blob:http://localhost/delayed-recording");
                await stopClickPromise;

                // Imported sample selection must remain intact
                expect(widget.sampleName).toBe("piano.wav");
                expect(widget.sampleData).toBe("data:audio/wav;base64,UklGRmZvbw==");
                expect(widget._isRecordedSample).toBe(false);

                // 5. Generated block must use the imported file, not the delayed recording
                widget.__save();
                const generatedStack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
                expect(generatedStack[1][1][1].value[0]).toBe("piano.wav");
                expect(generatedStack[1][1][1].value[1]).toBe("data:audio/wav;base64,UklGRmZvbw==");
            } finally {
                global.FileReader = originalFileReader;
            }
        });

        test("preserves imported 'Recorded Audio piano.wav' after a prior recording take when saved", async () => {
            mockActivity.blocks = { loadNewBlocks: jest.fn() };
            const originalFileReader = global.FileReader;
            global.FileReader = class {
                readAsDataURL(file) {
                    this.result = `data:${file.type};base64,UklGRmZvbw==`;
                    queueMicrotask(() => this.onload());
                }
            };

            try {
                widget.init(mockActivity, 1);
                widget._setWidgetTimeout = fn => fn();

                // Record and stop Take A
                await widget._recordBtn.onclick();
                mockActivity.logo.synth.audioURL = "blob:http://localhost/take-a";
                mockActivity.logo.synth.stopRecording.mockResolvedValue(
                    "blob:http://localhost/take-a"
                );
                await widget._recordBtn.onclick();
                expect(widget._isRecordedSample).toBe(true);

                // Import a WAV file prefixed with "Recorded Audio"
                widget.handleFiles({ name: "Recorded Audio piano.wav", type: "audio/wav" });
                await Promise.resolve();
                expect(widget._isRecordedSample).toBe(false);

                // Saving must preserve the imported file and NOT adopt synth.audioURL
                widget.__save();
                const generatedStack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
                expect(generatedStack[1][1][1].value[0]).toBe("Recorded Audio piano.wav");
                expect(generatedStack[1][1][1].value[1]).toBe("data:audio/wav;base64,UklGRmZvbw==");
            } finally {
                global.FileReader = originalFileReader;
            }
        });

        test("stopRecording rejection in record button handler leaves UI cleanly stopped", async () => {
            widget.init(mockActivity, 1);
            await widget._recordBtn.onclick();
            expect(widget.is_recording).toBe(true);

            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            mockActivity.logo.synth.stopRecording.mockRejectedValueOnce(new Error("Stop error"));

            await expect(widget._recordBtn.onclick()).resolves.not.toThrow();

            expect(widget.is_recording).toBe(false);
            expect(widget._recordBtn.getElementsByTagName("img")[0].src).toContain(
                "header-icons/mic.svg"
            );
            expect(errorSpy).toHaveBeenCalled();
            errorSpy.mockRestore();
        });

        test("playback without a recorded URL does not overwrite sampleName with undefined", () => {
            widget.init(mockActivity, 1);
            widget.sampleName = "electronic synth";
            widget.sampleData = "";
            widget.recordingURL = undefined;
            mockActivity.logo.synth.audioURL = null;

            widget._playbackBtn.onclick();

            expect(widget.sampleName).toBe("electronic synth");
            expect(widget._isRecordedSample).toBe(false);
        });

        test("handles AbortError during recording startup gracefully without showing error message", async () => {
            widget.init(mockActivity, 1);
            const abortErr = new Error("The operation was aborted");
            abortErr.name = "AbortError";
            mockActivity.logo.synth.startRecording.mockRejectedValue(abortErr);

            await widget._recordBtn.onclick();

            expect(widget.is_recording).toBe(false);
            expect(widget.is_recording_starting).toBe(false);
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
        });

        test("tuner button reports a denied microphone and removes the tuner panel", async () => {
            widget.init(mockActivity, 1);
            document.body.appendChild(widgetWindow.getWidgetBody());
            const samplerCanvas = document.createElement("canvas");
            samplerCanvas.className = "samplerCanvas";
            document.body.prepend(samplerCanvas);

            let displayDuringStartup;
            widget.tuner.startTuner.mockImplementationOnce(() => {
                displayDuringStartup = samplerCanvas.style.display;
                return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
            });

            await widget._tunerBtn.onclick();

            expect(displayDuringStartup).toBe("none");
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(_("Microphone access denied."));
            expect(docById("tunerContainer")).toBeNull();
            expect(widget.tunerSegments).toEqual([]);
            expect(samplerCanvas.style.display).toBe("block");

            // The tuner is not running, so clicking again will start it.
            await widget._tunerBtn.onclick();
            expect(widget.tuner.startTuner).toHaveBeenCalledTimes(2);
        });

        test("a stale tuner startup failure does not clear a newer tuner attempt", async () => {
            widget.init(mockActivity, 1);
            document.body.appendChild(widgetWindow.getWidgetBody());
            const samplerCanvas = document.createElement("canvas");
            samplerCanvas.className = "samplerCanvas";
            document.body.prepend(samplerCanvas);

            let rejectFirst;
            widget.tuner.startTuner.mockImplementationOnce(
                () =>
                    new Promise((_resolve, reject) => {
                        rejectFirst = reject;
                    })
            );

            const firstClick = widget._tunerBtn.onclick(); // attempt 1, still pending
            await widget._tunerBtn.onclick(); // stops the tuner
            await widget._tunerBtn.onclick(); // attempt 2 succeeds

            rejectFirst(new Error("Permission denied"));
            await firstClick;

            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
            expect(docById("tunerContainer")).not.toBeNull();
            expect(widget.tunerSegments.length).toBeGreaterThan(0);
            expect(samplerCanvas.style.display).toBe("none");

            // The newer attempt is still running, so closing the widget stops it.
            widget.tuner.stopTuner.mockClear();
            widgetWindow.onclose();
            expect(widget.tuner.stopTuner).toHaveBeenCalled();
        });

        test("a tuner start cancelled by stopping does not report a denied microphone", async () => {
            widget.init(mockActivity, 1);
            document.body.appendChild(widgetWindow.getWidgetBody());

            let rejectStart;
            widget.tuner.startTuner.mockImplementationOnce(
                () =>
                    new Promise((_resolve, reject) => {
                        rejectStart = reject;
                    })
            );

            const startClick = widget._tunerBtn.onclick(); // start, permission prompt pending
            await widget._tunerBtn.onclick(); // user stops the tuner

            rejectStart(new Error("Permission denied"));
            await startClick;

            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
        });

        test("tuner button reports a missing microphone with the failure message", async () => {
            widget.init(mockActivity, 1);
            document.body.appendChild(widgetWindow.getWidgetBody());
            widget.tuner.startTuner.mockRejectedValueOnce(
                new DOMException("Requested device not found", "NotFoundError")
            );

            await widget._tunerBtn.onclick();

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                _("Microphone access failed: %s").replace(/%s/g, "Requested device not found")
            );
            expect(mockActivity.errorMsg).not.toHaveBeenCalledWith(_("Microphone access denied."));
            expect(docById("tunerContainer")).toBeNull();
        });

        test("closing the widget during a pending tuner start does not report a denial", async () => {
            widget.init(mockActivity, 1);
            document.body.appendChild(widgetWindow.getWidgetBody());

            let rejectStart;
            widget.tuner.startTuner.mockImplementationOnce(
                () =>
                    new Promise((_resolve, reject) => {
                        rejectStart = reject;
                    })
            );

            const startClick = widget._tunerBtn.onclick();
            widgetWindow.onclose();

            rejectStart(new DOMException("Permission denied", "NotAllowedError"));
            await startClick;

            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
        });

        test("a tuner start that finishes after being stopped does not report started", async () => {
            widget.init(mockActivity, 1);
            document.body.appendChild(widgetWindow.getWidgetBody());

            let resolveStart;
            widget.tuner.startTuner.mockImplementationOnce(
                () =>
                    new Promise(resolve => {
                        resolveStart = resolve;
                    })
            );

            const startClick = widget._tunerBtn.onclick();
            await widget._tunerBtn.onclick(); // user stops the tuner
            mockActivity.textMsg.mockClear();

            resolveStart();
            await startClick;

            expect(mockActivity.textMsg).not.toHaveBeenCalledWith(_("Tuner started."), 3000);
        });

        describe("turning the tuner off", () => {
            const waveformDisplay = () => docByClass("samplerCanvas")[0].style.display;

            const expectTunerShown = () => {
                expect(document.querySelectorAll("#tunerContainer")).toHaveLength(1);
                expect(widget.tunerSegments.length).toBeGreaterThan(0);
                expect(waveformDisplay()).toBe("none");
            };

            const expectWaveformRestored = () => {
                expect(docById("tunerContainer")).toBeNull();
                expect(widget.tunerSegments).toEqual([]);
                expect(waveformDisplay()).toBe("block");
            };

            beforeEach(() => {
                widget.init(mockActivity, 1);
                document.body.appendChild(widgetWindow.getWidgetBody());
            });

            test("the Tuner button restores the waveform every time it is toggled off", async () => {
                for (let cycle = 1; cycle <= 3; cycle++) {
                    await widget._tunerBtn.onclick();
                    expectTunerShown();

                    await widget._tunerBtn.onclick();
                    expectWaveformRestored();
                    expect(widget.tuner.startTuner).toHaveBeenCalledTimes(cycle);
                    expect(widget.tuner.stopTuner).toHaveBeenCalledTimes(cycle);
                }
            });

            test("the Play button restores the waveform", async () => {
                await widget._tunerBtn.onclick();
                expectTunerShown();

                widget.playBtn.onclick();

                expectWaveformRestored();
                expect(widget.tuner.stopTuner).toHaveBeenCalledTimes(1);
            });

            test("the Cents button keeps the waveform hidden until its panel is closed", async () => {
                await widget._tunerBtn.onclick();

                widget.centsSliderBtn.onclick();
                expect(docById("tunerContainer")).toBeNull();
                expect(docById("centAdjustmentContainer")).not.toBeNull();
                expect(waveformDisplay()).toBe("none");

                widget.centsSliderBtn.onclick();
                expect(docById("centAdjustmentContainer")).toBeNull();
                expectWaveformRestored();
            });

            test.each([
                ["succeeds", (resolve, _reject) => resolve()],
                [
                    "is denied",
                    (_resolve, reject) =>
                        reject(new DOMException("Permission denied", "NotAllowedError"))
                ]
            ])(
                "stopping a pending start restores the waveform, even if it later %s",
                async (_outcome, settle) => {
                    let settleStart;
                    widget.tuner.startTuner.mockImplementationOnce(
                        () =>
                            new Promise((resolve, reject) => {
                                settleStart = () => settle(resolve, reject);
                            })
                    );

                    const startClick = widget._tunerBtn.onclick(); // permission prompt pending
                    expectTunerShown();
                    await widget._tunerBtn.onclick(); // user stops the tuner
                    expectWaveformRestored();

                    settleStart();
                    await startClick;

                    expectWaveformRestored();
                    expect(mockActivity.errorMsg).not.toHaveBeenCalled();
                    expect(mockActivity.textMsg).not.toHaveBeenCalledWith(
                        _("Tuner started."),
                        3000
                    );
                }
            );
        });

        test("onclose does not call stopRecording/stopTuner when neither is active", () => {
            widget.init(mockActivity, 1);

            widgetWindow.onclose();

            expect(mockActivity.logo.synth.stopRecording).not.toHaveBeenCalled();
            expect(widget.tuner.stopTuner).not.toHaveBeenCalled();
        });

        test("onclose disposes the pitch analysers and disconnects the synths", () => {
            widget.init(mockActivity, 1);
            widget.originalSampleName = "test";
            global.instruments[0] = {
                "electronic synth": { connect: jest.fn(), disconnect: jest.fn() },
                "customsample_test": { connect: jest.fn(), disconnect: jest.fn() }
            };

            widget.reconnectSynthsToAnalyser();
            const analysers = Object.values(widget.pitchAnalysers);
            expect(analysers).toHaveLength(2);

            widgetWindow.onclose();

            for (const analyser of analysers) {
                expect(analyser.dispose).toHaveBeenCalled();
                const synth1 = global.instruments[0]["electronic synth"];
                const synth2 = global.instruments[0].customsample_test;

                expect(synth1.disconnect).toHaveBeenCalledWith(analyser);
                expect(synth2.disconnect).toHaveBeenCalledWith(analyser);

                const synth1CallIdx = synth1.disconnect.mock.calls.findIndex(
                    c => c[0] === analyser
                );
                const synth2CallIdx = synth2.disconnect.mock.calls.findIndex(
                    c => c[0] === analyser
                );
                const synth1Order = synth1.disconnect.mock.invocationCallOrder[synth1CallIdx];
                const synth2Order = synth2.disconnect.mock.invocationCallOrder[synth2CallIdx];
                const disposeOrder = analyser.dispose.mock.invocationCallOrder[0];

                expect(synth1Order).toBeLessThan(disposeOrder);
                expect(synth2Order).toBeLessThan(disposeOrder);
            }
            expect(widget.pitchAnalysers).toEqual({});
        });

        test("onclose safely ignores errors when synth disconnect throws", () => {
            widget.init(mockActivity, 1);
            const analyserDispose = jest.fn();
            widget.pitchAnalysers = {
                0: {
                    dispose: analyserDispose
                }
            };
            global.instruments[0] = {
                "failing synth": {
                    disconnect: jest.fn(() => {
                        throw new Error("InvalidAccessError");
                    })
                }
            };

            expect(() => widgetWindow.onclose()).not.toThrow();
            expect(analyserDispose).toHaveBeenCalled();
            expect(widget.pitchAnalysers).toEqual({});
        });

        test("prompt UI handles submit, preview, and save", async () => {
            widget.init(mockActivity, 1);
            widget._promptBtn.onclick();

            const container = docById("samplerPrompt");
            const textArea = container.querySelector("textarea");
            const buttons = Array.from(container.querySelectorAll("button"));
            const submit = buttons.find(btn => btn.innerHTML === "Submit");
            const preview = buttons.find(btn => btn.innerHTML === "Preview");
            const save = buttons.find(btn => btn.innerHTML === "Save");

            textArea.value = "hello";
            textArea.dispatchEvent(new Event("input"));
            expect(submit.disabled).toBe(false);

            global.fetch = jest.fn().mockResolvedValue({
                json: jest.fn().mockResolvedValue({ status: "success" })
            });
            jest.useFakeTimers();
            await submit.onclick();
            jest.runOnlyPendingTimers();

            expect(global.fetch).toHaveBeenCalledWith(
                "https://samples.example/generate?prompt=hello"
            );

            preview.disabled = false;
            save.disabled = false;
            const playSpy = jest.fn();
            global.Audio = class {
                constructor() {
                    this.play = playSpy;
                }
            };
            preview.onclick();
            expect(playSpy).toHaveBeenCalled();

            const clickSpy = jest
                .spyOn(HTMLAnchorElement.prototype, "click")
                .mockImplementation(() => {});
            save.onclick();
            expect(clickSpy).toHaveBeenCalled();
            clickSpy.mockRestore();
            jest.useRealTimers();
        });

        test("prompt reports unavailable AI sample generation without a configured endpoint", () => {
            delete window.AI_SAMPLE_ENDPOINT;
            mockActivity.errorMsg = jest.fn();
            widget.init(mockActivity, 1);

            widget._promptBtn.onclick();

            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "AI sample generation is not available."
            );
            expect(docById("samplerPrompt")).toBeNull();
        });

        test("prompt submit handles failure and errors", async () => {
            widget.init(mockActivity, 1);
            widget._promptBtn.onclick();

            const container = docById("samplerPrompt");
            const textArea = container.querySelector("textarea");
            const submit = Array.from(container.querySelectorAll("button")).find(
                btn => btn.innerHTML === "Submit"
            );

            textArea.value = "fail";
            global.fetch = jest.fn().mockResolvedValue({
                json: jest.fn().mockResolvedValue({ status: "fail" })
            });
            await submit.onclick();

            global.fetch = jest.fn().mockRejectedValue(new Error("boom"));
            await submit.onclick();
        });

        test("_updateContainerPositions updates layouts for maximized and normal", () => {
            widget.init(mockActivity, 1);
            const tunerContainer = document.createElement("div");
            tunerContainer.id = "tunerContainer";
            document.body.appendChild(tunerContainer);
            const valueDisplay = document.createElement("div");
            valueDisplay.id = "centValueDisplay";
            document.body.appendChild(valueDisplay);

            widget.widgetWindow.isMaximized.mockReturnValue(true);
            widget._updateContainerPositions();
            expect(tunerContainer.style.marginTop).toBe("150px");
            expect(valueDisplay.style.marginTop).toBe("50px");

            widget.widgetWindow.isMaximized.mockReturnValue(false);
            widget._updateContainerPositions();
            expect(tunerContainer.style.marginTop).toBe("100px");
            expect(valueDisplay.style.marginTop).toBe("30px");
        });

        test("_createPieMenu builds wheels and positions menu", () => {
            widget.init(mockActivity, 1);
            widget.pitchBtn.getBoundingClientRect = () => ({ x: 10, y: 20 });

            widget._createPieMenu();

            expect(docById("wheelDivptm").style.display).toBe("");
            expect(widget._pitchWheel.createWheel).toBeDefined();
            expect(widget._accidentalsWheel.setTooltips).toHaveBeenCalled();
        });

        test("_createPieMenu selection and exit handlers update pitch and close", () => {
            widget.init(mockActivity, 1);
            widget.pitchBtn.getBoundingClientRect = () => ({ x: 10, y: 20 });
            widget._playReferencePitch = jest.fn();
            widget._createPieMenu();

            widget._pitchWheel.selectedNavItemIndex = 0;
            widget._accidentalsWheel.selectedNavItemIndex = 1;
            widget._octavesWheel.selectedNavItemIndex = 2;
            widget._pitchWheel.navItems[0].title = "do";
            widget._accidentalsWheel.navItems[1].title = global.SHARP;
            widget._octavesWheel.navItems[2].title = "4";

            widget._pitchWheel.navItems[0].navigateFunction();
            expect(widget._playReferencePitch).toHaveBeenCalled();

            widget._exitWheel.navItems[0].navigateFunction();
            expect(docById("wheelDivptm").style.display).toBe("none");
        });

        test("makeCanvas draws waveform and updates tuner when enabled", () => {
            widget.widgetWindow = widgetWindow;
            widget.tunerEnabled = true;
            widget.pitchCenter = 5;
            widget.accidentalCenter = 2;
            widget.octaveCenter = 4;
            widget.centsValue = 0;
            widget.sampleName = "sample";
            widget.drawVisualIDs = {};
            widget.is_recording = true;
            widget.running = true;
            widget.pitchAnalysers = {
                0: { getValue: jest.fn(() => [0, 0.5, -0.5]), dispose: jest.fn() },
                1: { getValue: jest.fn(() => [0, 0.5, -0.5]), dispose: jest.fn() }
            };
            global.TunerUtils.frequencyToNote.mockReturnValue({ note: "A", cents: 0 });
            global.detectPitch = jest.fn(() => 440);
            widget.tunerSegments = [{ setAttribute: jest.fn() }, { setAttribute: jest.fn() }];
            const querySelectorAll = jest.spyOn(document, "querySelectorAll");

            widget.makeCanvas(400, 300, 0, true);

            expect(widget.tunerDisplay).toBeTruthy();
            expect(widget.tunerDisplay.update).toHaveBeenCalledWith("A", 0, 0);
            expect(widget.tunerSegments[0].setAttribute).toHaveBeenCalledWith("fill", "#0000ff");
            expect(querySelectorAll).not.toHaveBeenCalled();
            querySelectorAll.mockRestore();
        });

        test("makeCanvas removes tuner canvas when disabled", () => {
            widget.widgetWindow = widgetWindow;
            widget.tunerEnabled = false;
            widget.drawVisualIDs = {};
            const tunerCanvas = document.createElement("canvas");
            tunerCanvas.className = "tunerCanvas";
            widget.widgetWindow.getWidgetBody().appendChild(tunerCanvas);
            widget.tunerDisplay = { canvas: tunerCanvas };

            widget.makeCanvas(400, 300, 0, false);

            expect(widget.tunerDisplay).toBeNull();
        });

        test("makeCanvas updates existing tuner display and draws non-recording path", () => {
            widget.widgetWindow = widgetWindow;
            widget.tunerEnabled = true;
            widget.drawVisualIDs = {};
            widget.running = true;
            widget.pitchAnalysers = {
                0: { getValue: jest.fn(() => [0.1, -0.1]), dispose: jest.fn() },
                1: { getValue: jest.fn(() => [0.2, -0.2]), dispose: jest.fn() }
            };
            widget.tunerDisplay = new global.TunerDisplay(
                document.createElement("canvas"),
                100,
                100
            );
            global.TunerUtils.frequencyToNote.mockReturnValue({ note: "A", cents: 0 });
            global.detectPitch = jest.fn(() => 440);
            widget.tunerSegments = [{ setAttribute: jest.fn() }];
            const querySelectorAll = jest.spyOn(document, "querySelectorAll");

            widget.makeCanvas(400, 300, 0, true);
            expect(widget.tunerDisplay.canvas).toBeTruthy();
            expect(widget.tunerDisplay.update).toHaveBeenCalledWith("A", 0, 0);
            expect(widget.tunerSegments[0].setAttribute).toHaveBeenCalledWith("fill", "#0000ff");
            expect(querySelectorAll).not.toHaveBeenCalled();
            querySelectorAll.mockRestore();
        });

        test("makeTuner builds UI and triggers pitch detection", async () => {
            widget.widgetWindow = widgetWindow;
            const audioContext = {
                sampleRate: 44100,
                createMediaStreamSource: jest.fn(() => ({ connect: jest.fn() })),
                createAnalyser: jest.fn(() => ({
                    fftSize: 0,
                    getFloatTimeDomainData: jest.fn()
                })),
                close: jest.fn().mockResolvedValue()
            };
            global.AudioContext = jest.fn(() => audioContext);
            const stream = { getTracks: jest.fn(() => [{ stop: jest.fn() }]) };
            Object.defineProperty(window, "navigator", {
                value: {
                    mediaDevices: {
                        getUserMedia: jest.fn().mockResolvedValue(stream)
                    }
                },
                configurable: true
            });

            let rafCalls = 0;
            global.requestAnimationFrame = jest.fn(cb => {
                rafCalls += 1;
                if (rafCalls === 1) cb();
                return rafCalls;
            });

            widget.makeTuner(400, 300);

            const startButton = document.getElementById("start");
            startButton.click();

            await Promise.resolve();
            expect(window.navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
        });

        test("startPitchDetection handles getUserMedia failure", async () => {
            widget.widgetWindow = widgetWindow;
            mockActivity.errorMsg = jest.fn();
            widget.activity = mockActivity;
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            global.AudioContext = jest.fn(() => ({
                sampleRate: 44100,
                createMediaStreamSource: jest.fn(() => ({ connect: jest.fn() })),
                createAnalyser: jest.fn(() => ({
                    fftSize: 0,
                    getFloatTimeDomainData: jest.fn()
                })),
                close: jest.fn().mockResolvedValue()
            }));
            Object.defineProperty(window, "navigator", {
                value: {
                    mediaDevices: {
                        getUserMedia: jest.fn().mockRejectedValue(new Error("no mic"))
                    }
                },
                configurable: true
            });
            widget.makeTuner(400, 300);
            const startButton = document.getElementById("start");
            startButton.click();

            await Promise.resolve();
            expect(mockActivity.errorMsg).toHaveBeenCalledWith("Microphone access failed: no mic");
            errorSpy.mockRestore();
        });

        test("releases stream tracks and skips animation loop if stopped while getUserMedia is pending", async () => {
            widget.widgetWindow = widgetWindow;
            const trackStop = jest.fn();
            const stream = { getTracks: jest.fn(() => [{ stop: trackStop }]) };
            const audioContext = {
                sampleRate: 44100,
                createMediaStreamSource: jest.fn(() => ({ connect: jest.fn() })),
                createAnalyser: jest.fn(() => ({
                    fftSize: 0,
                    getFloatTimeDomainData: jest.fn()
                })),
                close: jest.fn().mockResolvedValue()
            };
            global.AudioContext = jest.fn(() => audioContext);

            let resolveMic;
            Object.defineProperty(window, "navigator", {
                value: {
                    mediaDevices: {
                        getUserMedia: jest.fn(
                            () =>
                                new Promise(resolve => {
                                    resolveMic = resolve;
                                })
                        )
                    }
                },
                configurable: true
            });
            global.requestAnimationFrame = jest.fn(() => 1);

            widget.makeTuner(400, 300);
            document.getElementById("start").click();

            widget.stopPitchDetection();
            resolveMic(stream);
            await Promise.resolve();
            await Promise.resolve();

            expect(trackStop).toHaveBeenCalledTimes(1);
            expect(audioContext.close).toHaveBeenCalledTimes(1);
            expect(widget.isPitchDetectionRunning).toBe(false);
            expect(widget.pitchDetectionStream).toBeNull();
            expect(global.requestAnimationFrame).not.toHaveBeenCalled();
        });

        test("ignores late stale resolution and rejection after pitch detection restarts", async () => {
            widget.widgetWindow = widgetWindow;
            mockActivity.errorMsg = jest.fn();
            widget.activity = mockActivity;
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            const createdContexts = [];
            const makeCtx = () => {
                const ctx = {
                    sampleRate: 44100,
                    createMediaStreamSource: jest.fn(() => ({ connect: jest.fn() })),
                    createAnalyser: jest.fn(() => ({
                        fftSize: 0,
                        getFloatTimeDomainData: jest.fn()
                    })),
                    close: jest.fn().mockResolvedValue()
                };
                createdContexts.push(ctx);
                return ctx;
            };
            global.AudioContext = jest.fn(makeCtx);
            global.requestAnimationFrame = jest.fn(() => 1);

            const deferred = [];
            Object.defineProperty(window, "navigator", {
                value: {
                    mediaDevices: {
                        getUserMedia: jest.fn(
                            () =>
                                new Promise((resolve, reject) => {
                                    deferred.push({ resolve, reject });
                                })
                        )
                    }
                },
                configurable: true
            });

            widget.makeTuner(400, 300);
            const startButton = document.getElementById("start");
            startButton.click();
            startButton.click();
            startButton.click();

            const stream1 = { getTracks: jest.fn(() => [{ stop: jest.fn() }]) };
            deferred[0].resolve(stream1);
            await Promise.resolve();
            await Promise.resolve();

            const stream3 = { getTracks: jest.fn(() => [{ stop: jest.fn() }]) };
            deferred[2].resolve(stream3);
            await Promise.resolve();
            await Promise.resolve();

            deferred[1].reject(new Error("late failure"));
            await Promise.resolve();
            await Promise.resolve();

            expect(createdContexts[0].close).toHaveBeenCalledTimes(1);
            expect(createdContexts[1].close).toHaveBeenCalledTimes(1);
            expect(createdContexts[2].close).not.toHaveBeenCalled();
            expect(widget.isPitchDetectionRunning).toBe(true);
            expect(widget.pitchDetectionStream).toBe(stream3);
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();

            widget.stopPitchDetection();
            expect(createdContexts[2].close).toHaveBeenCalledTimes(1);
            errorSpy.mockRestore();
        });

        test("preserves $ replacement tokens literally in microphone error messages", async () => {
            widget.widgetWindow = widgetWindow;
            mockActivity.errorMsg = jest.fn();
            widget.activity = mockActivity;
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            global.AudioContext = jest.fn(() => ({
                sampleRate: 44100,
                createMediaStreamSource: jest.fn(() => ({ connect: jest.fn() })),
                createAnalyser: jest.fn(() => ({
                    fftSize: 0,
                    getFloatTimeDomainData: jest.fn()
                })),
                close: jest.fn().mockResolvedValue()
            }));
            Object.defineProperty(window, "navigator", {
                value: {
                    mediaDevices: {
                        getUserMedia: jest.fn().mockRejectedValue(new Error("bad $& $1 path"))
                    }
                },
                configurable: true
            });
            widget.makeTuner(400, 300);
            document.getElementById("start").click();

            await Promise.resolve();
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Microphone access failed: bad $& $1 path"
            );
            errorSpy.mockRestore();
        });
    });

    describe("endpoint safety", () => {
        test("sampler.js contains no hardcoded HTTP IP addresses", () => {
            const fs = require("fs");
            const path = require("path");
            const source = fs.readFileSync(path.resolve(__dirname, "../sampler.js"), "utf8");
            expect(source).not.toMatch(/http:\/\/\d+\.\d+\.\d+\.\d+/);
        });
    });

    describe("SampleWidget timer management (fallback without ManagedTimer)", () => {
        let widget;

        beforeEach(() => {
            jest.useFakeTimers();
            widget = new SampleWidget();
            widget._timerManager = null;
        });

        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
        });

        describe("_setWidgetTimeout", () => {
            it("tracks the timeout and runs the callback, then stops tracking it", () => {
                const callback = jest.fn();
                const id = widget._setWidgetTimeout(callback, 100);

                expect(widget._activeTimeouts.has(id)).toBe(true);

                jest.advanceTimersByTime(100);

                expect(callback).toHaveBeenCalledTimes(1);
                expect(widget._activeTimeouts.has(id)).toBe(false);
            });
        });

        describe("_clearWidgetTimeout", () => {
            it("returns false for null or undefined ids", () => {
                expect(widget._clearWidgetTimeout(null)).toBe(false);
                expect(widget._clearWidgetTimeout(undefined)).toBe(false);
            });

            it("cancels a tracked timeout before it fires", () => {
                const callback = jest.fn();
                const id = widget._setWidgetTimeout(callback, 100);

                expect(widget._clearWidgetTimeout(id)).toBe(true);
                expect(widget._activeTimeouts.has(id)).toBe(false);

                jest.advanceTimersByTime(100);
                expect(callback).not.toHaveBeenCalled();
            });

            it("returns false for an untracked id", () => {
                expect(widget._clearWidgetTimeout(999999)).toBe(false);
            });
        });

        describe("_setWidgetInterval", () => {
            it("tracks the interval and runs the callback repeatedly", () => {
                const callback = jest.fn();
                const id = widget._setWidgetInterval(callback, 100);

                expect(widget._activeIntervals.has(id)).toBe(true);

                jest.advanceTimersByTime(250);
                expect(callback).toHaveBeenCalledTimes(2);

                widget._clearWidgetInterval(id);
            });
        });

        describe("_clearWidgetInterval", () => {
            it("returns false for null or undefined ids", () => {
                expect(widget._clearWidgetInterval(null)).toBe(false);
                expect(widget._clearWidgetInterval(undefined)).toBe(false);
            });

            it("cancels a tracked interval", () => {
                const callback = jest.fn();
                const id = widget._setWidgetInterval(callback, 100);

                expect(widget._clearWidgetInterval(id)).toBe(true);
                expect(widget._activeIntervals.has(id)).toBe(false);

                jest.advanceTimersByTime(300);
                expect(callback).not.toHaveBeenCalled();
            });

            it("returns false for an untracked id", () => {
                expect(widget._clearWidgetInterval(999999)).toBe(false);
            });
        });

        describe("_clearWidgetTimers", () => {
            it("cancels every tracked timer and returns the count", () => {
                widget._setWidgetTimeout(jest.fn(), 100);
                widget._setWidgetTimeout(jest.fn(), 200);
                widget._setWidgetInterval(jest.fn(), 100);

                const count = widget._clearWidgetTimers();

                expect(count).toBe(3);
                expect(widget._activeTimeouts.size).toBe(0);
                expect(widget._activeIntervals.size).toBe(0);
                expect(widget._promptBlinkInterval).toBeNull();
                expect(widget._saveTimeout).toBeNull();
                expect(widget._tunerModeTimeout).toBeNull();
                expect(widget._restartPitchTimeout).toBeNull();
                expect(widget._playbackWaitTimeout).toBeNull();
                expect(widget._endPlayingTimeout).toBeNull();
            });
        });
    });

    describe("SampleWidget timer delegation (with ManagedTimer)", () => {
        let widget;

        beforeEach(() => {
            widget = new SampleWidget();
        });

        it("_setWidgetTimeout delegates to the timer manager", () => {
            const callback = jest.fn();
            widget._timerManager = { setTimeout: jest.fn().mockReturnValue(42) };

            expect(widget._setWidgetTimeout(callback, 100)).toBe(42);
            expect(widget._timerManager.setTimeout).toHaveBeenCalledWith(callback, 100);
        });

        it("_clearWidgetTimeout delegates to the timer manager", () => {
            widget._timerManager = { clearTimeout: jest.fn().mockReturnValue(true) };

            expect(widget._clearWidgetTimeout(123)).toBe(true);
            expect(widget._timerManager.clearTimeout).toHaveBeenCalledWith(123);
        });

        it("_setWidgetInterval delegates to the timer manager", () => {
            const callback = jest.fn();
            widget._timerManager = { setInterval: jest.fn().mockReturnValue(7) };

            expect(widget._setWidgetInterval(callback, 100)).toBe(7);
            expect(widget._timerManager.setInterval).toHaveBeenCalledWith(callback, 100);
        });

        it("_clearWidgetInterval delegates to the timer manager", () => {
            widget._timerManager = { clearInterval: jest.fn().mockReturnValue(true) };

            expect(widget._clearWidgetInterval(456)).toBe(true);
            expect(widget._timerManager.clearInterval).toHaveBeenCalledWith(456);
        });

        it("_clearWidgetTimers adds the manager count to the tracked timer count", () => {
            widget._timerManager = { clearAll: jest.fn().mockReturnValue(5) };
            widget._activeTimeouts.add(1);
            widget._activeIntervals.add(2);

            expect(widget._clearWidgetTimers()).toBe(7);
        });
    });

    describe("SampleWidget lifecycle and timer cleanup", () => {
        let widget;
        let mockActivity;
        let widgetWindow;

        beforeEach(() => {
            widget = new SampleWidget();
            const widgetBody = document.createElement("div");
            const widgetFrame = document.createElement("div");
            widgetBody.getBoundingClientRect = () => ({ width: 800, height: 500 });
            widgetFrame.getBoundingClientRect = () => ({ height: 500 });
            document.body.appendChild(widgetBody);
            const toolbar = document.createElement("div");
            const buttons = [];
            widgetWindow = {
                _toolbar: toolbar,
                addButton: jest.fn((icon, size, tip) => {
                    const btn = document.createElement("button");
                    const img = { src: icon };
                    btn.getElementsByTagName = jest.fn(tag => (tag === "img" ? [img] : []));
                    btn.classList = { add: jest.fn(), remove: jest.fn() };
                    btn.tip = tip;
                    buttons.push(btn);
                    return btn;
                }),
                clearScreen: jest.fn(),
                getWidgetBody: jest.fn(() => widgetBody),
                getWidgetFrame: jest.fn(() => widgetFrame),
                isMaximized: jest.fn(() => false),
                clear: jest.fn(),
                show: jest.fn(),
                sendToCenter: jest.fn(),
                destroy: jest.fn(),
                _buttons: buttons
            };
            window.widgetWindows = {
                windowFor: jest.fn(() => widgetWindow)
            };
            mockActivity = {
                logo: {
                    synth: {
                        trigger: jest.fn(),
                        stopRecording: jest.fn()
                    }
                },
                errorMsg: jest.fn(),
                refreshCanvas: jest.fn(),
                saveLocally: jest.fn(),
                textMsg: jest.fn()
            };
        });

        it("clears all timers when widgetWindow closes", () => {
            const clearSpy = jest.spyOn(widget, "_clearWidgetTimers");
            widget.init(mockActivity, 1);

            expect(typeof widgetWindow.onclose).toBe("function");
            widgetWindow.onclose();

            expect(clearSpy).toHaveBeenCalled();
        });

        it("clears active prompt interval if widget is closed during AI generation", async () => {
            jest.useFakeTimers();
            window.AI_SAMPLE_ENDPOINT = "https://samples.example";

            widget.init(mockActivity, 1);
            widget._promptBtn.onclick();

            const container = docById("samplerPrompt");
            const textArea = container.querySelector("textarea");
            const buttons = Array.from(container.querySelectorAll("button"));
            const submit = buttons.find(btn => btn.innerHTML === "Submit");

            textArea.value = "synth sound";

            let resolveFetch;
            global.fetch = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolveFetch = resolve;
                    })
            );

            const submitPromise = submit.onclick();

            expect(widget._promptBlinkInterval).not.toBeNull();
            expect(widget._timerManager.activeCount).toBe(1);

            jest.advanceTimersByTime(5000);
            expect(mockActivity.textMsg).toHaveBeenCalledWith("Generating audio...", 1000);

            widgetWindow.onclose();

            expect(widget._promptBlinkInterval).toBeNull();
            expect(widget._timerManager.activeCount).toBe(0);

            resolveFetch({
                json: () => Promise.resolve({ status: "success" })
            });
            await submitPromise;

            delete window.AI_SAMPLE_ENDPOINT;
            jest.useRealTimers();
        });
    });
});
