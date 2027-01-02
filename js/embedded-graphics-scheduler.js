// Copyright (c) 2014-2021 Walter Bender
// Copyright (c) 2015 Yash Khandelwal
// Copyright (c) 2020 Anindya Kundu
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   NOTEDIV, define
 */

/*
   exported

   EmbeddedGraphicsScheduler
 */

/**
 * @class
 * @classdesc Schedules embedded graphics commands during note playback.
 * Extracted from Logo.dispatchTurtleSignals to own all animation-scheduling
 * responsibilities for turtle graphics that occur inside note blocks.
 */
class EmbeddedGraphicsScheduler {
    /**
     * @constructor
     * @param {Object} logo - The Logo instance this scheduler operates on behalf of.
     *   Required members: turtles, blockList, parseArg, processShow, processSpeak,
     *   stopTurtle, svgBackground, _timerManager, deps.utils.delayExecution,
     *   deps.textMsg.
     */
    constructor(logo) {
        this._logo = logo;
    }

    /**
     * @param {number|{blk: number, values: Map, receivedArg: *}} entry - Entry of a note's
     *     embedded graphics.
     * @returns {number} Block id of the entry.
     */
    _blockId(entry) {
        return typeof entry === "object" ? entry.blk : entry;
    }

    /**
     * Evaluates an argument of an embedded graphics block. Boxes, action arguments
     * and heap entries give the value they had when the program reached the block.
     *
     * @param {number} turtle - Turtle index.
     * @param {number|{blk: number, values: Map, receivedArg: *}} entry - Entry of a note's
     *     embedded graphics.
     * @param {number} n - Connection of the argument.
     * @returns {*} The argument's value.
     */
    _parseArg(turtle, entry, n) {
        const logo = this._logo;
        const b = this._blockId(entry);
        // Calculate can play another note while this argument is read
        const outerValues = logo._keptValues;
        logo._keptValues = entry?.values ?? null;
        try {
            return logo.parseArg(
                logo,
                turtle,
                logo.blockList[b].connections[n],
                b,
                entry?.receivedArg ?? null
            );
        } finally {
            logo._keptValues = outerValues;
        }
    }

