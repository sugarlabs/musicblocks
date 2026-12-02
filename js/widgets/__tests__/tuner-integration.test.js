/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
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

// Tests for the Tuner in js/widgets/tuner.js with the real Synth and the Tone.js mock. These
// were in synthutils.test.js while the tuner lived in Synth. They are kept apart from
// tuner.test.js because that suite replaces document with a mock, and startTuner builds
// real DOM.

global.Tone = require("../../utils/__tests__/tonemock.js");
global.clampNumber = require("../../utils/utils-logic").clampNumber;
const { Synth: SynthClass, instruments, instrumentsSource } = require("../../utils/synthutils");
// The tuner and the synth share these, as globals, in the browser.
global.instruments = instruments;
global.instrumentsSource = instrumentsSource;
global.docById = id => document.getElementById(id);
const { Tuner, TunerAudioInput } = require("../tuner");

describe("Tuner", () => {
    let tuner;

    beforeEach(() => {
        tuner = new Tuner();
    });

    describe("getTunerFrequency", () => {
        it("should return 440 when the analyser is null", () => {
            tuner.audioInput.analyser = null;
            tuner.detectPitch = jest.fn();
            expect(tuner.getTunerFrequency()).toBe(440);
            expect(tuner.detectPitch).not.toHaveBeenCalled();
        });

        it("should return 440 when detectPitch is null", () => {
            tuner.audioInput.analyser = { getValue: jest.fn() };
            tuner.detectPitch = null;
            expect(tuner.getTunerFrequency()).toBe(440);
        });

        it("should return 440 when detected pitch is zero, negative, or non-finite", () => {
            tuner.audioInput.analyser = { getValue: jest.fn(() => new Float32Array(16)) };
            tuner.detectPitch = jest.fn(() => 0);
            expect(tuner.getTunerFrequency()).toBe(440);

            tuner.detectPitch = jest.fn(() => -1);
            expect(tuner.getTunerFrequency()).toBe(440);

            tuner.detectPitch = jest.fn(() => NaN);
            expect(tuner.getTunerFrequency()).toBe(440);

            tuner.detectPitch = jest.fn(() => Infinity);
            expect(tuner.getTunerFrequency()).toBe(440);
        });

        it("should return detected pitch when valid", () => {
            tuner.audioInput.analyser = { getValue: jest.fn(() => new Float32Array(16)) };
            tuner.detectPitch = jest.fn(() => 261.63);
            expect(tuner.getTunerFrequency()).toBe(261.63);
        });
    });

    describe("stopTuner", () => {
        it("should not throw when the mic is null", () => {
            tuner.audioInput.mic = null;
            tuner.audioInput.analyser = null;
            expect(() => tuner.stopTuner()).not.toThrow();
        });

        it("should call close on the mic and null it", () => {
            const mockClose = jest.fn();
            tuner.audioInput.mic = { close: mockClose };
            tuner.audioInput.analyser = null;
            tuner.stopTuner();
            expect(mockClose).toHaveBeenCalledTimes(1);
            expect(tuner.audioInput.mic).toBeNull();
        });

        it("should disconnect and dispose the analyser when both exist", () => {
            const mockDisconnect = jest.fn();
            const mockDispose = jest.fn();
            const mockClose = jest.fn();
            const analyser = { dispose: mockDispose };
            tuner.audioInput.mic = { close: mockClose, disconnect: mockDisconnect };
            tuner.audioInput.analyser = analyser;

            tuner.stopTuner();

            expect(mockDisconnect).toHaveBeenCalledWith(analyser);
            expect(mockDispose).toHaveBeenCalled();
            expect(mockClose).toHaveBeenCalled();
            expect(tuner.audioInput.analyser).toBeNull();
            expect(tuner.audioInput.mic).toBeNull();
        });

        it("should skip analyser disposal when the analyser is null", () => {
            const mockDisconnect = jest.fn();
            const mockClose = jest.fn();
            tuner.audioInput.mic = { close: mockClose, disconnect: mockDisconnect };
            tuner.audioInput.analyser = null;

            tuner.stopTuner();

            expect(mockDisconnect).not.toHaveBeenCalled();
            expect(mockClose).toHaveBeenCalled();
        });

        it("should cancel any pending tuner animation frame", () => {
            const originalCancel = global.cancelAnimationFrame;
            const mockCancel = jest.fn();
            global.cancelAnimationFrame = mockCancel;
            tuner._tunerRafId = 123;
            tuner._tunerActive = true;
            tuner.audioInput.mic = null;
            tuner.audioInput.analyser = null;
            tuner.stopTuner();
            expect(mockCancel).toHaveBeenCalledWith(123);
            expect(tuner._tunerRafId).toBeNull();
            expect(tuner._tunerActive).toBe(false);
            global.cancelAnimationFrame = originalCancel;
        });
    });
});

