/**
 * @file This contains the prototype of the Turtle's Painter component.
 * @author Walter Bender
 *
 * @copyright 2014-2020 Walter Bender
 * @copyright 2020 Anindya Kundu
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of the
 * The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

/*
   global _, getMunsellColor, getcolor, hex2rgb, isValidHex, STROKECOLORS,
   FILLCOLORS, TURTLESVG, WRAP, clampNumber
 */

/*
   Global locations
   - js/utils/utils.js
        _
   - js/utils/munsell.js
        getMunsellColor, getcolor
   - js/utils/utils.js
        hex2rgb, isValidHex
   - js/artwork.js
        STROKECOLORS, FILLCOLORS, TURTLESVG
   - js/toolbar.js
        WRAP
 */

// constants
const DEFAULTCOLOR = 0;
const DEFAULTVALUE = 50; // also used in turtles.js
const DEFAULTCHROMA = 100; // also used in turtles.js
const DEFAULTSTROKE = 5;
const DEFAULTFONT = "sans-serif"; // also used in PenBlocks.js
/**
 * Multiplier for scroll buffer canvas size relative to main canvas.
 * The auxiliary canvas used during scrolling is this many times larger
 * than the main canvas to accommodate scroll operations without losing content.
 */
const SCROLL_CANVAS_SCALE = 3;

/**
 * Upper bound (in degrees) on the angle argument accepted by doArc().
 * doArc() draws in chunks of 90 degrees or less, so its draw loop runs
 * roughly `angle / 90` times; this cap bounds that loop to a few hundred
 * iterations (125 full rotations) regardless of how the angle was supplied
 * (block argument, embedded-in-note playback, or JS-authored code), rather
 * than reusing Wrap Mode's canvas-distance limits, which describe something
 * unrelated to rotation.
 */
const MAX_ARC_ANGLE = 45000;

/**
 * Upper bound on the steps doForward() accepts in Wrap Mode. Wrapping draws the
 * line in 5-step segments in a synchronous loop, and each segment adds to the SVG
 * output, so very large values freeze the page and eventually overflow the SVG
 * string. A million steps takes well under a second and crosses a typical canvas
 * hundreds of times. The limit is fixed rather than derived from the canvas size so
 * that a project behaves the same on every screen. Without wrapping, the line is
 * drawn in one call and no limit is needed.
 */
const MAX_WRAP_STEPS = 1000000;

/**
 * Class pertaining to visual actions for each turtle.
 *
 * @class
 * @classdesc This is the prototype of the Painter for each Turtle component. It owns the
 * per-turtle drawing state and actions. It is mostly view specific and communicates with methods
 * of Turtle and Turtles objects. An action may require updating the state of the Turtle or the
 * Turtles object.
 *
 * Private methods' names begin with underscore '_".
 * Unused methods' names begin with double underscore '__'.
 * Internal functions' names are in PascalCase.
 */

/*exported Painter*/

class Painter {
    /**
     * @constructor
     * @param {Object} turtle - Turtle object
     */
    constructor(turtle) {
        this.turtle = turtle;
        this.turtles = turtle.turtles;
        this.activity = turtle.activity;

        this._svgOutput = "";
        this._svgPath = false;

        // Reset control points and close open SVG path if any
        this.reset();

        this._color = DEFAULTCOLOR;
        this._value = DEFAULTVALUE;
        this._chroma = DEFAULTCHROMA;
        this._stroke = DEFAULTSTROKE;
        this._font = DEFAULTFONT;

        // Kept as a Munsell hex string: _processColor() converts it on every
        // stroke, and converting an already-converted rgba string yields black.
        this._canvasColor = "#ff0031";
        this._canvasAlpha = 1.0;
        this._fillState = false;
        this._hollowState = false;
        this._penDown = true;
        this.wrap = null;

        // Performance optimization: RAF-based canvas updates
        this._pendingCanvasUpdate = false;
        this._rafId = null;
    }

    /**
     * Resets transient bezier control-point and wrap state for consecutive runs.
     * Closes any open SVG path while preserving accumulated SVG output
     * and persistent pen styling attributes (color, value, chroma, stroke, font).
     *
     * @returns {void}
     */
    reset() {
        if (typeof this.closeSVG === "function") {
            this.closeSVG();
        }
        this.cp1x = 0;
        this.cp1y = 100;
        this.cp2x = 100;
        this.cp2y = 100;
        this.wrap = null;
        this._wrapStack = [];
    }

    // ========= Setters, Getters =============================================

    /**
     * @param {String} svgOutput - SVG output
     */
    set svgOutput(svgOutput) {
        this._svgOutput = svgOutput;
    }

    /**
     * @returns {String} SVG output
     */
    get svgOutput() {
        return this._svgOutput;
    }

    /**
     * @param {Number} color
     */
    set color(color) {
        this._color = color;
    }

    /**
     * @returns {Number}
     */
    get color() {
        return this._color;
    }

    /**
     * @param {Number} value
     */
    set value(value) {
        this._value = value;
    }

    /**
     * @returns {Number}
     */
    get value() {
        return this._value;
    }

    /**
     * @param {Number} chroma
     */
    set chroma(chroma) {
        this._chroma = chroma;
    }

    /**
     * @returns {Number}
     */
    get chroma() {
        return this._chroma;
    }

    /**
     * @param {Number} stroke
     */
    set stroke(stroke) {
        this._stroke = stroke;
    }

    /**
     * @returns {Number}
     */
    get stroke() {
        return this._stroke;
    }

    /**
     * @returns {String} font family
     */
    get font() {
        return this._font;
    }

    /**
     * @param {String} canvasColor
     */
    set canvasColor(canvasColor) {
        this._canvasColor = canvasColor;
    }

    /**
     * @returns {String}
     */
    get canvasColor() {
        return this._canvasColor;
    }

    /**
     * @param {Number} canvasAlpha
     */
    set canvasAlpha(canvasAlpha) {
        this._canvasAlpha = canvasAlpha;
    }

    /**
     * @returns {Number}
     */
    get canvasAlpha() {
        return this._canvasAlpha;
    }

    /**
     * @param {Boolean} penState - whether pen is down
     */
    set penState(penState) {
        this._penDown = penState;
    }

    /**
     * @returns {Boolean} whether pen is down
     */
    get penState() {
        return this._penDown;
    }

    /**
     * Schedules a canvas update using requestAnimationFrame for optimal performance.
     * Batches multiple update requests into a single frame to reduce overhead.
     *
     * @private
     */
    _scheduleCanvasUpdate() {
        this.activity.artworkRevision = (this.activity.artworkRevision || 0) + 1;

        if (this._pendingCanvasUpdate) {
            return; // Already scheduled
        }

        this._pendingCanvasUpdate = true;
        this._rafId = requestAnimationFrame(() => {
            this._pendingCanvasUpdate = false;
            this._rafId = null;
            this.activity.refreshCanvas();
        });
    }

    /**
     * Gets the current canvas dimensions.
     *
     * @private
     * @returns {Object} Object with width and height properties
     */
    _getCanvasDimensions() {
        const canvas = this.turtle.ctx.canvas;
        return {
            width: canvas.width,
            height: canvas.height
        };
    }

    // ========= Utilities ====================================================

    /**
     * Checks if x, y is out of ctx.
     *
     * @private
     * @param x - on screen x coordinate
     * @param y - on screen y coordinate
     * @param w - width
     * @param h - height
     */
    _outOfBounds(x, y, w, h) {
        return x > w || x < 0 || y > h || y < 0;
    }

