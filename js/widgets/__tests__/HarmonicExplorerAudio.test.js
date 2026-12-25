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

const HarmonicExplorerAudio = require("../HarmonicExplorerAudio");
const HarmonicExplorerMath = require("../HarmonicExplorerMath");

function createMockAudioContext(options = {}) {
    const oscillators = [];
    const gains = [];
    let resumeResolve = null;

    const ctx = {
        state: options.state || "running",
        sampleRate: options.sampleRate || 44100,
        currentTime: 0,
        destination: { kind: "destination" },
        resume: jest.fn(() => {
            if (options.deferResume) {
                return new Promise(resolve => {
                    resumeResolve = () => {
                        ctx.state = "running";
                        resolve();
                    };
                });
            }
            ctx.state = "running";
            return Promise.resolve();
        }),
        createOscillator: jest.fn(() => {
            const osc = {
                type: "sine",
                onended: null,
                frequency: { setValueAtTime: jest.fn() },
                connect: jest.fn(),
                disconnect: jest.fn(),
                start: jest.fn(),
                stop: jest.fn()
            };
            oscillators.push(osc);
            return osc;
        }),
        createGain: jest.fn(() => {
            const gain = {
                gain: {
                    value: 0.1,
                    setValueAtTime: jest.fn(),
                    linearRampToValueAtTime: jest.fn(),
                    exponentialRampToValueAtTime: jest.fn(),
                    cancelScheduledValues: jest.fn()
                },
                connect: jest.fn(),
                disconnect: jest.fn()
            };
            gains.push(gain);
            return gain;
        }),
        _oscillators: oscillators,
        _gains: gains,
        _resolveResume: () => resumeResolve && resumeResolve()
    };

    return ctx;
}

