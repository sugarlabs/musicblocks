// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global DEFAULTVOICE, instruments, ManagedTimer, PREVIEWVOLUME, Singer, Tone, last */

/* exported JustLatticeAudio */

/**
 * @file JustLatticeAudio.js
 * @description Polyphonic WebAudio / Tone.js audio controller for the Just Intonation
 * 2D Lattice Keyboard widget. Guarantees lazy instrument readiness, exact attack/release
 * frequency symmetry, safe async cancellation, and timed sequence playback.
 */
class JustLatticeAudio {
    /**
     * @param {object} activity - The main MusicBlocks activity instance.
     * @param {object} [deps={}] - Optional dependency overrides for testing.
     */
    constructor(activity, deps = {}) {
        this.activity = activity;
        this._deps = deps;
        this.logo = deps.logo || (activity && activity.logo) || null;
        this.turtle = deps.turtle !== undefined ? deps.turtle : 0;
        this.voice =
            deps.voice || (typeof DEFAULTVOICE !== "undefined" ? DEFAULTVOICE : "electronic synth");

        this._activeVoices = new Map();
        this._loadedEpoch = null;
        this._loadedVoice = null;
        this._loadPromise = null;
        this._instrumentLoaded = false;
        this._volumeApplied = false;
        this._disposed = false;

        this.isPlaying = false;
        this.activeStep = -1;
        this._sequenceToken = 0;
        this._auditionToken = 0;
        this._onDoneCallback = null;

        this._timerManager =
            deps.timerManager || (typeof ManagedTimer !== "undefined" ? new ManagedTimer() : null);
        this._activeTimeouts = new Set();
    }

    /**
     * Ensures Tone audio context (if suspended) and the synth voice are loaded
     * at most once per synth epoch + voice name.
     * @private
     * @returns {Promise<boolean>}
     */
    async _ensureInstrument() {
        if (this._disposed) return false;
        const synth = this.logo && this.logo.synth;
        if (!synth) return false;

        const currentEpoch = synth._instrumentEpoch;
        if (this._loadedEpoch !== null && currentEpoch !== this._loadedEpoch) {
            // Synth instruments were disposed on external Stop; drop dead active-voice records.
            for (const [key, entry] of this._activeVoices.entries()) {
                if (entry.epoch !== currentEpoch && entry.started) {
                    this._activeVoices.delete(key);
                }
            }
            this._volumeApplied = false;
            this._instrumentLoaded = false;
        }

        if (!this._volumeApplied && typeof synth.setMasterVolume === "function") {
            const previewVol = typeof PREVIEWVOLUME !== "undefined" ? PREVIEWVOLUME : 80;
            synth.setMasterVolume(previewVol);
            this._volumeApplied = true;
        }

        if (
            typeof Tone !== "undefined" &&
            Tone.context &&
            Tone.context.state === "suspended" &&
            typeof Tone.start === "function"
        ) {
            try {
                await Tone.start();
            } catch (e) {
                // Continue; browsers may reject outside user gestures in non-interactive tests.
            }
        }

        if (this._disposed) return false;

        if (
            this._loadPromise &&
            this._loadedEpoch === currentEpoch &&
            this._loadedVoice === this.voice
        ) {
            const ok = await this._loadPromise;
            return ok !== false && !this._disposed;
        }

        if (typeof synth.loadSynth === "function") {
            this._loadedEpoch = currentEpoch;
            this._loadedVoice = this.voice;
            this._instrumentLoaded = false;
            this._loadPromise = (async () => {
                const turtleInstruments =
                    typeof instruments !== "undefined" && instruments
                        ? instruments[this.turtle]
                        : null;
                const hasExistingInstruments =
                    turtleInstruments && Object.keys(turtleInstruments).length > 0;
                if (!hasExistingInstruments && typeof synth.createDefaultSynth === "function") {
                    synth.createDefaultSynth(this.turtle);
                }
                const loaded = await synth.loadSynth(this.turtle, this.voice);
                if (!loaded) {
                    throw new Error("Failed to load voice: " + this.voice);
                }
                this._instrumentLoaded = true;
                return true;
            })().catch(() => {
                this._loadPromise = null;
                this._loadedEpoch = null;
                this._loadedVoice = null;
                this._instrumentLoaded = false;
                return false;
            });
            const ok = await this._loadPromise;
            return ok !== false && !this._disposed;
        }

        this._loadedEpoch = currentEpoch;
        this._loadedVoice = this.voice;
        this._instrumentLoaded = true;
        return true;
    }