    /**
     * Schedules turtle graphics commands to execute progressively over the
     * duration of a note, matching the timing of the note playback.
     *
     * @param {number} turtle - Turtle index.
     * @param {number} beatValue - Duration of the note in beats (seconds).
     * @param {number} blk - Block index of the note block.
     * @param {number} delay - Initial delay before the first graphic fires (seconds).
     */
    async schedule(turtle, beatValue, blk, delay) {
        const logo = this._logo;
        const tur = logo.turtles.ithTurtle(turtle);

        if (Object.keys(tur.singer.embeddedGraphics).length === 0) return;

        if (!(blk in tur.singer.embeddedGraphics)) return;

        if (tur.singer.embeddedGraphics[blk].length === 0) return;

        // If an earlier note's graphics are still in flight, add a slight
        // delay before drawing any new graphics. schedule() is async and
        // callers do not await it, so consecutive notes routinely overlap;
        // a counter (rather than a boolean) ensures a call that finishes
        // early cannot mark a still-running later call as done.
        if (tur.embeddedGraphicsPending > 0) {
            delay += 0.1;
        }

        // Remember which generation this call belongs to, so that if a
        // turtle/run reset happens before this call finishes, its eventual
        // completion does not decrement a count that has moved on to a
        // different generation of work (see #8639 follow-up).
        const generation = tur.embeddedGraphicsGeneration;
        tur.embeddedGraphicsPending += 1;

        const suppressOutput = tur.singer.suppressOutput;

        const fillState = { inFillClamp: false };
        const hollowState = { inHollowLineClamp: false };
        // Set by a Wrap block in this note. Until then, the painter's own setting applies.
        let wrap;

        const embeddedGraphicsLength = tur.singer.embeddedGraphics[blk].length;
        let extendedGraphicsCounter = 0;
        for (let i = 0; i < embeddedGraphicsLength; i++) {
            const b = tur.singer.embeddedGraphics[blk][i];
            switch (logo.blockList[this._blockId(b)].name) {
                case "forward":
                case "back":
                case "right":
                case "left":
                case "arc":
                    ++extendedGraphicsCounter;
                    break;
                default:
                    break;
            }
        }

        // Cheat by 0.5% so that the mouse has time to complete its work.
        let stepTime = ((beatValue - delay) * 995) / NOTEDIV;
        if (stepTime < 0) stepTime = 0;

        // We do each graphics action sequentially, so we need to
        // divide stepTime by the length of the embedded graphics
        // array.
        if (extendedGraphicsCounter > 0) {
            stepTime = stepTime / extendedGraphicsCounter;
        }

        let waitTime = delay * 1000;

        // Update the turtle graphics every 50ms within a note.
        if (stepTime > 200) {
            tur.singer.dispatchFactor = NOTEDIV / 32;
        } else if (stepTime > 100) {
            tur.singer.dispatchFactor = NOTEDIV / 16;
        } else if (stepTime > 50) {
            tur.singer.dispatchFactor = NOTEDIV / 8;
        } else if (stepTime > 25) {
            tur.singer.dispatchFactor = NOTEDIV / 4;
        } else if (stepTime > 12.5) {
            tur.singer.dispatchFactor = NOTEDIV / 2;
        } else {
            tur.singer.dispatchFactor = NOTEDIV;
        }

        for (let i = 0; i < embeddedGraphicsLength; i++) {
            const b = tur.singer.embeddedGraphics[blk][i];
            const name = logo.blockList[this._blockId(b)].name;

            switch (name) {
                case "setcolor":
                case "sethue":
                case "setshade":
                case "settranslucency":
                case "setgrey":
                case "setpensize":
                case "setfont":
                    this._pen(tur, suppressOutput, turtle, name, b, waitTime);
                    break;

                case "penup":
                case "pendown":
                    if (!suppressOutput) {
                        this._pen(tur, suppressOutput, turtle, name, null, waitTime);
                    }
                    break;

                case "background":
                    this._background(tur, suppressOutput, turtle, waitTime);
                    break;

                case "clear":
                    this._clear(tur, suppressOutput, waitTime);
                    break;

                case "erasemedia":
                    this._eraseMedia(tur, suppressOutput, waitTime);
                    break;

                case "fill":
                    this._fill(tur, suppressOutput, fillState, waitTime);
                    break;

                case "wrap":
                    wrap = b.wrap;
                    break;

                case "hollowline":
                    this._hollowline(tur, suppressOutput, hollowState, waitTime);
                    break;

                case "controlpoint1":
                    this._cp1(tur, suppressOutput, turtle, b, waitTime);
                    break;

                case "controlpoint2":
                    this._cp2(tur, suppressOutput, turtle, b, waitTime);
                    break;

                case "bezier":
                    /**
                     * @todo Is there a reasonable way to break the bezier
                     * curve up into small steps?
                     */
                    this._bezier(tur, suppressOutput, turtle, b, waitTime);
                    break;

                case "setheading":
                    this._setheading(tur, suppressOutput, turtle, b, waitTime);
                    break;

                case "right":
                    this._right(tur, suppressOutput, turtle, b, waitTime, stepTime, 1);
                    waitTime += NOTEDIV * stepTime;
                    break;

                case "left":
                    this._right(tur, suppressOutput, turtle, b, waitTime, stepTime, -1);
                    waitTime += NOTEDIV * stepTime;
                    break;

                case "forward":
                    this._forward(tur, suppressOutput, turtle, b, waitTime, stepTime, 1, wrap);
                    waitTime += NOTEDIV * stepTime;
                    break;

                case "back":
                    this._forward(tur, suppressOutput, turtle, b, waitTime, stepTime, -1, wrap);
                    waitTime += NOTEDIV * stepTime;
                    break;

                case "setxy":
                    this._setxy(tur, suppressOutput, turtle, b, waitTime);
                    break;

                case "scrollxy":
                    this._scrollxy(tur, suppressOutput, turtle, b, waitTime);
                    break;

                case "show":
                    this._show(suppressOutput, turtle, b, waitTime);
                    break;

                case "speak":
                    this._speak(suppressOutput, turtle, b, waitTime);
                    break;

                case "print":
                    this._print(suppressOutput, turtle, b, waitTime);
                    break;

                case "arc":
                    this._arc(tur, suppressOutput, turtle, b, waitTime, stepTime);
                    waitTime += NOTEDIV * stepTime;
                    break;

                default:
                    break;
            }
        }

        // Mark the end time of this note's graphics operations. Only
        // decrement this call's own share of the count, rather than setting
        // it back to zero outright, since another call may still be pending.
        await logo.deps.utils.delayExecution(beatValue * 1000);
        if (tur.embeddedGraphicsGeneration === generation) {
            tur.embeddedGraphicsPending -= 1;
        }
        // else: a turtle/run reset happened while this call was pending.
        // The count already belongs to a new generation of work that this
        // stale call knows nothing about, so leave it alone.
    }