describe("HarmonicExplorerAudio", () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("computeNormalizedGains prevents clipping and filters invalid/ultrasonic partials", () => {
        const partials = [
            { frequency: 220, amplitude: 1 },
            { frequency: 440, amplitude: 1 },
            { frequency: 10, amplitude: 1 }, // sub-audible
            { frequency: 22050, amplitude: 1 }, // at Nyquist
            { frequency: 30000, amplitude: 1 }, // above Nyquist
            { frequency: 880, amplitude: -0.5 }, // negative amp
            { frequency: NaN, amplitude: 1 } // invalid
        ];

        const gains = HarmonicExplorerAudio.computeNormalizedGains(partials, 0.25, 22050);
        expect(gains).toHaveLength(2);
        const total = gains.reduce((sum, g) => sum + g.gain, 0);
        expect(total).toBeCloseTo(0.25, 10);

        expect(HarmonicExplorerAudio.computeNormalizedGains([], 0.25)).toEqual([]);
        expect(HarmonicExplorerAudio.computeNormalizedGains(partials, 0)).toEqual([]);
        expect(() => HarmonicExplorerAudio.computeNormalizedGains(partials, -0.1)).toThrow(
            RangeError
        );
    });

    test("plays additive series with solo/mute filtering and cleans up voices on end and stop", async () => {
        const mockCtx = createMockAudioContext();
        const ctrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => mockCtx,
            masterGain: 0.2
        });

        const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 4 });
        const res = await ctrl.playSeries(series, { mutedIndices: new Set([2]) });
        expect(res).toEqual({ started: true, voiceCount: 3, reason: null });
        expect(ctrl.getState().activeVoiceCount).toBe(3);

        // Simulate natural oscillator end
        mockCtx._oscillators[0].onended();
        expect(ctrl.getState().activeVoiceCount).toBe(2);

        // Solo plays only the selected partial and stops prior voices
        const soloRes = await ctrl.playSeries(series, { soloIndex: 3 });
        expect(soloRes).toEqual({ started: true, voiceCount: 1, reason: null });
        expect(ctrl.getState().activeVoiceCount).toBe(1);

        ctrl.stop();
        expect(ctrl.getState().activeVoiceCount).toBe(0);
    });

    test("cancels stale async AudioContext.resume() when stop() is called mid-resume", async () => {
        const mockCtx = createMockAudioContext({ state: "suspended", deferResume: true });
        const ctrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => mockCtx
        });

        const playPromise = ctrl.playPartial(440);
        // User hits Stop before browser finishes resuming AudioContext
        ctrl.stop();
        mockCtx._resolveResume();

        const result = await playPromise;
        expect(result).toEqual({ started: false, voiceCount: 0, reason: "cancelled" });
        expect(mockCtx.createOscillator).not.toHaveBeenCalled();
        expect(ctrl.getState().activeVoiceCount).toBe(0);
    });

    test("schedules and cancels arpeggio sweeps cleanly on stop() and dispose()", async () => {
        const mockCtx = createMockAudioContext();
        const ctrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => mockCtx
        });

        const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 4 });
        const res = await ctrl.playArpeggio(series, { stepDurationMs: 100 });
        expect(res).toEqual({ started: true, stepCount: 4, reason: null });
        expect(ctrl.getState().activeTimerCount).toBe(4);

        // First two notes fire
        jest.advanceTimersByTime(150);
        expect(mockCtx.createOscillator).toHaveBeenCalledTimes(2);

        // Stop cancels remaining two scheduled notes
        ctrl.stop();
        jest.advanceTimersByTime(500);
        expect(mockCtx.createOscillator).toHaveBeenCalledTimes(2);
        expect(ctrl.getState().activeTimerCount).toBe(0);

        ctrl.dispose();
        const afterDispose = await ctrl.playPartial(440);
        expect(afterDispose).toEqual({ started: false, voiceCount: 0, reason: "disposed" });
    });

    test("validates inputs and handles missing or closed AudioContext gracefully", async () => {
        const ctrlNoCtx = HarmonicExplorerAudio.createController({
            getAudioContext: () => null
        });
        expect(await ctrlNoCtx.playPartial(440)).toEqual({
            started: false,
            voiceCount: 0,
            reason: "no-audio-context"
        });
        expect(() => ctrlNoCtx.setMasterGain(NaN)).toThrow(RangeError);
        expect(ctrlNoCtx.setMasterGain(0.9)).toBe(HarmonicExplorerAudio.MAX_MASTER_GAIN);
        await expect(ctrlNoCtx.playPartial(-440)).rejects.toThrow(RangeError);
        await expect(ctrlNoCtx.playSeries(null)).rejects.toThrow(TypeError);
        await expect(ctrlNoCtx.playArpeggio(null)).rejects.toThrow(TypeError);
    });

    test("deep audit: handles resume rejection, osc.start error, short envelope ordering, and arpeggio mute/solo", async () => {
        // 1. Rejected AudioContext.resume() returns resume-failed without unhandled rejection
        const rejectCtx = createMockAudioContext({ state: "suspended" });
        rejectCtx.resume.mockRejectedValueOnce(new Error("autoplay blocked"));
        const rejectCtrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => rejectCtx
        });
        expect(await rejectCtrl.playPartial(440)).toEqual({
            started: false,
            voiceCount: 0,
            reason: "resume-failed"
        });

        // 2. Throwing osc.start() disconnects voice cleanly and never leaks activeVoices
        const throwCtx = createMockAudioContext();
        throwCtx.createOscillator.mockImplementationOnce(() => ({
            type: "sine",
            onended: null,
            frequency: { setValueAtTime: jest.fn() },
            connect: jest.fn(),
            disconnect: jest.fn(),
            start: jest.fn(() => {
                throw new Error("InvalidStateError");
            }),
            stop: jest.fn()
        }));
        const throwCtrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => throwCtx
        });
        expect(await throwCtrl.playPartial(440)).toEqual({
            started: false,
            voiceCount: 0,
            reason: "start-failed"
        });
        expect(throwCtrl.getState().activeVoiceCount).toBe(0);

        // 3. Ultra-short duration keeps attack/release ramp times monotonically ordered
        const shortCtx = createMockAudioContext();
        const shortCtrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => shortCtx,
            attackSec: 0.015,
            releaseSec: 0.06
        });
        await shortCtrl.playPartial(440, { durationSec: 0.01 });
        const param = shortCtx._gains[0].gain;
        const attackTime = param.linearRampToValueAtTime.mock.calls[0][1];
        const releaseStartTime = param.setValueAtTime.mock.calls[1][1];
        const endTime = param.exponentialRampToValueAtTime.mock.calls[0][1];
        expect(attackTime).toBeLessThanOrEqual(releaseStartTime);
        expect(releaseStartTime).toBeLessThanOrEqual(endTime);

        // 4. playArpeggio honors mutedIndices and empty solo matches return no-audible-partials
        const arpCtx = createMockAudioContext();
        const arpCtrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => arpCtx
        });
        const series = HarmonicExplorerMath.buildSeries({ f0: 220, count: 4 });
        expect(await arpCtrl.playSeries(series, { soloIndex: 99 })).toEqual({
            started: false,
            voiceCount: 0,
            reason: "no-audible-partials"
        });
        const arpRes = await arpCtrl.playArpeggio(series, {
            mutedIndices: new Set([2, 4]),
            stepDurationMs: 50
        });
        expect(arpRes).toEqual({ started: true, stepCount: 2, reason: null });
        arpCtrl.dispose();
    });

    test("getNyquistHz reflects active AudioContext sampleRate and falls back to 22050 Hz", async () => {
        const ctx48k = createMockAudioContext({ sampleRate: 48000 });
        const ctrl = HarmonicExplorerAudio.createController({
            getAudioContext: () => ctx48k
        });
        expect(ctrl.getNyquistHz()).toBe(22050);

        const highSeries = HarmonicExplorerMath.buildSeries({
            f0: 2800,
            count: 8,
            nyquistHz: 24000
        });
        const res = await ctrl.playSeries(highSeries);
        expect(res).toEqual({ started: true, voiceCount: 8, reason: null });
        expect(ctrl.getNyquistHz()).toBe(24000);
        ctrl.dispose();
    });
});
