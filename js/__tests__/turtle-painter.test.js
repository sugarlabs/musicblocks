/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

const Painter = require("../turtle-painter");
global.WRAP = true;
global.NANERRORMSG = "Not a number";
global.clampNumber = require("../utils/utils-logic.js").clampNumber;

// Mock external color and translation functions
global.getcolor = jest.fn(() => [50, 100, "rgba(255,0,49,1)"]);
global.getMunsellColor = jest.fn(() => "rgba(128,64,32,1)");
global.hex2rgb = jest.fn(hex => "rgba(255,0,49,1)");
global._ = jest.fn(x => x);
global.STROKECOLORS = { at: jest.fn(() => "red") };
global.FILLCOLORS = { at: jest.fn(() => "blue") };
global.TURTLESVG = "fill_color stroke_color";
global.base64Encode = jest.fn(str => str);

if (typeof window !== "undefined") {
    window.btoa = jest.fn(str => str);
} else {
    global.window = { btoa: jest.fn(str => str) };
}

const createMockTurtle = () => {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.rect = jest.fn();
    ctx.drawImage = jest.fn();
    ctx.getImageData = jest.fn(() => ({ data: [] }));
    ctx.putImageData = jest.fn();
    ctx.beginPath = jest.fn();
    ctx.moveTo = jest.fn();
    ctx.lineTo = jest.fn();
    ctx.stroke = jest.fn();
    ctx.closePath = jest.fn();
    ctx.arc = jest.fn();
    ctx.fill = jest.fn();
    ctx.clearRect = jest.fn();
    ctx.canvas = { width: 800, height: 600 };

    return {
        turtles: {
            screenX2turtleX: jest.fn(x => x),
            screenY2turtleY: jest.fn(y => y),
            turtleX2screenX: jest.fn(x => x),
            turtleY2screenY: jest.fn(y => y),
            scale: 1,
            activity: { refreshCanvas: jest.fn(), errorMsg: jest.fn() },
            getIndexOfTurtle: jest.fn(() => 2),
            getTurtleCount: jest.fn(() => 0),
            getTurtle: jest.fn()
        },
        activity: {
            refreshCanvas: jest.fn(),
            errorMsg: jest.fn(),
            gifAnimator: {},
            artworkRevision: 0
        },
        canvas: { width: 800, height: 600 },
        container: { x: 0, y: 0, rotation: 0 },
        x: 0,
        y: 0,
        ctx: ctx,
        _bitmap: null,
        penstrokes: { image: null },
        orientation: 0,
        updateCache: jest.fn(),
        blinking: jest.fn().mockReturnValue(false),
        rename: jest.fn(),
        doTurtleShell: jest.fn(),
        skinChanged: false,
        name: "start",
        media: [],
        imageContainer: { removeChild: jest.fn() }
    };
};

function setupRafMock(async = false) {
    if (async) {
        let _rafCb;
        jest.spyOn(window, "requestAnimationFrame").mockImplementation(cb => {
            _rafCb = cb;
            return 123;
        });
        return {
            flush() {
                if (_rafCb) _rafCb();
                _rafCb = null;
            }
        };
    }
    jest.spyOn(window, "requestAnimationFrame").mockImplementation(cb => cb());
}

function teardownRafMock() {
    window.requestAnimationFrame.mockRestore();
}

describe("Painter Class", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    describe("Constructor", () => {
        test("should initialize with default values", () => {
            expect(painter._color).toBe(0);
            expect(painter._stroke).toBe(5);
            expect(painter._penDown).toBe(true);
        });

        test("keeps Painter state isolated between turtles", () => {
            const secondPainter = new Painter(createMockTurtle());

            painter.color = 75;
            painter.penState = false;

            expect(secondPainter.color).toBe(0);
            expect(secondPainter.penState).toBe(true);
        });

        test("reset() resets control points and closes open SVG path without wiping accumulated SVG output or pen styling", () => {
            painter.cp1x = 10;
            painter.cp1y = 20;
            painter.cp2x = 30;
            painter.cp2y = 40;
            painter._svgPath = "M 0 0 ";
            painter._svgOutput = '<path d="M 0 0 ';
            painter.color = 75;
            painter.stroke = 12;
            painter.wrap = true;
            painter._wrapStack = [null, false];

            painter.reset();

            expect(painter.cp1x).toBe(0);
            expect(painter.cp1y).toBe(100);
            expect(painter.cp2x).toBe(100);
            expect(painter.cp2y).toBe(100);
            expect(painter._svgPath).toBe(false);
            expect(painter._svgOutput).toContain('<path d="M 0 0 ');
            expect(painter.color).toBe(75);
            expect(painter.stroke).toBe(12);
            expect(painter.wrap).toBeNull();
            expect(painter._wrapStack).toEqual([]);
        });

        test("should initialize value to DEFAULTVALUE (50)", () => {
            expect(painter._value).toBe(50);
        });

        test("should initialize chroma to DEFAULTCHROMA (100)", () => {
            expect(painter._chroma).toBe(100);
        });

        test("should initialize font to sans-serif", () => {
            expect(painter._font).toBe("sans-serif");
        });

        test("should initialize canvas color and alpha", () => {
            // Hex, not rgba: _processColor() converts _canvasColor on every
            // stroke, so storing a pre-converted rgba string here made the
            // default pen color come out black.
            expect(painter._canvasColor).toBe("#ff0031");
            expect(painter._canvasAlpha).toBe(1.0);
        });

        test("should initialize fill and hollow states to false", () => {
            expect(painter._fillState).toBe(false);
            expect(painter._hollowState).toBe(false);
        });

        test("should initialize bezier control points", () => {
            expect(painter.cp1x).toBe(0);
            expect(painter.cp1y).toBe(100);
            expect(painter.cp2x).toBe(100);
            expect(painter.cp2y).toBe(100);
        });
    });

    describe("Setters and Getters", () => {
        test("should set and get color", () => {
            painter.color = 10;
            expect(painter.color).toBe(10);
        });

        test("should set and get stroke", () => {
            painter.stroke = 8;
            expect(painter.stroke).toBe(8);
        });

        test("should set and get value", () => {
            painter.value = 75;
            expect(painter.value).toBe(75);
        });

        test("should set and get chroma", () => {
            painter.chroma = 50;
            expect(painter.chroma).toBe(50);
        });

        test("should get font", () => {
            expect(painter.font).toBe("sans-serif");
        });

        test("should set and get canvasColor", () => {
            painter.canvasColor = "rgba(0,255,0,1)";
            expect(painter.canvasColor).toBe("rgba(0,255,0,1)");
        });

        test("should set and get canvasAlpha", () => {
            painter.canvasAlpha = 0.5;
            expect(painter.canvasAlpha).toBe(0.5);
        });

        test("should set and get penState", () => {
            painter.penState = false;
            expect(painter.penState).toBe(false);
            painter.penState = true;
            expect(painter.penState).toBe(true);
        });

        test("should set and get svgOutput", () => {
            painter.svgOutput = "<svg>test</svg>";
            expect(painter.svgOutput).toBe("<svg>test</svg>");
        });
    });

    describe("Actions", () => {
        test("should move forward", () => {
            painter.doForward(10);
            expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
            expect(mockTurtle.x).toBe(0);
            expect(mockTurtle.y).toBe(10);
            expect(mockTurtle.container.x).toBe(0);
            expect(mockTurtle.container.y).toBe(10);
            expect(mockTurtle.ctx.lineTo).toHaveBeenCalledWith(0, 10);
        });

        test("should turn right", () => {
            painter.doRight(90);
            expect(mockTurtle.orientation).toBe(90);
        });
    });

    describe("_scheduleCanvasUpdate", () => {
        test("should return early if update already scheduled", () => {
            painter._pendingCanvasUpdate = true;
            const refreshSpy = jest.spyOn(painter.activity, "refreshCanvas");
            painter._scheduleCanvasUpdate();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(window.requestAnimationFrame).not.toHaveBeenCalled();
        });

        test("should advance the artwork revision on every update request", () => {
            painter._scheduleCanvasUpdate();
            expect(painter.activity.artworkRevision).toBe(1);

            painter._scheduleCanvasUpdate();
            expect(painter.activity.artworkRevision).toBe(2);
        });

        test("should advance the artwork revision even when an update is already scheduled", () => {
            painter._pendingCanvasUpdate = true;

            painter._scheduleCanvasUpdate();

            expect(painter.activity.artworkRevision).toBe(1);
            expect(window.requestAnimationFrame).not.toHaveBeenCalled();
        });

        test("should schedule canvas update and transition state correctly", () => {
            const raf = setupRafMock(true);
            const refreshSpy = jest.spyOn(painter.activity, "refreshCanvas");

            painter._scheduleCanvasUpdate();

            expect(window.requestAnimationFrame).toHaveBeenCalled();
            expect(painter._pendingCanvasUpdate).toBe(true);
            expect(painter._rafId).toBe(123);
            expect(refreshSpy).not.toHaveBeenCalled();

            raf.flush();

            expect(painter._pendingCanvasUpdate).toBe(false);
            expect(painter._rafId).toBeNull();
            expect(refreshSpy).toHaveBeenCalled();
        });
    });
});