describe("Tuner with the real Synth", () => {
    let synthInstance;
    let tuner;
    let mockActivity;
    let tunerContainer;

    function bufferForFrequency(freq, sampleRate = 44100) {
        const buf = new Float32Array(2048);
        if (freq <= 0) return buf;
        for (let i = 0; i < 2048; i++) {
            buf[i] = Math.sin((2 * Math.PI * freq * i) / sampleRate);
        }
        return buf;
    }

    beforeEach(() => {
        synthInstance = new SynthClass();
        tuner = new Tuner();
        document.body.innerHTML = "";

        tunerContainer = document.createElement("div");
        tunerContainer.id = "tunerContainer";
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        // Create 11 SVG path segments to simulate tuner display
        for (let i = 0; i < 11; i++) {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            svg.appendChild(path);
        }
        tunerContainer.appendChild(svg);
        document.body.appendChild(tunerContainer);

        mockActivity = {
            logo: {
                synth: synthInstance,
                stopTurtle: false,
                errorMsg: jest.fn()
            },
            turtles: {
                _canvas: { width: 800, height: 600 },
                ithTurtle: () => ({
                    singer: {
                        instrumentNames: ["default"],
                        activeVoices: new Set()
                    }
                })
            }
        };
        window.ActivityContext = {
            getActivity: () => mockActivity
        };
        window.wheelnav = jest.fn();
        window.Raphael = jest.fn();
        global.wheelnav = jest.fn();
        global.Raphael = jest.fn();
        global.requestAnimationFrame = cb => setTimeout(cb, 0);
        global.cancelAnimationFrame = id => clearTimeout(id);
        global.piemenuPitches = jest.fn();
        if (!global.instruments[0]) global.instruments[0] = {};
        global.instruments[0]["electronic synth"] = new Tone.PolySynth();
        global.instrumentsSource["electronic synth"] = [0, "electronic synth"];
    });

    afterEach(() => {
        if (synthInstance) {
            tuner.stopTuner();
        }
        document.body.innerHTML = "";
        delete window.ActivityContext;
    });

    test.each([
        [0, -1],
        [440, 440.00958859237556],
        [880, 880.0214228079158]
    ])(
        "detects a %i Hz input without copying samples for each lag",
        async (frequency, expected) => {
            jest.spyOn(tuner.audioInput, "getSampleRate").mockReturnValue(48000);
            await tuner.startTuner();
            tuner.stopTuner();

            const buffer = bufferForFrequency(frequency, 48000).map(sample => sample / 2);
            const original = buffer.slice();
            const slice = jest.spyOn(Float32Array.prototype, "slice");

            expect(tuner.detectPitch(buffer)).toBe(expected);
            expect(slice).not.toHaveBeenCalled();
            expect(buffer).toEqual(original);
        }
    );

    test.each([
        [44100, 65.41],
        [48000, 65.41],
        [44100, 82.41],
        [44100, 110],
        [44100, 1046.5],
        [48000, 146.83],
        [48000, 196],
        [48000, 261.63],
        [48000, 523.25],
        [48000, 880],
        [48000, 1046.5]
    ])(
        "detects a pure tone within 0.4 cents at %i Hz sample rate: %f Hz",
        async (sampleRate, frequency) => {
            jest.spyOn(tuner.audioInput, "getSampleRate").mockReturnValue(sampleRate);
            await tuner.startTuner();
            tuner.stopTuner();

            const detected = tuner.detectPitch(bufferForFrequency(frequency, sampleRate));

            expect(detected).toBeGreaterThan(0);
            expect(Math.abs(1200 * Math.log2(detected / frequency))).toBeLessThan(0.4);
        }
    );

    test("startTuner and updatePitch in chromatic mode across all pitch and cent ranges", async () => {
        await tuner.startTuner();
        expect(tuner._tunerActive).toBe(true);

        // Test getTunerFrequency
        const freq = tuner.getTunerFrequency();
        expect(freq).toBeGreaterThan(0);

        const noteText = document.getElementById("noteText");
        const centsText = document.getElementById("centsText");
        expect(noteText).not.toBeNull();
        expect(centsText).not.toBeNull();

        const segments = tunerContainer.querySelectorAll("svg path");
        expect(segments.length).toBe(11);

        // 1. Center in-tune (440Hz -> A4, near 0 cents, center green segment lit)
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(440));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(noteText.textContent).toBe("A4");
        expect(centsText.textContent).toMatch(/\+?[0-5] cents/);
        expect(segments[5].getAttribute("fill")).toBe("#00FF00");

        // 2. Frequency sweep across various pitches (flat, sharp, silence)
        const testFreqs = [
            438, // slight flat
            432, // flat
            425, // flat
            418, // flat
            400, // deep flat
            442, // slight sharp
            448, // sharp
            455, // sharp
            462, // sharp
            480, // deep sharp
            0 // silence
        ];
        for (const f of testFreqs) {
            tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(f));
            await new Promise(resolve => setTimeout(resolve, 5));
            if (f > 0) {
                expect(noteText.textContent).toBeTruthy();
                expect(centsText.textContent).toMatch(/cents/);
                // Verify at least one segment is active/colored
                const filledSegments = Array.from(segments).filter(
                    s => s.getAttribute("fill") && s.getAttribute("fill") !== "#D3D3D3"
                );
                expect(filledSegments.length).toBeGreaterThan(0);
            }
        }
    });

    test("updatePitch keeps running when the note display is not in the page", async () => {
        await tuner.startTuner();
        document.getElementById("noteDisplayContainer").remove();

        const errors = [];
        const onError = event => {
            errors.push(event.error);
            event.preventDefault();
        };
        window.addEventListener("error", onError);
        try {
            tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(440));
            await new Promise(resolve => setTimeout(resolve, 20));
        } finally {
            window.removeEventListener("error", onError);
        }

        expect(errors).toEqual([]);
        expect(tuner._tunerActive).toBe(true);
        const segments = tunerContainer.querySelectorAll("svg path");
        expect(segments[5].getAttribute("fill")).toBe("#00FF00");
    });

    test("startTuner and updatePitch in target pitch mode with mode switching and pie menu", async () => {
        await tuner.startTuner();

        // Switch to target mode
        const targetPitchButton = document.querySelector('div[title="Target pitch"]');
        expect(targetPitchButton).not.toBeNull();
        targetPitchButton.onclick();

        const segments = tunerContainer.querySelectorAll("svg path");
        const noteText = document.getElementById("noteText");
        const centsText = document.getElementById("centsText");

        // 1 octave above (+1200 cents, >50 cents sharp -> rightmost segment deep red)
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(880));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(noteText.textContent).toBe("A5");
        expect(centsText.textContent).toContain("+1 octave");
        expect(segments[10].getAttribute("fill")).toBe("#FF0000");

        // 1 octave below (-1200 cents, >50 cents flat -> leftmost segment deep red)
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(220));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(noteText.textContent).toBe("A3");
        expect(centsText.textContent).toContain("-1 octave");
        expect(segments[0].getAttribute("fill")).toBe("#FF0000");

        // Near target sharp (+20 cents)
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(445));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(noteText.textContent).toBe("A4");
        expect(centsText.textContent).toMatch(/\+?[0-9]+ cents/);

        // Near target flat (-20 cents)
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(435));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(noteText.textContent).toBe("A4");
        expect(centsText.textContent).toMatch(/-[0-9]+ cents/);

        // Inactive / zero frequency
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(0));
        await new Promise(resolve => setTimeout(resolve, 5));

        // Switch back to chromatic mode
        await new Promise(r => setTimeout(r, 250));
        const chromaticButton = document.querySelector('div[title="Chromatic"]');
        expect(chromaticButton).not.toBeNull();
        chromaticButton.onclick();

        // Switch to target mode again and click targetNoteSelector to open pie menu
        await new Promise(r => setTimeout(r, 250));
        targetPitchButton.onclick();
        const targetNoteSelector = document.getElementById("targetNoteSelector");
        expect(targetNoteSelector).not.toBeNull();

        // Trigger hover events
        targetNoteSelector.dispatchEvent(new Event("mouseenter"));
        targetNoteSelector.dispatchEvent(new Event("mouseleave"));

        // Set up piemenuPitches mock to simulate wheels
        global.piemenuPitches = jest.fn(
            (block, solfNotes, noteNotes, solfAttrs, selSolf, selAttr) => {
                block._pitchWheel = {
                    navItems: [
                        { title: "do" },
                        { title: "re" },
                        { title: "mi" },
                        { title: "fa" },
                        { title: "sol" },
                        { title: "la" },
                        { title: "ti" }
                    ]
                };
                block._accidentalsWheel = {
                    navItems: [
                        { title: "♯" },
                        { title: "♭" },
                        { title: "𝄪" },
                        { title: "𝄫" },
                        { title: "♮" }
                    ]
                };
                block._octavesWheel = {
                    navItems: [{ title: "3" }, { title: "4" }, { title: "5" }]
                };
                block._exitWheel = {
                    navItems: [
                        {
                            navigateFunction: jest.fn()
                        }
                    ],
                    removeWheel: jest.fn()
                };
                block._pitchWheel.removeWheel = jest.fn();
                block._accidentalsWheel.removeWheel = jest.fn();
                block._octavesWheel.removeWheel = jest.fn();
            }
        );
        window.piemenuPitches = global.piemenuPitches;

        targetNoteSelector.click();
        expect(global.piemenuPitches).toHaveBeenCalled();

        // Exercise wheel navigation callbacks for all notes & accidentals
        const tempBlock = global.piemenuPitches.mock.calls[0][0];
        if (tempBlock._pitchWheel?.navItems) {
            for (const item of tempBlock._pitchWheel.navItems) {
                if (item.navigateFunction) item.navigateFunction();
            }
        }
        if (tempBlock._accidentalsWheel?.navItems) {
            for (const item of tempBlock._accidentalsWheel.navItems) {
                if (item.navigateFunction) item.navigateFunction();
            }
        }
        if (tempBlock._octavesWheel?.navItems) {
            for (const item of tempBlock._octavesWheel.navItems) {
                if (item.navigateFunction) item.navigateFunction();
            }
        }
        if (tempBlock._exitWheel?.navItems[0]?.navigateFunction) {
            tempBlock._exitWheel.navItems[0].navigateFunction();
        }

        // Exercise fallback and catch branches when frequency computation fails or throws
        const origCompute = global.computeTargetPitchFrequency;
        const navFn = tempBlock._pitchWheel.navItems[0].navigateFunction;
        expect(typeof navFn).toBe("function");

        // 1. computeTargetPitchFrequency returns NaN -> falls back to 440 Hz
        global.computeTargetPitchFrequency = jest.fn().mockReturnValue(NaN);
        navFn();
        expect(targetNoteSelector.textContent).toBe("C5");
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(440));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(segments[5].getAttribute("fill")).toBe("#00FF00");

        // 2. computeTargetPitchFrequency throws error -> falls back to 440 Hz
        global.computeTargetPitchFrequency = jest.fn().mockImplementation(() => {
            throw new Error("tuner calculation error");
        });
        navFn();
        expect(targetNoteSelector.textContent).toBe("C5");
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(440));
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(segments[5].getAttribute("fill")).toBe("#00FF00");

        global.computeTargetPitchFrequency = origCompute;

        // Test stopTuner
        tuner.stopTuner();
        expect(tuner._tunerActive).toBe(false);
        expect(tuner.audioInput.mic).toBeNull();
        expect(tuner.audioInput.analyser).toBeNull();
    });

    test("getTunerFrequency returns 440 default when analyser is null", () => {
        tuner.audioInput.analyser = null;
        expect(tuner.getTunerFrequency()).toBe(440);
    });

    test("startTuner initializes with provided initialTargetPitch and starts in target mode", async () => {
        // Do NOT mock computeTargetPitchFrequency to test real calculation for non-default octaves
        await tuner.startTuner("C6");
        await new Promise(r => setTimeout(r, 10)); // wait for rAF
        expect(tuner._tunerActive).toBe(true);

        // Should be in target pitch mode
        let modeToggle = document.getElementById("modeToggle");
        let chromaticButton = modeToggle.children[0];
        let targetPitchButton = modeToggle.children[1];
        expect(targetPitchButton.getAttribute("aria-pressed")).toBe("true");

        // Assert display results for C6
        const targetNoteSelector = document.getElementById("targetNoteSelector");
        expect(targetNoteSelector.textContent).toBe("C6");

        // Also test invalid pitch falls back
        tuner.stopTuner();
        // Clear DOM to force recreation of tuner elements
        document.body.innerHTML = "";
        let newTunerContainer = document.createElement("div");
        newTunerContainer.id = "tunerContainer";
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        for (let i = 0; i < 11; i++)
            svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "path"));
        newTunerContainer.appendChild(svg);
        document.body.appendChild(newTunerContainer);

        await tuner.startTuner("INVALID_PITCH");
        await new Promise(r => setTimeout(r, 10)); // wait for rAF

        // Should fallback to chromatic mode because invalid pitch doesn't set target mode
        modeToggle = document.getElementById("modeToggle");
        expect(modeToggle).not.toBeNull();
        chromaticButton = modeToggle.children[0];
        expect(chromaticButton.getAttribute("aria-pressed")).toBe("true");
    });

    test("tuner mode toggle buttons respond to keyboard events (Enter and Space)", async () => {
        await tuner.startTuner();
        await new Promise(r => setTimeout(r, 10)); // wait for rAF
        const modeToggle = document.getElementById("modeToggle");
        const chromaticButton = modeToggle.children[0];
        const targetPitchButton = modeToggle.children[1];

        // Initially chromatic mode is active
        expect(chromaticButton.getAttribute("aria-pressed")).toBe("true");

        // Press Space on Target Pitch button
        const spaceEvent = new KeyboardEvent("keydown", { key: " " });
        // Must mock preventDefault
        spaceEvent.preventDefault = jest.fn();
        targetPitchButton.onkeydown(spaceEvent);
        expect(targetPitchButton.getAttribute("aria-pressed")).toBe("true");
        expect(chromaticButton.getAttribute("aria-pressed")).toBe("false");
        expect(spaceEvent.preventDefault).toHaveBeenCalled();

        // Wait for debounce (200ms in source)
        await new Promise(resolve => setTimeout(resolve, 250));

        // Press Enter on Chromatic button
        const enterEvent = new KeyboardEvent("keydown", { key: "Enter" });
        enterEvent.preventDefault = jest.fn();
        chromaticButton.onkeydown(enterEvent);
        expect(chromaticButton.getAttribute("aria-pressed")).toBe("true");
        expect(targetPitchButton.getAttribute("aria-pressed")).toBe("false");
        expect(enterEvent.preventDefault).toHaveBeenCalled();

        // Wait for debounce before next keypress
        await new Promise(resolve => setTimeout(resolve, 250));

        // Press a different key, should not do anything (no preventDefault, mode stays chromatic)
        const otherEvent = new KeyboardEvent("keydown", { key: "a" });
        otherEvent.preventDefault = jest.fn();
        targetPitchButton.onkeydown(otherEvent);
        expect(chromaticButton.getAttribute("aria-pressed")).toBe("true");
        expect(otherEvent.preventDefault).not.toHaveBeenCalled();
    });

    describe("stopping while the tuner is still starting", () => {
        let OriginalUserMedia;
        let mics;
        let releaseOpen;

        beforeEach(() => {
            // Hold the microphone's open() until the test releases it, like a browser
            // waiting on the permission prompt.
            OriginalUserMedia = Tone.UserMedia;
            mics = [];
            releaseOpen = null;
            Tone.UserMedia = function () {
                const mic = new OriginalUserMedia();
                mic.open = jest.fn(
                    () =>
                        new Promise(resolve => {
                            releaseOpen = resolve;
                        })
                );
                mics.push(mic);
                return mic;
            };
        });

        afterEach(() => {
            Tone.UserMedia = OriginalUserMedia;
        });

        test("closes the microphone if stopTuner runs while it is opening", async () => {
            const starting = tuner.startTuner();
            while (!releaseOpen) {
                await new Promise(resolve => setTimeout(resolve, 0));
            }

            tuner.stopTuner();
            releaseOpen();
            await starting;

            expect(mics).toHaveLength(1);
            expect(mics[0].close).toHaveBeenCalled();
            expect(tuner.audioInput.mic).toBeNull();
            expect(tuner.audioInput.analyser).toBeNull();
            expect(tuner._tunerActive).toBe(false);
        });

        test("never opens the microphone if stopTuner runs before it gets there", async () => {
            const starting = tuner.startTuner();
            tuner.stopTuner();
            await starting;

            expect(mics).toHaveLength(0);
            expect(tuner.audioInput.mic).toBeNull();
            expect(tuner._tunerActive).toBe(false);
        });

        test("a later start still works after a stopped one", async () => {
            const first = tuner.startTuner();
            tuner.stopTuner();
            await first;

            const second = tuner.startTuner();
            while (!releaseOpen) {
                await new Promise(resolve => setTimeout(resolve, 0));
            }
            releaseOpen();
            await second;

            expect(tuner.audioInput.mic).toBe(mics[0]);
            expect(tuner._tunerActive).toBe(true);
            tuner.stopTuner();
        });
    });

    test("chromatic mode doesn't keep the text from target mode", async () => {
        await tuner.startTuner();
        tuner.displayText = "+1 octave";
        tuner.audioInput.analyser.getValue = jest.fn().mockReturnValue(bufferForFrequency(440));

        await new Promise(resolve => setTimeout(resolve, 5));

        expect(tuner.displayText).toBeNull();
        expect(document.getElementById("centsText").textContent).toMatch(/cents/);
        expect(document.getElementById("centsText").textContent).not.toBe("+1 octave");
    });

    test("detectPitch returns -1 or finite frequency on degenerate inputs without NaN", async () => {
        jest.spyOn(tuner.audioInput, "getSampleRate").mockReturnValue(44100);
        await tuner.startTuner();
        tuner.stopTuner();

        expect(tuner.detectPitch(null)).toBe(-1);
        expect(tuner.detectPitch(new Float32Array(0))).toBe(-1);
        expect(tuner.detectPitch(new Float32Array(3))).toBe(-1);

        // Flat-bottom periodic square wave produces zero-curvature troughs where
        // s0 === s1 === s2 in parabolic interpolation.
        const square = new Float32Array(2048);
        for (let i = 0; i < square.length; i++) {
            square[i] = i % 100 < 50 ? 1 : -1;
        }
        const squarePitch = tuner.detectPitch(square);
        expect(Number.isFinite(squarePitch)).toBe(true);
        expect(squarePitch).toBeGreaterThan(0);

        // Constant non-zero DC signal
        const dc = new Float32Array(2048).fill(0.5);
        const dcPitch = tuner.detectPitch(dc);
        expect(Number.isFinite(dcPitch)).toBe(true);
    });

    test("detectPitch guards invalid sampleRate and clamps filter alpha at low sampleRate", async () => {
        jest.spyOn(tuner.audioInput, "getSampleRate").mockReturnValue(0);
        await tuner.startTuner();
        tuner.stopTuner();
        expect(tuner.detectPitch(bufferForFrequency(440))).toBe(-1);

        jest.spyOn(tuner.audioInput, "getSampleRate").mockReturnValue(1000);
        await tuner.startTuner();
        tuner.stopTuner();
        const lowRatePitch = tuner.detectPitch(bufferForFrequency(100, 1000));
        expect(Number.isFinite(lowRatePitch)).toBe(true);
        expect(lowRatePitch).toBeGreaterThan(0);
    });
});