    /**
     * Returns a guard that cancels a graphics step once the run stops or
     * the turtle is stopped on its own.
     *
     * @param {Object} tur - The turtle drawing the step.
     * @returns {Function}
     */
    _stopped(tur) {
        const logo = this._logo;
        const run = tur.runGeneration;
        return () => logo.stopTurtle || tur.runGeneration !== run;
    }

    /**
     * Reads the arguments of a graphics step when it is due, then runs the step.
     * Reading them can stop the run, e.g. on an error in Calculate, so the guard
     * is checked again before anything is drawn.
     *
     * @param {Object} tur - The turtle drawing the step.
     * @param {number} timeout - Delay in milliseconds.
     * @param {Function} read - Returns the arguments as an array.
     * @param {Function} step - Called with the arguments.
     */
    _runLater(tur, timeout, read, step) {
        const stopped = this._stopped(tur);
        this._logo._timerManager.setGuardedTimeout(
            () => {
                const args = read();
                if (!stopped()) step(...args);
            },
            timeout,
            stopped
        );
    }

    _pen(tur, suppressOutput, turtle, name, b, timeout) {
        const logo = this._logo;
        const readArgs = () =>
            name === "penup" || name === "pendown" ? [] : [this._parseArg(turtle, b, 1)];
        const _penSwitch = arg => {
            switch (name) {
                case "penup":
                    tur.painter.doPenUp();
                    break;
                case "pendown":
                    tur.painter.doPenDown();
                    break;
                case "setcolor":
                    tur.painter.doSetColor(arg);
                    break;
                case "sethue":
                    tur.painter.doSetHue(arg);
                    break;
                case "setshade":
                    tur.painter.doSetValue(arg);
                    break;
                case "settranslucency":
                    tur.painter.doSetTranslucency(arg);
                    break;
                case "setgrey":
                    tur.painter.doSetChroma(arg);
                    break;
                case "setpensize":
                    tur.painter.doSetPensize(arg);
                    break;
                case "setfont":
                    tur.painter.doSetFont(arg);
                    break;
            }
        };

        if (suppressOutput) {
            _penSwitch(...readArgs());
        } else {
            this._runLater(tur, timeout, readArgs, _penSwitch);
        }
    }

    _background(tur, suppressOutput, turtle, timeout) {
        const logo = this._logo;
        const _setBackground = () => {
            logo.turtles.setBackgroundColor(turtle);
            logo.svgOutput = "";
        };

        if (suppressOutput) {
            _setBackground();
        } else {
            logo._timerManager.setGuardedTimeout(_setBackground, timeout, this._stopped(tur));
        }
    }

    _clear(tur, suppressOutput, timeout) {
        const logo = this._logo;
        if (suppressOutput) {
            const savedPenState = tur.painter.penState;
            tur.painter.penState = false;
            tur.painter.doSetXY(0, 0);
            tur.painter.doSetHeading(0);
            tur.painter.penState = savedPenState;
            logo.svgBackground = true;
        } else {
            // Same as the Clear block outside a note, in turn with the
            // note's other graphics.
            logo._timerManager.setGuardedTimeout(
                () => {
                    logo.svgBackground = true;
                    tur.painter.doClear(true, true, true);
                },
                timeout,
                this._stopped(tur)
            );
        }
    }

    _eraseMedia(tur, suppressOutput, timeout) {
        const logo = this._logo;
        if (suppressOutput) return;
        logo._timerManager.setGuardedTimeout(
            () => tur.painter.doClearMedia(),
            timeout,
            this._stopped(tur)
        );
    }

    _right(tur, suppressOutput, turtle, b, waitTime, stepTime, sign) {
        // Read once, when the first step runs, after the graphics before it.
        let arg = null;
        const readArg = () => (arg ??= this._parseArg(turtle, b, 1) * sign);
        if (suppressOutput) {
            const amount = readArg();
            const savedPenState = tur.painter.penState;
            tur.painter.penState = false;
            tur.painter.doRight(amount);
            tur.painter.penState = savedPenState;
        } else {
            for (let t = 0; t < NOTEDIV / tur.singer.dispatchFactor; t++) {
                const deltaTime = waitTime + t * stepTime * tur.singer.dispatchFactor;
                const steps = NOTEDIV / tur.singer.dispatchFactor;
                this._runLater(
                    tur,
                    deltaTime,
                    () => [readArg()],
                    amount => tur.painter.doRight(amount / steps)
                );
            }
        }
    }