describe("Pen operations", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("doSetPensize should update stroke and lineWidth", () => {
        painter.doSetPensize(10);
        expect(painter.stroke).toBe(10);
        expect(mockTurtle.ctx.lineWidth).toBe(10);
    });

    test.each([0, -5])("doSetPensize rejects %s and keeps the current size", size => {
        painter.doSetPensize(20);
        painter.doSetPensize(size);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(
            "Pen size must be greater than 0."
        );
        expect(painter.stroke).toBe(20);
        expect(mockTurtle.ctx.lineWidth).toBe(20);
    });

    test.each([NaN, Infinity, "abc"])("doSetPensize rejects the non-number %s", size => {
        painter.doSetPensize(20);
        painter.doSetPensize(size);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
        expect(painter.stroke).toBe(20);
    });

    test("doSetPensize accepts a fractional size", () => {
        painter.doSetPensize(0.5);
        expect(painter.stroke).toBe(0.5);
        expect(mockTurtle.turtles.activity.errorMsg).not.toHaveBeenCalled();
    });

    test("doSetPensize should handle large values", () => {
        painter.doSetPensize(100);
        expect(painter.stroke).toBe(100);
        expect(mockTurtle.ctx.lineWidth).toBe(100);
    });

    test("doSetColor should set color and call getcolor", () => {
        painter.doSetColor(50);
        expect(painter.color).toBe(50);
        expect(getcolor).toHaveBeenCalledWith(50);
    });

    test("doSetColor should update value, chroma, and canvas color from getcolor results", () => {
        getcolor.mockReturnValue([75, 80, "rgba(100,200,50,1)"]);
        painter.doSetColor(30);
        expect(painter.value).toBe(75);
        expect(painter.chroma).toBe(80);
    });

    test("doSetChroma should update chroma and call getMunsellColor", () => {
        painter.doSetChroma(75);
        expect(painter.chroma).toBe(75);
        expect(getMunsellColor).toHaveBeenCalledWith(painter.color, painter.value, 75);
    });

    test("doSetValue should update value and call getMunsellColor", () => {
        painter.doSetValue(30);
        expect(painter.value).toBe(30);
        expect(getMunsellColor).toHaveBeenCalledWith(painter.color, 30, painter.chroma);
    });

    test("doSetHue should update color and call getMunsellColor", () => {
        painter.doSetHue(120);
        expect(painter.color).toBe(120);
        expect(getMunsellColor).toHaveBeenCalledWith(120, painter.value, painter.chroma);
    });

    test.each([
        ["doSetColor", "color"],
        ["doSetHue", "color"],
        ["doSetValue", "value"],
        ["doSetChroma", "chroma"]
    ])("%s should reject a non-finite value and keep the pen colour", (method, field) => {
        for (const bad of [-Infinity, Infinity, NaN]) {
            const before = painter[field];
            getcolor.mockClear();
            getMunsellColor.mockClear();
            mockTurtle.turtles.activity.errorMsg.mockClear();

            painter[method](bad);

            expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
            expect(painter[field]).toBe(before);
            expect(getcolor).not.toHaveBeenCalled();
            expect(getMunsellColor).not.toHaveBeenCalled();
        }
    });

    test("doSetPenAlpha should update canvas alpha", () => {
        painter.doSetPenAlpha(0.5);
        expect(painter.canvasAlpha).toBe(0.5);
    });

    test("doSetPenAlpha should handle zero transparency", () => {
        painter.doSetPenAlpha(0);
        expect(painter.canvasAlpha).toBe(0);
    });

    test("doSetPenAlpha should handle full opacity", () => {
        painter.doSetPenAlpha(1);
        expect(painter.canvasAlpha).toBe(1);
    });

    test("doSetPenAlpha should close active SVG path and update canvas styles", () => {
        painter.doSetColor(0);
        painter.doForward(50);
        expect(painter._svgPath).toBe(true);

        painter.doSetPenAlpha(0.5);

        expect(painter._svgPath).toBe(false);
        expect(mockTurtle.ctx.strokeStyle).toContain("0.5");
        expect(mockTurtle.ctx.fillStyle).toContain("0.5");
    });

    test("doSetPenAlpha should reject non-finite values and retain canvas alpha", () => {
        painter.doSetPenAlpha(0.7);
        mockTurtle.turtles.activity.errorMsg.mockClear();

        painter.doSetPenAlpha(NaN);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
        expect(painter.canvasAlpha).toBe(0.7);

        mockTurtle.turtles.activity.errorMsg.mockClear();
        painter.doSetPenAlpha("not-a-number");
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
        expect(painter.canvasAlpha).toBe(0.7);

        mockTurtle.turtles.activity.errorMsg.mockClear();
        painter.doSetPenAlpha(Infinity);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
        expect(painter.canvasAlpha).toBe(0.7);
    });

    test("doSetPenAlpha should clamp values below 0 or above 1", () => {
        painter.doSetPenAlpha(-0.5);
        expect(painter.canvasAlpha).toBe(0);

        painter.doSetPenAlpha(1.5);
        expect(painter.canvasAlpha).toBe(1);
    });

    test("doEndFill should fill with updated translucency", () => {
        painter.doSetColor(0);
        painter.doSetTranslucency(0);
        painter.doStartFill();
        painter.doForward(50);

        painter.doSetTranslucency(50);
        painter.doEndFill();

        expect(mockTurtle.ctx.fill).toHaveBeenCalled();
        expect(mockTurtle.ctx.fillStyle).toContain("0.5");
    });

    test.each([
        [0, 1],
        [25, 0.75],
        [50, 0.5],
        [100, 0],
        [225, 1 - 23 / 100]
    ])("doSetTranslucency(%s) sets the pen alpha to %s", (translucency, alpha) => {
        painter.doSetTranslucency(translucency);
        expect(painter.canvasAlpha).toBeCloseTo(alpha);
    });

    test.each([NaN, Infinity, "abc"])(
        "doSetTranslucency rejects the non-number %s and keeps the alpha",
        translucency => {
            painter.doSetTranslucency(50);
            painter.doSetTranslucency(translucency);
            expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
            expect(painter.canvasAlpha).toBe(0.5);
        }
    );

    test("doPenUp should set penDown to false", () => {
        painter.doPenUp();
        expect(painter._penDown).toBe(false);
        expect(painter.penState).toBe(false);
    });

    test("doPenDown should set penDown to true", () => {
        painter.doPenUp();
        painter.doPenDown();
        expect(painter._penDown).toBe(true);
        expect(painter.penState).toBe(true);
    });

    test("pen toggle should work repeatedly", () => {
        painter.doPenUp();
        expect(painter.penState).toBe(false);
        painter.doPenDown();
        expect(painter.penState).toBe(true);
        painter.doPenUp();
        expect(painter.penState).toBe(false);
    });
});

describe("Drawing - doForward", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("should call beginPath and moveTo when not in fill state", () => {
        painter.doForward(10);
        expect(mockTurtle.ctx.beginPath).toHaveBeenCalled();
        expect(mockTurtle.ctx.moveTo).toHaveBeenCalled();
    });

    test("should set lineWidth and lineCap when pen is down and not filling", () => {
        painter.doSetPensize(8);
        painter.doForward(10);
        expect(mockTurtle.ctx.lineWidth).toBe(8);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });

    test("forward with zero steps should still call refresh", () => {
        painter.doForward(0);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
    });

    test("forward with negative steps should work", () => {
        painter.wrap = false;
        painter.doForward(-10);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.x).toBe(0);
        expect(mockTurtle.y).toBe(-10);
        expect(mockTurtle.container.x).toBe(0);
        expect(mockTurtle.container.y).toBe(-10);
        expect(mockTurtle.ctx.lineTo).toHaveBeenCalledWith(0, -10);
    });

    test("pen up should still move turtle position", () => {
        painter.doPenUp();
        painter.doForward(10);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.x).toBe(0);
        expect(mockTurtle.y).toBe(10);
        expect(mockTurtle.container.x).toBe(0);
        expect(mockTurtle.container.y).toBe(10);
        expect(mockTurtle.ctx.lineTo).not.toHaveBeenCalled();
    });

    test("doForward with NaN should show error and return early", () => {
        painter.doForward(NaN);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(mockTurtle.ctx.beginPath).not.toHaveBeenCalled();
    });

    test("doForward with Infinity should show error and return early", () => {
        painter.doForward(Infinity);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(mockTurtle.ctx.beginPath).not.toHaveBeenCalled();
    });

    test("doForward with linePart parameter should still work", () => {
        painter.doForward(10, true);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.x).toBe(0);
        expect(mockTurtle.y).toBe(10);
    });

    test("doForward with linePart first and last should call arc and beginPath", () => {
        painter.stroke = 4;
        painter.doForward(10, "first");
        expect(mockTurtle.ctx.arc).toHaveBeenCalled();

        mockTurtle.ctx.arc.mockClear();
        painter.doForward(10, "last");
        expect(mockTurtle.ctx.arc).toHaveBeenCalled();
    });

    test("doForward with wrap ON and out of bounds should wrap around right", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(20);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.container.x).toBe(15);
    });

    test("doForward with wrap ON and out of bounds should wrap around left", () => {
        painter.wrap = true;
        mockTurtle.container.x = 5;
        mockTurtle.orientation = 270;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(10);
        expect(mockTurtle.container.x).toBe(795);
    });

    test("doForward with wrap ON and out of bounds should wrap around down", () => {
        painter.wrap = true;
        mockTurtle.container.y = 595;
        mockTurtle.orientation = 0;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(10);
        expect(mockTurtle.container.y).toBe(5);
    });

    test("doForward with wrap ON and out of bounds should wrap around up", () => {
        painter.wrap = true;
        mockTurtle.container.y = 5;
        mockTurtle.orientation = 180;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(10);
        expect(mockTurtle.container.y).toBe(595);
    });

    test("doForward with wrap ON strokes each segment on its own path", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(100);

        const ctx = mockTurtle.ctx;
        const calls = [
            ...ctx.beginPath.mock.invocationCallOrder.map(order => [order, "beginPath"]),
            ...ctx.lineTo.mock.invocationCallOrder.map(order => [order, "lineTo"]),
            ...ctx.stroke.mock.invocationCallOrder.map(order => [order, "stroke"])
        ].sort((a, b) => a[0] - b[0]);

        let linesInPath = 0;
        let strokes = 0;
        for (const [, name] of calls) {
            if (name === "beginPath") {
                linesInPath = 0;
            } else if (name === "lineTo") {
                linesInPath++;
            } else {
                strokes++;
                expect(linesInPath).toBe(1);
            }
        }
        expect(strokes).toBeGreaterThan(1);
    });

    test.each([1000001, -1000001])(
        "doForward with wrap ON rejects %p steps without moving",
        steps => {
            painter.wrap = true;
            mockTurtle.container.x = 795;
            mockTurtle.orientation = 90;
            mockTurtle.turtleX2screenX = jest.fn(x => x);
            mockTurtle.turtleY2screenY = jest.fn(y => y);
            painter.doForward(steps);
            expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(
                "Steps must be within -1000000 to 1000000 when Wrap Mode is on."
            );
            expect(mockTurtle.container.x).toBe(795);
            expect(mockTurtle.ctx.stroke).not.toHaveBeenCalled();
        }
    );

    test("doForward with wrap ON rejects a part of a move whose total is too large", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(250000, "middle", 2000000);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(
            "Steps must be within -1000000 to 1000000 when Wrap Mode is on."
        );
        expect(mockTurtle.container.x).toBe(795);
        expect(mockTurtle.ctx.stroke).not.toHaveBeenCalled();
    });

    test("doForward with wrap ON accepts the largest step count", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(1000000);
        expect(mockTurtle.turtles.activity.errorMsg).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();
    });

    test("doForward with wrap OFF does not limit large step counts", () => {
        painter.wrap = false;
        mockTurtle.container.x = 795;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        painter.doForward(1e9);
        expect(mockTurtle.turtles.activity.errorMsg).not.toHaveBeenCalled();
        expect(mockTurtle.container.x).toBe(795 + 1e9);
    });

    test("doForward with wrap OFF and out of bounds should stop at edge", () => {
        painter.wrap = false;
        mockTurtle.container.x = 795;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);
        const startX = mockTurtle.container.x;
        painter.doForward(20);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.container.x).toBe(startX + 20);
    });

    test("doForward repositions the turtle's media", () => {
        mockTurtle._updateMediaPositions = jest.fn();
        painter.doForward(10);
        expect(mockTurtle._updateMediaPositions).toHaveBeenCalled();
    });

    test("doForward does not throw when the turtle has no media hook", () => {
        delete mockTurtle._updateMediaPositions;
        expect(() => painter.doForward(10)).not.toThrow();
    });

    const getSvgPathDataList = svg =>
        Array.from(svg.matchAll(/<path\b[^>]*\bd="([^"]*)"/g), match => match[1]);

    const parseSvgPoints = d =>
        d
            .replace(/^M\s+/, "")
            .trim()
            .split(/\s+/)
            .map(pair => pair.split(",").map(Number));

    test.each([
        ["right", 795, 300, 90, 20, [795, 300], [800, 300], [0, 300], [15, 300]],
        ["left", 5, 300, 270, 20, [5, 300], [0, 300], [800, 300], [785, 300]],
        ["bottom", 400, 595, 0, 20, [400, 595], [400, 600], [400, 0], [400, 15]],
        ["top", 400, 5, 180, 20, [400, 5], [400, 0], [400, 600], [400, 585]]
    ])(
        "doForward with wrap ON splits SVG path when wrapping across %s edge",
        (_edge, startX, startY, heading, steps, firstStart, firstEnd, secondStart, secondEnd) => {
            painter.wrap = true;
            mockTurtle.container.x = startX;
            mockTurtle.container.y = startY;
            mockTurtle.orientation = heading;

            painter.doForward(steps);
            painter.closeSVG();

            const dValues = getSvgPathDataList(painter.svgOutput);
            expect(dValues).toHaveLength(2);

            const pts0 = parseSvgPoints(dValues[0]);
            const pts1 = parseSvgPoints(dValues[1]);
            expect(pts0[0][0]).toBeCloseTo(firstStart[0], 5);
            expect(pts0[0][1]).toBeCloseTo(firstStart[1], 5);
            expect(pts0[pts0.length - 1][0]).toBeCloseTo(firstEnd[0], 5);
            expect(pts0[pts0.length - 1][1]).toBeCloseTo(firstEnd[1], 5);

            expect(pts1[0][0]).toBeCloseTo(secondStart[0], 5);
            expect(pts1[0][1]).toBeCloseTo(secondStart[1], 5);
            expect(pts1[pts1.length - 1][0]).toBeCloseTo(secondEnd[0], 5);
            expect(pts1[pts1.length - 1][1]).toBeCloseTo(secondEnd[1], 5);
        }
    );

    test("doForward with wrap ON emits exact split path d values across a single multi-wrap move", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        // 795 -> 800 (wrap 1 to 0) -> 800 (wrap 2 to 0) -> 195
        painter.doForward(1000);
        painter.closeSVG();

        const dValues = getSvgPathDataList(painter.svgOutput);
        expect(dValues).toHaveLength(3);
        expect(dValues[0]).toBe("M 795,300 800,300 ");
        expect(dValues[1]).toBe("M 0,300 800,300 ");
        expect(dValues[2]).toBe("M 0,300 195,300 ");
    });

    test("doForward with wrap ON splits SVG path once on simultaneous corner wrap", () => {
        painter.wrap = true;
        mockTurtle.container.x = 799;
        mockTurtle.container.y = 599;
        mockTurtle.orientation = 45;

        painter.doForward(10);
        painter.closeSVG();

        const dValues = getSvgPathDataList(painter.svgOutput);
        expect(dValues).toHaveLength(2);
        expect(dValues[0].startsWith("M 799,599 ")).toBe(true);
        expect(dValues[1].startsWith("M 0,0 ")).toBe(true);
    });

    test("doForward with wrap ON emits no SVG paths when pen is up", () => {
        painter.wrap = true;
        painter.doPenUp();
        mockTurtle.container.x = 795;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(20);
        painter.closeSVG();

        expect(painter.svgOutput).toBe("");
    });

    test("doForward with wrap ON travels exact non-multiple-of-5 distances", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(12);
        expect(mockTurtle.container.x).toBeCloseTo(7, 5);
        expect(mockTurtle.x).toBeCloseTo(7, 5);
    });

    test("doForward with wrap ON wraps moves shorter than 5 steps without leaving turtle off-screen", () => {
        painter.wrap = true;
        mockTurtle.container.x = 798;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(3);
        expect(mockTurtle.container.x).toBeCloseTo(1, 5);
        expect(mockTurtle.x).toBeCloseTo(1, 5);
    });

    test("doForward with wrap ON travels exact fractional and negative distances", () => {
        painter.wrap = true;
        mockTurtle.container.x = 796;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(7.5);
        expect(mockTurtle.container.x).toBeCloseTo(3.5, 5);

        mockTurtle.container.x = 5;
        painter.doForward(-12);
        expect(mockTurtle.container.x).toBeCloseTo(793, 5);
    });

    test("doForward with wrap ON preserves exact distance across multiple wraps", () => {
        painter.wrap = true;
        mockTurtle.container.x = 795;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(1000);
        expect(mockTurtle.container.x).toBeCloseTo(195, 5);
        expect(mockTurtle.x).toBeCloseTo(195, 5);
    });

    test("doForward(0) with wrap ON does not move when turtle is already out of bounds", () => {
        painter.wrap = true;
        mockTurtle.container.x = 805;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(0);
        expect(mockTurtle.container.x).toBe(805);
        expect(mockTurtle.ctx.stroke).not.toHaveBeenCalled();
    });

    test("doForward with wrap ON clips diagonal multi-edge wraps accurately with inverted Y", () => {
        painter.wrap = true;
        mockTurtle.turtles.screenX2turtleX = jest.fn(x => x - 400);
        mockTurtle.turtles.turtleX2screenX = jest.fn(x => x + 400);
        mockTurtle.turtles.screenY2turtleY = jest.fn(y => 300 - y);
        mockTurtle.turtles.turtleY2screenY = jest.fn(y => 300 - y);
        mockTurtle.container.x = 796;
        mockTurtle.container.y = 3;
        mockTurtle.orientation = 45;

        painter.doForward(10);
        painter.closeSVG();

        const expectedX = (796 + 10 * Math.SQRT1_2) % 800;
        const expectedY = (((3 - 10 * Math.SQRT1_2) % 600) + 600) % 600;
        expect(mockTurtle.container.x).toBeCloseTo(expectedX, 5);
        expect(mockTurtle.container.y).toBeCloseTo(expectedY, 5);

        const dValues = getSvgPathDataList(painter.svgOutput);
        expect(dValues).toHaveLength(3);
        const pts0 = parseSvgPoints(dValues[0]);
        const pts1 = parseSvgPoints(dValues[1]);
        const pts2 = parseSvgPoints(dValues[2]);
        expect(pts0[0]).toEqual([796, 3]);
        expect(pts0[pts0.length - 1][0]).toBeCloseTo(799, 5);
        expect(pts0[pts0.length - 1][1]).toBeCloseTo(0, 5);
        expect(pts1[0][0]).toBeCloseTo(799, 5);
        expect(pts1[0][1]).toBeCloseTo(600, 5);
        expect(pts1[pts1.length - 1][0]).toBeCloseTo(800, 5);
        expect(pts1[pts1.length - 1][1]).toBeCloseTo(599, 5);
        expect(pts2[0][0]).toBeCloseTo(0, 5);
        expect(pts2[0][1]).toBeCloseTo(599, 5);
        expect(pts2[pts2.length - 1][0]).toBeCloseTo(expectedX, 5);
        expect(pts2[pts2.length - 1][1]).toBeCloseTo(expectedY, 5);
    });

    test("doForward with wrap ON normalizes out-of-bounds start even when unnormalized endpoint is inside canvas", () => {
        painter.wrap = true;
        mockTurtle.container.x = 805;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 270;

        painter.doForward(10);
        painter.closeSVG();

        expect(mockTurtle.container.x).toBeCloseTo(795, 5);
        expect(mockTurtle.x).toBeCloseTo(795, 5);

        const dValues = getSvgPathDataList(painter.svgOutput);
        expect(dValues).toHaveLength(2);
        expect(dValues[0]).toBe("M 5,300 0,300 ");
        expect(dValues[1]).toBe("M 800,300 795,300 ");
    });

    test("doForward with wrap ON handles large finite out-of-bounds starting coordinates without losing direction precision", () => {
        painter.wrap = true;
        mockTurtle.container.x = 1e18;
        mockTurtle.container.y = 300;
        mockTurtle.orientation = 90;

        painter.doForward(20);
        expect(mockTurtle.container.x).toBeGreaterThanOrEqual(0);
        expect(mockTurtle.container.x).toBeLessThanOrEqual(800);
        expect(mockTurtle.container.x).toBeCloseTo(((((1e18 % 800) + 800) % 800) + 20) % 800, 5);
    });
});