    /**
     * Starts sustaining a note for a given lattice cell key at an exact frequency.
     * Stores the exact numeric freqHz so stopNote always releases cleanly.
     *
     * @param {string} cellKey
     * @param {number} freqHz
     * @returns {Promise<boolean>}
     */
    async startNote(cellKey, freqHz) {
        if (this._disposed || !cellKey || !Number.isFinite(freqHz) || freqHz <= 0) return false;
        if (this._activeVoices.has(cellKey)) return false;

        const synth = this.logo && this.logo.synth;
        if (!synth) return false;

        const entry = {
            freqHz,
            voice: this.voice,
            epoch: synth._instrumentEpoch,
            started: false,
            cancelled: false
        };
        this._activeVoices.set(cellKey, entry);

        const ready = await this._ensureInstrument();
        if (
            !ready ||
            entry.cancelled ||
            synth._instrumentEpoch !== entry.epoch ||
            this._activeVoices.get(cellKey) !== entry
        ) {
            if (this._activeVoices.get(cellKey) === entry) {
                this._activeVoices.delete(cellKey);
            }
            return false;
        }

        if (typeof synth.startSound === "function") {
            try {
                synth.startSound(this.turtle, entry.voice, entry.freqHz);
                entry.started = true;
                return true;
            } catch (e) {
                this._activeVoices.delete(cellKey);
                return false;
            }
        } else if (typeof synth.trigger === "function") {
            try {
                await synth.trigger(this.turtle, entry.freqHz, 0.8, entry.voice, null, null);
                entry.started = true;
                return true;
            } catch (e) {
                this._activeVoices.delete(cellKey);
                return false;
            }
        }

        this._activeVoices.delete(cellKey);
        return false;
    }

    /**
     * Releases the sustained note associated with cellKey using its exact attack freqHz.
     * Safe to call even if startNote is still awaiting instrument loading.
     *
     * @param {string} cellKey
     * @returns {void}
     */
    stopNote(cellKey) {
        const entry = this._activeVoices.get(cellKey);
        if (!entry) return;

        entry.cancelled = true;
        this._activeVoices.delete(cellKey);

        const synth = this.logo && this.logo.synth;
        if (entry.started && synth && typeof synth.stopSound === "function") {
            try {
                synth.stopSound(this.turtle, entry.voice, entry.freqHz);
            } catch (e) {
                // Ignore if Tone instrument was already disposed on external stop.
            }
        }
    }

    /**
     * Releases all currently sustained notes immediately.
     * @returns {void}
     */
    releaseAll() {
        this._auditionToken += 1;
        for (const key of Array.from(this._activeVoices.keys())) {
            this.stopNote(key);
        }
    }

    /**
     * Checks whether the current voice/epoch is already warmed up for synchronous playback.
     * @private
     */
    _isInstrumentReadySync() {
        const synth = this.logo && this.logo.synth;
        return Boolean(
            !this._disposed &&
            synth &&
            this._instrumentLoaded &&
            this._loadPromise &&
            this._loadedEpoch === synth._instrumentEpoch &&
            this._loadedVoice === this.voice &&
            this._volumeApplied &&
            (typeof Tone === "undefined" || !Tone.context || Tone.context.state !== "suspended")
        );
    }

    /**
     * Plays a timed chord (one or more exact frequencies simultaneously) via trigger().
     *
     * @param {number[]} freqs
     * @param {number} [durationSec=1.0]
     * @param {number|null} [sequenceToken=null]
     * @returns {Promise<boolean>}
     */
    async playChord(freqs, durationSec = 1.0, sequenceToken = null) {
        if (this._disposed || !Array.isArray(freqs) || freqs.length === 0) return false;
        const synth = this.logo && this.logo.synth;
        if (!synth || typeof synth.trigger !== "function") return false;

        const validFreqs = freqs.filter(f => Number.isFinite(f) && f > 0);
        if (validFreqs.length === 0) return false;

        const expectedEpoch = synth._instrumentEpoch;
        const expectedAuditionToken = this._auditionToken;
        if (!this._isInstrumentReadySync()) {
            const ready = await this._ensureInstrument();
            if (
                !ready ||
                this._disposed ||
                synth._instrumentEpoch !== expectedEpoch ||
                (sequenceToken !== null
                    ? !this.isPlaying || this._sequenceToken !== sequenceToken
                    : this._auditionToken !== expectedAuditionToken)
            ) {
                return false;
            }
        }

        for (const freq of validFreqs) {
            synth.trigger(this.turtle, freq, durationSec, this.voice, null, null, false, 0);
        }
        return true;
    }

