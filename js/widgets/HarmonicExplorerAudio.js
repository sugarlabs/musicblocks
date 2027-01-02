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

/* exported HarmonicExplorerAudio */

/**
 * @file HarmonicExplorerAudio.js
 * @description Pure WebAudio additive-synthesis adapter for RFC #11265 Phase 1.2
 * (Harmonic Series & Sensory Dissonance Explorer). Provides click-free enveloped
 * playback for single partials, additive chord/timbre previews (with mute/solo),
 * and sequential overtone sweeps — with strict headroom normalization to prevent
 * clipping, Nyquist filtering, generation-token guards against overlapping async
 * AudioContext.resume() races, and deterministic node/timer cleanup on stop()
 * and dispose().
 */

const HarmonicExplorerAudio = (() => {
    const MIN_AUDIBLE_HZ = 20;
    const DEFAULT_NYQUIST_HZ = 22050;
    const DEFAULT_MASTER_GAIN = 0.25;
    const MAX_MASTER_GAIN = 0.5;
    const DEFAULT_ATTACK_SEC = 0.015;
    const DEFAULT_RELEASE_SEC = 0.06;
    const DEFAULT_DURATION_SEC = 0.8;
    const DEFAULT_ARPEGGIO_STEP_MS = 220;
    const RAMP_FLOOR = 0.0001;

    function _defaultGetAudioContext() {
        if (typeof window === "undefined") {
            return null;
        }
        if (window.Tone && window.Tone.context && window.Tone.context.rawContext) {
            return window.Tone.context.rawContext;
        }
        const Ctor = window.AudioContext || window.webkitAudioContext;
        return typeof Ctor === "function" ? new Ctor() : null;
    }

    function _clampMasterGain(value) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            throw new RangeError("masterGain must be a finite non-negative number");
        }
        return Math.min(MAX_MASTER_GAIN, value);
    }

    /**
     * Normalizes partial gains so their sum never exceeds `masterGain`,
     * preventing digital clipping even for 64 loud partials.
     * @param {Array<{frequency: number, amplitude: number}>} partials
     * @param {number} [masterGain=DEFAULT_MASTER_GAIN]
     * @param {number} [nyquistHz=22050]
     * @returns {Array<{frequency: number, gain: number}>}
     */
    function computeNormalizedGains(partials, masterGain = DEFAULT_MASTER_GAIN, nyquistHz = 22050) {
        if (!Array.isArray(partials) || partials.length === 0) {
            return [];
        }
        const safeMaster = _clampMasterGain(masterGain);
        if (safeMaster === 0) {
            return [];
        }

        const valid = [];
        let ampSum = 0;

        for (const p of partials) {
            if (!p || typeof p !== "object") {
                continue;
            }
            const freq = p.frequency;
            const amp =
                typeof p.amplitudeNormalized === "number" ? p.amplitudeNormalized : p.amplitude;
            if (
                typeof freq !== "number" ||
                !Number.isFinite(freq) ||
                freq < MIN_AUDIBLE_HZ ||
                freq >= nyquistHz ||
                typeof amp !== "number" ||
                !Number.isFinite(amp) ||
                amp <= 0
            ) {
                continue;
            }
            valid.push({ frequency: freq, amp });
            ampSum += amp;
        }

        if (ampSum <= 0 || valid.length === 0) {
            return [];
        }

        const scale = safeMaster / ampSum;
        return valid.map(item => ({
            frequency: item.frequency,
            gain: item.amp * scale
        }));
    }

    /**
     * Creates a race-safe additive synth controller for the explorer.
     * @param {Object} [options]
     * @param {function} [options.getAudioContext] - Injectable AudioContext provider.
     * @param {number} [options.masterGain=0.25]
     * @param {number} [options.attackSec=0.015]
     * @param {number} [options.releaseSec=0.06]
     * @returns {Object}
     */
    function createController(options = {}) {
        const getAudioContext =
            typeof options.getAudioContext === "function"
                ? options.getAudioContext
                : _defaultGetAudioContext;
        let masterGain = _clampMasterGain(
            options.masterGain !== undefined ? options.masterGain : DEFAULT_MASTER_GAIN
        );
        const attackSec =
            typeof options.attackSec === "number" &&
            Number.isFinite(options.attackSec) &&
            options.attackSec >= 0
                ? options.attackSec
                : DEFAULT_ATTACK_SEC;
        const releaseSec =
            typeof options.releaseSec === "number" &&
            Number.isFinite(options.releaseSec) &&
            options.releaseSec >= 0
                ? options.releaseSec
                : DEFAULT_RELEASE_SEC;

        let ctx = null;
        let disposed = false;
        let generation = 0;
        const activeVoices = new Set();
        const activeTimers = new Set();

        function _clearTimers() {
            for (const id of activeTimers) {
                clearTimeout(id);
            }
            activeTimers.clear();
        }

        function _disconnectVoice(voice) {
            if (voice.disconnected) {
                return;
            }
            voice.disconnected = true;
            try {
                voice.osc.onended = null;
                voice.osc.disconnect();
            } catch {
                // Node may already be disconnected in some browser implementations.
            }
            try {
                voice.gain.disconnect();
            } catch {
                // Node may already be disconnected.
            }
            activeVoices.delete(voice);
        }

        function _stopVoice(voice, immediate = false) {
            if (voice.stopped) {
                return;
            }
            voice.stopped = true;
            try {
                const now = ctx ? ctx.currentTime : 0;
                const param = voice.gain.gain;
                if (typeof param.cancelScheduledValues === "function") {
                    param.cancelScheduledValues(now);
                }
                if (!immediate && ctx && typeof param.exponentialRampToValueAtTime === "function") {
                    const current =
                        typeof param.value === "number" && param.value > RAMP_FLOOR
                            ? param.value
                            : RAMP_FLOOR;
                    if (typeof param.setValueAtTime === "function") {
                        param.setValueAtTime(current, now);
                    }
                    param.exponentialRampToValueAtTime(RAMP_FLOOR, now + releaseSec);
                    voice.osc.stop(now + releaseSec + 0.005);
                } else {
                    if (typeof param.setValueAtTime === "function") {
                        param.setValueAtTime(0, now);
                    }
                    voice.osc.stop(now);
                }
            } catch {
                // Oscillator may have already ended or never started.
            }
            _disconnectVoice(voice);
        }

        function stop() {
            generation += 1;
            _clearTimers();
            for (const voice of Array.from(activeVoices)) {
                _stopVoice(voice, true);
            }
        }

        function dispose() {
            if (disposed) {
                return;
            }
            disposed = true;
            stop();
            ctx = null;
        }

        function setMasterGain(value) {
            masterGain = _clampMasterGain(value);
            return masterGain;
        }

        function _ensureContext() {
            if (disposed) {
                return { ctx: null, reason: "disposed" };
            }
            if (!ctx || ctx.state === "closed") {
                ctx = getAudioContext();
            }
            if (!ctx || ctx.state === "closed") {
                return { ctx: null, reason: "no-audio-context" };
            }
            return { ctx, reason: null };
        }

        function getNyquistHz() {
            const candidate =
                ctx && ctx.state !== "closed"
                    ? ctx
                    : typeof window !== "undefined" &&
                        window.Tone &&
                        window.Tone.context &&
                        window.Tone.context.rawContext
                      ? window.Tone.context.rawContext
                      : null;
            if (
                candidate &&
                typeof candidate.sampleRate === "number" &&
                Number.isFinite(candidate.sampleRate) &&
                candidate.sampleRate > 0
            ) {
                return candidate.sampleRate / 2;
            }
            return DEFAULT_NYQUIST_HZ;
        }

        function _resolveContextNyquist(audioCtx) {
            return audioCtx &&
                typeof audioCtx.sampleRate === "number" &&
                Number.isFinite(audioCtx.sampleRate) &&
                audioCtx.sampleRate > 0
                ? audioCtx.sampleRate / 2
                : getNyquistHz();
        }

        async function _resumeIfSuspended(audioCtx, token) {
            if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
                try {
                    await audioCtx.resume();
                } catch {
                    return { ok: false, reason: "resume-failed" };
                }
            }
            if (disposed || token !== generation || audioCtx.state === "closed") {
                return { ok: false, reason: "cancelled" };
            }
            return { ok: true, reason: null };
        }

        function _filterPartials(partials, playOptions = {}) {
            const soloIndex =
                typeof playOptions.soloIndex === "number" ? playOptions.soloIndex : null;
            const muted = playOptions.mutedIndices instanceof Set ? playOptions.mutedIndices : null;

            return partials.filter(p => {
                if (soloIndex !== null) {
                    return p.index === soloIndex;
                }
                return !(muted && muted.has(p.index));
            });
        }

        function _startVoiceList(audioCtx, voiceSpecs, durationSec) {
            const now = audioCtx.currentTime;
            const safeDuration =
                typeof durationSec === "number" && Number.isFinite(durationSec) && durationSec > 0
                    ? durationSec
                    : DEFAULT_DURATION_SEC;
            const endTime = now + safeDuration;
            // Scale attack/release for ultra-short durations so automation events stay ordered:
            // now <= now + effAttack <= releaseStart <= endTime.
            const effAttack = Math.min(attackSec, safeDuration * 0.4);
            const effRelease = Math.min(releaseSec, safeDuration * 0.5);
            const releaseStart = Math.max(now + effAttack, endTime - effRelease);
            let startedCount = 0;

            for (const spec of voiceSpecs) {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = "sine";
                osc.frequency.setValueAtTime(spec.frequency, now);

                const target = Math.max(RAMP_FLOOR, spec.gain);
                gain.gain.setValueAtTime(RAMP_FLOOR, now);
                gain.gain.linearRampToValueAtTime(target, now + effAttack);
                gain.gain.setValueAtTime(target, releaseStart);
                gain.gain.exponentialRampToValueAtTime(RAMP_FLOOR, endTime);

                osc.connect(gain);
                gain.connect(audioCtx.destination);

                const voice = { osc, gain, stopped: false, disconnected: false };
                osc.onended = () => _disconnectVoice(voice);
                activeVoices.add(voice);

                try {
                    osc.start(now);
                    osc.stop(endTime + 0.01);
                    startedCount += 1;
                } catch {
                    _disconnectVoice(voice);
                }
            }

            return startedCount;
        }

        async function playSeries(series, playOptions = {}) {
            if (!series || !Array.isArray(series.partials)) {
                throw new TypeError("series must contain a partials array");
            }
            stop();
            const token = generation;
            const { ctx: audioCtx, reason } = _ensureContext();
            if (!audioCtx) {
                return { started: false, voiceCount: 0, reason };
            }

            const resumed = await _resumeIfSuspended(audioCtx, token);
            if (!resumed.ok) {
                return { started: false, voiceCount: 0, reason: resumed.reason };
            }

            const filtered = _filterPartials(series.partials, playOptions);
            const nyquistHz = _resolveContextNyquist(audioCtx);
            const voiceSpecs = computeNormalizedGains(filtered, masterGain, nyquistHz);
            if (voiceSpecs.length === 0) {
                return { started: false, voiceCount: 0, reason: "no-audible-partials" };
            }

            const voiceCount = _startVoiceList(audioCtx, voiceSpecs, playOptions.durationSec);
            return {
                started: voiceCount > 0,
                voiceCount,
                reason: voiceCount > 0 ? null : "start-failed"
            };
        }

        async function playPartial(frequencyHz, playOptions = {}) {
            if (
                typeof frequencyHz !== "number" ||
                !Number.isFinite(frequencyHz) ||
                frequencyHz <= 0
            ) {
                throw new RangeError("frequencyHz must be a finite positive number");
            }
            const amplitude =
                typeof playOptions.amplitude === "number" && Number.isFinite(playOptions.amplitude)
                    ? playOptions.amplitude
                    : 1;
            return playSeries(
                { partials: [{ index: 1, frequency: frequencyHz, amplitude }] },
                playOptions
            );
        }

        async function playArpeggio(series, playOptions = {}) {
            if (!series || !Array.isArray(series.partials)) {
                throw new TypeError("series must contain a partials array");
            }
            stop();
            const token = generation;
            const { ctx: audioCtx, reason } = _ensureContext();
            if (!audioCtx) {
                return { started: false, stepCount: 0, reason };
            }

            const resumed = await _resumeIfSuspended(audioCtx, token);
            if (!resumed.ok) {
                return { started: false, stepCount: 0, reason: resumed.reason };
            }

            const filtered = _filterPartials(series.partials, playOptions);
            const nyquistHz = _resolveContextNyquist(audioCtx);
            const voiceSpecs = computeNormalizedGains(filtered, masterGain, nyquistHz);
            if (voiceSpecs.length === 0) {
                return { started: false, stepCount: 0, reason: "no-audible-partials" };
            }

            const stepDurationMs =
                typeof playOptions.stepDurationMs === "number" &&
                Number.isFinite(playOptions.stepDurationMs) &&
                playOptions.stepDurationMs > 0
                    ? playOptions.stepDurationMs
                    : DEFAULT_ARPEGGIO_STEP_MS;
            const noteDurationSec = Math.max(0.08, (stepDurationMs * 0.9) / 1000);

            for (let i = 0; i < voiceSpecs.length; i++) {
                const delayMs = i * stepDurationMs;
                const spec = voiceSpecs[i];
                const timerId = setTimeout(() => {
                    activeTimers.delete(timerId);
                    if (disposed || token !== generation || audioCtx.state === "closed") {
                        return;
                    }
                    _startVoiceList(audioCtx, [spec], noteDurationSec);
                }, delayMs);
                activeTimers.add(timerId);
            }

            return { started: true, stepCount: voiceSpecs.length, reason: null };
        }

        function getState() {
            return {
                disposed,
                masterGain,
                activeVoiceCount: activeVoices.size,
                activeTimerCount: activeTimers.size,
                contextState: ctx ? ctx.state : "uninitialized"
            };
        }

        return Object.freeze({
            playPartial,
            playSeries,
            playArpeggio,
            setMasterGain,
            getNyquistHz,
            stop,
            dispose,
            getState
        });
    }

    return Object.freeze({
        MIN_AUDIBLE_HZ,
        DEFAULT_NYQUIST_HZ,
        DEFAULT_MASTER_GAIN,
        MAX_MASTER_GAIN,
        DEFAULT_ATTACK_SEC,
        DEFAULT_RELEASE_SEC,
        DEFAULT_DURATION_SEC,
        DEFAULT_ARPEGGIO_STEP_MS,
        computeNormalizedGains,
        createController
    });
})();

if (typeof window !== "undefined") {
    window.HarmonicExplorerAudio = HarmonicExplorerAudio;
}

if (typeof define === "function" && define.amd) {
    define([], function () {
        return HarmonicExplorerAudio;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = HarmonicExplorerAudio;
}