describe("Drawing - doArc", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("should call _doArcPart for a 90-degree arc", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(90, 100);
        expect(arcSpy).toHaveBeenCalledWith(90, 100);
        expect(arcSpy).toHaveBeenCalledTimes(1);
    });

    test("should break 180-degree arc into two 90-degree parts", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(180, 100);
        expect(arcSpy).toHaveBeenCalledTimes(2);
        expect(arcSpy).toHaveBeenCalledWith(90, 100);
    });

    test("should break 360-degree arc into four 90-degree parts", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(360, 100);
        expect(arcSpy).toHaveBeenCalledTimes(4);
    });

    test("should handle arc with remainder (e.g., 135 = 90 + 45)", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(135, 100);
        expect(arcSpy).toHaveBeenCalledTimes(2);
        expect(arcSpy).toHaveBeenNthCalledWith(1, 90, 100);
        expect(arcSpy).toHaveBeenNthCalledWith(2, 45, 100);
    });

    test("should handle negative angle by using factor -1", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(-90, 100);
        expect(arcSpy).toHaveBeenCalledWith(-90, 100);
    });

    test("should convert negative radius to positive", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(90, -50);
        expect(arcSpy).toHaveBeenCalledWith(90, 50);
    });

    test("should handle small angle (less than 90)", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(45, 100);
        expect(arcSpy).toHaveBeenCalledTimes(1);
        expect(arcSpy).toHaveBeenCalledWith(45, 100);
    });

    test("should handle zero angle", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(0, 100);
        expect(arcSpy).not.toHaveBeenCalled();
    });

    test("doArc should handle NaN or Infinity gracefully", () => {
        painter.doArc(NaN, 10);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        mockTurtle.turtles.activity.errorMsg.mockClear();
        painter.doArc(10, Infinity);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
    });

    test("doArc should reject a very large positive angle instead of looping unbounded", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(9000000, 100);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(arcSpy).not.toHaveBeenCalled();
    });

    test("doArc should reject a very large negative angle instead of looping unbounded", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(-9000000, 100);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(arcSpy).not.toHaveBeenCalled();
    });

    test("doArc should reject an angle just past the cap and accept one just at it", () => {
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        painter.doArc(45001, 100);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(arcSpy).not.toHaveBeenCalled();

        mockTurtle.turtles.activity.errorMsg.mockClear();
        painter.doArc(45000, 100);
        expect(mockTurtle.turtles.activity.errorMsg).not.toHaveBeenCalled();
        expect(arcSpy).toHaveBeenCalled();
    });

    test("doArc rejects an out-of-range angle regardless of caller, closing the embedded-playback gap", () => {
        // embedded-graphics-scheduler.js re-reads an Arc block's angle from its
        // block connections at note-playback time via logo.parseArg(), so a
        // dynamic input (e.g. a random or box block) can hand doArc() a value
        // that never went through ArcBlock.flow()'s own dispatch-time check.
        // doArc() must reject a runaway angle on its own, independent of caller.
        const arcSpy = jest.spyOn(painter, "_doArcPart");
        const dynamicAngleFromPlayback = 9000000;
        painter.doArc(dynamicAngleFromPlayback, 100);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(arcSpy).not.toHaveBeenCalled();
    });
});

describe("Heading and orientation", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("doSetHeading should set orientation to given degrees", () => {
        painter.doSetHeading(45);
        expect(mockTurtle.orientation).toBe(45);
    });

    test("doSetHeading should normalize negative degrees", () => {
        painter.doSetHeading(-90);
        expect(mockTurtle.orientation).toBe(270);
    });

    test("doSetHeading should normalize degrees above 360", () => {
        painter.doSetHeading(450);
        expect(mockTurtle.orientation).toBe(90);
    });

    test("doSetHeading should set container rotation", () => {
        painter.doSetHeading(180);
        expect(mockTurtle.container.rotation).toBe(180);
    });

    test("doSetHeading should schedule canvas update and not update cache", () => {
        painter.doSetHeading(90);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.updateCache).not.toHaveBeenCalled();
    });

    test("doRight should schedule canvas update and not update cache", () => {
        painter.doRight(90);
        expect(mockTurtle.activity.refreshCanvas).toHaveBeenCalled();
        expect(mockTurtle.updateCache).not.toHaveBeenCalled();
    });

    test.each([-1e20, 1e20, -1e300, -Number.MAX_VALUE])(
        "doSetHeading(%s) returns a heading in [0, 360) without looping",
        degrees => {
            painter.doSetHeading(degrees);
            expect(mockTurtle.orientation).toBeGreaterThanOrEqual(0);
            expect(mockTurtle.orientation).toBeLessThan(360);
        }
    );

    test.each([-1e20, 1e20, -1e300])(
        "doRight(%s) returns a heading in [0, 360) without looping",
        degrees => {
            mockTurtle.orientation = 90;
            painter.doRight(degrees);
            expect(mockTurtle.orientation).toBeGreaterThanOrEqual(0);
            expect(mockTurtle.orientation).toBeLessThan(360);
        }
    );

    test.each([
        [-90, 270],
        [-360, 0],
        [-450, 270],
        [-1e9, 80],
        [720, 0],
        [-0.5, 359.5]
    ])("doSetHeading(%s) normalizes to %s", (degrees, expected) => {
        painter.doSetHeading(degrees);
        expect(mockTurtle.orientation).toBeCloseTo(expected);
    });

    test("doSetHeading should handle NaN or Infinity gracefully", () => {
        painter.doSetHeading(NaN);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        mockTurtle.turtles.activity.errorMsg.mockClear();
        painter.doSetHeading(Infinity);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
    });

    test("doRight should add degrees to current orientation", () => {
        mockTurtle.orientation = 45;
        painter.doRight(90);
        expect(mockTurtle.orientation).toBe(135);
    });

    test("doRight should handle negative degrees (turn left)", () => {
        mockTurtle.orientation = 45;
        painter.doRight(-90);
        expect(mockTurtle.orientation).toBe(315);
    });

    test("doRight should wrap around 360", () => {
        mockTurtle.orientation = 350;
        painter.doRight(20);
        expect(mockTurtle.orientation).toBe(10);
    });

    test("doRight with 0 degrees should not change orientation", () => {
        mockTurtle.orientation = 90;
        painter.doRight(0);
        expect(mockTurtle.orientation).toBe(90);
    });

    test("doRight with full rotation should return to same orientation", () => {
        mockTurtle.orientation = 45;
        painter.doRight(360);
        expect(mockTurtle.orientation).toBe(45);
    });

    test("doRight should handle NaN or Infinity gracefully", () => {
        painter.doRight(NaN);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        mockTurtle.turtles.activity.errorMsg.mockClear();
        painter.doRight(Infinity);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
    });
});

