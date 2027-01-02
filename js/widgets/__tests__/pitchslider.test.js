/**
 * MusicBlocks v3.6.2
 *
 * @author vyagh
 *
 * @copyright 2026 vyagh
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

global._ = msg => msg;
global.getCurrentEDO = () => 12;
global.clampNumber = require("../../utils/utils-logic.js").clampNumber;
global.announceToScreenReader = jest.fn();

const mockOscillator = {
    toDestination: jest.fn().mockReturnThis(),
    triggerRelease: jest.fn(),
    dispose: jest.fn(),
    triggerAttack: jest.fn(),
    triggerAttackRelease: jest.fn(),
    frequency: {
        linearRampToValueAtTime: jest.fn()
    }
};

global.Tone = {
    AMSynth: jest.fn().mockImplementation(() => mockOscillator),
    now: jest.fn().mockReturnValue(100)
};

const createMockElement = tagName => ({
    tagName,
    style: {},
    appendChild: jest.fn(),
    innerHTML: "",
    addEventListener: jest.fn(),
    value: "440", // Default string value for inputs
    dispatchEvent: jest.fn(),
    min: "0",
    max: "1000",
    className: ""
});

global.document = {
    createElement: jest.fn().mockImplementation(createMockElement),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
};

const createMockWidgetWindow = () => {
    const buttons = [];
    const mockWindow = {
        _toolbar: {
            appendChild: jest.fn()
        },
        takeFocus: jest.fn().mockImplementation(function () {
            if (global.window && global.window.widgetWindows) {
                global.window.widgetWindows.focused = mockWindow;
            }
        }),
        addRangeSlider: jest.fn().mockImplementation(value => ({
            addEventListener: jest.fn(),
            style: {},
            setAttribute: jest.fn(),
            value: String(value),
            min: "110",
            max: "880",
            dispatchEvent: jest.fn()
        })),
        addButton: jest.fn().mockImplementation((img, size, tip, parent) => {
            const attrs = {};
            const btn = {
                onclick: null,
                tip,
                setAttribute: jest.fn((name, value) => {
                    attrs[name] = value;
                }),
                getAttribute: jest.fn(name => attrs[name])
            };
            buttons.push(btn);
            return btn;
        }),
        getButtons: () => buttons,
        sendToCenter: jest.fn(),
        destroy: jest.fn(),
        onclose: null
    };
    return mockWindow;
};

const PitchSlider = require("../pitchslider.js");

describe("PitchSlider Widget", () => {
    let activityMock;
    let slider;

    beforeEach(() => {
        jest.clearAllMocks();

        if (!global.window) global.window = {};

        global.window.widgetWindows = {
            openWindows: {},
            focused: null,
            windowFor: jest.fn().mockImplementation(() => createMockWidgetWindow())
        };
        global.window.btoa = jest.fn(str => Buffer.from(str).toString("base64"));
        global.window.requestAnimationFrame = jest.fn(cb => cb());

        if (!global.document) global.document = {};
        global.document.activeElement = null;
        global.document.createElement = jest.fn().mockImplementation(createMockElement);
        global.document.addEventListener = jest.fn();
        global.document.removeEventListener = jest.fn();

        activityMock = {
            logo: {
                synth: {
                    inTemperament: "equal"
                }
            },
            textMsg: jest.fn(),
            refreshCanvas: jest.fn(),
            blocks: {
                palettes: {
                    dict: {
                        myPalette: { hideMenu: jest.fn() }
                    }
                },
                loadNewBlocks: jest.fn()
            }
        };

        slider = new PitchSlider();
    });

    describe("Static Properties", () => {
        test("ICONSIZE is 32", () => {
            expect(PitchSlider.ICONSIZE).toBe(32);
        });

        test("defines MIN_FREQUENCY, MAX_FREQUENCY, and DEFAULT_FREQUENCY", () => {
            expect(PitchSlider.MIN_FREQUENCY).toBe(27.5);
            expect(PitchSlider.MAX_FREQUENCY).toBe(16744.04);
            expect(PitchSlider.DEFAULT_FREQUENCY).toBe(392);
        });
    });

    describe("Frequency Normalization", () => {
        test("returns valid frequency unchanged", () => {
            expect(PitchSlider.normalizeFrequency(440)).toBe(440);
        });

        test("accepts numeric strings", () => {
            expect(PitchSlider.normalizeFrequency("440")).toBe(440);
        });

        test("uses default for invalid inputs", () => {
            expect(PitchSlider.normalizeFrequency("440Hz")).toBe(392);
            expect(PitchSlider.normalizeFrequency(0)).toBe(392);
            expect(PitchSlider.normalizeFrequency(-100)).toBe(392);
            expect(PitchSlider.normalizeFrequency(NaN)).toBe(392);
            expect(PitchSlider.normalizeFrequency(Infinity)).toBe(392);
            expect(PitchSlider.normalizeFrequency(null)).toBe(392);
            expect(PitchSlider.normalizeFrequency(true)).toBe(392);
            expect(PitchSlider.normalizeFrequency(false)).toBe(392);
            expect(PitchSlider.normalizeFrequency({})).toBe(392);
        });

        test("clamps valid positive frequencies to supported limits", () => {
            expect(PitchSlider.normalizeFrequency(20)).toBe(27.5);
            expect(PitchSlider.normalizeFrequency(20000)).toBe(16744.04);
        });
    });

    describe("Constructor", () => {
        test("initializes _delta to 0", () => {
            expect(slider._delta).toBe(0);
        });

        test("initializes empty sliders object", () => {
            expect(slider.sliders).toEqual({});
        });

        test("initializes _cellScale to 0", () => {
            expect(slider._cellScale).toBe(0);
        });

        test("initializes isActive to false", () => {
            expect(slider.isActive).toBe(false);
        });

        test("initializes activeSlider to null", () => {
            expect(slider.activeSlider).toBeNull();
        });

        test("initializes _keyHandler to null", () => {
            expect(slider._keyHandler).toBeNull();
        });
    });

    describe("Initialization (init)", () => {
        test("rerunning releases the previous controls and rebuilds from block input", () => {
            slider.frequencies = [392, 784];
            slider.init(activityMock);
            const previousWindow = slider.widgetWindow;
            const previousHandler = slider._keyHandler;
            global.window.widgetWindows.openWindows.slider = previousWindow;
            slider.sliders[0].value = "440";
            slider.sliders[0].oninput();
            slider.activeSlider = "1";

            // WidgetBlocks collects fresh block inputs before calling init again.
            slider.frequencies = [392];
            slider.init(activityMock);

            expect(previousWindow.destroy).toHaveBeenCalledTimes(1);
            expect(mockOscillator.dispose).toHaveBeenCalledTimes(2);
            expect(document.removeEventListener).toHaveBeenCalledWith(
                "keydown",
                previousHandler,
                true
            );
            expect(activityMock.logo.pitchSlider).toBe(slider);
            expect(Object.keys(slider.sliders)).toEqual(["0"]);
            expect(slider.activeSlider).toBe("0");
            expect(slider.initialFrequencies).toEqual([392]);
            expect(Number(slider.sliders[0].value)).toBe(392);
            expect(slider.widgetWindow.addRangeSlider).toHaveBeenCalledWith(
                392,
                expect.anything(),
                196,
                784,
                "pitchSlider"
            );
            slider.widgetWindow
                .getButtons()
                .find(button => button.tip === "Save")
                .onclick();
            expect(activityMock.blocks.loadNewBlocks.mock.calls[0][0][6][1]).toEqual([
                "number",
                { value: 392 }
            ]);
        });

        test("preserves newly supplied frequency when reinitializing an open slider", () => {
            slider.frequencies = [440];
            slider.init(activityMock);

            const previousWindow = slider.widgetWindow;

            global.window.widgetWindows.openWindows.slider = previousWindow;
            const oncloseSpy = jest.spyOn(previousWindow, "onclose");

            // Simulate PitchActions supplying a new frequency.
            slider.frequencies = [];
            slider.frequency = 660;

            slider.init(activityMock);

            expect(slider.frequencies).toEqual([660]);
            expect(slider.initialFrequencies).toEqual([660]);
            expect(Number(slider.sliders[0].value)).toBe(660);

            expect(oncloseSpy).toHaveBeenCalledTimes(1);
            expect(previousWindow.destroy).toHaveBeenCalledTimes(1);
            expect(activityMock.logo.pitchSlider).toBe(slider);
        });

        test("rerunning uses changed block input for Reset and Save", () => {
            slider.frequencies = [392];
            slider.init(activityMock);
            global.window.widgetWindows.openWindows.slider = slider.widgetWindow;
            slider.frequencies = [523.25];
            slider.init(activityMock);

            slider.sliders[0].value = "600";
            slider.sliders[0].oninput();
            slider.widgetWindow
                .getButtons()
                .find(button => button.tip === "Reset")
                .onclick();
            expect(slider.frequencies).toEqual([523.25]);
            slider.widgetWindow
                .getButtons()
                .find(button => button.tip === "Save")
                .onclick();
            expect(activityMock.blocks.loadNewBlocks.mock.calls[0][0][6][1]).toEqual([
                "number",
                { value: 523.25 }
            ]);
        });

        test("initializes frequencies to [392] if not set", () => {
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([392]);
        });

        test("preserves existing frequencies array", () => {
            slider.frequencies = [440, 880];
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([440, 880]);
        });

        test("uses this.frequency when frequencies array is empty and clears it", () => {
            slider.frequency = 660;
            slider.frequencies = [];
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([660]);
            expect(slider.frequency).toBeNull();
        });

        test("normalizes string frequencies to numeric values", () => {
            slider.frequencies = ["440", "880"];
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([440, 880]);
        });

        test("normalizes invalid and out-of-range frequencies", () => {
            slider.frequencies = [0, -100, 20, 500, 20000, NaN, "invalid"];
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([392, 392, 27.5, 500, 16744.04, 392, 392]);
        });

        test("clamps this.frequency when frequencies array is empty", () => {
            slider.frequency = 10;
            slider.frequencies = [];
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([27.5]);

            slider.frequency = 25000;
            slider.frequencies = [];
            slider.init(activityMock);
            expect(slider.frequencies).toEqual([16744.04]);
        });

        test("handles missing window.widgetWindows or openWindows safely", () => {
            const savedWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = {
                windowFor: jest.fn().mockImplementation(() => createMockWidgetWindow())
            };
            expect(() => slider.init(activityMock)).not.toThrow();
            global.window.widgetWindows = savedWidgetWindows;
        });

        test("does not create extra sliders for non-numeric Array.prototype properties", () => {
            Array.prototype.customProp = "custom";
            try {
                slider.frequencies = [440];
                slider.init(activityMock);
                expect(Object.keys(slider.sliders)).toEqual(["0"]);
            } finally {
                delete Array.prototype.customProp;
            }
        });

        test("creates one oscillator per frequency", () => {
            slider.frequencies = [440, 880, 220];
            slider.init(activityMock);
            expect(Tone.AMSynth).toHaveBeenCalledTimes(3);
        });

        test("routes oscillators to destination", () => {
            slider.init(activityMock);
            expect(mockOscillator.toDestination).toHaveBeenCalled();
        });

        test("sets _cellScale to 1.0", () => {
            slider.init(activityMock);
            expect(slider._cellScale).toBe(1.0);
        });

        test("registers widget window with correct parameters", () => {
            slider.init(activityMock);
            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                slider,
                "pitch slider",
                "slider",
                true
            );
        });

        test("sets isActive to true", () => {
            slider.init(activityMock);
            expect(slider.isActive).toBe(true);
        });

        test("sets activity.logo.pitchSlider reference", () => {
            slider.init(activityMock);
            expect(activityMock.logo.pitchSlider).toBe(slider);
        });

        test("registers keydown event listener", () => {
            slider.init(activityMock);
            expect(document.addEventListener).toHaveBeenCalledWith(
                "keydown",
                expect.any(Function),
                true
            );
        });

        test("shows both hints in one message, so neither replaces the other", () => {
            slider.init(activityMock);
            expect(activityMock.textMsg).toHaveBeenCalledTimes(1);
            expect(activityMock.textMsg).toHaveBeenCalledWith(
                "Use the up/down buttons or arrow keys to change pitch. " +
                    "Click the Save button to create a note block.",
                3000
            );
        });

        test("marks each slider column so CSS can fit its frequency label", () => {
            slider.frequencies = [440, 16744.04];
            slider.init(activityMock);
            const columns = slider.widgetWindow._toolbar.appendChild.mock.calls.map(([el]) => el);

            expect(columns.map(column => column.className)).toEqual([
                "pitchSliderColumn",
                "pitchSliderColumn",
                "pitchSliderBeatBar"
            ]);
        });

        test("sets activeSlider to 0 for first slider", () => {
            slider.init(activityMock);
            // Note: id comes from for...in loop so it's a string "0"
            expect(slider.activeSlider).toBe("0");
        });
    });

    describe("Multiple Sliders", () => {
        test("names equal pitches separately and announces the displayed frequency in Hz", () => {
            slider.frequencies = [440, 440];
            slider.init(activityMock);
            const first = slider.sliders[0];
            const second = slider.sliders[1];
            expect(first.setAttribute).toHaveBeenCalledWith("aria-label", "Pitch slider 1");
            expect(second.setAttribute).toHaveBeenCalledWith("aria-label", "Pitch slider 2");
            expect(first.setAttribute).toHaveBeenCalledWith("aria-valuetext", "440 Hz");

            second.value = "466.16376151809";
            second.oninput();
            expect(second.setAttribute).toHaveBeenLastCalledWith("aria-valuetext", "466.16 Hz");
            expect(slider.frequencies[1]).toBe(466.16376151809);
            expect(first.setAttribute).toHaveBeenLastCalledWith("aria-valuetext", "440 Hz");

            slider.widgetWindow.getButtons()[8].onclick();
            expect(second.setAttribute).toHaveBeenLastCalledWith("aria-valuetext", "440 Hz");
        });

        test("labels per-slider toolbar buttons and announces keyboard and reset changes", () => {
            slider.frequencies = [392, 440];
            slider.init(activityMock);

            const buttons = slider.widgetWindow.getButtons();
            expect(buttons[0].getAttribute("aria-label")).toBe("Move up, Pitch slider 1");
            expect(buttons[1].getAttribute("aria-label")).toBe("Move down, Pitch slider 1");
            expect(buttons[2].getAttribute("aria-label")).toBe("Save, Pitch slider 1");
            expect(buttons[3].getAttribute("aria-label")).toBe("Reset, Pitch slider 1");
            expect(buttons[4].getAttribute("aria-label")).toBe(
                "reference tone 392 Hz, Pitch slider 1"
            );
            expect(buttons[5].getAttribute("aria-label")).toBe("Move up, Pitch slider 2");
            expect(buttons[8].getAttribute("aria-label")).toBe("Reset, Pitch slider 2");
            expect(buttons[9].getAttribute("aria-label")).toBe(
                "reference tone 440 Hz, Pitch slider 2"
            );

            global.announceToScreenReader.mockClear();
            slider.isActive = true;
            slider.activeSlider = "1";
            global.window.widgetWindows.focused = slider.widgetWindow;
            global.document.activeElement = slider.sliders[1];

            slider.sliders[1].dispatchEvent = jest.fn(() => {
                if (typeof slider.sliders[1].oninput === "function") {
                    slider.sliders[1].oninput();
                }
            });

            const arrowUp = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            slider._keyHandler(arrowUp);
            expect(global.announceToScreenReader).toHaveBeenCalledWith("466.16 Hz", {
                interrupt: true
            });

            global.announceToScreenReader.mockClear();
            buttons[8].onclick();
            expect(global.announceToScreenReader).toHaveBeenCalledWith(
                "Pitch slider 2 reset to 440 Hz",
                { interrupt: true }
            );
        });

        test("creates separate slider for each frequency", () => {
            slider.frequencies = [440, 880];
            slider.init(activityMock);

            expect(slider.widgetWindow.addRangeSlider).toHaveBeenCalledTimes(2);
        });

        test("creates up/down/save/reset/reference buttons for each frequency", () => {
            slider.frequencies = [440, 880];
            slider.init(activityMock);

            // 5 buttons per frequency = 10 buttons total
            expect(slider.widgetWindow.addButton).toHaveBeenCalledTimes(10);
        });

        test("each slider has correct min/max range", () => {
            slider.frequencies = [440];
            slider.init(activityMock);

            // min = freq/2, max = freq*2
            expect(slider.widgetWindow.addRangeSlider).toHaveBeenCalledWith(
                440,
                expect.anything(),
                220,
                880,
                "pitchSlider"
            );
        });
    });

    describe("Cleanup (onclose)", () => {
        beforeEach(() => {
            slider.init(activityMock);
        });

        test("removes keydown event listener", () => {
            slider.widgetWindow.onclose();
            expect(document.removeEventListener).toHaveBeenCalledWith(
                "keydown",
                expect.any(Function),
                true
            );
        });

        test("releases all oscillators", () => {
            slider.widgetWindow.onclose();
            expect(mockOscillator.triggerRelease).toHaveBeenCalled();
        });

        test("disposes all oscillators", () => {
            slider.widgetWindow.onclose();
            expect(mockOscillator.dispose).toHaveBeenCalled();
        });

        test("sets isActive to false", () => {
            slider.widgetWindow.onclose();
            expect(slider.isActive).toBe(false);
        });

        test("clears activity.logo.pitchSlider reference", () => {
            slider.widgetWindow.onclose();
            expect(activityMock.logo.pitchSlider).toBeNull();
        });

        test("clears frequency property", () => {
            slider.frequency = 440;
            slider.widgetWindow.onclose();
            expect(slider.frequency).toBeNull();
        });

        test("destroys widget window", () => {
            slider.widgetWindow.onclose();
            expect(slider.widgetWindow.destroy).toHaveBeenCalled();
        });
    });

    describe("Key Handling", () => {
        let keyHandler;
        let mockSliderObj;

        beforeEach(() => {
            slider.frequencies = [440];
            slider.init(activityMock);
            keyHandler = document.addEventListener.mock.calls.find(
                call => call[0] === "keydown"
            )[1];

            mockSliderObj = {
                value: "440",
                min: "220",
                max: "880",
                dispatchEvent: jest.fn()
            };
            slider.sliders[0] = mockSliderObj;
            slider.activeSlider = 0;
            slider.isActive = true;
        });

        test("ignores events when widget is inactive", () => {
            slider.isActive = false;
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        test("ignores non-arrow keys", () => {
            const event = { key: "Enter", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            const result = keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(result).toBeUndefined();
        });

        test("ArrowUp increases frequency by semitone", () => {
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);

            const expected = 440 * Math.pow(2, 1 / 12);
            expect(parseFloat(mockSliderObj.value)).toBeCloseTo(expected, 2);
        });

        test("ArrowRight increases frequency by semitone", () => {
            const event = {
                key: "ArrowRight",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            keyHandler(event);

            const expected = 440 * Math.pow(2, 1 / 12);
            expect(parseFloat(mockSliderObj.value)).toBeCloseTo(expected, 2);
        });

        test("ArrowDown decreases frequency by semitone", () => {
            const event = {
                key: "ArrowDown",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            keyHandler(event);

            const expected = 440 / Math.pow(2, 1 / 12);
            expect(parseFloat(mockSliderObj.value)).toBeCloseTo(expected, 2);
        });

        test("ArrowLeft decreases frequency by semitone", () => {
            const event = {
                key: "ArrowLeft",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            keyHandler(event);

            const expected = 440 / Math.pow(2, 1 / 12);
            expect(parseFloat(mockSliderObj.value)).toBeCloseTo(expected, 2);
        });

        test("respects maximum frequency limit", () => {
            mockSliderObj.value = "880";
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);

            expect(parseFloat(mockSliderObj.value)).toBe(880);
        });

        test("respects minimum frequency limit", () => {
            mockSliderObj.value = "220";
            const event = {
                key: "ArrowDown",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };
            keyHandler(event);

            expect(parseFloat(mockSliderObj.value)).toBe(220);
        });

        test("dispatches input event after value change", () => {
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);

            expect(mockSliderObj.dispatchEvent).toHaveBeenCalled();
        });

        test("prevents default browser behavior for arrow keys", () => {
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.stopPropagation).toHaveBeenCalled();
        });

        test("returns false to prevent event bubbling", () => {
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            const result = keyHandler(event);

            expect(result).toBe(false);
        });

        test("uses slider 0 when activeSlider is null", () => {
            slider.activeSlider = null;
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);

            const expected = 440 * Math.pow(2, 1 / 12);
            expect(parseFloat(mockSliderObj.value)).toBeCloseTo(expected, 2);
        });

        test("ignores arrow keys when widgetWindow is not focused or focus is null", () => {
            window.widgetWindows.focused = null;
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(event.stopPropagation).not.toHaveBeenCalled();

            window.widgetWindows.focused = {}; // Different window focused
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(event.stopPropagation).not.toHaveBeenCalled();
        });

        test("ignores arrow keys when a text input, textarea, or contentEditable element is active", () => {
            const setMockActiveElement = el => {
                try {
                    Object.defineProperty(document, "activeElement", {
                        value: el,
                        configurable: true,
                        writable: true
                    });
                } catch (e) {
                    // Ignore if not supported
                }
                global.document.activeElement = el;
            };

            setMockActiveElement({ tagName: "INPUT", type: "text" });
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();

            setMockActiveElement({ tagName: "INPUT", type: "search" });
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();

            setMockActiveElement({ tagName: "TEXTAREA" });
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();

            setMockActiveElement({ tagName: "DIV", isContentEditable: true });
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            setMockActiveElement(null);
        });

        test("allows arrow keys when activeElement is a range slider input", () => {
            const setMockActiveElement = el => {
                try {
                    Object.defineProperty(document, "activeElement", {
                        value: el,
                        configurable: true,
                        writable: true
                    });
                } catch (e) {
                    // Ignore if not supported
                }
                global.document.activeElement = el;
            };

            setMockActiveElement({ tagName: "INPUT", type: "range" });
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.stopPropagation).toHaveBeenCalled();
            setMockActiveElement(null);
        });

        test("ignores arrow keys when a button or select element is active", () => {
            const setMockActiveElement = el => {
                try {
                    Object.defineProperty(document, "activeElement", {
                        value: el,
                        configurable: true,
                        writable: true
                    });
                } catch (e) {
                    // Ignore if not supported
                }
                global.document.activeElement = el;
            };

            setMockActiveElement({ tagName: "BUTTON" });
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();

            setMockActiveElement({ tagName: "SELECT" });
            keyHandler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            setMockActiveElement(null);
        });

        test("allows arrow keys when opening widget while activity.blocks.activeBlock is set", () => {
            activityMock.blocks.activeBlock = { id: "block1" };
            const event = { key: "ArrowUp", preventDefault: jest.fn(), stopPropagation: jest.fn() };
            keyHandler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.stopPropagation).toHaveBeenCalled();
            activityMock.blocks.activeBlock = null;
        });

        test("cleans up previous keydown listener if re-initialized", () => {
            const firstHandler = slider._keyHandler;
            expect(firstHandler).toBeDefined();

            global.window.widgetWindows.openWindows["slider"] = false;
            slider.init(activityMock);

            expect(document.removeEventListener).toHaveBeenCalledWith(
                "keydown",
                firstHandler,
                true
            );
        });

        test("widgetWindow.onclose cleanly removes keydown listener and nulls _keyHandler", () => {
            expect(slider._keyHandler).toBeDefined();
            slider.widgetWindow.onclose();
            expect(document.removeEventListener).toHaveBeenCalledWith(
                "keydown",
                expect.any(Function),
                true
            );
            expect(slider._keyHandler).toBeNull();
        });
    });

    describe("UI Interaction", () => {
        beforeEach(() => {
            slider.init(activityMock);
        });

        test("slider oninput triggers sound attack", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "500";
            rangeSlider.oninput();

            expect(mockOscillator.triggerAttack).toHaveBeenCalledWith(392);
        });

        test("slider oninput ramps to new frequency", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "500";
            rangeSlider.oninput();

            expect(mockOscillator.frequency.linearRampToValueAtTime).toHaveBeenCalledWith(
                500,
                100.05
            );
        });

        test("slider oninput updates frequency array", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "500";
            rangeSlider.oninput();

            expect(slider.frequencies[0]).toBe(500);
        });

        test("slider onchange releases oscillator", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.onchange();

            expect(mockOscillator.triggerRelease).toHaveBeenCalled();
        });

        test("Move Up button increases frequency by semitone", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "440";
            slider.frequencies[0] = 440;

            const upBtn = slider.widgetWindow.getButtons().find(b => b.tip === "Move up");
            upBtn.onclick();

            const expected = (392 / 2) * Math.pow(Math.pow(2, 1 / 12), 15);
            expect(parseFloat(rangeSlider.value)).toBeCloseTo(expected, 2);
        });

        test("Move Up button plays note preview", () => {
            slider.frequencies[0] = 440;
            const upBtn = slider.widgetWindow.getButtons().find(b => b.tip === "Move up");
            upBtn.onclick();

            expect(mockOscillator.triggerAttackRelease).toHaveBeenCalledWith(
                expect.any(Number),
                "4n"
            );
        });

        test("Move Down button decreases frequency by semitone", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "440";
            slider.frequencies[0] = 440;

            const downBtn = slider.widgetWindow.getButtons().find(b => b.tip === "Move down");
            downBtn.onclick();

            const expected = 440 / Math.pow(2, 1 / 12);
            expect(parseFloat(rangeSlider.value)).toBeCloseTo(expected, 2);
        });

        test("Save button passes current frequency to _save", () => {
            const saveSpy = jest.spyOn(slider, "_save");
            slider.frequencies[0] = 500;

            const saveBtn = slider.widgetWindow.getButtons().find(b => b.tip === "Save");
            saveBtn.onclick();

            expect(saveSpy).toHaveBeenCalledWith(500);
        });

        test("Reset frequency button restores initial frequency value and plays preview", () => {
            slider.frequencies = [440];
            slider.init(activityMock);

            // Change frequency via slider to 600
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "600";
            slider.frequencies[0] = 600;

            const resetBtn = slider.widgetWindow.getButtons().find(b => b.tip === "Reset");
            resetBtn.onclick();

            expect(parseFloat(rangeSlider.value)).toBe(440);
            expect(slider.frequencies[0]).toBe(440);
            expect(mockOscillator.triggerAttackRelease).toHaveBeenCalledWith(440, "4n");
        });

        test("slider registers mousedown and pointerdown event listeners", () => {
            expect(slider.sliders[0]).toBeDefined();
            expect(slider.sliders[0].addEventListener).toHaveBeenCalledWith(
                "mousedown",
                expect.any(Function)
            );
            expect(slider.sliders[0].addEventListener).toHaveBeenCalledWith(
                "pointerdown",
                expect.any(Function)
            );
        });

        test("pointerdown event sets activeSlider to slider id", () => {
            const pointerdownCall = slider.sliders[0].addEventListener.mock.calls.find(
                call => call[0] === "pointerdown"
            );
            const pointerdownHandler = pointerdownCall[1];
            slider.activeSlider = null;
            pointerdownHandler();
            expect(slider.activeSlider).toBe("0");
        });

        test("mousedown event sets activeSlider to slider id", () => {
            const mousedownCall = slider.sliders[0].addEventListener.mock.calls.find(
                call => call[0] === "mousedown"
            );
            const mousedownHandler = mousedownCall[1];
            slider.activeSlider = null;
            mousedownHandler();
            expect(slider.activeSlider).toBe("0");
        });

        test("focus event sets activeSlider to slider id", () => {
            const focusCall = slider.sliders[0].addEventListener.mock.calls.find(
                call => call[0] === "focus"
            );
            const focusHandler = focusCall[1];
            slider.activeSlider = null;
            focusHandler();
            expect(slider.activeSlider).toBe("0");
        });

        test("Reset frequency button falls back to DEFAULT_FREQUENCY when initialFrequencies is missing", () => {
            slider.init(activityMock);
            slider.initialFrequencies = null;
            const resetBtn = slider.widgetWindow.getButtons().find(b => b.tip === "Reset");
            resetBtn.onclick();
            expect(slider.frequencies[0]).toBe(PitchSlider.DEFAULT_FREQUENCY);
        });

        test("handles widgetWindow without takeFocus gracefully", () => {
            const mockWindow = createMockWidgetWindow();
            delete mockWindow.takeFocus;
            global.window.widgetWindows.windowFor = jest.fn(() => mockWindow);
            expect(() => slider.init(activityMock)).not.toThrow();

            const pointerdownHandler = slider.sliders[0].addEventListener.mock.calls.find(
                call => call[0] === "pointerdown"
            )[1];
            expect(() => pointerdownHandler()).not.toThrow();

            const mousedownHandler = slider.sliders[0].addEventListener.mock.calls.find(
                call => call[0] === "mousedown"
            )[1];
            expect(() => mousedownHandler()).not.toThrow();

            const focusHandler = slider.sliders[0].addEventListener.mock.calls.find(
                call => call[0] === "focus"
            )[1];
            expect(() => focusHandler()).not.toThrow();
        });

        test("widgetWindow.onclose handles already-cleared _keyHandler", () => {
            slider.init(activityMock);
            slider._keyHandler = null;
            expect(() => slider.widgetWindow.onclose()).not.toThrow();
        });

        test("Shift + ArrowUp keydown steps frequency up by an octave", () => {
            slider.sliders[0].value = "440";
            slider.sliders[0].min = "220";
            slider.sliders[0].max = "1760";
            slider.activeSlider = "0";

            const keydownCall = document.addEventListener.mock.calls.find(
                call => call[0] === "keydown"
            );
            const keyHandler = keydownCall[1];

            const event = {
                key: "ArrowUp",
                shiftKey: true,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };

            keyHandler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(parseFloat(slider.sliders[0].value)).toBeCloseTo(880, 1);
        });

        test("Shift + ArrowDown keydown steps frequency down by an octave", () => {
            slider.sliders[0].value = "880";
            slider.sliders[0].min = "220";
            slider.sliders[0].max = "1760";
            slider.activeSlider = "0";

            const keydownCall = document.addEventListener.mock.calls.find(
                call => call[0] === "keydown"
            );
            const keyHandler = keydownCall[1];

            const event = {
                key: "ArrowDown",
                shiftKey: true,
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };

            keyHandler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(parseFloat(slider.sliders[0].value)).toBeCloseTo(440, 1);
        });

        test("slider oninput from keyboard plays preview via triggerAttackRelease without drone", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "500";
            rangeSlider._fromKeyboard = true;
            rangeSlider.oninput();
            rangeSlider._fromKeyboard = false;

            expect(mockOscillator.triggerAttackRelease).toHaveBeenCalledWith(500, "4n");
            expect(mockOscillator.triggerAttack).not.toHaveBeenCalled();
        });

        test("arrow key navigation plays preview note without endless drone", () => {
            const rangeSlider = slider.sliders[0];
            rangeSlider.value = "440";
            slider.frequencies[0] = 440;
            slider.initialFrequencies[0] = 440;
            slider.activeSlider = "0";

            // When event is dispatched in browser, oninput runs
            rangeSlider.dispatchEvent = jest.fn(() => {
                if (typeof rangeSlider.oninput === "function") {
                    rangeSlider.oninput();
                }
            });

            const keydownCall = document.addEventListener.mock.calls.find(
                call => call[0] === "keydown"
            );
            const keyHandler = keydownCall[1];

            const event = {
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            };

            keyHandler(event);

            const expected = 440 * Math.pow(2, 1 / 12);
            const callArgs = mockOscillator.triggerAttackRelease.mock.calls[0];
            expect(callArgs[0]).toBeCloseTo(expected, 2);
            expect(callArgs[1]).toBe("4n");
            expect(mockOscillator.triggerAttack).not.toHaveBeenCalled();
        });
    });

    describe("Block Generation (_save)", () => {
        beforeEach(() => {
            slider.init(activityMock);
        });

        test("hides all palette menus", () => {
            slider._save(440);
            expect(activityMock.blocks.palettes.dict.myPalette.hideMenu).toHaveBeenCalledWith(true);
        });

        test("refreshes canvas after hiding menus", () => {
            slider._save(440);
            expect(activityMock.refreshCanvas).toHaveBeenCalled();
        });

        test("creates 8-element block stack", () => {
            slider._save(440);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            expect(stack).toHaveLength(8);
        });

        test("first block is newnote clamp block with correct connections", () => {
            slider._save(440);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            expect(stack[0][1]).toBe("newnote");
            expect(stack[0][4]).toEqual([null, 1, 4, 7]);
        });

        test("second block is divide duration block with 1/4 quarter note", () => {
            slider._save(440);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            expect(stack[1][1]).toBe("divide");
            expect(stack[1][4]).toEqual([0, 2, 3]);
            expect(stack[2][1]).toEqual(["number", { value: 1 }]);
            expect(stack[3][1]).toEqual(["number", { value: 4 }]);
        });

        test("interior flow connects vspace to hertz block with frequency", () => {
            slider._save(440);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            expect(stack[4][1]).toBe("vspace");
            expect(stack[4][4]).toEqual([0, 5]);
            expect(stack[5][1]).toBe("hertz");
            expect(stack[5][4]).toEqual([4, 6, null]);
            expect(stack[6][1]).toEqual(["number", { value: 440 }]);
            expect(stack[6][4]).toEqual([5]);
        });

        test("closing block terminates newnote clamp with hidden block", () => {
            slider._save(440);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            expect(stack[7][1]).toBe("hidden");
            expect(stack[7][4]).toEqual([0, null]);
        });

        test("uses different frequency values correctly", () => {
            slider._save(523.25);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            expect(stack[6][1]).toEqual(["number", { value: 523.25 }]);
        });

        test("increments _delta by 21 for each save", () => {
            expect(slider._delta).toBe(0);

            slider._save(440);
            expect(slider._delta).toBe(21);

            slider._save(880);
            expect(slider._delta).toBe(42);
        });

        test("positions subsequent blocks with offset", () => {
            slider._save(440);
            slider._save(880);

            const stack1 = activityMock.blocks.loadNewBlocks.mock.calls[0][0];
            const stack2 = activityMock.blocks.loadNewBlocks.mock.calls[1][0];

            // First block at 100, second at 121
            expect(stack2[0][2]).toBe(stack1[0][2] + 21);
        });

        test("block connections are properly set", () => {
            slider._save(440);
            const stack = activityMock.blocks.loadNewBlocks.mock.calls[0][0];

            // newnote: [null, divide, vspace, hidden]
            expect(stack[0][4]).toEqual([null, 1, 4, 7]);
            // divide: [newnote, num1, num4]
            expect(stack[1][4]).toEqual([0, 2, 3]);
            // number 1: [divide]
            expect(stack[2][4]).toEqual([1]);
            // number 4: [divide]
            expect(stack[3][4]).toEqual([1]);
            // vspace: [newnote, hertz]
            expect(stack[4][4]).toEqual([0, 5]);
            // hertz: [vspace, frequencyNumber, null]
            expect(stack[5][4]).toEqual([4, 6, null]);
            // frequency number: [hertz]
            expect(stack[6][4]).toEqual([5]);
            // hidden: [newnote, null]
            expect(stack[7][4]).toEqual([0, null]);
        });
    });

    describe("Frequency Stepping (_stepFrequency)", () => {
        const semitone = Math.pow(2, 1 / 12);

        test("steps up by semitone steps", () => {
            const result = slider._stepFrequency(440, 1, semitone, 220, 880);
            expect(result).toBeCloseTo(220 * Math.pow(semitone, 13), 2);
        });

        test("steps down by semitone steps", () => {
            const result = slider._stepFrequency(440, -1, semitone, 220, 880);
            expect(result).toBeCloseTo(220 * Math.pow(semitone, 11), 2);
        });

        test("clamps upper bound to max", () => {
            const result = slider._stepFrequency(870, 1, semitone, 220, 880);
            expect(result).toBe(880);
        });

        test("clamps lower bound to min", () => {
            const result = slider._stepFrequency(225, -1, semitone, 220, 880);
            expect(result).toBe(220);
        });

        test("parses numeric string inputs correctly", () => {
            const result = slider._stepFrequency("440", 1, semitone, 220, 880);
            expect(result).toBeCloseTo(220 * Math.pow(semitone, 13), 2);
        });

        test("preserves fractional starting frequencies when initializing the slider", () => {
            slider.frequencies = [466.16];
            slider.init(activityMock);

            expect(slider.initialFrequencies).toEqual([466.16]);
            expect(slider.widgetWindow.addRangeSlider).toHaveBeenCalledWith(
                466.16,
                expect.anything(),
                233.08,
                932.32,
                "pitchSlider"
            );
        });

        test.each([
            [27.5, 27.5, 55],
            [40, 27.5, 80],
            [440, 220, 880],
            [10000, 5000, 16744.04],
            [16744.04, 8372.02, 16744.04]
        ])("keeps the range of a %d Hz slider within supported limits", (frequency, min, max) => {
            slider.frequencies = [frequency];
            slider.init(activityMock);

            expect(slider.widgetWindow.addRangeSlider).toHaveBeenCalledWith(
                frequency,
                expect.anything(),
                min,
                max,
                "pitchSlider"
            );
        });

        test("Move Up stays in tune when the lower limit is capped", () => {
            slider.frequencies = [40];
            slider.init(activityMock);
            slider.widgetWindow
                .getButtons()
                .find(button => button.tip === "Move up")
                .onclick();

            expect(slider.frequencies[0]).toBeCloseTo(40 * semitone, 5);
        });

        test("steps to the next note when the current value is between two notes", () => {
            // Counting from 20 Hz, 27.5 Hz lies between steps 5 and 6.
            const up = slider._stepFrequency(27.5, 1, semitone, 27.5, 80, 20);
            expect(up).toBeCloseTo(20 * Math.pow(semitone, 6), 5);

            // Counting from 5500 Hz, 16744.04 Hz lies between steps 19 and 20.
            const down = slider._stepFrequency(16744.04, -1, semitone, 5500, 16744.04, 5500);
            expect(down).toBeCloseTo(5500 * Math.pow(semitone, 19), 5);
        });

        test("treats a value just off a note as that note", () => {
            // 440 Hz is slightly below step 14 when counting from 196 Hz.
            expect(slider._stepFrequency(440, 1, semitone, 196, 784)).toBeCloseTo(
                196 * Math.pow(semitone, 15),
                5
            );
            expect(slider._stepFrequency(440, -1, semitone, 196, 784)).toBeCloseTo(
                196 * Math.pow(semitone, 13),
                5
            );
        });

        test("steps by exactly one note across the whole range", () => {
            for (let step = 0; step < 24; step++) {
                const note = 220 * Math.pow(semitone, step);
                const next = 220 * Math.pow(semitone, step + 1);
                expect(slider._stepFrequency(note, 1, semitone, 220, 880)).toBeCloseTo(next, 5);
                expect(slider._stepFrequency(next, -1, semitone, 220, 880)).toBeCloseTo(note, 5);
            }
        });

        test("ArrowUp stays in tune when the lower limit is capped", () => {
            slider.frequencies = [40];
            slider.init(activityMock);
            const rangeSlider = slider.sliders[0];
            rangeSlider.min = "27.5";
            rangeSlider.max = "80";
            global.window.widgetWindows.focused = slider.widgetWindow;
            slider._keyHandler({
                key: "ArrowUp",
                preventDefault: jest.fn(),
                stopPropagation: jest.fn()
            });

            expect(Number(rangeSlider.value)).toBeCloseTo(40 * semitone, 5);
        });
    });

    describe("Reference Tone & Beat Rate Mode", () => {
        let origToneSynth;
        let createdSynths;

        beforeEach(() => {
            origToneSynth = global.Tone.Synth;
            createdSynths = [];
            global.Tone.Synth = jest.fn(() => {
                const synth = {
                    toDestination: jest.fn(() => synth),
                    triggerAttack: jest.fn(),
                    triggerRelease: jest.fn(),
                    dispose: jest.fn(),
                    frequency: {
                        linearRampToValueAtTime: jest.fn(),
                        setValueAtTime: jest.fn(),
                        value: 440
                    }
                };
                createdSynths.push(synth);
                return synth;
            });
            slider.frequency = 440;
            slider.init(activityMock);
        });

        afterEach(() => {
            global.Tone.Synth = origToneSynth;
        });

        test("computeBeatRate returns abs(f2 - f1) and handles invalid inputs", () => {
            expect(PitchSlider.computeBeatRate(440, 442)).toBe(2);
            expect(PitchSlider.computeBeatRate(442, 440)).toBe(2);
            expect(PitchSlider.computeBeatRate(440, 440)).toBe(0);
            expect(PitchSlider.computeBeatRate(NaN, 440)).toBe(0);
            expect(PitchSlider.computeBeatRate(440, Infinity)).toBe(0);
            expect(PitchSlider.computeBeatRate(null, undefined)).toBe(0);
        });

        test("toggling reference mode starts two sine synths, updates button tooltip, and updates beat rate live", () => {
            const amSynth = global.Tone.AMSynth.mock.results[0].value;
            const refBtn = slider._refButtons["0"];
            expect(refBtn.tip).toBe("reference tone 440 Hz");

            refBtn.onclick();
            expect(amSynth.triggerRelease).toHaveBeenCalledTimes(1);
            expect(slider.isReferencePlaying).toBe(true);
            expect(slider.referenceFrequency).toBe(440);
            expect(refBtn.tip).toBe("pause reference tone");
            expect(createdSynths.length).toBe(2);
            expect(createdSynths[0].triggerAttack).toHaveBeenCalledWith(440);
            expect(createdSynths[1].triggerAttack).toHaveBeenCalledWith(440);
            expect(slider._beatStatusLabel.textContent).toContain("Ref: 440 Hz | Beat: 0 Hz");

            amSynth.triggerAttack.mockClear();
            amSynth.triggerAttackRelease.mockClear();

            // Slider input updates the live sine tone and suppresses legacy AMSynth preview
            slider.sliders[0].value = 442;
            slider.sliders[0].oninput();
            expect(createdSynths[1].frequency.linearRampToValueAtTime).toHaveBeenCalledWith(
                442,
                expect.any(Number)
            );
            expect(slider._beatStatusLabel.textContent).toContain("Ref: 440 Hz | Beat: 2 Hz");
            expect(amSynth.triggerAttack).not.toHaveBeenCalled();
            expect(amSynth.triggerAttackRelease).not.toHaveBeenCalled();

            // Keyboard input, Move up/down, and Reset also suppress AMSynth preview while active
            slider.sliders[0]._fromKeyboard = true;
            slider.sliders[0].oninput();
            slider.sliders[0]._fromKeyboard = false;
            const buttons = slider.widgetWindow.getButtons();
            buttons.find(b => b.tip === "Move up").onclick();
            buttons.find(b => b.tip === "Move down").onclick();
            buttons.find(b => b.tip === "Reset").onclick();
            expect(amSynth.triggerAttackRelease).not.toHaveBeenCalled();

            // Toggling off disposes both sine oscillators, restores tooltip, and restores normal AMSynth preview
            refBtn.onclick();
            expect(slider.isReferencePlaying).toBe(false);
            expect(refBtn.tip).toBe("reference tone 440 Hz");
            expect(createdSynths[0].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[0].dispose).toHaveBeenCalled();
            expect(createdSynths[1].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[1].dispose).toHaveBeenCalled();

            slider.sliders[0].oninput();
            expect(amSynth.triggerAttack).toHaveBeenCalledTimes(1);
        });

        test("switching focus to another slider refreshes the live sine tone and beat display", () => {
            const twoSlider = new PitchSlider();
            twoSlider.frequencies = [440, 442];
            twoSlider.init(activityMock);

            twoSlider._toggleReferenceMode();
            expect(twoSlider._beatStatusLabel.textContent).toContain("Ref: 440 Hz | Beat: 0 Hz");

            const focusCall = twoSlider.sliders[1].addEventListener.mock.calls.find(
                call => call[0] === "focus"
            );
            focusCall[1]();
            expect(twoSlider.activeSlider).toBe("1");
            expect(createdSynths[1].frequency.linearRampToValueAtTime).toHaveBeenLastCalledWith(
                442,
                expect.any(Number)
            );
            expect(twoSlider._beatStatusLabel.textContent).toContain("Ref: 440 Hz | Beat: 2 Hz");

            twoSlider.widgetWindow.onclose();
        });

        test("clicking Move up on a second slider selects it and updates live tone and beat display", () => {
            const twoSlider = new PitchSlider();
            twoSlider.frequencies = [440, 442];
            twoSlider.init(activityMock);

            twoSlider._refButtons["0"].onclick();
            expect(twoSlider.activeSlider).toBe("0");

            const buttons = twoSlider.widgetWindow.getButtons();
            const moveUpButtons = buttons.filter(b => b.tip === "Move up");
            moveUpButtons[1].onclick();

            expect(twoSlider.activeSlider).toBe("1");
            expect(createdSynths[1].frequency.linearRampToValueAtTime).toHaveBeenLastCalledWith(
                twoSlider.frequencies[1],
                expect.any(Number)
            );
            expect(twoSlider._beatStatusLabel.textContent).toContain("Ref: 440 Hz | Beat:");

            twoSlider.widgetWindow.onclose();
        });

        test("ignores invalid or non-positive reference frequencies", () => {
            slider.frequencies[0] = 0;
            slider._toggleReferenceMode();
            expect(slider.isReferencePlaying).toBe(false);
            expect(createdSynths.length).toBe(0);

            slider.frequencies[0] = NaN;
            slider._toggleReferenceMode();
            expect(slider.isReferencePlaying).toBe(false);
            expect(createdSynths.length).toBe(0);
        });

        test("falls back to distinct Tone.AMSynth voices when Tone.Synth is unavailable", () => {
            const origAMSynth = global.Tone.AMSynth;
            const fallbackSynths = [];
            global.Tone.Synth = undefined;
            global.Tone.AMSynth = jest.fn(() => {
                const synth = {
                    toDestination: jest.fn(() => synth),
                    triggerAttack: jest.fn(),
                    triggerRelease: jest.fn(),
                    dispose: jest.fn(),
                    frequency: {
                        linearRampToValueAtTime: jest.fn(),
                        setValueAtTime: jest.fn(),
                        value: 440
                    }
                };
                fallbackSynths.push(synth);
                return synth;
            });

            try {
                slider._toggleReferenceMode();
                expect(slider.isReferencePlaying).toBe(true);
                expect(fallbackSynths).toHaveLength(2);
                expect(slider._refSineOsc).toBe(fallbackSynths[0]);
                expect(slider._liveSineOsc).toBe(fallbackSynths[1]);
                expect(slider._refSineOsc).not.toBe(slider._liveSineOsc);

                slider.sliders[0].value = 442;
                slider.sliders[0].oninput();
                expect(fallbackSynths[1].frequency.linearRampToValueAtTime).toHaveBeenCalledWith(
                    442,
                    expect.any(Number)
                );
                expect(fallbackSynths[0].frequency.linearRampToValueAtTime).not.toHaveBeenCalled();

                slider._toggleReferenceMode();
                expect(fallbackSynths[0].dispose).toHaveBeenCalled();
                expect(fallbackSynths[1].dispose).toHaveBeenCalled();
            } finally {
                global.Tone.AMSynth = origAMSynth;
            }
        });

        test("onclose and re-init dispose active reference sine oscillators", () => {
            slider._toggleReferenceMode();
            expect(slider.isReferencePlaying).toBe(true);
            slider.widgetWindow.onclose();
            expect(slider.isReferencePlaying).toBe(false);
            expect(createdSynths[0].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[0].dispose).toHaveBeenCalled();
            expect(createdSynths[1].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[1].dispose).toHaveBeenCalled();

            slider.frequency = 440;
            slider.init(activityMock);
            slider._toggleReferenceMode();
            expect(slider.isReferencePlaying).toBe(true);
            slider.init(activityMock);
            expect(slider.isReferencePlaying).toBe(false);
            expect(createdSynths[2].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[2].dispose).toHaveBeenCalled();
            expect(createdSynths[3].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[3].dispose).toHaveBeenCalled();
        });

        test("updates DOM icon and ARIA attributes on reference button play/pause", () => {
            const attrs = {};
            const btn = {
                setAttribute: jest.fn((k, v) => {
                    attrs[k] = v;
                }),
                getAttribute: k => attrs[k],
                replaceChildren: jest.fn((...nodes) => {
                    btn._children = nodes;
                })
            };
            slider._refButtons["0"] = btn;

            slider._toggleReferenceMode();
            expect(btn.getAttribute("aria-pressed")).toBe("true");
            expect(btn.getAttribute("aria-label")).toBe("pause reference tone, Pitch slider 1");
            expect(btn.replaceChildren).toHaveBeenCalled();
            const pauseImg = btn._children.find(n => n.src !== undefined);
            expect(pauseImg.src).toContain("header-icons/pause-button.svg");

            slider._toggleReferenceMode();
            expect(btn.getAttribute("aria-pressed")).toBe("false");
            expect(btn.getAttribute("aria-label")).toBe("reference tone 440 Hz, Pitch slider 1");
            const playImg = btn._children.find(n => n.src !== undefined);
            expect(playImg.src).toContain("header-icons/play-button.svg");
        });

        test("cleans up first synth and state when second synth construction throws", () => {
            let count = 0;
            global.Tone.Synth = jest.fn(() => {
                count++;
                if (count === 2) {
                    throw new Error("synth init failed");
                }
                const synth = {
                    toDestination: jest.fn(() => synth),
                    triggerAttack: jest.fn(),
                    triggerRelease: jest.fn(),
                    dispose: jest.fn(),
                    frequency: { linearRampToValueAtTime: jest.fn() }
                };
                createdSynths.push(synth);
                return synth;
            });

            expect(() => slider._toggleReferenceMode()).toThrow("synth init failed");
            expect(createdSynths).toHaveLength(1);
            expect(createdSynths[0].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[0].dispose).toHaveBeenCalled();
            expect(slider.isReferencePlaying).toBe(false);
            expect(slider.referenceFrequency).toBeNull();
        });

        test("continues disposing second synth if first synth dispose throws", () => {
            slider._toggleReferenceMode();
            createdSynths[0].dispose.mockImplementation(() => {
                throw new Error("dispose failed");
            });

            slider._toggleReferenceMode();
            expect(createdSynths[1].triggerRelease).toHaveBeenCalled();
            expect(createdSynths[1].dispose).toHaveBeenCalled();
            expect(slider.isReferencePlaying).toBe(false);
            expect(slider.referenceFrequency).toBeNull();

            slider._toggleReferenceMode();
            expect(slider.isReferencePlaying).toBe(true);
            expect(createdSynths).toHaveLength(4);
        });
    });
});
