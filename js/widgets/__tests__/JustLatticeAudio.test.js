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

/* global describe, test, expect, beforeEach, afterEach, jest */

const JustLatticeAudio = require("../JustLatticeAudio");

describe("JustLatticeAudio", () => {
    let activity;
    let synth;

    beforeEach(() => {
        jest.useFakeTimers();
        global.DEFAULTVOICE = "electronic synth";
        global.PREVIEWVOLUME = 80;
        global.Singer = { masterVolume: [50] };
        global.last = arr => arr[arr.length - 1];

        synth = {
            _instrumentEpoch: 1,
            setMasterVolume: jest.fn(),
            createDefaultSynth: jest.fn(),
            loadSynth: jest.fn().mockResolvedValue(true),
            startSound: jest.fn(),
            stopSound: jest.fn(),
            trigger: jest.fn(),
            stop: jest.fn()
        };
        activity = { logo: { synth } };
        global.instruments = undefined;
    });

    afterEach(() => {
        delete global.instruments;
        jest.useRealTimers();
    });

    test("loads synth once per epoch and passes identical numeric freqHz to startSound and stopSound", async () => {
        const audio = new JustLatticeAudio(activity);

        await audio.startNote("0,0,0", 261.625565);
        await audio.startNote("1,0,0", 391.995436);

        expect(synth.loadSynth).toHaveBeenCalledTimes(1);
        expect(synth.setMasterVolume).toHaveBeenCalledWith(80);
        expect(synth.startSound).toHaveBeenNthCalledWith(1, 0, "electronic synth", 261.625565);
        expect(synth.startSound).toHaveBeenNthCalledWith(2, 0, "electronic synth", 391.995436);

        audio.stopNote("0,0,0");
        expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", 261.625565);

        audio.releaseAll();
        expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", 391.995436);
    });

    test("prevents stuck notes when stopNote runs before async loadSynth resolves", async () => {
        let resolveLoad;
        synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    resolveLoad = resolve;
                })
        );
        const audio = new JustLatticeAudio(activity);

        const startPromise = audio.startNote("0,1,0", 327.03);
        audio.stopNote("0,1,0");
        resolveLoad(true);
        const started = await startPromise;

        expect(started).toBe(false);
        expect(synth.startSound).not.toHaveBeenCalled();
        expect(synth.stopSound).not.toHaveBeenCalled();
    });

    test("plays simultaneous harmonic chords and sequential recorded steps cleanly", async () => {
        const audio = new JustLatticeAudio(activity);
        const onStep = jest.fn();
        const onDone = jest.fn();

        audio.playSequence(
            [
                { freqs: [261.63, 327.03], beats: 1 },
                { freqs: [392.0], beats: 1 }
            ],
            120,
            onStep,
            onDone
        );

        jest.advanceTimersByTime(0);
        for (let i = 0; i < 6; i++) {
            await Promise.resolve();
        }
        expect(onStep).toHaveBeenCalledTimes(1);
        expect(synth.trigger).toHaveBeenCalledTimes(2);

        jest.advanceTimersByTime(500);
        for (let i = 0; i < 6; i++) {
            await Promise.resolve();
        }
        expect(onStep).toHaveBeenCalledTimes(2);
        expect(synth.trigger).toHaveBeenCalledTimes(3);

        jest.advanceTimersByTime(500);
        expect(onDone).toHaveBeenCalledTimes(1);
        expect(audio.isPlaying).toBe(false);
    });

    test("dispose stops voices, clears timers, and restores project master volume", async () => {
        const audio = new JustLatticeAudio(activity);
        await audio.startNote("0,0,0", 261.63);
        audio.dispose();

        expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", 261.63);
        expect(synth.stop).not.toHaveBeenCalled();
        expect(synth.setMasterVolume).toHaveBeenLastCalledWith(50);
    });

    test("stopSequence cancels only widget playback and leaves shared transport untouched", () => {
        const ids = new Set();
        const timerManager = {
            setTimeout: jest.fn((cb, delay) => {
                const id = setTimeout(() => {
                    ids.delete(id);
                    cb();
                }, delay);
                ids.add(id);
                return id;
            }),
            clearAll: jest.fn(() => {
                ids.forEach(id => clearTimeout(id));
                ids.clear();
            })
        };
        const audio = new JustLatticeAudio(activity, { timerManager });
        const onStepA = jest.fn();
        const onDoneA = jest.fn();
        const onStepB = jest.fn();
        const onDoneB = jest.fn();

        audio.stopSequence();
        expect(synth.stop).not.toHaveBeenCalled();

        // Sequence A: steps at 0 ms and 500 ms, done at 1000 ms (120 BPM).
        audio.playSequence([{ freqs: [261.63] }, { freqs: [327.03] }], 120, onStepA, onDoneA);
        audio.stopSequence();
        expect(timerManager.clearAll).toHaveBeenCalled();
        expect(onDoneA).toHaveBeenCalledTimes(1);
        expect(audio.isPlaying).toBe(false);

        // Sequence B: one 4-beat step, so it is still playing while A's old deadlines pass.
        audio.playSequence([{ freqs: [392.44], beats: 4 }], 120, onStepB, onDoneB);
        jest.advanceTimersByTime(1500);

        expect(onStepA).not.toHaveBeenCalled();
        expect(onDoneA).toHaveBeenCalledTimes(1);
        expect(onStepB).toHaveBeenCalledTimes(1);
        expect(onDoneB).not.toHaveBeenCalled();
        expect(audio.isPlaying).toBe(true);

        jest.advanceTimersByTime(500);
        expect(onDoneB).toHaveBeenCalledTimes(1);
        expect(audio.isPlaying).toBe(false);
        expect(synth.stop).not.toHaveBeenCalled();
    });

    test("preserves existing turtle instruments instead of calling createDefaultSynth", async () => {
        global.instruments = { 0: { custom: { name: "timbre-synth" } } };
        const audio = new JustLatticeAudio(activity);

        const ok = await audio.startNote("0,0,0", 261.63);

        expect(ok).toBe(true);
        expect(synth.createDefaultSynth).not.toHaveBeenCalled();
        expect(synth.loadSynth).toHaveBeenCalledWith(0, "electronic synth");
    });

    test("treats null return from loadSynth as failed load and allows retry", async () => {
        synth.loadSynth = jest
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({ name: "loaded-synth" });
        const audio = new JustLatticeAudio(activity);

        expect(await audio.startNote("0,0,0", 261.63)).toBe(false);
        expect(synth.startSound).not.toHaveBeenCalled();

        audio.stopNote("0,0,0");
        expect(await audio.startNote("0,0,0", 261.63)).toBe(true);
        expect(synth.loadSynth).toHaveBeenCalledTimes(2);
        expect(synth.startSound).toHaveBeenCalledTimes(1);
    });

    test("cold-start playChord loads synth once before triggering frequencies", async () => {
        const audio = new JustLatticeAudio(activity);
        const ok = await audio.playChord([261.63, 327.03, 392.0], 1.2);

        expect(ok).toBe(true);
        expect(synth.loadSynth).toHaveBeenCalledTimes(1);
        expect(synth.trigger).toHaveBeenCalledTimes(3);
    });

    test("returns false when loadSynth rejects and recovers when retried", async () => {
        synth.loadSynth = jest
            .fn()
            .mockRejectedValueOnce(new Error("Load error"))
            .mockResolvedValueOnce(true);
        const audio = new JustLatticeAudio(activity);

        expect(await audio.startNote("0,0,0", 261.63)).toBe(false);
        expect(synth.startSound).not.toHaveBeenCalled();

        audio.stopNote("0,0,0");
        expect(await audio.startNote("0,0,0", 261.63)).toBe(true);
        expect(synth.startSound).toHaveBeenCalledTimes(1);
    });

    test("drops stale active voice entries when external stop bumps _instrumentEpoch", async () => {
        const audio = new JustLatticeAudio(activity);
        await audio.startNote("0,0,0", 261.63);

        synth._instrumentEpoch = 2;
        await audio.startNote("0,1,0", 327.03);

        expect(synth.loadSynth).toHaveBeenCalledTimes(2);
        audio.releaseAll();
        expect(synth.stopSound).toHaveBeenCalledTimes(1);
        expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", 327.03);
    });

    test("handles suspended Tone.context, fallback trigger/no-loadSynth, and voice errors cleanly", async () => {
        global.Tone = {
            context: { state: "suspended" },
            start: jest.fn().mockRejectedValue(new Error("autoplay blocked"))
        };
        try {
            // Synth without loadSynth / startSound, falling back to trigger()
            delete synth.loadSynth;
            delete synth.startSound;
            synth.trigger = jest.fn().mockResolvedValue(true);

            const audio = new JustLatticeAudio(activity);
            expect(await audio.startNote("0,0,0", 261.63)).toBe(true);
            expect(global.Tone.start).toHaveBeenCalled();
            expect(synth.trigger).toHaveBeenCalledWith(
                0,
                261.63,
                0.8,
                "electronic synth",
                null,
                null
            );

            // Error thrown inside trigger removes active voice entry cleanly
            synth.trigger.mockRejectedValueOnce(new Error("trigger failed"));
            expect(await audio.startNote("0,1,0", 327.03)).toBe(false);

            // Synth with neither startSound nor trigger returns false safely
            delete synth.trigger;
            expect(await audio.startNote("1,0,0", 392.0)).toBe(false);

            // Error thrown inside startSound removes active voice entry cleanly
            synth.startSound = jest.fn(() => {
                throw new Error("startSound failed");
            });
            expect(await audio.startNote("1,1,0", 490.0)).toBe(false);

            // Empty/disposed playSequence calls onDone immediately and _clearTimers clears raw timeouts
            const onDone = jest.fn();
            audio.playSequence([], 120, null, onDone);
            expect(onDone).toHaveBeenCalledTimes(1);

            const rawId = setTimeout(() => {}, 100);
            audio._activeTimeouts.add(rawId);
            audio._clearTimers();
            expect(audio._activeTimeouts.size).toBe(0);
        } finally {
            delete global.Tone;
        }
    });

    test("stopNote marks pending cancelled entry deleted even if _ensureInstrument fails", async () => {
        synth.loadSynth = jest.fn().mockResolvedValue(false);
        const audio = new JustLatticeAudio(activity);
        const pending = audio.startNote("0,0,0", 261.63);
        audio.stopNote("0,0,0");
        expect(await pending).toBe(false);
        expect(audio._activeVoices.size).toBe(0);
    });

    test("rejects stale startNote and cancels pending sequence chord when stopped during instrument load", async () => {
        let resolveLoad;
        synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    resolveLoad = resolve;
                })
        );
        const audio = new JustLatticeAudio(activity);

        const pendingNote = audio.startNote("0,0,0", 261.63);
        synth._instrumentEpoch = 2;
        resolveLoad(true);
        expect(await pendingNote).toBe(false);
        expect(synth.startSound).not.toHaveBeenCalled();
        expect(audio._activeVoices.size).toBe(0);

        // Next sequence playback canceled while playChord awaits instrument load
        let resolveChordLoad;
        synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    resolveChordLoad = resolve;
                })
        );
        const seqAudio = new JustLatticeAudio(activity);
        const playChordSpy = jest.spyOn(seqAudio, "playChord");
        seqAudio.playSequence([{ freqs: [261.63, 327.03], beats: 1 }], 120);
        jest.advanceTimersByTime(0);
        expect(playChordSpy).toHaveBeenCalledTimes(1);
        seqAudio.stopSequence();
        resolveChordLoad(true);
        await playChordSpy.mock.results[0].value;
        expect(synth.trigger).not.toHaveBeenCalled();
    });

    test("cancels pending direct playChord audition when releaseAll runs during load", async () => {
        let resolveLoad;
        synth.loadSynth = jest.fn(
            () =>
                new Promise(resolve => {
                    resolveLoad = resolve;
                })
        );
        const audio = new JustLatticeAudio(activity);
        const pendingChord = audio.playChord([261.63, 327.03]);

        // Escape / Silence invokes releaseAll() before instrument load completes
        audio.releaseAll();
        resolveLoad(true);

        expect(await pendingChord).toBe(false);
        expect(synth.trigger).not.toHaveBeenCalled();
    });
});