describe("Fill and hollow state", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("doStartFill should set fillState to true", () => {
        painter.doStartFill();
        expect(painter._fillState).toBe(true);
    });

    test("doEndFill should set fillState to false and call fill/closePath", () => {
        painter.doStartFill();
        painter.doEndFill();
        expect(painter._fillState).toBe(false);
        expect(mockTurtle.ctx.fill).toHaveBeenCalled();
        expect(mockTurtle.ctx.closePath).toHaveBeenCalled();
    });

    test("doStartHollowLine should set hollowState to true", () => {
        painter.doStartHollowLine();
        expect(painter._hollowState).toBe(true);
    });

    test("doEndHollowLine should set hollowState to false", () => {
        painter.doStartHollowLine();
        painter.doEndHollowLine();
        expect(painter._hollowState).toBe(false);
    });
});

describe("Drawing inside a fill", () => {
    let painter;
    let mockTurtle;
    let path;
    let strokes;
    let fills;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);

        const { ctx } = mockTurtle;
        path = [];
        strokes = [];
        fills = [];
        ctx.beginPath.mockImplementation(() => (path = []));
        ctx.moveTo.mockImplementation((x, y) => path.push(["move", x, y]));
        ctx.lineTo.mockImplementation((x, y) => path.push(["line", x, y]));
        ctx.stroke.mockImplementation(() => strokes.push(path.slice()));
        ctx.fill.mockImplementation(() => fills.push(path.slice()));
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    const paintedLines = () => strokes.flat().filter(([kind]) => kind === "line");

    const drawTriangle = parts => {
        for (let side = 0; side < 3; side++) {
            parts.forEach(part => painter.doForward(30, part));
            painter.doRight(120);
        }
    };

    // A see-through pen gets darker wherever a line is painted again.
    test.each([
        ["Forward", 3, () => drawTriangle([undefined])],
        // A Note block draws each Forward in parts.
        ["Forward in parts", 9, () => drawTriangle(["first", "middle", "last"])],
        ["Arc", 2, () => painter.doArc(180, 50)],
        [
            "Bezier and Set XY",
            3,
            () => {
                painter.doBezier(100, 100);
                painter.doSetXY(50, 20);
                painter.doSetXY(10, 90);
            }
        ]
    ])("%s paints each line once and fills the whole shape", (_name, count, draw) => {
        painter.doStartFill();
        draw();
        painter.doEndFill();

        expect(strokes).toHaveLength(count);
        expect(fills.at(-1)).toEqual([["move", 0, 0], ...paintedLines()]);
    });

    test("each line keeps its own pen size", () => {
        const widths = [];
        mockTurtle.ctx.stroke.mockImplementation(() => widths.push(mockTurtle.ctx.lineWidth));
        painter.doStartFill();
        painter.doSetPensize(3);
        painter.doForward(30);
        painter.doSetPensize(9);
        painter.doForward(30);

        expect(widths).toEqual([3, 9]);
    });

    test.each([
        ["Forward", () => painter.doForward(40)],
        ["Set XY", () => painter.doSetXY(60, 70)],
        ["Arc", () => painter.doArc(90, 50)],
        ["Bezier", () => painter.doBezier(100, 100)]
    ])("%s with the pen up moves the outline without a line", (_name, move) => {
        painter.doStartFill();
        painter.doPenUp();
        move();
        const { x, y } = mockTurtle.container;
        painter.doPenDown();
        painter.doSetXY(5, 6);
        painter.doEndFill();

        expect(strokes).toEqual([
            [
                ["move", x, y],
                ["line", 5, 6]
            ]
        ]);
        expect(fills).toEqual([
            [
                ["move", 0, 0],
                ["move", x, y],
                ["line", 5, 6]
            ]
        ]);
    });

    test("a hollow line keeps its own outline in the fill", () => {
        painter.doStartFill();
        painter.doStartHollowLine();
        painter.doForward(30);
        painter.doEndHollowLine();
        painter.doEndFill();

        expect(fills.at(-1).filter(([kind]) => kind === "line")).toEqual(paintedLines());
    });

    test("doScrollXY moves the outline with the canvas", () => {
        mockTurtle.turtles.getTurtleCount.mockReturnValue(1);
        mockTurtle.turtles.getTurtle.mockReturnValue(mockTurtle);
        mockTurtle.painter = painter;
        painter.doStartFill();
        painter.doSetXY(50, 0);
        painter.doScrollXY(10, 20);
        painter.doSetXY(50, 80);
        painter.doEndFill();

        expect(fills.at(-1)).toEqual([
            ["move", 10, 20],
            ["line", 60, 20],
            ["line", 50, 0],
            ["line", 50, 80]
        ]);
    });

    test("doClear drops the outline of an open fill", () => {
        painter.doStartFill();
        painter.doForward(30);
        painter.doClear(false, false, false);
        painter.doEndFill();

        expect(fills.at(-1)).toEqual([]);
    });
});

describe("Bezier control points", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("setControlPoint1 should set cp1x and cp1y", () => {
        painter.setControlPoint1([50, 75]);
        expect(painter.cp1x).toBe(50);
        expect(painter.cp1y).toBe(75);
    });

    test("setControlPoint2 should set cp2x and cp2y", () => {
        painter.setControlPoint2([200, 150]);
        expect(painter.cp2x).toBe(200);
        expect(painter.cp2y).toBe(150);
    });

    test("setControlPoint1 should accept dual arguments (x, y)", () => {
        painter.setControlPoint1(120, 140);
        expect(painter.cp1x).toBe(120);
        expect(painter.cp1y).toBe(140);
    });

    test("setControlPoint2 should accept dual arguments (x, y)", () => {
        painter.setControlPoint2(220, 240);
        expect(painter.cp2x).toBe(220);
        expect(painter.cp2y).toBe(240);
    });

    test.each([
        ["array with NaN", () => painter.setControlPoint1([NaN, 50]), "cp1"],
        ["separate args with NaN", () => painter.setControlPoint1(50, NaN), "cp1"],
        ["array with null", () => painter.setControlPoint1([null, 50]), "cp1"],
        ["empty array []", () => painter.setControlPoint1([]), "cp1"],
        ["single-element array [10]", () => painter.setControlPoint1([10]), "cp1"],
        ["omitted second arg", () => painter.setControlPoint1(10), "cp1"],
        ["blank string arg", () => painter.setControlPoint1(["", 50]), "cp1"],
        ["boolean arg", () => painter.setControlPoint1(true, 50), "cp1"],
        ["array with Infinity (cp2)", () => painter.setControlPoint2([50, Infinity]), "cp2"],
        [
            "separate args with undefined (cp2)",
            () => painter.setControlPoint2(undefined, 50),
            "cp2"
        ],
        ["empty array [] (cp2)", () => painter.setControlPoint2([]), "cp2"],
        ["single-element array [10] (cp2)", () => painter.setControlPoint2([10]), "cp2"],
        ["omitted second arg (cp2)", () => painter.setControlPoint2(10), "cp2"],
        ["whitespace string (cp2)", () => painter.setControlPoint2(50, "   "), "cp2"],
        ["boolean arg (cp2)", () => painter.setControlPoint2(50, false), "cp2"]
    ])(
        "setControlPoint1 and setControlPoint2 reject %s and retain points",
        (_label, invoke, target) => {
            painter.setControlPoint1([10, 20]);
            painter.setControlPoint2([30, 40]);
            mockTurtle.turtles.activity.errorMsg.mockClear();

            invoke();

            expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
            if (target === "cp1") {
                expect(painter.cp1x).toBe(10);
                expect(painter.cp1y).toBe(20);
            } else {
                expect(painter.cp2x).toBe(30);
                expect(painter.cp2y).toBe(40);
            }
        }
    );
});

describe("Font setting", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("doSetFont should update font", () => {
        painter.doSetFont("monospace");
        expect(painter._font).toBe("monospace");
    });

    test("font getter should return current font", () => {
        painter.doSetFont("serif");
        expect(painter.font).toBe("serif");
    });
});

describe("Painter._outOfBounds()", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("returns true when x > width", () => {
        expect(painter._outOfBounds(101, 50, 100, 100)).toBe(true);
    });

    test("returns true when x < 0", () => {
        expect(painter._outOfBounds(-1, 50, 100, 100)).toBe(true);
    });

    test("returns true when y > height", () => {
        expect(painter._outOfBounds(50, 101, 100, 100)).toBe(true);
    });

    test("returns true when y < 0", () => {
        expect(painter._outOfBounds(50, -1, 100, 100)).toBe(true);
    });

    test("returns false when in bounds", () => {
        expect(painter._outOfBounds(50, 50, 100, 100)).toBe(false);
    });

    test("returns false at edge x=0, y=0", () => {
        expect(painter._outOfBounds(0, 0, 100, 100)).toBe(false);
    });

    test("returns false at edge x=width, y=height", () => {
        expect(painter._outOfBounds(100, 100, 100, 100)).toBe(false);
    });
});

