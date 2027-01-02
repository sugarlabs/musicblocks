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

global._ = msg => msg;
global.TempoWindow = require("../TempoWindow.js");
global.TempoRows = require("../TempoRows.js");
global.TempoKeyboard = require("../TempoKeyboard.js");
global.TempoTap = require("../TempoTap.js");
global.TempoControls = require("../TempoControls.js");
global.TempoMetronome = require("../TempoMetronome.js");
global.TempoSave = require("../TempoSave.js");
global.Tempo = require("../tempo.js");

const TempoMetronome = global.TempoMetronome;
const METHODS = ["pause", "resume", "_draw", "cancelCountIn", "startCountIn"];

// A canvas whose 2D context records the ball it is drawn with.
const makeCanvas = (width = 300) => {
    const ctx = {
        clearRect: jest.fn(),
        beginPath: jest.fn(),
        ellipse: jest.fn(),
        fill: jest.fn(),
        closePath: jest.fn()
    };
    return { width, height: 150, ctx, getContext: () => ctx };
};

describe("TempoMetronome", () => {
    let tempo, trigger;

    // One row at 100 BPM (a beat every 600 ms) whose next beat is `next` ms from now.
    const makeRows = (count, next = 600) => {
        const now = Date.now();
        tempo.BPMs = Array(count).fill(100);
        tempo._intervals = Array(count).fill(600);
        tempo._directions = Array(count).fill(1);
        tempo._widgetFirstTimes = Array(count).fill(now);
        tempo._widgetNextTimes = Array(count).fill(now + next);
        tempo.tempoCanvases = Array.from({ length: count }, () => makeCanvas());
    };

    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(100000);
        trigger = jest.fn();
        tempo = new Tempo();
        tempo.activity = { logo: { synth: { trigger } } };
        tempo.widgetWindow = { timerManager: new ManagedTimer() };
        tempo._intervalID = null;
    });

    afterEach(() => {
        tempo.pause();
        jest.useRealTimers();
    });

    test("holds exactly the methods moved out of Tempo", () => {
        const names = Object.getOwnPropertyNames(TempoMetronome.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on Tempo.prototype", () => {
        expect(Tempo.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(Tempo.prototype[name]).toBe(TempoMetronome.prototype[name]);
            expect(Object.getOwnPropertyDescriptor(Tempo.prototype, name).enumerable).toBe(false);
        }
    });

    describe("resume and pause", () => {
        test("resume restarts every row from now, moving right", () => {
            makeRows(2);
            tempo._directions = [-1, -1];

            tempo.resume();

            expect(tempo._widgetFirstTimes).toEqual([100000, 100000]);
            expect(tempo._widgetNextTimes).toEqual([100600, 100600]);
            expect(tempo._directions).toEqual([1, 1]);
        });

        test("resume draws every 5 ms and pause stops it", () => {
            makeRows(1);
            const draw = jest.spyOn(tempo, "_draw");

            tempo.resume();
            jest.advanceTimersByTime(Tempo.TEMPOINTERVAL * 4);
            expect(draw).toHaveBeenCalledTimes(4);

            tempo.pause();
            jest.advanceTimersByTime(100);
            expect(draw).toHaveBeenCalledTimes(4);
        });

        test("resuming twice keeps a single interval", () => {
            makeRows(1);
            const draw = jest.spyOn(tempo, "_draw");

            tempo.resume();
            tempo.resume();
            jest.advanceTimersByTime(Tempo.TEMPOINTERVAL);

            expect(draw).toHaveBeenCalledTimes(1);
        });

        test("works without a timer manager", () => {
            makeRows(1);
            tempo.widgetWindow = null;
            const draw = jest.spyOn(tempo, "_draw");

            tempo.resume();
            jest.advanceTimersByTime(Tempo.TEMPOINTERVAL * 2);
            tempo.pause();
            jest.advanceTimersByTime(100);

            expect(draw).toHaveBeenCalledTimes(2);
        });

        test("clicks once per beat while playing", () => {
            makeRows(1);

            tempo.resume();
            jest.advanceTimersByTime(3000);

            // 100 BPM for 3 seconds: a beat at 600, 1200, ... 3000 ms, less the last one.
            expect(trigger.mock.calls.length).toBeGreaterThanOrEqual(4);
            expect(trigger.mock.calls.length).toBeLessThanOrEqual(5);
        });

        test("syncs isMoving and pauseBtn icon on external pause and resume", () => {
            makeRows(1);
            tempo.widgetWindow = {
                timerManager: new ManagedTimer(),
                addButton: jest.fn(() => document.createElement("div"))
            };
            tempo.isMoving = true;
            tempo._addToolbar(tempo.widgetWindow);

            // External pause (e.g. canvas Stop button) updates state and icon to Play.
            tempo.pause();
            expect(tempo.isMoving).toBe(false);
            let img = tempo.pauseBtn.querySelector("img");
            expect(img.src).toContain("header-icons/play-button.svg");
            expect(img.title).toBe("Play");
            expect(tempo.pauseBtn.getAttribute("aria-label")).toBe("Play");

            // External resume (e.g. canvas Play button) updates state and icon to Pause.
            tempo.resume();
            expect(tempo.isMoving).toBe(true);
            img = tempo.pauseBtn.querySelector("img");
            expect(img.src).toContain("header-icons/pause-button.svg");
            expect(img.title).toBe("Pause");
            expect(tempo.pauseBtn.getAttribute("aria-label")).toBe("Pause");

            // Clicking the widget button afterwards pauses cleanly.
            tempo.pauseBtn.onclick();
            expect(tempo.isMoving).toBe(false);
            img = tempo.pauseBtn.querySelector("img");
            expect(img.src).toContain("header-icons/play-button.svg");
        });
    });

    test.each([
        [200, 225],
        [50, 900]
    ])(
        "changing to %i BPM mid-beat preserves the ball's position and retimes the click",
        (bpm, remaining) => {
            makeRows(1);
            tempo.BPMInputs = [{ value: String(bpm) }];
            tempo.resume();
            jest.advanceTimersByTime(150);

            // A quarter of the 600 ms beat has elapsed, so three quarters of the new beat remain.
            tempo._useBPM(0);
            tempo._draw();
            expect(tempo.tempoCanvases[0].ctx.ellipse.mock.lastCall[0]).toBe(225);

            jest.advanceTimersByTime(remaining - 1);
            expect(trigger).not.toHaveBeenCalled();
            jest.advanceTimersByTime(Tempo.TEMPOINTERVAL + 1);
            expect(trigger).toHaveBeenCalledTimes(1);
        }
    );

    describe("_draw", () => {
        test("clicks the drum on a row's beat and moves its next beat on", () => {
            makeRows(1, -1);

            tempo._draw();

            expect(trigger).toHaveBeenCalledTimes(1);
            expect(trigger).toHaveBeenCalledWith(
                0,
                ["C2"],
                0.0625,
                Tempo.TEMPOSYNTH,
                null,
                null,
                false
            );
            expect(tempo._widgetNextTimes[0]).toBe(100000 - 1 + 600);
            expect(tempo._directions[0]).toBe(-1);
        });

        test("does not click between beats", () => {
            makeRows(1, 300);

            tempo._draw();

            expect(trigger).not.toHaveBeenCalled();
            expect(tempo._directions[0]).toBe(1);
        });

        test("draws the ball across the canvas as the beat comes", () => {
            makeRows(1, 450);

            tempo._draw();

            // 450 of 600 ms to go: three quarters of the way, moving right.
            const [x, y, xradius, yradius] = tempo.tempoCanvases[0].ctx.ellipse.mock.calls[0];
            expect(x).toBe(225);
            expect(y).toBe(Tempo.YRADIUS);
            expect(xradius).toBe(Tempo.YRADIUS / 3);
            expect(yradius).toBe(Tempo.YRADIUS);
            expect(tempo.tempoCanvases[0].ctx.clearRect).toHaveBeenCalledWith(0, 0, 300, 150);
        });

        test("draws the ball from the right when moving left", () => {
            makeRows(1, 450);
            tempo._directions = [-1];

            tempo._draw();

            expect(tempo.tempoCanvases[0].ctx.ellipse.mock.calls[0][0]).toBe(75);
        });

        test("squashes the ball near the edge", () => {
            makeRows(1, 20);

            tempo._draw();

            // 10 px from the edge.
            expect(tempo.tempoCanvases[0].ctx.ellipse.mock.calls[0][2]).toBe(10);
        });

        test("skips the beats it missed instead of clicking for each", () => {
            // Three and a bit beats late, as in a throttled background tab.
            makeRows(1, -1900);

            tempo._draw();

            expect(trigger).toHaveBeenCalledTimes(1);
            // The next beat stays on the original grid.
            expect(tempo._widgetNextTimes[0]).toBe(100000 - 1900 + 4 * 600);
            // Four beats went by, an even number, so the direction is unchanged.
            expect(tempo._directions[0]).toBe(1);
        });

        test("starts the clock of a row that hasn't started", () => {
            makeRows(1);
            tempo._widgetFirstTimes = [null];

            tempo._draw();

            expect(tempo._widgetFirstTimes[0]).toBe(100000);
            expect(tempo._widgetNextTimes[0]).toBe(100600);
        });

        test("skips a row without a canvas", () => {
            makeRows(2, -1);
            tempo.tempoCanvases[0] = undefined;

            tempo._draw();

            expect(trigger).toHaveBeenCalledTimes(1);
            expect(tempo._widgetNextTimes[0]).toBe(100000 - 1);
        });

        test("keeps the ball still with no interval", () => {
            makeRows(1, 300);
            tempo._intervals = [0];

            tempo._draw();

            expect(tempo.tempoCanvases[0].ctx.ellipse.mock.calls[0][0]).toBe(0);
        });
    });

    describe("startCountIn and cancelCountIn", () => {
        afterEach(() => {
            tempo.cancelCountIn();
        });

        test("plays one accented measure of clicks then invokes onComplete", () => {
            const savedGetDrumSynthName = global.getDrumSynthName;
            global.getDrumSynthName = name => name;
            try {
                const loadSynth = jest.fn();
                const textMsg = jest.fn();
                const timerManager = new ManagedTimer();
                const act = {
                    turtles: { turtleList: [{ singer: { beatsPerMeasure: 3 } }] },
                    logo: { synth: { trigger, loadSynth }, _timerManager: timerManager },
                    textMsg
                };
                tempo.BPMs = [120];
                const onComplete = jest.fn();

                tempo.startCountIn(act, onComplete);

                expect(loadSynth).toHaveBeenCalledWith(0, Tempo.TEMPOSYNTH);
                expect(loadSynth).toHaveBeenCalledWith(0, "snare drum");

                expect(trigger).toHaveBeenCalledTimes(1);
                expect(trigger).toHaveBeenNthCalledWith(
                    1,
                    0,
                    ["C2"],
                    0.0625,
                    "snare drum",
                    null,
                    null,
                    false
                );
                expect(loadSynth).toHaveBeenCalledWith(0, "snare drum");
                expect(textMsg).toHaveBeenCalledWith("Count-in: 1", expect.any(Number));
                expect(onComplete).not.toHaveBeenCalled();

                jest.advanceTimersByTime(500);
                expect(trigger).toHaveBeenCalledTimes(2);
                expect(trigger).toHaveBeenNthCalledWith(
                    2,
                    0,
                    ["C2"],
                    0.0625,
                    Tempo.TEMPOSYNTH,
                    null,
                    null,
                    false
                );
                expect(onComplete).not.toHaveBeenCalled();

                jest.advanceTimersByTime(500);
                expect(trigger).toHaveBeenCalledTimes(3);
                expect(trigger).toHaveBeenNthCalledWith(
                    3,
                    0,
                    ["C2"],
                    0.0625,
                    Tempo.TEMPOSYNTH,
                    null,
                    null,
                    false
                );
                expect(onComplete).not.toHaveBeenCalled();

                jest.advanceTimersByTime(500);
                expect(onComplete).toHaveBeenCalledTimes(1);
            } finally {
                global.getDrumSynthName = savedGetDrumSynthName;
            }
        });

        test("cancelCountIn stops pending beats and prevents onComplete", () => {
            const timerManager = new ManagedTimer();
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 4 } }] },
                logo: { synth: { trigger }, _timerManager: timerManager }
            };
            tempo.BPMs = [60];
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            expect(trigger).toHaveBeenCalledTimes(1);

            tempo.cancelCountIn();
            expect(tempo._countInTimer).toBeNull();

            jest.advanceTimersByTime(5000);
            expect(trigger).toHaveBeenCalledTimes(1);
            expect(onComplete).not.toHaveBeenCalled();
        });

        test("falls back to 4 beats and 90 BPM when meter and BPM are invalid", () => {
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: -2 } }] },
                logo: { synth: { trigger } }
            };
            tempo.BPMs = [0];
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            expect(trigger).toHaveBeenCalledTimes(1);

            const intervalMs = (60 / 90) * 1000;
            jest.advanceTimersByTime(intervalMs * 3 + 1);
            expect(trigger).toHaveBeenCalledTimes(4);
            expect(onComplete).not.toHaveBeenCalled();

            jest.advanceTimersByTime(intervalMs);
            expect(onComplete).toHaveBeenCalledTimes(1);
        });

        test("mutes _draw clicks during count-in and while turtles run in count-in mode", () => {
            makeRows(1, -1);
            tempo._countInTimer = 123;
            tempo.countInEnabled = false;
            tempo.activity = {
                turtles: { running: () => false },
                logo: { synth: { trigger } }
            };

            tempo._draw();
            expect(trigger).not.toHaveBeenCalled();

            tempo._countInTimer = null;
            tempo.countInEnabled = true;
            tempo.activity.turtles.running = () => true;
            makeRows(1, -1);
            tempo._draw();
            expect(trigger).not.toHaveBeenCalled();

            tempo.countInEnabled = false;
            makeRows(1, -1);
            tempo._draw();
            expect(trigger).toHaveBeenCalledTimes(1);
        });

        test("resets stale _countInTimer in _draw when timerManager.clearAll() cleared it", () => {
            const timerManager = new ManagedTimer();
            makeRows(1, -1);
            tempo._countInTimer = timerManager.setTimeout(() => {}, 1000);
            timerManager.clearAll();
            tempo.countInEnabled = false;
            tempo.activity = {
                turtles: { running: () => false },
                logo: { synth: { trigger }, _timerManager: timerManager }
            };

            tempo._draw();
            expect(tempo._countInTimer).toBeNull();
            expect(trigger).toHaveBeenCalledTimes(1);
        });

        test("scales beat interval by noteValuePerBeat (e.g. 6/8) and uses Singer.masterBPM when BPMs is empty", () => {
            const savedSinger = global.Singer;
            global.Singer = { masterBPM: 120 };
            try {
                const act = {
                    turtles: {
                        turtleList: [{ singer: { beatsPerMeasure: 6, noteValuePerBeat: 8 } }]
                    },
                    logo: { synth: { trigger } }
                };
                tempo.BPMs = [];
                const onComplete = jest.fn();

                tempo.startCountIn(act, onComplete);
                expect(trigger).toHaveBeenCalledTimes(1);

                // 120 BPM with 1/8 beat value = 250ms per beat
                jest.advanceTimersByTime(250 * 5 + 1);
                expect(trigger).toHaveBeenCalledTimes(6);
                expect(onComplete).not.toHaveBeenCalled();

                jest.advanceTimersByTime(250);
                expect(onComplete).toHaveBeenCalledTimes(1);
            } finally {
                global.Singer = savedSinger;
            }
        });

        test("clamps beatsPerMeasure to 1..16 and replaces pending count-in when called again", () => {
            const act1 = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 1 } }] },
                logo: { synth: { trigger } }
            };
            tempo.BPMs = [120];
            const firstComplete = jest.fn();
            const secondComplete = jest.fn();

            tempo.startCountIn(act1, firstComplete);
            expect(trigger).toHaveBeenCalledTimes(1);

            const act2 = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 20 } }] },
                logo: { synth: { trigger } }
            };
            tempo.startCountIn(act2, secondComplete);
            expect(trigger).toHaveBeenCalledTimes(2);

            jest.advanceTimersByTime(500 * 16);
            expect(firstComplete).not.toHaveBeenCalled();
            expect(secondComplete).toHaveBeenCalledTimes(1);
            expect(trigger).toHaveBeenCalledTimes(17);
        });

        test("normalizes row BPM by beatValues[0] before noteValuePerBeat scaling", () => {
            const act = {
                turtles: {
                    turtleList: [{ singer: { beatsPerMeasure: 6, noteValuePerBeat: 8 } }]
                },
                logo: { synth: { trigger } }
            };
            tempo.BPMs = [120];
            tempo.beatValues = [0.5]; // 120 half-notes/min = 240 quarter-notes/min => 125ms per 1/8 beat
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            expect(trigger).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(125 * 5 + 1);
            expect(trigger).toHaveBeenCalledTimes(6);
            expect(onComplete).not.toHaveBeenCalled();

            jest.advanceTimersByTime(125);
            expect(onComplete).toHaveBeenCalledTimes(1);
        });

        test("cancelling while async loadSynth is pending prevents snare trigger", async () => {
            let resolveLoad;
            const loadSynth = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolveLoad = resolve;
                    })
            );
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 4 } }] },
                logo: { synth: { trigger, loadSynth } }
            };
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            expect(trigger).not.toHaveBeenCalled();

            tempo.cancelCountIn();
            resolveLoad();
            await Promise.resolve();
            await Promise.resolve();

            expect(trigger).not.toHaveBeenCalled();
            expect(onComplete).not.toHaveBeenCalled();
        });

        test("completes count-in after async loadSynth resolves when not cancelled", async () => {
            const resolvers = [];
            const loadSynth = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolvers.push(resolve);
                    })
            );
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 4 } }] },
                logo: { synth: { trigger, loadSynth } }
            };
            tempo.BPMs = [120];
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            expect(trigger).not.toHaveBeenCalled();

            resolvers.forEach(resolve => resolve());
            await Promise.resolve();
            await Promise.resolve();

            expect(trigger).toHaveBeenCalledTimes(1);
            expect(trigger).toHaveBeenNthCalledWith(
                1,
                0,
                ["C2"],
                0.0625,
                "snare drum",
                null,
                null,
                false
            );
            expect(onComplete).not.toHaveBeenCalled();

            jest.advanceTimersByTime(500 * 4);
            expect(trigger).toHaveBeenCalledTimes(4);
            expect(onComplete).toHaveBeenCalledTimes(1);
        });

        test("falls back to onComplete when async loadSynth rejects while active", async () => {
            const loadSynth = jest.fn(() => Promise.reject(new Error("audio load failed")));
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 4 } }] },
                logo: { synth: { trigger, loadSynth } }
            };
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            await Promise.resolve();
            await Promise.resolve();

            expect(trigger).not.toHaveBeenCalled();
            expect(onComplete).toHaveBeenCalledTimes(1);
        });

        test("does not invoke onComplete when async loadSynth rejects after cancelCountIn", async () => {
            let rejectLoad;
            const loadSynth = jest.fn(
                () =>
                    new Promise((resolve, reject) => {
                        rejectLoad = reject;
                    })
            );
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 4 } }] },
                logo: { synth: { trigger, loadSynth } }
            };
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            tempo.cancelCountIn();
            rejectLoad(new Error("audio load failed"));
            await Promise.resolve();
            await Promise.resolve();

            expect(trigger).not.toHaveBeenCalled();
            expect(onComplete).not.toHaveBeenCalled();
        });

        test("mutes _draw clicks while async loadSynth is pending", async () => {
            let resolveLoad;
            const loadSynth = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolveLoad = resolve;
                    })
            );
            makeRows(1, -1);
            tempo.countInEnabled = false;
            tempo.activity = {
                turtles: { running: () => false },
                logo: { synth: { trigger, loadSynth } }
            };

            tempo.startCountIn(tempo.activity, jest.fn());
            expect(tempo._countInPending).toBe(true);
            tempo._draw();
            expect(trigger).not.toHaveBeenCalled();

            resolveLoad({});
            await Promise.resolve();
            await Promise.resolve();
            expect(trigger).toHaveBeenCalledTimes(1);
        });

        test("falls back to onComplete when async loadSynth resolves null", async () => {
            const loadSynth = jest.fn(() => Promise.resolve(null));
            const act = {
                turtles: { turtleList: [{ singer: { beatsPerMeasure: 4 } }] },
                logo: { synth: { trigger, loadSynth } }
            };
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            await Promise.resolve();
            await Promise.resolve();

            expect(tempo._countInPending).toBe(false);
            expect(trigger).not.toHaveBeenCalled();
            expect(onComplete).toHaveBeenCalledTimes(1);
        });

        test("reads meter from the BPM row owner in BPMTurtles when different from turtleList[0]", () => {
            const turtle0 = { singer: { beatsPerMeasure: 4, noteValuePerBeat: 4 } };
            const turtle1 = { singer: { beatsPerMeasure: 6, noteValuePerBeat: 8 } };
            const act = {
                turtles: { turtleList: [turtle0, turtle1] },
                logo: { synth: { trigger } }
            };
            tempo.BPMs = [120];
            tempo.BPMTurtles = [turtle1];
            const onComplete = jest.fn();

            tempo.startCountIn(act, onComplete);
            expect(trigger).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(250 * 5 + 1);
            expect(trigger).toHaveBeenCalledTimes(6);
            expect(onComplete).not.toHaveBeenCalled();

            jest.advanceTimersByTime(250);
            expect(onComplete).toHaveBeenCalledTimes(1);
        });
    });
});
