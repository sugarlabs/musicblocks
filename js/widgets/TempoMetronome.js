/**
 * MusicBlocks
 *
 * @copyright 2016-21 Walter Bender
 * @copyright 2016 Hemant Kasat
 * @copyright 2026 Music Blocks contributors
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
   global
   _, Singer, Tempo, getDrumSynthName
 */

/* exported TempoMetronome */

/**
 * @file TempoMetronome.js
 * @description Tempo widget metronome: pausing and resuming it, and drawing each row's ball
 * bouncing across its canvas, with a click on every beat.
 *
 * The methods are moved as they were from the Tempo class, which copies them onto
 * Tempo.prototype (see Tempo.installModules), so `this` is still the widget.
 */
class TempoMetronome {
    /**
     * @public
     * @returns {void}
     */
    pause() {
        if (this.widgetWindow && this.widgetWindow.timerManager) {
            this.widgetWindow.timerManager.clearInterval(this._intervalID);
        } else {
            clearInterval(this._intervalID);
        }
        this.isMoving = false;
        if (typeof this._updatePauseButton === "function") {
            this._updatePauseButton(false);
        }
    }

    /**
     * @public
     * @returns {void}
     */
    resume() {
        const wasMoving = this.isMoving;

        // Reset widget time since we are restarting. We will no longer keep synch with the turtles.
        const d = new Date();
        for (let i = 0; i < this.BPMs.length; i++) {
            this._widgetFirstTimes[i] = d.getTime();
            this._widgetNextTimes[i] = this._widgetFirstTimes[i] + this._intervals[i];
            this._directions[i] = 1;
        }

        // Restart the interval.
        if (this._intervalID !== null) {
            if (this.widgetWindow && this.widgetWindow.timerManager) {
                this.widgetWindow.timerManager.clearInterval(this._intervalID);
            } else {
                clearInterval(this._intervalID);
            }
        }

        if (this.widgetWindow && this.widgetWindow.timerManager) {
            this._intervalID = this.widgetWindow.timerManager.setInterval(() => {
                this._draw();
            }, Tempo.TEMPOINTERVAL);
        } else {
            this._intervalID = setInterval(() => {
                this._draw();
            }, Tempo.TEMPOINTERVAL);
        }

        this.isMoving = true;
        if (!wasMoving && typeof this._updatePauseButton === "function") {
            this._updatePauseButton(true);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    _draw() {
        // First thing to do is figure out where we are supposed to be based on the elapsed time.
        const d = new Date();
        let tempoCanvas, deltaTime, dx, ctx;
        for (let i = 0; i < this.BPMs.length; i++) {
            tempoCanvas = this.tempoCanvases[i];
            if (!tempoCanvas) continue;

            // Each row has its own position: on the frame of a beat it isn't worked out from the
            // time, so it is set to the edge below rather than left at the row before's.
            let x;

            // We start the music clock as the first note is being played.
            if (this._widgetFirstTimes[i] === null) {
                this._widgetFirstTimes[i] = d.getTime();
                this._widgetNextTimes[i] = this._widgetFirstTimes[i] + this._intervals[i];
            }

            // How much time has gone by?
            deltaTime = this._widgetNextTimes[i] - d.getTime();

            // Are we done yet?
            if (d.getTime() > this._widgetNextTimes[i]) {
                const timerManager = this.activity?.logo?._timerManager;
                if (
                    this._countInTimer !== null &&
                    timerManager?._activeTimers instanceof Set &&
                    !timerManager._activeTimers.has(this._countInTimer)
                ) {
                    this._countInTimer = null;
                }
                // Play a tone unless a count-in is active or count-in mode is muted during playback.
                const muteClick =
                    this._countInPending ||
                    this._countInTimer !== null ||
                    (this.countInEnabled &&
                        typeof this.activity?.turtles?.running === "function" &&
                        this.activity.turtles.running());
                if (!muteClick) {
                    this.activity.logo.synth.trigger(
                        0,
                        ["C2"],
                        0.0625,
                        Tempo.TEMPOSYNTH,
                        null,
                        null,
                        false
                    );
                }
                this._widgetNextTimes[i] += this._intervals[i];

                // If the loop fell behind (e.g. a throttled background tab), skip the
                // missed beats instead of replaying them one per frame. Keep the
                // beat phase so the next beat still lands on the original grid.
                let beatsPassed = 1;
                if (this._intervals[i] > 0 && d.getTime() >= this._widgetNextTimes[i]) {
                    const missed =
                        Math.floor((d.getTime() - this._widgetNextTimes[i]) / this._intervals[i]) +
                        1;
                    this._widgetNextTimes[i] += missed * this._intervals[i];
                    beatsPassed += missed;
                }

                // Ensure we are at the edge (flip once per beat that went by).
                if (beatsPassed % 2 === 1) {
                    this._directions[i] = this._directions[i] === -1 ? 1 : -1;
                }
            } else {
                // Determine new x position based on delta time.
                if (this._intervals[i] !== 0) {
                    dx = tempoCanvas.width * (deltaTime / this._intervals[i]);
                } else {
                    dx = 0;
                }

                // Set this._xradius based on the dx to achieve the compressing effect
                if (tempoCanvas.width - dx <= Tempo.YRADIUS / 3) {
                    this._xradius = tempoCanvas.width - dx;
                } else if (dx <= Tempo.YRADIUS / 3) {
                    this._xradius = dx;
                } else {
                    this._xradius = Tempo.YRADIUS / 3;
                }

                // Set x based on dx and direction
                if (this._directions[i] === -1) {
                    x = tempoCanvas.width - dx;
                } else {
                    x = dx;
                }
            }

            // Set x value if it is undefined
            if (x === undefined) {
                if (this._directions[i] === -1) {
                    x = 0;
                } else {
                    x = tempoCanvas.width;
                }
            }

            ctx = tempoCanvas.getContext("2d");
            ctx.clearRect(0, 0, tempoCanvas.width, tempoCanvas.height);
            ctx.beginPath();
            ctx.fillStyle = "rgba(0,0,0,1)";
            ctx.ellipse(
                x,
                Tempo.YRADIUS,
                Math.max(this._xradius, 1),
                Tempo.YRADIUS,
                0,
                0,
                Math.PI * 2
            );
            ctx.fill();
            ctx.closePath();
        }
    }

    /**
     * Cancels any active 1-measure count-in without invoking its completion callback.
     * @public
     * @returns {void}
     */
    cancelCountIn() {
        this._countInToken = (this._countInToken || 0) + 1;
        this._countInPending = false;
        if (this._countInTimer !== null && this._countInTimer !== undefined) {
            const timerManager = this.activity?.logo?._timerManager;
            if (timerManager && typeof timerManager.clearTimeout === "function") {
                timerManager.clearTimeout(this._countInTimer);
            } else {
                clearTimeout(this._countInTimer);
            }
            this._countInTimer = null;
        }
    }

    /**
     * Plays a 1-measure metronome count-in at the current tempo and meter, then invokes onComplete.
     * @public
     * @param {object} activity - The Activity instance.
     * @param {Function} onComplete - Callback invoked after the final count-in beat.
     * @returns {void}
     */
    startCountIn(activity, onComplete) {
        this.cancelCountIn();
        const token = (this._countInToken = (this._countInToken || 0) + 1);
        this._countInPending = true;
        if (activity) {
            this.activity = activity;
        }
        const act = this.activity;
        const singer = this.BPMTurtles?.[0]?.singer || act?.turtles?.turtleList?.[0]?.singer;
        const rawBeats = singer?.beatsPerMeasure;
        const beats =
            Number.isFinite(rawBeats) && rawBeats > 0
                ? Math.min(16, Math.max(1, Math.round(rawBeats)))
                : 4;
        const masterBpm =
            typeof Singer !== "undefined" &&
            Number.isFinite(Singer.masterBPM) &&
            Singer.masterBPM > 0
                ? Singer.masterBPM
                : 90;
        const rowBpm = this.BPMs?.[0];
        const rawBeatValue = this.beatValues?.[0];
        const rowBeatValue =
            Number.isFinite(rawBeatValue) && rawBeatValue > 0 ? rawBeatValue : 0.25;
        const bpm =
            Number.isFinite(rowBpm) && rowBpm > 0 ? rowBpm * (rowBeatValue / 0.25) : masterBpm;
        const rawNoteValue = singer?.noteValuePerBeat;
        const noteValue = Number.isFinite(rawNoteValue) && rawNoteValue > 0 ? rawNoteValue : 4;
        const intervalMs = (60 / bpm) * (4 / noteValue) * 1000;

        const synth = act?.logo?.synth;
        const loads = [];
        if (synth && typeof synth.loadSynth === "function") {
            if (typeof getDrumSynthName === "function") {
                loads.push(synth.loadSynth(0, getDrumSynthName(Tempo.TEMPOSYNTH)));
            }
            loads.push(synth.loadSynth(0, "snare drum"));
        }
        const pendingLoads = loads.filter(res => res && typeof res.then === "function");

        const timerManager = act?.logo?._timerManager;
        const schedule = (fn, delay) =>
            timerManager && typeof timerManager.setTimeout === "function"
                ? timerManager.setTimeout(fn, delay)
                : setTimeout(fn, delay);

        let beat = 1;
        const step = () => {
            if (beat > beats) {
                this._countInTimer = null;
                this._countInPending = false;
                if (typeof onComplete === "function") {
                    onComplete();
                }
                return;
            }
            if (synth && typeof synth.trigger === "function") {
                const instrument = beat === 1 ? "snare drum" : Tempo.TEMPOSYNTH;
                synth.trigger(0, ["C2"], 0.0625, instrument, null, null, false);
            }
            if (typeof act?.textMsg === "function") {
                const label = typeof _ === "function" ? _("Count-in: %s") : "Count-in: %s";
                act.textMsg(
                    label.replace(/%s/g, beat),
                    Math.max(200, Math.round(intervalMs * 0.8))
                );
            }
            beat += 1;
            this._countInTimer = schedule(step, intervalMs);
        };

        if (pendingLoads.length > 0) {
            const fallback = () => {
                if (token === this._countInToken) {
                    this._countInPending = false;
                    if (typeof onComplete === "function") {
                        onComplete();
                    }
                }
            };
            Promise.all(pendingLoads).then(results => {
                if (token !== this._countInToken) {
                    return;
                }
                if (results.some(res => res === null)) {
                    fallback();
                    return;
                }
                step();
            }, fallback);
        } else {
            step();
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = TempoMetronome;
}