describe("Internal Drawing Helpers and Hollow Lines", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    // As in the app, y grows upwards for the mouse and downwards on the screen.
    const flipY = () => {
        mockTurtle.turtles.turtleY2screenY = jest.fn(y => -y);
        mockTurtle.turtles.screenY2turtleY = jest.fn(y => -y);
    };

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("_move should support invert = false", () => {
        painter._move(0, 0, 100, 200, false);
        expect(mockTurtle.turtles.screenX2turtleX).toHaveBeenCalledWith(100);
        expect(mockTurtle.turtles.screenY2turtleY).toHaveBeenCalledWith(200);
        expect(mockTurtle.container.x).toBe(100);
        expect(mockTurtle.container.y).toBe(200);
    });

    test("hollow state drawing in _move with stroke < 3", () => {
        flipY();
        painter.doStartHollowLine();
        painter.stroke = 2;
        painter.doForward(10);
        // Smaller stroke produces tighter offset from the center line
        expect(painter.svgOutput).toContain('<path d="M');
        expect(painter.svgOutput).toMatch(/M -0\.5,/);
    });

    test("hollow state drawing in _move with stroke >= 3", () => {
        flipY();
        painter.doStartHollowLine();
        painter.stroke = 5;
        painter.doForward(10);
        // Larger stroke produces wider offset from the center line
        expect(painter.svgOutput).toContain('<path d="M');
        expect(painter.svgOutput).toMatch(/M -1\.5,/);
    });

    test.each([
        ["across the heading", 100, 0],
        ["diagonally", 60, 80]
    ])("a hollow Set XY line %s is as wide as the pen", (_name, x, y) => {
        flipY();
        painter.doStartHollowLine();
        painter.stroke = 42; // The sides are (42 - 2) / 2 = 20 from the middle.
        painter.doSetXY(x, y);

        const points = painter.svgOutput
            .match(/M ([^"]+)"/)[1]
            .trim()
            .split(" ")
            .map(point => point.split(",").map(Number));
        const distances = points.map(([px, py]) => (px * y + py * x) / Math.hypot(x, y));
        // The first two points are the ends of one side.
        expect(Math.abs(distances[0])).toBeCloseTo(20);
        expect(distances[1]).toBeCloseTo(distances[0]);
        expect(Math.min(...distances)).toBeCloseTo(-20);
        expect(Math.max(...distances)).toBeCloseTo(20);
    });

    test("the round end of a hollow Back line is past the end of the line", () => {
        flipY();
        painter.doStartHollowLine();
        painter.stroke = 42;
        painter.wrap = false;
        painter.doForward(-100);

        const ys = painter.svgOutput
            .match(/M ([^"]+)"/)[1]
            .trim()
            .split(" ")
            .map(point => Number(point.split(",")[1]));
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(140);
    });

    test("_arc should support invert = false", () => {
        painter._arc(0, 0, 0, 0, 100, 200, 10, 0, Math.PI, false, false);
        expect(mockTurtle.turtles.screenX2turtleX).toHaveBeenCalledWith(100);
        expect(mockTurtle.turtles.screenY2turtleY).toHaveBeenCalledWith(200);
        expect(mockTurtle.container.x).toBe(100);
        expect(mockTurtle.container.y).toBe(200);
    });

    test("_arc hollow state anticlockwise with positive and negative diffs", () => {
        painter.doStartHollowLine();
        painter.stroke = 4;

        // sa = Math.PI, ea = 0, anticlockwise = false
        // diff = ea - sa = -Math.PI (< 0)
        painter._arc(0, 0, 0, 0, 100, 200, 10, Math.PI, 0, false, true);
        expect(painter.svgOutput).toContain('<path d="M');

        painter.svgOutput = "";
        // sa = 0, ea = Math.PI, anticlockwise = true
        // diff = ea - sa = Math.PI (> 0)
        painter._arc(0, 0, 0, 0, 100, 200, 10, 0, Math.PI, true, true);
        expect(painter.svgOutput).toContain('<path d="M');
    });

    test("_svgArc wrapping triggers correctly", () => {
        painter.svgOutput = "";
        painter._svgArc(2, 0, 0, 10, Math.PI, 0, false, false);
        // Output should be near "0,-10 10,0" with tiny floating point drift
        expect(painter.svgOutput).toMatch(/^-?\d.*,-10 10,/);

        painter.svgOutput = "";
        painter._svgArc(2, 0, 0, 10, 0, Math.PI, true, false);
        expect(painter.svgOutput).toMatch(/^-?\d.*,-10 -10,/);
    });

    test("_svgBezier should append coordinate output and option to drawOnCanvas", () => {
        painter.svgOutput = "";
        painter._svgBezier(2, 0, 0, 10, 10, 20, 20, 30, 30, true);
        // Verify formatted output dynamically scaled to the turtles scale
        const scale = mockTurtle.turtles.scale;
        const expectedCoords = [
            [15 * scale, 15 * scale],
            [30 * scale, 30 * scale]
        ];
        const actualCoords = painter.svgOutput
            .trim()
            .split(" ")
            .map(pair => pair.split(",").map(Number));
        expect(actualCoords).toEqual(expectedCoords);
        expect(mockTurtle.ctx.lineTo).toHaveBeenCalled();
    });

    test("_processColor should parse color hex codes", () => {
        painter.canvasColor = "#ff0031";
        painter._processColor();
        expect(hex2rgb).toHaveBeenCalledWith("#ff0031", 1);
        expect(mockTurtle.ctx.strokeStyle).toBe("rgba(255,0,49,1)");
    });

    test("closeSVG should set svgPath to false and append output based on fillState", () => {
        painter._svgPath = true;
        painter._fillState = true;
        painter.svgOutput = "M 0,0 ";
        painter.closeSVG();
        expect(painter._svgPath).toBe(false);
        expect(painter.svgOutput).toContain("fill-opacity:");

        painter._svgPath = true;
        painter._fillState = false;
        painter.svgOutput = "M 0,0 ";
        painter.closeSVG();
        expect(painter._svgPath).toBe(false);
        expect(painter.svgOutput).toContain("none;");
    });

    test.each([
        [12, 1, "stroke-width:12;"],
        [12, 0.5, "stroke-width:6;"],
        [12, 2, "stroke-width:24;"]
    ])(
        "closeSVG emits unitless stroke-width in drawing units for stroke %s at scale %s",
        (stroke, scale, expected) => {
            mockTurtle.turtles.scale = scale;
            painter.stroke = stroke;
            painter._svgPath = true;
            painter._fillState = false;
            painter.svgOutput = '<path d="M 0,0 100,0 ';

            painter.closeSVG();

            expect(painter.svgOutput).toContain(expected);
            expect(painter.svgOutput).not.toMatch(/stroke-width:[^;"]*pt;/);
        }
    );
});

describe("doSetXY operations", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("doSetXY should process color, beginPath, move, and schedule update", () => {
        const moveSpy = jest.spyOn(painter, "_move");
        painter.doSetXY(100, 200);
        expect(moveSpy).toHaveBeenCalledWith(0, 0, 100, 200, true);
        expect(mockTurtle.ctx.beginPath).toHaveBeenCalled();
    });

    test("doSetXY repositions the turtle's media", () => {
        mockTurtle._updateMediaPositions = jest.fn();
        painter.doSetXY(100, 200);
        expect(mockTurtle._updateMediaPositions).toHaveBeenCalled();
    });

    test("doSetXY does not throw when the turtle has no media hook", () => {
        delete mockTurtle._updateMediaPositions;
        expect(() => painter.doSetXY(100, 200)).not.toThrow();
    });

    test("doSetXY should handle NaN or Infinity gracefully", () => {
        const moveSpy = jest.spyOn(painter, "_move");

        painter.doSetXY(NaN, 200);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(moveSpy).not.toHaveBeenCalled();
        moveSpy.mockClear();
        mockTurtle.turtles.activity.errorMsg.mockClear();

        painter.doSetXY(100, Infinity);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalled();
        expect(moveSpy).not.toHaveBeenCalled();
    });
});

describe("doBezier, doClearMedia, doClear and doScrollXY", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("doBezier with penDown and hollowState", () => {
        painter.doStartHollowLine();
        painter.cp1x = -10;
        painter.cp1y = 0;
        painter.cp2x = 50;
        painter.cp2y = 50;
        painter.stroke = 5;

        painter.doBezier(100, 100);
        expect(painter.turtle.x).toBe(100);
        expect(painter.turtle.y).toBe(100);
        expect(mockTurtle.ctx.beginPath).toHaveBeenCalled();
        expect(mockTurtle.ctx.moveTo).toHaveBeenCalled();
        expect(mockTurtle.ctx.lineTo).toHaveBeenCalled();
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();
        expect(painter.svgOutput).toContain('<path d="M');
        expect(painter.svgOutput).toContain("stroke-width:");
    });

    test("doBezier with penDown and standard line", () => {
        painter._penDown = true;
        painter._hollowState = false;
        painter.cp1x = 10;
        painter.cp1y = 10;
        painter.cp2x = 50;
        painter.cp2y = 50;

        painter.doBezier(100, 100);
        expect(painter.turtle.x).toBe(100);
        expect(painter.turtle.y).toBe(100);
        expect(mockTurtle.orientation).toBe(45);
        expect(mockTurtle.ctx.lineTo).toHaveBeenCalled();
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();
        expect(painter.svgOutput).toContain('<path d="M');
    });

    test("doBezier starts a new path so the previous line is not stroked again", () => {
        const ctx = mockTurtle.ctx;
        painter.turtle.x = 20;
        painter.turtle.y = 30;
        painter.cp1x = 10;
        painter.cp1y = 10;
        painter.cp2x = 50;
        painter.cp2y = 50;

        painter.doBezier(100, 100);
        expect(ctx.beginPath).toHaveBeenCalled();
        expect(ctx.moveTo).toHaveBeenCalledWith(20, 30);
        expect(ctx.beginPath.mock.invocationCallOrder[0]).toBeLessThan(
            ctx.lineTo.mock.invocationCallOrder[0]
        );
        expect(ctx.closePath.mock.invocationCallOrder[0]).toBeGreaterThan(
            ctx.stroke.mock.invocationCallOrder[0]
        );
    });

    test("doBezier with penUp", () => {
        painter._penDown = false;
        painter.doBezier(100, 100);
        expect(painter.turtle.x).toBe(100);
        expect(painter.turtle.y).toBe(100);
        expect(mockTurtle.ctx.lineTo).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.stroke).not.toHaveBeenCalled();
        expect(painter.svgOutput).toBe("");
    });

    test.each([
        ["NaN x", [NaN, 50]],
        ["NaN y", [50, NaN]],
        ["Infinity x", [Infinity, 50]],
        ["-Infinity y", [50, -Infinity]],
        ["null x", [null, 50]],
        ["undefined x", [undefined, 50]],
        ["undefined y", [50, undefined]],
        ["both omitted", []],
        ["blank string", ["", 50]],
        ["whitespace string", [50, "   "]],
        ["boolean true", [true, 50]],
        ["boolean false", [50, false]]
    ])(
        "doBezier rejects %s destination coordinates and preserves turtle position",
        (_label, coords) => {
            painter.turtle.x = 25;
            painter.turtle.y = 35;
            mockTurtle.turtles.activity.errorMsg.mockClear();

            painter.doBezier(...coords);
            expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
            expect(painter.turtle.x).toBe(25);
            expect(painter.turtle.y).toBe(35);
        }
    );

    test("doBezier rejects non-finite control points and preserves turtle position", () => {
        painter.turtle.x = 10;
        painter.turtle.y = 15;
        painter.cp1x = NaN;
        mockTurtle.turtles.activity.errorMsg.mockClear();

        painter.doBezier(100, 100);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
        expect(painter.turtle.x).toBe(10);
        expect(painter.turtle.y).toBe(15);
    });

    test("doClearMedia invalidates pending image loads even when no media is registered", () => {
        mockTurtle._imageRequestId = 4;
        mockTurtle.media = [];
        painter.doClearMedia();
        expect(mockTurtle._imageRequestId).toBe(5);
    });

    test("doClearMedia should return early if no media", () => {
        painter.turtle.media = [];
        painter.turtle._imageRequestId = 0;

        painter.doClearMedia();

        expect(painter.turtle.media).toEqual([]);
        expect(painter.turtle._imageRequestId).toBe(1);
    });

    test("doClearMedia should clear image and gif media", () => {
        const mockGif = { type: "gif", stop: jest.fn() };
        const mockImg = { type: "image" };
        painter.turtle._activeGifId = "gif-1";
        painter.turtle.media = [mockGif, mockImg];
        painter.turtle.imageContainer = { removeChild: jest.fn() };
        painter.turtles.stage = { removeChild: jest.fn() };

        painter.doClearMedia();

        expect(mockGif.stop).toHaveBeenCalled();
        expect(painter.turtle._activeGifId).toBeNull();
        expect(painter.turtle.imageContainer.removeChild).toHaveBeenCalledWith(mockGif);
        expect(painter.turtle.imageContainer.removeChild).toHaveBeenCalledWith(mockImg);
        expect(painter.turtles.stage.removeChild).toHaveBeenCalledWith(mockGif);
        expect(painter.turtles.stage.removeChild).toHaveBeenCalledWith(mockImg);
        expect(painter.turtle.media).toEqual([]);
        expect(painter.activity.refreshCanvas).toHaveBeenCalled();
    });

    test("doClear should reset properties based on flags", () => {
        painter.turtle.name = "not_start";
        painter.turtle.skinChanged = true;
        painter.turtle._bitmap = { rotation: 0 };
        painter.turtles.c1ctx = { beginPath: jest.fn(), clearRect: jest.fn() };

        painter.doClear(true, true, true);

        expect(painter.turtle.x).toBe(0);
        expect(painter.turtle.y).toBe(0);
        expect(painter.turtle.rename).toHaveBeenCalledWith("start");
        expect(painter.turtle.doTurtleShell).toHaveBeenCalled();
        expect(painter.turtle._bitmap.rotation).toBe(0);
    });

    test("doScrollXY should create canvas1 if not exists, draw under active pens", () => {
        const turtle1 = {
            inTrash: false,
            painter: {
                penState: true,
                stroke: 5,
                _processColor: jest.fn()
            },
            container: { x: 10, y: 20 }
        };
        const turtleInTrash = {
            inTrash: true
        };
        const turtlePenUp = {
            inTrash: false,
            painter: {
                penState: false
            }
        };

        const list = [turtle1, turtleInTrash, turtlePenUp];
        painter.turtles.getTurtleCount = jest.fn(() => list.length);
        painter.turtles.getTurtle = jest.fn(i => list[i]);

        painter.doScrollXY(10, 20);

        expect(painter.turtles.canvas1).toBeDefined();
        expect(turtle1.painter._processColor).toHaveBeenCalled();
        expect(painter.turtles.gx).toBe(390); // (1600 - 800) / 2 - 10
        expect(painter.turtles.gy).toBe(280); // (1200 - 600) / 2 - 20
        expect(mockTurtle.ctx.beginPath).toHaveBeenCalled();
        expect(mockTurtle.ctx.moveTo).toHaveBeenCalledWith(20, 40); // 10+10, 20+20
        expect(mockTurtle.ctx.lineTo).toHaveBeenCalledWith(10, 20);
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();

        // Past the edge of the buffer, the scroll recenters instead of stopping
        painter.doScrollXY(1000, 1000);
        expect(painter.turtles.gx).toBe(400);
        expect(painter.turtles.gy).toBe(300);
    });

    test("doScrollXY with negative values keeps the read inside the scroll buffer", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(scratchCtx);

        painter.doScrollXY(-100, -100);
        expect(painter.turtles.c1ctx).toBe(bufferCtx);
        expect(painter.turtles.canvas1.width).toBe(1600);
        expect(painter.turtles.canvas1.height).toBe(1200);
        expect(bufferCtx.clearRect).toHaveBeenCalledWith(400, 300, 800, 600);
        expect(bufferCtx.drawImage).toHaveBeenCalledWith(mockTurtle.ctx.canvas, 400, 300);
        expect(mockTurtle.ctx.drawImage).toHaveBeenLastCalledWith(
            painter.turtles.canvas1,
            500,
            400,
            800,
            600,
            0,
            0,
            800,
            600
        );
        expect(mockTurtle.ctx.getImageData).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.putImageData).not.toHaveBeenCalled();

        painter.doScrollXY(-1000, -1000);
        expect(mockTurtle.ctx.drawImage).toHaveBeenLastCalledWith(
            painter.turtles.canvas1,
            400,
            300,
            800,
            600,
            0,
            0,
            800,
            600
        );
    });

    test("doScrollXY preserves pixel-replacement compositing semantics and restores context state", () => {
        const bufferModes = [];
        const bufferSmoothing = [];
        const bufferCallOrder = [];
        const bufferCtx = {
            globalCompositeOperation: "multiply",
            imageSmoothingEnabled: true,
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(() => {
                bufferCallOrder.push("clearRect");
                bufferModes.push(bufferCtx.globalCompositeOperation);
                bufferSmoothing.push(bufferCtx.imageSmoothingEnabled);
            }),
            drawImage: jest.fn(() => {
                bufferCallOrder.push("drawImage");
                bufferModes.push(bufferCtx.globalCompositeOperation);
                bufferSmoothing.push(bufferCtx.imageSmoothingEnabled);
            })
        };
        const viewModes = [];
        const viewSmoothing = [];
        mockTurtle.ctx.globalCompositeOperation = "screen";
        mockTurtle.ctx.imageSmoothingEnabled = true;
        mockTurtle.ctx.drawImage = jest.fn(() => {
            viewModes.push(mockTurtle.ctx.globalCompositeOperation);
            viewSmoothing.push(mockTurtle.ctx.imageSmoothingEnabled);
        });
        HTMLCanvasElement.prototype.getContext.mockReturnValueOnce(bufferCtx);

        painter.doScrollXY(10, 20);

        expect(bufferCallOrder).toEqual(["clearRect", "drawImage"]);
        expect(bufferModes).toEqual(["source-over", "source-over"]);
        expect(bufferSmoothing).toEqual([false, false]);
        expect(bufferCtx.globalCompositeOperation).toBe("multiply");
        expect(bufferCtx.imageSmoothingEnabled).toBe(true);
        expect(viewModes).toEqual(["copy"]);
        expect(viewSmoothing).toEqual([false]);
        expect(mockTurtle.ctx.globalCompositeOperation).toBe("screen");
        expect(mockTurtle.ctx.imageSmoothingEnabled).toBe(true);
    });

    test("doScrollXY disables imageSmoothingEnabled during resize and recenter blits and restores it", () => {
        const recenterScratchSmoothing = [];
        const resizeScratchSmoothing = [];
        const bufferSmoothing = [];
        const resizedBufferSmoothing = [];
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            imageSmoothingEnabled: true,
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn(() => bufferSmoothing.push(bufferCtx.imageSmoothingEnabled))
        };
        const recenterScratchCtx = {
            imageSmoothingEnabled: true,
            clearRect: jest.fn(),
            drawImage: jest.fn(() =>
                recenterScratchSmoothing.push(recenterScratchCtx.imageSmoothingEnabled)
            )
        };
        const resizeScratchCtx = {
            imageSmoothingEnabled: true,
            clearRect: jest.fn(),
            drawImage: jest.fn(() =>
                resizeScratchSmoothing.push(resizeScratchCtx.imageSmoothingEnabled)
            )
        };
        const resizedBufferCtx = {
            globalCompositeOperation: "source-over",
            imageSmoothingEnabled: true,
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn(() =>
                resizedBufferSmoothing.push(resizedBufferCtx.imageSmoothingEnabled)
            )
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(recenterScratchCtx)
            .mockReturnValueOnce(resizeScratchCtx)
            .mockReturnValueOnce(resizedBufferCtx);

        // Trigger recenter preservation
        painter.doScrollXY(10, 20);
        painter.doScrollXY(1000, 1000);
        expect(recenterScratchSmoothing).toEqual([false]);
        expect(recenterScratchCtx.imageSmoothingEnabled).toBe(true);
        expect(bufferSmoothing.every(v => v === false)).toBe(true);
        expect(bufferCtx.imageSmoothingEnabled).toBe(true);

        // Trigger resize preservation
        mockTurtle.ctx.canvas.width = 1920;
        mockTurtle.ctx.canvas.height = 1080;
        painter.doScrollXY(10, 0);
        expect(resizeScratchSmoothing).toEqual([false]);
        expect(resizeScratchCtx.imageSmoothingEnabled).toBe(true);
        expect(resizedBufferSmoothing.every(v => v === false)).toBe(true);
        expect(resizedBufferCtx.imageSmoothingEnabled).toBe(true);
    });

    test("doScrollXY keeps smoothing disabled and logical coordinates intact across 11 integer and 15 fractional round-trips", () => {
        const bufferSmoothing = [];
        const viewSmoothing = [];
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            imageSmoothingEnabled: true,
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn(() => bufferSmoothing.push(bufferCtx.imageSmoothingEnabled))
        };
        mockTurtle.ctx.imageSmoothingEnabled = true;
        mockTurtle.ctx.drawImage = jest.fn(() =>
            viewSmoothing.push(mockTurtle.ctx.imageSmoothingEnabled)
        );
        HTMLCanvasElement.prototype.getContext.mockReturnValueOnce(bufferCtx);

        // 11 integer round-trips (Bug 1 regression)
        for (let i = 0; i < 11; i++) {
            painter.doScrollXY(20, 10);
            painter.doScrollXY(-20, -10);
        }
        expect(painter.turtles.gx).toBe(400);
        expect(painter.turtles.gy).toBe(300);
        expect(bufferSmoothing.every(v => v === false)).toBe(true);
        expect(viewSmoothing.every(v => v === false)).toBe(true);

        // 15 fractional round-trips (Bug 2 regression)
        bufferSmoothing.length = 0;
        viewSmoothing.length = 0;
        for (let i = 0; i < 15; i++) {
            painter.doScrollXY(0.5, 0);
        }
        expect(painter.turtles.gx).toBe(392.5);
        for (let i = 0; i < 15; i++) {
            painter.doScrollXY(-0.5, 0);
        }
        expect(painter.turtles.gx).toBe(400);
        expect(painter.turtles.gy).toBe(300);
        expect(bufferSmoothing.every(v => v === false)).toBe(true);
        expect(viewSmoothing.every(v => v === false)).toBe(true);
        expect(bufferCtx.imageSmoothingEnabled).toBe(true);
        expect(mockTurtle.ctx.imageSmoothingEnabled).toBe(true);
    });

    test("doScrollXY keeps scrolling past the edge of the scroll buffer", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(scratchCtx);

        for (let i = 0; i < 40; i++) {
            painter.doScrollXY(10, 0);
        }
        expect(painter.turtles.gx).toBe(0);
        expect(bufferCtx.clearRect).not.toHaveBeenCalledWith(0, 0, 1600, 1200);

        // The next scroll would leave the buffer: its contents move 410 px right,
        // so the drawing keeps moving and the view is back in the middle
        bufferCtx.drawImage.mockClear();
        painter.doScrollXY(10, 0);
        expect(scratchCtx.clearRect).toHaveBeenCalledWith(0, 0, 1600, 1200);
        expect(scratchCtx.drawImage).toHaveBeenCalledWith(painter.turtles.canvas1, 0, 0);
        expect(bufferCtx.clearRect).toHaveBeenCalledWith(0, 0, 1600, 1200);
        const recenterCall = bufferCtx.drawImage.mock.calls[1];
        expect(recenterCall[1]).toBe(410);
        expect(recenterCall[2]).toBe(0);
        // Transient scratch canvas backing store is released immediately after use
        expect(recenterCall[0].width).toBe(0);
        expect(recenterCall[0].height).toBe(0);
        expect(mockTurtle.ctx.drawImage).toHaveBeenLastCalledWith(
            painter.turtles.canvas1,
            400,
            300,
            800,
            600,
            0,
            0,
            800,
            600
        );
        expect(painter.turtles.gx).toBe(400);
        expect(painter.turtles.gy).toBe(300);

        painter.doScrollXY(10, 0);
        expect(painter.turtles.gx).toBe(390);
    });

    test("doScrollXY recenters only the axis that leaves the buffer and keeps fractions", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(scratchCtx);

        // A half-pixel vertical scroll, then a horizontal scroll past the edge
        painter.doScrollXY(0, 0.5);
        expect(painter.turtles.gy).toBe(299.5);
        painter.doScrollXY(400.5, 0);

        // x moves back by whole pixels and keeps its half pixel; y does not move.
        // Blits truncate to integer pixel coordinates for crisp 1:1 copies.
        const recenterCall =
            bufferCtx.drawImage.mock.calls[bufferCtx.drawImage.mock.calls.length - 1];
        expect(recenterCall[1]).toBe(401);
        expect(recenterCall[2]).toBe(0);
        expect(painter.turtles.gx).toBe(400.5);
        expect(painter.turtles.gy).toBe(299.5);
        expect(mockTurtle.ctx.drawImage).toHaveBeenLastCalledWith(
            painter.turtles.canvas1,
            400,
            299,
            800,
            600,
            0,
            0,
            800,
            600
        );
    });

    test("doClear with resetPosition moves the scroll back to the middle of the buffer", () => {
        painter.doScrollXY(-300, -200);
        expect(painter.turtles.gx).toBe(700);

        painter.doClear(false, false, true);
        expect(painter.turtles.gx).toBe(400);
        expect(painter.turtles.gy).toBe(300);
    });

    test("doScrollXY uses drawImage without CPU pixel readbacks or willReadFrequently", () => {
        painter.doScrollXY(10, 20);
        expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith("2d");
        expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalledWith("2d", {
            willReadFrequently: true
        });
        expect(mockTurtle.ctx.getImageData).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.putImageData).not.toHaveBeenCalled();
    });

    test("doScrollXY grows canvas1 when viewport expands, preserves artwork offset, and releases scratch", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const resizedBufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(scratchCtx)
            .mockReturnValueOnce(resizedBufferCtx);

        painter.doScrollXY(10, 20);
        expect(painter.turtles.canvas1.width).toBe(1600);
        expect(painter.turtles.canvas1.height).toBe(1200);
        expect(painter.turtles.gx).toBe(390);
        expect(painter.turtles.gy).toBe(280);

        // Simulate maximizing the window after the buffer was created at 800x600
        mockTurtle.ctx.canvas.width = 1920;
        mockTurtle.ctx.canvas.height = 1080;

        painter.doScrollXY(10, 0);
        expect(painter.turtles.canvas1.width).toBe(3840);
        expect(painter.turtles.canvas1.height).toBe(2160);
        // offsetX = (3840 - 1600) / 2 = 1120, offsetY = (2160 - 1200) / 2 = 480
        expect(scratchCtx.drawImage).toHaveBeenCalledWith(painter.turtles.canvas1, 0, 0);
        // Clear old-buffer destination rect before drawing scratch so alpha is preserved
        expect(resizedBufferCtx.clearRect).toHaveBeenCalledWith(1120, 480, 1600, 1200);
        const clearOrder = resizedBufferCtx.clearRect.mock.invocationCallOrder[0];
        const drawOrder = resizedBufferCtx.drawImage.mock.invocationCallOrder[0];
        expect(clearOrder).toBeLessThan(drawOrder);
        const resizeCopyCall = resizedBufferCtx.drawImage.mock.calls[0];
        expect(resizeCopyCall[1]).toBe(1120);
        expect(resizeCopyCall[2]).toBe(480);
        expect(resizeCopyCall[0].width).toBe(0);
        expect(resizeCopyCall[0].height).toBe(0);
        expect(painter.turtles.gx).toBe(1500); // 390 + 1120 - 10
        expect(painter.turtles.gy).toBe(760); // 280 + 480

        // Subsequent scroll stays inside buffer without recentering
        resizedBufferCtx.clearRect.mockClear();
        painter.doScrollXY(10, 0);
        expect(resizedBufferCtx.clearRect).not.toHaveBeenCalledWith(0, 0, 3840, 2160);
        expect(painter.turtles.gx).toBe(1490);
    });

    test("doScrollXY preserves canvas1 when scratch context cannot be created on recenter or resize", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(null)
            .mockReturnValueOnce(null);

        mockTurtle.painter = painter;
        mockTurtle.inTrash = false;
        mockTurtle.turtles.getTurtleCount.mockReturnValue(1);
        mockTurtle.turtles.getTurtle.mockReturnValue(mockTurtle);

        painter.doScrollXY(10, 20);
        expect(painter.turtles.gx).toBe(390);
        expect(painter.turtles.gy).toBe(280);
        painter.doPenDown();
        mockTurtle.container.x = 100;
        mockTurtle.container.y = 100;
        bufferCtx.clearRect.mockClear();
        mockTurtle.ctx.drawImage.mockClear();
        mockTurtle.ctx.moveTo.mockClear();
        mockTurtle.ctx.lineTo.mockClear();
        mockTurtle.ctx.stroke.mockClear();

        // Attempt recenter with null scratch context: offsets must be restored
        // and no movement trail should be drawn for the cancelled scroll.
        painter.doScrollXY(1000, 1000);
        expect(bufferCtx.clearRect).not.toHaveBeenCalledWith(0, 0, 1600, 1200);
        expect(painter.turtles.canvas1.width).toBe(1600);
        expect(painter.turtles.canvas1.height).toBe(1200);
        expect(painter.turtles.gx).toBe(390);
        expect(painter.turtles.gy).toBe(280);
        expect(mockTurtle.ctx.moveTo).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.lineTo).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.stroke).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.drawImage).toHaveBeenCalledWith(
            painter.turtles.canvas1,
            390,
            280,
            800,
            600,
            0,
            0,
            800,
            600
        );

        // Next successful scroll at the current viewport updates gx/gy and draws cleanly
        painter.doScrollXY(10, 0);
        expect(painter.turtles.gx).toBe(380);
        expect(painter.turtles.gy).toBe(280);
        expect(mockTurtle.ctx.moveTo).toHaveBeenCalledWith(110, 100);
        expect(mockTurtle.ctx.lineTo).toHaveBeenCalledWith(100, 100);
        expect(mockTurtle.ctx.stroke).toHaveBeenCalledTimes(1);

        // Attempt resize with null scratch context: must abort before destructive
        // write-back or recentering so retained buffer pixels and offsets stay intact.
        bufferCtx.clearRect.mockClear();
        bufferCtx.drawImage.mockClear();
        mockTurtle.ctx.drawImage.mockClear();
        mockTurtle.ctx.canvas.width = 1920;
        mockTurtle.ctx.canvas.height = 1080;
        painter.doScrollXY(10, 0);
        expect(painter.turtles.canvas1.width).toBe(1600);
        expect(painter.turtles.canvas1.height).toBe(1200);
        expect(painter.turtles.gx).toBe(380);
        expect(painter.turtles.gy).toBe(280);
        expect(bufferCtx.clearRect).not.toHaveBeenCalled();
        expect(bufferCtx.drawImage).not.toHaveBeenCalled();
        expect(mockTurtle.ctx.drawImage).not.toHaveBeenCalled();
    });

    test("doScrollXY aborts cleanly when initial scroll buffer context is null and retries later", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(null)
            .mockReturnValueOnce(bufferCtx);

        painter.turtles.gx = 0;
        painter.turtles.gy = 0;
        painter.doScrollXY(10, 20);
        expect(painter.turtles.canvas1).toBeUndefined();
        expect(painter.turtles.c1ctx).toBeUndefined();
        expect(painter.turtles.gx).toBe(0);
        expect(painter.turtles.gy).toBe(0);

        painter.doScrollXY(10, 20);
        expect(painter.turtles.canvas1).not.toBeNull();
        expect(painter.turtles.c1ctx).toBe(bufferCtx);
        expect(painter.turtles.gx).toBe(390);
        expect(painter.turtles.gy).toBe(280);
    });

    test("restoreScrollBuffer keeps restoration pending when buffer growth fails", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(null)
            .mockReturnValueOnce(scratchCtx)
            .mockReturnValueOnce(bufferCtx);

        painter.doScrollXY(10, 20);
        mockTurtle.ctx.canvas.width = 1920;
        mockTurtle.ctx.canvas.height = 1080;
        bufferCtx.clearRect.mockClear();
        bufferCtx.drawImage.mockClear();
        mockTurtle.ctx.drawImage.mockClear();

        expect(painter.restoreScrollBuffer()).toBe(false);
        expect(painter.turtles._scrollBufferRestorePending).toBe(true);
        expect(mockTurtle.ctx.drawImage).not.toHaveBeenCalled();

        // Subsequent scroll retries restore first and succeeds once scratch is available
        painter.doScrollXY(10, 0);
        expect(painter.turtles._scrollBufferRestorePending).toBe(false);
        expect(painter.turtles.canvas1.width).toBe(3840);
        expect(painter.turtles.canvas1.height).toBe(2160);
    });

    test("doClear clears exact canvas1 dimensions even when viewport shrinks below buffer", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            beginPath: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const resizedBufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            beginPath: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(scratchCtx)
            .mockReturnValueOnce(resizedBufferCtx);

        painter.doScrollXY(10, 20);
        // Grow buffer to 3840x2160
        mockTurtle.ctx.canvas.width = 1920;
        mockTurtle.ctx.canvas.height = 1080;
        painter.doScrollXY(0, 0);
        expect(painter.turtles.canvas1.width).toBe(3840);
        expect(painter.turtles.canvas1.height).toBe(2160);

        // Shrink viewport so buffer differs from 2x viewport
        mockTurtle.ctx.canvas.width = 800;
        mockTurtle.ctx.canvas.height = 600;
        resizedBufferCtx.clearRect.mockClear();

        painter.doClear(false, false, false);
        expect(resizedBufferCtx.clearRect).toHaveBeenCalledWith(0, 0, 3840, 2160);
    });

    test("doClear with preserveScrollBuffer keeps canvas1 pixels and scroll offsets across resize", () => {
        const bufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            beginPath: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const scratchCtx = {
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        const resizedBufferCtx = {
            globalCompositeOperation: "source-over",
            rect: jest.fn(),
            fill: jest.fn(),
            beginPath: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        HTMLCanvasElement.prototype.getContext
            .mockReturnValueOnce(bufferCtx)
            .mockReturnValueOnce(scratchCtx)
            .mockReturnValueOnce(resizedBufferCtx);

        painter.doScrollXY(10, 20);
        expect(painter.turtles.gx).toBe(390);
        expect(painter.turtles.gy).toBe(280);
        bufferCtx.clearRect.mockClear();
        mockTurtle.ctx.drawImage.mockClear();

        // Simulate _onResize(): preserve buffer while clearing overlay, grow overlay, then restore
        painter.doClear(false, false, true, true);
        expect(painter.turtles.gx).toBe(390);
        expect(painter.turtles.gy).toBe(280);
        expect(bufferCtx.clearRect).not.toHaveBeenCalled();

        mockTurtle.ctx.canvas.width = 1920;
        mockTurtle.ctx.canvas.height = 1080;
        painter.restoreScrollBuffer();

        // Buffer grows to 3840x2160, offsets shift by (1120, 480) -> (1510, 760),
        // and the resized overlay receives the retained canvas1 region before any scroll write-back.
        expect(painter.turtles.canvas1.width).toBe(3840);
        expect(painter.turtles.canvas1.height).toBe(2160);
        expect(painter.turtles.gx).toBe(1510);
        expect(painter.turtles.gy).toBe(760);
        expect(mockTurtle.ctx.drawImage).toHaveBeenCalledWith(
            painter.turtles.canvas1,
            1510,
            760,
            1920,
            1080,
            0,
            0,
            1920,
            1080
        );
    });

    test("restoreScrollBuffer is a no-op when canvas1 has not been allocated yet", () => {
        mockTurtle.ctx.drawImage.mockClear();
        painter.restoreScrollBuffer();
        expect(mockTurtle.ctx.drawImage).not.toHaveBeenCalled();
    });

    test("scrolls retained pen pixels without baking transient GIF frames into artwork", () => {
        const image = { width: 800, height: 600, data: [] };
        const compositor = {
            active: true,
            getPenImageData: jest.fn(() => image),
            prepareScroll: jest.fn(),
            finishScroll: jest.fn()
        };
        mockTurtle.activity.gifAnimator = { getCompositor: jest.fn(() => compositor) };

        painter.doScrollXY(10, 20);

        expect(compositor.getPenImageData).toHaveBeenCalledWith(0, 0, 800, 600);
        expect(compositor.prepareScroll).toHaveBeenCalledWith(painter.turtles.canvas1, 400, 300);
        expect(compositor.finishScroll).toHaveBeenCalledWith(expect.anything(), 390, 280, 0, 0);
        expect(mockTurtle.ctx.getImageData).not.toHaveBeenCalledWith(0, 0, 800, 600);
    });

    test.each([
        ["NaN dx", [NaN, 10]],
        ["NaN dy", [10, NaN]],
        ["Infinity dx", [Infinity, 10]],
        ["-Infinity dy", [10, -Infinity]],
        ["null dx", [null, 10]],
        ["undefined dx", [undefined, 10]],
        ["undefined dy", [10, undefined]],
        ["both omitted", []],
        ["blank string", ["", 10]],
        ["whitespace string", [10, "   "]],
        ["boolean true", [true, 10]],
        ["boolean false", [10, false]]
    ])("doScrollXY rejects %s inputs and avoids mutating scroll offsets", (_label, coords) => {
        painter.turtles.gx = 400;
        painter.turtles.gy = 300;
        mockTurtle.turtles.activity.errorMsg.mockClear();

        painter.doScrollXY(...coords);
        expect(mockTurtle.turtles.activity.errorMsg).toHaveBeenCalledWith(NANERRORMSG);
        expect(painter.turtles.gx).toBe(400);
        expect(painter.turtles.gy).toBe(300);
    });
});

