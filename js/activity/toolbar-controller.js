// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _THIS_IS_MUSIC_BLOCKS_ */

/* exported setupToolbarController, ToolbarController */

/**
 * Manages the execution controls for Music Blocks.
 *
 * Owns: execution state (runMode), logo execution triggers, speed/delay configuration,
 * and synth resume calls.
 *
 * Does NOT own: DOM elements, colors, button styles, visibility toggles, or workspace resizing.
 */
class ToolbarController {
    /**
     * @param {object} activity - The Activity instance.
     */
    constructor(activity) {
        this.activity = activity;
        this.runMode = "normal";
    }

    /**
     * Clears canvas for all turtles before a fresh Run.
     * Toolbar Run paths only — not on block clicks or widgets.
     */
    _clearAllTurtles() {
        for (const turtle of this.activity.turtles.turtleList) {
            turtle.painter.doClear(true, true, true);
        }
    }

    /**
     * Runs Music Blocks at full speed.
     * @param {object} env - Environment parameters for execution.
     * @param {number} currentDelay - The turtle delay before this button action.
     */
    runFast(env, currentDelay) {
        this.runMode = "normal";
        this.activity.logo?.tempo?.cancelCountIn?.();

        this.activity.logo.turtleDelay = 0;
        if (this.activity.logo?.synth?.resume) {
            this.activity.logo.synth.resume();
        }

        if (!this.activity.turtles.running()) {
            const startRun = () => {
                if (this.activity.turtles.running()) {
                    return;
                }
                this._clearAllTurtles();
                this.activity.logo.runLogoCommands(null, env);
            };
            const tempo = this.activity.logo?.tempo;
            if (tempo?.countInEnabled && typeof tempo.startCountIn === "function") {
                tempo.startCountIn(this.activity, startRun);
            } else {
                startRun();
            }
        } else {
            if (currentDelay !== 0) {
                // Keep playing at full speed.
                this.activity.logo.step();
            } else {
                // Stop and restart.
                this.activity.logo.doStopTurtles();

                const that = this;
                this.activity.logo._timerManager.setTimeout(() => {
                    // Stop leaves the drawing in place, so clear here the way
                    // every other Run path does before starting fresh.
                    that._clearAllTurtles();
                    that.activity.logo.runLogoCommands(null, env);
                }, 500);
            }
        }
    }

    /**
     * Runs Music Blocks at a slower rate.
     */
    runSlow() {
        this.runMode = "slow";
        this.activity.logo?.tempo?.cancelCountIn?.();
        this.activity.logo.turtleDelay = this.activity.DEFAULTDELAY || 500;
        if (this.activity.logo?.synth?.resume) {
            this.activity.logo.synth.resume();
        }

        if (!this.activity.turtles.running()) {
            this._clearAllTurtles();
            this.activity.logo.runLogoCommands();
        } else {
            this.activity.logo.step();
        }
    }

    /**
     * Runs Music Blocks step by step.
     * @returns {string|null} "started", "stopped", or null.
     */
    runStep() {
        this.runMode = "step";
        this.activity.logo?.tempo?.cancelCountIn?.();
        const turtleCount = Object.keys(this.activity.logo.stepQueue).length;
        if (this.activity.logo?.synth?.resume) {
            this.activity.logo.synth.resume();
        }

        const TURTLESTEP = this.activity.TURTLESTEP !== undefined ? this.activity.TURTLESTEP : -1;

        if (turtleCount === 0 || this.activity.logo.turtleDelay !== TURTLESTEP) {
            // Either we haven't set up a queue or we are switching modes.
            this.activity.logo.turtleDelay = TURTLESTEP;
            // Queue and take first step.
            let started = false;
            if (!this.activity.turtles.running()) {
                this._clearAllTurtles();
                this.activity.logo.runLogoCommands();
                started = true;
            }
            if (started) {
                // runLogoCommands() dispatches the start block(s) asynchronously
                // (via a setTimeout(0) inside runLogoCommands), so the stepQueue
                // is still empty at this point. Calling step() synchronously here
                // would iterate over an empty queue and advance nothing, wasting
                // the very first click and forcing an extra click before the first
                // block runs. Defer the first step() so it runs after the queue
                // has been populated.
                this.activity.logo._timerManager.setTimeout(() => this.activity.logo.step(), 0);
            } else {
                this.activity.logo.step();
            }
            return started ? "started" : null;
        } else {
            const noBlocks = Object.keys(this.activity.logo.stepQueue).every(
                key => this.activity.logo.stepQueue[key].length === 0
            );
            if (noBlocks) {
                this.activity.logo.doStopTurtles();
                return "stopped";
            }
            this.activity.logo.turtleDelay = TURTLESTEP;
            this.activity.logo.step();
            return null;
        }
    }

    /**
     * Stops running of Music Blocks.
     * @param {boolean} onblur - Indicates if the stop was triggered by loss of focus.
     * @returns {boolean} True if stopped successfully, false if bypassed.
     */
    hardStop(onblur) {
        if (onblur === undefined) {
            onblur = false;
        }

        // Use bare global: set by loader.js as window._THIS_IS_MUSIC_BLOCKS_ = true.
        // All other files in this repo (toolbar.js, status.js, turtledefs.js) access
        // it the same way via /* global _THIS_IS_MUSIC_BLOCKS_ */.
        if (onblur && typeof _THIS_IS_MUSIC_BLOCKS_ !== "undefined" && _THIS_IS_MUSIC_BLOCKS_) {
            return false;
        }

        this.activity.logo?.tempo?.cancelCountIn?.();
        this.activity.logo.doStopTurtles();
        return true;
    }
}

/**
 * Attaches a ToolbarController instance to the activity.
 * Called once from the Activity constructor, before setupDependencies().
 * @param {object} activity - The Activity instance.
 */
const setupToolbarController = activity => {
    const controller = new ToolbarController(activity);
    activity.toolbarController = controller;
};

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.setupToolbarController = setupToolbarController;
        return { setupToolbarController, ToolbarController };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { setupToolbarController, ToolbarController };
}
