/**
 * MusicBlocks v3.6.2
 *
 * @author Lakshay
 *
 * @copyright 2026 Lakshay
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

// --- Global Mocks (must be set before require) ---
const jsdomDocument = global.document;

global._ = msg => msg;
global.DEFAULTOSCILLATORTYPE = "sine";
global.DEFAULTFILTERTYPE = "lowpass";
global.OSCTYPES = ["sine", "triangle", "sawtooth", "square"];
global.FILTERTYPES = ["lowpass", "highpass", "bandpass"];
global.instrumentsFilters = [{}];
global.instrumentsEffects = [{}];
global.platformColor = {
    labelColor: "#90c100",
    selectorBackground: "#f0f0f0",
    selectorBackgroundHOVER: "#e0e0e0"
};
const { oneHundredToFraction, rationalToFraction } = require("../../utils/utils-logic.js");
global.rationalToFraction = jest.fn((...args) => rationalToFraction(...args));
global.oneHundredToFraction = jest.fn((...args) => oneHundredToFraction(...args));
global.last = arr => arr[arr.length - 1];
global.Singer = { RhythmActions: { getNoteValue: jest.fn(() => 0.25) } };
global.delayExecution = jest.fn(ms => new Promise(r => setTimeout(r, ms)));
global.docById = jest.fn(() => ({
    style: {},
    innerHTML: "",
    appendChild: jest.fn(),
    addEventListener: jest.fn(),
    setAttribute: jest.fn(),
    insertRow: jest.fn(() => ({
        insertCell: jest.fn(() => ({
            style: {},
            innerHTML: "",
            appendChild: jest.fn()
        }))
    }))
}));
global.docByName = jest.fn(() => []);
const ManagedTimer = require("../../utils/ManagedTimer.js");
global.ManagedTimer = ManagedTimer;
global.pubsub = require("../../pubsub.js").pubsub;
global.announceToScreenReader = jest.fn();

global.window = {
    innerWidth: 1200,
    widgetWindows: {
        windowFor: jest.fn().mockReturnValue({
            clear: jest.fn(),
            show: jest.fn(),
            addButton: jest.fn().mockReturnValue({ onclick: null }),
            getWidgetBody: jest.fn().mockReturnValue({
                appendChild: jest.fn(),
                append: jest.fn(),
                style: {},
                innerHTML: ""
            }),
            sendToCenter: jest.fn(),
            updateTitle: jest.fn(),
            onclose: null,
            onmaximize: null,
            destroy: jest.fn()
        })
    }
};

global.document = {
    createElement: jest.fn(() => ({
        style: {},
        innerHTML: "",
        appendChild: jest.fn(),
        append: jest.fn(),
        setAttribute: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        insertRow: jest.fn(() => ({
            insertCell: jest.fn(() => ({
                style: {},
                innerHTML: "",
                appendChild: jest.fn()
            }))
        }))
    })),
    getElementById: jest.fn(() => ({
        style: {},
        innerHTML: ""
    }))
};

const TimbreWidget = require("../timbre.js");

describe("TimbreWidget", () => {
    let timbre;

    beforeEach(() => {
        global.instrumentsFilters = [{}];
        global.instrumentsEffects = [{}];
        timbre = new TimbreWidget();
    });

    afterEach(() => {
        if (timbre && typeof timbre._clearWidgetTimers === "function") {
            timbre._clearWidgetTimers();
        }
        jest.useRealTimers();
        jest.clearAllMocks();
    });

    describe("constructor", () => {
        test("should initialize with empty notesToPlay", () => {
            expect(timbre.notesToPlay).toEqual([]);
        });

        test("should initialize with empty env", () => {
            expect(timbre.env).toEqual([]);
        });

        test("should initialize with empty ENVs", () => {
            expect(timbre.ENVs).toEqual([]);
        });

        test("should initialize synthVals with sine oscillator", () => {
            expect(timbre.synthVals.oscillator.type).toBe("sine6");
            expect(timbre.synthVals.oscillator.source).toBe(DEFAULTOSCILLATORTYPE);
        });

        test("should initialize synthVals with default envelope", () => {
            expect(timbre.synthVals.envelope.attack).toBe(0.01);
            expect(timbre.synthVals.envelope.decay).toBe(0.5);
            expect(timbre.synthVals.envelope.sustain).toBe(0.6);
            expect(timbre.synthVals.envelope.release).toBe(0.01);
        });

        test("should initialize adsrMap correctly", () => {
            expect(timbre.adsrMap).toEqual(["attack", "decay", "sustain", "release"]);
        });

        test("should initialize amSynthParamvals", () => {
            expect(timbre.amSynthParamvals.harmonicity).toBe(3);
        });

        test("should initialize fmSynthParamvals", () => {
            expect(timbre.fmSynthParamvals.modulationIndex).toBe(10);
        });

        test("should initialize noiseSynthParamvals", () => {
            expect(timbre.noiseSynthParamvals.noise.type).toBe("white");
        });

        test("should initialize duoSynthParamVals", () => {
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.5);
            expect(timbre.duoSynthParamVals.vibratoRate).toBe(5);
        });

        test("should initialize empty effect arrays", () => {
            expect(timbre.fil).toEqual([]);
            expect(timbre.filterParams).toEqual([]);
            expect(timbre.osc).toEqual([]);
            expect(timbre.oscParams).toEqual([]);
            expect(timbre.tremoloEffect).toEqual([]);
            expect(timbre.tremoloParams).toEqual([]);
            expect(timbre.vibratoEffect).toEqual([]);
            expect(timbre.vibratoParams).toEqual([]);
            expect(timbre.chorusEffect).toEqual([]);
            expect(timbre.chorusParams).toEqual([]);
            expect(timbre.phaserEffect).toEqual([]);
            expect(timbre.phaserParams).toEqual([]);
            expect(timbre.distortionEffect).toEqual([]);
            expect(timbre.distortionParams).toEqual([]);
        });

        test("should initialize empty synth arrays", () => {
            expect(timbre.AMSynthesizer).toEqual([]);
            expect(timbre.AMSynthParams).toEqual([]);
            expect(timbre.FMSynthesizer).toEqual([]);
            expect(timbre.FMSynthParams).toEqual([]);
            expect(timbre.NoiseSynthesizer).toEqual([]);
            expect(timbre.NoiseSynthParams).toEqual([]);
            expect(timbre.duoSynthesizer).toEqual([]);
            expect(timbre.duoSynthParams).toEqual([]);
        });

        test("should initialize all activeParams as inactive", () => {
            const expectedParams = [
                "synth",
                "amsynth",
                "fmsynth",
                "noisesynth",
                "duosynth",
                "envelope",
                "oscillator",
                "filter",
                "effects",
                "chorus",
                "vibrato",
                "phaser",
                "distortion",
                "tremolo",
                "pitchshift"
            ];
            expect(timbre.activeParams).toEqual(expectedParams);
            for (const param of expectedParams) {
                expect(timbre.isActive[param]).toBe(false);
            }
        });

        test("should set default instrumentName", () => {
            expect(timbre.instrumentName).toBe("custom");
        });

        test("should set blockNo to null", () => {
            expect(timbre.blockNo).toBeNull();
        });

        test("should initialize instrumentsFilters for custom instrument", () => {
            expect(instrumentsFilters[0]["custom"]).toEqual([]);
        });

        test("should initialize instrumentsEffects for custom instrument", () => {
            expect(instrumentsEffects[0]["custom"]).toEqual([]);
        });

        test("should initialize _eventListeners as empty object", () => {
            expect(timbre._eventListeners).toEqual({});
        });
    });

    describe("timer lifecycle", () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        test("should track and clear widget timeouts", () => {
            const callback = jest.fn();

            timbre._setWidgetTimeout(callback, 500);

            expect(timbre._timerManager.activeTimeoutCount).toBe(1);
            expect(timbre._clearWidgetTimers()).toBe(1);

            jest.advanceTimersByTime(500);

            expect(callback).not.toHaveBeenCalled();
            expect(timbre._timerManager.activeTimeoutCount).toBe(0);
        });

        test("_changeBlock should schedule delayed block replacement through widget timers", () => {
            timbre.AMSynthesizer = [4];
            jest.spyOn(timbre, "_blockReplace").mockImplementation();

            timbre._changeBlock(8, "FMSynth", null);

            expect(timbre._timerManager.activeTimeoutCount).toBe(1);

            jest.advanceTimersByTime(500);

            expect(timbre._blockReplace).toHaveBeenCalledWith(4, 8);
            expect(timbre._timerManager.activeTimeoutCount).toBe(0);
        });

        test("_clearWidgetTimers should cancel pending delayed block replacement", () => {
            timbre.AMSynthesizer = [4];
            jest.spyOn(timbre, "_blockReplace").mockImplementation();

            timbre._changeBlock(8, "FMSynth", null);
            timbre._clearWidgetTimers();
            jest.advanceTimersByTime(500);

            expect(timbre._blockReplace).not.toHaveBeenCalled();
            expect(timbre._timerManager.activeTimeoutCount).toBe(0);
        });
    });

    describe("timer fallback without ManagedTimer", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            timbre._timerManager = null;
        });

        test("_setWidgetTimeout tracks the timeout and runs the callback, then stops tracking it", () => {
            const callback = jest.fn();

            const id = timbre._setWidgetTimeout(callback, 500);
            expect(timbre._activeTimeouts.has(id)).toBe(true);

            jest.advanceTimersByTime(500);

            expect(callback).toHaveBeenCalledTimes(1);
            expect(timbre._activeTimeouts.has(id)).toBe(false);
        });

        test("_clearWidgetTimeout returns false for null or undefined ids", () => {
            expect(timbre._clearWidgetTimeout(null)).toBe(false);
            expect(timbre._clearWidgetTimeout(undefined)).toBe(false);
        });

        test("_clearWidgetTimeout cancels a tracked timeout before it fires", () => {
            const callback = jest.fn();
            const id = timbre._setWidgetTimeout(callback, 500);

            expect(timbre._clearWidgetTimeout(id)).toBe(true);
            expect(timbre._activeTimeouts.has(id)).toBe(false);

            jest.advanceTimersByTime(500);
            expect(callback).not.toHaveBeenCalled();
        });

        test("_clearWidgetTimeout returns false for an untracked id", () => {
            expect(timbre._clearWidgetTimeout(999999)).toBe(false);
        });

        test("_clearWidgetTimers cancels tracked timeouts, resets the preview id, and returns the count", () => {
            timbre._setWidgetTimeout(jest.fn(), 500);
            timbre._setWidgetTimeout(jest.fn(), 700);
            timbre._previewTimerId = 123;

            const count = timbre._clearWidgetTimers();

            expect(count).toBe(2);
            expect(timbre._activeTimeouts.size).toBe(0);
            expect(timbre._previewTimerId).toBeNull();
        });
    });

    describe("timer delegation to ManagedTimer", () => {
        test("_setWidgetTimeout delegates to the timer manager", () => {
            const callback = jest.fn();
            timbre._timerManager = {
                setTimeout: jest.fn().mockReturnValue(42),
                clearAll: jest.fn().mockReturnValue(0)
            };

            expect(timbre._setWidgetTimeout(callback, 500)).toBe(42);
            expect(timbre._timerManager.setTimeout).toHaveBeenCalledWith(callback, 500);
        });

        test("_clearWidgetTimeout returns true when the manager clears the timeout", () => {
            timbre._timerManager = {
                clearTimeout: jest.fn().mockReturnValue(true),
                clearAll: jest.fn().mockReturnValue(0)
            };

            expect(timbre._clearWidgetTimeout(5)).toBe(true);
            expect(timbre._timerManager.clearTimeout).toHaveBeenCalledWith(5);
        });
    });

    describe("_changeBlock synth-swap branches", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            timbre.AMSynthesizer = [];
            timbre.FMSynthesizer = [];
            timbre.duoSynthesizer = [];
        });

        test("replaces the most recent FM block when switching away from FMSynth", () => {
            timbre.FMSynthesizer = [9];
            jest.spyOn(timbre, "_blockReplace").mockImplementation();

            timbre._changeBlock(8, "AMSynth", null);
            jest.advanceTimersByTime(500);

            expect(timbre._blockReplace).toHaveBeenCalledWith(9, 8);
            expect(timbre.FMSynthesizer).toEqual([]);
        });

        test("replaces the most recent DuoSynth block when switching away from DuoSynth", () => {
            timbre.duoSynthesizer = [7];
            jest.spyOn(timbre, "_blockReplace").mockImplementation();

            timbre._changeBlock(8, "AMSynth", null);
            jest.advanceTimersByTime(500);

            expect(timbre._blockReplace).toHaveBeenCalledWith(7, 8);
            expect(timbre.duoSynthesizer).toEqual([]);
        });

        test("connects two children when choosing FMSynth with no existing synths", () => {
            jest.spyOn(timbre, "blockConnection").mockImplementation();

            timbre._changeBlock(8, "FMSynth", 99);
            jest.advanceTimersByTime(500);

            expect(timbre.blockConnection).toHaveBeenCalledWith(2, 99);
        });

        test("connects three children for any other synth with no existing synths", () => {
            jest.spyOn(timbre, "blockConnection").mockImplementation();

            timbre._changeBlock(8, "DuoSynth", 99);
            jest.advanceTimersByTime(500);

            expect(timbre.blockConnection).toHaveBeenCalledWith(3, 99);
        });
    });

    describe("_setDuoSynthParamVals", () => {
        test("stores the absolute vibrato rate and the amount as a fraction", () => {
            timbre._setDuoSynthParamVals(5, 50);

            expect(timbre.duoSynthParamVals.vibratoRate).toBe(5);
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.5);
        });

        test("normalizes negative inputs to their absolute values", () => {
            timbre._setDuoSynthParamVals(-5, -50);

            expect(timbre.duoSynthParamVals.vibratoRate).toBe(5);
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.5);
        });
    });

    describe("synth parameters", () => {
        test("should allow updating synthVals envelope", () => {
            timbre.synthVals.envelope.attack = 0.1;
            timbre.synthVals.envelope.decay = 0.3;
            timbre.synthVals.envelope.sustain = 0.8;
            timbre.synthVals.envelope.release = 0.2;
            expect(timbre.synthVals.envelope.attack).toBe(0.1);
            expect(timbre.synthVals.envelope.decay).toBe(0.3);
            expect(timbre.synthVals.envelope.sustain).toBe(0.8);
            expect(timbre.synthVals.envelope.release).toBe(0.2);
        });

        test("should allow updating oscillator type", () => {
            timbre.synthVals.oscillator.type = "triangle6";
            expect(timbre.synthVals.oscillator.type).toBe("triangle6");
        });

        test("should allow updating amSynth harmonicity", () => {
            timbre.amSynthParamvals.harmonicity = 5;
            expect(timbre.amSynthParamvals.harmonicity).toBe(5);
        });

        test("should allow updating fmSynth modulationIndex", () => {
            timbre.fmSynthParamvals.modulationIndex = 20;
            expect(timbre.fmSynthParamvals.modulationIndex).toBe(20);
        });

        test("should allow updating noise type", () => {
            timbre.noiseSynthParamvals.noise.type = "pink";
            expect(timbre.noiseSynthParamvals.noise.type).toBe("pink");
        });

        test("should allow updating duoSynth params", () => {
            timbre.duoSynthParamVals.vibratoAmount = 0.8;
            timbre.duoSynthParamVals.vibratoRate = 10;
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.8);
            expect(timbre.duoSynthParamVals.vibratoRate).toBe(10);
        });
    });

    describe("active params management", () => {
        test("should toggle isActive for a parameter", () => {
            expect(timbre.isActive["synth"]).toBe(false);
            timbre.isActive["synth"] = true;
            expect(timbre.isActive["synth"]).toBe(true);
        });

        test("should allow activating multiple params", () => {
            timbre.isActive["envelope"] = true;
            timbre.isActive["filter"] = true;
            expect(timbre.isActive["envelope"]).toBe(true);
            expect(timbre.isActive["filter"]).toBe(true);
            expect(timbre.isActive["effects"]).toBe(false);
        });
    });

    describe("effect arrays", () => {
        test("should allow adding filter entries", () => {
            timbre.fil.push("lowpass");
            timbre.filterParams.push({ frequency: 400 });
            expect(timbre.fil).toHaveLength(1);
            expect(timbre.filterParams[0].frequency).toBe(400);
        });

        test("should allow adding oscillator entries", () => {
            timbre.osc.push("sine");
            timbre.oscParams.push({ partialCount: 6 });
            expect(timbre.osc).toHaveLength(1);
        });

        test("should allow adding effect entries", () => {
            timbre.tremoloEffect.push(true);
            timbre.tremoloParams.push({ frequency: 10, depth: 0.5 });
            timbre.vibratoEffect.push(true);
            timbre.vibratoParams.push({ frequency: 5, depth: 0.3 });
            expect(timbre.tremoloEffect).toHaveLength(1);
            expect(timbre.vibratoEffect).toHaveLength(1);
        });
    });

    describe("phaser defaults", () => {
        test("should keep UI, block, and cached defaults in sync for Phaser", async () => {
            const originalDocById = global.docById;
            const originalDocByName = global.docByName;
            const originalGetElementById = global.document.getElementById;
            const originalDelayExecution = global.delayExecution;
            const createNode = () => ({
                style: {},
                value: "",
                textContent: "",
                innerHTML: "",
                appendChild: jest.fn(),
                append: jest.fn(),
                setAttribute: jest.fn(),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                insertRow: jest.fn(() => ({
                    insertCell: jest.fn(() => ({
                        style: {},
                        innerHTML: "",
                        appendChild: jest.fn()
                    }))
                }))
            });

            const nodeById = {};
            const getNode = id => {
                if (!nodeById[id]) {
                    nodeById[id] = createNode();
                }
                return nodeById[id];
            };

            const effectsRadios = ["Tremolo", "Vibrato", "Chorus", "Phaser", "Distortion"].map(
                value => ({ value, onclick: null })
            );

            global.docById.mockImplementation(getNode);
            global.docByName.mockImplementation(name =>
                name === "effectsName" ? effectsRadios : []
            );
            global.document.getElementById = jest.fn(getNode);
            global.delayExecution.mockImplementation(() => Promise.resolve());

            timbre.activity = {
                blocks: {
                    blockList: [{ connections: [null, null, null] }],
                    loadNewBlocks: jest.fn()
                },
                logo: {
                    synth: {
                        createSynth: jest.fn()
                    }
                }
            };
            timbre.blockNo = 0;
            timbre.clampConnection = jest.fn();

            try {
                timbre._effects();
                await effectsRadios[3].onclick({ target: { value: "Phaser" } });

                expect(getNode("myRangeFx2").value).toBe(100);
                expect(getNode("myspanFx2").textContent).toBe("100");
                expect(timbre.phaserParams).toEqual([5, 3, 100]);
                expect(instrumentsEffects[0][timbre.instrumentName]["baseFrequency"]).toBe(100);

                const phaserBlock = timbre.activity.blocks.loadNewBlocks.mock.calls[0][0];
                expect(phaserBlock[3][1][1].value).toBe(100);
            } finally {
                global.docById = originalDocById;
                global.docByName = originalDocByName;
                global.document.getElementById = originalGetElementById;
                global.delayExecution = originalDelayExecution;
            }
        });
    });

    describe("notes management", () => {
        test("should allow adding notes to play", () => {
            timbre.notesToPlay.push(["C4", 4]);
            timbre.notesToPlay.push(["D4", 4]);
            expect(timbre.notesToPlay).toHaveLength(2);
        });

        test("should allow clearing notesToPlay", () => {
            timbre.notesToPlay.push(["C4", 4]);
            timbre.notesToPlay = [];
            expect(timbre.notesToPlay).toHaveLength(0);
        });
    });

    describe("DuoSynth selector", () => {
        let mockDocument;
        let mockDocById;
        let mockDocByName;
        let mockDelayExecution;

        const createBlock = (name, connections, value) => ({
            name,
            connections,
            value,
            text: { text: value === undefined ? "" : value.toString() },
            updateCache: jest.fn(),
            isClampBlock: jest.fn(() => false)
        });

        const setupDuoSynthWidget = () => {
            const blocks = {
                blockList: [createBlock("settimbre", [null, null, null])],
                clampBlocksToCheck: [],
                findBottomBlock: jest.fn(() => null),
                adjustDocks: jest.fn(),
                adjustExpandableClampBlock: jest.fn(),
                sendStackToTrash: jest.fn(),
                loadNewBlocks: jest.fn(blockObjs => {
                    const blockOffset = blocks.blockList.length;

                    for (const blockObj of blockObjs) {
                        const blockName = Array.isArray(blockObj[1]) ? blockObj[1][0] : blockObj[1];
                        const value = Array.isArray(blockObj[1]) ? blockObj[1][1].value : undefined;
                        const connections = blockObj[4].map(connection =>
                            connection === null ? null : connection + blockOffset
                        );

                        blocks.blockList.push(createBlock(blockName, connections, value));
                    }
                })
            };

            timbre = new TimbreWidget();
            timbre.blockNo = 0;
            timbre._playNote = jest.fn();
            timbre.activity = {
                blocks,
                logo: {
                    synth: {
                        createSynth: jest.fn()
                    }
                },
                refreshCanvas: jest.fn(),
                saveLocally: jest.fn()
            };
            timbre.timbreTableDiv = jsdomDocument.createElement("div");
            jsdomDocument.body.appendChild(timbre.timbreTableDiv);
        };

        beforeEach(() => {
            mockDocument = global.document;
            mockDocById = global.docById;
            mockDocByName = global.docByName;
            mockDelayExecution = global.delayExecution;

            global.document = jsdomDocument;
            global.docById = id => jsdomDocument.getElementById(id);
            global.docByName = name => jsdomDocument.getElementsByName(name);
            global.delayExecution = jest.fn(() => new Promise(() => {}));
            jsdomDocument.body.textContent = "";

            setupDuoSynthWidget();
        });

        afterEach(() => {
            jsdomDocument.body.textContent = "";
            global.document = mockDocument;
            global.docById = mockDocById;
            global.docByName = mockDocByName;
            global.delayExecution = mockDelayExecution;
        });

        test("renders controls on the first DuoSynth click without waiting", () => {
            timbre._synth();

            const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
            duoRadio.onclick({ target: duoRadio });

            expect(global.delayExecution).not.toHaveBeenCalled();
            expect(jsdomDocument.getElementById("wrapperS0")).not.toBeNull();
            expect(jsdomDocument.getElementById("wrapperS1")).not.toBeNull();
            expect(timbre.duoSynthesizer).toEqual([1]);
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.06);
            expect(timbre.activity.logo.synth.createSynth).toHaveBeenCalledWith(
                0,
                "custom",
                "duosynth",
                timbre.duoSynthParamVals
            );
        });

        test.each(["AMSynth", "FMSynth"])(
            "renders DuoSynth controls on the first click after %s",
            synthName => {
                timbre._synth();

                const firstRadio = jsdomDocument.querySelector(`input[value="${synthName}"]`);
                firstRadio.onclick({ target: firstRadio });
                expect(jsdomDocument.getElementById("wrapperS0")).not.toBeNull();

                const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
                duoRadio.onclick({ target: duoRadio });

                expect(global.delayExecution).not.toHaveBeenCalled();
                expect(jsdomDocument.getElementById("chosen").textContent).toBe("DuoSynth");
                expect(jsdomDocument.getElementById("wrapperS0")).not.toBeNull();
                expect(jsdomDocument.getElementById("wrapperS1")).not.toBeNull();
                expect(timbre.duoSynthParamVals.vibratoRate).toBe(10);
                expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.06);
            }
        );

        test("reuses existing DuoSynth block values without double-normalizing amount", () => {
            timbre.duoSynthesizer.push(1);
            timbre.duoSynthParams.push(10);
            timbre.duoSynthParams.push(20);
            timbre._synth();

            const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
            duoRadio.onclick({ target: duoRadio });

            expect(jsdomDocument.getElementById("myRangeS0").value).toBe("10");
            expect(jsdomDocument.getElementById("myRangeS1").value).toBe("20");
            expect(timbre.duoSynthParamVals.vibratoRate).toBe(10);
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.2);
        });

        test("updates the matching DuoSynth parameter from each slider", () => {
            timbre._synth();

            const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
            duoRadio.onclick({ target: duoRadio });

            const changeEvent = new jsdomDocument.defaultView.Event("change", { bubbles: true });
            const rateSlider = jsdomDocument.getElementById("myRangeS0");
            rateSlider.value = "12";
            rateSlider.dispatchEvent(changeEvent);

            const amountSlider = jsdomDocument.getElementById("myRangeS1");
            amountSlider.value = "7";
            amountSlider.dispatchEvent(
                new jsdomDocument.defaultView.Event("change", { bubbles: true })
            );

            expect(timbre.duoSynthParamVals.vibratoRate).toBe(12);
            expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.07);
            expect(timbre.duoSynthParams).toEqual(["12", "7"]);
            expect(timbre.activity.blocks.blockList[2].value).toBe("12");
            expect(timbre.activity.blocks.blockList[3].value).toBe("7");
        });

        test("updates envelope parameter when wrapperEnv range changes", () => {
            timbre.isActive["envelope"] = true;
            jest.spyOn(timbre, "_update").mockImplementation();
            jest.spyOn(timbre, "_playNote").mockImplementation();
            jest.spyOn(timbre.activity.logo.synth, "createSynth").mockImplementation();

            timbre._envelope(false);

            const changeEvent = new jsdomDocument.defaultView.Event("change", { bubbles: true });
            const envSlider = jsdomDocument.getElementById("myRange0");
            envSlider.value = "50";

            envSlider.dispatchEvent(changeEvent);

            expect(timbre.synthVals.envelope.attack).toBe(0.5);
            expect(timbre._update).toHaveBeenCalled();
            expect(timbre.activity.logo.synth.createSynth).toHaveBeenCalled();
            expect(timbre._playNote).toHaveBeenCalledWith("G4", 1 / 8);
        });

        test("synth panel renders accessible radio labels and updates numeric readout live on input", () => {
            timbre._recordUndo = jest.fn();
            timbre._synth();

            const radioGroup = jsdomDocument.querySelector('#synth0 [role="radiogroup"]');
            expect(radioGroup).not.toBeNull();
            expect(radioGroup.getAttribute("aria-label")).toBe("Synthesizer");

            const amLabel = jsdomDocument.querySelector('label[for="synthRadioAM"]');
            expect(amLabel).not.toBeNull();
            expect(amLabel.textContent).toBe("AM synth");
            const amRadio = jsdomDocument.getElementById("synthRadioAM");
            amRadio.checked = true;
            amRadio.onclick({ target: amRadio });

            const slider = jsdomDocument.getElementById("myRangeS0");
            const span = jsdomDocument.getElementById("myspanS0");
            const sliderLabel = jsdomDocument.querySelector('label[for="myRangeS0"]');
            expect(sliderLabel.textContent).toBe("harmonicity");
            expect(slider.getAttribute("aria-label")).toBe("harmonicity");

            slider.value = "42";
            slider.dispatchEvent(new jsdomDocument.defaultView.Event("input", { bubbles: true }));

            expect(span.textContent).toBe("42");
            expect(slider.getAttribute("aria-valuetext")).toBe("42");
            expect(timbre._recordUndo).not.toHaveBeenCalled();
            expect(timbre._playNote).not.toHaveBeenCalled();
        });

        test("oscillator panel associates labels and updates partials readout live on input", () => {
            jest.spyOn(timbre, "_update").mockImplementation();
            timbre.oscParams = ["sine", 6];
            timbre._oscillator(false);

            const select = jsdomDocument.getElementById("selOsc1");
            const selectLabel = jsdomDocument.querySelector('label[for="selOsc1"]');
            expect(selectLabel.textContent).toBe("type");
            expect(select.getAttribute("aria-label")).toBe("type");

            const slider = jsdomDocument.getElementById("myRangeO0");
            const span = jsdomDocument.getElementById("myspanO0");
            const sliderLabel = jsdomDocument.querySelector('label[for="myRangeO0"]');
            expect(sliderLabel.textContent).toBe("partials");
            expect(slider.getAttribute("aria-label")).toBe("partials");
            expect(slider.getAttribute("aria-valuetext")).toBe("6");

            slider.value = "14";
            slider.dispatchEvent(new jsdomDocument.defaultView.Event("input", { bubbles: true }));

            expect(span.textContent).toBe("14");
            expect(slider.getAttribute("aria-valuetext")).toBe("14");
        });

        test("envelope panel labels ADSR sliders for screen readers and updates readouts live on input", () => {
            jest.spyOn(timbre, "_update").mockImplementation();
            timbre.ENVs = [1, 50, 60, 1];
            timbre._recordUndo = jest.fn();
            timbre._envelope(false);

            const expectedNames = ["Attack", "Decay", "Sustain", "Release"];
            expectedNames.forEach((name, idx) => {
                const slider = jsdomDocument.getElementById("myRange" + idx);
                expect(slider.getAttribute("aria-label")).toBe(name);
            });
            const circles = jsdomDocument.querySelectorAll(".circle");
            circles.forEach(circle => {
                expect(circle.getAttribute("aria-hidden")).toBe("true");
            });

            const attackSlider = jsdomDocument.getElementById("myRange0");
            const attackSpan = jsdomDocument.getElementById("myspan0");
            attackSlider.value = "37";
            attackSlider.dispatchEvent(
                new jsdomDocument.defaultView.Event("input", { bubbles: true })
            );

            expect(attackSpan.textContent).toBe("37");
            expect(attackSlider.getAttribute("aria-valuetext")).toBe("37");
            expect(timbre._recordUndo).not.toHaveBeenCalled();
            expect(timbre._playNote).not.toHaveBeenCalled();
        });

        test("filter panel creates accessible select, rolloff radio labels, and frequency slider", () => {
            jest.spyOn(timbre, "_update").mockImplementation();
            const filterButtonCell = jsdomDocument.createElement("div");
            filterButtonCell.id = "filterButtonCell";
            jsdomDocument.body.appendChild(filterButtonCell);
            timbre.fil = [1];
            timbre.filterParams = ["lowpass", -12, 392];
            timbre._filter();

            expect(jsdomDocument.querySelector('label[for="sel0"]').textContent).toBe("type");
            expect(jsdomDocument.getElementById("sel0").getAttribute("aria-label")).toBe("type");
            expect(jsdomDocument.querySelector('label[for="radio1"]').textContent).toBe("-24");
            expect(jsdomDocument.querySelector('label[for="myRangeF0"]').textContent).toBe(
                "frequency"
            );
            expect(jsdomDocument.getElementById("myRangeF0").getAttribute("aria-label")).toBe(
                "frequency"
            );
        });

        test("_updateFilters syncs frequency slider value, readout span, and aria-valuetext", () => {
            jest.spyOn(timbre, "_update").mockImplementation();
            const filterButtonCell = jsdomDocument.createElement("div");
            filterButtonCell.id = "filterButtonCell";
            jsdomDocument.body.appendChild(filterButtonCell);
            timbre.fil = [1];
            timbre.filterParams = ["lowpass", -12, 392];
            timbre._filter();

            instrumentsFilters[0][timbre.instrumentName] = [
                { filterType: "highpass", filterRolloff: -24, filterFrequency: 880 }
            ];
            timbre._updateFilters();

            const freqSlider = jsdomDocument.getElementById("myRangeF0");
            expect(freqSlider.value).toBe("880");
            expect(freqSlider.getAttribute("aria-valuetext")).toBe("880");
            expect(jsdomDocument.getElementById("myspanF0").textContent).toBe("880");
        });

        test("effects panel binds clickable radio labels and formats live slider readouts on input", () => {
            timbre.tremoloEffect = [1];
            timbre.tremoloParams = [10, 50];
            timbre.vibratoEffect = [2];
            timbre.vibratoParams = [5, 16];
            timbre._effects();

            const radioGroup = jsdomDocument.querySelector('#effect0 [role="radiogroup"]');
            expect(radioGroup.getAttribute("aria-label")).toBe("Effects");
            const vibratoLabel = jsdomDocument.querySelector('label[for="effectRadioVibrato"]');
            expect(vibratoLabel.textContent).toBe("vibrato");

            const vibratoRadio = jsdomDocument.getElementById("effectRadioVibrato");
            vibratoRadio.checked = true;
            vibratoRadio.onclick({ target: vibratoRadio });

            const intensitySlider = jsdomDocument.getElementById("myRangeFx0");
            const rateSlider = jsdomDocument.getElementById("myRangeFx1");
            expect(jsdomDocument.querySelector('label[for="myRangeFx0"]').textContent).toBe(
                "intensity"
            );
            expect(intensitySlider.getAttribute("aria-label")).toBe("intensity");
            expect(rateSlider.getAttribute("aria-label")).toBe("rate");

            intensitySlider.value = "12.345";
            intensitySlider.dispatchEvent(
                new jsdomDocument.defaultView.Event("input", { bubbles: true })
            );
            expect(jsdomDocument.getElementById("myspanFx0").textContent).toBe("12.35");
            expect(intensitySlider.getAttribute("aria-valuetext")).toBe("12.35");

            rateSlider.value = "12.5";
            rateSlider.dispatchEvent(
                new jsdomDocument.defaultView.Event("input", { bubbles: true })
            );
            expect(jsdomDocument.getElementById("myspanFx1").textContent).toBe("1/8");
            expect(rateSlider.getAttribute("aria-valuetext")).toBe("1/8");
        });

        test("effects panel initializes Vibrato defaults with aria-valuetext 5 and 1/16 when no vibrato block exists", async () => {
            const originalDelayExecution = global.delayExecution;
            global.delayExecution = jest.fn(() => Promise.resolve());
            timbre.blockNo = 0;
            timbre.activity = {
                blocks: {
                    blockList: [{ connections: [null, null, 0] }],
                    loadNewBlocks: jest.fn()
                },
                logo: { synth: { createSynth: jest.fn() } }
            };
            timbre.clampConnectionVspace = jest.fn();
            timbre.vibratoEffect = [];
            timbre.vibratoParams = [];

            try {
                timbre._effects();
                const vibratoRadio = jsdomDocument.getElementById("effectRadioVibrato");
                vibratoRadio.checked = true;
                await vibratoRadio.onclick({ target: vibratoRadio });

                const intensitySlider = jsdomDocument.getElementById("myRangeFx0");
                const rateSlider = jsdomDocument.getElementById("myRangeFx1");
                expect(intensitySlider.getAttribute("aria-valuetext")).toBe("5");
                expect(jsdomDocument.getElementById("myspanFx0").textContent).toBe("5");
                expect(rateSlider.getAttribute("aria-valuetext")).toBe("1/16");
                expect(jsdomDocument.getElementById("myspanFx1").textContent).toBe("1/16");
            } finally {
                global.delayExecution = originalDelayExecution;
            }
        });
    });

    describe("init / toolbar buttons", () => {
        let originalWidgetWindows;
        let mockWidgetWindow;
        let addButtonCalls;
        let mockActivity;

        const freshButton = () => ({ style: {}, onclick: null, id: "" });
        const getButton = icon => addButtonCalls.find(call => call.icon === icon).btn;

        beforeEach(() => {
            addButtonCalls = [];
            mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn(icon => {
                    const btn = freshButton();
                    addButtonCalls.push({ icon, btn });
                    return btn;
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                }),
                sendToCenter: jest.fn(),
                destroy: jest.fn(),
                onclose: null
            };

            originalWidgetWindows = window.widgetWindows;
            window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWidgetWindow)
            };

            mockActivity = {
                errorMsg: jest.fn(),
                textMsg: jest.fn(),
                hideMsgs: jest.fn()
            };

            jest.spyOn(timbre, "_play").mockImplementation();
            jest.spyOn(timbre, "_save").mockImplementation();
            jest.spyOn(timbre, "_synth").mockImplementation();
            jest.spyOn(timbre, "_effects").mockImplementation();
            jest.spyOn(timbre, "_addFilter").mockImplementation();
            jest.spyOn(timbre, "_undo").mockImplementation();
            jest.spyOn(timbre, "_clearWidgetTimers").mockImplementation(() => 0);
            jest.spyOn(timbre, "_cleanupEventListeners").mockImplementation();
        });

        afterEach(() => {
            window.widgetWindows = originalWidgetWindows;
        });

        test("creates the widget window and wires onclose cleanup", () => {
            timbre.init(mockActivity);

            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                timbre,
                "timbre",
                "timbre",
                true
            );
            expect(mockWidgetWindow.clear).toHaveBeenCalled();
            expect(mockWidgetWindow.show).toHaveBeenCalled();
            expect(timbre.activity).toBe(mockActivity);
            expect(timbre._playing).toBe(false);
            expect(timbre._delta).toBe(0);

            mockWidgetWindow.onclose();

            expect(timbre._playing).toBe(false);
            expect(timbre._clearWidgetTimers).toHaveBeenCalled();
            expect(timbre._cleanupEventListeners).toHaveBeenCalled();
            expect(mockActivity.hideMsgs).toHaveBeenCalled();
            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
        });

        test("creates all toolbar buttons in order and finalizes the window", () => {
            timbre.init(mockActivity);

            expect(addButtonCalls.map(call => call.icon)).toEqual([
                "play-button.svg",
                "export-chunk.svg",
                "synth.svg",
                "oscillator.svg",
                "envelope.svg",
                "effects.svg",
                "filter.svg",
                "filter+.svg",
                "restore-button.svg"
            ]);
            expect(mockActivity.textMsg).toHaveBeenCalled();
            expect(mockWidgetWindow.sendToCenter).toHaveBeenCalled();
        });

        test("play button triggers _play", () => {
            timbre.init(mockActivity);
            getButton("play-button.svg").onclick();
            expect(timbre._play).toHaveBeenCalled();
        });

        test("save button triggers _save", () => {
            timbre.init(mockActivity);
            getButton("export-chunk.svg").onclick();
            expect(timbre._save).toHaveBeenCalled();
        });

        test("synth button activates the synth panel when no oscillator exists", () => {
            timbre.init(mockActivity);
            getButton("synth.svg").onclick();

            expect(timbre.isActive["synth"]).toBe(true);
            expect(timbre._synth).toHaveBeenCalled();
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
        });

        test("synth button reports an error when an oscillator already exists", () => {
            timbre.osc.push(1);
            timbre.init(mockActivity);
            getButton("synth.svg").onclick();

            expect(timbre._synth).not.toHaveBeenCalled();
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Unable to use synth due to existing oscillator.",
                3000
            );
        });

        test("effects button activates the effects panel", () => {
            timbre.init(mockActivity);
            getButton("effects.svg").onclick();

            expect(timbre.isActive["effects"]).toBe(true);
            expect(timbre._effects).toHaveBeenCalled();
        });

        test("undo button triggers _undo", () => {
            timbre.init(mockActivity);
            getButton("restore-button.svg").onclick();
            expect(timbre._undo).toHaveBeenCalled();
        });

        test("add-filter button only triggers _addFilter when the filter panel is active", () => {
            timbre.init(mockActivity);
            const addFilterButton = getButton("filter+.svg");

            addFilterButton.onclick();
            expect(timbre._addFilter).not.toHaveBeenCalled();

            timbre.isActive["filter"] = true;
            addFilterButton.onclick();
            expect(timbre._addFilter).toHaveBeenCalled();
        });

        test("add-filter button stays greyed out on non-filter tabs and enables on the filter tab", async () => {
            const origWidgetButton = global.platformColor.widgetButton;
            const origWidgetButtonSelect = global.platformColor.widgetButtonSelect;
            global.platformColor.widgetButton = "#ffffff";
            global.platformColor.widgetButtonSelect = "#ffcc00";

            const oscSpy = jest.spyOn(timbre, "_oscillator").mockImplementation();
            const envSpy = jest.spyOn(timbre, "_envelope").mockImplementation();
            const filSpy = jest.spyOn(timbre, "_filter").mockImplementation();
            const blockConnectionSpy = jest
                .spyOn(timbre, "blockConnection")
                .mockImplementation(() => Promise.resolve());

            try {
                // Missing targetBlock should not enable the add-filter button
                mockActivity.blocks = {
                    blockList: [],
                    findBottomBlock: jest.fn(() => null)
                };
                timbre.init(mockActivity);
                const addFilterButton = getButton("filter+.svg");
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                await getButton("filter.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                // With a valid targetBlock, only the Filter tab enables add-filter
                mockActivity.blocks = {
                    blockList: [{ connections: [null, null, null] }],
                    findBottomBlock: jest.fn(() => null),
                    loadNewBlocks: jest.fn()
                };
                timbre.blockNo = 0;
                timbre.osc = [1];
                timbre.env = [1];
                timbre.fil = [1];

                getButton("synth.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                getButton("effects.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                await getButton("oscillator.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                await getButton("envelope.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                await getButton("filter.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#ffffff");

                // Switching back to a non-filter tab disables the visual state again
                getButton("synth.svg").onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");
            } finally {
                global.platformColor.widgetButton = origWidgetButton;
                global.platformColor.widgetButtonSelect = origWidgetButtonSelect;
                blockConnectionSpy.mockRestore();
                oscSpy.mockRestore();
                envSpy.mockRestore();
                filSpy.mockRestore();
            }
        });

        test("shared _creatingBlock lock prevents double-clicks and cross-button races until blockConnection settles", async () => {
            const originalDelayExecution = global.delayExecution;
            const origWidgetButton = global.platformColor.widgetButton;
            const origWidgetButtonSelect = global.platformColor.widgetButtonSelect;
            global.platformColor.widgetButton = "#ffffff";
            global.platformColor.widgetButtonSelect = "#ffcc00";

            const pendingResolvers = [];
            global.delayExecution = jest.fn(
                () =>
                    new Promise(resolve => {
                        pendingResolvers.push(resolve);
                    })
            );

            let resolveConnection;
            const loadNewBlocks = jest.fn();
            const blockConnectionSpy = jest.spyOn(timbre, "blockConnection").mockImplementation(
                () =>
                    new Promise(resolve => {
                        resolveConnection = resolve;
                    })
            );
            const oscSpy = jest.spyOn(timbre, "_oscillator").mockImplementation();
            const envSpy = jest.spyOn(timbre, "_envelope").mockImplementation();
            const filSpy = jest.spyOn(timbre, "_filter").mockImplementation();

            mockActivity.blocks = {
                blockList: [{ connections: [null, null, 1] }, { connections: [0, null, null] }],
                findBottomBlock: jest.fn(() => 1),
                loadNewBlocks
            };
            timbre.blockNo = 0;

            const flushDelays = async () => {
                while (pendingResolvers.length > 0) {
                    const resolve = pendingResolvers.shift();
                    resolve();
                    await Promise.resolve();
                    await Promise.resolve();
                }
            };

            try {
                timbre.init(mockActivity);

                const oscBtn = getButton("oscillator.svg");
                const envBtn = getButton("envelope.svg");
                const filBtn = getButton("filter.svg");
                const addFilterButton = getButton("filter+.svg");

                // Double-clicking Oscillator and clicking Envelope/Filter while in flight
                const oscFirst = oscBtn.onclick();
                const oscSecond = oscBtn.onclick();
                const envBlocked = envBtn.onclick();
                const filBlocked = filBtn.onclick();
                expect(addFilterButton.style.backgroundColor).toBe("#808080");

                await flushDelays();
                // Lock must still be held while async blockConnection() is pending
                expect(timbre._creatingBlock).toBe(true);
                expect(loadNewBlocks).toHaveBeenCalledTimes(1);

                const envStillBlocked = envBtn.onclick();
                resolveConnection();
                await Promise.all([oscFirst, oscSecond, envBlocked, filBlocked, envStillBlocked]);

                expect(loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(timbre.osc).toHaveLength(1);
                expect(oscSpy).toHaveBeenCalledTimes(1);
                expect(timbre._creatingBlock).toBe(false);

                // Subsequent Envelope click works once Oscillator finished
                blockConnectionSpy.mockImplementation(() => Promise.resolve());
                const envFirst = envBtn.onclick();
                const envSecond = envBtn.onclick();
                await flushDelays();
                await Promise.all([envFirst, envSecond]);
                expect(loadNewBlocks).toHaveBeenCalledTimes(2);
                expect(timbre.env).toHaveLength(1);
                expect(envSpy).toHaveBeenCalledTimes(1);
                expect(timbre._creatingBlock).toBe(false);

                const filFirst = filBtn.onclick();
                const filSecond = filBtn.onclick();
                await flushDelays();
                await Promise.all([filFirst, filSecond]);
                expect(loadNewBlocks).toHaveBeenCalledTimes(3);
                expect(timbre.fil).toHaveLength(1);
                expect(filSpy).toHaveBeenCalledTimes(1);
                expect(timbre._creatingBlock).toBe(false);
            } finally {
                global.delayExecution = originalDelayExecution;
                global.platformColor.widgetButton = origWidgetButton;
                global.platformColor.widgetButtonSelect = origWidgetButtonSelect;
                blockConnectionSpy.mockRestore();
                oscSpy.mockRestore();
                envSpy.mockRestore();
                filSpy.mockRestore();
            }
        });

        test("closing the widget during async block creation aborts stale mutations", async () => {
            const originalDelayExecution = global.delayExecution;
            const pendingResolvers = [];
            global.delayExecution = jest.fn(
                () =>
                    new Promise(resolve => {
                        pendingResolvers.push(resolve);
                    })
            );

            const loadNewBlocks = jest.fn();
            const blockConnectionSpy = jest
                .spyOn(timbre, "blockConnection")
                .mockImplementation(() => Promise.resolve());
            const oscSpy = jest.spyOn(timbre, "_oscillator").mockImplementation();

            mockActivity.blocks = {
                blockList: [{ connections: [null, null, 1] }, { connections: [0, null, null] }],
                findBottomBlock: jest.fn(() => 1),
                loadNewBlocks
            };
            timbre.blockNo = 0;

            try {
                timbre.init(mockActivity);
                const oscPromise = getButton("oscillator.svg").onclick();
                expect(timbre._creatingBlock).toBe(true);

                // Close before the pending delay resolves
                mockWidgetWindow.onclose();
                expect(timbre._creatingBlock).toBe(false);

                while (pendingResolvers.length > 0) {
                    const resolve = pendingResolvers.shift();
                    resolve();
                    await Promise.resolve();
                }
                await oscPromise;

                expect(timbre.osc).toHaveLength(0);
                expect(blockConnectionSpy).not.toHaveBeenCalled();
                expect(oscSpy).not.toHaveBeenCalled();
            } finally {
                global.delayExecution = originalDelayExecution;
                blockConnectionSpy.mockRestore();
                oscSpy.mockRestore();
            }
        });

        const setupAsyncCreationTest = ({ withRealBlocks = false } = {}) => {
            const originalDelayExecution = global.delayExecution;
            const origWidgetButton = global.platformColor.widgetButton;
            const origWidgetButtonSelect = global.platformColor.widgetButtonSelect;
            const origFilterTypes = global.FILTERTYPES;
            global.platformColor.widgetButton = "#ffffff";
            global.platformColor.widgetButtonSelect = "#ffcc00";
            global.FILTERTYPES = [
                ["", "lowpass"],
                ["", "highpass"],
                ["", "bandpass"]
            ];

            const pendingResolvers = [];
            global.delayExecution = jest.fn(
                () =>
                    new Promise(resolve => {
                        pendingResolvers.push(resolve);
                    })
            );

            const flushNextDelay = async () => {
                await Promise.resolve();
                await Promise.resolve();
                const resolve = pendingResolvers.shift();
                if (resolve) {
                    resolve();
                }
                await Promise.resolve();
                await Promise.resolve();
            };

            const flushAllDelays = async () => {
                let guard = 0;
                while (pendingResolvers.length > 0 || guard < 3) {
                    if (pendingResolvers.length > 0) {
                        await flushNextDelay();
                        guard = 0;
                    } else {
                        await Promise.resolve();
                        guard++;
                    }
                }
            };

            const loadNewBlocks = jest.fn(blockObjs => {
                if (!withRealBlocks) {
                    return;
                }
                const offset = mockActivity.blocks.blockList.length;
                for (const blockObj of blockObjs) {
                    const name = Array.isArray(blockObj[1]) ? blockObj[1][0] : blockObj[1];
                    const value = Array.isArray(blockObj[1]) ? blockObj[1][1].value : undefined;
                    const connections = blockObj[4].map(c => (c === null ? null : c + offset));
                    mockActivity.blocks.blockList.push({
                        name,
                        value,
                        connections,
                        text: { text: value === undefined ? "" : String(value) },
                        updateCache: jest.fn()
                    });
                }
            });
            const sendStackToTrash = jest.fn();

            mockActivity.blocks = {
                blockList: [{ connections: [null, null, 1] }, { connections: [0, null, null] }],
                findBottomBlock: jest.fn(() => 1),
                loadNewBlocks,
                sendStackToTrash
            };
            mockActivity.refreshCanvas = jest.fn();
            timbre.blockNo = 0;
            global.instrumentsFilters[0][timbre.instrumentName] = [];

            const oscSpy = jest.spyOn(timbre, "_oscillator").mockImplementation();
            const envSpy = jest.spyOn(timbre, "_envelope").mockImplementation();
            const filSpy = jest.spyOn(timbre, "_filter").mockImplementation();
            const createFilterSpy = jest.spyOn(timbre, "_createFilter").mockImplementation();
            const updateFiltersSpy = jest.spyOn(timbre, "_updateFilters").mockImplementation();
            const playNoteSpy = jest.spyOn(timbre, "_playNote").mockImplementation();
            const resetTableSpy = jest
                .spyOn(timbre, "_resetTimbreTable")
                .mockImplementation(() => jsdomDocument.createElement("div"));
            const blockConnectionSpy = jest
                .spyOn(timbre, "blockConnection")
                .mockImplementation(() => Promise.resolve());

            // Let real _addFilter execute when tests exercise Add filter
            timbre._addFilter.mockRestore();

            return {
                pendingResolvers,
                flushNextDelay,
                flushAllDelays,
                loadNewBlocks,
                sendStackToTrash,
                spies: {
                    oscSpy,
                    envSpy,
                    filSpy,
                    createFilterSpy,
                    updateFiltersSpy,
                    playNoteSpy,
                    resetTableSpy,
                    blockConnectionSpy
                },
                cleanup: () => {
                    global.delayExecution = originalDelayExecution;
                    global.platformColor.widgetButton = origWidgetButton;
                    global.platformColor.widgetButtonSelect = origWidgetButtonSelect;
                    global.FILTERTYPES = origFilterTypes;
                    oscSpy.mockRestore();
                    envSpy.mockRestore();
                    filSpy.mockRestore();
                    createFilterSpy.mockRestore();
                    updateFiltersSpy.mockRestore();
                    playNoteSpy.mockRestore();
                    resetTableSpy.mockRestore();
                    blockConnectionSpy.mockRestore();
                }
            };
        };

        test("switching tabs while creating a filter preserves Add filter state without duplicating filters", async () => {
            const harness = setupAsyncCreationTest({ withRealBlocks: true });
            const origDocById = global.docById;
            const tableEl = { id: "timbreTable", tagName: "DIV" };
            global.docById = jest.fn(id => (id === "timbreTable" ? tableEl : null));

            try {
                timbre.init(mockActivity);
                const filBtn = getButton("filter.svg");
                const synthBtn = getButton("synth.svg");
                const addFilterBtn = getButton("filter+.svg");

                // 1. Start creating the initial filter, then switch to Synth before delay(100) resolves
                const firstFilterPromise = filBtn.onclick();
                expect(timbre._creatingBlock).toBe(true);
                expect(addFilterBtn.style.backgroundColor).toBe("#ffffff");

                synthBtn.onclick();
                expect(timbre.isActive["filter"]).toBe(false);
                expect(addFilterBtn.style.backgroundColor).toBe("#808080");

                // 2. Return to Filter while first creation is still in-flight
                await filBtn.onclick();
                expect(timbre.isActive["filter"]).toBe(true);
                expect(addFilterBtn.style.backgroundColor).toBe("#ffffff");
                expect(harness.loadNewBlocks).toHaveBeenCalledTimes(1);

                // Clicking Add filter while first creation is still pending must not duplicate
                await addFilterBtn.onclick();
                expect(harness.loadNewBlocks).toHaveBeenCalledTimes(1);

                // Finish pending initial filter creation -> Add filter remains enabled
                await harness.flushAllDelays();
                await firstFilterPromise;
                expect(timbre.fil).toHaveLength(1);
                expect(timbre.isActive["filter"]).toBe(true);
                expect(addFilterBtn.style.backgroundColor).toBe("#ffffff");
                expect(timbre._creatingBlock).toBe(false);

                // Oscillator -> switch to Synth before delay(100) settles -> switch back to Oscillator
                const oscPromise = getButton("oscillator.svg").onclick();
                synthBtn.onclick();
                expect(timbre.isActive["oscillator"]).toBe(false);
                await getButton("oscillator.svg").onclick();
                expect(timbre.isActive["oscillator"]).toBe(true);
                expect(harness.spies.resetTableSpy).toHaveBeenCalled();
                await harness.flushAllDelays();
                await oscPromise;
                expect(timbre.osc).toHaveLength(1);
                expect(harness.spies.oscSpy).toHaveBeenCalledTimes(1);

                // Return to Filter tab, then test Add filter switch-away-and-back
                await filBtn.onclick();
                expect(timbre.isActive["filter"]).toBe(true);
                expect(addFilterBtn.style.backgroundColor).toBe("#ffffff");

                // 3. Add a second filter via Add filter, switch to Synth mid-flight, then return
                const callsBeforeSecondAdd = harness.loadNewBlocks.mock.calls.length;
                const secondAddPromise = addFilterBtn.onclick();
                const duplicateAddBlocked = addFilterBtn.onclick();
                expect(harness.loadNewBlocks).toHaveBeenCalledTimes(callsBeforeSecondAdd + 1);

                synthBtn.onclick();
                expect(addFilterBtn.style.backgroundColor).toBe("#808080");

                await filBtn.onclick();
                expect(timbre.isActive["filter"]).toBe(true);
                expect(addFilterBtn.style.backgroundColor).toBe("#ffffff");

                // Still pending -> clicking Add filter again must not start a third block creation
                await addFilterBtn.onclick();
                expect(harness.loadNewBlocks).toHaveBeenCalledTimes(callsBeforeSecondAdd + 1);

                await harness.flushAllDelays();
                await Promise.all([secondAddPromise, duplicateAddBlocked]);
                expect(timbre.fil).toHaveLength(2);
                expect(timbre._creatingBlock).toBe(false);
                expect(addFilterBtn.style.backgroundColor).toBe("#ffffff");

                // 4. After completion, clicking Add filter adds a third filter cleanly
                const thirdAddPromise = addFilterBtn.onclick();
                await harness.flushAllDelays();
                await thirdAddPromise;
                expect(timbre.fil).toHaveLength(3);
                expect(harness.loadNewBlocks).toHaveBeenCalledTimes(callsBeforeSecondAdd + 2);
            } finally {
                global.docById = origDocById;
                harness.cleanup();
            }
        });

        test("staying on another tab during async creation completes audio setup while skipping stale panel renders", async () => {
            const harness = setupAsyncCreationTest({ withRealBlocks: true });
            const origDocById = global.docById;
            const tableEl = { id: "timbreTable", tagName: "DIV" };
            global.docById = jest.fn(id => (id === "timbreTable" ? tableEl : null));
            const createSynth = jest.fn();
            mockActivity.logo = { synth: { createSynth } };

            try {
                timbre.init(mockActivity);

                // Oscillator -> switch to Synth and stay there
                const oscPromise = getButton("oscillator.svg").onclick();
                getButton("synth.svg").onclick();
                await harness.flushAllDelays();
                await oscPromise;
                expect(timbre.osc).toHaveLength(1);
                expect(timbre.isActive["synth"]).toBe(true);
                expect(harness.spies.oscSpy).not.toHaveBeenCalled();
                expect(timbre.synthVals.oscillator.source).toBe(DEFAULTOSCILLATORTYPE);
                expect(createSynth).toHaveBeenCalledTimes(1);

                // Envelope -> switch to Effects and stay there
                const envPromise = getButton("envelope.svg").onclick();
                getButton("effects.svg").onclick();
                await harness.flushAllDelays();
                await envPromise;
                expect(timbre.env).toHaveLength(1);
                expect(timbre.isActive["effects"]).toBe(true);
                expect(harness.spies.envSpy).not.toHaveBeenCalled();
                expect(timbre.synthVals.envelope.decay).toBe(0.5);
                expect(createSynth).toHaveBeenCalledTimes(2);

                // Filter -> switch to Synth and stay there (Add stays disabled, filter audio state registered)
                const filPromise = getButton("filter.svg").onclick();
                getButton("synth.svg").onclick();
                await harness.flushAllDelays();
                await filPromise;
                expect(timbre.fil).toHaveLength(1);
                expect(timbre.isActive["synth"]).toBe(true);
                expect(harness.spies.filSpy).not.toHaveBeenCalled();
                expect(getButton("filter+.svg").style.backgroundColor).toBe("#808080");
                expect(global.instrumentsFilters[0][timbre.instrumentName]).toEqual([
                    { filterType: DEFAULTFILTERTYPE, filterRolloff: -12, filterFrequency: 392 }
                ]);

                // Return to Filter, trigger Add filter, then switch back to Effects
                await getButton("filter.svg").onclick();
                harness.spies.filSpy.mockClear();
                const addPromise = getButton("filter+.svg").onclick();
                getButton("effects.svg").onclick();
                await harness.flushAllDelays();
                await addPromise;
                expect(timbre.fil).toHaveLength(2);
                expect(timbre.isActive["effects"]).toBe(true);
                expect(harness.spies.createFilterSpy).not.toHaveBeenCalled();
                expect(harness.spies.updateFiltersSpy).not.toHaveBeenCalled();
                expect(global.instrumentsFilters[0][timbre.instrumentName]).toHaveLength(2);
                expect(global.instrumentsFilters[0][timbre.instrumentName][1].filterType).toBe(
                    "highpass"
                );
            } finally {
                global.docById = origDocById;
                harness.cleanup();
            }
        });

        test("closing after block allocation rolls back widget arrays and trashes uncommitted blocks", async () => {
            const harness = setupAsyncCreationTest({ withRealBlocks: true });
            const origDocById = global.docById;
            const tableEl = { id: "timbreTable", tagName: "DIV" };
            global.docById = jest.fn(id => (id === "timbreTable" ? tableEl : null));

            try {
                timbre.init(mockActivity);

                // Close Oscillator during the 500ms delay (after 100ms delay pushed osc/oscParams)
                const oscPromise = getButton("oscillator.svg").onclick();
                const allocatedOscRoot = mockActivity.blocks.blockList[2];
                expect(allocatedOscRoot.name).toBe("oscillator");

                await harness.flushNextDelay(); // resolves delay(100)
                expect(timbre.osc).toHaveLength(1);
                expect(timbre.oscParams).toHaveLength(2);

                mockWidgetWindow.onclose();
                await harness.flushAllDelays();
                await oscPromise;

                expect(timbre.osc).toHaveLength(0);
                expect(timbre.oscParams).toHaveLength(0);
                expect(harness.sendStackToTrash).toHaveBeenCalledWith(allocatedOscRoot, false);
                expect(harness.spies.blockConnectionSpy).not.toHaveBeenCalled();
                expect(harness.spies.oscSpy).not.toHaveBeenCalled();

                // Close Envelope during the 500ms delay (after 100ms delay pushed env/ENVs)
                timbre.init(mockActivity);
                const envPromise = getButton("envelope.svg").onclick();
                const allocatedEnvRoot =
                    mockActivity.blocks.blockList[mockActivity.blocks.blockList.length - 5];
                await harness.flushNextDelay(); // resolves delay(100)
                expect(timbre.env).toHaveLength(1);
                expect(timbre.ENVs).toHaveLength(4);

                mockWidgetWindow.onclose();
                await harness.flushAllDelays();
                await envPromise;

                expect(timbre.env).toHaveLength(0);
                expect(timbre.ENVs).toHaveLength(0);
                expect(harness.sendStackToTrash).toHaveBeenCalledWith(allocatedEnvRoot, false);

                // Close _addFilter while blockConnection is in flight
                timbre.init(mockActivity);
                timbre.fil = [0];
                timbre.filterParams = ["lowpass", -12, 392];
                timbre._setActiveExclusive("filter");

                let resolveConn;
                harness.spies.blockConnectionSpy.mockImplementation(
                    () =>
                        new Promise(resolve => {
                            resolveConn = resolve;
                        })
                );

                const addPromise = timbre._addFilter();
                const allocatedFilterRoot =
                    mockActivity.blocks.blockList[mockActivity.blocks.blockList.length - 4];
                await harness.flushNextDelay(); // resolves delay(500) -> awaits blockConnection
                expect(timbre.fil).toHaveLength(2);
                expect(timbre.filterParams).toHaveLength(6);

                mockWidgetWindow.onclose();
                resolveConn();
                await addPromise;

                expect(timbre.fil).toEqual([0]);
                expect(timbre.filterParams).toEqual(["lowpass", -12, 392]);
                expect(harness.sendStackToTrash).toHaveBeenCalledWith(allocatedFilterRoot, false);
                expect(harness.spies.createFilterSpy).not.toHaveBeenCalled();
            } finally {
                global.docById = origDocById;
                harness.cleanup();
            }
        });

        test("releases _creatingBlock lock and rolls back state if creation throws or rejects", async () => {
            const harness = setupAsyncCreationTest({ withRealBlocks: true });
            const origDocById = global.docById;
            const tableEl = { id: "timbreTable", tagName: "DIV" };
            global.docById = jest.fn(id => (id === "timbreTable" ? tableEl : null));

            try {
                timbre.init(mockActivity);

                // Synchronous failure in loadNewBlocks
                harness.loadNewBlocks.mockImplementationOnce(() => {
                    throw new Error("loadNewBlocks failed");
                });
                await expect(getButton("oscillator.svg").onclick()).rejects.toThrow(
                    "loadNewBlocks failed"
                );
                expect(timbre._creatingBlock).toBe(false);
                expect(timbre._creatingTab).toBeNull();
                expect(timbre.osc).toHaveLength(0);

                // Async rejection in blockConnection after filter state commit
                harness.spies.blockConnectionSpy.mockRejectedValueOnce(
                    new Error("connection rejected")
                );
                const filPromise = getButton("filter.svg").onclick();
                const allocatedFilterRoot = mockActivity.blocks.blockList[2];
                const expectations = expect(filPromise).rejects.toThrow("connection rejected");
                await harness.flushAllDelays();
                await expectations;

                expect(timbre._creatingBlock).toBe(false);
                expect(timbre._creatingTab).toBeNull();
                expect(timbre.fil).toHaveLength(0);
                expect(timbre.filterParams).toHaveLength(0);
                expect(harness.sendStackToTrash).toHaveBeenCalledWith(allocatedFilterRoot, false);
            } finally {
                global.docById = origDocById;
                harness.cleanup();
            }
        });

        test("stale rollback preserves downstream blocks and state attached by a reopened session", async () => {
            const harness = setupAsyncCreationTest({ withRealBlocks: true });
            const origDocById = global.docById;
            const tableEl = { id: "timbreTable", tagName: "DIV" };
            global.docById = jest.fn(id => (id === "timbreTable" ? tableEl : null));
            harness.spies.blockConnectionSpy.mockRestore();

            const findLastBlock = start => {
                let curr = start;
                while (curr !== null && curr !== undefined) {
                    const conns = mockActivity.blocks.blockList[curr].connections;
                    const next = conns[conns.length - 1];
                    if (next === null || next === undefined) {
                        return curr;
                    }
                    curr = next;
                }
                return start;
            };
            mockActivity.blocks.clampBlocksToCheck = [];
            mockActivity.blocks.adjustExpandableClampBlock = jest.fn();
            mockActivity.blocks.adjustDocks = jest.fn();
            mockActivity.blocks.findBottomBlock = jest.fn(top => findLastBlock(top));

            try {
                timbre.init(mockActivity);
                timbre._setActiveExclusive("filter");

                // Session A starts _addFilter A (root index 2), resolves delay(500) -> A connects below block 1 and suspends on delay(1000)
                const promiseA = timbre._addFilter();
                const filterARoot = mockActivity.blocks.blockList[2];
                await harness.flushNextDelay(); // resolves A's delay(500) -> calls real blockConnection (queues A's delay(1000))
                expect(mockActivity.blocks.blockList[1].connections[2]).toBe(2);
                expect(filterARoot.connections[0]).toBe(1);

                // Close and reopen while A's blockConnection delay(1000) is still pending
                mockWidgetWindow.onclose();
                timbre.init(mockActivity);
                timbre._setActiveExclusive("filter");

                // Session B starts _addFilter B (root index 6); resolve B's delay(500) BEFORE A's delay(1000)
                const promiseB = timbre._addFilter();
                const filterBRoot = mockActivity.blocks.blockList[6];
                expect(harness.pendingResolvers).toHaveLength(2);
                harness.pendingResolvers.splice(1, 1)[0](); // B's delay(500) -> attaches B below A
                await Promise.resolve();
                await Promise.resolve();
                expect(filterARoot.connections[4]).toBe(6);
                expect(filterBRoot.connections[0]).toBe(2);

                // Now A's delay(1000) finishes and rolls back A while preserving B
                await harness.flushNextDelay(); // resolves A's delay(1000)
                await promiseA;
                expect(mockActivity.blocks.blockList[1].connections[2]).toBe(6);
                expect(filterBRoot.connections[0]).toBe(1);
                expect(filterARoot.connections[0]).toBeNull();
                expect(filterARoot.connections[4]).toBeNull();
                expect(harness.sendStackToTrash).toHaveBeenCalledTimes(1);
                expect(harness.sendStackToTrash).toHaveBeenCalledWith(filterARoot, false);
                expect(harness.sendStackToTrash).not.toHaveBeenCalledWith(filterBRoot, false);
                expect(timbre.fil).toEqual([6]);

                // Complete B's blockConnection -> B finishes cleanly with consistent filter arrays
                await harness.flushAllDelays();
                await promiseB;
                expect(timbre.fil).toEqual([6]);
                expect(timbre.filterParams).toHaveLength(3);
                expect(global.instrumentsFilters[0][timbre.instrumentName]).toHaveLength(1);
                expect(timbre._creatingBlock).toBe(false);
            } finally {
                global.docById = origDocById;
                harness.cleanup();
            }
        });

        test("connects created stack using its recorded startIndex even if extra blocks are appended during wait", async () => {
            const harness = setupAsyncCreationTest({ withRealBlocks: true });
            const origDocById = global.docById;
            const tableEl = { id: "timbreTable", tagName: "DIV" };
            global.docById = jest.fn(id => (id === "timbreTable" ? tableEl : null));
            harness.spies.blockConnectionSpy.mockRestore();
            mockActivity.blocks.clampBlocksToCheck = [];
            mockActivity.blocks.adjustExpandableClampBlock = jest.fn();
            mockActivity.blocks.adjustDocks = jest.fn();

            try {
                timbre.init(mockActivity);
                timbre._setActiveExclusive("filter");

                const addPromise = timbre._addFilter();
                const expectedRootIndex = 2; // blockList started with 2 blocks [0, 1]

                // Simulate another unrelated block being appended to blockList before blockConnection runs
                mockActivity.blocks.blockList.push({
                    name: "number",
                    connections: [null],
                    text: { text: "99" },
                    updateCache: jest.fn()
                });

                await harness.flushAllDelays();
                await addPromise;

                expect(mockActivity.blocks.blockList[1].connections[2]).toBe(expectedRootIndex);
                expect(mockActivity.blocks.blockList[expectedRootIndex].connections[0]).toBe(1);
                expect(timbre.fil).toEqual([expectedRootIndex]);
            } finally {
                global.docById = origDocById;
                harness.cleanup();
            }
        });

        test("clampConnection, oscillator, envelope, and filter handlers do not throw when timbre block is disposed", async () => {
            mockActivity.blocks = {
                blockList: [],
                findBottomBlock: jest.fn(() => null)
            };
            timbre.init(mockActivity);

            const oscBtn = getButton("oscillator.svg");
            const envBtn = getButton("envelope.svg");
            const filBtn = getButton("filter.svg");

            if (oscBtn && oscBtn.onclick) await oscBtn.onclick();
            if (envBtn && envBtn.onclick) await envBtn.onclick();
            if (filBtn && filBtn.onclick) await filBtn.onclick();

            const res1 = await timbre.clampConnection(1, 0, null);
            const res2 = await timbre.clampConnectionVspace(1, 0, null);
            expect(res1).toBeUndefined();
            expect(res2).toBeUndefined();
        });

        test("Space toggles _play on widget body and range sliders, skips interactive controls, and cleans up on close", () => {
            const widgetBody = jsdomDocument.createElement("div");
            mockWidgetWindow.getWidgetBody.mockReturnValue(widgetBody);
            jsdomDocument.body.appendChild(widgetBody);

            try {
                timbre.init(mockActivity);
                expect(widgetBody.tabIndex).toBe(-1);

                const rangeSlider = jsdomDocument.createElement("input");
                rangeSlider.type = "range";
                const button = jsdomDocument.createElement("button");
                const select = jsdomDocument.createElement("select");
                const radio = jsdomDocument.createElement("input");
                radio.type = "radio";
                const textInput = jsdomDocument.createElement("input");
                textInput.type = "text";
                const roleBtn = jsdomDocument.createElement("div");
                roleBtn.setAttribute("role", "button");
                widgetBody.append(rangeSlider, button, select, radio, textInput, roleBtn);

                const dispatchSpace = (target, extra = {}) => {
                    const event = new jsdomDocument.defaultView.KeyboardEvent("keydown", {
                        key: " ",
                        code: "Space",
                        bubbles: true,
                        cancelable: true,
                        ...extra
                    });
                    target.dispatchEvent(event);
                    return event;
                };

                // Triggers on widgetBody and range slider
                const ev1 = dispatchSpace(widgetBody);
                expect(ev1.defaultPrevented).toBe(true);
                expect(timbre._play).toHaveBeenCalledTimes(1);

                const ev2 = dispatchSpace(rangeSlider);
                expect(ev2.defaultPrevented).toBe(true);
                expect(timbre._play).toHaveBeenCalledTimes(2);

                // Ignores auto-repeat
                dispatchSpace(rangeSlider, { repeat: true });
                expect(timbre._play).toHaveBeenCalledTimes(2);

                // Does not hijack native Space controls
                [button, select, radio, textInput, roleBtn].forEach(el => {
                    const ev = dispatchSpace(el);
                    expect(ev.defaultPrevented).toBe(false);
                });
                expect(timbre._play).toHaveBeenCalledTimes(2);

                // Removes keydown listener on close
                mockWidgetWindow.onclose();
                dispatchSpace(widgetBody);
                expect(timbre._play).toHaveBeenCalledTimes(2);
            } finally {
                widgetBody.remove();
            }
        });

        test("reinitializing on the same widgetBody removes the previous _keyHandler so Space triggers _play once", () => {
            const widgetBody = jsdomDocument.createElement("div");
            mockWidgetWindow.getWidgetBody.mockReturnValue(widgetBody);
            jsdomDocument.body.appendChild(widgetBody);

            try {
                timbre.init(mockActivity);
                timbre.init(mockActivity);

                widgetBody.dispatchEvent(
                    new jsdomDocument.defaultView.KeyboardEvent("keydown", {
                        key: " ",
                        code: "Space",
                        bubbles: true,
                        cancelable: true
                    })
                );
                expect(timbre._play).toHaveBeenCalledTimes(1);

                mockWidgetWindow.onclose();
                widgetBody.dispatchEvent(
                    new jsdomDocument.defaultView.KeyboardEvent("keydown", {
                        key: " ",
                        code: "Space",
                        bubbles: true,
                        cancelable: true
                    })
                );
                expect(timbre._play).toHaveBeenCalledTimes(1);
            } finally {
                widgetBody.remove();
            }
        });

        test("keeps Space handlers scoped per window and allows Space to bubble when turtles are running", () => {
            const bodyA = jsdomDocument.createElement("div");
            const bodyB = jsdomDocument.createElement("div");
            jsdomDocument.body.append(bodyA, bodyB);
            const makeWin = body => ({
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn(() => {
                    const btn = jsdomDocument.createElement("div");
                    btn.appendChild(jsdomDocument.createElement("img"));
                    return btn;
                }),
                getWidgetBody: jest.fn(() => body),
                sendToCenter: jest.fn(),
                destroy: jest.fn(),
                onclose: null
            });
            const winA = makeWin(bodyA);
            const winB = makeWin(bodyB);
            let running = false;
            mockActivity.turtles = { running: jest.fn(() => running) };

            try {
                window.widgetWindows.windowFor.mockReturnValueOnce(winA).mockReturnValueOnce(winB);
                timbre.init(mockActivity);
                timbre.init(mockActivity);

                // Closing A must not detach B's Space listener
                winA.onclose();
                bodyB.dispatchEvent(
                    new jsdomDocument.defaultView.KeyboardEvent("keydown", {
                        key: " ",
                        code: "Space",
                        bubbles: true,
                        cancelable: true
                    })
                );
                expect(timbre._play).toHaveBeenCalledTimes(1);

                // When project is running, Space bubbles up to document without toggling _play
                running = true;
                const docListener = jest.fn();
                jsdomDocument.addEventListener("keydown", docListener);
                try {
                    const runningEvent = new jsdomDocument.defaultView.KeyboardEvent("keydown", {
                        key: " ",
                        code: "Space",
                        bubbles: true,
                        cancelable: true
                    });
                    bodyB.dispatchEvent(runningEvent);
                    expect(runningEvent.defaultPrevented).toBe(false);
                    expect(docListener).toHaveBeenCalledTimes(1);
                    expect(timbre._play).toHaveBeenCalledTimes(1);
                } finally {
                    jsdomDocument.removeEventListener("keydown", docListener);
                }
            } finally {
                if (winB.onclose) winB.onclose();
                bodyA.remove();
                bodyB.remove();
            }
        });
    });

    describe("Effects and Envelope Event Listeners (Coverage)", () => {
        let mockDocument;
        let mockDocById;
        let mockDocByName;

        const createBlock = (name, connections, value) => ({
            name,
            connections,
            value,
            text: { text: value === undefined ? "" : value.toString() },
            updateCache: jest.fn(),
            isClampBlock: jest.fn(() => false)
        });

        beforeEach(() => {
            mockDocument = global.document;
            mockDocById = global.docById;
            mockDocByName = global.docByName;

            global.document = jsdomDocument;
            global.docById = id => jsdomDocument.getElementById(id);
            global.docByName = name => jsdomDocument.getElementsByName(name);
            jsdomDocument.body.textContent = "";

            const blocks = {
                blockList: [createBlock("settimbre", [null, null, null])],
                clampBlocksToCheck: [],
                findBottomBlock: jest.fn(() => null),
                adjustDocks: jest.fn(),
                adjustExpandableClampBlock: jest.fn(),
                sendStackToTrash: jest.fn(),
                loadNewBlocks: jest.fn(blockObjs => {
                    const blockOffset = blocks.blockList.length;
                    for (const blockObj of blockObjs) {
                        const blockName = Array.isArray(blockObj[1]) ? blockObj[1][0] : blockObj[1];
                        const value = Array.isArray(blockObj[1]) ? blockObj[1][1].value : undefined;
                        const connections = blockObj[4].map(connection =>
                            connection === null ? null : connection + blockOffset
                        );
                        blocks.blockList.push(createBlock(blockName, connections, value));
                    }
                })
            };

            timbre.activity = {
                blocks,
                logo: { synth: { createSynth: jest.fn() } },
                refreshCanvas: jest.fn(),
                saveLocally: jest.fn()
            };
            timbre.timbreTableDiv = jsdomDocument.createElement("div");
            timbre.timbreTableDiv.id = "timbreTable";
            jsdomDocument.body.appendChild(timbre.timbreTableDiv);

            timbre.blockNo = 0;
            timbre._update = jest.fn();
            timbre._playNote = jest.fn();
            timbre.clampConnection = jest.fn();
            timbre.clampConnectionVspace = jest.fn();
            timbre.instrumentName = "custom";
            global.instrumentsEffects[0]["custom"] = {};

            jest.useFakeTimers();
        });

        afterEach(() => {
            jsdomDocument.body.textContent = "";
            global.document = mockDocument;
            global.docById = mockDocById;
            global.docByName = mockDocByName;
            jest.useRealTimers();
        });

        const triggerChange = (id, value) => {
            const el = jsdomDocument.getElementById(id);
            if (el) {
                el.value = value;
                el.dispatchEvent(new jsdomDocument.defaultView.Event("change", { bubbles: true }));
            }
        };

        const selectEffect = async name => {
            const r = jsdomDocument.querySelector('input[value="' + name + '"]');
            if (r) {
                r.checked = true;
                const promise = r.onclick({ target: r });
                jest.runAllTimers();
                await promise;
            }
        };

        test("should update Tremolo params", async () => {
            timbre._effects();
            await selectEffect("Tremolo");
            triggerChange("myRangeFx0", "45");
            expect(global.instrumentsEffects[0]["custom"]["tremoloFrequency"]).toBe(45);
            triggerChange("myRangeFx1", "55");
            expect(global.instrumentsEffects[0]["custom"]["tremoloDepth"]).toBe(0.55);
        });

        test("should not throw TypeError if instrumentsEffects gets reset during effect change", async () => {
            timbre._effects();
            await selectEffect("Tremolo");

            // Simulate Logo engine resetting global state
            global.instrumentsEffects[0]["custom"] = undefined;

            // This should not throw a TypeError and should recreate the object
            expect(() => {
                triggerChange("myRangeFx0", "45");
            }).not.toThrow();

            expect(global.instrumentsEffects[0]["custom"]).toBeDefined();
            expect(global.instrumentsEffects[0]["custom"]["tremoloFrequency"]).toBe(45);
        });

        test("should update Vibrato params", async () => {
            timbre._effects();
            await selectEffect("Vibrato");
            triggerChange("myRangeFx0", "30");
            expect(global.instrumentsEffects[0]["custom"]["vibratoIntensity"]).toBe(0.25);
        });

        test("should not throw TypeError if instrumentsEffects gets reset during Vibrato effect change", async () => {
            timbre._effects();
            await selectEffect("Vibrato");
            global.instrumentsEffects[0]["custom"] = undefined;
            expect(() => {
                triggerChange("myRangeFx0", "30");
            }).not.toThrow();
            expect(global.instrumentsEffects[0]["custom"]).toBeDefined();
            expect(global.instrumentsEffects[0]["custom"]["vibratoIntensity"]).toBe(0.25);
        });

        test("should update Chorus params", async () => {
            timbre._effects();
            await selectEffect("Chorus");
            triggerChange("myRangeFx0", "20");
            expect(global.instrumentsEffects[0]["custom"]["chorusRate"]).toBe(20);
            triggerChange("myRangeFx1", "10");
            expect(global.instrumentsEffects[0]["custom"]["delayTime"]).toBe(10);
            triggerChange("myRangeFx2", "50");
            expect(global.instrumentsEffects[0]["custom"]["chorusDepth"]).toBe(0.5);
        });

        test("should not throw TypeError if instrumentsEffects gets reset during Chorus effect change", async () => {
            timbre._effects();
            await selectEffect("Chorus");
            global.instrumentsEffects[0]["custom"] = undefined;
            expect(() => {
                triggerChange("myRangeFx0", "20");
            }).not.toThrow();
            expect(global.instrumentsEffects[0]["custom"]).toBeDefined();
            expect(global.instrumentsEffects[0]["custom"]["chorusRate"]).toBe(20);
        });

        test("should update Phaser params", async () => {
            timbre._effects();
            await selectEffect("Phaser");
            triggerChange("myRangeFx0", "12");
            expect(global.instrumentsEffects[0]["custom"]["rate"]).toBe(12);
            triggerChange("myRangeFx1", "3");
            expect(global.instrumentsEffects[0]["custom"]["octaves"]).toBe(3);
            triggerChange("myRangeFx2", "400");
            expect(global.instrumentsEffects[0]["custom"]["baseFrequency"]).toBe(400);
        });

        test("should not throw TypeError if instrumentsEffects gets reset during Phaser effect change", async () => {
            timbre._effects();
            await selectEffect("Phaser");
            global.instrumentsEffects[0]["custom"] = undefined;
            expect(() => {
                triggerChange("myRangeFx0", "12");
            }).not.toThrow();
            expect(global.instrumentsEffects[0]["custom"]).toBeDefined();
            expect(global.instrumentsEffects[0]["custom"]["rate"]).toBe(12);
        });

        test("should reuse existing Tremolo params", async () => {
            timbre.tremoloEffect.push(1);
            timbre.tremoloParams.push(15);
            timbre.tremoloParams.push(0.2);
            timbre._effects();
            await selectEffect("Tremolo");
            triggerChange("myRangeFx0", "16");
            expect(global.instrumentsEffects[0]["custom"]["tremoloFrequency"]).toBe(16);
        });

        test("should reuse existing Chorus params", async () => {
            timbre.chorusEffect.push(1);
            timbre.chorusParams.push(5);
            timbre.chorusParams.push(5);
            timbre.chorusParams.push(50);
            timbre._effects();
            await selectEffect("Chorus");
            triggerChange("myRangeFx1", "6");
            expect(global.instrumentsEffects[0]["custom"]["delayTime"]).toBe(6);
        });

        test("should reuse existing Phaser params", async () => {
            timbre.phaserEffect.push(1);
            timbre.phaserParams.push(10);
            timbre.phaserParams.push(2);
            timbre.phaserParams.push(200);
            timbre._effects();
            await selectEffect("Phaser");
            triggerChange("myRangeFx2", "250");
            expect(global.instrumentsEffects[0]["custom"]["baseFrequency"]).toBe(250);
        });

        test("should update Distortion params", async () => {
            timbre._effects();
            await selectEffect("Distortion");
            triggerChange("myRangeFx0", "75");
            expect(global.instrumentsEffects[0]["custom"]["distortionAmount"]).toBe(0.75);
        });

        test("should not throw TypeError if instrumentsEffects gets reset during Distortion effect change", async () => {
            timbre._effects();
            await selectEffect("Distortion");
            global.instrumentsEffects[0]["custom"] = undefined;
            expect(() => {
                triggerChange("myRangeFx0", "75");
            }).not.toThrow();
            expect(global.instrumentsEffects[0]["custom"]).toBeDefined();
            expect(global.instrumentsEffects[0]["custom"]["distortionAmount"]).toBe(0.75);
        });

        test("should update Envelope params", async () => {
            timbre._envelope();
            // envelope uses a different delay? actually _envelope has NO delay execution!
            triggerChange("myRange0", "15");
            expect(timbre.synthVals["envelope"]["attack"]).toBe(0.15);
            triggerChange("myRange3", "25");
            expect(timbre.synthVals["envelope"]["release"]).toBe(0.25);
        });
    });

    describe("Deep Unit Coverage for TimbreWidget", () => {
        let mockDocument;
        let mockDocById;
        let mockDocByName;
        let mockBlocks;
        let mockActivity;

        const createBlock = (name, connections = [null, null, null], value = undefined) => ({
            name,
            connections: [...connections],
            value,
            text: { text: value === undefined ? "" : value.toString() },
            updateCache: jest.fn(),
            isClampBlock: jest.fn(() => name === "clamp" || name === "settimbre")
        });

        beforeEach(() => {
            mockDocument = global.document;
            mockDocById = global.docById;
            mockDocByName = global.docByName;

            global.document = jsdomDocument;
            global.docById = id => jsdomDocument.getElementById(id);
            global.docByName = name => jsdomDocument.getElementsByName(name);
            global.Singer = {
                masterVolume: [0.8],
                defaultBPMFactor: 1,
                RhythmActions: { getNoteValue: jest.fn(() => 0.25) }
            };
            global.FILTERTYPES = [
                ["", "lowpass"],
                ["", "highpass"],
                ["bandpass", "bandpass"]
            ];
            global.OSCTYPES = [
                ["", "sine"],
                ["triangle", "triangle"],
                ["sawtooth", "sawtooth"],
                ["square", "square"]
            ];

            jsdomDocument.body.textContent = "";

            mockBlocks = {
                blockList: [
                    createBlock("settimbre", [null, null, 1]),
                    createBlock("number", [0], 10),
                    createBlock("text", [0], "custom")
                ],
                clampBlocksToCheck: [],
                findBottomBlock: jest.fn(id => id),
                adjustDocks: jest.fn(),
                adjustExpandableClampBlock: jest.fn(),
                sendStackToTrash: jest.fn(),
                loadNewBlocks: jest.fn(blockObjs => {
                    const blockOffset = mockBlocks.blockList.length;
                    for (const blockObj of blockObjs) {
                        const blockName = Array.isArray(blockObj[1]) ? blockObj[1][0] : blockObj[1];
                        const value = Array.isArray(blockObj[1]) ? blockObj[1][1].value : undefined;
                        const connections = blockObj[4].map(c =>
                            c === null ? null : c + blockOffset
                        );
                        mockBlocks.blockList.push(createBlock(blockName, connections, value));
                    }
                    pubsub.emit("finishedLoading", { firstBlock: blockOffset });
                })
            };

            mockActivity = {
                blocks: mockBlocks,
                logo: {
                    synth: {
                        createSynth: jest.fn(),
                        setMasterVolume: jest.fn(),
                        trigger: jest.fn(),
                        stop: jest.fn()
                    },
                    resetSynth: jest.fn(),
                    parseArg: jest.fn(() => 0.0625)
                },
                refreshCanvas: jest.fn(),
                saveLocally: jest.fn(),
                errorMsg: jest.fn(),
                textMsg: jest.fn(),
                hideMsgs: jest.fn()
            };

            global.instrumentsFilters = [{ custom: [] }];
            global.instrumentsEffects = [{ custom: {} }];

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn((icon, size, label) => {
                    const btn = jsdomDocument.createElement("div");
                    btn.title = label;
                    btn.style = {};
                    jsdomDocument.body.appendChild(btn);
                    return btn;
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    appendChild: jest.fn(),
                    style: {}
                }),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            };

            const mockWidgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWidgetWindow)
            };

            window.widgetWindows = mockWidgetWindows;
            if (typeof global.window !== "undefined") {
                global.window.widgetWindows = mockWidgetWindows;
            }

            const buttonIds = [
                "synthButtonCell",
                "oscillatorButtonCell",
                "envelopeButtonCell",
                "effectsButtonCell",
                "filterButtonCell"
            ];
            for (const bId of buttonIds) {
                const btn = jsdomDocument.createElement("div");
                btn.id = bId;
                btn.style = {};
                jsdomDocument.body.appendChild(btn);
            }

            timbre = new TimbreWidget();
            timbre.activity = mockActivity;
            timbre.blockNo = 0;
            jsdomDocument.body.appendChild(timbre.timbreTableDiv);
        });

        afterEach(() => {
            if (timbre && typeof timbre._clearWidgetTimers === "function") {
                timbre._clearWidgetTimers();
            }
            jsdomDocument.body.textContent = "";
            global.document = mockDocument;
            global.docById = mockDocById;
            global.docByName = mockDocByName;
            jest.useRealTimers();
        });

        describe("_update method across all active modules", () => {
            test("updates envelope connections with numeric value", async () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("envelope", [
                        null,
                        bOffset + 1,
                        bOffset + 2,
                        bOffset + 3,
                        bOffset + 4
                    ]),
                    createBlock("number", [bOffset], 1),
                    createBlock("number", [bOffset], 50),
                    createBlock("number", [bOffset], 60),
                    createBlock("number", [bOffset], 1)
                );
                timbre.env = [bOffset];
                timbre.isActive["envelope"] = true;

                await timbre._update(0, 0.45, 1);

                expect(mockBlocks.blockList[bOffset + 2].value).toBe(0.45);
                expect(mockBlocks.blockList[bOffset + 2].text.text).toBe("0.45");
                expect(mockBlocks.blockList[bOffset + 2].updateCache).toHaveBeenCalled();
                expect(mockActivity.refreshCanvas).toHaveBeenCalled();
                expect(mockActivity.saveLocally).toHaveBeenCalled();
            });

            test("updates filter connections with string and numeric values", async () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("filter", [null, bOffset + 1, bOffset + 2, bOffset + 3]),
                    createBlock("filtertype", [bOffset], "lowpass"),
                    createBlock("number", [bOffset], -12),
                    createBlock("number", [bOffset], 392)
                );
                timbre.fil = [bOffset];
                timbre.isActive["filter"] = true;

                await timbre._update(0, "highpass", 0);
                expect(mockBlocks.blockList[bOffset + 1].value).toBe("highpass");

                await timbre._update(0, -24, 1);
                expect(mockBlocks.blockList[bOffset + 2].value).toBe(-24);
            });

            test("updates oscillator connections", async () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("oscillator", [null, bOffset + 1, bOffset + 2]),
                    createBlock("oscillatortype", [bOffset], "sine"),
                    createBlock("number", [bOffset], 6)
                );
                timbre.osc = [bOffset];
                timbre.isActive["oscillator"] = true;

                await timbre._update(0, "sawtooth", 0);
                expect(mockBlocks.blockList[bOffset + 1].value).toBe("sawtooth");

                await timbre._update(0, 8, 1);
                expect(mockBlocks.blockList[bOffset + 2].value).toBe(8);
            });

            test("updates amsynth, fmsynth, noisesynth, and duosynth", async () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("amsynth", [null, bOffset + 1]),
                    createBlock("number", [bOffset], 3),
                    createBlock("fmsynth", [null, bOffset + 3]),
                    createBlock("number", [bOffset + 2], 10),
                    createBlock("noisesynth", [null, bOffset + 5]),
                    createBlock("text", [bOffset + 4], "white"),
                    createBlock("duosynth", [null, bOffset + 7, bOffset + 8]),
                    createBlock("number", [bOffset + 6], 10),
                    createBlock("number", [bOffset + 6], 6)
                );

                timbre.AMSynthesizer = [bOffset];
                timbre.isActive["amsynth"] = true;
                await timbre._update(0, 5, 0);
                expect(mockBlocks.blockList[bOffset + 1].value).toBe(5);

                timbre.isActive["amsynth"] = false;
                timbre.FMSynthesizer = [bOffset + 2];
                timbre.isActive["fmsynth"] = true;
                await timbre._update(0, 15, 0);
                expect(mockBlocks.blockList[bOffset + 3].value).toBe(15);

                timbre.isActive["fmsynth"] = false;
                timbre.NoiseSynthesizer = [bOffset + 4];
                timbre.isActive["noisesynth"] = true;
                await timbre._update(0, "pink", 0);
                expect(mockBlocks.blockList[bOffset + 5].value).toBe("pink");

                timbre.isActive["noisesynth"] = false;
                timbre.duoSynthesizer = [bOffset + 6];
                timbre.isActive["duosynth"] = true;
                await timbre._update(0, 8, 1);
                expect(mockBlocks.blockList[bOffset + 8].value).toBe(8);
            });

            test("updates tremolo, chorus, phaser, and distortion", async () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("tremolo", [null, bOffset + 1, bOffset + 2]),
                    createBlock("number", [bOffset], 10),
                    createBlock("number", [bOffset], 50),
                    createBlock("chorus", [null, bOffset + 4, bOffset + 5, bOffset + 6]),
                    createBlock("number", [bOffset + 3], 2),
                    createBlock("number", [bOffset + 3], 4),
                    createBlock("number", [bOffset + 3], 70),
                    createBlock("phaser", [null, bOffset + 8, bOffset + 9, bOffset + 10]),
                    createBlock("number", [bOffset + 7], 5),
                    createBlock("number", [bOffset + 7], 3),
                    createBlock("number", [bOffset + 7], 100),
                    createBlock("dis", [null, bOffset + 12]),
                    createBlock("number", [bOffset + 11], 40)
                );

                timbre.tremoloEffect = [bOffset];
                timbre.isActive["tremolo"] = true;
                await timbre._update(0, 20, 0);
                expect(mockBlocks.blockList[bOffset + 1].value).toBe(20);

                timbre.isActive["tremolo"] = false;
                timbre.chorusEffect = [bOffset + 3];
                timbre.isActive["chorus"] = true;
                await timbre._update(0, 3, 0);
                expect(mockBlocks.blockList[bOffset + 4].value).toBe(3);

                timbre.isActive["chorus"] = false;
                timbre.phaserEffect = [bOffset + 7];
                timbre.isActive["phaser"] = true;
                await timbre._update(0, 300, 2);
                expect(mockBlocks.blockList[bOffset + 10].value).toBe(300);

                timbre.isActive["phaser"] = false;
                timbre.distortionEffect = [bOffset + 11];
                timbre.isActive["distortion"] = true;
                await timbre._update(0, 80, 0);
                expect(mockBlocks.blockList[bOffset + 12].value).toBe(80);
            });

            test("updates vibrato when divBlock is divide with number children", async () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("vibrato", [null, bOffset + 1, bOffset + 2]),
                    createBlock("number", [bOffset], 5),
                    createBlock("divide", [bOffset, bOffset + 3, bOffset + 4]),
                    createBlock("number", [bOffset + 2], 1),
                    createBlock("number", [bOffset + 2], 16)
                );
                timbre.vibratoEffect = [bOffset];
                timbre.isActive["vibrato"] = true;

                await timbre._update(0, 10, 0);
                expect(mockBlocks.blockList[bOffset + 1].value).toBe(10);
            });

            test("updates vibrato when divBlock needs conversion via rationalToFraction", async () => {
                jest.useFakeTimers();
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("vibrato", [null, bOffset + 1, bOffset + 2]),
                    createBlock("number", [bOffset], 5),
                    createBlock("other", [bOffset])
                );
                timbre.vibratoEffect = [bOffset];
                timbre.isActive["vibrato"] = true;

                const promise = timbre._update(0, 8, 1);
                jest.runAllTimers();
                await promise;

                expect(mockBlocks.loadNewBlocks).toHaveBeenCalled();
            });
        });

        describe("_playNote and _play playback lifecycle", () => {
            test("_playNote triggers with all effect options when active", () => {
                global.instrumentsEffects[0]["custom"] = {
                    vibratoActive: true,
                    vibratoFrequency: 0.1,
                    vibratoIntensity: 0.08,
                    distortionActive: true,
                    distortionAmount: 0.6,
                    tremoloActive: true,
                    tremoloFrequency: 12,
                    tremoloDepth: 0.7,
                    phaserActive: true,
                    rate: 4,
                    octaves: 2,
                    baseFrequency: 450,
                    chorusActive: true,
                    chorusRate: 3,
                    delayTime: 5,
                    chorusDepth: 0.8
                };
                global.instrumentsFilters[0]["custom"] = [
                    { filterType: "lowpass", filterRolloff: -12, filterFrequency: 400 }
                ];

                timbre._playNote("C4", 0.5);

                expect(mockActivity.logo.synth.setMasterVolume).toHaveBeenCalledWith(0.8);
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                    0,
                    "C4",
                    0.5,
                    "custom",
                    expect.objectContaining({
                        doVibrato: true,
                        vibratoFrequency: 0.1,
                        vibratoIntensity: 0.08,
                        doDistortion: true,
                        distortionAmount: 0.6,
                        doTremolo: true,
                        tremoloFrequency: 12,
                        tremoloDepth: 0.7,
                        doPhaser: true,
                        rate: 4,
                        octaves: 2,
                        baseFrequency: 450,
                        doChorus: true,
                        chorusRate: 3,
                        delayTime: 5,
                        chorusDepth: 0.8
                    }),
                    global.instrumentsFilters[0]["custom"]
                );
            });

            test("_playNote handles effect fallbacks when custom properties are omitted", () => {
                global.instrumentsEffects[0]["custom"] = {
                    vibratoActive: true,
                    distortionActive: true,
                    tremoloActive: true,
                    phaserActive: true,
                    chorusActive: true
                };
                timbre.vibratoParams = [8, 16];
                timbre.distortionParams = [70];
                timbre.tremoloParams = [15, 60];
                timbre.phaserParams = [6, 4, 500];
                timbre.chorusParams = [2.5, 4.5];

                timbre._playNote("D4", 0.25);
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                    0,
                    "D4",
                    0.25,
                    "custom",
                    expect.objectContaining({
                        doVibrato: true,
                        vibratoIntensity: 0.08,
                        doDistortion: true,
                        distortionAmount: 0.7,
                        doTremolo: true,
                        tremoloFrequency: 15,
                        tremoloDepth: 0.6,
                        doPhaser: true,
                        rate: 6,
                        octaves: 4,
                        baseFrequency: 500,
                        doChorus: true,
                        chorusRate: 2.5,
                        delayTime: 4.5,
                        chorusDepth: 0.7
                    }),
                    expect.any(Array)
                );

                timbre.chorusParams = [2.5, 4.5, 80];
                timbre._playNote("D4", 0.25);
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                    0,
                    "D4",
                    0.25,
                    "custom",
                    expect.objectContaining({
                        doChorus: true,
                        chorusDepth: 0.8
                    }),
                    expect.any(Array)
                );
            });

            test("_playNote falls back when instrument is not in instrumentsFilters", () => {
                delete global.instrumentsFilters[0]["custom"];
                timbre._playNote("E4", 0.5);
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                    0,
                    "E4",
                    0.5,
                    "custom",
                    null,
                    null
                );
            });

            test("_play starts playback, runs play loop, and completes when all notes finish", () => {
                jest.useFakeTimers();
                timbre.playButton = jsdomDocument.createElement("div");
                timbre.notesToPlay = [
                    ["C4", 0.25],
                    ["D4", 0.25]
                ];

                timbre._play();
                expect(timbre._playing).toBe(true);
                expect(mockActivity.logo.resetSynth).toHaveBeenCalledWith(0);
                expect(timbre.playButton.getAttribute("aria-label")).toBe("Stop");

                // Run timers to advance to note 2
                jest.runOnlyPendingTimers();
                // Run timers to finish playback
                jest.runOnlyPendingTimers();

                expect(timbre._playing).toBe(false);
                expect(timbre.playButton.getAttribute("aria-label")).toBe("Play");
            });

            test("_play stops playback when clicked again during playing", () => {
                jest.useFakeTimers();
                timbre.playButton = jsdomDocument.createElement("div");
                timbre.notesToPlay = [
                    ["C4", 0.25],
                    ["D4", 0.25]
                ];

                timbre._play();
                expect(timbre._playing).toBe(true);
                expect(timbre.playButton.getAttribute("aria-label")).toBe("Stop");

                // Click again to stop
                timbre._play();
                expect(timbre._playing).toBe(false);
                expect(mockActivity.logo.synth.setMasterVolume).toHaveBeenCalledWith(0);
                expect(mockActivity.logo.synth.stop).toHaveBeenCalled();
                expect(timbre.playButton.getAttribute("aria-label")).toBe("Play");
            });
        });

        describe("_save and _undo methods", () => {
            test("_save loads new settimbre blocks and increments delta", () => {
                timbre._delta = 0;
                timbre._save();
                expect(mockBlocks.loadNewBlocks).toHaveBeenCalled();
                expect(timbre._delta).toBe(42);
            });

            test("_undo for envelope", () => {
                timbre._update = jest.fn();
                timbre.ENVs = [1, 50, 60, 1];
                timbre._envelope(false);
                timbre.isActive["envelope"] = true;
                timbre.synthVals["envelope"]["attack"] = 0.99;
                mockActivity.logo.synth.createSynth.mockClear();

                timbre._undo();
                expect(timbre.synthVals["envelope"]["attack"]).toBe(0.01);
                expect(mockActivity.logo.synth.createSynth).toHaveBeenCalled();
            });

            test("_undo for amsynth, fmsynth, noisesynth, and duosynth", async () => {
                timbre._update = jest.fn();
                timbre._synth();

                const amRadio = jsdomDocument.querySelector('input[value="AMSynth"]');
                await amRadio.onclick({ target: amRadio });
                timbre.isActive["amsynth"] = true;
                timbre.AMSynthParams = ["4"];
                timbre._undo();
                expect(timbre.amSynthParamvals["harmonicity"]).toBe(4);
                expect(mockActivity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    "custom",
                    "amsynth",
                    expect.any(Object)
                );

                const fmRadio = jsdomDocument.querySelector('input[value="FMSynth"]');
                await fmRadio.onclick({ target: fmRadio });
                timbre.isActive["fmsynth"] = true;
                timbre.FMSynthParams = ["12"];
                timbre._undo();
                expect(timbre.fmSynthParamvals["modulationIndex"]).toBe(12);

                const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
                await duoRadio.onclick({ target: duoRadio });
                timbre.isActive["duosynth"] = true;
                timbre.duoSynthParams = ["8", "15"];
                timbre._undo();
                expect(timbre.duoSynthParamVals["vibratoRate"]).toBe(8);
            });

            test("_undo for oscillator", () => {
                timbre._update = jest.fn();
                timbre.oscParams = ["sine", 6];
                timbre._oscillator(false);
                timbre.isActive["oscillator"] = true;
                timbre.oscParams = ["triangle", 4];
                timbre._undo();
                expect(timbre.synthVals["oscillator"]["source"]).toBe("sine");
                expect(mockActivity.logo.synth.createSynth).toHaveBeenCalled();
            });

            test("_undo for filter", () => {
                timbre.fil = [1];
                timbre.filterParams = ["highpass", -24, 500];
                global.instrumentsFilters[0]["custom"] = [
                    { filterType: "highpass", filterRolloff: -24, filterFrequency: 500 }
                ];
                timbre._update = jest.fn();
                timbre._filter();
                timbre.isActive["filter"] = true;
                global.instrumentsFilters[0]["custom"] = [
                    { filterType: "lowpass", filterRolloff: -12, filterFrequency: 100 }
                ];

                // Manually simulate Materialize CSS .thumb structure
                const slider = document.getElementById("myRangeF0");
                const thumb = document.createElement("span");
                thumb.className = "thumb";
                const valSpan = document.createElement("span");
                valSpan.className = "value";
                thumb.appendChild(valSpan);
                if (slider && slider.parentNode) {
                    slider.parentNode.insertBefore(thumb, slider.nextSibling);
                }

                timbre._undo();
                expect(global.instrumentsFilters[0]["custom"][0]["filterType"]).toBe("highpass");
                expect(global.instrumentsFilters[0]["custom"][0]["filterRolloff"]).toBe(-24);
                expect(global.instrumentsFilters[0]["custom"][0]["filterFrequency"]).toBe(500);
                if (slider && slider.parentNode) {
                    expect(valSpan.textContent).toBe("500");
                }
            });

            test("_undo for tremolo, vibrato, phaser, chorus, and distortion", async () => {
                timbre._update = jest.fn();
                timbre._effects();

                const tremoloRadio = jsdomDocument.querySelector('input[value="Tremolo"]');
                await tremoloRadio.onclick({ target: tremoloRadio });
                timbre.isActive["tremolo"] = true;
                timbre.tremoloParams = [12, 45];
                timbre._update.mockClear();
                mockActivity.logo.synth.trigger.mockClear();
                timbre._undo();
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 12, 0);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 45, 1);
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("12");
                expect(jsdomDocument.getElementById("myRangeFx1").value).toBe("45");

                const vibratoRadio = jsdomDocument.querySelector('input[value="Vibrato"]');
                await vibratoRadio.onclick({ target: vibratoRadio });
                timbre.isActive["vibrato"] = true;
                timbre.vibratoParams = [8, 20];
                timbre._update.mockClear();
                mockActivity.logo.synth.trigger.mockClear();
                timbre._undo();
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 8, 0);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 20, 1);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 1, 2);
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("8");
                expect(jsdomDocument.getElementById("myRangeFx1").value).toBe("5");
                expect(
                    jsdomDocument.getElementById("myRangeFx1").getAttribute("aria-valuetext")
                ).toBe("1/20");
                expect(jsdomDocument.getElementById("myspanFx1").textContent).toBe("1/20");

                const phaserRadio = jsdomDocument.querySelector('input[value="Phaser"]');
                await phaserRadio.onclick({ target: phaserRadio });
                timbre.isActive["phaser"] = true;
                timbre.phaserParams = [6, 4, 300];
                timbre._update.mockClear();
                mockActivity.logo.synth.trigger.mockClear();
                timbre._undo();
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 6, 0);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 4, 1);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 300, 2);
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("6");
                expect(jsdomDocument.getElementById("myRangeFx1").value).toBe("4");
                expect(jsdomDocument.getElementById("myRangeFx2").value).toBe("300");

                const chorusRadio = jsdomDocument.querySelector('input[value="Chorus"]');
                await chorusRadio.onclick({ target: chorusRadio });
                timbre.isActive["chorus"] = true;
                timbre.chorusParams = [3, 5, 60];
                timbre._update.mockClear();
                mockActivity.logo.synth.trigger.mockClear();
                timbre._undo();
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 3, 0);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 5, 1);
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 60, 2);
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("3");
                expect(jsdomDocument.getElementById("myRangeFx1").value).toBe("5");
                expect(jsdomDocument.getElementById("myRangeFx2").value).toBe("60");

                const distortionRadio = jsdomDocument.querySelector('input[value="Distortion"]');
                await distortionRadio.onclick({ target: distortionRadio });
                timbre.isActive["distortion"] = true;
                timbre.distortionParams = [80];
                timbre._update.mockClear();
                mockActivity.logo.synth.trigger.mockClear();
                timbre._undo();
                expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
                expect(timbre._update).toHaveBeenCalledWith(expect.any(Number), 80, 0);
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("80");
            });

            test("_undo pops and restores previous states from _undoStack across multiple steps", () => {
                timbre._update = jest.fn();
                timbre._undoStack = [];

                timbre.FMSynthParams = ["10"];
                timbre._recordUndo("fmsynth", timbre.FMSynthParams, 0);
                timbre.FMSynthParams = ["25"];
                timbre._recordUndo("fmsynth", timbre.FMSynthParams, 0);
                timbre.FMSynthParams = ["50"];

                expect(timbre._undoStack).toHaveLength(2);
                timbre._undo();
                expect(timbre.FMSynthParams[0]).toBe("25");
                expect(timbre.fmSynthParamvals["modulationIndex"]).toBe(25);
                timbre._undo();
                expect(timbre.FMSynthParams[0]).toBe("10");
                expect(timbre.fmSynthParamvals["modulationIndex"]).toBe(10);
                expect(timbre._undoStack).toHaveLength(0);

                timbre.tremoloParams = ["5", "30"];
                timbre._recordUndo("tremolo", timbre.tremoloParams, 0);
                timbre.tremoloParams = ["15", "80"];
                timbre._undo();
                expect(timbre.tremoloParams).toEqual(["5", "30"]);
                expect(
                    global.instrumentsEffects[0][timbre.instrumentName]["tremoloFrequency"]
                ).toBe(5);

                timbre.ENVs = ["1", "50", "60", "1"];
                timbre._recordUndo("envelope", timbre.ENVs, 0);
                timbre.ENVs = ["5", "20", "40", "10"];
                timbre._undo();
                expect(timbre.ENVs).toEqual(["1", "50", "60", "1"]);
                expect(timbre.synthVals["envelope"]["attack"]).toBe(0.01);
            });

            test("_recordUndo initializes stack when null and enforces 50 item capacity", () => {
                timbre._undoStack = null;
                timbre._recordUndo("amsynth", [1], 0);
                expect(timbre._undoStack).toHaveLength(1);

                for (let i = 2; i <= 55; i++) {
                    timbre._recordUndo("amsynth", [i], 0);
                }
                expect(timbre._undoStack).toHaveLength(50);
                expect(timbre._undoStack[0].values).toEqual([6]);
                expect(timbre._undoStack[49].values).toEqual([55]);
            });

            test("_syncThumbTooltips updates tooltip values for range sliders in timbreTable", () => {
                const table = jsdomDocument.createElement("div");
                table.id = "timbreTable";
                const slider = jsdomDocument.createElement("input");
                slider.type = "range";
                slider.value = "77";
                const thumb = jsdomDocument.createElement("span");
                thumb.className = "thumb";
                const val = jsdomDocument.createElement("span");
                val.className = "value";
                val.textContent = "0";
                thumb.appendChild(val);
                table.appendChild(slider);
                table.appendChild(thumb);
                jsdomDocument.body.appendChild(table);

                timbre._syncThumbTooltips();
                expect(val.textContent).toBe("77");

                table.remove();
            });

            test("_purgeUndoSnapshots removes only snapshots matching target effect", () => {
                timbre._undoStack = [
                    { effect: "amsynth", values: [1], blockValue: 0 },
                    { effect: "fmsynth", values: [2], blockValue: 0 },
                    { effect: "amsynth", values: [3], blockValue: 0 }
                ];
                timbre._purgeUndoSnapshots("amsynth");
                expect(timbre._undoStack).toEqual([
                    { effect: "fmsynth", values: [2], blockValue: 0 }
                ]);
            });

            test("_applyUndoState skips when target block is missing in blockList", () => {
                timbre._update = jest.fn();
                timbre.AMSynthesizer = [999];
                mockBlocks.blockList[999] = null;

                timbre._recordUndo("amsynth", [12], 0);
                timbre._undo();

                expect(timbre._update).not.toHaveBeenCalled();
            });

            test("_applyUndoState does not modify DOM sliders when panel is not active", () => {
                timbre._update = jest.fn();
                const range = jsdomDocument.createElement("input");
                range.id = "myRangeFx0";
                range.value = "99";
                const span = jsdomDocument.createElement("span");
                span.id = "myspanFx0";
                span.textContent = "99";
                jsdomDocument.body.appendChild(range);
                jsdomDocument.body.appendChild(span);

                timbre.isActive["tremolo"] = false;
                timbre.isActive["chorus"] = true;

                timbre._recordUndo("tremolo", [5, 10], 0);
                timbre._undo();

                expect(range.value).toBe("99");
                expect(span.textContent).toBe("99");
            });

            test("slider changes trigger _recordUndo across synths, oscillators, envelope, and effects", async () => {
                timbre._update = jest.fn();
                timbre._undoStack = [];

                // Synth sliders
                timbre._synth();
                const amRadio = jsdomDocument.querySelector('input[value="AMSynth"]');
                await amRadio.onclick({ target: amRadio });
                jsdomDocument
                    .getElementById("wrapperS0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack.length).toBeGreaterThan(0);
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("amsynth");

                const fmRadio = jsdomDocument.querySelector('input[value="FMSynth"]');
                await fmRadio.onclick({ target: fmRadio });
                jsdomDocument
                    .getElementById("wrapperS0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("fmsynth");

                const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
                await duoRadio.onclick({ target: duoRadio });
                jsdomDocument
                    .getElementById("wrapperS0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("duosynth");

                // Oscillator sliders
                timbre.oscParams = ["sine", 6];
                timbre._oscillator(false);
                const wrapperOsc0 = jsdomDocument.getElementById("wrapperOsc0");
                const wrapperOsc1 = jsdomDocument.getElementById("wrapperOsc1");
                wrapperOsc0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("oscillator");
                wrapperOsc1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("oscillator");

                // Envelope slider
                timbre._envelope(false);
                const wrapperEnv0 = jsdomDocument.getElementById("wrapperEnv0");
                wrapperEnv0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("envelope");

                // Effects sliders
                timbre._effects();
                const tremoloRadio = jsdomDocument.querySelector('input[value="Tremolo"]');
                await tremoloRadio.onclick({ target: tremoloRadio });
                jsdomDocument
                    .getElementById("wrapperFx0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("tremolo");
                jsdomDocument
                    .getElementById("wrapperFx1")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("tremolo");

                const vibratoRadio = jsdomDocument.querySelector('input[value="Vibrato"]');
                await vibratoRadio.onclick({ target: vibratoRadio });
                jsdomDocument
                    .getElementById("wrapperFx0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("vibrato");
                jsdomDocument
                    .getElementById("wrapperFx1")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("vibrato");

                const chorusRadio = jsdomDocument.querySelector('input[value="Chorus"]');
                await chorusRadio.onclick({ target: chorusRadio });
                jsdomDocument
                    .getElementById("wrapperFx0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("chorus");

                const phaserRadio = jsdomDocument.querySelector('input[value="Phaser"]');
                await phaserRadio.onclick({ target: phaserRadio });
                jsdomDocument
                    .getElementById("wrapperFx0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("phaser");

                const distortionRadio = jsdomDocument.querySelector('input[value="Distortion"]');
                await distortionRadio.onclick({ target: distortionRadio });
                jsdomDocument
                    .getElementById("wrapperFx0")
                    .dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                expect(timbre._undoStack[timbre._undoStack.length - 1].effect).toBe("distortion");
            });

            test("_undoStack is cleared on window close and initialized empty for new sessions", () => {
                timbre.activity = { hideMsgs: jest.fn() };
                timbre._undoStack = [{ effect: "amsynth", values: [1], blockValue: 0 }];
                timbre._createWidgetWindow();
                expect(timbre._undoStack).toEqual([]);

                timbre._undoStack = [{ effect: "amsynth", values: [2], blockValue: 0 }];
                const mockWin = window.widgetWindows.windowFor(timbre, "timbre", "timbre", true);
                if (mockWin && mockWin.onclose) {
                    mockWin.onclose();
                }
                expect(timbre._undoStack).toEqual([]);
            });

            test("_applyUndoState restores amsynth state and updates DOM when active", () => {
                timbre._update = jest.fn();
                timbre.activity = mockActivity;
                timbre.isActive["amsynth"] = true;
                const range = jsdomDocument.createElement("input");
                range.id = "myRangeS0";
                const span = jsdomDocument.createElement("span");
                span.id = "myspanS0";
                jsdomDocument.body.appendChild(range);
                jsdomDocument.body.appendChild(span);

                timbre._recordUndo("amsynth", ["6"], 0);
                timbre._undo();

                expect(timbre.AMSynthParams[0]).toBe("6");
                expect(timbre.amSynthParamvals["harmonicity"]).toBe(6);
                expect(timbre._update).toHaveBeenCalledWith(0, "6", 0);
                expect(timbre.activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    timbre.instrumentName,
                    "amsynth",
                    expect.any(Object)
                );
                expect(range.value).toBe("6");
                expect(range.getAttribute("aria-valuetext")).toBe("6");
                expect(span.textContent).toBe("6");
                range.remove();
                span.remove();
            });

            test("_applyUndoState restores noisesynth state and updates DOM when active", () => {
                timbre._update = jest.fn();
                timbre.activity = mockActivity;
                timbre.isActive["noisesynth"] = true;
                const range = jsdomDocument.createElement("input");
                range.id = "myRangeS0";
                const span = jsdomDocument.createElement("span");
                span.id = "myspanS0";
                jsdomDocument.body.appendChild(range);
                jsdomDocument.body.appendChild(span);

                timbre._recordUndo("noisesynth", ["pink"], 0);
                timbre._undo();

                expect(timbre.NoiseSynthParams[0]).toBe("pink");
                expect(timbre._update).toHaveBeenCalledWith(0, "pink", 0);
                expect(timbre.activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    timbre.instrumentName,
                    "noisesynth",
                    expect.any(Object)
                );
                range.remove();
                span.remove();
            });

            test("_applyUndoState restores duosynth state and updates DOM when active", () => {
                timbre._update = jest.fn();
                timbre.activity = mockActivity;
                timbre.isActive["duosynth"] = true;
                const range0 = jsdomDocument.createElement("input");
                range0.id = "myRangeS0";
                const span0 = jsdomDocument.createElement("span");
                span0.id = "myspanS0";
                const range1 = jsdomDocument.createElement("input");
                range1.id = "myRangeS1";
                const span1 = jsdomDocument.createElement("span");
                span1.id = "myspanS1";
                jsdomDocument.body.appendChild(range0);
                jsdomDocument.body.appendChild(span0);
                jsdomDocument.body.appendChild(range1);
                jsdomDocument.body.appendChild(span1);

                timbre._recordUndo("duosynth", ["4", "20"], 0);
                timbre._undo();

                expect(timbre.duoSynthParams).toEqual(["4", "20"]);
                expect(timbre.duoSynthParamVals.vibratoRate).toBe(4);
                expect(timbre.duoSynthParamVals.vibratoAmount).toBe(0.2);
                expect(timbre._update).toHaveBeenCalledWith(0, "4", 0);
                expect(timbre._update).toHaveBeenCalledWith(0, "20", 1);
                expect(timbre.activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    timbre.instrumentName,
                    "duosynth",
                    expect.any(Object)
                );
                range0.remove();
                span0.remove();
                range1.remove();
                span1.remove();
            });

            test("_applyUndoState restores vibrato state and updates fraction DOM when active", () => {
                timbre._update = jest.fn();
                timbre.isActive["vibrato"] = true;
                global.instrumentsEffects[0][timbre.instrumentName] = {};
                const range0 = jsdomDocument.createElement("input");
                range0.id = "myRangeFx0";
                const span0 = jsdomDocument.createElement("span");
                span0.id = "myspanFx0";
                const range1 = jsdomDocument.createElement("input");
                range1.id = "myRangeFx1";
                const span1 = jsdomDocument.createElement("span");
                span1.id = "myspanFx1";
                jsdomDocument.body.appendChild(range0);
                jsdomDocument.body.appendChild(span0);
                jsdomDocument.body.appendChild(range1);
                jsdomDocument.body.appendChild(span1);

                timbre._recordUndo("vibrato", [8, 4], 0);
                timbre._undo();

                expect(timbre.vibratoParams).toEqual([8, 4]);
                expect(timbre._update).toHaveBeenCalledWith(0, 8, 0);
                expect(timbre._update).toHaveBeenCalledWith(0, 4, 1);
                expect(timbre._update).toHaveBeenCalledWith(0, 1, 2);
                expect(range0.value).toBe("8");
                expect(range0.getAttribute("aria-valuetext")).toBe("8");
                expect(range1.value).toBe("25");
                expect(range1.getAttribute("aria-valuetext")).toBe("1/4");
                expect(span1.textContent).toBe("1/4");
                expect(
                    global.instrumentsEffects[0][timbre.instrumentName]["vibratoIntensity"]
                ).toBe(0.08);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["vibratoRate"]).toBe(4);
                expect(
                    global.instrumentsEffects[0][timbre.instrumentName]["vibratoFrequency"]
                ).toBe(0.25);
                range0.remove();
                span0.remove();
                range1.remove();
                span1.remove();
            });

            test("_applyUndoState restores phaser state and updates DOM when active", () => {
                timbre._update = jest.fn();
                timbre.isActive["phaser"] = true;
                global.instrumentsEffects[0][timbre.instrumentName] = {};
                const ranges = [];
                const spans = [];
                for (let i = 0; i < 3; i++) {
                    const r = jsdomDocument.createElement("input");
                    r.id = "myRangeFx" + i;
                    const s = jsdomDocument.createElement("span");
                    s.id = "myspanFx" + i;
                    jsdomDocument.body.appendChild(r);
                    jsdomDocument.body.appendChild(s);
                    ranges.push(r);
                    spans.push(s);
                }

                timbre._recordUndo("phaser", [7, 5, 250], 0);
                timbre._undo();

                expect(timbre.phaserParams).toEqual([7, 5, 250]);
                expect(timbre._update).toHaveBeenCalledWith(0, 7, 0);
                expect(timbre._update).toHaveBeenCalledWith(0, 5, 1);
                expect(timbre._update).toHaveBeenCalledWith(0, 250, 2);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["rate"]).toBe(7);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["octaves"]).toBe(5);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["baseFrequency"]).toBe(
                    250
                );

                ranges.forEach(r => r.remove());
                spans.forEach(s => s.remove());
            });

            test("_applyUndoState restores chorus state and updates DOM when active", () => {
                timbre._update = jest.fn();
                timbre.isActive["chorus"] = true;
                global.instrumentsEffects[0][timbre.instrumentName] = {};
                const ranges = [];
                const spans = [];
                for (let i = 0; i < 3; i++) {
                    const r = jsdomDocument.createElement("input");
                    r.id = "myRangeFx" + i;
                    const s = jsdomDocument.createElement("span");
                    s.id = "myspanFx" + i;
                    jsdomDocument.body.appendChild(r);
                    jsdomDocument.body.appendChild(s);
                    ranges.push(r);
                    spans.push(s);
                }

                timbre._recordUndo("chorus", [4, 6, 80], 0);
                timbre._undo();

                expect(timbre.chorusParams).toEqual([4, 6, 80]);
                expect(timbre._update).toHaveBeenCalledWith(0, 4, 0);
                expect(timbre._update).toHaveBeenCalledWith(0, 6, 1);
                expect(timbre._update).toHaveBeenCalledWith(0, 80, 2);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["chorusRate"]).toBe(4);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["delayTime"]).toBe(6);
                expect(global.instrumentsEffects[0][timbre.instrumentName]["chorusDepth"]).toBe(
                    0.8
                );

                ranges.forEach(r => r.remove());
                spans.forEach(s => s.remove());
            });

            test("_applyUndoState restores distortion state and updates DOM when active", () => {
                timbre._update = jest.fn();
                timbre.isActive["distortion"] = true;
                global.instrumentsEffects[0][timbre.instrumentName] = {};
                const range = jsdomDocument.createElement("input");
                range.id = "myRangeFx0";
                const span = jsdomDocument.createElement("span");
                span.id = "myspanFx0";
                jsdomDocument.body.appendChild(range);
                jsdomDocument.body.appendChild(span);

                timbre._recordUndo("distortion", [75], 0);
                timbre._undo();

                expect(timbre.distortionParams).toEqual([75]);
                expect(timbre._update).toHaveBeenCalledWith(0, 75, 0);
                expect(
                    global.instrumentsEffects[0][timbre.instrumentName]["distortionAmount"]
                ).toBe(0.75);

                range.remove();
                span.remove();
            });

            test("_applyUndoState restores oscillator state and updates selector DOM when active", () => {
                timbre._update = jest.fn();
                timbre.activity = mockActivity;
                timbre.isActive["oscillator"] = true;
                const sel = jsdomDocument.createElement("select");
                sel.id = "selOsc1";
                const opt = jsdomDocument.createElement("option");
                opt.value = "triangle";
                sel.appendChild(opt);
                const range = jsdomDocument.createElement("input");
                range.id = "myRangeO0";
                const span = jsdomDocument.createElement("span");
                span.id = "myspanO0";
                jsdomDocument.body.appendChild(sel);
                jsdomDocument.body.appendChild(range);
                jsdomDocument.body.appendChild(span);

                timbre._recordUndo("oscillator", ["triangle", 8], 0);
                timbre._undo();

                expect(timbre.oscParams).toEqual(["triangle", 8]);
                expect(timbre.synthVals["oscillator"]["source"]).toBe("triangle");
                expect(timbre.synthVals["oscillator"]["type"]).toBe("triangle8");
                expect(sel.value).toBe("triangle");
                expect(range.value).toBe("8");
                expect(timbre.activity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    timbre.instrumentName,
                    "triangle",
                    expect.any(Object)
                );

                sel.remove();
                range.remove();
                span.remove();
            });

            test("_changeBlock purges undo snapshots when replacing synths", () => {
                timbre._undoStack = [
                    { effect: "amsynth", values: [1], blockValue: 0 },
                    { effect: "fmsynth", values: [2], blockValue: 0 },
                    { effect: "duosynth", values: [3], blockValue: 0 }
                ];
                timbre.AMSynthesizer = [10];
                timbre.FMSynthesizer = [20];
                timbre.duoSynthesizer = [30];
                timbre._setWidgetTimeout = jest.fn();

                timbre._changeBlock("FMSynth");
                expect(timbre._undoStack.some(s => s.effect === "amsynth")).toBe(false);

                timbre._changeBlock("AMSynth");
                expect(timbre._undoStack.some(s => s.effect === "fmsynth")).toBe(false);

                timbre._changeBlock("None");
                expect(timbre._undoStack.some(s => s.effect === "duosynth")).toBe(false);
            });

            test("_applyUndoState guards against null or invalid state object", () => {
                timbre._update = jest.fn();
                timbre._applyUndoState(null);
                timbre._applyUndoState({});
                expect(timbre._update).not.toHaveBeenCalled();
            });

            test("_applyUndoState guards when targetBlockId is null or undefined in block array", () => {
                timbre._update = jest.fn();
                timbre.AMSynthesizer = [null];
                timbre._applyUndoState({ effect: "amsynth", values: [1], blockValue: 0 });
                expect(timbre._update).not.toHaveBeenCalled();
            });

            test("_syncThumbTooltips traverses non-thumb siblings to reach thumb", () => {
                const table = jsdomDocument.createElement("div");
                table.id = "timbreTable";
                const slider = jsdomDocument.createElement("input");
                slider.type = "range";
                slider.value = "42";
                const dummy = jsdomDocument.createElement("div");
                const thumb = jsdomDocument.createElement("span");
                thumb.className = "thumb";
                const val = jsdomDocument.createElement("span");
                val.className = "value";
                thumb.appendChild(val);
                table.appendChild(slider);
                table.appendChild(dummy);
                table.appendChild(thumb);
                jsdomDocument.body.appendChild(table);

                timbre._syncThumbTooltips();
                expect(val.textContent).toBe("42");
                table.remove();
            });
        });

        describe("Clamp, block connections, and replacement", () => {
            test("clampConnection and clampConnectionVspace connect blocks and adjust clamps", async () => {
                jest.useFakeTimers();
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("clampBlk", [null, null, null, null]),
                    createBlock("vspaceBlk", [null, null])
                );

                const promise1 = timbre.clampConnection(bOffset, 2, 1);
                jest.runAllTimers();
                await promise1;
                expect(mockBlocks.blockList[0].connections[2]).toBe(bOffset);
                expect(mockBlocks.blockList[1].connections[0]).toBe(bOffset);

                const promise2 = timbre.clampConnectionVspace(bOffset, bOffset + 1, 1);
                jest.runAllTimers();
                await promise2;
                expect(mockBlocks.blockList[bOffset + 1].connections[1]).toBe(1);
            });

            test("_blockReplace connects new block, adjusts docks, and trashes old block", () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("oldBlk", [0, null]),
                    createBlock("newBlk", [null, null])
                );
                mockBlocks.blockList[0].connections[2] = bOffset;

                timbre._blockReplace(bOffset, bOffset + 1);

                expect(mockBlocks.blockList[bOffset + 1].connections[0]).toBe(0);
                expect(mockBlocks.sendStackToTrash).toHaveBeenCalledWith(
                    mockBlocks.blockList[bOffset]
                );
                expect(mockActivity.refreshCanvas).toHaveBeenCalled();
            });

            test("blockConnection connects to bottomOfClamp and handles nested hidden blocks", async () => {
                jest.useFakeTimers();
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("hidden", [0, null]),
                    createBlock("newnote", [0, null])
                );

                const promise = timbre.blockConnection(1, bOffset);
                jest.runAllTimers();
                await promise;

                expect(mockBlocks.adjustExpandableClampBlock).toHaveBeenCalled();
                expect(mockBlocks.adjustDocks).toHaveBeenCalled();
            });
        });

        describe("Synth Panel and Slider Interactions", () => {
            test("AMSynth selection and slider change", async () => {
                timbre._update = jest.fn();
                timbre._synth();
                const amRadio = jsdomDocument.querySelector('input[value="AMSynth"]');
                expect(amRadio).not.toBeNull();
                amRadio.checked = true;
                await amRadio.onclick({ target: amRadio });

                const slider = jsdomDocument.getElementById("myRangeS0");
                expect(slider).not.toBeNull();

                slider.value = "5";
                slider.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre.amSynthParamvals["harmonicity"]).toBe(5);
            });

            test("FMSynth selection and slider change", async () => {
                timbre._update = jest.fn();
                timbre._synth();
                const fmRadio = jsdomDocument.querySelector('input[value="FMSynth"]');
                fmRadio.checked = true;
                await fmRadio.onclick({ target: fmRadio });

                const slider = jsdomDocument.getElementById("myRangeS0");
                slider.value = "20";
                slider.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre.fmSynthParamvals["modulationIndex"]).toBe(20);
            });

            test("DuoSynth selection and slider changes", async () => {
                timbre._update = jest.fn();
                timbre._synth();
                const duoRadio = jsdomDocument.querySelector('input[value="DuoSynth"]');
                duoRadio.checked = true;
                await duoRadio.onclick({ target: duoRadio });

                const slider0 = jsdomDocument.getElementById("myRangeS0");
                slider0.value = "12";
                slider0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre.duoSynthParams[0]).toBe("12");

                const slider1 = jsdomDocument.getElementById("myRangeS1");
                slider1.value = "8";
                slider1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre.duoSynthParams[1]).toBe("8");
            });
        });

        describe("Oscillator and Envelope UI Interactions", () => {
            test("Oscillator dropdown and partials slider changes", () => {
                timbre._update = jest.fn();
                timbre.oscParams = ["sine", 6];
                timbre._oscillator(true);

                const select = jsdomDocument.getElementById("selOsc1");
                select.value = "sawtooth";
                select.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre.synthVals["oscillator"]["source"]).toBe("sawtooth");

                const slider = jsdomDocument.getElementById("myRangeO0");
                slider.value = "12";
                slider.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(timbre.oscParams[1]).toBe("12");
            });

            test("Envelope all 4 ADSR slider changes", () => {
                timbre._update = jest.fn();
                timbre.ENVs = [1, 50, 60, 1];
                timbre._envelope(true);

                for (let i = 0; i < 4; i++) {
                    const slider = jsdomDocument.getElementById("myRange" + i);
                    slider.value = (20 * (i + 1)).toString();
                    slider.dispatchEvent(
                        new jsdomDocument.defaultView.Event("change", { bubbles: true })
                    );
                }

                expect(timbre.synthVals["envelope"]["attack"]).toBe(0.2);
                expect(timbre.synthVals["envelope"]["decay"]).toBe(0.4);
                expect(timbre.synthVals["envelope"]["sustain"]).toBe(0.6);
                expect(timbre.synthVals["envelope"]["release"]).toBe(0.8);
            });
        });

        describe("Filter and Add Filter UI Interactions", () => {
            test("Filter panel creation and event delegation", () => {
                timbre.fil = [1];
                timbre.filterParams = ["lowpass", -12, 392];
                global.instrumentsFilters[0]["custom"] = [
                    { filterType: "lowpass", filterRolloff: -12, filterFrequency: 392 }
                ];
                timbre._update = jest.fn();

                timbre._filter();

                // Change filter select
                const select = jsdomDocument.getElementById("sel0");
                select.value = "bandpass";
                select.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsFilters[0]["custom"][0]["filterType"]).toBe("bandpass");

                // Click rolloff radio -24
                const radio1 = jsdomDocument.getElementById("radio1");
                radio1.value = "-24";
                radio1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("click", { bubbles: true })
                );
                expect(global.instrumentsFilters[0]["custom"][0]["filterRolloff"]).toBe(-24);

                // Change frequency slider
                const slider = jsdomDocument.getElementById("myRangeF0");
                slider.value = "800";
                slider.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsFilters[0]["custom"][0]["filterFrequency"]).toBe(800);
            });

            test("_addFilter appends new filter and updates UI", async () => {
                jest.useFakeTimers();
                timbre.fil = [1];
                timbre.filterParams = ["lowpass", -12, 392];
                global.instrumentsFilters[0]["custom"] = [
                    { filterType: "lowpass", filterRolloff: -12, filterFrequency: 392 }
                ];
                timbre._update = jest.fn();
                timbre._filter();

                const promise = timbre._addFilter();
                jest.runAllTimers();
                await promise;

                expect(timbre.fil.length).toBe(2);
            });
        });

        describe("Effects Panel Sub-effect Interactions", () => {
            test("Tremolo effect creation and slider changes", async () => {
                timbre._update = jest.fn();
                timbre._effects();
                const tremoloRadio = jsdomDocument.querySelector('input[value="Tremolo"]');
                tremoloRadio.checked = true;
                await tremoloRadio.onclick({ target: tremoloRadio });

                const slider0 = jsdomDocument.getElementById("myRangeFx0");
                slider0.value = "18";
                slider0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["tremoloFrequency"]).toBe(18);

                const slider1 = jsdomDocument.getElementById("myRangeFx1");
                slider1.value = "65";
                slider1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["tremoloDepth"]).toBe(0.65);
            });

            test("Vibrato effect creation and slider changes", async () => {
                timbre._update = jest.fn();
                timbre._effects();
                const vibratoRadio = jsdomDocument.querySelector('input[value="Vibrato"]');
                vibratoRadio.checked = true;
                await vibratoRadio.onclick({ target: vibratoRadio });

                const slider0 = jsdomDocument.getElementById("myRangeFx0");
                slider0.value = "10";
                slider0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["vibratoIntensity"]).toBe(0.1);

                const slider1 = jsdomDocument.getElementById("myRangeFx1");
                slider1.value = "8";
                slider1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["vibratoFrequency"]).toBe(1 / 16);
                expect(global.instrumentsEffects[0]["custom"]["vibratoRate"]).toBe(16);
                expect(global.instrumentsEffects[0]["custom"]["vibratoIntensity"]).toBe(0.1);
                expect(timbre.vibratoParams[1]).toBe(16);
            });

            test("reopening existing vibrato restores slider values and instrumentsEffects", async () => {
                timbre._update = jest.fn();
                timbre.vibratoEffect = [99];
                timbre.vibratoParams = [8, 16];
                timbre._effects();
                const vibratoRadio = jsdomDocument.querySelector('input[value="Vibrato"]');
                vibratoRadio.checked = true;
                await vibratoRadio.onclick({ target: vibratoRadio });

                const slider0 = jsdomDocument.getElementById("myRangeFx0");
                const slider1 = jsdomDocument.getElementById("myRangeFx1");
                const span1 = jsdomDocument.getElementById("myspanFx1");

                expect(slider0.value).toBe("8");
                expect(slider1.value).toBe(String(100 / 16));
                expect(span1.textContent).toBe("1/16");
                expect(global.instrumentsEffects[0]["custom"]["vibratoActive"]).toBe(true);
                expect(global.instrumentsEffects[0]["custom"]["vibratoIntensity"]).toBe(0.08);
                expect(global.instrumentsEffects[0]["custom"]["vibratoFrequency"]).toBe(1 / 16);
                expect(global.instrumentsEffects[0]["custom"]["vibratoRate"]).toBe(16);
            });

            test("Chorus effect creation and slider changes", async () => {
                timbre._update = jest.fn();
                timbre._effects();
                const chorusRadio = jsdomDocument.querySelector('input[value="Chorus"]');
                chorusRadio.checked = true;
                await chorusRadio.onclick({ target: chorusRadio });

                const slider0 = jsdomDocument.getElementById("myRangeFx0");
                slider0.value = "4";
                slider0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["chorusRate"]).toBe(4);

                const slider1 = jsdomDocument.getElementById("myRangeFx1");
                slider1.value = "8";
                slider1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["delayTime"]).toBe(8);

                const slider2 = jsdomDocument.getElementById("myRangeFx2");
                slider2.value = "85";
                slider2.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["chorusDepth"]).toBe(0.85);
            });

            test("Phaser effect creation and slider changes", async () => {
                timbre._update = jest.fn();
                timbre._effects();
                const phaserRadio = jsdomDocument.querySelector('input[value="Phaser"]');
                phaserRadio.checked = true;
                await phaserRadio.onclick({ target: phaserRadio });

                const slider0 = jsdomDocument.getElementById("myRangeFx0");
                slider0.value = "8";
                slider0.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["rate"]).toBe(8);

                const slider1 = jsdomDocument.getElementById("myRangeFx1");
                slider1.value = "5";
                slider1.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["octaves"]).toBe(5);

                const slider2 = jsdomDocument.getElementById("myRangeFx2");
                slider2.value = "450";
                slider2.dispatchEvent(
                    new jsdomDocument.defaultView.Event("change", { bubbles: true })
                );
                expect(global.instrumentsEffects[0]["custom"]["baseFrequency"]).toBe(450);
            });
        });

        describe("Toolbar button click flows in full widget window", () => {
            test("Toolbar button clicks toggle active panels and trigger block connection flows", async () => {
                jest.useFakeTimers();
                timbre.init(mockActivity);

                // Click envelope button with env.length === 0
                const envBtn = jsdomDocument.querySelector("[title='Envelope']");
                expect(envBtn).not.toBeNull();
                expect(typeof envBtn.onclick).toBe("function");
                const envPromise = envBtn.onclick();
                jest.runAllTimers();
                await envPromise;
                expect(timbre.isActive["envelope"]).toBe(true);

                // Click oscillator button with osc.length === 0
                const oscBtn = jsdomDocument.querySelector("[title='Oscillator']");
                expect(oscBtn).not.toBeNull();
                expect(typeof oscBtn.onclick).toBe("function");
                const oscPromise = oscBtn.onclick();
                jest.runAllTimers();
                await oscPromise;
                expect(timbre.isActive["oscillator"]).toBe(true);

                // Click filter button with fil.length === 0
                const filBtn = jsdomDocument.querySelector("[title='Filter']");
                expect(filBtn).not.toBeNull();
                expect(typeof filBtn.onclick).toBe("function");
                const filPromise = filBtn.onclick();
                jest.runAllTimers();
                await filPromise;
                expect(timbre.isActive["filter"]).toBe(true);

                // Click effects button
                const fxBtn = jsdomDocument.querySelector("[title='Effects']");
                expect(fxBtn).not.toBeNull();
                expect(typeof fxBtn.onclick).toBe("function");
                fxBtn.onclick();
                expect(timbre.isActive["effects"]).toBe(true);

                // Click undo button
                const undoBtn = jsdomDocument.querySelector("[title='Undo']");
                expect(undoBtn).not.toBeNull();
                expect(typeof undoBtn.onclick).toBe("function");
                const undoSpy = jest.spyOn(timbre, "_undo");
                undoBtn.onclick();
                expect(undoSpy).toHaveBeenCalled();
            });
        });

        describe("Edge Cases and Remaining Branches", () => {
            test("_undo for noisesynth", () => {
                timbre._update = jest.fn();
                timbre._synth();
                const r = jsdomDocument.createElement("input");
                r.id = "myRangeS0";
                r.value = "pink";
                const s = jsdomDocument.createElement("span");
                s.id = "myspanS0";
                jsdomDocument.body.appendChild(r);
                jsdomDocument.body.appendChild(s);

                timbre.isActive["noisesynth"] = true;
                timbre.NoiseSynthParams = ["pink"];
                timbre.noiseSynthParamvals["noise.type"] = "white";
                mockActivity.logo.synth.createSynth.mockClear();

                timbre._undo();
                expect(timbre.noiseSynthParamvals["noise.type"]).toBe("pink");
                expect(timbre._update).toHaveBeenCalledWith(0, "pink", 0);
                expect(mockActivity.logo.synth.createSynth).toHaveBeenCalledWith(
                    0,
                    timbre.instrumentName,
                    "noisesynth",
                    timbre.noiseSynthParamvals
                );
                expect(jsdomDocument.getElementById("myRangeS0").value).toBe("pink");
                expect(jsdomDocument.getElementById("myspanS0").textContent).toBe("pink");
            });

            test("_undo for vibrato formats reciprocal rate 1/16 and scales slider", () => {
                timbre._update = jest.fn();
                const cell = jsdomDocument.createElement("div");
                cell.id = "effectsButtonCell";
                const r0 = jsdomDocument.createElement("input");
                r0.id = "myRangeFx0";
                const s0 = jsdomDocument.createElement("span");
                s0.id = "myspanFx0";
                const r1 = jsdomDocument.createElement("input");
                r1.id = "myRangeFx1";
                const s1 = jsdomDocument.createElement("span");
                s1.id = "myspanFx1";
                jsdomDocument.body.append(cell, r0, s0, r1, s1);

                try {
                    timbre.isActive["vibrato"] = true;
                    timbre.vibratoEffect = [1];
                    timbre.vibratoParams = [5, 16];

                    timbre._undo();

                    expect(r0.value).toBe("5");
                    expect(r0.getAttribute("aria-valuetext")).toBe("5");
                    expect(s0.textContent).toBe("5");
                    expect(r1.value).toBe(String(100 / 16));
                    expect(r1.getAttribute("aria-valuetext")).toBe("1/16");
                    expect(s1.textContent).toBe("1/16");
                    expect(timbre._update).toHaveBeenCalledWith(0, 5, 0);
                    expect(timbre._update).toHaveBeenCalledWith(0, 16, 1);
                    expect(timbre._update).toHaveBeenCalledWith(0, 1, 2);
                } finally {
                    cell.remove();
                    r0.remove();
                    s0.remove();
                    r1.remove();
                    s1.remove();
                }
            });

            test("_blockReplace traverses multiple clamp ancestors", () => {
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("clamp", [0, bOffset + 1]),
                    createBlock("middleClamp", [bOffset, bOffset + 2]),
                    createBlock("oldBlk", [bOffset + 1, null]),
                    createBlock("newBlk", [null, null])
                );
                mockBlocks.blockList[bOffset].isClampBlock = () => true;
                mockBlocks.blockList[bOffset + 1].isClampBlock = () => true;

                timbre.blockNo = 0;
                mockBlocks.clampBlocksToCheck = [];
                timbre._blockReplace(bOffset + 2, bOffset + 3);

                expect(mockBlocks.clampBlocksToCheck).toEqual([
                    [bOffset + 1, 0],
                    [bOffset, 0],
                    [0, 0]
                ]);
                expect(mockBlocks.blockList[bOffset + 3].connections[0]).toBe(bOffset + 1);
                expect(mockBlocks.sendStackToTrash).toHaveBeenCalledWith(
                    mockBlocks.blockList[bOffset + 2]
                );
            });

            test("blockConnection traverses nested stack to bottom block", async () => {
                jest.useFakeTimers();
                const bOffset = mockBlocks.blockList.length;
                mockBlocks.blockList.push(
                    createBlock("hidden", [bOffset + 1, null]),
                    createBlock("clamp", [0, null, bOffset + 2]),
                    createBlock("childBlk", [bOffset + 1, null])
                );

                mockBlocks.findBottomBlock = jest.fn(() => bOffset + 2);
                mockBlocks.clampBlocksToCheck = [];

                const promise = timbre.blockConnection(1, bOffset);
                jest.runAllTimers();
                await promise;

                expect(mockBlocks.blockList[bOffset + 1].connections[1]).toBe(bOffset + 2);
                expect(mockBlocks.blockList[bOffset + 2].connections[0]).toBe(bOffset + 1);
                expect(mockBlocks.clampBlocksToCheck).toEqual([
                    [bOffset + 1, 0],
                    [timbre.blockNo, 0]
                ]);
                expect(mockBlocks.adjustExpandableClampBlock).toHaveBeenCalled();
            });

            test("_setRolloffRadioChecked covers -48 and -96", () => {
                for (let i = 0; i < 4; i++) {
                    const r = jsdomDocument.createElement("input");
                    r.type = "radio";
                    r.id = "radio" + i;
                    jsdomDocument.body.appendChild(r);
                }

                timbre._setRolloffRadioChecked([0, 1, 2, 3], -48);
                expect(jsdomDocument.getElementById("radio2").checked).toBe(true);

                timbre._setRolloffRadioChecked([0, 1, 2, 3], -96);
                expect(jsdomDocument.getElementById("radio3").checked).toBe(true);
            });

            test("_addFilter falls back to DEFAULTFILTERTYPE when all filter types are used", async () => {
                jest.useFakeTimers();
                timbre.fil = [1, 2, 3];
                timbre.filterParams = [
                    "lowpass",
                    -12,
                    392,
                    "highpass",
                    -24,
                    500,
                    "bandpass",
                    -48,
                    800
                ];
                global.instrumentsFilters[0]["custom"] = [
                    { filterType: "lowpass" },
                    { filterType: "highpass" },
                    { filterType: "bandpass" }
                ];
                timbre._update = jest.fn();
                timbre._filter();

                const prevFilLength = timbre.fil.length;
                const prevParamsLength = timbre.filterParams.length;

                const promise = timbre._addFilter();
                jest.runAllTimers();
                await promise;

                expect(timbre.fil.length).toBe(prevFilLength + 1);
                expect(timbre.filterParams.length).toBe(prevParamsLength + 3);
                expect(timbre.filterParams[prevParamsLength]).toBe(DEFAULTFILTERTYPE);
                expect(timbre.filterParams[prevParamsLength + 1]).toBe(-12);
                expect(timbre.filterParams[prevParamsLength + 2]).toBe(392);
            });

            test("Distortion and Vibrato effects reuse existing effect blocks", async () => {
                timbre._update = jest.fn();
                timbre.distortionEffect = [1];
                timbre.distortionParams = [60];
                timbre.vibratoEffect = [2];
                timbre.vibratoParams = [8, 25];

                mockBlocks.loadNewBlocks.mockClear();

                timbre._effects();

                const disRadio = jsdomDocument.querySelector('input[value="Distortion"]');
                await disRadio.onclick({ target: disRadio });
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("60");
                expect(timbre.distortionEffect.length).toBe(1);
                expect(mockBlocks.loadNewBlocks).not.toHaveBeenCalled();

                const vibRadio = jsdomDocument.querySelector('input[value="Vibrato"]');
                await vibRadio.onclick({ target: vibRadio });
                expect(jsdomDocument.getElementById("myRangeFx0").value).toBe("8");
                expect(timbre.vibratoEffect.length).toBe(1);
                expect(mockBlocks.loadNewBlocks).not.toHaveBeenCalled();
            });

            test("_cleanupEventListeners unbinds listeners and resets eventListeners", () => {
                const dummyDiv = jsdomDocument.createElement("div");
                const removeSpy = jest.spyOn(dummyDiv, "removeEventListener");
                timbre._eventListeners = {
                    element: dummyDiv,
                    listeners: [{ type: "change", handler: jest.fn() }]
                };

                timbre._cleanupEventListeners();
                expect(removeSpy).toHaveBeenCalledWith("change", expect.any(Function));
                expect(timbre._eventListeners).toEqual({});
            });
        });
    });
});

// Runs the widget against the real jsdom document for the #9043 fixes.
describe("TimbreWidget with a real DOM", () => {
    let timbre;
    let blockList;
    let loadQueue;
    let holdLoads;
    const saved = {};

    const makeBlock = (name, value, connections) => ({
        name,
        value,
        connections,
        text: { text: "" },
        updateCache: jest.fn(),
        isClampBlock: () => false
    });

    // Runs the waiting loads in order and reports each by its token, as Blocks does.
    const runLoads = () => {
        while (loadQueue.length > 0) {
            const { stack, token } = loadQueue.shift();
            if (!Array.isArray(stack)) {
                pubsub.emit("loadFailed", { token, error: new Error("Invalid block data") });
                continue;
            }
            const firstBlock = blockList.length;
            for (const [, spec, , , connections] of stack) {
                const name = Array.isArray(spec) ? spec[0] : spec;
                const value = Array.isArray(spec) ? spec[1].value : undefined;
                blockList.push(
                    makeBlock(
                        name,
                        value,
                        connections.map(c => (c === null ? null : c + firstBlock))
                    )
                );
            }
            pubsub.emit("finishedLoading", { token, firstBlock });
        }
    };

    beforeEach(() => {
        for (const name of [
            "document",
            "docById",
            "docByName",
            "delayExecution",
            "instrumentsEffects",
            "instrumentsFilters"
        ]) {
            saved[name] = global[name];
        }
        global.document = jsdomDocument;
        global.docById = id => jsdomDocument.getElementById(id);
        global.docByName = name => jsdomDocument.getElementsByName(name);
        global.delayExecution = jest.fn(() => Promise.resolve());
        global.instrumentsEffects = [{ custom: {} }];
        global.instrumentsFilters = [{ custom: [] }];
        jsdomDocument.body.textContent = "";

        blockList = [makeBlock("timbre", undefined, [null, null, null, null])];
        loadQueue = [];
        holdLoads = false;
        let lastToken = 0;
        const blocks = {
            blockList,
            clampBlocksToCheck: [],
            findBottomBlock: blk => blk,
            adjustDocks: jest.fn(),
            adjustExpandableClampBlock: jest.fn(),
            sendStackToTrash: jest.fn(),
            loadNewBlocks: jest.fn(stack => {
                const token = ++lastToken;
                loadQueue.push({ stack, token });
                if (!holdLoads) {
                    runLoads();
                }
                return token;
            })
        };

        timbre = new TimbreWidget();
        timbre.blockNo = 0;
        timbre._playNote = jest.fn();
        timbre.activity = {
            blocks,
            logo: { synth: { createSynth: jest.fn() }, parseArg: () => 0.25 },
            refreshCanvas: jest.fn(),
            saveLocally: jest.fn(),
            errorMsg: jest.fn()
        };
        timbre._delta = 0;
        timbre.timbreTableDiv = jsdomDocument.createElement("div");
        jsdomDocument.body.appendChild(timbre.timbreTableDiv);
        // The toolbar buttons the panels highlight.
        for (const name of ["synth", "oscillator", "envelope", "effects", "filter"]) {
            const button = jsdomDocument.createElement("div");
            button.id = name + "ButtonCell";
            jsdomDocument.body.appendChild(button);
        }
    });

    afterEach(() => {
        jsdomDocument.body.textContent = "";
        Object.assign(global, saved);
    });

    const pick = (name, value) => {
        const radio = jsdomDocument.querySelector(`input[name="${name}"][value="${value}"]`);
        return radio.onclick({ target: radio });
    };

    const slide = (id, value, type = "change") => {
        const input = jsdomDocument.getElementById(id);
        input.value = value;
        input.dispatchEvent(new Event(type, { bubbles: true }));
    };

    test("a new chorus previews with a 0-1 depth", async () => {
        timbre._effects();
        await pick("effectsName", "Chorus");

        expect(instrumentsEffects[0].custom.chorusDepth).toBe(0.7);
    });

    test("reopening chorus and phaser keeps the existing blocks' values", async () => {
        blockList.push(makeBlock("chorus", undefined, [0, null, null, null, null, null]));
        timbre.chorusEffect = [1];
        timbre.chorusParams = [1, 2, 30];
        timbre.phaserEffect = [1];
        timbre.phaserParams = [2, 5, 300];
        const effects = {
            chorusRate: 1,
            delayTime: 2,
            chorusDepth: 0.3,
            rate: 2,
            octaves: 5,
            baseFrequency: 300
        };
        Object.assign(instrumentsEffects[0].custom, effects);

        timbre._effects();
        await pick("effectsName", "Chorus");
        await pick("effectsName", "Phaser");

        expect(instrumentsEffects[0].custom).toMatchObject(effects);
    });

    test("Save makes a Set Timbre block for this instrument", () => {
        timbre.instrumentName = "mysound";
        timbre._save();

        const stack = timbre.activity.blocks.loadNewBlocks.mock.calls[0][0];
        expect(stack[1][1]).toEqual(["text", { value: "mysound" }]);
    });

    test("switching synths back and forth starts the new synth from its block", () => {
        timbre._synth();
        pick("synthsName", "AMSynth");
        slide("myRangeS0", "5");
        pick("synthsName", "FMSynth");
        pick("synthsName", "AMSynth");

        expect(timbre.AMSynthParams).toEqual([1]);
        expect(timbre.amSynthParamvals.harmonicity).toBe(1);
        expect(jsdomDocument.getElementById("myRangeS0").value).toBe("1");
    });

    test("FM slider changes are kept", () => {
        timbre._synth();
        pick("synthsName", "FMSynth");
        slide("myRangeS0", "40");

        expect(timbre.FMSynthParams).toEqual(["40"]);
    });

    test("oscillator Undo resets the sound along with the block", () => {
        blockList.push(makeBlock("oscillator", undefined, [0, 2, 3, null]));
        blockList.push(makeBlock("oscillatortype", "square", [1]));
        blockList.push(makeBlock("number", 6, [1]));
        timbre.osc = [1];
        timbre.oscParams = ["square", 6];
        timbre._setActiveExclusive("oscillator");
        timbre._oscillator(false);
        timbre.activity.logo.synth.createSynth.mockClear();

        timbre._undo();

        expect(blockList[2].value).toBe(DEFAULTOSCILLATORTYPE);
        expect(timbre.oscParams).toEqual([DEFAULTOSCILLATORTYPE, 6]);
        expect(timbre.activity.logo.synth.createSynth.mock.calls[0][2]).toBe(DEFAULTOSCILLATORTYPE);
    });

    test("editing a vibrato rate rewires that vibrato block, not the last one", async () => {
        blockList.push(makeBlock("vibrato", undefined, [0, 3, 4, null, null])); // 1
        blockList.push(makeBlock("vibrato", undefined, [0, 5, 6, null, null])); // 2
        blockList.push(makeBlock("number", 5, [1]), makeBlock("number", 0.25, [1])); // 3, 4
        blockList.push(makeBlock("number", 5, [2]), makeBlock("number", 0.5, [2])); // 5, 6
        timbre.vibratoEffect = [1, 2];
        timbre._setActiveExclusive("vibrato");

        await timbre._update(0, 8, 1);

        expect(blockList[blockList[1].connections[2]].name).toBe("divide");
        expect(blockList[2].connections[2]).toBe(6);
    });

    test("moving the rate slider updates a vibrato whose rate is not yet a / b", async () => {
        blockList.push(makeBlock("vibrato", undefined, [0, 2, 3, null, null])); // 1
        blockList.push(makeBlock("number", 5, [1]), makeBlock("number", 0.25, [1])); // 2, 3
        timbre.vibratoEffect = [1];
        timbre.vibratoParams = [5, 4];
        timbre._effects();
        await pick("effectsName", "Vibrato");

        slide("myRangeFx1", "12"); // 1/8
        await new Promise(resolve => setTimeout(resolve, 0));

        const divide = blockList[blockList[1].connections[2]];
        expect(divide.name).toBe("divide");
        expect(divide.connections.slice(1).map(blk => blockList[blk].value)).toEqual([1, 8]);
        expect(instrumentsEffects[0].custom.vibratoRate).toBe(8);
        expect(blockList.filter(block => block.name === "divide")).toHaveLength(1);
    });

    describe("editing a vibrato rate of 0.25 while blocks load", () => {
        const settled = () => new Promise(resolve => setTimeout(resolve, 0));
        const rate = () => {
            const divide = blockList[blockList[1].connections[2]];
            return divide.connections.slice(1).map(blk => blockList[blk]?.value);
        };

        beforeEach(async () => {
            blockList.push(makeBlock("vibrato", undefined, [0, 2, 3, null, null])); // 1
            blockList.push(makeBlock("number", 5, [1]), makeBlock("number", 0.25, [1])); // 2, 3
            timbre.vibratoEffect = [1];
            timbre.vibratoParams = [5, 4];
            timbre._effects();
            await pick("effectsName", "Vibrato");
            holdLoads = true;
        });

        test("the edit survives blocks that are slow to load", async () => {
            slide("myRangeFx1", "12"); // 1/8
            await settled();
            runLoads();
            await settled();

            expect(rate()).toEqual([1, 8]);
        });

        test("blocks from a load ahead of it are left alone", async () => {
            timbre.activity.blocks.loadNewBlocks([[0, ["number", { value: 9 }], 0, 0, [null]]]);
            slide("myRangeFx1", "12");
            runLoads();
            await settled();

            expect(blockList[4]).toMatchObject({ value: 9, connections: [null] });
            expect(rate()).toEqual([1, 8]);
        });

        test("another load failing does not lose the edit", async () => {
            timbre.activity.blocks.loadNewBlocks(42);
            slide("myRangeFx1", "12");
            runLoads();
            await settled();

            expect(rate()).toEqual([1, 8]);
        });

        test.each(["throws", "reports a failure"])(
            "the next edit works after a load that %s",
            async how => {
                const logged = jest.spyOn(console, "error").mockImplementation(() => {});
                if (how === "throws") {
                    timbre.activity.blocks.loadNewBlocks.mockImplementationOnce(() => {
                        throw new Error("load failed");
                    });
                }
                const failed = timbre._update(0, 8, 1);
                loadQueue.forEach(load => (load.stack = null));
                runLoads();
                await expect(failed).resolves.toBeUndefined();
                expect(blockList[1].connections[2]).toBe(3);
                expect(logged).toHaveBeenCalledTimes(1);
                logged.mockRestore();

                slide("myRangeFx1", "12");
                runLoads();
                await settled();

                expect(rate()).toEqual([1, 8]);
            }
        );

        test.each([
            ["deleted", () => (blockList[1].trash = true)],
            ["purged from the trash", () => (blockList[1] = null)],
            ["given another rate", () => (blockList[1].connections[2] = 2)]
        ])("a vibrato %s meanwhile drops the new blocks", async (_how, change) => {
            const edit = timbre._update(0, 8, 1);
            change();
            const connections = blockList[1]?.connections.slice();
            runLoads();
            await edit;

            const { sendStackToTrash } = timbre.activity.blocks;
            expect(sendStackToTrash).toHaveBeenCalledWith(blockList[4], false);
            expect(blockList[4].name).toBe("divide");
            expect(blockList[1]?.connections).toEqual(connections);
        });

        test("an intensity edit does not wait for the rate", () => {
            slide("myRangeFx0", "9");

            expect(blockList[2].value).toBe(9);
            expect(timbre.activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });
    });

    test("a rate edit still converting leaves the effect opened after it alone", async () => {
        blockList.push(makeBlock("vibrato", undefined, [0, 2, 3, null, null])); // 1
        blockList.push(makeBlock("number", 5, [1]), makeBlock("number", 0.25, [1])); // 2, 3
        blockList.push(makeBlock("chorus", undefined, [0, 5, 6, 7, null, null])); // 4
        for (const value of [1, 2, 30]) blockList.push(makeBlock("number", value, [4])); // 5-7
        timbre.vibratoEffect = [1];
        timbre.vibratoParams = [5, 4];
        timbre.chorusEffect = [4];
        timbre.chorusParams = [1, 2, 30];
        timbre._effects();
        await pick("effectsName", "Vibrato");

        slide("myRangeFx1", "12");
        await pick("effectsName", "Chorus");
        await new Promise(resolve => setTimeout(resolve, 0));

        expect([5, 6, 7].map(blk => blockList[blk].value)).toEqual([1, 2, 30]);
    });

    test.each([1, 2])("reopening the panel keeps edited frequencies for %i filters", count => {
        for (let f = 0; f < count; f++) {
            const index = blockList.length;
            timbre.activity.blocks.loadNewBlocks([
                [0, "filter", 0, 0, [null, 1, 2, 3, null]],
                [1, ["filtertype", { value: DEFAULTFILTERTYPE }], 0, 0, [0]],
                [2, ["number", { value: -12 }], 0, 0, [0]],
                [3, ["number", { value: 392 }], 0, 0, [0]]
            ]);
            timbre.fil.push(index);
            timbre.filterParams.push(DEFAULTFILTERTYPE, -12, 392);
            instrumentsFilters[0].custom.push({
                filterType: DEFAULTFILTERTYPE,
                filterRolloff: -12,
                filterFrequency: 392
            });
        }
        timbre._setActiveExclusive("filter");
        timbre._filter();
        for (let f = 0; f < count; f++) {
            slide("myRangeF" + f, String(1000 + f), "input");
        }

        timbre._setActiveExclusive("effects");
        timbre._effects();
        timbre._setActiveExclusive("filter");
        timbre._filter();

        for (let f = 0; f < count; f++) {
            expect(jsdomDocument.getElementById("myRangeF" + f).value).toBe(String(1000 + f));
            expect(jsdomDocument.getElementById("myspanF" + f).textContent).toBe(String(1000 + f));
            const frequencyBlock = blockList[timbre.fil[f]].connections[3];
            expect(Number(blockList[frequencyBlock].value)).toBe(1000 + f);
        }

        timbre._undo();
        timbre._filter();

        for (let f = 0; f < count; f++) {
            expect(jsdomDocument.getElementById("myRangeF" + f).value).toBe("392");
            expect(
                jsdomDocument.getElementById("myRangeF" + f).getAttribute("aria-valuetext")
            ).toBe("392");
            expect(
                jsdomDocument.getElementById("myRangeF" + f).getAttribute("aria-valuetext")
            ).toBe("392");
            expect(jsdomDocument.getElementById("myspanF" + f).textContent).toBe("392");
            expect(instrumentsFilters[0].custom[f].filterFrequency).toBe(392);
            const frequencyBlock = blockList[timbre.fil[f]].connections[3];
            expect(Number(blockList[frequencyBlock].value)).toBe(392);
        }
    });

    test("the 11th filter's controls edit the 11th filter", () => {
        for (let f = 0; f < 11; f++) {
            blockList.push(makeBlock("filter", undefined, [0, null, null, null, null]));
            timbre.fil.push(blockList.length - 1);
            timbre.filterParams.push(DEFAULTFILTERTYPE, -12, 392);
            instrumentsFilters[0].custom.push({
                filterType: DEFAULTFILTERTYPE,
                filterRolloff: -12,
                filterFrequency: 392
            });
        }
        timbre._setActiveExclusive("filter");
        timbre._filter();

        slide("myRangeF10", "1000", "input");

        expect(instrumentsFilters[0].custom[10].filterFrequency).toBe(1000);
        expect(instrumentsFilters[0].custom[0].filterFrequency).toBe(392);
    });
});

describe("TimbreWidget loaded as a browser script", () => {
    it("should not touch Node globals when require exists but module does not", () => {
        const vm = require("vm");
        const source = require("fs").readFileSync(require.resolve("../timbre.js"), "utf8");
        const window = {};
        const context = vm.createContext({
            window,
            require: jest.fn(),
            _: msg => msg,
            console
        });

        expect(() => vm.runInContext(source, context)).not.toThrow();
        expect(context.require).not.toHaveBeenCalled();
    });
});