describe("Additional Robustness & Missing Coverage Tests", () => {
    let painter;
    let mockTurtle;

    beforeEach(() => {
        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("_doArcPart trajectory math updates coordinates and orientation correctly", () => {
        mockTurtle.container = { x: 100, y: 100 };
        mockTurtle.orientation = 90;
        mockTurtle.turtles.screenX2turtleX = jest.fn(x => x);
        mockTurtle.turtles.screenY2turtleY = jest.fn(y => y);
        mockTurtle.turtles.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtles.turtleY2screenY = jest.fn(y => y);

        painter._doArcPart(90, 50);

        expect(mockTurtle.container.x).toBeCloseTo(150);
        expect(mockTurtle.container.y).toBeCloseTo(50);
        expect(mockTurtle.orientation).toBe(180);
    });

    test("_doArcPart anticlockwise trajectory updates coordinates and orientation correctly", () => {
        mockTurtle.container = { x: 100, y: 100 };
        mockTurtle.orientation = 90;
        mockTurtle.turtles.screenX2turtleX = jest.fn(x => x);
        mockTurtle.turtles.screenY2turtleY = jest.fn(y => y);
        mockTurtle.turtles.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtles.turtleY2screenY = jest.fn(y => y);

        painter._doArcPart(-90, 50);

        expect(mockTurtle.container.x).toBeCloseTo(150);
        expect(mockTurtle.container.y).toBeCloseTo(150);
        expect(mockTurtle.orientation).toBe(0);
    });

    test("_getCanvasDimensions reads the current canvas", () => {
        expect(painter._getCanvasDimensions()).toEqual({ width: 800, height: 600 });
        mockTurtle.ctx.canvas = { width: 1200, height: 1000 };
        expect(painter._getCanvasDimensions()).toEqual({ width: 1200, height: 1000 });
    });

    test("canvas dimensions update when the same canvas is resized", () => {
        expect(painter._getCanvasDimensions()).toEqual({ width: 800, height: 600 });
        mockTurtle.ctx.canvas.width = 1200;
        expect(painter._getCanvasDimensions()).toEqual({ width: 1200, height: 600 });
        mockTurtle.ctx.canvas.height = 730;
        expect(painter._getCanvasDimensions()).toEqual({ width: 1200, height: 730 });
    });

    test("canvas dimensions update when the same canvas shrinks", () => {
        expect(painter._getCanvasDimensions()).toEqual({ width: 800, height: 600 });
        mockTurtle.ctx.canvas.width = 500;
        expect(painter._getCanvasDimensions()).toEqual({ width: 500, height: 600 });
        mockTurtle.ctx.canvas.height = 400;
        expect(painter._getCanvasDimensions()).toEqual({ width: 500, height: 400 });
    });

    test("doForward wraps at the new boundary after the same canvas shrinks", () => {
        painter.wrap = true;
        mockTurtle.ctx.canvas.height = 800;
        painter._getCanvasDimensions();
        mockTurtle.ctx.canvas.height = 600;
        mockTurtle.container.y = 595;
        mockTurtle.orientation = 0;

        painter.doForward(10);
        expect(mockTurtle.container.y).toBe(5);
    });

    test("doForward with wrap ON and negative steps wrapping backwards out of bounds", () => {
        painter.wrap = true;
        mockTurtle.container.x = 5;
        mockTurtle.orientation = 90;
        mockTurtle.turtleX2screenX = jest.fn(x => x);
        mockTurtle.turtleY2screenY = jest.fn(y => y);

        painter.doForward(-15);
        expect(mockTurtle.container.x).toBe(790);
    });

    test("doClear calls clearRect with correct canvas bounds for main canvas and scroll canvas", () => {
        const clearRectSpy = jest.spyOn(mockTurtle.ctx, "clearRect");
        painter.turtles.c1ctx = { beginPath: jest.fn(), clearRect: jest.fn() };
        painter.turtles.getIndexOfTurtle = jest.fn(() => 0);

        painter.doClear(true, false, false);

        expect(clearRectSpy).toHaveBeenCalledWith(0, 0, 800, 600);
        expect(painter.turtles.c1ctx.clearRect).toHaveBeenCalledWith(0, 0, 1600, 1200);
    });
    test("_doArcPart with fillState false applies stroke/lineCap", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        painter._fillState = false;
        painter.doArc(45, 20);
        expect(mockTurtle.ctx.lineWidth).toBe(painter.stroke);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });

    test("_arc pen-up fallback just moves to point", () => {
        painter._penDown = false;
        painter._arc(0, 0, 0, 0, 100, 200, 10, 0, Math.PI, false, false);
        expect(mockTurtle.ctx.moveTo).toHaveBeenCalledWith(100, 200);
    });

    test("_arc clockwise diff-normalization (diff < 0)", () => {
        painter._penDown = true;
        painter._hollowState = false;
        painter._arc(0, 0, 0, 0, 100, 200, 10, Math.PI * 1.5, Math.PI * 0.5, false, false);
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();
    });

    test("_arc anticlockwise diff-normalization (diff > 0)", () => {
        painter._penDown = true;
        painter._hollowState = false;
        painter._arc(0, 0, 0, 0, 100, 200, 10, Math.PI * 0.5, Math.PI * 1.5, true, false);
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();
    });

    test("doBezier hollow branch: degreesFinal negative gets normalized", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        painter._penDown = true;
        painter._hollowState = true;
        painter.setControlPoint1([10, 10]);
        painter.setControlPoint2([5, -5]);
        painter.doBezier(0, -20);
        expect(mockTurtle.ctx.stroke).toHaveBeenCalled();
    });

    test("doSetXY applies lineCap when ctx starts mismatched", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        painter.doSetXY(50, 60);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });

    test("doBezier non-hollow branch applies lineWidth/lineCap when ctx starts mismatched", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        painter._penDown = true;
        painter._hollowState = false;
        painter.setControlPoint1([10, 10]);
        painter.setControlPoint2([20, 20]);
        painter.doBezier(30, 30);
        expect(mockTurtle.ctx.lineWidth).toBe(painter.stroke);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });

    test("doScrollXY applies lineWidth/lineCap for pen-down turtles when ctx starts mismatched", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        const turtle1 = {
            inTrash: false,
            painter: { penState: true, stroke: 5, _processColor: jest.fn() },
            container: { x: 10, y: 20 }
        };
        painter.turtles.getTurtleCount = jest.fn(() => 1);
        painter.turtles.getTurtle = jest.fn(() => turtle1);
        painter.doScrollXY(10, 20);
        expect(mockTurtle.ctx.lineWidth).toBe(5);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });

    test("_move hollow branch applies lineCap when called directly with mismatched ctx", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        painter._penDown = true;
        painter._hollowState = true;
        painter._move(0, 0, 100, 200, false);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });

    test("_arc hollow branch applies lineCap when called directly with mismatched ctx", () => {
        mockTurtle.ctx.lineWidth = 999;
        mockTurtle.ctx.lineCap = "butt";
        painter._penDown = true;
        painter._hollowState = true;
        painter._arc(0, 0, 0, 0, 100, 200, 10, 0, Math.PI, false, false);
        expect(mockTurtle.ctx.lineCap).toBe("round");
    });
});