    /**
     * Moves turtle.
     *
     * @private
     * @param ox - the old x-coordinate of the turtle
     * @param oy - the old y-coordinate of the turtle
     * @param x - on screen x coordinate
     * @param y - on screen y coordinate
     * @param invert - boolean value regarding whether coordinates are inverted or not
     * @param linePart - "first", "middle" or "last" when drawing part of a longer line
     */
    _move(ox, oy, x, y, invert, linePart) {
        const turtles = this.turtles;
        const turtlesScale = turtles.scale;

        let nx, ny;
        if (invert) {
            ox = turtles.turtleX2screenX(ox);
            oy = turtles.turtleY2screenY(oy);
            nx = turtles.turtleX2screenX(x);
            ny = turtles.turtleY2screenY(y);
        } else {
            nx = x;
            ny = y;
        }

        // Draw a line if the pen is down
        if (this._penDown && this._hollowState) {
            // Close the current SVG path
            this.closeSVG();
            this._svgPath = true;

            // Save the current stroke width
            const savedStroke = this.stroke;

            // Set XY can move in any direction and Back moves against the mouse's
            // heading, so take the heading from the line itself.
            const lineHeading =
                nx === ox && ny === oy
                    ? this.turtle.orientation
                    : (Math.atan2(nx - ox, oy - ny) * 180) / Math.PI;
            this.stroke = 1;
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }

            // Draw a hollow line
            const step = savedStroke < 3 ? 0.5 : (savedStroke - 2) / 2;

            let capAngleRadians = ((lineHeading - 90) * Math.PI) / 180.0;
            let dx = step * Math.sin(capAngleRadians);
            let dy = -step * Math.cos(capAngleRadians);

            this.turtle.ctx.moveTo(ox + dx, oy + dy);
            const oxScaled = (ox + dx) * turtlesScale;
            const oyScaled = (oy + dy) * turtlesScale;
            this._svgOutput += '<path d="M ' + oxScaled + "," + oyScaled + " ";

            this.turtle.ctx.lineTo(nx + dx, ny + dy);
            let nxScaled = (nx + dx) * turtlesScale;
            let nyScaled = (ny + dy) * turtlesScale;
            this._svgOutput += nxScaled + "," + nyScaled + " ";

            capAngleRadians = ((lineHeading + 90) * Math.PI) / 180.0;
            dx = step * Math.sin(capAngleRadians);
            dy = -step * Math.cos(capAngleRadians);

            let oAngleRadians = (lineHeading / 180) * Math.PI;
            let cx = nx;
            let cy = ny;
            let sa = oAngleRadians - Math.PI;
            let ea = oAngleRadians;

            const steps = Math.max(Math.floor(savedStroke), 1);
            if (this._hasHollowCap(linePart, "last")) {
                this._svgArc(steps, cx, cy, step, sa, ea, false, true);
            } else {
                this._svgMoveTo(nx + dx, ny + dy);
            }

            this.turtle.ctx.lineTo(ox + dx, oy + dy);
            nxScaled = (ox + dx) * turtlesScale;
            nyScaled = (oy + dy) * turtlesScale;
            this._svgOutput += nxScaled + "," + nyScaled + " ";

            capAngleRadians = ((lineHeading - 90) * Math.PI) / 180.0;
            dx = step * Math.sin(capAngleRadians);
            dy = -step * Math.cos(capAngleRadians);

            oAngleRadians = ((lineHeading + 180) / 180) * Math.PI;
            cx = ox;
            cy = oy;
            sa = oAngleRadians - Math.PI;
            ea = oAngleRadians;

            if (this._hasHollowCap(linePart, "first")) {
                const stepsFinal = Math.max(Math.floor(savedStroke), 1);
                this._svgArc(stepsFinal, cx, cy, step, sa, ea, false, true);
            }

            this.closeSVG();

            this.turtle.ctx.stroke();
            this.turtle.ctx.closePath();

            // Restore stroke
            this.stroke = savedStroke;
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }
            this.turtle.ctx.moveTo(nx, ny);
        } else if (this._penDown) {
            const capAngleRadians = (this.turtle.orientation * Math.PI) / 180.0;

            if (linePart) {
                if (this.turtle.ctx.lineCap !== "butt") {
                    this.turtle.ctx.lineCap = "butt";
                }
                if (linePart === "first") {
                    this.turtle.ctx.beginPath();
                    this.turtle.ctx.arc(
                        ox,
                        oy,
                        this.stroke / 2,
                        capAngleRadians,
                        Math.PI + capAngleRadians,
                        false
                    );
                    this.turtle.ctx.fill();
                }

                this.turtle.ctx.beginPath();
                this.turtle.ctx.moveTo(ox, oy);
                this.turtle.ctx.lineTo(nx, ny);
                this.turtle.ctx.stroke();

                if (linePart === "last") {
                    this.turtle.ctx.beginPath();
                    this.turtle.ctx.arc(
                        nx,
                        ny,
                        this.stroke / 2,
                        capAngleRadians,
                        Math.PI + capAngleRadians,
                        true
                    );
                    this.turtle.ctx.fill();
                }
            } else {
                this.turtle.ctx.lineTo(nx, ny);
            }

            if (!this._svgPath) {
                this._svgPath = true;
                const oxScaled = ox * turtlesScale;
                const oyScaled = oy * turtlesScale;
                this._svgOutput += '<path d="M ' + oxScaled + "," + oyScaled + " ";
            }
            const nxScaled = nx * turtlesScale;
            const nyScaled = ny * turtlesScale;
            this._svgOutput += nxScaled + "," + nyScaled + " ";
            if (!linePart) this.turtle.ctx.stroke();
            if (!this._fillState) {
                this.turtle.ctx.closePath();
            }
        } else {
            this.turtle.ctx.moveTo(nx, ny);
        }

        this.turtle.penstrokes.image = this.turtle.canvas;

        // Update turtle position on screen
        this.turtle.container.x = nx;
        this.turtle.container.y = ny;
        if (invert) {
            this.turtle.x = x;
            this.turtle.y = y;
        } else {
            this.turtle.x = turtles.screenX2turtleX(x);
            this.turtle.y = turtles.screenY2turtleY(y);
        }
    }

    /**
     * Whether a hollow line gets its round cap at one end. A line drawn in parts
     * has caps only at its two ends. Inside a fill every part stays closed, since
     * the sides alone have nothing between them to fill.
     *
     * @private
     * @param linePart - "first", "middle" or "last", undefined for a whole line
     * @param end - the part this cap belongs to, "first" or "last"
     */
    _hasHollowCap(linePart, end) {
        return this._fillState || !linePart || linePart === end;
    }

    /**
     * Lifts the pen to a point, on the canvas and in the open SVG path.
     *
     * @private
     * @param x - on screen x coordinate
     * @param y - on screen y coordinate
     */
    _svgMoveTo(x, y) {
        const turtlesScale = this.turtles.scale;
        this.turtle.ctx.moveTo(x, y);
        this._svgOutput += "M " + x * turtlesScale + "," + y * turtlesScale + " ";
    }

    /**
     * Simulate an arc with line segments since Tinkercad cannot.
     *
     * @private
     * @param nsteps - turtle's steps
     * @param cx - x coordinate of center
     * @param cy - y coordinate of center
     * @param radius - radius of arc
     * @param sa - start angle
     * @param ea - end angle
     */
    _svgArc(nsteps, cx, cy, radius, sa, ea, anticlockwise, drawOnCanvas) {
        const turtlesScale = this.turtles.scale;
        let diff = ea - sa;

        // Match canvas arc logic for anticlockwise wrapping
        if (!anticlockwise && diff < 0) {
            diff += 2 * Math.PI;
        } else if (anticlockwise && diff > 0) {
            diff -= 2 * Math.PI;
        }

        for (let i = 1; i <= nsteps; i++) {
            const t = i / nsteps;
            const angle = sa + diff * t;
            const nx = cx + radius * Math.cos(angle);
            const ny = cy + radius * Math.sin(angle);
            this._svgOutput += nx * turtlesScale + "," + ny * turtlesScale + " ";
            if (drawOnCanvas) {
                this.turtle.ctx.lineTo(nx, ny);
            }
        }
    }

    /**
     * Discrete sampling of a cubic Bezier curve for SVG export.
     * Matches the philosophy of _svgArc() to ensure pixel-perfect parity
     * with canvas. Coordinates are computed in screen space and scaled
     * only at the moment of emission to avoid precision drift.
     *
     * @private
     * @param nsteps - number of segments to sample
     * @param x0, y0 - start point
     * @param cx1, cy1 - control point 1
     * @param cx2, cy2 - control point 2
     * @param x1, y1 - end point
     */
    _svgBezier(nsteps, x0, y0, cx1, cy1, cx2, cy2, x1, y1, drawOnCanvas) {
        const turtlesScale = this.turtles.scale;
        for (let i = 1; i <= nsteps; i++) {
            const t = i / nsteps;
            const mt = 1 - t;
            const mt2 = mt * mt;
            const mt3 = mt2 * mt;
            const t2 = t * t;
            const t3 = t2 * t;

            const nx = mt3 * x0 + 3 * mt2 * t * cx1 + 3 * mt * t2 * cx2 + t3 * x1;
            const ny = mt3 * y0 + 3 * mt2 * t * cy1 + 3 * mt * t2 * cy2 + t3 * y1;
            this._svgOutput += nx * turtlesScale + "," + ny * turtlesScale + " ";
            if (drawOnCanvas) {
                this.turtle.ctx.lineTo(nx, ny);
            }
        }
    }
    _estimateBezierSteps(x0, y0, cx1, cy1, cx2, cy2, x1, y1) {
        const chord = Math.hypot(x1 - x0, y1 - y0);

        const contNet =
            Math.hypot(cx1 - x0, cy1 - y0) +
            Math.hypot(cx2 - cx1, cy2 - cy1) +
            Math.hypot(x1 - cx2, y1 - cy2);

        const flatness = contNet - chord;

        return Math.max(12, Math.ceil(Math.sqrt(flatness) * 3));
    }

    /**
     * Draws an arc with turtle pen and moves turtle to the end of the arc.
     *
     * @param cx - x-coordinate of circle center
     * @param cy - y-coordinate of circle center
     * @param ox - old x-coordinate of turtle
     * @param oy - old y coordinate of turtle
     * @param x - onscreen x coordinate of turtle
     * @param y - onscreen y coordinate of turtle
     * @param radius - radius of circle (for arc)
     * @param start - start angle
     * @param end - end angle
     * @param anticlockwise - boolean value regarding whether arc is cw or acw
     * @param invert - boolean value regarding whether coordinates are inverted or not
     * @param linePart - "first", "middle" or "last" when drawing part of a longer arc
     */
    _arc(cx, cy, ox, oy, x, y, radius, start, end, anticlockwise, invert, linePart) {
        let nx, ny, sa, ea;

        const turtles = this.turtles;
        const turtlesScale = turtles.scale;

        if (invert) {
            cx = turtles.turtleX2screenX(cx);
            cy = turtles.turtleY2screenY(cy);
            ox = turtles.turtleX2screenX(ox);
            oy = turtles.turtleY2screenY(oy);
            nx = turtles.turtleX2screenX(x);
            ny = turtles.turtleY2screenY(y);
        } else {
            nx = x;
            ny = y;
        }

        if (!anticlockwise) {
            sa = start - Math.PI;
            ea = end - Math.PI;
        } else {
            sa = start;
            ea = end;
        }

        // Draw an arc if the pen is down
        if (this._penDown && this._hollowState) {
            // Close the current SVG path
            this.closeSVG();
            this._svgPath = true;

            // Save the current stroke width
            const savedStroke = this.stroke;
            this.stroke = 1;
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }

            // Draw a hollow line
            const step = savedStroke < 3 ? 0.5 : (savedStroke - 2) / 2;

            let capAngleRadians = ((this.turtle.orientation + 90) * Math.PI) / 180.0;
            let dx = step * Math.sin(capAngleRadians);
            let dy = -step * Math.cos(capAngleRadians);

            let oxScaled, oyScaled;
            if (anticlockwise) {
                this.turtle.ctx.moveTo(ox + dx, oy + dy);
                oxScaled = (ox + dx) * turtlesScale;
                oyScaled = (oy + dy) * turtlesScale;
            } else {
                this.turtle.ctx.moveTo(ox - dx, oy - dy);
                oxScaled = (ox - dx) * turtlesScale;
                oyScaled = (oy - dy) * turtlesScale;
            }
            this._svgOutput += '<path d="M ' + oxScaled + "," + oyScaled + " ";

            let diff = ea - sa;
            if (!anticlockwise && diff < 0) {
                diff += 2 * Math.PI;
            } else if (anticlockwise && diff > 0) {
                diff -= 2 * Math.PI;
            }
            const nsteps = Math.max(Math.floor((radius * Math.abs(diff)) / 2), 2);
            const steps = Math.max(Math.floor(savedStroke), 1);

            this._svgArc(nsteps, cx, cy, radius + step, sa, ea, anticlockwise, true);

            capAngleRadians = ((this.turtle.orientation + 90) * Math.PI) / 180.0;
            dx = step * Math.sin(capAngleRadians);
            dy = -step * Math.cos(capAngleRadians);

            const cx1 = nx;
            const cy1 = ny;
            const sa1 = ea;
            const ea1 = ea + Math.PI;
            if (this._hasHollowCap(linePart, "last")) {
                this._svgArc(steps, cx1, cy1, step, sa1, ea1, anticlockwise, true);
            } else {
                this._svgMoveTo(cx1 + step * Math.cos(ea1), cy1 + step * Math.sin(ea1));
            }
            this._svgArc(nsteps, cx, cy, radius - step, ea, sa, !anticlockwise, true);
            const cx2 = ox;
            const cy2 = oy;
            const sa2 = sa - Math.PI;
            const ea2 = sa;
            if (this._hasHollowCap(linePart, "first")) {
                this._svgArc(steps, cx2, cy2, step, sa2, ea2, anticlockwise, true);
            }
            this.closeSVG();

            this.turtle.ctx.stroke();
            this.turtle.ctx.closePath();

            // Restore stroke
            this.stroke = savedStroke;
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }
            this.turtle.ctx.moveTo(nx, ny);
        } else if (this._penDown) {
            if (!this._svgPath) {
                this._svgPath = true;
                const oxScaled = ox * turtlesScale;
                const oyScaled = oy * turtlesScale;
                this._svgOutput += '<path d="M ' + oxScaled + "," + oyScaled + " ";
            }

            let diff = ea - sa;
            if (!anticlockwise && diff < 0) {
                diff += 2 * Math.PI;
            } else if (anticlockwise && diff > 0) {
                diff -= 2 * Math.PI;
            }

            const nsteps = Math.max(Math.floor((radius * Math.abs(diff)) / 2), 10);
            this._svgArc(nsteps, cx, cy, radius, sa, ea, anticlockwise, true);

            this.turtle.ctx.stroke();
            if (!this._fillState) {
                this.turtle.ctx.closePath();
            }
        } else {
            this.turtle.ctx.moveTo(nx, ny);
        }

        // Update turtle position on screen
        this.turtle.container.x = nx;
        this.turtle.container.y = ny;
        if (invert) {
            this.turtle.x = x;
            this.turtle.y = y;
        } else {
            this.turtle.x = turtles.screenX2turtleX(x);
            this.turtle.y = turtles.screenY2turtleY(y);
        }
    }

    /**
     * Draws arc parts for eventual combination into one arc.
     *
     * @private
     * @param angle - angle of arc
     * @param radius - radius of arc
     * @param linePart - "first", "middle" or "last", undefined when this is the whole arc
     */
    _doArcPart(angle, radius, linePart) {
        this._processColor();

        if (!this._fillState) {
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }
            this.turtle.ctx.beginPath();
            this.turtle.ctx.moveTo(this.turtle.container.x, this.turtle.container.y);
        }

        let adeg = Number(angle);
        const angleRadians = (adeg / 180) * Math.PI;
        const oAngleRadians = (this.turtle.orientation / 180) * Math.PI;
        const r = Number(radius);

        // Get old turtle point
        const ox = this.turtles.screenX2turtleX(this.turtle.container.x);
        const oy = this.turtles.screenY2turtleY(this.turtle.container.y);

        let anticlockwise;
        let cx, cy, nx, ny;
        if (adeg < 0) {
            anticlockwise = true;
            adeg = -adeg;
            // Center point for arc
            cx = ox - Math.cos(oAngleRadians) * r;
            cy = oy + Math.sin(oAngleRadians) * r;
            // Calculate position of turtle
            nx = cx + Math.cos(oAngleRadians + angleRadians) * r;
            ny = cy - Math.sin(oAngleRadians + angleRadians) * r;
        } else {
            anticlockwise = false;
            // Center point for arc
            cx = ox + Math.cos(oAngleRadians) * r;
            cy = oy - Math.sin(oAngleRadians) * r;
            // Calculate position of turtle
            nx = cx - Math.cos(oAngleRadians + angleRadians) * r;
            ny = cy + Math.sin(oAngleRadians + angleRadians) * r;
        }

        this._arc(
            cx,
            cy,
            ox,
            oy,
            nx,
            ny,
            r,
            oAngleRadians,
            oAngleRadians + angleRadians,
            anticlockwise,
            true,
            linePart
        );

        if (anticlockwise) {
            this.doRight(-adeg);
        } else {
            this.doRight(adeg);
        }

        this._scheduleCanvasUpdate();
    }

    /**
     * Splits hex code for rgb number values.
     *
     * @private
     */
    _processColor() {
        // _canvasColor is normally a Munsell hex string. Tolerate an
        // already-converted "rgba(...)" string as well: hex2rgb() fails closed
        // to black on anything that is not hex, so without this guard a single
        // stray rgba write turns every later stroke black with no error.
        const color = isValidHex(this._canvasColor)
            ? hex2rgb(this._canvasColor, this._canvasAlpha)
            : this._canvasColor.replace(/,[\d.]+\)$/, `,${this._canvasAlpha})`);
        this.turtle.ctx.strokeStyle = color;
        this.turtle.ctx.fillStyle = color;
    }

    /**
     * Closes SVG by changing SVG output to the canvas.
     */
    closeSVG() {
        if (this._svgPath) {
            // For the SVG output, we need to replace rgba() with
            // rgb();fill-opacity:1 and rgb();stroke-opacity:1

            // The opacity travels separately in fill-opacity/stroke-opacity
            // below, so the color itself is emitted as rgb(...) with the alpha
            // channel dropped. Accepts either representation of _canvasColor.
            const rgba = isValidHex(this._canvasColor)
                ? hex2rgb(this._canvasColor)
                : this._canvasColor;
            const svgColor = rgba.replace("rgba(", "rgb(").replace(/,[\d.]+\)$/, ");");

            this._svgOutput += '" style="stroke-linecap:round;fill:';
            this._svgOutput += this._fillState
                ? svgColor + "fill-opacity:" + this._canvasAlpha + ";"
                : "none;";
            this._svgOutput += "stroke:" + svgColor + "stroke-opacity:" + this._canvasAlpha + ";";
            const strokeScaled = this.stroke * this.turtles.scale;
            this._svgOutput += "stroke-width:" + strokeScaled + ';" />';
            this._svgPath = false;
        }
    }

    // ========= Action =======================================================

    /**
     * Takes in turtle functions to reset the turtle position, pen, skin, media.
     *
     * @param steps - the number of steps the turtle goes forward by
     * @param linePart - "first", "middle" or "last" when drawing part of a longer move
     * @param totalSteps - the whole move that steps is part of, checked against
     *     MAX_WRAP_STEPS (defaults to steps)
     */
    doForward(steps, linePart, totalSteps = steps) {
        steps = Number(steps);
        if (!Number.isFinite(steps)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        this._processColor();

        if (!this._fillState) {
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }
            this.turtle.ctx.beginPath();
            this.turtle.ctx.moveTo(this.turtle.container.x, this.turtle.container.y);
        }

        const turtles = this.turtles;
        const angleRadians = (this.turtle.orientation * Math.PI) / 180.0;

        // Batch read operations: get canvas dimensions once
        const dimensions = this._getCanvasDimensions();
        const w = dimensions.width;
        const h = dimensions.height;

        const wrap = this.wrap !== null ? this.wrap : WRAP;
        const EPS = 1e-12;
        let remaining = Math.abs(steps);

        // If the turtle starts strictly outside the canvas in Wrap Mode (e.g., after a
        // non-wrap move or canvas shrink), normalize it inside before computing endpoints
        // so segments never draw off-canvas (skip for zero-step moves).
        if (!this._fillState && wrap && remaining > EPS && w > EPS && h > EPS) {
            let startSx = this.turtle.container.x;
            let startSy = this.turtle.container.y;
            if (startSx < 0 || startSx > w || startSy < 0 || startSy > h) {
                if (Math.abs(totalSteps) > MAX_WRAP_STEPS) {
                    this.turtles.activity.errorMsg(
                        _("Steps must be within -%s to %s when Wrap Mode is on.").replace(
                            /%s/g,
                            MAX_WRAP_STEPS
                        )
                    );
                    return;
                }
                if (startSx < 0 || startSx > w) {
                    startSx = ((startSx % w) + w) % w;
                }
                if (startSy < 0 || startSy > h) {
                    startSy = ((startSy % h) + h) % h;
                }
                this.turtle.container.x = startSx;
                this.turtle.container.y = startSy;
                this.turtle.x = turtles.screenX2turtleX(startSx);
                this.turtle.y = turtles.screenY2turtleY(startSy);
                this.turtle.ctx.moveTo(startSx, startSy);
                this.closeSVG();
            }
        }

        // old turtle point
        let ox = turtles.screenX2turtleX(this.turtle.container.x);
        let oy = turtles.screenY2turtleY(this.turtle.container.y);

        // new turtle point
        let nx = ox + Number(steps) * Math.sin(angleRadians);
        let ny = oy + Number(steps) * Math.cos(angleRadians);

        const out = this._outOfBounds(
            turtles.turtleX2screenX(nx),
            turtles.turtleY2screenY(ny),
            w,
            h
        );

        if (this._fillState || !wrap || !out) {
            this._move(ox, oy, nx, ny, true, linePart);
            this._scheduleCanvasUpdate();
        } else {
            if (Math.abs(totalSteps) > MAX_WRAP_STEPS) {
                this.turtles.activity.errorMsg(
                    _("Steps must be within -%s to %s when Wrap Mode is on.").replace(
                        /%s/g,
                        MAX_WRAP_STEPS
                    )
                );
                return;
            }

            if (remaining <= EPS) {
                this._scheduleCanvasUpdate();
            } else if (!(w > EPS) || !(h > EPS)) {
                this._move(ox, oy, nx, ny, true, linePart);
                this._scheduleCanvasUpdate();
            } else {
                const dir = steps >= 0 ? 1 : -1;
                const rawTurtleDx = dir * Math.sin(angleRadians);
                const rawTurtleDy = dir * Math.cos(angleRadians);
                const turtleDx = Math.abs(rawTurtleDx) <= EPS ? 0 : rawTurtleDx;
                const turtleDy = Math.abs(rawTurtleDy) <= EPS ? 0 : rawTurtleDy;
                const baseSx = turtles.turtleX2screenX(0);
                const baseSy = turtles.turtleY2screenY(0);
                const screenDx = turtles.turtleX2screenX(turtleDx) - baseSx;
                const screenDy = turtles.turtleY2screenY(turtleDy) - baseSy;

                if (Math.hypot(screenDx, screenDy) <= EPS) {
                    this._move(ox, oy, nx, ny, true, linePart);
                    this._scheduleCanvasUpdate();
                } else {
                    let sx = this.turtle.container.x;
                    let sy = this.turtle.container.y;

                    // Advance from edge to edge so every wrapped segment ends cleanly on the
                    // canvas boundary and the total distance equals Math.abs(steps).
                    while (remaining > EPS) {
                        let wrapped = false;
                        if (sx >= w - EPS && screenDx > EPS) {
                            sx = 0;
                            wrapped = true;
                        } else if (sx <= EPS && screenDx < -EPS) {
                            sx = w;
                            wrapped = true;
                        }
                        if (sy >= h - EPS && screenDy > EPS) {
                            sy = 0;
                            wrapped = true;
                        } else if (sy <= EPS && screenDy < -EPS) {
                            sy = h;
                            wrapped = true;
                        }
                        if (wrapped) {
                            this.turtle.container.x = sx;
                            this.turtle.container.y = sy;
                            this.turtle.x = turtles.screenX2turtleX(sx);
                            this.turtle.y = turtles.screenY2turtleY(sy);
                            this.turtle.ctx.moveTo(sx, sy);
                            this.closeSVG();
                        }

                        const tX =
                            screenDx > EPS
                                ? (w - sx) / screenDx
                                : screenDx < -EPS
                                  ? -sx / screenDx
                                  : Infinity;
                        const tY =
                            screenDy > EPS
                                ? (h - sy) / screenDy
                                : screenDy < -EPS
                                  ? -sy / screenDy
                                  : Infinity;
                        const tHit = Math.min(tX, tY);
                        const segSteps = Math.min(remaining, tHit);

                        // Start a new path for each segment; otherwise every stroke() redraws
                        // all the earlier segments and the loop slows down quadratically.
                        this.turtle.ctx.beginPath();
                        this.turtle.ctx.moveTo(sx, sy);

                        ox = turtles.screenX2turtleX(sx);
                        oy = turtles.screenY2turtleY(sy);
                        if (segSteps === tHit) {
                            const hitX = tX <= tHit + EPS;
                            const hitY = tY <= tHit + EPS;
                            nx = hitX
                                ? turtles.screenX2turtleX(screenDx > 0 ? w : 0)
                                : ox + segSteps * turtleDx;
                            ny = hitY
                                ? turtles.screenY2turtleY(screenDy > 0 ? h : 0)
                                : oy + segSteps * turtleDy;
                        } else {
                            nx = ox + segSteps * turtleDx;
                            ny = oy + segSteps * turtleDy;
                        }

                        this._move(ox, oy, nx, ny, true);
                        sx = this.turtle.container.x;
                        sy = this.turtle.container.y;
                        this.turtle.ctx.moveTo(sx, sy);

                        remaining -= segSteps;
                    }

                    this._scheduleCanvasUpdate();
                }
            }
        }
        // Update media positions
        if (typeof this.turtle._updateMediaPositions === "function") {
            this.turtle._updateMediaPositions();
        }
    }

    /**
     * Maps any finite angle into [0, 360). A loop adding 360 per turn hangs on a
     * large negative angle, and never ends once 360 is below the number's precision.
     *
     * @private
     * @param {Number} degrees - finite angle in degrees
     * @returns {Number} the same heading in [0, 360)
     */
    static _normalizeHeading(degrees) {
        return ((degrees % 360) + 360) % 360;
    }

    /**
     * Turn right and display corresponding turtle graphic by rotating bitmap.
     *
     * @param degrees - degrees for right turn
     */
    doRight(degrees) {
        degrees = Number(degrees);
        if (!Number.isFinite(degrees)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        this.turtle.orientation = Painter._normalizeHeading(this.turtle.orientation + degrees);
        this.turtle.container.rotation = this.turtle.orientation;

        this._scheduleCanvasUpdate();
    }

    /**
     * Moves turtle to specific point (x, y).
     *
     * @param x - on-screen x coordinate of the point to where the turtle is moved
     * @param y - on-screen y coordinate of the point to where the turtle is moved
     */
    doSetXY(x, y) {
        x = Number(x);
        y = Number(y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        this._processColor();

        if (!this._fillState) {
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }
            this.turtle.ctx.beginPath();
            this.turtle.ctx.moveTo(this.turtle.container.x, this.turtle.container.y);
        }

        // Get old turtle point
        const ox = this.turtles.screenX2turtleX(this.turtle.container.x);
        const oy = this.turtles.screenY2turtleY(this.turtle.container.y);

        // New turtle point
        const nx = x;
        const ny = y;

        this._move(ox, oy, nx, ny, true);
        this._scheduleCanvasUpdate();
        if (typeof this.turtle._updateMediaPositions === "function") {
            this.turtle._updateMediaPositions();
        }
    }

    /**
     * Sets the direction of where the turtle is heading by rotating bitmap.
     *
     * @param degrees - degrees turned to set the 'heading' of turtle
     */
    doSetHeading(degrees) {
        degrees = Number(degrees);
        if (!Number.isFinite(degrees)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        this.turtle.orientation = Painter._normalizeHeading(degrees);
        this.turtle.container.rotation = this.turtle.orientation;

        this._scheduleCanvasUpdate();
    }

    /**
     * Draws arc with specified angle and radius by
     * breaking up arcs into chucks of 90 degrees or less
     * (in order to have exported SVG properly rendered).
     *
     * @param angle - angle of arc
     * @param radius - radius of arc
     * @param linePart - "first", "middle" or "last" when drawing part of a longer arc
     */
    doArc(angle, radius, linePart) {
        angle = Number(angle);
        radius = Number(radius);
        if (!Number.isFinite(angle) || !Number.isFinite(radius)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        if (Math.abs(angle) > MAX_ARC_ANGLE) {
            this.turtles.activity.errorMsg(_("Arc angle must be within -45000 to 45000 degrees."));
            return;
        }

        if (radius < 0) {
            radius = -radius;
        }

        let adeg = angle,
            factor;
        if (adeg < 0) {
            factor = -1;
            adeg = -adeg;
        } else {
            factor = 1;
        }

        const remainder = adeg % 90;
        const n = Math.ceil(adeg / 90);
        for (let i = 0; i < n; i++) {
            const first = i === 0 && (!linePart || linePart === "first");
            const last = i === n - 1 && (!linePart || linePart === "last");
            let part = "middle";
            if (first) {
                part = last ? undefined : "first";
            } else if (last) {
                part = "last";
            }
            const degrees = i === n - 1 && remainder > 0 ? remainder : 90;
            this._doArcPart(degrees * factor, radius, part);
        }
    }

    /**
     * Extracts and validates finite control-point coordinates.
     *
     * @param {Array|number} vector - [x coordinate, y coordinate] or x coordinate
     * @param {number} [optY] - y coordinate if vector is a number
     * @returns {number[]|null} [x, y] pair or null if invalid
     */
    _parseControlPoint(vector, optY) {
        const x = Array.isArray(vector) ? vector[0] : vector;
        const y = Array.isArray(vector) ? vector[1] : optY;
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return null;
        }
        return [x, y];
    }

    /**
     * Sets control point 1 for bezier curve.
     *
     * @param {Array|number} vector - [x coordinate, y coordinate] or x coordinate
     * @param {number} [optY] - y coordinate if vector is a number
     */
    setControlPoint1(vector, optY) {
        const point = this._parseControlPoint(vector, optY);
        if (!point) {
            return;
        }
        [this.cp1x, this.cp1y] = point;
    }

    /**
     * Sets control point 2 for bezier curve.
     *
     * @param {Array|number} vector - [x coordinate, y coordinate] or x coordinate
     * @param {number} [optY] - y coordinate if vector is a number
     */
    setControlPoint2(vector, optY) {
        const point = this._parseControlPoint(vector, optY);
        if (!point) {
            return;
        }
        [this.cp2x, this.cp2y] = point;
    }

    /**
     * Moves turtle to ending point in a bezier curve.
     *
     * @param x2 - the x-coordinate of the ending point
     * @param y2 - the y-coordinate of the ending point
     */
    doBezier(x2, y2) {
        const cp1x = this.cp1x;
        const cp1y = this.cp1y;
        const cp2x = this.cp2x;
        const cp2y = this.cp2y;

        if (
            !Number.isFinite(x2) ||
            !Number.isFinite(y2) ||
            !Number.isFinite(cp1x) ||
            !Number.isFinite(cp1y) ||
            !Number.isFinite(cp2x) ||
            !Number.isFinite(cp2y)
        ) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        let fx, fy;
        let ax, ay, bx, by, cx, cy, dx, dy;
        let dxi, dyi, dxf, dyf;

        const turtles = this.turtles;
        const turtlesScale = turtles.scale;

        if (this._penDown && this._hollowState) {
            fx = turtles.turtleX2screenX(x2);
            fy = turtles.turtleY2screenY(y2);
            const ix = turtles.turtleX2screenX(this.turtle.x);
            const iy = turtles.turtleY2screenY(this.turtle.y);
            const cx1 = turtles.turtleX2screenX(cp1x);
            const cy1 = turtles.turtleY2screenY(cp1y);
            const cx2 = turtles.turtleX2screenX(cp2x);
            const cy2 = turtles.turtleY2screenY(cp2y);

            const savedStroke = this.stroke;
            this.stroke = 1;
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }

            const step = savedStroke < 3 ? 0.5 : (savedStroke - 2) / 2;
            const steps = Math.max(Math.floor(savedStroke), 1);

            let degreesInitial = Math.atan2(cp1x - this.turtle.x, cp1y - this.turtle.y);
            degreesInitial = (180 * degreesInitial) / Math.PI;
            if (degreesInitial < 0) {
                degreesInitial += 360;
            }

            let degreesFinal = Math.atan2(x2 - cp2x, y2 - cp2y);
            degreesFinal = (180 * degreesFinal) / Math.PI;
            if (degreesFinal < 0) {
                degreesFinal += 360;
            }

            const capAngleRadiansInitial = ((degreesInitial - 90) * Math.PI) / 180.0;
            const dxi = step * Math.sin(capAngleRadiansInitial);
            const dyi = -step * Math.cos(capAngleRadiansInitial);
            const capAngleRadiansFinal = ((degreesFinal - 90) * Math.PI) / 180.0;
            const dxf = step * Math.sin(capAngleRadiansFinal);
            const dyf = -step * Math.cos(capAngleRadiansFinal);

            const ax = ix - dxi;
            const ay = iy - dyi;
            const bx = fx - dxf;
            const by = fy - dyf;
            const cx = fx + dxf;
            const cy = fy + dyf;
            const dx = ix + dxi;
            const dy = iy + dyi;

            const dxScaled = dx * turtlesScale;
            const dyScaled = dy * turtlesScale;
            const cxScaled = cx * turtlesScale;
            const cyScaled = cy * turtlesScale;
            const bxScaled = bx * turtlesScale;
            const byScaled = by * turtlesScale;
            const axScaled = ax * turtlesScale;
            const ayScaled = ay * turtlesScale;

            // Start the SVG path at the first corner
            this.closeSVG();
            this._svgPath = true;
            this._svgOutput += '<path d="M ' + dxScaled + "," + dyScaled + " ";

            this.turtle.ctx.beginPath();
            this.turtle.ctx.moveTo(dx, dy);

            const nstepsCurve1 = this._estimateBezierSteps(
                dx,
                dy,
                cx1 + dxi,
                cy1 + dyi,
                cx2 + dxf,
                cy2 + dyf,
                cx,
                cy
            );

            // Side 1: Forward Bezier
            this._svgBezier(
                nstepsCurve1,
                dx,
                dy,
                cx1 + dxi,
                cy1 + dyi,
                cx2 + dxf,
                cy2 + dyf,
                cx,
                cy,
                true
            );

            // End cap arc
            let oAngleRadians = (degreesFinal / 180) * Math.PI;
            let sa = oAngleRadians - Math.PI;
            let ea = oAngleRadians;
            this._svgArc(steps, fx, fy, step, sa, ea, false, true);
            this._svgOutput += bxScaled + "," + byScaled + " ";

            const nstepsCurve2 = this._estimateBezierSteps(
                bx,
                by,
                cx2 - dxf,
                cy2 - dyf,
                cx1 - dxi,
                cy1 - dyi,
                ax,
                ay
            );

            // Side 2: Return Bezier
            this._svgBezier(
                nstepsCurve2,
                bx,
                by,
                cx2 - dxf,
                cy2 - dyf,
                cx1 - dxi,
                cy1 - dyi,
                ax,
                ay,
                true
            );

            // Start cap arc
            oAngleRadians = ((180 + degreesInitial) / 180) * Math.PI;
            sa = oAngleRadians - Math.PI;
            ea = oAngleRadians;
            this._svgArc(steps, ix, iy, step, sa, ea, false, true);
            this._svgOutput += dxScaled + "," + dyScaled + " ";

            this.closeSVG();

            this.turtle.ctx.stroke();
            this.turtle.ctx.closePath();

            // Restore stroke
            this.stroke = savedStroke;
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }
            this.turtle.ctx.moveTo(fx, fy);
            this.turtle.x = x2;
            this.turtle.y = y2;

            // IMPORTANT: allow next normal stroke to start a new SVG path
            this._svgPath = false;
        } else if (this._penDown) {
            this._processColor();
            if (this.turtle.ctx.lineWidth !== this.stroke) {
                this.turtle.ctx.lineWidth = this.stroke;
            }
            if (this.turtle.ctx.lineCap !== "round") {
                this.turtle.ctx.lineCap = "round";
            }

            // Convert from turtle coordinates to screen coordinates
            fx = turtles.turtleX2screenX(x2);
            fy = turtles.turtleY2screenY(y2);
            const cx1 = turtles.turtleX2screenX(cp1x);
            const cy1 = turtles.turtleY2screenY(cp1y);
            const cx2 = turtles.turtleX2screenX(cp2x);
            const cy2 = turtles.turtleY2screenY(cp2y);

            // capture start BEFORE drawing
            const startX = this.turtle.x;
            const startY = this.turtle.y;

            // start point in screen coords
            const ix = turtles.turtleX2screenX(this.turtle.x);
            const iy = turtles.turtleY2screenY(this.turtle.y);

            // SVG must always start exactly where canvas path starts
            if (!this._svgPath) {
                this._svgPath = true;
                this._svgOutput +=
                    '<path d="M ' + ix * turtlesScale + "," + iy * turtlesScale + " ";
            }

            // Start a new path like forward and arc do, or the stroke below
            // also paints the previous block's line again in this colour.
            if (!this._fillState) {
                this.turtle.ctx.beginPath();
                this.turtle.ctx.moveTo(ix, iy);
            }

            const nstepsCurve = this._estimateBezierSteps(ix, iy, cx1, cy1, cx2, cy2, fx, fy);

            this._svgBezier(nstepsCurve, ix, iy, cx1, cy1, cx2, cy2, fx, fy, true);

            this.turtle.x = x2;
            this.turtle.y = y2;

            // draw it
            this.turtle.ctx.stroke();
            if (!this._fillState) {
                this.turtle.ctx.closePath();
            }
        } else {
            this.turtle.x = x2;
            this.turtle.y = y2;
            fx = turtles.turtleX2screenX(x2);
            fy = turtles.turtleY2screenY(y2);
        }

        // Update turtle position on screen.
        this.turtle.container.x = fx;
        this.turtle.container.y = fy;

        // compute heading using turtle-space tangent (MusicBlocks convention: North=0)
        let degrees = Math.atan2(x2 - cp2x, y2 - cp2y);
        degrees = (180 * degrees) / Math.PI;

        this.doSetHeading(degrees);
    }

    /**
     * Clears the media layer
     */
    doClearMedia() {
        this.turtle._imageRequestId++;
        if (!this.turtle.media || this.turtle.media.length === 0) {
            return;
        }
        const gifAnimator = this.activity.gifAnimator;
        // Clear all media
        for (let i = 0; i < this.turtle.media.length; i++) {
            const item = this.turtle.media[i];
            if (item.type === "gif" && gifAnimator) {
                //Stop GIF animation
                item.stop();
            }
            // Could be in the image Container or the Stage
            this.turtle.imageContainer.removeChild(this.turtle.media[i]);
            this.turtles.stage.removeChild(this.turtle.media[i]);
            delete this.turtle.media[i];
        }

        this.turtle.media = [];
        this.turtle._activeGifId = null;
        this.activity.refreshCanvas();
    }

    /**
     * Takes in turtle functions to reset the turtle position, pen, skin, media.
     *
     * @param resetPen - boolean value regarding whether the pen's properties
     * (color, value etc) should be reset
     * @param resetSkin - boolean value regarding whether the turtle's 'skin'
     * (color, blockname etc) should be reset
     * @param resetPosition - boolean value regarding whether the turtle's
     * position (orientation, x, y etc) should be reset
     * @param preserveScrollBuffer - boolean value; when true, keep canvas1
     * pixels and scroll offsets intact (used during viewport resize)
     */
    doClear(resetPen, resetSkin, resetPosition, preserveScrollBuffer = false) {
        const turtles = this.turtles;

        // Reset turtle
        if (resetPosition) {
            this.turtle.x = 0;
            this.turtle.y = 0;
            this.turtle.orientation = 0.0;
            if (!preserveScrollBuffer) {
                this._centerScroll();
            }
        }

        const i = turtles.getIndexOfTurtle(this.turtle) % 10;
        if (resetPen) {
            this.color = i * 10;
            this.value = DEFAULTVALUE;
            this.chroma = DEFAULTCHROMA;
            this.stroke = DEFAULTSTROKE;
            this._font = DEFAULTFONT;
        }

        this.turtle.container.x = turtles.turtleX2screenX(this.turtle.x);
        this.turtle.container.y = turtles.turtleY2screenY(this.turtle.y);

        if (resetSkin) {
            if (this.turtle.name !== _("start")) {
                this.turtle.rename(_("start"));
            }

            if (this.turtle.skinChanged) {
                let artwork = TURTLESVG;
                artwork = artwork
                    .replace(/fill_color/g, FILLCOLORS.at(i))
                    .replace(/stroke_color/g, STROKECOLORS.at(i));

                this.turtle.doTurtleShell(
                    55,
                    "data:image/svg+xml;base64," + window.btoa(base64Encode(artwork))
                );
                this.turtle.skinChanged = false;
            }
        }

        this.turtle.container.rotation = this.turtle.orientation;
        // Sometimes the bitmap is not yet available due to a race condition.
        if (this.turtle._bitmap !== null) {
            this.turtle._bitmap.rotation = this.turtle.orientation;
        }
        this.turtle.updateCache();

        this.doClearMedia();
        /*
        // Clear all media
        for (let i = 0; i < this.turtle.media.length; i++) {
            // Could be in the image Container or the Stage
            this.turtle.imageContainer.removeChild(this.turtle.media[i]);
            turtles.stage.removeChild(this.turtle.media[i]);
            delete this.turtle.media[i];
        }

        this.turtle.media = [];
        */
        // Clear all graphics
        this._penDown = true;
        this._fillState = false;
        this._hollowState = false;

        // Store the hex string, exactly as doSetColor/doSetChroma/doSetValue/
        // doSetHue do. Pre-converting to rgba here made _processColor() convert
        // it a second time, which yields black for every stroke after a clear.
        this._canvasColor = getMunsellColor(this.color, this.value, this.chroma);

        this._svgOutput = "";
        this._svgPath = false;
        this.turtle.penstrokes.image = null;
        this.turtle.ctx.beginPath();
        this.turtle.ctx.clearRect(0, 0, this.turtle.canvas.width, this.turtle.canvas.height);
        if (turtles.c1ctx && !preserveScrollBuffer) {
            const clearWidth = turtles.canvas1
                ? turtles.canvas1.width
                : (SCROLL_CANVAS_SCALE - 1) * this.turtle.canvas.width;
            const clearHeight = turtles.canvas1
                ? turtles.canvas1.height
                : (SCROLL_CANVAS_SCALE - 1) * this.turtle.canvas.height;
            turtles.c1ctx.beginPath();
            turtles.c1ctx.clearRect(0, 0, clearWidth, clearHeight);
            turtles._scrollBufferRestorePending = false;
        }
        this.turtle.penstrokes.image = this.turtle.canvas;
        this._scheduleCanvasUpdate();
    }

    /**
     * Puts the visible area in the middle of the scroll buffer, so that it can
     * scroll the same distance in every direction.
     */
    _centerScroll() {
        const turtles = this.turtles;
        if (!turtles.canvas1) {
            // doScrollXY centers it when it creates the buffer
            return;
        }
        turtles.gx = Math.floor((turtles.canvas1.width - this.turtle.ctx.canvas.width) / 2);
        turtles.gy = Math.floor((turtles.canvas1.height - this.turtle.ctx.canvas.height) / 2);
    }

    /**
     * Creates a transient scratch canvas sized to (width, height) for shifting
     * scroll buffer contents without CPU pixel readbacks. Callers must release
     * its backing store (width = 0, height = 0) immediately after use.
     *
     * @param {number} width
     * @param {number} height
     * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }|null}
     */
    _createScrollScratch(width, height) {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            canvas.width = 0;
            canvas.height = 0;
            return null;
        }
        return { canvas, ctx };
    }

    /**
     * Releases a transient scratch canvas's backing store immediately.
     *
     * @param {HTMLCanvasElement} canvas
     */
    _releaseScrollScratch(canvas) {
        canvas.width = 0;
        canvas.height = 0;
    }

    /**
     * Creates or enlarges the scroll buffer so it always holds at least
     * (SCROLL_CANVAS_SCALE - 1)x the current visible canvas dimensions.
     *
     * @param {number} viewWidth
     * @param {number} viewHeight
     * @returns {boolean} true if the buffer is ready at the required size, false otherwise.
     */
    _ensureScrollBuffer(viewWidth, viewHeight) {
        const turtles = this.turtles;
        const requiredWidth = (SCROLL_CANVAS_SCALE - 1) * viewWidth;
        const requiredHeight = (SCROLL_CANVAS_SCALE - 1) * viewHeight;

        if (!turtles.canvas1) {
            const canvas = document.createElement("canvas");
            // Use 2x viewport instead of 3x to save ~40 MB of memory.
            // At 1920x1080: 2x = 3840x2160x4 = 33 MB vs 3x = 5760x3240x4 = 75 MB.
            canvas.width = requiredWidth;
            canvas.height = requiredHeight;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                canvas.width = 0;
                canvas.height = 0;
                return false;
            }
            turtles.canvas1 = canvas;
            turtles.c1ctx = ctx;
            this._centerScroll();
            turtles.c1ctx.rect(0, 0, requiredWidth, requiredHeight);
            turtles.c1ctx.fillStyle = "#F9F9F9";
            turtles.c1ctx.fill();
            return true;
        }

        const oldWidth = turtles.canvas1.width;
        const oldHeight = turtles.canvas1.height;
        if (oldWidth >= requiredWidth && oldHeight >= requiredHeight) {
            return true;
        }

        const scratch = this._createScrollScratch(oldWidth, oldHeight);
        if (!scratch) {
            // Preserve the existing buffer instead of wiping it when no scratch context is available.
            return false;
        }

        const nextWidth = Math.max(oldWidth, requiredWidth);
        const nextHeight = Math.max(oldHeight, requiredHeight);
        const offsetX = Math.floor((nextWidth - oldWidth) / 2);
        const offsetY = Math.floor((nextHeight - oldHeight) / 2);

        try {
            const prevScratchSmoothing = scratch.ctx.imageSmoothingEnabled;
            scratch.ctx.imageSmoothingEnabled = false;
            try {
                scratch.ctx.clearRect(0, 0, oldWidth, oldHeight);
                scratch.ctx.drawImage(turtles.canvas1, 0, 0);
            } finally {
                scratch.ctx.imageSmoothingEnabled = prevScratchSmoothing;
            }

            turtles.canvas1.width = nextWidth;
            turtles.canvas1.height = nextHeight;
            turtles.c1ctx = turtles.canvas1.getContext("2d");
            turtles.c1ctx.rect(0, 0, nextWidth, nextHeight);
            turtles.c1ctx.fillStyle = "#F9F9F9";
            turtles.c1ctx.fill();
            const prevBufferSmoothing = turtles.c1ctx.imageSmoothingEnabled;
            turtles.c1ctx.imageSmoothingEnabled = false;
            try {
                // Clear the old buffer region so #F9F9F9 stays only in new margins
                // and transparent/semi-transparent pixels from scratch are preserved.
                turtles.c1ctx.clearRect(offsetX, offsetY, oldWidth, oldHeight);
                turtles.c1ctx.drawImage(scratch.canvas, offsetX, offsetY);
            } finally {
                turtles.c1ctx.imageSmoothingEnabled = prevBufferSmoothing;
            }
            turtles.gx += offsetX;
            turtles.gy += offsetY;
            return true;
        } finally {
            this._releaseScrollScratch(scratch.canvas);
        }
    }

    /**
     * Restores the visible region of the retained scroll buffer onto the current
     * viewport canvas after a resize clears overlayCanvas.
     *
     * @returns {boolean} true if the buffer was restored, false if skipped or growth failed.
     */
    restoreScrollBuffer() {
        const turtles = this.turtles;
        if (!turtles.canvas1 || !turtles.c1ctx) {
            return false;
        }
        const viewWidth = this.turtle.ctx.canvas.width;
        const viewHeight = this.turtle.ctx.canvas.height;
        if (!this._ensureScrollBuffer(viewWidth, viewHeight)) {
            turtles._scrollBufferRestorePending = true;
            return false;
        }
        turtles._scrollBufferRestorePending = false;

        const readX = Math.trunc(turtles.gx);
        const readY = Math.trunc(turtles.gy);
        const prevComposite = this.turtle.ctx.globalCompositeOperation;
        const prevSmoothing = this.turtle.ctx.imageSmoothingEnabled;
        this.turtle.ctx.globalCompositeOperation = "copy";
        this.turtle.ctx.imageSmoothingEnabled = false;
        try {
            this.turtle.ctx.drawImage(
                turtles.canvas1,
                readX,
                readY,
                viewWidth,
                viewHeight,
                0,
                0,
                viewWidth,
                viewHeight
            );
        } finally {
            this.turtle.ctx.globalCompositeOperation = prevComposite;
            this.turtle.ctx.imageSmoothingEnabled = prevSmoothing;
        }
        return true;
    }

    /**
     * As the canvas scrolls the turtle is drawn under.
     *
     * @param dx - change in x coordinate
     * @param dy - change in y coordinate
     */
    doScrollXY(dx, dy) {
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }

        const animator = this.activity && this.activity.gifAnimator;
        const compositor =
            animator && animator.getCompositor && animator.getCompositor(this.turtle.ctx.canvas);
        const hasActiveGif = Boolean(compositor && compositor.active);

        const turtles = this.turtles;
        const viewWidth = this.turtle.ctx.canvas.width;
        const viewHeight = this.turtle.ctx.canvas.height;
        if (turtles._scrollBufferRestorePending) {
            if (!this.restoreScrollBuffer()) {
                return;
            }
        }
        if (!this._ensureScrollBuffer(viewWidth, viewHeight)) {
            return;
        }

        const gifPenImgData = hasActiveGif
            ? (compositor.getPenImageData || compositor.getImageData).call(
                  compositor,
                  0,
                  0,
                  viewWidth,
                  viewHeight
              )
            : null;

        // Truncate blit coordinates to integers (matching putImageData/getImageData
        // ToInt32 semantics) so repeated fractional scrolls stay pixel-crisp while
        // preserving fractional logical state in turtles.gx / turtles.gy.
        const writeX = Math.trunc(turtles.gx);
        const writeY = Math.trunc(turtles.gy);

        if (hasActiveGif) {
            compositor.prepareScroll(turtles.canvas1, turtles.gx, turtles.gy);
            turtles.c1ctx.putImageData(gifPenImgData, turtles.gx, turtles.gy);
        } else {
            // Clear the destination region before drawing with source-over so transparent
            // pixels on overlayCanvas replace stale buffer pixels (exact putImageData
            // replacement semantics) without wiping the rest of canvas1. Disable smoothing
            // so Chrome/Skia cannot subpixel-filter 1:1 blits after vector stroke() calls.
            const prevBufferComposite = turtles.c1ctx.globalCompositeOperation;
            const prevBufferSmoothing = turtles.c1ctx.imageSmoothingEnabled;
            turtles.c1ctx.globalCompositeOperation = "source-over";
            turtles.c1ctx.imageSmoothingEnabled = false;
            try {
                turtles.c1ctx.clearRect(writeX, writeY, viewWidth, viewHeight);
                turtles.c1ctx.drawImage(this.turtle.ctx.canvas, writeX, writeY);
            } finally {
                turtles.c1ctx.globalCompositeOperation = prevBufferComposite;
                turtles.c1ctx.imageSmoothingEnabled = prevBufferSmoothing;
            }
        }

        const prevGx = turtles.gx;
        const prevGy = turtles.gy;
        turtles.gy -= dy;
        turtles.gx -= dx;
        // When the visible area would leave the buffer canvas on an axis, move the
        // buffer's contents by whole pixels so that axis is back in the middle,
        // keeping its fraction, and keep scrolling
        const maxScrollX = turtles.canvas1.width - viewWidth;
        const maxScrollY = turtles.canvas1.height - viewHeight;
        const recenterShift = (offset, max) =>
            offset < 0 || offset > max ? Math.floor(max / 2) - Math.floor(offset) : 0;
        const shiftX = recenterShift(turtles.gx, maxScrollX);
        const shiftY = recenterShift(turtles.gy, maxScrollY);
        let scrollApplied = true;
        if (shiftX !== 0 || shiftY !== 0) {
            const bufWidth = turtles.canvas1.width;
            const bufHeight = turtles.canvas1.height;
            const scratch = this._createScrollScratch(bufWidth, bufHeight);
            if (scratch) {
                try {
                    const prevScratchSmoothing = scratch.ctx.imageSmoothingEnabled;
                    scratch.ctx.imageSmoothingEnabled = false;
                    try {
                        scratch.ctx.clearRect(0, 0, bufWidth, bufHeight);
                        scratch.ctx.drawImage(turtles.canvas1, 0, 0);
                    } finally {
                        scratch.ctx.imageSmoothingEnabled = prevScratchSmoothing;
                    }
                    const prevRecenterSmoothing = turtles.c1ctx.imageSmoothingEnabled;
                    turtles.c1ctx.imageSmoothingEnabled = false;
                    try {
                        turtles.c1ctx.clearRect(0, 0, bufWidth, bufHeight);
                        turtles.c1ctx.drawImage(scratch.canvas, shiftX, shiftY);
                    } finally {
                        turtles.c1ctx.imageSmoothingEnabled = prevRecenterSmoothing;
                    }
                    turtles.gx += shiftX;
                    turtles.gy += shiftY;
                } finally {
                    this._releaseScrollScratch(scratch.canvas);
                }
            } else {
                // Scratch allocation failed: restore offsets so the viewport read
                // matches the buffer written above and stays within bounds.
                turtles.gx = prevGx;
                turtles.gy = prevGy;
                scrollApplied = false;
            }
        }

        if (hasActiveGif) {
            const newImgData = turtles.c1ctx.getImageData(
                turtles.gx,
                turtles.gy,
                viewWidth,
                viewHeight
            );
            compositor.finishScroll(newImgData, turtles.gx, turtles.gy, shiftX, shiftY);
        } else {
            const readX = Math.trunc(turtles.gx);
            const readY = Math.trunc(turtles.gy);
            const prevComposite = this.turtle.ctx.globalCompositeOperation;
            const prevSmoothing = this.turtle.ctx.imageSmoothingEnabled;
            this.turtle.ctx.globalCompositeOperation = "copy";
            this.turtle.ctx.imageSmoothingEnabled = false;
            try {
                this.turtle.ctx.drawImage(
                    turtles.canvas1,
                    readX,
                    readY,
                    viewWidth,
                    viewHeight,
                    0,
                    0,
                    viewWidth,
                    viewHeight
                );
            } finally {
                this.turtle.ctx.globalCompositeOperation = prevComposite;
                this.turtle.ctx.imageSmoothingEnabled = prevSmoothing;
            }
        }

        // Draw under the turtle as the canvas moves (skip if recenter was cancelled)
        if (scrollApplied) {
            for (let t = 0; t < turtles.getTurtleCount(); t++) {
                const turtle = turtles.getTurtle(t);
                if (turtle.inTrash) {
                    continue;
                }

                if (turtle.painter.penState) {
                    turtle.painter._processColor();
                    if (this.turtle.ctx.lineWidth !== turtle.painter.stroke) {
                        this.turtle.ctx.lineWidth = turtle.painter.stroke;
                    }
                    if (this.turtle.ctx.lineCap !== "round") {
                        this.turtle.ctx.lineCap = "round";
                    }
                    this.turtle.ctx.beginPath();
                    this.turtle.ctx.moveTo(turtle.container.x + dx, turtle.container.y + dy);
                    this.turtle.ctx.lineTo(turtle.container.x, turtle.container.y);
                    this.turtle.ctx.stroke();
                    this.turtle.ctx.closePath();
                }
            }
        }

        this._scheduleCanvasUpdate();
    }

    /**
     * Sets color.
     * Color sets hue but also selects maximum chroma.
     *
     * @param color - hex code specifying color
     */
    doSetColor(color) {
        if (!Number.isFinite(Number(color))) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        this.closeSVG();
        this.color = Number(color);
        const results = getcolor(this.color);
        this.canvasValue = results[0];
        this.value = results[0];
        this.canvasChroma = results[1];
        this.chroma = results[1];
        this._canvasColor = results[2];
        this._processColor();
    }

    /**
     * Sets chroma for canvas.
     *
     * @param chroma - chroma hex code
     */
    doSetChroma(chroma) {
        if (!Number.isFinite(Number(chroma))) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        this.closeSVG();
        this.chroma = Number(chroma);
        this._canvasColor = getMunsellColor(this.color, this.value, this.chroma);
        this._processColor();
    }

    /**
     * Sets shade for canvas.
     *
     * @param shade - shade hex code
     */
    doSetValue(shade) {
        if (!Number.isFinite(Number(shade))) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        this.closeSVG();
        this.value = Number(shade);
        this._canvasColor = getMunsellColor(this.color, this.value, this.chroma);
        this._processColor();
    }

    /**
     * Sets hue for canvas.
     *
     * @param hue - hue hex code
     */
    doSetHue(hue) {
        if (!Number.isFinite(Number(hue))) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        this.closeSVG();
        this.color = Number(hue);
        this._canvasColor = getMunsellColor(this.color, this.value, this.chroma);
        this._processColor();
    }

    /**
     * Sets pen's alpha value (transparency).
     *
     * @param alpha - alpha value
     */
    doSetPenAlpha(alpha) {
        alpha = Number(alpha);
        if (!Number.isFinite(alpha)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        this.closeSVG();
        this.canvasAlpha = clampNumber(alpha, 0, 1);
        this._processColor();
    }

    /**
     * Sets the pen's translucency as the Set Translucency block takes it:
     * 0 is opaque and 100 is invisible.
     *
     * @param translucency - translucency from 0 to 100
     */
    doSetTranslucency(translucency) {
        translucency = Number(translucency);
        if (!Number.isFinite(translucency)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        this.doSetPenAlpha(1.0 - (translucency % 101) / 100);
    }

    /**
     * Sets pen size/thickness.
     *
     * @param size - pen size which is assigned to pen stroke
     */
    doSetPensize(size) {
        size = Number(size);
        if (!Number.isFinite(size)) {
            this.turtles.activity.errorMsg(NANERRORMSG);
            return;
        }
        // A canvas ignores a lineWidth of 0 or less and keeps the old width, so
        // storing it would leave the Pen size block and SVG export out of step.
        if (size <= 0) {
            this.turtles.activity.errorMsg(_("Pen size must be greater than 0."));
            return;
        }

        this.closeSVG();
        this.stroke = size;
        if (this.turtle.ctx.lineWidth !== this.stroke) {
            this.turtle.ctx.lineWidth = this.stroke;
        }
    }

    /**
     * Toggles penState: puts pen 'up'.
     */
    doPenUp() {
        this.closeSVG();
        this._penDown = false;
    }

    /**
     * Toggles penState: puts pen 'down'.
     */
    doPenDown() {
        this._penDown = true;
    }

    /**
     * Begins fill path.
     */
    doStartFill() {
        /// Start tracking points here
        this.closeSVG();
        this.turtle.ctx.beginPath();
        this._fillState = true;
    }

    /**
     * Ends fill path.
     */
    doEndFill() {
        // Redraw the points with fill enabled
        this.turtle.ctx.fill();
        this.turtle.ctx.closePath();
        this.closeSVG();
        this._fillState = false;
    }

    /**
     * Begins hollow line by toggling hollowState (to true).
     */
    doStartHollowLine() {
        this._hollowState = true; // start tracking points here
    }

    /**
     * Ends hollow line by toggling hollowState (to false).
     */
    doEndHollowLine() {
        this._hollowState = false; // redraw the points with fill enabled
    }

    /**
     * Sets font.
     *
     * @param font - font object
     */
    doSetFont(font) {
        this._font = font;
        this.turtle.updateCache();
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = Painter;
}

// Export to global scope for browser (RequireJS shim)
if (typeof window !== "undefined") {
    window.Painter = Painter;
}