    _setheading(tur, suppressOutput, turtle, b, timeout) {
        if (suppressOutput) {
            const arg = this._parseArg(turtle, b, 1);
            tur.painter.doSetHeading(arg);
        } else {
            this._runLater(
                tur,
                timeout,
                () => [this._parseArg(turtle, b, 1)],
                arg => {
                    tur.painter.doSetHeading(arg);
                }
            );
        }
    }

    _forward(tur, suppressOutput, turtle, b, waitTime, stepTime, sign, wrap) {
        // Read once, when the first step runs, after the graphics before it.
        let arg = null;
        const readArg = () => (arg ??= this._parseArg(turtle, b, 1) * sign);
        const move = (...args) => {
            const savedWrap = tur.painter.wrap;
            if (wrap !== undefined) tur.painter.wrap = wrap;
            tur.painter.doForward(...args);
            tur.painter.wrap = savedWrap;
        };
        if (suppressOutput) {
            const amount = readArg();
            const savedPenState = tur.painter.penState;
            tur.painter.penState = false;
            move(amount);
            tur.painter.penState = savedPenState;
        } else {
            for (let t = 0; t < NOTEDIV / tur.singer.dispatchFactor; t++) {
                const deltaTime = waitTime + t * stepTime * tur.singer.dispatchFactor;
                const steps = NOTEDIV / tur.singer.dispatchFactor;
                let phase = "middle";
                if (t === 0) {
                    phase = "first";
                } else if (t === Math.ceil(NOTEDIV / tur.singer.dispatchFactor) - 1) {
                    phase = "last";
                }
                this._runLater(
                    tur,
                    deltaTime,
                    () => [readArg()],
                    amount => move(amount / steps, phase, amount)
                );
            }
        }
    }

