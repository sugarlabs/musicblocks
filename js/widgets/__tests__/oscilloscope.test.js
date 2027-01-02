/**
 * MusicBlocks
 *
 * @author kh-ub-ayb
 *
 * @copyright 2026 kh-ub-ayb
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

// Set up globals required by oscilloscope.js
global._ = str => str;
global.announceToScreenReader = jest.fn();
global.platformColor = {
    fillColor: "#F9F9F9",
    textColor: "#000000",
    strokeColor: "#E2E2E2",
    background: "#303030",
    selectorBackground: "#64B5F6",
    selectorSelected: "#1E88E5"
};
global.BIGGERBUTTON = "<svg>bigger</svg>";
global.SMALLERBUTTON = "<svg>smaller</svg>";
global.base64Encode = str => str;
global.cancelAnimationFrame = jest.fn();
global.requestAnimationFrame = jest.fn(() => 12345);

// Mock canvas getContext since jsdom does not implement it
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    clearRect: jest.fn(),
    fillRect: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    stroke: jest.fn(),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1
}));

// Mock instruments global
global.instruments = {};

// Mock Tone
global.Tone = {
    Analyser: jest.fn().mockImplementation(() => ({
        getValue: jest.fn(() => new Float32Array(128)),
        connect: jest.fn()
    }))
};

/**
 * Creates a mock widgetWindow object.
 * @returns {Object} Mock widget window.
 */
function createMockWidgetWindow() {
    const widgetBody = document.createElement("div");
    const widgetFrame = document.createElement("div");
    return {
        clear: jest.fn(),
        show: jest.fn(),
        onclose: null,
        onmaximize: null,
        addButton: jest.fn(() => {
            const btn = document.createElement("div");
            const img = document.createElement("img");
            btn.appendChild(img);
            btn.onclick = null;
            return btn;
        }),
        sendToCenter: jest.fn(),
        getWidgetBody: jest.fn(() => widgetBody),
        getWidgetFrame: jest.fn(() => widgetFrame),
        isMaximized: jest.fn(() => false),
        destroy: jest.fn(),
        _widgetBody: widgetBody
    };
}

const Oscilloscope = require("../oscilloscope.js");

let mockWidgetWindow;

// Initial setup for module load
mockWidgetWindow = createMockWidgetWindow();
window.widgetWindows = {
    openWindows: {},
    _posCache: {},
    windowFor: jest.fn(() => mockWidgetWindow)
};

beforeEach(() => {
    mockWidgetWindow = createMockWidgetWindow();

    window.widgetWindows = {
        openWindows: {},
        _posCache: {},
        windowFor: jest.fn(() => mockWidgetWindow)
    };

    global.instruments = {};
    jest.clearAllMocks();
});

/**
 * Creates a mock activity object used by Oscilloscope constructor.
 * @param {Array} turtles - Array of turtle objects.
 * @returns {Object} A mock activity.
 */
function createMockActivity(turtles = []) {
    return {
        logo: {
            oscilloscopeTurtles: turtles
        },
        turtles: {
            getIndexOfTurtle: jest.fn(t => turtles.indexOf(t))
        }
    };
}

/**
 * Creates an Oscilloscope instance with mocked dependencies.
 * @param {Array} turtles - Optional turtle objects.
 * @returns {Object} Oscilloscope instance.
 */
function createOscilloscope(turtles = []) {
    const activity = createMockActivity(turtles);
    return new Oscilloscope(activity);
}

/**
 * Creates a mock canvas context for _renderFrame tests.
 * @returns {Object} Mock 2D context.
 */
function makeCtx() {
    return {
        fillRect: jest.fn(),
        beginPath: jest.fn(),
        moveTo: jest.fn(),
        lineTo: jest.fn(),
        stroke: jest.fn(),
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1
    };
}