    /**
     * Schedules a sequence timer via ManagedTimer when available.
     * @private
     */
    _setTimeout(callback, delayMs) {
        if (this._timerManager && typeof this._timerManager.setTimeout === "function") {
            return this._timerManager.setTimeout(callback, delayMs);
        }
        const id = setTimeout(() => {
            this._activeTimeouts.delete(id);
            callback();
        }, delayMs);
        this._activeTimeouts.add(id);
        return id;
    }

    /**
     * Clears pending sequence playback timers.
     * @private
     */
    _clearTimers() {
        if (this._timerManager && typeof this._timerManager.clearAll === "function") {
            this._timerManager.clearAll();
        }
        for (const id of this._activeTimeouts) {
            clearTimeout(id);
        }
        this._activeTimeouts.clear();
    }

    /**
     * Plays back a recorded sequence of Just Intonation steps sequentially.
     *
     * @param {Array<{freqs: number[], beats?: number}>} sequence
     * @param {number} [bpm=120]
     * @param {Function|null} [onStep=null]
     * @param {Function|null} [onDone=null]
     * @returns {void}
     */
    playSequence(sequence, bpm = 120, onStep = null, onDone = null) {
        this.stopSequence();
        if (this._disposed) return;

        if (!Array.isArray(sequence) || sequence.length === 0) {
            if (typeof onDone === "function") onDone();
            return;
        }

        this._ensureInstrument().catch(() => {});

        const safeBpm = Math.max(30, Math.min(300, Number(bpm) || 120));
        const secondsPerBeat = 60 / safeBpm;

        this.isPlaying = true;
        const seqToken = this._sequenceToken;
        this._onDoneCallback = onDone;

        let offsetMs = 0;
        sequence.forEach((step, index) => {
            const beats = Number(step.beats) > 0 ? Number(step.beats) : 1;
            const durationSec = secondsPerBeat * beats;
            const stepDelayMs = offsetMs;
            offsetMs += durationSec * 1000;

            this._setTimeout(() => {
                if (!this.isPlaying || this._sequenceToken !== seqToken) return;
                this.activeStep = index;
                if (typeof onStep === "function") {
                    onStep(index, step);
                }
                this.playChord(step.freqs, Math.max(0.15, durationSec * 0.92), seqToken);
            }, stepDelayMs);
        });

        this._setTimeout(() => {
            if (!this.isPlaying || this._sequenceToken !== seqToken) return;
            this.isPlaying = false;
            this.activeStep = -1;
            this._onDoneCallback = null;
            if (typeof onDone === "function") {
                onDone();
            }
        }, offsetMs);
    }

    /**
     * Stops sequential playback without resetting external state unnecessarily.
     * @returns {void}
     */
    stopSequence() {
        this._sequenceToken += 1;
        this._clearTimers();
        this.isPlaying = false;
        this.activeStep = -1;

        if (typeof this._onDoneCallback === "function") {
            const cb = this._onDoneCallback;
            this._onDoneCallback = null;
            cb();
        }
    }

    /**
     * Releases all sustained voices, cancels timers, and restores project master volume.
     * @returns {void}
     */
    dispose() {
        this._disposed = true;
        this.releaseAll();
        this.stopSequence();
        const synth = this.logo && this.logo.synth;
        if (
            this._volumeApplied &&
            synth &&
            typeof synth.setMasterVolume === "function" &&
            typeof Singer !== "undefined" &&
            Singer.masterVolume &&
            Singer.masterVolume.length > 0 &&
            typeof last === "function"
        ) {
            synth.setMasterVolume(last(Singer.masterVolume));
        }
        this._volumeApplied = false;
        this._loadPromise = null;
    }
}

if (typeof window !== "undefined") {
    window.JustLatticeAudio = JustLatticeAudio;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = JustLatticeAudio;
}