describe("Canvas color representation (regression: turtle colors lost on Run)", () => {
    // The mocks at the top of this file stub getMunsellColor() and hex2rgb()
    // with constant return values, which hides any format mismatch between the
    // code that writes _canvasColor and the code that reads it. These tests
    // deliberately restore the real implementations.
    const realUtils = require("../utils/utils-logic.js");
    let painter;
    let mockTurtle;
    let savedHex2rgb;
    let savedGetMunsellColor;

    // The real getMunsellColor(20, 50, 100) from js/utils/munsell.js.
    const MUNSELL_HEX = "#b06d00";

    beforeEach(() => {
        savedHex2rgb = global.hex2rgb;
        savedGetMunsellColor = global.getMunsellColor;
        global.hex2rgb = realUtils.hex2rgb;
        global.getMunsellColor = jest.fn(() => MUNSELL_HEX);

        setupRafMock();
        mockTurtle = createMockTurtle();
        painter = new Painter(mockTurtle);
    });

    afterEach(() => {
        global.hex2rgb = savedHex2rgb;
        global.getMunsellColor = savedGetMunsellColor;
        teardownRafMock();
        jest.clearAllMocks();
    });

    test("the default pen color draws as red, not black", () => {
        painter._processColor();

        expect(mockTurtle.ctx.strokeStyle).toBe("rgba(255,0,49,1)");
    });

    test("drawing after doClear keeps the turtle's color instead of going black", () => {
        // This is the Run path: the toolbar clears every turtle before running,
        // and every stroke afterwards came out black.
        painter.turtles.c1ctx = { beginPath: jest.fn(), clearRect: jest.fn() };
        painter.doClear(true, false, false);

        painter._processColor();

        expect(mockTurtle.ctx.strokeStyle).toBe("rgba(176,109,0,1)");
        expect(mockTurtle.ctx.strokeStyle).not.toBe("rgba(0,0,0,1)");
        expect(mockTurtle.ctx.fillStyle).toBe("rgba(176,109,0,1)");
    });

    test("doClear leaves _canvasColor in the same hex form the doSet* methods use", () => {
        painter.turtles.c1ctx = { beginPath: jest.fn(), clearRect: jest.fn() };
        painter.doClear(true, false, false);

        expect(painter._canvasColor).toBe(MUNSELL_HEX);
    });

    test("_processColor applies the pen alpha to a hex canvas color", () => {
        painter._canvasColor = MUNSELL_HEX;
        painter._canvasAlpha = 0.5;

        painter._processColor();

        expect(mockTurtle.ctx.strokeStyle).toBe("rgba(176,109,0,0.5)");
    });

    test("_processColor tolerates an rgba canvas color and still applies the alpha", () => {
        painter._canvasColor = "rgba(176,109,0,1)";
        painter._canvasAlpha = 0.25;

        painter._processColor();

        expect(mockTurtle.ctx.strokeStyle).toBe("rgba(176,109,0,0.25)");
    });

    test("closeSVG emits a well-formed rgb() color from a hex canvas color", () => {
        painter._canvasColor = MUNSELL_HEX;
        painter._canvasAlpha = 1;
        painter._svgPath = true;
        painter._fillState = true;
        painter.svgOutput = "M 0,0 ";

        painter.closeSVG();

        expect(painter.svgOutput).toContain("fill:rgb(176,109,0);");
        expect(painter.svgOutput).toContain("stroke:rgb(176,109,0);");
    });

    test("closeSVG still handles an rgba canvas color", () => {
        painter._canvasColor = "rgba(176,109,0,1)";
        painter._canvasAlpha = 1;
        painter._svgPath = true;
        painter._fillState = false;
        painter.svgOutput = "M 0,0 ";

        painter.closeSVG();

        expect(painter.svgOutput).toContain("stroke:rgb(176,109,0);");
    });

    test("doStartFill closes any open SVG path before starting the fill path", () => {
        painter._canvasColor = "#ff0000";
        painter._canvasAlpha = 1;
        painter._svgPath = true;
        painter._fillState = false;
        painter.svgOutput = "M 0,0 L 100,0 ";

        painter.doStartFill();

        expect(painter._fillState).toBe(true);
        expect(painter._svgPath).toBe(false);
        expect(painter.svgOutput).toContain("fill:none;");
        expect(painter.svgOutput).toContain("stroke:rgb(255,0,0);");
    });
});
