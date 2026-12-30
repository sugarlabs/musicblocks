/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Justin Charles
 *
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

global.clampNumber = require("../../utils/utils-logic").clampNumber;
const setupVolumeActions = require("../VolumeActions");
const setupDrumActions = require("../DrumActions");
const { Logo } = require("../../logo");

describe("setupVolumeActions", () => {
    let activity;
    let targetTurtle;
    let synthVolumeSpy;
    let masterVolumeSpy;
    let crescendoEndSpy;
    let beginArticulationSpy;
    let endArticulationSpy;
    let loadSynthSpy;
    let triggerSpy;
    let setDispatchBlockSpy;

    beforeAll(() => {
        global.Singer = {
            VolumeActions: {},
            setSynthVolume: jest.fn(),
            setMasterVolume: jest.fn(),
            masterVolume: []
        };

        global.instruments = {
            0: {
                default: { connect: jest.fn() },
                synth1: { connect: jest.fn() },
                piano: { connect: jest.fn() }
            }
        };

        global.Tone = {
            Panner: jest.fn(value => ({
                toDestination: jest.fn(),
                pan: { value: value || 0 }
            }))
        };

        global.last = jest.fn(array => array[array.length - 1]);
        global._ = jest.fn(msg => msg);
        global.VOICENAMES = [
            ["piano", "piano"],
            ["violin", "violin"]
        ];
        global.DRUMNAMES = {
            Kick: ["Kick", "kick"],
            Snare: ["Snare", "snare"]
        };
        global.DEFAULTVOLUME = 50;
        global.DEFAULTVOICE = "default";
    });

    beforeEach(() => {
        if (synthVolumeSpy) synthVolumeSpy.mockClear();
        if (masterVolumeSpy) masterVolumeSpy.mockClear();
        if (crescendoEndSpy) crescendoEndSpy.mockClear();
        if (beginArticulationSpy) beginArticulationSpy.mockClear();
        if (endArticulationSpy) endArticulationSpy.mockClear();
        if (loadSynthSpy) loadSynthSpy.mockClear();
        if (triggerSpy) triggerSpy.mockClear();
        if (setDispatchBlockSpy) setDispatchBlockSpy.mockClear();

        jest.useFakeTimers();

        global.Mouse = {
            getMouseFromTurtle: jest.fn().mockReturnValue({
                MB: { listeners: [] }
            })
        };

        global.MusicBlocks = { isRun: true };

        activity = {
            turtles: {
                ithTurtle: jest.fn()
            },
            blocks: {
                blockList: {}
            },
            logo: {
                constructListenerName: Logo.prototype.constructListenerName,
                setDispatchBlock: jest.fn(),
                setTurtleListener: jest.fn(),
                stopTurtle: false,
                _timerManager: {
                    setGuardedTimeout: jest.fn((cb, delay, guard) => {
                        return setTimeout(() => {
                            if (!guard()) cb();
                        }, delay);
                    }),
                    clearTimeout: jest.fn(id => clearTimeout(id)),
                    clearAll: jest.fn(() => 0)
                },
                synth: {
                    loadSynth: jest.fn(),
                    setMasterVolume: jest.fn(),
                    trigger: jest.fn()
                },
                notation: {
                    notationBeginArticulation: jest.fn(),
                    notationEndArticulation: jest.fn(),
                    notationEndCrescendo: jest.fn()
                },
                blockList: {
                    1: { connections: [{}, {}] },
                    2: { connections: [{}] },
                    testBlock: { connections: [null, 2] },
                    emptyBlock: { connections: [] },
                    oneConnectionBlock: { connections: [3] }
                }
            },
            errorMsg: jest.fn()
        };

        synthVolumeSpy = jest.spyOn(Singer, "setSynthVolume");
        masterVolumeSpy = jest.spyOn(Singer, "setMasterVolume");
        crescendoEndSpy = jest.spyOn(activity.logo.notation, "notationEndCrescendo");
        beginArticulationSpy = jest.spyOn(activity.logo.notation, "notationBeginArticulation");
        endArticulationSpy = jest.spyOn(activity.logo.notation, "notationEndArticulation");
        loadSynthSpy = jest.spyOn(activity.logo.synth, "loadSynth");
        triggerSpy = jest.spyOn(activity.logo.synth, "trigger");
        setDispatchBlockSpy = jest.spyOn(activity.logo, "setDispatchBlock");

        targetTurtle = {
            singer: {
                synthVolume: {
                    default: [DEFAULTVOLUME],
                    piano: [DEFAULTVOLUME]
                },
                crescendoInitialVolume: {
                    default: [DEFAULTVOLUME],
                    piano: [DEFAULTVOLUME]
                },
                crescendoDelta: [],
                inCrescendo: [],
                volumeClamps: [],
                instrumentNames: ["default", "piano"],
                suppressOutput: false,
                justCounting: [],
                panner: null
            }
        };

        activity.turtles.ithTurtle.mockReturnValue(targetTurtle);

        setupVolumeActions(activity);
    });

    afterEach(() => {
        jest.useRealTimers();
        global._ = jest.fn(msg => msg);
    });

    describe("doCrescendo", () => {
        test.each([
            ["crescendo", 10, 10],
            ["decrescendo", 10, -10]
        ])("sets up %s correctly", (type, value, expected) => {
            Singer.VolumeActions.doCrescendo(type, value, 0, 1);
            expect(targetTurtle.singer.crescendoDelta).toContain(expected);
            expect(targetTurtle.singer.synthVolume.default.length).toBeGreaterThan(1);
            expect(targetTurtle.singer.inCrescendo).toContain(true);
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.stringMatching(/^_crescendo_0_1_\d+$/),
                expect.any(Function)
            );
        });

        test("handles dispatch block, mouse listener, and run flag", () => {
            activity.blocks.blockList[1] = {};
            const mockMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle.mockReturnValue(mockMouse);

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);

            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                1,
                0,
                expect.stringMatching(/^_crescendo_0_1_\d+$/)
            );
            expect(mockMouse.MB.listeners).toHaveLength(0);

            MusicBlocks.isRun = false;
            activity.logo.setDispatchBlock.mockClear();
            Mouse.getMouseFromTurtle.mockClear();
            Singer.VolumeActions.doCrescendo("crescendo", 15, 0);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.stringMatching(/^_crescendo_0_none_\d+$/),
                expect.any(Function)
            );
        });

        test.each([
            [[], false],
            [[true], true]
        ])("listener execution with justCounting %p", (justCounting, noCall) => {
            targetTurtle.singer.justCounting = justCounting;
            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);
            expect(targetTurtle.singer.inCrescendo.length).toBe(1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            listener();
            expect(targetTurtle.singer.inCrescendo.length).toBe(0);
            if (!noCall) {
                expect(crescendoEndSpy).toHaveBeenCalledWith(0, 10);
            } else {
                expect(crescendoEndSpy).not.toHaveBeenCalled();
            }
        });

        test.each([
            ["blk registered in blockList", 1, true, { dispatch: true, mouse: false }],
            [
                "blk not registered in blockList",
                "missingBlock",
                true,
                { dispatch: false, mouse: true }
            ],
            ["blk undefined while running", undefined, true, { dispatch: false, mouse: true }],
            ["blk undefined while not running", undefined, false, { dispatch: false, mouse: false }]
        ])("dispatch chain: %s", (_label, blk, isRun, expected) => {
            activity.blocks.blockList[1] = {};
            MusicBlocks.isRun = isRun;
            const mockMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle.mockReturnValue(mockMouse);

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, blk);

            const expectedBlk = blk !== undefined && blk !== null ? blk : "none";
            const expectedPattern = new RegExp(`^_crescendo_0_${expectedBlk}_\\d+$`);

            if (expected.dispatch) {
                expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                    blk,
                    0,
                    expect.stringMatching(expectedPattern)
                );
            } else {
                expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            }

            if (expected.mouse) {
                expect(Mouse.getMouseFromTurtle).toHaveBeenCalled();
                expect(mockMouse.MB.listeners).toEqual([expect.stringMatching(expectedPattern)]);
            } else {
                expect(Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
            }
        });

        it("does not dispatch through blockList key coercion when blk is undefined", () => {
            activity.blocks.blockList["undefined"] = {};

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, undefined);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        });

        it("does not throw when the MusicBlocks global is absent", () => {
            delete global.MusicBlocks;

            expect(() => {
                Singer.VolumeActions.doCrescendo("crescendo", 10, 0, undefined);
            }).not.toThrow();
        });

        it("initializes crescendoInitialVolume per-synth and preserves existing entries", () => {
            targetTurtle.singer.synthVolume = { default: [50], piano: [50] };
            targetTurtle.singer.crescendoInitialVolume = { default: [30] };

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);

            expect(targetTurtle.singer.crescendoInitialVolume.default).toEqual([30, 50]);
            expect(targetTurtle.singer.crescendoInitialVolume.piano).toEqual([50]);
        });

        it("listener restores synthVolume to the pre-crescendo value, pops synthVolume stack, and resets audio", () => {
            targetTurtle.singer.synthVolume = { default: [50] };
            targetTurtle.singer.crescendoInitialVolume = { default: [50] };

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];

            // simulate the volume having drifted during playback before the listener fires
            targetTurtle.singer.synthVolume.default[1] = 75;

            listener();

            expect(targetTurtle.singer.synthVolume.default).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume.default).toEqual([50]);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 50);
        });

        it("restores volume and pops synthVolume stack across nested crescendos", () => {
            targetTurtle.singer.synthVolume = { default: [50] };
            targetTurtle.singer.crescendoInitialVolume = { default: [50] };

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);
            const outerListener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            targetTurtle.singer.synthVolume.default[1] = 60;

            Singer.VolumeActions.doCrescendo("crescendo", 5, 0, 2);
            const innerListener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            targetTurtle.singer.synthVolume.default[2] = 65;

            expect(targetTurtle.singer.synthVolume.default).toEqual([50, 60, 65]);

            innerListener();
            expect(targetTurtle.singer.synthVolume.default).toEqual([50, 60]);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 60);

            outerListener();
            expect(targetTurtle.singer.synthVolume.default).toEqual([50]);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 50);
        });

        it("restores volume for all active synths without corrupting other instruments", () => {
            targetTurtle.singer.synthVolume = { piano: [80], violin: [40] };
            targetTurtle.singer.crescendoInitialVolume = { piano: [80], violin: [40] };

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];

            targetTurtle.singer.synthVolume.piano[1] = 90;
            targetTurtle.singer.synthVolume.violin[1] = 50;

            listener();

            expect(targetTurtle.singer.synthVolume.piano).toEqual([80]);
            expect(targetTurtle.singer.synthVolume.violin).toEqual([40]);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "piano", 80);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "violin", 40);
        });
    });

    describe("setRelativeVolume", () => {
        it("should adjust volume relatively for all synths", () => {
            targetTurtle.singer.synthVolume = {
                default: [50],
                piano: [60]
            };

            Singer.VolumeActions.setRelativeVolume(20, 0, 1);

            expect(targetTurtle.singer.synthVolume.default).toContain(60);
            expect(targetTurtle.singer.synthVolume.piano).toContain(72);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 60);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "piano", 72);
        });

        it("should clamp relative volume to max 100", () => {
            targetTurtle.singer.synthVolume = {
                default: [90]
            };

            Singer.VolumeActions.setRelativeVolume(50, 0, 1);

            expect(targetTurtle.singer.synthVolume.default).toContain(100);
        });

        it("should clamp relative volume to min 0", () => {
            targetTurtle.singer.synthVolume = {
                default: [50]
            };

            Singer.VolumeActions.setRelativeVolume(-300, 0, 1);

            expect(targetTurtle.singer.synthVolume.default).toEqual([50, 0]);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 0);
        });

        it("should keep a further decrease from raising the volume", () => {
            targetTurtle.singer.synthVolume = {
                default: [50]
            };

            // A decrease large enough to bottom out, then another decrease.
            Singer.VolumeActions.setRelativeVolume(-300, 0, 1);
            const afterFirst = last(targetTurtle.singer.synthVolume.default);
            Singer.VolumeActions.setRelativeVolume(-150, 0, 1);
            const afterSecond = last(targetTurtle.singer.synthVolume.default);

            expect(afterFirst).toBe(0);
            expect(afterSecond).toBe(0);
            expect(afterSecond).toBeLessThanOrEqual(afterFirst);
        });

        it("should stay at 0 once the volume has bottomed out", () => {
            // Guard, not a regression case: the relative change is multiplicative,
            // so 0 is absorbing. This held before the clamp change too, and is
            // scoped to the clamp because the listener pops the value on exit.
            targetTurtle.singer.synthVolume = {
                default: [0]
            };

            Singer.VolumeActions.setRelativeVolume(20, 0, 1);

            expect(last(targetTurtle.singer.synthVolume.default)).toBe(0);
        });

        it("should never store a negative volume for any argument", () => {
            for (const arg of [-1000, -300, -201, -200, -199, -100, -50, 0, 50, 1000]) {
                targetTurtle.singer.synthVolume = { default: [50] };

                Singer.VolumeActions.setRelativeVolume(arg, 0, 1);

                const stored = last(targetTurtle.singer.synthVolume.default);
                expect(stored).toBeGreaterThanOrEqual(0);
                expect(stored).toBeLessThanOrEqual(100);
            }
        });

        it("should return early without processing if volume is NaN or Infinity", () => {
            targetTurtle.singer.synthVolume = { default: [50] };

            Singer.VolumeActions.setRelativeVolume(NaN, 0, 1);
            expect(last(targetTurtle.singer.synthVolume.default)).toBe(50);

            Singer.VolumeActions.setRelativeVolume(Infinity, 0, 1);
            expect(last(targetTurtle.singer.synthVolume.default)).toBe(50);

            Singer.VolumeActions.setRelativeVolume(-Infinity, 0, 1);
            expect(last(targetTurtle.singer.synthVolume.default)).toBe(50);
        });

        it("should call notationBeginArticulation when justCounting is empty", () => {
            Singer.VolumeActions.setRelativeVolume(20, 0, 1);

            expect(beginArticulationSpy).toHaveBeenCalledWith(0);
        });

        it("should not call notationBeginArticulation when justCounting is not empty", () => {
            targetTurtle.singer.justCounting = [true];

            Singer.VolumeActions.setRelativeVolume(20, 0, 1);

            expect(beginArticulationSpy).not.toHaveBeenCalled();
        });

        it("should use dispatch block when block is provided", () => {
            activity.blocks.blockList[1] = {};
            Singer.VolumeActions.setRelativeVolume(20, 0, 1);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                1,
                0,
                expect.stringMatching(/^_articulation_0_1_\d+$/)
            );
        });

        it("should add listener to mouse when MusicBlocks.isRun is true", () => {
            const mockMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle.mockReturnValue(mockMouse);

            Singer.VolumeActions.setRelativeVolume(20, 0);

            expect(mockMouse.MB.listeners).toEqual([
                expect.stringMatching(/^_articulation_0_none_\d+$/)
            ]);
        });

        it("should execute listener correctly", () => {
            targetTurtle.singer.synthVolume = {
                default: [50, 60],
                piano: [60, 72]
            };

            Singer.VolumeActions.setRelativeVolume(20, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls[0][2];
            listener();

            expect(targetTurtle.singer.synthVolume.default).toHaveLength(2);
            expect(targetTurtle.singer.synthVolume.piano).toHaveLength(2);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 60);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "piano", 72);
            expect(endArticulationSpy).toHaveBeenCalledWith(0);
        });

        it("should not call notationEndArticulation when justCounting is not empty", () => {
            targetTurtle.singer.justCounting = [true];

            Singer.VolumeActions.setRelativeVolume(20, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls[0][2];
            listener();

            expect(endArticulationSpy).not.toHaveBeenCalled();
        });

        it("should not call setSynthVolume when suppressOutput is true", () => {
            targetTurtle.singer.suppressOutput = true;
            Singer.VolumeActions.setRelativeVolume(30, 0, 1);
            expect(synthVolumeSpy).not.toHaveBeenCalled();
        });

        it("should not call setDispatchBlock or mouse listener when MusicBlocks.isRun is false and blk is undefined", () => {
            MusicBlocks.isRun = false;
            Singer.VolumeActions.setRelativeVolume(25, 0);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
            // but we still register the turtle listener
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.stringMatching(/^_articulation_0_none_\d+$/),
                expect.any(Function)
            );
        });

        it("falls through to the mouse listener when blk is not a valid block reference", () => {
            const mockMouse = { MB: { listeners: [] } };
            Mouse.getMouseFromTurtle.mockReturnValue(mockMouse);

            Singer.VolumeActions.setRelativeVolume(20, 0, "missingBlock");

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(mockMouse.MB.listeners).toEqual([
                expect.stringMatching(/^_articulation_0_missingBlock_\d+$/)
            ]);
        });

        it("does not dispatch through blockList key coercion when blk is undefined", () => {
            activity.blocks.blockList["undefined"] = {};

            Singer.VolumeActions.setRelativeVolume(20, 0);

            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
        });

        it("does not throw when the MusicBlocks global is absent", () => {
            delete global.MusicBlocks;

            expect(() => {
                Singer.VolumeActions.setRelativeVolume(20, 0);
            }).not.toThrow();
        });

        it("does not throw when the mouse listener is null", () => {
            Mouse.getMouseFromTurtle.mockReturnValue(null);

            expect(() => {
                Singer.VolumeActions.setRelativeVolume(20, 0);
            }).not.toThrow();
        });
    });

    describe("volume clamp cleanup through Logo listeners", () => {
        let stageListeners;

        const dispatch = name => activity.logo.stage.dispatchEvent(name);
        const relative = (volume, blk = 1) =>
            Singer.VolumeActions.setRelativeVolume(volume, 0, blk);
        const crescendo = (value, blk = 1) =>
            Singer.VolumeActions.doCrescendo("crescendo", value, 0, blk);
        const expectVolumes = expected => {
            expect(targetTurtle.singer.synthVolume).toEqual(expected);
            for (const stack of Object.values(targetTurtle.singer.synthVolume)) {
                expect(stack.length).toBeGreaterThan(0);
                for (const value of stack) expect(Number.isFinite(value)).toBe(true);
            }
            for (const call of synthVolumeSpy.mock.calls) {
                expect(Number.isFinite(call[3])).toBe(true);
            }
        };

        beforeEach(() => {
            stageListeners = new Map();
            targetTurtle.listeners = {};
            targetTurtle.endOfClampSignals = {};
            targetTurtle.singer.backward = [];
            targetTurtle.singer.synthVolume = { default: [50] };
            targetTurtle.singer.crescendoInitialVolume = { default: [50] };
            activity.blocks.blockList = {
                1: { connections: [null, 3] },
                2: { connections: [null, 4] }
            };
            Object.assign(activity.logo, {
                turtles: activity.turtles,
                blockList: activity.blocks.blockList,
                deps: { utils: { last: global.last } },
                stage: {
                    addEventListener: (name, listener) => stageListeners.set(name, listener),
                    removeEventListener: (name, listener) => {
                        if (stageListeners.get(name) === listener) stageListeners.delete(name);
                    },
                    dispatchEvent: name => {
                        const listener = stageListeners.get(name);
                        if (listener) listener({ type: name });
                    }
                },
                setTurtleListener: Logo.prototype.setTurtleListener,
                setDispatchBlock: Logo.prototype.setDispatchBlock
            });
        });

        test("each nested clamp cleans up only the instruments it changed", () => {
            relative(50);
            // A newly selected timbre inherits the current default voice volume.
            targetTurtle.singer.synthVolume.piano = [75];
            relative(10, 2);
            expectVolumes({ default: [50, 75, 82.5], piano: [75, 82.5] });

            dispatch(targetTurtle.endOfClampSignals[4].pop());
            expectVolumes({ default: [50, 75], piano: [75] });
            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50], piano: [75] });
            expect(beginArticulationSpy).toHaveBeenCalledTimes(2);
            expect(endArticulationSpy).toHaveBeenCalledTimes(2);

            relative(10);
            expect(Singer.VolumeActions.getSynthVolume("piano", 0)).toBe(82.5);
            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50], piano: [75] });
        });

        test("sibling clamps and repeated execution restore their entry volumes", () => {
            for (let run = 0; run < 3; run++) {
                relative(50);
                dispatch(targetTurtle.endOfClampSignals[3].pop());
                targetTurtle.singer.synthVolume.piano = [60];
                relative(10, 2);
                expectVolumes({ default: [50, 55], piano: [60, 66] });
                dispatch(targetTurtle.endOfClampSignals[4].pop());
                expectVolumes({ default: [50], piano: [60] });
            }
        });

        test("nested crescendos retain their own instrument and initial-volume stacks", () => {
            crescendo(5);
            targetTurtle.singer.synthVolume.default[1] = 60;
            targetTurtle.singer.synthVolume.piano = [60];
            targetTurtle.singer.crescendoInitialVolume.piano = [60];
            crescendo(10, 2);
            targetTurtle.singer.synthVolume.default[2] = 70;
            targetTurtle.singer.synthVolume.piano[1] = 70;
            dispatch(targetTurtle.endOfClampSignals[4].pop());
            expectVolumes({ default: [50, 60], piano: [60] });
            expect(targetTurtle.singer.crescendoDelta).toEqual([5]);
            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50], piano: [60] });
            expect(targetTurtle.singer.crescendoInitialVolume).toEqual({
                default: [50],
                piano: [60]
            });
            expect(targetTurtle.singer.crescendoDelta).toEqual([]);
            expect(targetTurtle.singer.inCrescendo).toEqual([]);
            expect(crescendoEndSpy.mock.calls).toEqual([
                [0, 10],
                [0, 5]
            ]);
        });

        test("doCrescendo unregisters its stage listener, deletes tur.listeners, and ignores repeated dispatch", () => {
            const removeSpy = jest.spyOn(activity.logo.stage, "removeEventListener");
            // Outer crescendo establishes a stack frame that a duplicate inner cleanup would corrupt.
            crescendo(5, 1);
            const outerListenerName = targetTurtle.endOfClampSignals[3][0];
            targetTurtle.singer.synthVolume.default[1] = 60;

            crescendo(10, 2);
            const innerListenerName = targetTurtle.endOfClampSignals[4][0];
            const innerListener = targetTurtle.listeners[innerListenerName];
            expect(innerListener).toEqual(expect.any(Function));
            expect(stageListeners.get(innerListenerName)).toBe(innerListener);

            targetTurtle.singer.synthVolume.default[2] = 75;
            synthVolumeSpy.mockClear();
            crescendoEndSpy.mockClear();

            dispatch(targetTurtle.endOfClampSignals[4].pop());

            expect(removeSpy).toHaveBeenCalledWith(innerListenerName, innerListener, false);
            expect(stageListeners.has(innerListenerName)).toBe(false);
            expect(innerListenerName in targetTurtle.listeners).toBe(false);
            expect(outerListenerName in targetTurtle.listeners).toBe(true);
            expect(stageListeners.has(outerListenerName)).toBe(true);
            expectVolumes({ default: [50, 60] });
            expect(targetTurtle.singer.crescendoInitialVolume.default).toEqual([50, 50]);
            expect(targetTurtle.singer.crescendoDelta).toEqual([5]);
            expect(targetTurtle.singer.inCrescendo).toEqual([true]);
            expect(synthVolumeSpy).toHaveBeenCalledTimes(1);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 60);
            expect(crescendoEndSpy).toHaveBeenCalledTimes(1);
            expect(crescendoEndSpy).toHaveBeenCalledWith(0, 10);

            // Re-dispatching the signal or directly re-invoking the captured callback is a no-op.
            dispatch(innerListenerName);
            innerListener();

            expectVolumes({ default: [50, 60] });
            expect(targetTurtle.singer.crescendoDelta).toEqual([5]);
            expect(targetTurtle.singer.inCrescendo).toEqual([true]);
            expect(synthVolumeSpy).toHaveBeenCalledTimes(1);
            expect(crescendoEndSpy).toHaveBeenCalledTimes(1);

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expect(stageListeners.size).toBe(0);
            expect(targetTurtle.listeners).toEqual({});
            expectVolumes({ default: [50] });
        });

        test("setRelativeVolume unregisters its stage listener, deletes tur.listeners, and ignores repeated dispatch", () => {
            const removeSpy = jest.spyOn(activity.logo.stage, "removeEventListener");
            relative(20, 1);
            const outerListenerName = targetTurtle.endOfClampSignals[3][0];
            relative(50, 2);

            const innerListenerName = targetTurtle.endOfClampSignals[4][0];
            const innerListener = targetTurtle.listeners[innerListenerName];
            expect(innerListener).toEqual(expect.any(Function));
            expect(stageListeners.get(innerListenerName)).toBe(innerListener);
            expectVolumes({ default: [50, 60, 90] });

            synthVolumeSpy.mockClear();
            endArticulationSpy.mockClear();

            dispatch(targetTurtle.endOfClampSignals[4].pop());

            expect(removeSpy).toHaveBeenCalledWith(innerListenerName, innerListener, false);
            expect(stageListeners.has(innerListenerName)).toBe(false);
            expect(innerListenerName in targetTurtle.listeners).toBe(false);
            expect(outerListenerName in targetTurtle.listeners).toBe(true);
            expect(stageListeners.has(outerListenerName)).toBe(true);
            expectVolumes({ default: [50, 60] });
            expect(synthVolumeSpy).toHaveBeenCalledTimes(1);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 60);
            expect(endArticulationSpy).toHaveBeenCalledTimes(1);
            expect(endArticulationSpy).toHaveBeenCalledWith(0);

            // Re-dispatching the signal or directly re-invoking the captured callback is a no-op.
            dispatch(innerListenerName);
            innerListener();

            expectVolumes({ default: [50, 60] });
            expect(synthVolumeSpy).toHaveBeenCalledTimes(1);
            expect(endArticulationSpy).toHaveBeenCalledTimes(1);

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expect(stageListeners.size).toBe(0);
            expect(targetTurtle.listeners).toEqual({});
            expectVolumes({ default: [50] });
        });

        test("cleanup for one turtle does not remove another turtle's crescendo or articulation listeners", () => {
            const secondTurtle = {
                listeners: {},
                endOfClampSignals: {},
                singer: {
                    synthVolume: { default: [80] },
                    crescendoInitialVolume: { default: [80] },
                    crescendoDelta: [],
                    inCrescendo: [],
                    volumeClamps: [],
                    backward: [],
                    instrumentNames: ["default"],
                    suppressOutput: false,
                    justCounting: [],
                    panner: null
                }
            };
            activity.turtles.ithTurtle.mockImplementation(idx =>
                idx === 1 ? secondTurtle : targetTurtle
            );

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);
            Singer.VolumeActions.doCrescendo("crescendo", 20, 1, 1);
            Singer.VolumeActions.setRelativeVolume(10, 0, 2);
            Singer.VolumeActions.setRelativeVolume(25, 1, 2);

            const tur0Crescendo = targetTurtle.endOfClampSignals[3][0];
            const tur1Crescendo = secondTurtle.endOfClampSignals[3][0];
            const tur0Articulation = targetTurtle.endOfClampSignals[4][0];
            const tur1Articulation = secondTurtle.endOfClampSignals[4][0];

            expect(tur0Crescendo in targetTurtle.listeners).toBe(true);
            expect(tur1Crescendo in secondTurtle.listeners).toBe(true);
            expect(tur0Articulation in targetTurtle.listeners).toBe(true);
            expect(tur1Articulation in secondTurtle.listeners).toBe(true);

            // Complete turtle 0's blocks first.
            dispatch(targetTurtle.endOfClampSignals[4].pop());
            dispatch(targetTurtle.endOfClampSignals[3].pop());

            expect(targetTurtle.listeners).toEqual({});
            expect(stageListeners.has(tur0Crescendo)).toBe(false);
            expect(stageListeners.has(tur0Articulation)).toBe(false);

            // Turtle 1's listeners and state must remain intact.
            expect(tur1Crescendo in secondTurtle.listeners).toBe(true);
            expect(tur1Articulation in secondTurtle.listeners).toBe(true);
            expect(stageListeners.has(tur1Crescendo)).toBe(true);
            expect(stageListeners.has(tur1Articulation)).toBe(true);
            expect(secondTurtle.singer.synthVolume).toEqual({ default: [80, 80, 100] });

            // Complete turtle 1's blocks and verify full restoration and cleanup.
            dispatch(secondTurtle.endOfClampSignals[4].pop());
            dispatch(secondTurtle.endOfClampSignals[3].pop());

            expect(secondTurtle.listeners).toEqual({});
            expect(stageListeners.size).toBe(0);
            expect(secondTurtle.singer.synthVolume).toEqual({ default: [80] });
            expect(secondTurtle.singer.crescendoDelta).toEqual([]);
            expect(secondTurtle.singer.inCrescendo).toEqual([]);
        });

        test("repeated block runs do not leave stale stage listeners or tur.listeners entries", () => {
            const seenNames = new Set();
            for (let run = 0; run < 3; run++) {
                crescendo(10, 1);
                targetTurtle.singer.synthVolume.default[1] = 65;
                relative(10, 2);

                expect(stageListeners.size).toBe(2);
                const keys = Object.keys(targetTurtle.listeners);
                expect(keys).toEqual([
                    expect.stringMatching(/^_crescendo_0_1_\d+$/),
                    expect.stringMatching(/^_articulation_0_2_\d+$/)
                ]);
                keys.forEach(k => seenNames.add(k));

                dispatch(targetTurtle.endOfClampSignals[4].pop());
                dispatch(targetTurtle.endOfClampSignals[3].pop());

                expect(stageListeners.size).toBe(0);
                expect(targetTurtle.listeners).toEqual({});
                expectVolumes({ default: [50] });
            }
            expect(seenNames.size).toBe(6);
        });

        test("repeated entry into the same relative-volume block restores every frame when all signals dispatch", () => {
            relative(20, 1);
            relative(20, 1);

            expectVolumes({ default: [50, 60, 72] });
            expect(targetTurtle.endOfClampSignals[3]).toHaveLength(2);
            expect(Object.keys(targetTurtle.listeners)).toHaveLength(2);
            expect(stageListeners.size).toBe(2);

            synthVolumeSpy.mockClear();
            endArticulationSpy.mockClear();

            const lastSignal = targetTurtle.endOfClampSignals[3].pop();
            dispatch(lastSignal);
            expectVolumes({ default: [50, 60] });
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 60);

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50] });
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 50);
            expect(endArticulationSpy).toHaveBeenCalledTimes(2);
            expect(stageListeners.size).toBe(0);
            expect(targetTurtle.listeners).toEqual({});

            // Duplicate dispatch after all activations completed remains a no-op.
            dispatch(lastSignal);
            expectVolumes({ default: [50] });
            expect(endArticulationSpy).toHaveBeenCalledTimes(2);
        });

        test("repeated entry into the same crescendo block restores all volume frames and crescendo state", () => {
            crescendo(5, 1);
            targetTurtle.singer.synthVolume.default[1] = 60;

            crescendo(10, 1);
            targetTurtle.singer.synthVolume.default[2] = 75;

            expectVolumes({ default: [50, 60, 75] });
            expect(targetTurtle.singer.crescendoDelta).toEqual([5, 10]);
            expect(targetTurtle.singer.inCrescendo).toEqual([true, true]);
            expect(targetTurtle.endOfClampSignals[3]).toHaveLength(2);
            expect(Object.keys(targetTurtle.listeners)).toHaveLength(2);
            expect(stageListeners.size).toBe(2);

            synthVolumeSpy.mockClear();
            crescendoEndSpy.mockClear();

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50, 60] });
            expect(targetTurtle.singer.crescendoDelta).toEqual([5]);
            expect(targetTurtle.singer.inCrescendo).toEqual([true]);

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50] });
            expect(targetTurtle.singer.crescendoInitialVolume).toEqual({ default: [50] });
            expect(targetTurtle.singer.crescendoDelta).toEqual([]);
            expect(targetTurtle.singer.inCrescendo).toEqual([]);
            expect(crescendoEndSpy.mock.calls).toEqual([
                [0, 10],
                [0, 5]
            ]);
            expect(stageListeners.size).toBe(0);
            expect(targetTurtle.listeners).toEqual({});
        });

        test("stale callbacks do not delete a newer listener registered under the same name", () => {
            crescendo(5, 1);
            const firstName = targetTurtle.endOfClampSignals[3][0];
            const firstRunListener = targetTurtle.listeners[firstName];
            dispatch(targetTurtle.endOfClampSignals[3].pop());

            crescendo(10, 1);
            const secondName = targetTurtle.endOfClampSignals[3][0];
            const secondRunListener = targetTurtle.listeners[secondName];
            expect(secondName).not.toBe(firstName);
            expect(secondRunListener).toEqual(expect.any(Function));
            expect(secondRunListener).not.toBe(firstRunListener);

            // Re-invoking the completed callback from an earlier run leaves the active run intact.
            firstRunListener();
            expect(targetTurtle.listeners[secondName]).toBe(secondRunListener);
            expect(stageListeners.get(secondName)).toBe(secondRunListener);
            expect(targetTurtle.singer.crescendoDelta).toEqual([10]);

            // Even if an uncompleted listener is directly replaced via setTurtleListener, invoking the
            // displaced callback cannot delete the newer listener's registry or stage entry.
            const replacementListener = jest.fn();
            activity.logo.setTurtleListener(0, secondName, replacementListener);
            secondRunListener();

            expect(targetTurtle.listeners[secondName]).toBe(replacementListener);
            expect(stageListeners.get(secondName)).toBe(replacementListener);
        });

        test("mixed crescendo and relative-volume clamps restore volumes independently", () => {
            crescendo(10, 1);
            targetTurtle.singer.synthVolume.default[1] = 60;
            relative(50, 2);
            expectVolumes({ default: [50, 60, 90] });

            dispatch(targetTurtle.endOfClampSignals[4].pop());
            expectVolumes({ default: [50, 60] });
            expect(targetTurtle.singer.inCrescendo).toEqual([true]);

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50] });
            expect(targetTurtle.singer.inCrescendo).toEqual([]);
            expect(stageListeners.size).toBe(0);
            expect(targetTurtle.listeners).toEqual({});
        });

        test("set synth volume inside a clamp lasts until the clamp ends, however often it runs", () => {
            for (let run = 0; run < 4; run++) {
                relative(25);
                expectVolumes({ default: [50, 62.5] });
                Singer.VolumeActions.setSynthVolume("default", 60, 0, 2);
                expectVolumes({ default: [50, 60] });

                dispatch(targetTurtle.endOfClampSignals[3].pop());
                expectVolumes({ default: [50] });
                expect(synthVolumeSpy).toHaveBeenLastCalledWith(activity.logo, 0, "default", 50);
            }
        });

        test("set synth volume inside a crescendo lasts until the crescendo ends", () => {
            crescendo(5);
            Singer.VolumeActions.setSynthVolume("default", 80, 0, 2);
            expectVolumes({ default: [50, 80] });

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50] });
            expect(synthVolumeSpy).toHaveBeenLastCalledWith(activity.logo, 0, "default", 50);
        });

        test("set synth volume inside nested clamps leaves the outer clamp's volume alone", () => {
            relative(20, 1);
            relative(50, 2);
            Singer.VolumeActions.setSynthVolume("default", 30, 0, 2);
            expectVolumes({ default: [50, 60, 30] });

            dispatch(targetTurtle.endOfClampSignals[4].pop());
            expectVolumes({ default: [50, 60] });
            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50] });
        });

        test("set synth volume inside a clamp works the same for a synth not used before", () => {
            relative(20);
            Singer.VolumeActions.setSynthVolume("violin", 80, 0, 2);
            expectVolumes({ default: [50, 60], violin: [50, 80] });

            dispatch(targetTurtle.endOfClampSignals[3].pop());
            expectVolumes({ default: [50], violin: [50] });
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "violin", 50);
        });

        test("supports block number 0 and null/undefined block numbers without collisions", () => {
            activity.blocks.blockList[0] = { connections: [null, null, 3] };
            crescendo(10, 0);
            relative(20, null);

            const names = Object.keys(targetTurtle.listeners);
            expect(names).toEqual([
                expect.stringMatching(/^_crescendo_0_0_\d+$/),
                expect.stringMatching(/^_articulation_0_none_\d+$/)
            ]);
            expect(new Set(names).size).toBe(2);
        });
    });

    // setMasterVolume tests
    describe("setMasterVolume", () => {
        it("should set master volume correctly", () => {
            Singer.VolumeActions.setMasterVolume(80, 0, 1);

            expect(Singer.masterVolume).toContain(80);
            expect(masterVolumeSpy).toHaveBeenCalledWith(activity.logo, 80, 1);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should not pop from masterVolume when length is not 2", () => {
            Singer.masterVolume = [42];
            Singer.VolumeActions.setMasterVolume(80, 0, 1);
            expect(Singer.masterVolume).toEqual([42, 80]);
        });

        it("should clamp master volume to min 0", () => {
            Singer.VolumeActions.setMasterVolume(-10, 0, 1);

            expect(Singer.masterVolume).toContain(0);
            expect(activity.errorMsg).toHaveBeenCalledWith("Setting volume to 0.", 1);
        });

        it("should clamp master volume to max 100", () => {
            Singer.VolumeActions.setMasterVolume(120, 0, 1);

            expect(Singer.masterVolume).toContain(100);
        });

        it("should pop from masterVolume when length is 2", () => {
            Singer.masterVolume = [50, 60];
            Singer.VolumeActions.setMasterVolume(80, 0, 1);
            expect(Singer.masterVolume).toEqual([50, 80]);
        });

        it("should not call setMasterVolume when suppressOutput is true", () => {
            targetTurtle.singer.suppressOutput = true;

            Singer.VolumeActions.setMasterVolume(80, 0, 1);

            expect(masterVolumeSpy).not.toHaveBeenCalled();
        });
    });

    describe("setPanning", () => {
        it("should create new panner when none exists", () => {
            targetTurtle.singer.panner = null;
            Singer.VolumeActions.setPanning(50, 0);
            expect(Tone.Panner).toHaveBeenCalledWith(0.5);
            const inst = Tone.Panner.mock.results[0].value;
            expect(inst.toDestination).toHaveBeenCalled();
        });

        it("should update existing panner when one exists", () => {
            targetTurtle.singer.panner = new Tone.Panner(0);

            Singer.VolumeActions.setPanning(50, 0);

            expect(targetTurtle.singer.panner.pan.value).toBe(0.5);
        });

        it("should clamp panning value to range [-1, 1]", () => {
            Singer.VolumeActions.setPanning(150, 0);
            expect(Tone.Panner).toHaveBeenCalledWith(1);
            const inst1 = Tone.Panner.mock.results[0].value;
            expect(inst1.pan.value).toBe(1);

            Singer.VolumeActions.setPanning(-150, 0);
            expect(Tone.Panner).toHaveBeenCalledWith(-1);
            const inst2 = Tone.Panner.mock.results[1].value;
            expect(inst2.pan.value).toBe(-1);
        });

        it("should not connect instruments beside their current route", () => {
            const connectSpy = jest.spyOn(instruments[0].synth1, "connect");
            const connectSpyPiano = jest.spyOn(instruments[0].piano, "connect");

            Singer.VolumeActions.setPanning(-100, 0);

            expect(connectSpy).not.toHaveBeenCalled();
            expect(connectSpyPiano).not.toHaveBeenCalled();
        });

        it("should fallback to center (0) when panning value is NaN or non-numeric", () => {
            targetTurtle.singer.panner = new Tone.Panner(0.5);

            Singer.VolumeActions.setPanning(NaN, 0);
            expect(targetTurtle.singer.panner.pan.value).toBe(0);

            Singer.VolumeActions.setPanning(undefined, 0);
            expect(targetTurtle.singer.panner.pan.value).toBe(0);

            Singer.VolumeActions.setPanning("invalid", 0);
            expect(targetTurtle.singer.panner.pan.value).toBe(0);
        });

        it("should create centered panner when value is NaN and no panner exists", () => {
            targetTurtle.singer.panner = null;
            Tone.Panner.mockClear();

            Singer.VolumeActions.setPanning(NaN, 0);
            expect(Tone.Panner).toHaveBeenCalledWith(0);
        });

        it("should clamp infinite panning values to [-1, 1]", () => {
            targetTurtle.singer.panner = new Tone.Panner(0);

            Singer.VolumeActions.setPanning(Infinity, 0);
            expect(targetTurtle.singer.panner.pan.value).toBe(1);

            Singer.VolumeActions.setPanning(-Infinity, 0);
            expect(targetTurtle.singer.panner.pan.value).toBe(-1);
        });
    });

    describe("setSynthVolume", () => {
        it("should set volume for default voice", () => {
            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, DEFAULTVOICE, 70);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(loadSynthSpy).not.toHaveBeenCalled();
            expect(
                targetTurtle.singer.instrumentNames.filter(name => name === DEFAULTVOICE)
            ).toHaveLength(1);
        });

        it("matches DEFAULTVOICE via its translated string form", () => {
            global._ = jest.fn(msg => (msg === DEFAULTVOICE ? "translated-default" : msg));

            Singer.VolumeActions.setSynthVolume("translated-default", 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("matches DEFAULTVOICE via the raw identifier even when its translation differs", () => {
            global._ = jest.fn(msg => (msg === DEFAULTVOICE ? "some-other-translation" : msg));

            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should set volume for custom synth", () => {
            Singer.VolumeActions.setSynthVolume("custom", 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume.custom).toContain(70);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "custom", 70);
        });

        it("matches custom via its translated string form", () => {
            global._ = jest.fn(msg => (msg === "custom" ? "translated-custom" : msg));

            Singer.VolumeActions.setSynthVolume("translated-custom", 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume.custom).toContain(70);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("matches custom via the raw identifier even when its translation differs", () => {
            global._ = jest.fn(msg => (msg === "custom" ? "some-other-translation" : msg));

            Singer.VolumeActions.setSynthVolume("custom", 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume.custom).toContain(70);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should identify and set volume for voice type from VOICENAMES", () => {
            Singer.VolumeActions.setSynthVolume("Piano", 70, 0, "testBlock");
            expect(targetTurtle.singer.synthVolume.piano).toContain(70);

            Singer.VolumeActions.setSynthVolume("violin", 60, 0, "testBlock");
            expect(targetTurtle.singer.synthVolume.violin).toContain(60);
        });

        it("should identify and set volume for drum type from DRUMNAMES", () => {
            Singer.VolumeActions.setSynthVolume("Kick", 70, 0, "testBlock");
            expect(targetTurtle.singer.synthVolume.kick).toContain(70);

            Singer.VolumeActions.setSynthVolume("snare", 60, 0, "testBlock");
            expect(targetTurtle.singer.synthVolume.snare).toContain(60);
        });

        it("matches drum names containing hyphens via the display-name comparison", () => {
            DRUMNAMES.HiHat = ["hi-hat", "hihat"];
            try {
                Singer.VolumeActions.setSynthVolume("hi hat", 70, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume.hihat).toContain(70);
                expect(activity.errorMsg).not.toHaveBeenCalled();
            } finally {
                delete DRUMNAMES.HiHat;
            }
        });

        it("matches drum names containing hyphens via the internal-name comparison", () => {
            DRUMNAMES.Test2 = ["testdrum", "test-drum"];
            try {
                Singer.VolumeActions.setSynthVolume("test drum", 70, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume["test drum"]).toContain(70);
                expect(activity.errorMsg).not.toHaveBeenCalled();
            } finally {
                delete DRUMNAMES.Test2;
            }
        });

        it("matches drum names case-insensitively and with hyphens, spaces, or padding", () => {
            DRUMNAMES.HiHat = ["hi-hat", "hihat"];
            DRUMNAMES.BassDrum = ["bass drum", "bass-drum"];
            DRUMNAMES.Taiko = ["taiko", "japanese drum"];
            try {
                Singer.VolumeActions.setSynthVolume("Hi Hat", 75, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume.hihat).toContain(75);

                Singer.VolumeActions.setSynthVolume("hi-hat", 80, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume.hihat).toContain(80);

                Singer.VolumeActions.setSynthVolume("Bass Drum", 65, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume["bass-drum"]).toContain(65);

                Singer.VolumeActions.setSynthVolume("bass-drum", 70, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume["bass-drum"]).toContain(70);

                Singer.VolumeActions.setSynthVolume(" JAPANESE-DRUM ", 60, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume["japanese drum"]).toContain(60);

                expect(activity.errorMsg).not.toHaveBeenCalled();
            } finally {
                delete DRUMNAMES.HiHat;
                delete DRUMNAMES.BassDrum;
                delete DRUMNAMES.Taiko;
            }
        });

        it("treats whitespace-only synth input as unknown and defaults to DEFAULTVOICE", () => {
            Singer.VolumeActions.setSynthVolume("   ", 70, 0, "testBlock");

            expect(activity.errorMsg).toHaveBeenCalledWith("Synth not found:    ");
            expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
        });

        it("does not re-scan VOICENAMES when synth is already resolved", () => {
            VOICENAMES.ShouldNotMatch = [DEFAULTVOICE, "wrong-synth"];
            try {
                Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
                expect(targetTurtle.singer.synthVolume["wrong-synth"]).toBeUndefined();
            } finally {
                delete VOICENAMES.ShouldNotMatch;
            }
        });

        it("does not re-scan DRUMNAMES when synth is already resolved", () => {
            DRUMNAMES.ShouldNotMatch = [DEFAULTVOICE, "wrong-drum"];
            try {
                Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "testBlock");
                expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
                expect(targetTurtle.singer.synthVolume["wrong-drum"]).toBeUndefined();
            } finally {
                delete DRUMNAMES.ShouldNotMatch;
            }
        });

        it("should handle invalid synth name", () => {
            Singer.VolumeActions.setSynthVolume("invalidSynth", 70, 0, "testBlock");
            expect(activity.errorMsg).toHaveBeenCalledWith("Synth not found: invalidSynth");
            expect(targetTurtle.singer.synthVolume[DEFAULTVOICE]).toContain(70);
        });

        it("treats $-replacement tokens in invalid synth names as literal text", () => {
            Singer.VolumeActions.setSynthVolume("bad$&$$$1", 70, 0, "testBlock");
            expect(activity.errorMsg).toHaveBeenCalledWith("Synth not found: bad$&$$$1");
        });

        it("loads a synth the turtle doesn't have yet", () => {
            Singer.VolumeActions.setSynthVolume("violin", 70, 0, "testBlock");

            expect(loadSynthSpy).toHaveBeenCalledWith(0, "violin");
        });

        it("does not reload a synth the turtle already has", () => {
            targetTurtle.singer.instrumentNames = ["default"];

            Singer.VolumeActions.setSynthVolume("piano", 70, 0, "testBlock");

            expect(loadSynthSpy).not.toHaveBeenCalled();
            expect(targetTurtle.singer.synthVolume.piano).toContain(70);
        });

        it("does not make the volume target the current instrument", () => {
            targetTurtle.singer.instrumentNames = ["default"];

            Singer.VolumeActions.setSynthVolume("violin", 70, 0, "testBlock");
            Singer.VolumeActions.setSynthVolume("Kick", 50, 0, "testBlock");

            expect(targetTurtle.singer.instrumentNames).toEqual(["default"]);
        });

        it("leaves the instrument set by an enclosing set instrument on top", () => {
            targetTurtle.singer.instrumentNames = ["default", "piano"];

            Singer.VolumeActions.setSynthVolume("violin", 70, 0, "testBlock");

            expect(last(targetTurtle.singer.instrumentNames)).toBe("piano");
        });

        it("should initialize synthVolume and crescendoInitialVolume when undefined", () => {
            delete targetTurtle.singer.synthVolume.violin;
            delete targetTurtle.singer.crescendoInitialVolume.violin;

            Singer.VolumeActions.setSynthVolume("violin", 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume.violin).toEqual([DEFAULTVOLUME, 70]);
            expect(targetTurtle.singer.crescendoInitialVolume.violin).toEqual([DEFAULTVOLUME]);
        });

        it("initializes synthVolume for a voice already in instrumentNames without an entry", () => {
            // "set default instrument" adds the voice to instrumentNames but
            // never creates a synthVolume entry, so the includes() check is
            // true while synthVolume[synth] is still undefined.
            targetTurtle.singer.instrumentNames = ["default", "violin"];
            delete targetTurtle.singer.synthVolume.violin;
            delete targetTurtle.singer.crescendoInitialVolume.violin;

            expect(() =>
                Singer.VolumeActions.setSynthVolume("violin", 70, 0, "testBlock")
            ).not.toThrow();

            expect(targetTurtle.singer.synthVolume.violin).toEqual([DEFAULTVOLUME, 70]);
            expect(targetTurtle.singer.instrumentNames).toEqual(["default", "violin"]);
        });

        it("does not reset an already-tracked synth volume when the instrument is newly added", () => {
            targetTurtle.singer.instrumentNames = ["default"];
            targetTurtle.singer.synthVolume.violin = [99];

            Singer.VolumeActions.setSynthVolume("violin", 70, 0, "testBlock");

            expect(targetTurtle.singer.synthVolume.violin).toEqual([99, 70]);
        });

        it("should not call setSynthVolume when suppressOutput is true", () => {
            targetTurtle.singer.suppressOutput = true;

            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "testBlock");

            expect(synthVolumeSpy).not.toHaveBeenCalled();
        });

        it("should clamp synth volume between 0 and 100", () => {
            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 150, 0, "testBlock");
            expect(last(targetTurtle.singer.synthVolume[DEFAULTVOICE])).toBe(100);

            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, -20, 0, "testBlock");
            expect(last(targetTurtle.singer.synthVolume[DEFAULTVOICE])).toBe(0);
        });

        it("should trigger tone when firstConnection and lastConnection are null", () => {
            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, null);

            jest.advanceTimersByTime(250);

            expect(triggerSpy).toHaveBeenCalledWith(
                0,
                "G4",
                1 / 4,
                DEFAULTVOICE,
                null,
                null,
                false
            );
        });

        it("should trigger tone with resolved synth when firstConnection and lastConnection are null", () => {
            Singer.VolumeActions.setSynthVolume("Piano", 70, 0, null);

            jest.advanceTimersByTime(250);

            expect(triggerSpy).toHaveBeenCalledWith(0, "G4", 1 / 4, "piano", null, null, false);
        });

        it("should trigger tone for target turtle when turtle index is non-zero", () => {
            Singer.VolumeActions.setSynthVolume("Piano", 70, 2, null);

            jest.advanceTimersByTime(250);

            expect(triggerSpy).toHaveBeenCalledWith(2, "G4", 1 / 4, "piano", null, null, false);
        });

        it("should not trigger tone when connections exist", () => {
            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "testBlock");

            jest.advanceTimersByTime(250);

            expect(triggerSpy).not.toHaveBeenCalled();
        });

        it("does not trigger tone when only the first connection is non-null", () => {
            activity.logo.blockList.mixedBlock = { connections: [5, null] };

            Singer.VolumeActions.setSynthVolume(DEFAULTVOICE, 70, 0, "mixedBlock");

            jest.advanceTimersByTime(250);

            expect(triggerSpy).not.toHaveBeenCalled();
        });
    });

    describe("getter methods", () => {
        it("should get master volume correctly", () => {
            Singer.masterVolume = [60];

            expect(Singer.VolumeActions.masterVolume).toBe(60);
        });

        it("should get synth volume correctly when synth exists", () => {
            targetTurtle.singer.synthVolume.piano = [50, 70];

            expect(Singer.VolumeActions.getSynthVolume("piano", 0)).toBe(70);
        });

        it("should resolve display names before getting synth volume", () => {
            targetTurtle.singer.synthVolume.piano = [50, 70];
            targetTurtle.singer.synthVolume.Piano = [50, 60];

            expect(Singer.VolumeActions.getSynthVolume("Piano", 0)).toBe(70);
        });

        it("should resolve drum display and technical names with case, hyphens, and whitespace", () => {
            targetTurtle.singer.synthVolume["bass-drum"] = [50, 85];
            targetTurtle.singer.synthVolume["japanese drum"] = [50, 60];
            DRUMNAMES.BassDrum = ["bass drum", "bass-drum"];
            DRUMNAMES.Taiko = ["taiko", "japanese drum"];
            try {
                expect(Singer.VolumeActions.getSynthVolume("Bass Drum", 0)).toBe(85);
                expect(Singer.VolumeActions.getSynthVolume("bass-drum", 0)).toBe(85);
                expect(Singer.VolumeActions.getSynthVolume(" JAPANESE-DRUM ", 0)).toBe(60);
            } finally {
                delete DRUMNAMES.BassDrum;
                delete DRUMNAMES.Taiko;
            }
        });

        it("should get synth volume for a stored custom sample key", () => {
            targetTurtle.singer.synthVolume.customsample_bell = [50, 70];

            expect(Singer.VolumeActions.getSynthVolume("customsample_bell", 0)).toBe(70);
        });

        it("should return 50 for empty, whitespace-only, or non-string synth names", () => {
            expect(Singer.VolumeActions.getSynthVolume("", 0)).toBe(50);
            expect(Singer.VolumeActions.getSynthVolume("   ", 0)).toBe(50);
            expect(Singer.VolumeActions.getSynthVolume(null, 0)).toBe(50);
            expect(Singer.VolumeActions.getSynthVolume(42, 0)).toBe(50);
        });

        it("should return 50 when getting volume for non-existent synth", () => {
            expect(Singer.VolumeActions.getSynthVolume("nonExistentSynth", 0)).toBe(50);
        });

        it("should return 50 for inherited object properties like toString", () => {
            expect(Singer.VolumeActions.getSynthVolume("toString", 0)).toBe(50);
        });
    });

    describe("edge cases and combinations", () => {
        it("should handle case where synthVolume is undefined", () => {
            delete targetTurtle.singer.synthVolume.default;

            Singer.VolumeActions.setRelativeVolume(20, 0, 1);

            expect(targetTurtle.singer.synthVolume.piano).toBeDefined();
        });

        it("should handle empty crescendoInitialVolume", () => {
            targetTurtle.singer.crescendoInitialVolume = {};

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);

            expect(targetTurtle.singer.crescendoInitialVolume.default).toBeDefined();
            expect(targetTurtle.singer.crescendoInitialVolume.piano).toBeDefined();
        });

        it("should handle null mouse", () => {
            Mouse.getMouseFromTurtle.mockReturnValue(null);

            Singer.VolumeActions.doCrescendo("crescendo", 10, 0);

            expect(activity.logo.setTurtleListener).toHaveBeenCalled();
        });
    });

    describe("a drum first played inside a volume clamp", () => {
        let playKick;

        beforeEach(() => {
            setupDrumActions(activity);
            Object.assign(targetTurtle.singer, {
                synthVolume: { default: [50] },
                crescendoInitialVolume: { default: [50] },
                drumStyle: [],
                inNoteBlock: [],
                noteDrums: {}
            });
            // note 1/4 { kick drum }, without the processNote call
            playKick = blk => {
                targetTurtle.singer.inNoteBlock.push(blk);
                targetTurtle.singer.noteDrums[blk] = [];
                Singer.DrumActions.playDrum("kick", 0, blk);
                targetTurtle.singer.inNoteBlock.pop();
            };
        });

        it("is restored when a decrescendo ends, like the synths that were already there", () => {
            Singer.VolumeActions.doCrescendo("decrescendo", 10, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            playKick(10);

            // simulate processNote fading every synth during the clamp
            targetTurtle.singer.synthVolume.default[1] = 10;
            targetTurtle.singer.synthVolume.kick[targetTurtle.singer.synthVolume.kick.length - 1] =
                10;
            synthVolumeSpy.mockClear();

            listener();

            expect(targetTurtle.singer.synthVolume.default).toEqual([50]);
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "default", 50);
            expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "kick", 50);
            expect(targetTurtle.singer.volumeClamps).toEqual([]);
        });

        it("is made equally quiet by set relative volume on every pass and restored after", () => {
            const heard = [];
            for (let pass = 0; pass < 2; pass++) {
                Singer.VolumeActions.setRelativeVolume(-50, 0, 1);
                const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
                synthVolumeSpy.mockClear();
                playKick(10 + pass);
                heard.push(last(targetTurtle.singer.synthVolume.kick));
                if (pass === 0) {
                    expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "kick", 25);
                }
                listener();
                expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
                expect(targetTurtle.singer.synthVolume.default).toEqual([50]);
            }

            expect(heard).toEqual([25, 25]);
            expect(synthVolumeSpy).toHaveBeenLastCalledWith(activity.logo, 0, "kick", 50);
        });

        it("gets an entry for each nested clamp and unwinds with them", () => {
            Singer.VolumeActions.setRelativeVolume(-50, 0, 1);
            const outerListener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 2);
            const innerListener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            playKick(10);

            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 25, 25]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50, 25]);

            innerListener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 25]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);
            outerListener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.synthVolume.default).toEqual([50]);
        });

        it("keeps crescendoInitialVolume aligned for a single crescendo clamp", () => {
            Singer.VolumeActions.doCrescendo("crescendo", 20, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            playKick(10);

            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50, 50]);

            listener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);
        });

        it("does not add a crescendoInitialVolume entry for a relative-volume clamp", () => {
            Singer.VolumeActions.setRelativeVolume(-50, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            playKick(10);

            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 25]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);

            listener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);
        });

        it("unwinds crescendoInitialVolume cleanly across nested crescendo clamps", () => {
            Singer.VolumeActions.doCrescendo("crescendo", 10, 0, 1);
            const outerListener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            Singer.VolumeActions.doCrescendo("crescendo", 20, 0, 2);
            const innerListener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            playKick(10);

            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 50, 50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50, 50, 50]);

            innerListener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50, 50]);
            outerListener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);
        });

        it("initializes both stacks with a single entry outside any clamps", () => {
            playKick(10);

            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume.kick).toEqual([50]);
        });

        it.each([
            [-150, 0],
            [150, 100]
        ])(
            "keeps a drum first played inside set relative volume %i between 0 and 100",
            (change, level) => {
                Singer.VolumeActions.setRelativeVolume(change, 0, 1);
                const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
                synthVolumeSpy.mockClear();
                playKick(10);

                expect(targetTurtle.singer.synthVolume.kick).toEqual([50, level]);
                expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "kick", level);

                listener();
                expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
                expect(synthVolumeSpy).toHaveBeenLastCalledWith(activity.logo, 0, "kick", 50);
            }
        );

        it("is handled the same when the drum block is on its own, not inside a Note", () => {
            const savedProcessNote = Singer.processNote;
            Singer.processNote = jest.fn();
            activity.logo.clearNoteParams = jest.fn((tur, blk, drums) => {
                tur.singer.noteDrums[blk] = drums;
            });
            try {
                Singer.VolumeActions.setRelativeVolume(-50, 0, 1);
                const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
                synthVolumeSpy.mockClear();
                // A kick drum block straight inside the clamp, which plays as a quarter note.
                Singer.DrumActions.playDrum("kick", 0, 10);

                expect(Singer.processNote).toHaveBeenCalled();
                expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 25]);
                expect(synthVolumeSpy).toHaveBeenCalledWith(activity.logo, 0, "kick", 25);

                listener();
                expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
                expect(synthVolumeSpy).toHaveBeenLastCalledWith(activity.logo, 0, "kick", 50);
            } finally {
                Singer.processNote = savedProcessNote;
                delete activity.logo.clearNoteParams;
            }
        });

        it("leaves a drum heard before the clamp, and drums never played, as they were", () => {
            playKick(9);
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);

            Singer.VolumeActions.setRelativeVolume(-50, 0, 1);
            const listener = activity.logo.setTurtleListener.mock.calls.pop()[2];
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 25]);
            playKick(10);
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50, 25]);

            listener();
            expect(targetTurtle.singer.synthVolume.kick).toEqual([50]);
            expect(targetTurtle.singer.synthVolume.default).toEqual([50]);
            expect(targetTurtle.singer.synthVolume.snare).toBeUndefined();
        });
    });
});