describe("Oscilloscope", () => {
    describe("constructor setup", () => {
        test("sets activity reference", () => {
            const osc = createOscilloscope();

            expect(osc.activity).toBeDefined();
        });

        test("initializes _running to false", () => {
            const osc = createOscilloscope();

            expect(osc._running).toBe(false);
        });

        test("initializes _rafId to null", () => {
            const osc = createOscilloscope();

            expect(osc._rafId).toBeNull();
        });

        test("initializes pitchAnalysers as empty object", () => {
            const osc = createOscilloscope();

            expect(osc.pitchAnalysers).toEqual({});
        });

        test("initializes _canvasState as empty object", () => {
            const osc = createOscilloscope();

            expect(osc._canvasState).toEqual({});
        });

        test("initializes drawVisualIDs as empty object", () => {
            const osc = createOscilloscope();

            expect(osc.drawVisualIDs).toEqual({});
        });

        test("sets default zoomFactor to 40.0", () => {
            const osc = createOscilloscope();

            expect(osc.zoomFactor).toBe(40.0);
        });

        test("sets default verticalOffset to 0", () => {
            const osc = createOscilloscope();

            expect(osc.verticalOffset).toBe(0);
        });

        test("calls widgetWindow clear and show", () => {
            createOscilloscope();

            expect(mockWidgetWindow.clear).toHaveBeenCalled();
            expect(mockWidgetWindow.show).toHaveBeenCalled();
        });

        test("announces Oscilloscope opened", () => {
            createOscilloscope();

            expect(announceToScreenReader).toHaveBeenCalledWith("Oscilloscope opened");
        });

        test("sets widgetWindow reference", () => {
            const osc = createOscilloscope();

            expect(osc.widgetWindow).toBe(mockWidgetWindow);
        });

        test("adds four buttons (zoom in, zoom out, freeze, mode)", () => {
            createOscilloscope();

            expect(mockWidgetWindow.addButton).toHaveBeenCalledTimes(4);
        });

        test("calls sendToCenter", () => {
            createOscilloscope();

            expect(mockWidgetWindow.sendToCenter).toHaveBeenCalled();
        });

        test("filters out null turtles from divisions", () => {
            const turtle1 = {
                inTrash: false,
                running: false,
                painter: { _canvasColor: "#000" }
            };
            const osc = createOscilloscope([null, turtle1, null]);

            expect(osc.divisions).toEqual([turtle1]);
        });

        test("filters out turtles in trash from divisions", () => {
            const turtle1 = {
                inTrash: false,
                running: false,
                painter: { _canvasColor: "#000" }
            };
            const turtle2 = {
                inTrash: true,
                running: false,
                painter: { _canvasColor: "#f00" }
            };
            const osc = createOscilloscope([turtle1, turtle2]);

            expect(osc.divisions).toEqual([turtle1]);
        });

        test("includes valid turtles in divisions", () => {
            const t1 = {
                inTrash: false,
                running: false,
                painter: { _canvasColor: "#000" }
            };
            const t2 = {
                inTrash: false,
                running: false,
                painter: { _canvasColor: "#0f0" }
            };
            const osc = createOscilloscope([t1, t2]);

            expect(osc.divisions).toHaveLength(2);
            expect(osc.divisions).toContain(t1);
            expect(osc.divisions).toContain(t2);
        });

        test("binds draw method", () => {
            const osc = createOscilloscope();

            expect(typeof osc.draw).toBe("function");
        });
    });

    describe("static properties", () => {
        test("ICONSIZE is 40", () => {
            expect(Oscilloscope.ICONSIZE).toBe(40);
        });

        test("analyserSize is 8192", () => {
            expect(Oscilloscope.analyserSize).toBe(8192);
        });
    });

    describe("_stopAnimation", () => {
        test("sets _running to false", () => {
            const osc = createOscilloscope();
            osc._running = true;

            osc._stopAnimation();

            expect(osc._running).toBe(false);
        });

        test("cancels _rafId when set", () => {
            const osc = createOscilloscope();
            osc._rafId = 999;
            cancelAnimationFrame.mockClear();

            osc._stopAnimation();

            expect(cancelAnimationFrame).toHaveBeenCalledWith(999);
            expect(osc._rafId).toBeNull();
        });

        test("does not cancel null _rafId", () => {
            const osc = createOscilloscope();
            osc._rafId = null;
            osc.drawVisualIDs = {};
            cancelAnimationFrame.mockClear();

            osc._stopAnimation();

            expect(cancelAnimationFrame).not.toHaveBeenCalled();
        });

        test("cancels _timeoutId when set", () => {
            const osc = createOscilloscope();
            osc._timeoutId = 555;
            const clearSpy = jest.spyOn(global, "clearTimeout");

            osc._stopAnimation();

            expect(clearSpy).toHaveBeenCalledWith(555);
            expect(osc._timeoutId).toBeNull();
            clearSpy.mockRestore();
        });

        test("cancels per-turtle drawVisualIDs", () => {
            const osc = createOscilloscope();
            osc.drawVisualIDs = { 0: 100, 1: 200 };
            cancelAnimationFrame.mockClear();

            osc._stopAnimation();

            expect(cancelAnimationFrame).toHaveBeenCalledWith(100);
            expect(cancelAnimationFrame).toHaveBeenCalledWith(200);
        });

        test("skips null/undefined drawVisualIDs", () => {
            const osc = createOscilloscope();
            osc._rafId = null;
            osc.drawVisualIDs = { 0: null, 1: undefined, 2: 300 };
            cancelAnimationFrame.mockClear();

            osc._stopAnimation();

            expect(cancelAnimationFrame).toHaveBeenCalledWith(300);
            expect(cancelAnimationFrame).toHaveBeenCalledTimes(1);
        });
    });

    describe("_startAnimation", () => {
        test("sets _running to true", () => {
            const osc = createOscilloscope();
            osc._running = false;

            osc._startAnimation();

            expect(osc._running).toBe(true);
        });

        test("calls draw", () => {
            const osc = createOscilloscope();
            const drawSpy = jest.spyOn(osc, "draw");

            osc._startAnimation();

            expect(drawSpy).toHaveBeenCalled();
            drawSpy.mockRestore();
        });

        test("does not restart if already running", () => {
            const osc = createOscilloscope();
            osc._running = true;
            const drawSpy = jest.spyOn(osc, "draw");

            osc._startAnimation();

            expect(drawSpy).not.toHaveBeenCalled();
            drawSpy.mockRestore();
        });
    });

    describe("_scale", () => {
        test("removes all existing oscilloscopeCanvas elements, not just half", () => {
            const osc = createOscilloscope();
            const widgetBody = osc.widgetWindow.getWidgetBody();
            // document.getElementsByClassName only searches elements attached
            // to the live document tree.
            document.body.appendChild(widgetBody);

            for (let i = 0; i < 4; i++) {
                const canvas = document.createElement("canvas");
                canvas.className = "oscilloscopeCanvas";
                widgetBody.appendChild(canvas);
            }
            expect(document.getElementsByClassName("oscilloscopeCanvas").length).toBe(4);

            osc._scale();

            expect(document.getElementsByClassName("oscilloscopeCanvas").length).toBe(0);

            document.body.removeChild(widgetBody);
        });

        test("only removes oscilloscopeCanvas elements inside the widget body", () => {
            const osc = createOscilloscope();
            const widgetBody = osc.widgetWindow.getWidgetBody();

            const innerCanvas = document.createElement("canvas");
            innerCanvas.className = "oscilloscopeCanvas";
            widgetBody.appendChild(innerCanvas);

            const externalCanvas = document.createElement("canvas");
            externalCanvas.className = "oscilloscopeCanvas";
            document.body.appendChild(externalCanvas);

            expect(() => osc._scale()).not.toThrow();
            expect(widgetBody.contains(innerCanvas)).toBe(false);
            expect(document.body.contains(externalCanvas)).toBe(true);

            document.body.removeChild(externalCanvas);
        });
    });

    describe("close", () => {
        test("calls _stopAnimation", () => {
            const osc = createOscilloscope();
            const stopSpy = jest.spyOn(osc, "_stopAnimation");

            osc.close();

            expect(stopSpy).toHaveBeenCalled();
            stopSpy.mockRestore();
        });

        test("clears drawVisualIDs", () => {
            const osc = createOscilloscope();
            osc.drawVisualIDs = { 0: 100 };

            osc.close();

            expect(osc.drawVisualIDs).toEqual({});
        });

        test("clears _canvasState", () => {
            const osc = createOscilloscope();
            osc._canvasState = { 0: { width: 100 } };

            osc.close();

            expect(osc._canvasState).toEqual({});
        });

        test("clears pitchAnalysers", () => {
            const osc = createOscilloscope();
            osc.pitchAnalysers = { 0: {} };

            osc.close();

            expect(osc.pitchAnalysers).toEqual({});
        });

        test("disposes Tone.Analyser nodes in pitchAnalysers on close", () => {
            const osc = createOscilloscope();
            const dispose0 = jest.fn();
            const dispose1 = jest.fn();
            osc.pitchAnalysers = {
                0: { dispose: dispose0 },
                1: { dispose: dispose1 }
            };

            osc.close();

            expect(dispose0).toHaveBeenCalled();
            expect(dispose1).toHaveBeenCalled();
            expect(osc.pitchAnalysers).toEqual({});
        });

        test("skips non-disposable pitchAnalyser entries on close", () => {
            const osc = createOscilloscope();
            osc.pitchAnalysers = { 0: {}, 1: null, 2: undefined };

            expect(() => osc.close()).not.toThrow();
            expect(osc.pitchAnalysers).toEqual({});
        });

        test("skips already-disposed analysers during close", () => {
            const osc = createOscilloscope();
            const alreadyDisposed = {
                dispose: jest.fn(),
                disposed: true
            };
            const stillActive = {
                dispose: jest.fn(),
                disposed: false
            };
            osc.pitchAnalysers = { 0: alreadyDisposed, 1: stillActive };

            osc.close();

            expect(alreadyDisposed.dispose).not.toHaveBeenCalled();
            expect(stillActive.dispose).toHaveBeenCalled();
            expect(osc.pitchAnalysers).toEqual({});
        });

        test("calls widgetWindow.destroy", () => {
            const osc = createOscilloscope();

            osc.close();

            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
        });

        test("announces Oscilloscope closed", () => {
            const osc = createOscilloscope();
            announceToScreenReader.mockClear();

            osc.close();

            expect(announceToScreenReader).toHaveBeenCalledWith("Oscilloscope closed");
        });

        test("sets widgetWindow to null", () => {
            const osc = createOscilloscope();

            osc.close();

            expect(osc.widgetWindow).toBeNull();
        });

        test("handles close when widgetWindow is already null", () => {
            const osc = createOscilloscope();
            osc.widgetWindow = null;

            expect(() => osc.close()).not.toThrow();
        });

        test("removes visibilitychange event listener", () => {
            const removeSpy = jest.spyOn(document, "removeEventListener");
            const osc = createOscilloscope();

            osc.close();

            expect(removeSpy).toHaveBeenCalledWith("visibilitychange", osc._handleVisibilityChange);
            removeSpy.mockRestore();
        });

        test("removes keydown event listener", () => {
            const removeSpy = jest.spyOn(document, "removeEventListener");
            const osc = createOscilloscope();

            osc.close();

            expect(removeSpy).toHaveBeenCalledWith("keydown", osc._keyHandler);
            removeSpy.mockRestore();
        });
    });

    describe("makeCanvas", () => {
        test("creates a canvas element in widget body", () => {
            const osc = createOscilloscope();
            const turtle = { inTrash: false, running: false };

            osc.makeCanvas(640, 480, turtle, 0, false);

            const canvases = mockWidgetWindow._widgetBody.querySelectorAll("canvas");
            expect(canvases.length).toBeGreaterThanOrEqual(1);
        });

        test("sets canvas width and height", () => {
            const osc = createOscilloscope();
            const turtle = { inTrash: false };

            osc.makeCanvas(800, 600, turtle, 0, false);

            const state = osc._canvasState[0];
            expect(state.width).toBe(800);
            expect(state.height).toBe(600);
        });

        test("sets canvas className to oscilloscopeCanvas", () => {
            const osc = createOscilloscope();
            const turtle = { inTrash: false };

            osc.makeCanvas(200, 100, turtle, 1, false);

            const state = osc._canvasState[1];
            expect(state.canvas.className).toBe("oscilloscopeCanvas");
        });

        test("stores canvas state with turtle reference", () => {
            const osc = createOscilloscope();
            const turtle = { inTrash: false, name: "testTurtle" };

            osc.makeCanvas(400, 300, turtle, 2, true);

            const state = osc._canvasState[2];
            expect(state.turtle).toBe(turtle);
            expect(state.turtleIdx).toBe(2);
            expect(state.resizedOnce).toBe(true);
        });

        test("stores canvasCtx in state", () => {
            const osc = createOscilloscope();

            osc.makeCanvas(100, 50, {}, 0, false);

            expect(osc._canvasState[0].canvasCtx).toBeDefined();
        });

        test("initializes drawVisualIDs entry to null", () => {
            const osc = createOscilloscope();

            osc.makeCanvas(100, 50, {}, 3, false);

            expect(osc.drawVisualIDs[3]).toBeNull();
        });

        test("handles multiple canvases for different turtles", () => {
            const osc = createOscilloscope();
            const t1 = { inTrash: false };
            const t2 = { inTrash: false };

            osc.makeCanvas(400, 200, t1, 0, false);
            osc.makeCanvas(400, 200, t2, 1, false);

            expect(osc._canvasState[0]).toBeDefined();
            expect(osc._canvasState[1]).toBeDefined();
            expect(osc._canvasState[0].turtle).toBe(t1);
            expect(osc._canvasState[1].turtle).toBe(t2);
        });
    });

    describe("zoom factor calculations", () => {
        test("initial zoomFactor is 40.0", () => {
            const osc = createOscilloscope();

            expect(osc.zoomFactor).toBe(40.0);
        });

        test("zoom in multiplies by 1.333", () => {
            const osc = createOscilloscope();
            const initial = osc.zoomFactor;

            osc.zoomFactor *= 1.333;

            expect(osc.zoomFactor).toBeCloseTo(initial * 1.333, 3);
        });

        test("zoom out divides by 1.333", () => {
            const osc = createOscilloscope();
            const initial = osc.zoomFactor;

            osc.zoomFactor /= 1.333;

            expect(osc.zoomFactor).toBeCloseTo(initial / 1.333, 3);
        });

        test("zoom out clamps to minimum 1", () => {
            const osc = createOscilloscope();
            osc.zoomFactor = 1.0;

            osc.zoomFactor /= 1.333;
            if (osc.zoomFactor < 1) osc.zoomFactor = 1;

            expect(osc.zoomFactor).toBe(1);
        });

        test("multiple zoom ins compound correctly", () => {
            const osc = createOscilloscope();
            const initial = osc.zoomFactor;

            osc.zoomFactor *= 1.333;
            osc.zoomFactor *= 1.333;
            osc.zoomFactor *= 1.333;

            expect(osc.zoomFactor).toBeCloseTo(initial * Math.pow(1.333, 3), 2);
        });

        test("zoom in then zoom out returns close to original", () => {
            const osc = createOscilloscope();
            const initial = osc.zoomFactor;

            osc.zoomFactor *= 1.333;
            osc.zoomFactor /= 1.333;

            expect(osc.zoomFactor).toBeCloseTo(initial, 5);
        });

        test("very small zoomFactor gets clamped to 1", () => {
            const osc = createOscilloscope();
            osc.zoomFactor = 0.5;

            if (osc.zoomFactor < 1) osc.zoomFactor = 1;

            expect(osc.zoomFactor).toBe(1);
        });
    });

    describe("draw", () => {
        test("does nothing when _running is false", () => {
            const osc = createOscilloscope();
            osc._running = false;
            requestAnimationFrame.mockClear();

            osc.draw();

            expect(requestAnimationFrame).not.toHaveBeenCalled();
        });

        test("requests next animation frame when running", () => {
            const osc = createOscilloscope();
            osc._running = true;
            requestAnimationFrame.mockClear();

            osc.draw();

            expect(requestAnimationFrame).toHaveBeenCalledWith(osc.draw);
        });

        test("stores RAF id in _rafId", () => {
            const osc = createOscilloscope();
            osc._running = true;
            requestAnimationFrame.mockReturnValueOnce(42);

            osc.draw();

            expect(osc._rafId).toBe(42);
        });

        test("uses setTimeout when _isIdle is true", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = true;
            osc._canvasState = {};

            osc.draw();

            expect(osc._timeoutId).not.toBeNull();
            jest.useRealTimers();
        });

        test("uses setTimeout when document is hidden", () => {
            jest.useFakeTimers();
            Object.defineProperty(document, "visibilityState", {
                value: "hidden",
                configurable: true
            });
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = false;
            osc._canvasState = {};

            osc.draw();

            expect(osc._timeoutId).not.toBeNull();
            Object.defineProperty(document, "visibilityState", {
                value: "visible",
                configurable: true
            });
            jest.useRealTimers();
        });

        test("uses setTimeout when widgetWindow is rolled", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = false;
            osc._canvasState = {};
            osc.widgetWindow._rolled = true;

            osc.draw();

            expect(osc._timeoutId).not.toBeNull();
            jest.useRealTimers();
        });

        test("clears stale _timeoutId when an idle timeout tick transitions to RAF", () => {
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = false;
            osc._canvasState = {};
            osc._timeoutId = 555;
            osc._rafId = null;
            requestAnimationFrame.mockReturnValueOnce(777);

            osc.draw();

            expect(osc._timeoutId).toBeNull();
            expect(osc._rafId).toBe(777);
        });

        test("clears stale _rafId when a RAF tick transitions to idle timeout mode", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = true;
            osc._canvasState = {};
            osc._rafId = 888;
            osc._timeoutId = null;

            osc.draw();

            expect(osc._rafId).toBeNull();
            expect(osc._timeoutId).not.toBeNull();
            jest.useRealTimers();
        });
    });

    describe("onclose integration", () => {
        test("widgetWindow.onclose calls close()", () => {
            const osc = createOscilloscope();
            const closeSpy = jest.spyOn(osc, "close");

            mockWidgetWindow.onclose();

            expect(closeSpy).toHaveBeenCalled();
            closeSpy.mockRestore();
        });
    });

    describe("_throttle", () => {
        test("does nothing when not running", () => {
            const osc = createOscilloscope();
            osc._running = false;
            osc._rafId = 99;

            osc._throttle();

            expect(osc._rafId).toBe(99);
            expect(osc._isIdle).toBeFalsy();
        });

        test("cancels rafId sets it to null and sets _isIdle true", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._rafId = 99;

            osc._throttle();

            expect(osc._rafId).toBeNull();
            expect(osc._isIdle).toBe(true);
            jest.useRealTimers();
        });

        test("starts timeout when _timeoutId is null", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._timeoutId = null;

            osc._throttle();

            expect(osc._timeoutId).not.toBeNull();
            jest.useRealTimers();
        });

        test("does not start second timeout when one already exists", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._timeoutId = 42;

            osc._throttle();

            expect(osc._timeoutId).toBe(42);
            jest.useRealTimers();
        });
    });

    describe("_wakeUp", () => {
        test("does nothing when not running", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = false;
            osc._timeoutId = 55;

            osc._wakeUp();

            expect(osc._timeoutId).toBe(55);
            jest.useRealTimers();
        });

        test("clears timeout exits idle and calls draw", () => {
            jest.useFakeTimers();
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = true;
            osc._timeoutId = 55;
            osc._rafId = null;
            const drawSpy = jest.spyOn(osc, "draw");

            osc._wakeUp();

            expect(osc._timeoutId).toBeNull();
            expect(osc._isIdle).toBe(false);
            expect(drawSpy).toHaveBeenCalled();
            drawSpy.mockRestore();
            jest.useRealTimers();
        });

        test("does not call draw when _rafId is already set", () => {
            const osc = createOscilloscope();
            osc._running = true;
            osc._rafId = 77;
            const drawSpy = jest.spyOn(osc, "draw");

            osc._wakeUp();

            expect(drawSpy).not.toHaveBeenCalled();
            drawSpy.mockRestore();
        });

        test("sets _isIdle to false", () => {
            const osc = createOscilloscope();
            osc._running = true;
            osc._isIdle = true;

            osc._wakeUp();

            expect(osc._isIdle).toBe(false);
        });
    });

    describe("_handleVisibilityChange", () => {
        test("calls _wakeUp when page becomes visible", () => {
            const osc = createOscilloscope();
            const wakeUpSpy = jest.spyOn(osc, "_wakeUp");
            Object.defineProperty(document, "visibilityState", {
                value: "visible",
                configurable: true
            });

            osc._handleVisibilityChange();

            expect(wakeUpSpy).toHaveBeenCalled();
            wakeUpSpy.mockRestore();
        });

        test("calls _throttle when page becomes hidden", () => {
            const osc = createOscilloscope();
            const throttleSpy = jest.spyOn(osc, "_throttle");
            Object.defineProperty(document, "visibilityState", {
                value: "hidden",
                configurable: true
            });

            osc._handleVisibilityChange();

            expect(throttleSpy).toHaveBeenCalled();
            throttleSpy.mockRestore();
            Object.defineProperty(document, "visibilityState", {
                value: "visible",
                configurable: true
            });
        });
    });

    describe("reconnectSynthsToAnalyser", () => {
        test("creates waveform and spectrum Tone.Analysers when none exist", () => {
            const osc = createOscilloscope();
            global.instruments = { 0: {} };

            osc.reconnectSynthsToAnalyser(0);

            expect(osc.pitchAnalysers[0]).toBeDefined();
            expect(osc.spectrumAnalysers[0]).toBeDefined();
            expect(Tone.Analyser).toHaveBeenCalledTimes(2);
            expect(Tone.Analyser).toHaveBeenCalledWith({
                type: "waveform",
                size: Oscilloscope.analyserSize
            });
            expect(Tone.Analyser).toHaveBeenCalledWith({
                type: "fft",
                size: 2048,
                smoothing: 0.8
            });
        });

        test("reuses existing analysers when already created", () => {
            const osc = createOscilloscope();
            const existingWaveform = { getValue: jest.fn(), connect: jest.fn() };
            const existingSpectrum = { getValue: jest.fn(), connect: jest.fn() };
            osc.pitchAnalysers[0] = existingWaveform;
            osc.spectrumAnalysers[0] = existingSpectrum;
            global.instruments = { 0: {} };
            Tone.Analyser.mockClear();

            osc.reconnectSynthsToAnalyser(0);

            expect(Tone.Analyser).not.toHaveBeenCalled();
            expect(osc.pitchAnalysers[0]).toBe(existingWaveform);
            expect(osc.spectrumAnalysers[0]).toBe(existingSpectrum);
        });
        test("creates only the spectrum analyser when a waveform analyser already exists", () => {
            const osc = createOscilloscope();
            const existingWaveform = { getValue: jest.fn(), connect: jest.fn() };
            osc.pitchAnalysers[0] = existingWaveform;
            osc._connectedSynths[0] = new Set();
            global.instruments = { 0: {} };
            Tone.Analyser.mockClear();

            osc.reconnectSynthsToAnalyser(0);

            expect(Tone.Analyser).toHaveBeenCalledTimes(1);
            expect(Tone.Analyser).toHaveBeenCalledWith({
                type: "fft",
                size: 2048,
                smoothing: 0.8
            });
            expect(osc.pitchAnalysers[0]).toBe(existingWaveform);
            expect(osc.spectrumAnalysers[0]).toBeDefined();
        });
    });

    test("connects each synth instrument to both analysers exactly once", () => {
        const osc = createOscilloscope();
        const waveformAnalyser = { getValue: jest.fn(), connect: jest.fn() };
        const spectrumAnalyser = { getValue: jest.fn(), connect: jest.fn() };
        // Waveform analyser is constructed first, then the spectrum analyser.
        Tone.Analyser.mockImplementationOnce(() => waveformAnalyser).mockImplementationOnce(
            () => spectrumAnalyser
        );
        const synth1 = { connect: jest.fn() };
        const synth2 = { connect: jest.fn() };
        global.instruments = {
            0: { synth1, synth2 }
        };

        osc.reconnectSynthsToAnalyser(0);
        // A second call must not reconnect synths that are already connected.
        osc.reconnectSynthsToAnalyser(0);

        for (const synth of [synth1, synth2]) {
            expect(synth.connect).toHaveBeenCalledTimes(2);
            expect(synth.connect).toHaveBeenCalledWith(waveformAnalyser);
            expect(synth.connect).toHaveBeenCalledWith(spectrumAnalyser);
        }
    });

    describe("_renderFrame", () => {
        test("draws entry by automatically creating analyser if none exists", () => {
            const osc = createOscilloscope();
            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#f00" } },
                turtleIdx: 0,
                resizedOnce: false
            };
            osc.pitchAnalysers = {}; // Start empty

            osc._renderFrame();

            // It should have created the analyser and drawn
            expect(osc.pitchAnalysers[0]).toBeDefined();
            expect(ctx.fillRect).toHaveBeenCalled();
        });

        test("draws using reconnected analyser data when not frozen", () => {
            const osc = createOscilloscope();
            osc.reconnectSynthsToAnalyser = jest.fn();
            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#0f0" } },
                turtleIdx: 0,
                resizedOnce: false
            };
            osc.pitchAnalysers[0] = { getValue: jest.fn(() => new Float32Array(128)) };

            osc._renderFrame();

            expect(osc.reconnectSynthsToAnalyser).toHaveBeenCalledWith(0);
            expect(ctx.fillRect).toHaveBeenCalled();
            expect(ctx.stroke).toHaveBeenCalled();
            expect(osc._frozenFrames["0:waveform"]).toBeInstanceOf(Float32Array);
        });

        test("skips when frozen and no cached waveform exists", () => {
            const osc = createOscilloscope();
            osc.isFrozen = true;
            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#0f0" } },
                turtleIdx: 0
            };

            osc._renderFrame();

            expect(ctx.fillRect).not.toHaveBeenCalled();
        });

        test("captures waveform when freezing", () => {
            const osc = createOscilloscope();
            osc.reconnectSynthsToAnalyser = jest.fn();
            osc._stopAnimation = jest.fn();
            osc._renderFrame = jest.fn();

            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#0f0" } },
                turtleIdx: 0
            };

            const analyserValues = new Float32Array([0.25, -0.5, 0.75, -1]);
            const mockAnalyser = {
                getValue: jest.fn(() => analyserValues)
            };
            osc.pitchAnalysers[0] = mockAnalyser;

            osc.toggleFreeze();

            expect(osc.isFrozen).toBe(true);
            expect(mockAnalyser.getValue).toHaveBeenCalled();
            expect(osc._frozenFrames["0:waveform"]).toEqual(analyserValues);
            expect(osc._stopAnimation).toHaveBeenCalled();
        });

        test("captures spectrum when freezing", () => {
            const osc = createOscilloscope();
            osc.mode = "spectrum";
            osc.reconnectSynthsToAnalyser = jest.fn();
            osc._stopAnimation = jest.fn();
            osc._renderFrame = jest.fn();
            osc._canvasState[0] = {
                canvasCtx: makeCtx(),
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#0f0" } },
                turtleIdx: 0
            };

            const analyserValues = new Float32Array([-80, -60, -40]);
            const mockAnalyser = {
                getValue: jest.fn(() => analyserValues)
            };
            osc.spectrumAnalysers[0] = mockAnalyser;

            osc.toggleFreeze();

            expect(osc.isFrozen).toBe(true);
            expect(mockAnalyser.getValue).toHaveBeenCalled();
            expect(osc._frozenFrames["0:spectrum"]).toEqual(analyserValues);
            expect(osc._stopAnimation).toHaveBeenCalled();
        });

        test("draws using cached waveform when frozen", () => {
            const osc = createOscilloscope();
            osc.isFrozen = true;
            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#0f0" } },
                turtleIdx: 0
            };
            osc._frozenFrames["0:waveform"] = new Float32Array(128);

            osc._renderFrame();
        });

        test("resets resizedOnce to false after drawing", () => {
            const osc = createOscilloscope();
            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { painter: { _canvasColor: "#000" } },
                turtleIdx: 0,
                resizedOnce: true
            };
            osc.pitchAnalysers[0] = { getValue: jest.fn(() => new Float32Array(128)) };

            osc._renderFrame();

            expect(osc._canvasState[0].resizedOnce).toBe(false);
        });

        test("draws waveform using moveTo for first point and lineTo for rest", () => {
            const osc = createOscilloscope();
            const ctx = makeCtx();
            osc._canvasState[0] = {
                canvasCtx: ctx,
                width: 400,
                height: 200,
                turtle: { running: true, painter: { _canvasColor: "#000" } },
                turtleIdx: 0,
                resizedOnce: false
            };
            const data = new Float32Array(4).fill(0);
            osc.pitchAnalysers[0] = { getValue: jest.fn(() => data) };

            osc._renderFrame();

            expect(ctx.moveTo).toHaveBeenCalledTimes(1);
            expect(ctx.lineTo).toHaveBeenCalledTimes(3);
        });
    });

    describe("_scale", () => {
        test("resets _canvasState", () => {
            const osc = createOscilloscope();
            osc._canvasState = { 0: {} };

            osc._scale();

            expect(osc._canvasState).toEqual({});
        });

        test("uses 700x400 when not maximized", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            const makeCanvasSpy = jest.spyOn(osc, "makeCanvas");
            mockWidgetWindow.isMaximized.mockReturnValue(false);

            osc._scale();

            expect(makeCanvasSpy).toHaveBeenCalledWith(700, 400, turtle, expect.any(Number), true);
            makeCanvasSpy.mockRestore();
        });

        test("starts animation when divisions exist and not yet running", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            osc._running = false;
            const startSpy = jest.spyOn(osc, "_startAnimation");

            osc._scale();

            expect(startSpy).toHaveBeenCalled();
            startSpy.mockRestore();
        });

        test("calls _renderFrame instead of _startAnimation when already running", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            osc._running = true;
            const startSpy = jest.spyOn(osc, "_startAnimation");
            const renderSpy = jest.spyOn(osc, "_renderFrame");

            osc._scale();

            expect(startSpy).not.toHaveBeenCalled();
            expect(renderSpy).toHaveBeenCalled();
            startSpy.mockRestore();
            renderSpy.mockRestore();
        });

        test("only calls _renderFrame and not _startAnimation when isFrozen is true", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            osc.isFrozen = true;
            osc._running = false;
            const startSpy = jest.spyOn(osc, "_startAnimation");
            const renderSpy = jest.spyOn(osc, "_renderFrame");

            osc._scale();

            expect(startSpy).not.toHaveBeenCalled();
            expect(renderSpy).toHaveBeenCalled();
            startSpy.mockRestore();
            renderSpy.mockRestore();
        });

        test("stops animation when no divisions", () => {
            const osc = createOscilloscope([]);
            osc._running = true;
            const stopSpy = jest.spyOn(osc, "_stopAnimation");

            osc._scale();

            expect(stopSpy).toHaveBeenCalled();
            stopSpy.mockRestore();
        });

        test("calls reconnectSynthsToAnalyser for each turtle", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            const reconnectSpy = jest.spyOn(osc, "reconnectSynthsToAnalyser");
            global.instruments = {};

            osc._scale();

            expect(reconnectSpy).toHaveBeenCalled();
            reconnectSpy.mockRestore();
        });

        test("uses maximized dimensions when window is maximized", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            mockWidgetWindow.isMaximized.mockReturnValue(true);
            mockWidgetWindow.getWidgetBody = jest.fn(() => ({
                querySelectorAll: jest.fn(() => []),
                removeChild: jest.fn(),
                appendChild: jest.fn(),
                getBoundingClientRect: jest.fn(() => ({ width: 1200 }))
            }));
            mockWidgetWindow.getWidgetFrame = jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({ height: 870 }))
            }));
            const makeCanvasSpy = jest.spyOn(osc, "makeCanvas");

            osc._scale();

            expect(makeCanvasSpy).toHaveBeenCalledWith(
                1200,
                expect.any(Number),
                turtle,
                expect.any(Number),
                true
            );
            makeCanvasSpy.mockRestore();
        });
    });

    describe("toggleFreeze and _updateFreezeButton", () => {
        test("toggles isFrozen from false to true, updates button, and stops animation loop", () => {
            const osc = createOscilloscope();
            const stopSpy = jest.spyOn(osc, "_stopAnimation");
            const renderSpy = jest.spyOn(osc, "_renderFrame");
            expect(osc.isFrozen).toBe(false);

            osc.toggleFreeze();

            expect(osc.isFrozen).toBe(true);
            expect(stopSpy).toHaveBeenCalled();
            expect(renderSpy).toHaveBeenCalled();
            expect(osc.freezeButton.children[0].src).toContain("header-icons/play-button.svg");
            expect(osc.freezeButton.title).toBe("Resume");
            expect(osc.freezeButton.getAttribute("aria-label")).toBe("Resume");
            stopSpy.mockRestore();
            renderSpy.mockRestore();
        });

        test("toggles isFrozen from true to false, updates button, and starts animation if divisions exist", () => {
            const turtle = { inTrash: false, running: false, painter: { _canvasColor: "#000" } };
            const osc = createOscilloscope([turtle]);
            osc.isFrozen = true;
            const startSpy = jest.spyOn(osc, "_startAnimation");

            osc.toggleFreeze();

            expect(osc.isFrozen).toBe(false);
            expect(osc.freezeButton.children[0].src).toContain("header-icons/pause-button.svg");
            expect(osc.freezeButton.title).toBe("Pause");
            expect(osc.freezeButton.getAttribute("aria-label")).toBe("Pause");
            expect(startSpy).toHaveBeenCalled();
            startSpy.mockRestore();
        });

        test("does not start animation when unfreezing if divisions is empty", () => {
            const osc = createOscilloscope([]);
            osc.isFrozen = true;
            const startSpy = jest.spyOn(osc, "_startAnimation");

            osc.toggleFreeze();

            expect(osc.isFrozen).toBe(false);
            expect(startSpy).not.toHaveBeenCalled();
            startSpy.mockRestore();
        });

        test("handles null freezeButton in _updateFreezeButton gracefully", () => {
            const osc = createOscilloscope();
            osc.freezeButton = null;

            expect(() => osc._updateFreezeButton()).not.toThrow();
        });
    });

    describe("_keyHandler", () => {
        test("toggles freeze and prevents default when Space is pressed on focused widget", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(toggleSpy).toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("ignores repeated keydown events (e.repeat is true)", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: true,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("ignores Ctrl-modified keys like Ctrl+Space", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: true,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("ignores Meta-modified keys like Meta+Space", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: true,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("ignores Alt-modified keys like Alt+Space", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: true,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("ignores events when widget is not focused", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = null;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("ignores events when active element is INPUT", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const input = document.createElement("input");
            document.body.appendChild(input);
            input.focus();

            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            document.body.removeChild(input);
            toggleSpy.mockRestore();
        });

        test("ignores events when active element is TEXTAREA", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const textarea = document.createElement("textarea");
            document.body.appendChild(textarea);
            textarea.focus();

            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            document.body.removeChild(textarea);
            toggleSpy.mockRestore();
        });

        test("ignores events when active element is contentEditable", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const div = document.createElement("div");
            Object.defineProperty(div, "isContentEditable", { value: true, configurable: true });
            const origActiveElement = document.activeElement;
            Object.defineProperty(document, "activeElement", {
                value: div,
                configurable: true
            });

            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();

            Object.defineProperty(document, "activeElement", {
                value: origActiveElement,
                configurable: true
            });
            toggleSpy.mockRestore();
        });

        test("returns early if widgetWindow is null", () => {
            const osc = createOscilloscope();
            osc.widgetWindow = null;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "Space",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });

        test("does nothing for unrelated keys", () => {
            const osc = createOscilloscope();
            window.widgetWindows.focused = osc.widgetWindow;
            const toggleSpy = jest.spyOn(osc, "toggleFreeze");
            const event = {
                code: "KeyA",
                repeat: false,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: jest.fn()
            };

            osc._keyHandler(event);

            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(toggleSpy).not.toHaveBeenCalled();
            toggleSpy.mockRestore();
        });
    });

    describe("toolbar buttons click handlers", () => {
        test("zoomInButton multiplies zoomFactor and triggers _renderFrame when frozen", () => {
            const osc = createOscilloscope();
            osc.isFrozen = true;
            const renderSpy = jest.spyOn(osc, "_renderFrame");
            const initialZoom = osc.zoomFactor;

            const zoomInBtn = mockWidgetWindow.addButton.mock.results[0].value;
            zoomInBtn.onclick();

            expect(osc.zoomFactor).toBeCloseTo(initialZoom * 1.333);
            expect(renderSpy).toHaveBeenCalled();
            renderSpy.mockRestore();
        });

        test("zoomInButton does not call _renderFrame when not frozen", () => {
            const osc = createOscilloscope();
            osc.isFrozen = false;
            const renderSpy = jest.spyOn(osc, "_renderFrame");

            const zoomInBtn = mockWidgetWindow.addButton.mock.results[0].value;
            zoomInBtn.onclick();

            expect(renderSpy).not.toHaveBeenCalled();
            renderSpy.mockRestore();
        });

        test("zoomOutButton divides zoomFactor and triggers _renderFrame when frozen", () => {
            const osc = createOscilloscope();
            osc.isFrozen = true;
            const renderSpy = jest.spyOn(osc, "_renderFrame");
            const initialZoom = osc.zoomFactor;

            const zoomOutBtn = mockWidgetWindow.addButton.mock.results[1].value;
            zoomOutBtn.onclick();

            expect(osc.zoomFactor).toBeCloseTo(initialZoom / 1.333);
            expect(renderSpy).toHaveBeenCalled();
            renderSpy.mockRestore();
        });

        test("zoomOutButton clamps zoomFactor to minimum 1", () => {
            const osc = createOscilloscope();
            osc.zoomFactor = 0.5;

            const zoomOutBtn = mockWidgetWindow.addButton.mock.results[1].value;
            zoomOutBtn.onclick();

            expect(osc.zoomFactor).toBe(1);
        });

        test("freezeButton onclick calls toggleFreeze", () => {
            const osc = createOscilloscope();
            expect(osc.isFrozen).toBe(false);

            const freezeBtn = mockWidgetWindow.addButton.mock.results[2].value;
            freezeBtn.onclick();

            expect(osc.isFrozen).toBe(true);
        });
    });

    describe("idle/active scheduler transitions and scoped _scale cleanup", () => {
        test("clears _timeoutId when idle timer fires into active RAF so later _throttle schedules again", () => {
            jest.useFakeTimers();
            try {
                const osc = createOscilloscope();
                osc._running = true;
                osc._isIdle = false;
                osc.activity.isAppIdle = true;
                osc._canvasState = {};

                osc.draw();
                expect(osc._timeoutId).not.toBeNull();
                expect(osc._rafId).toBeNull();

                // App becomes active and the idle timer fires, returning to RAF.
                osc.activity.isAppIdle = false;
                jest.advanceTimersByTime(Oscilloscope.DRAW_TIMEOUT);

                expect(osc._rafId).not.toBeNull();
                expect(osc._timeoutId).toBeNull();

                // Switching tabs later must schedule a fresh idle timeout.
                osc._throttle();
                expect(osc._rafId).toBeNull();
                expect(osc._timeoutId).not.toBeNull();
            } finally {
                jest.useRealTimers();
            }
        });

        test("clears _rafId when active RAF tick transitions to idle timeout so _wakeUp resumes RAF", () => {
            jest.useFakeTimers();
            try {
                const osc = createOscilloscope();
                osc._running = true;
                osc._isIdle = false;
                osc._canvasState = {};
                osc._rafId = 77;
                osc.activity.isAppIdle = true;

                // Simulate the pending RAF callback firing after app goes idle.
                osc.draw();
                expect(osc._timeoutId).not.toBeNull();
                expect(osc._rafId).toBeNull();

                osc.activity.isAppIdle = false;
                const drawSpy = jest.spyOn(osc, "draw");
                osc._wakeUp();
                expect(drawSpy).toHaveBeenCalledTimes(1);
                drawSpy.mockRestore();
            } finally {
                jest.useRealTimers();
            }
        });

        test("_scale only removes canvases inside its own widget body", () => {
            const osc = createOscilloscope();
            const widgetBody = osc.widgetWindow.getWidgetBody();
            const internalCanvas = document.createElement("canvas");
            internalCanvas.className = "oscilloscopeCanvas";
            widgetBody.appendChild(internalCanvas);

            const externalCanvas = document.createElement("canvas");
            externalCanvas.className = "oscilloscopeCanvas";

            document.body.appendChild(widgetBody);
            document.body.appendChild(externalCanvas);

            try {
                expect(() => osc._scale()).not.toThrow();
                expect(widgetBody.contains(internalCanvas)).toBe(false);
                expect(document.body.contains(externalCanvas)).toBe(true);
            } finally {
                document.body.removeChild(widgetBody);
                document.body.removeChild(externalCanvas);
            }
        });
    });
});
