/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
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
const ManagedTimer = require("../../utils/ManagedTimer");
const constants = require("../../utils/musicutils-constants");

global.NOTENAMES = constants.NOTENAMES;
global.ACCIDENTAL_SEMITONE_MAP = constants.ACCIDENTAL_SEMITONE_MAP;
global.normalizeNoteAccidentals = require("../../utils/musicutils-pitch").normalizeNoteAccidentals;

const ChordBuilderAudio = require("../ChordBuilderAudio.js");

describe("ChordBuilderAudio", () => {
    let mockActivity;
    let mockSynth;
    let audio;

    beforeEach(() => {
        jest.useFakeTimers();

        mockSynth = {
            trigger: jest.fn(),
            stop: jest.fn()
        };

        mockActivity = {
            logo: {
                synth: mockSynth
            }
        };

        audio = new ChordBuilderAudio(mockActivity);
    });

    afterEach(() => {
        delete global.Tone;
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    it("keeps sustained notes and one-shot notes on independent voices", async () => {
        const createVoice = () => ({
            toDestination() {
                return this;
            },
            set: jest.fn(),
            triggerAttack: jest.fn(),
            triggerAttackRelease: jest.fn(),
            triggerRelease: jest.fn(),
            dispose: jest.fn()
        });
        const held = createVoice();
        const oneShot = createVoice();
        global.Tone = { PolySynth: jest.fn().mockReturnValueOnce(held).mockReturnValue(oneShot) };
        mockSynth.startAudio = jest.fn().mockResolvedValue();
        const chord = { notes: ["G", "B♭", "D"] };
        const onError = jest.fn();

        const release = audio.playLiveChord(chord, 4, undefined, onError);
        audio.playLiveChord(chord, 4, 0.4, onError);
        await Promise.resolve();
        expect(held.triggerAttack).toHaveBeenCalledWith(["G4", "Bb4", "D5"]);
        expect(oneShot.triggerAttackRelease).toHaveBeenCalledWith(["G4", "Bb4", "D5"], 0.4);

        release();
        expect(held.triggerRelease).toHaveBeenCalledWith(["G4", "Bb4", "D5"]);
        expect(oneShot.triggerRelease).not.toHaveBeenCalled();
        jest.runAllTimers();
        expect(held.dispose).toHaveBeenCalledTimes(1);
        expect(oneShot.dispose).toHaveBeenCalledTimes(1);
        expect(mockSynth.stop).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it("cancels live audio still waiting for the audio context when stopped", async () => {
        global.Tone = { PolySynth: jest.fn() };
        mockSynth.startAudio = jest.fn().mockResolvedValue();
        audio.playLiveChord({ notes: ["C", "E", "G"] }, 4, undefined, jest.fn());
        audio.stopLiveChords();
        await Promise.resolve();
        expect(Tone.PolySynth).not.toHaveBeenCalled();
    });

    it("reports a rejected audio start and removes the pending live voice", async () => {
        mockSynth.startAudio = jest.fn().mockRejectedValue(new Error("Audio unavailable"));
        const onError = jest.fn();
        audio.playLiveChord({ notes: ["C", "E", "G"] }, 4, undefined, onError);

        await Promise.resolve();
        await Promise.resolve();

        expect(onError).toHaveBeenCalledTimes(1);
        expect(audio.liveVoices.size).toBe(0);
    });

    describe("Constructor", () => {
        it("initializes with default state", () => {
            expect(audio.isPlaying).toBe(false);
            expect(audio.activeStep).toBe(-1);
            expect(audio.logo).toBe(mockActivity.logo);
        });

        it("accepts dependency injection for logo and timers", () => {
            const customLogo = { synth: { trigger: jest.fn(), stop: jest.fn() } };
            const customTimerManager = { setTimeout: jest.fn(), clearAll: jest.fn() };
            const customAudio = new ChordBuilderAudio(null, {
                logo: customLogo,
                timerManager: customTimerManager
            });

            expect(customAudio.logo).toBe(customLogo);
            expect(customAudio._timerManager).toBe(customTimerManager);
        });

        it("uses custom timerManager for setTimeout and clearAll", () => {
            const customTimerManager = {
                setTimeout: jest.fn().mockReturnValue(123),
                clearAll: jest.fn()
            };
            const customAudio = new ChordBuilderAudio(mockActivity, {
                timerManager: customTimerManager
            });
            const cb = jest.fn();
            const id = customAudio._setTimeout(cb, 100);
            expect(id).toBe(123);
            expect(customTimerManager.setTimeout).toHaveBeenCalledWith(cb, 100);

            customAudio._clearTimers();
            expect(customTimerManager.clearAll).toHaveBeenCalled();
        });
    });

    describe("assignOctaves", () => {
        it("returns empty array for invalid input", () => {
            expect(audio.assignOctaves(null)).toEqual([]);
            expect(audio.assignOctaves([])).toEqual([]);
            expect(audio.assignOctaves("not an array")).toEqual([]);
        });

        it("assigns base octave to ascending triad without octave wrap", () => {
            const notes = ["C", "E", "G"];
            expect(audio.assignOctaves(notes, 4)).toEqual(["C4", "E4", "G4"]);
        });

        it("increments octave when notes wrap around C (e.g. G to D)", () => {
            const notes = ["G", "B", "D"];
            expect(audio.assignOctaves(notes, 4)).toEqual(["G4", "B4", "D5"]);
        });

        it("handles seventh chords across multiple octaves correctly", () => {
            const notes = ["A", "C", "E", "G"];
            expect(audio.assignOctaves(notes, 4)).toEqual(["A4", "C5", "E5", "G5"]);
        });

        it("handles sharps and flats correctly", () => {
            const sharpNotes = ["F#", "A#", "C#"];
            expect(audio.assignOctaves(sharpNotes, 3)).toEqual(["F#3", "A#3", "C#4"]);

            const flatNotes = ["Eb", "G", "Bb"];
            expect(audio.assignOctaves(flatNotes, 4)).toEqual(["Eb4", "G4", "Bb4"]);
        });

        it("handles enharmonic accidentals (E#, B#, Fb, Cb) without false octave leaps", () => {
            // C# major: E# must stay in the same octave as C# and G#
            expect(audio.assignOctaves(["C♯", "E♯", "G♯"], 4)).toEqual(["C♯4", "E♯4", "G♯4"]);
            expect(audio.assignOctaves(["C#", "E#", "G#"], 4)).toEqual(["C#4", "E#4", "G#4"]);

            // G# major: G# and B# stay in octave 4, D# wraps to octave 5
            expect(audio.assignOctaves(["G♯", "B♯", "D♯"], 4)).toEqual(["G♯4", "B♯4", "D♯5"]);
            expect(audio.assignOctaves(["G#", "B#", "D#"], 4)).toEqual(["G#4", "B#4", "D#5"]);

            // Db minor: Fb stays in the same octave as Db and Ab
            expect(audio.assignOctaves(["D♭", "F♭", "A♭"], 4)).toEqual(["D♭4", "F♭4", "A♭4"]);
            expect(audio.assignOctaves(["Db", "Fb", "Ab"], 4)).toEqual(["Db4", "Fb4", "Ab4"]);

            // Ab minor: Cb and Eb wrap past B into octave 5
            expect(audio.assignOctaves(["A♭", "C♭", "E♭"], 4)).toEqual(["A♭4", "C♭5", "E♭5"]);
            expect(audio.assignOctaves(["Ab", "Cb", "Eb"], 4)).toEqual(["Ab4", "Cb5", "Eb5"]);
        });

        it("handles whitespace, non-string notes, and unrecognized note formats gracefully", () => {
            expect(audio.assignOctaves([" C ", " E ", " G "], 4)).toEqual(["C4", "E4", "G4"]);
            expect(audio.assignOctaves([1, 2], 4)).toEqual(["14", "24"]);
        });

        it("handles notes with matching letters according to accidental pitch order", () => {
            // Ascending accidentals remain in the same octave
            expect(audio.assignOctaves(["F", "F#"], 4)).toEqual(["F4", "F#4"]);
            expect(audio.assignOctaves(["C", "C♯"], 4)).toEqual(["C4", "C♯4"]);

            // Descending accidentals on matching letters advance octave to preserve ascending order
            expect(audio.assignOctaves(["F#", "F"], 4)).toEqual(["F#4", "F5"]);
            expect(audio.assignOctaves(["C♯", "C"], 4)).toEqual(["C♯4", "C5"]);
            expect(audio.assignOctaves(["B", "Bb"], 4)).toEqual(["B4", "Bb5"]);
        });

        it("orders double accidentals by their semitone offset", () => {
            expect(audio.assignOctaves(["Fbb", "F𝄫", "Fb"], 4)).toEqual(["Fbb4", "F𝄫4", "Fb4"]);
            expect(audio.assignOctaves(["F𝄪", "F#"], 4)).toEqual(["F𝄪4", "F#5"]);
        });
    });

    describe("playChord", () => {
        it("returns false if synth is unavailable", () => {
            const noSynthAudio = new ChordBuilderAudio({});
            expect(noSynthAudio.playChord({ notes: ["C", "E", "G"] })).toBe(false);
        });

        it("returns false if chord has no notes", () => {
            expect(audio.playChord(null)).toBe(false);
            expect(audio.playChord([])).toBe(false);
            expect(audio.playChord({ notes: [] })).toBe(false);
        });

        it("triggers synth for each note in the chord with strum offset", () => {
            const chord = { notes: ["C", "E", "G"] };
            const res = audio.playChord(chord, 0.5, {
                octave: 4,
                voice: "piano",
                strum: 0.03,
                turtle: 1
            });

            expect(res).toBe(true);
            expect(mockSynth.trigger).toHaveBeenCalledTimes(3);

            // Check note pitches and strum offsets
            expect(mockSynth.trigger).toHaveBeenNthCalledWith(
                1,
                1, // turtle
                "C4",
                0.5,
                "piano",
                null,
                null,
                false,
                0 // 0 * strum
            );
            expect(mockSynth.trigger).toHaveBeenNthCalledWith(
                2,
                1,
                "E4",
                0.5,
                "piano",
                null,
                null,
                false,
                0.03 // 1 * strum
            );
            expect(mockSynth.trigger).toHaveBeenNthCalledWith(
                3,
                1,
                "G4",
                0.5,
                "piano",
                null,
                null,
                false,
                0.06 // 2 * strum
            );
        });

        it("accepts direct array of notes", () => {
            const res = audio.playChord(["D", "F", "A"], 0.4);
            expect(res).toBe(true);
            expect(mockSynth.trigger).toHaveBeenCalledTimes(3);
            expect(mockSynth.trigger).toHaveBeenNthCalledWith(
                1,
                0,
                "D4",
                0.4,
                "piano",
                null,
                null,
                false,
                0
            );
        });
    });

    describe("playProgression", () => {
        it("returns early and calls onDone if progression is empty", () => {
            const onDone = jest.fn();
            audio.playProgression([], 120, null, onDone);

            expect(audio.isPlaying).toBe(false);
            expect(onDone).toHaveBeenCalled();
            expect(mockSynth.trigger).not.toHaveBeenCalled();
        });
        it("plays progression steps sequentially with timing and callbacks", () => {
            const progression = [
                { name: "C", notes: ["C", "E", "G"] },
                { name: "G", notes: ["G", "B", "D"] },
                { name: "Am", notes: ["A", "C", "E"] },
                { name: "F", notes: ["F", "A", "C"] }
            ];
            const onStep = jest.fn();
            const onDone = jest.fn();

            // At 120 BPM, beatsPerChord = 2 (default):
            // secondsPerBeat = 0.5s -> stepDuration = 1.0s (1000ms)
            audio.playProgression(progression, 120, onStep, onDone);

            expect(audio.isPlaying).toBe(true);

            // Step 0 triggers immediately
            jest.advanceTimersByTime(10);
            expect(onStep).toHaveBeenCalledWith(0, progression[0]);
            expect(audio.activeStep).toBe(0);

            // Advance to Step 1 (at 1000ms)
            jest.advanceTimersByTime(1000);
            expect(onStep).toHaveBeenCalledWith(1, progression[1]);
            expect(audio.activeStep).toBe(1);

            // Advance to Step 2 (at 2000ms)
            jest.advanceTimersByTime(1000);
            expect(onStep).toHaveBeenCalledWith(2, progression[2]);
            expect(audio.activeStep).toBe(2);

            // Advance to Step 3 (at 3000ms)
            jest.advanceTimersByTime(1000);
            expect(onStep).toHaveBeenCalledWith(3, progression[3]);
            expect(audio.activeStep).toBe(3);

            // Complete playback (at 4000ms)
            jest.advanceTimersByTime(1000);
            expect(audio.isPlaying).toBe(false);
            expect(audio.activeStep).toBe(-1);
            expect(onDone).toHaveBeenCalled();
        });

        it("clamps invalid or extreme BPM values", () => {
            const progression = [{ name: "C", notes: ["C", "E", "G"] }];
            audio.playProgression(progression, -50); // should clamp to 30
            expect(audio.isPlaying).toBe(true);
        });

        it("cancels previous progression timers when a new progression starts", () => {
            const progressionA = [
                { name: "A1", notes: ["C", "E", "G"] },
                { name: "A2", notes: ["D", "F", "A"] }
            ];
            const progressionB = [{ name: "B1", notes: ["G", "B", "D"] }];

            const onStepA = jest.fn();
            const onStepB = jest.fn();
            const onDoneA = jest.fn();
            const onDoneB = jest.fn();
            const managedAudio = new ChordBuilderAudio(mockActivity, {
                timerManager: new ManagedTimer()
            });

            // Start progression A.
            managedAudio.playProgression(progressionA, 120, onStepA, onDoneA);

            // Let A's first chord execute.
            jest.advanceTimersByTime(10);

            expect(onStepA).toHaveBeenCalledTimes(1);

            // Replace A with progression B.
            managedAudio.playProgression(progressionB, 120, onStepB, onDoneB);

            // stop() intentionally calls A's completion callback.
            expect(onDoneA).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(10);

            // No additional steps from A should execute.
            expect(onStepA).toHaveBeenCalledTimes(1);

            // B should execute normally.
            expect(onStepB).toHaveBeenCalledTimes(1);
            expect(onStepB).toHaveBeenCalledWith(0, progressionB[0]);

            // Advance to A's second scheduled step (1000ms from A's start).
            // B started at 10ms, so 980ms more reaches that point.
            jest.advanceTimersByTime(980);

            // A's old second step must not execute.
            expect(onStepA).toHaveBeenCalledTimes(1);

            // B should still be playing at this point.
            expect(onDoneB).not.toHaveBeenCalled();

            // B completes at 1010ms from A's start.
            jest.advanceTimersByTime(10);

            expect(onDoneB).toHaveBeenCalledTimes(1);
            expect(managedAudio.isPlaying).toBe(false);
        });
    });
    describe("stop", () => {
        it("clears timers, resets playing flag, and calls synth stop", () => {
            const progression = [
                { name: "C", notes: ["C", "E", "G"] },
                { name: "G", notes: ["G", "B", "D"] }
            ];
            const onDone = jest.fn();

            audio.playProgression(progression, 120, null, onDone);
            expect(audio.isPlaying).toBe(true);

            audio.stop();

            expect(audio.isPlaying).toBe(false);
            expect(audio.activeStep).toBe(-1);
            expect(mockSynth.stop).toHaveBeenCalled();
            expect(onDone).toHaveBeenCalled();

            // After stopping, no further steps should trigger
            mockSynth.trigger.mockClear();
            jest.advanceTimersByTime(5000);
            expect(mockSynth.trigger).not.toHaveBeenCalled();
        });

        it("does not stop the shared synth when stop() is called while idle", () => {
            expect(audio.isPlaying).toBe(false);

            audio.stop();

            expect(mockSynth.stop).not.toHaveBeenCalled();
        });

        it("cancels the preview without stopping the synth during a project run", () => {
            mockActivity.turtles = { running: () => true };
            audio.playProgression([{ notes: ["C", "E", "G"] }]);

            audio.stop();
            jest.runAllTimers();

            expect(audio.isPlaying).toBe(false);
            expect(mockSynth.trigger).not.toHaveBeenCalled();
            expect(mockSynth.stop).not.toHaveBeenCalled();
        });

        it("does not call onDone again if stop() is called after playback completion", () => {
            const progression = [{ name: "C", notes: ["C", "E", "G"] }];
            const onDone = jest.fn();

            audio.playProgression(progression, 120, null, onDone);
            jest.advanceTimersByTime(2000);
            expect(onDone).toHaveBeenCalledTimes(1);

            audio.stop();
            expect(onDone).toHaveBeenCalledTimes(1);
        });
    });
});