describe("TunerAudioInput", () => {
    let input;

    beforeEach(() => {
        input = new TunerAudioInput();
        Tone.start.mockClear();
    });

    afterEach(() => {
        input.close();
    });

    it("starts the audio context through Tone", async () => {
        await input.start();
        expect(Tone.start).toHaveBeenCalledTimes(1);
    });

    it("reports the audio context's sample rate", () => {
        expect(input.getSampleRate()).toBe(Tone.context.sampleRate);
    });

    it("has no waveform until the microphone is open", () => {
        expect(input.getWaveform()).toBeNull();
    });

    it("opens the microphone and connects it to an analyser", async () => {
        expect(await input.open(() => false)).toBe(true);
        expect(input.mic).toBeInstanceOf(Tone.UserMedia);
        expect(input.analyser).toBeInstanceOf(Tone.Analyser);
        expect(input.mic.connect).toHaveBeenCalledWith(input.analyser);
        expect(input.getWaveform()).toBe(input.analyser.getValue());
    });

    it("closes the microphone again if stopped while it opened", async () => {
        let mic;
        const opened = await input.open(() => {
            mic = input.mic;
            return true;
        });
        expect(opened).toBe(false);
        expect(mic.close).toHaveBeenCalled();
        expect(input.mic).toBeNull();
        expect(input.analyser).toBeNull();
    });

    it("closes the old microphone when opened again", async () => {
        await input.open(() => false);
        const first = input.mic;
        await input.open(() => false);
        expect(first.close).toHaveBeenCalled();
        expect(input.mic).not.toBe(first);
    });

    it("close disconnects and disposes of the analyser and closes the mic", async () => {
        await input.open(() => false);
        const { mic, analyser } = input;
        input.close();
        expect(mic.disconnect).toHaveBeenCalledWith(analyser);
        expect(analyser.dispose).toHaveBeenCalled();
        expect(mic.close).toHaveBeenCalled();
        expect(input.mic).toBeNull();
        expect(input.getWaveform()).toBeNull();
    });
});