    _scrollxy(tur, suppressOutput, turtle, b, timeout) {
        if (suppressOutput) {
            const arg1 = this._parseArg(turtle, b, 1);
            const arg2 = this._parseArg(turtle, b, 2);
            tur.painter.doScrollXY(arg1, arg2);
        } else {
            this._runLater(
                tur,
                timeout,
                () => [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)],
                (arg1, arg2) => {
                    tur.painter.doScrollXY(arg1, arg2);
                }
            );
        }
    }

    _setxy(tur, suppressOutput, turtle, b, timeout) {
        if (suppressOutput) {
            const savedPenState = tur.painter.penState;
            const arg1 = this._parseArg(turtle, b, 1);
            const arg2 = this._parseArg(turtle, b, 2);
            tur.painter.penState = false;
            tur.painter.doSetXY(arg1, arg2);
            tur.painter.penState = savedPenState;
        } else {
            this._runLater(
                tur,
                timeout,
                () => [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)],
                (arg1, arg2) => {
                    tur.painter.doSetXY(arg1, arg2);
                }
            );
        }
    }

    _show(suppressOutput, turtle, b, timeout) {
        const logo = this._logo;
        if (suppressOutput) return;
        this._runLater(
            logo.turtles.ithTurtle(turtle),
            timeout,
            () => [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)],
            (arg1, arg2) => logo.processShow(turtle, null, arg1, arg2)
        );
    }

    _speak(suppressOutput, turtle, b, timeout) {
        const logo = this._logo;
        if (suppressOutput) return;
        this._runLater(
            logo.turtles.ithTurtle(turtle),
            timeout,
            () => [this._parseArg(turtle, b, 1)],
            arg => {
                // A muted mouse is not heard, so it does not speak either. Check
                // when the speech is due, in case the mouse was muted meanwhile.
                if (!logo.turtles.ithTurtle(turtle)?.muted) {
                    logo.processSpeak(arg);
                }
            }
        );
    }

    _print(suppressOutput, turtle, b, timeout) {
        const logo = this._logo;
        if (suppressOutput) return;
        this._runLater(
            logo.turtles.ithTurtle(turtle),
            timeout,
            () => [this._parseArg(turtle, b, 1)],
            arg => {
                if (arg === undefined || arg === null) return;
                logo.deps.textMsg(arg.toString());
            }
        );
    }

    _arc(tur, suppressOutput, turtle, b, waitTime, stepTime) {
        // Read once, when the first step runs, after the graphics before it.
        let args = null;
        const readArgs = () =>
            (args ??= [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)]);
        if (suppressOutput) {
            const [angle, radius] = readArgs();
            const savedPenState = tur.painter.penState;
            tur.painter.penState = false;
            tur.painter.doArc(angle, radius);
            tur.painter.penState = savedPenState;
        } else {
            for (let t = 0; t < NOTEDIV / tur.singer.dispatchFactor; t++) {
                const deltaTime = waitTime + t * stepTime * tur.singer.dispatchFactor;
                const steps = NOTEDIV / tur.singer.dispatchFactor;
                let phase = "middle";
                if (steps === 1) {
                    phase = undefined;
                } else if (t === 0) {
                    phase = "first";
                } else if (t === steps - 1) {
                    phase = "last";
                }
                this._runLater(tur, deltaTime, readArgs, (angle, radius) =>
                    tur.painter.doArc(angle / steps, radius, phase)
                );
            }
        }
    }

    _cp1(tur, suppressOutput, turtle, b, timeout) {
        if (suppressOutput) {
            const arg1 = this._parseArg(turtle, b, 1);
            const arg2 = this._parseArg(turtle, b, 2);
            tur.painter.cp1x = arg1;
            tur.painter.cp1y = arg2;
        } else {
            this._runLater(
                tur,
                timeout,
                () => [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)],
                (arg1, arg2) => {
                    tur.painter.cp1x = arg1;
                    tur.painter.cp1y = arg2;
                }
            );
        }
    }

    _cp2(tur, suppressOutput, turtle, b, timeout) {
        if (suppressOutput) {
            const arg1 = this._parseArg(turtle, b, 1);
            const arg2 = this._parseArg(turtle, b, 2);
            tur.painter.cp2x = arg1;
            tur.painter.cp2y = arg2;
        } else {
            this._runLater(
                tur,
                timeout,
                () => [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)],
                (arg1, arg2) => {
                    tur.painter.cp2x = arg1;
                    tur.painter.cp2y = arg2;
                }
            );
        }
    }

    _bezier(tur, suppressOutput, turtle, b, timeout) {
        if (suppressOutput) {
            const savedPenState = tur.painter.penState;
            const arg1 = this._parseArg(turtle, b, 1);
            const arg2 = this._parseArg(turtle, b, 2);
            tur.painter.penState = false;
            tur.painter.doBezier(arg1, arg2);
            tur.painter.penState = savedPenState;
        } else {
            this._runLater(
                tur,
                timeout,
                () => [this._parseArg(turtle, b, 1), this._parseArg(turtle, b, 2)],
                (arg1, arg2) => {
                    tur.painter.doBezier(arg1, arg2);
                }
            );
        }
    }

    _fill(tur, suppressOutput, fillState, timeout) {
        if (suppressOutput) {
            const savedPenState = tur.painter.penState;
            tur.painter.penState = false;
            if (fillState.inFillClamp) {
                tur.painter.doEndFill();
                fillState.inFillClamp = false;
            } else {
                tur.painter.doStartFill();
                fillState.inFillClamp = true;
            }
            tur.painter.penState = savedPenState;
        } else {
            const logo = this._logo;
            logo._timerManager.setGuardedTimeout(
                () => {
                    if (fillState.inFillClamp) {
                        tur.painter.doEndFill();
                        fillState.inFillClamp = false;
                    } else {
                        tur.painter.doStartFill();
                        fillState.inFillClamp = true;
                    }
                },
                timeout,
                this._stopped(tur)
            );
        }
    }

    _hollowline(tur, suppressOutput, hollowState, timeout) {
        if (suppressOutput) {
            if (hollowState.inHollowLineClamp) {
                tur.painter.doEndHollowLine();
                hollowState.inHollowLineClamp = false;
            } else {
                tur.painter.doStartHollowLine();
                hollowState.inHollowLineClamp = true;
            }
        } else {
            const logo = this._logo;
            logo._timerManager.setGuardedTimeout(
                () => {
                    if (hollowState.inHollowLineClamp) {
                        tur.painter.doEndHollowLine();
                        hollowState.inHollowLineClamp = false;
                    } else {
                        tur.painter.doStartHollowLine();
                        hollowState.inHollowLineClamp = true;
                    }
                },
                timeout,
                this._stopped(tur)
            );
        }
    }
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return EmbeddedGraphicsScheduler;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { EmbeddedGraphicsScheduler };
}

if (typeof window !== "undefined") {
    window.EmbeddedGraphicsScheduler = EmbeddedGraphicsScheduler;
}
