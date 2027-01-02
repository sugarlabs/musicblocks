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

const setupDrumActions = require("../DrumActions");
const setupVolumeActions = require("../VolumeActions");

describe("setupDrumActions", () => {
    let activity;
    let turtle;
    let targetTurtle;

    beforeAll(() => {
        global.Singer = {
            DrumActions: {},
            processNote: jest.fn()
        };
        global.DEFAULTDRUM = "defaultDrum";
        global.DRUMNAMES = {
            drum1: ["d1", "drum1"],
            drum2: ["d2", "drum2"],
            snaredrum: ["snare drum", "snare drum"],
            kickdrum: ["kick drum", "kick drum"],
            floortom: ["floor tom", "floor tom"]
        };
        global.NOISENAMES = {
            noise1: ["n1", "noise1"],
            noise2: ["n2", "noise2"],
            noiseWhite: ["white noise", "noise1"]
        };
        global.DEFAULTVOLUME = 100;
        global.last = jest.fn(array => array[array.length - 1]);
        global._ = jest.fn(msg => msg);
        global.MusicBlocks = {
            isRun: false
        };
        global.Mouse = {
            getMouseFromTurtle: jest.fn()
        };
    });

    beforeEach(() => {
        activity = {
            turtles: {
                ithTurtle: jest.fn()
            },
            blocks: {
                blockList: { 1: {} }
            },
            logo: {
                setDispatchBlock: jest.fn(),
                setTurtleListener: jest.fn(),
                clearNoteParams: jest.fn(),
                inRhythmRuler: false,
                rhythmRuler: { Drums: [], Rulers: [] },
                _currentDrumBlock: null
            },
            errorMsg: jest.fn()
        };

        targetTurtle = {
            singer: {
                drumStyle: [],
                inNoteBlock: [],
                noteDrums: {},
                synthVolume: {},
                crescendoInitialVolume: {},
                volumeClamps: [],
                noteBeatValues: {},
                beatFactor: 1,
                pushedNote: false,
                pitchDrumTable: {}
            }
        };

        activity.turtles.ithTurtle.mockReturnValue(targetTurtle);
        global.MusicBlocks.isRun = false;
        global.Mouse.getMouseFromTurtle.mockReturnValue(null);
        setupDrumActions(activity);
        setupVolumeActions(activity);
    });

    describe("GetDrumname", () => {
        it("should return the correct drum name when given nickname", () => {
            const result = Singer.DrumActions.GetDrumname("d1");
            expect(result).toBe("drum1");
        });

        it("should return the default drum for unknown drums", () => {
            const result = Singer.DrumActions.GetDrumname("unknown");
            expect(result).toBe(DEFAULTDRUM);
        });

        it("should return http URLs directly", () => {
            const httpDrum = "https://example.com/drum.wav";
            const result = Singer.DrumActions.GetDrumname(httpDrum);
            expect(result).toBe(httpDrum);
        });

        it("should handle direct drum names", () => {
            const result = Singer.DrumActions.GetDrumname("drum1");
            expect(result).toBe("drum1");
        });

        it("resolves drum names case-insensitively, with trimmed whitespace, or omitted spaces", () => {
            expect(Singer.DrumActions.GetDrumname("  Snare Drum  ")).toBe("snare drum");
            expect(Singer.DrumActions.GetDrumname("KICK DRUM")).toBe("kick drum");
            expect(Singer.DrumActions.GetDrumname("snaredrum")).toBe("snare drum");
            expect(Singer.DrumActions.GetDrumname("KICKDRUM")).toBe("kick drum");
            expect(Singer.DrumActions.GetDrumname(null)).toBe(global.DEFAULTDRUM);
        });

        it("resolves canonical and legacy floor tom drum names", () => {
            expect(Singer.DrumActions.GetDrumname("floor tom")).toBe("floor tom");
            expect(Singer.DrumActions.GetDrumname("floor tom tom")).toBe("floor tom");
            expect(Singer.DrumActions.GetDrumname("  Floor Tom Tom  ")).toBe("floor tom");
            expect(Singer.DrumActions.GetDrumname("floortomtom")).toBe("floor tom");
        });
    });

    describe("playDrum", () => {
        it("should play a standalone drum sound", () => {
            if (!targetTurtle.singer.noteDrums[1]) targetTurtle.singer.noteDrums[1] = [];
            Singer.DrumActions.playDrum("d1", 0, 1);
            expect(Singer.processNote).toHaveBeenCalledWith(
                activity,
                expect.any(Number),
                false,
                expect.anything(),
                0,
                expect.any(Function)
            );
            expect(activity.logo.clearNoteParams).toHaveBeenCalledWith(targetTurtle, 1, []);
            expect(targetTurtle.singer.inNoteBlock).toContain(1);
            expect(targetTurtle.singer.noteDrums[1]).toContain("drum1");
            expect(targetTurtle.singer.pushedNote).toBe(true);
        });

        it("should add a drum to an existing note block", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            Singer.DrumActions.playDrum("d1", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("drum1");
        });

        it("should use the drum style if one is set", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.drumStyle.push("drum2");

            Singer.DrumActions.playDrum("d1", 0, 1);

            expect(targetTurtle.singer.noteDrums[2]).toContain("drum2");
            expect(targetTurtle.singer.noteDrums[2]).not.toContain("drum1");
        });

        it("should initialize synthVolume if not defined", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.synthVolume = {};

            Singer.DrumActions.playDrum("d1", 0, 1);

            expect(targetTurtle.singer.synthVolume["drum1"]).toEqual([DEFAULTVOLUME]);
            expect(targetTurtle.singer.crescendoInitialVolume["drum1"]).toEqual([DEFAULTVOLUME]);
        });

        it("should not overwrite existing synthVolume and crescendoInitialVolume", () => {
            targetTurtle.singer.inNoteBlock.push(5);
            targetTurtle.singer.noteDrums[5] = [];
            targetTurtle.singer.synthVolume = { drum1: [30] };
            targetTurtle.singer.crescendoInitialVolume = { drum1: [40] };
            Singer.DrumActions.playDrum("d1", 0, 5);
            expect(targetTurtle.singer.synthVolume["drum1"]).toEqual([30]);
            expect(targetTurtle.singer.crescendoInitialVolume["drum1"]).toEqual([40]);
        });

        it("should remove the block from inNoteBlock when the callback is invoked", () => {
            if (!targetTurtle.singer.noteDrums[2]) targetTurtle.singer.noteDrums[2] = [];
            Singer.DrumActions.playDrum("d1", 0, 2);
            expect(targetTurtle.singer.inNoteBlock).toContain(2);
            const callback = Singer.processNote.mock.calls[0][5];
            callback();
            expect(targetTurtle.singer.inNoteBlock).not.toContain(2);
        });
    });

    const actionConfigs = [
        ["setDrum", "setdrum", true],
        ["mapPitchToDrum", "mapdrum", false]
    ];
    describe.each(actionConfigs)("%s", (actionName, listenerPrefix, resetPitchDrumTable) => {
        const listenerPattern = blk =>
            new RegExp(
                `^_${listenerPrefix}_0_${blk !== undefined && blk !== null ? blk : "none"}_\\d+$`
            );

        beforeEach(() => {
            targetTurtle.singer.drumStyle = [];
            targetTurtle.singer.pitchDrumTable = {};
            activity.logo.setDispatchBlock.mockClear();
            activity.logo.setTurtleListener.mockClear();
            global.MusicBlocks.isRun = false;
            global.Mouse.getMouseFromTurtle.mockReturnValue(null);
        });

        it("sets drum style and listener", () => {
            Singer.DrumActions[actionName]("d1", 0, 1);
            expect(targetTurtle.singer.drumStyle).toContain("drum1");
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                1,
                0,
                expect.stringMatching(listenerPattern(1))
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.stringMatching(listenerPattern(1)),
                expect.any(Function)
            );
        });

        it("handles MusicBlocks.isRun case", () => {
            const mockMouse = { MB: { listeners: [] } };
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle.mockReturnValue(mockMouse);
            Singer.DrumActions[actionName]("d1", 0);
            expect(targetTurtle.singer.drumStyle).toContain("drum1");
            expect(mockMouse.MB.listeners).toEqual([
                expect.stringMatching(listenerPattern(undefined))
            ]);
        });

        it("handles direct drum name input", () => {
            Singer.DrumActions[actionName]("drum2", 0, 1);
            expect(targetTurtle.singer.drumStyle).toContain("drum2");
        });

        it("resolves drum name case-insensitively, with trimmed whitespace, or omitted spaces", () => {
            Singer.DrumActions[actionName]("  Snare Drum  ", 0, 1);
            expect(targetTurtle.singer.drumStyle).toContain("snare drum");

            Singer.DrumActions[actionName]("snaredrum", 0, 1);
            expect(targetTurtle.singer.drumStyle).toContain("snare drum");

            Singer.DrumActions[actionName]("kickdrum", 0, 1);
            expect(targetTurtle.singer.drumStyle).toContain("kick drum");
        });

        it("uses default drum for unknown drum name", () => {
            Singer.DrumActions[actionName]("unknownDrum", 0, 1);
            expect(targetTurtle.singer.drumStyle).toContain(DEFAULTDRUM);
        });

        it("handles rhythm ruler", () => {
            activity.logo.inRhythmRuler = true;
            Singer.DrumActions[actionName]("d1", 0, 1);
            expect(activity.logo._currentDrumBlock).toBe(1);
            expect(activity.logo.rhythmRuler.Drums).toContain(1);
            expect(activity.logo.rhythmRuler.Rulers).toEqual([[[], []]]);
        });

        it("does not touch rhythm ruler state when inRhythmRuler is false", () => {
            Singer.DrumActions[actionName]("d1", 0, 1);
            expect(activity.logo._currentDrumBlock).toBeNull();
            expect(activity.logo.rhythmRuler.Drums).toHaveLength(0);
            expect(activity.logo.rhythmRuler.Rulers).toHaveLength(0);
        });

        it("removes drumStyle on listener", () => {
            Singer.DrumActions[actionName]("d1", 0, 1);
            const listenerFn = activity.logo.setTurtleListener.mock.calls[0][2];
            listenerFn();
            expect(targetTurtle.singer.drumStyle).toHaveLength(0);
            if (resetPitchDrumTable) {
                expect(targetTurtle.singer.pitchDrumTable).toEqual({});
            }
        });

        it("only adds listener when blk undefined and not running", () => {
            Singer.DrumActions[actionName]("d1", 0);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.any(String),
                expect.any(Function)
            );
        });

        it("skips mouse listener when isRun and mouse null", () => {
            global.MusicBlocks.isRun = true;
            global.Mouse.getMouseFromTurtle.mockReturnValue(null);
            Singer.DrumActions[actionName]("d1", 0);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).toHaveBeenCalledWith(expect.any(Object));
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.any(String),
                expect.any(Function)
            );
        });

        it("does not dispatch when blk is defined but not in blockList", () => {
            Singer.DrumActions[actionName]("d1", 0, 999);
            expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
            expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                expect.stringMatching(listenerPattern(999)),
                expect.any(Function)
            );
        });

        it("does not throw and skips the mouse listener when MusicBlocks is undefined", () => {
            const originalMusicBlocks = global.MusicBlocks;
            delete global.MusicBlocks;
            try {
                expect(() => Singer.DrumActions[actionName]("d1", 0)).not.toThrow();
                expect(activity.logo.setDispatchBlock).not.toHaveBeenCalled();
                expect(global.Mouse.getMouseFromTurtle).not.toHaveBeenCalled();
                expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                    0,
                    expect.stringMatching(listenerPattern(undefined)),
                    expect.any(Function)
                );
            } finally {
                global.MusicBlocks = originalMusicBlocks;
            }
        });

        it("gives nested/recursive clamps unique listener names and cleans up idempotently", () => {
            targetTurtle.listeners = {};
            const stageListeners = {};
            activity.logo.stage = {
                addEventListener: jest.fn((name, fn) => {
                    stageListeners[name] = fn;
                }),
                removeEventListener: jest.fn(name => {
                    delete stageListeners[name];
                })
            };
            activity.logo.setTurtleListener = jest.fn((_turtle, name, fn) => {
                if (name in targetTurtle.listeners) {
                    activity.logo.stage.removeEventListener(
                        name,
                        targetTurtle.listeners[name],
                        false
                    );
                }
                targetTurtle.listeners[name] = fn;
                activity.logo.stage.addEventListener(name, fn, false);
            });

            Singer.DrumActions[actionName]("d1", 0, 1);
            Singer.DrumActions[actionName]("d2", 0, 1);

            const names = activity.logo.setTurtleListener.mock.calls.map(call => call[1]);
            expect(names[0]).not.toBe(names[1]);
            expect(Object.keys(targetTurtle.listeners)).toEqual(names);
            expect(targetTurtle.singer.drumStyle).toEqual(["drum1", "drum2"]);

            // Trigger inner exit twice to verify idempotency and cleanup, then outer exit.
            stageListeners[names[1]]();
            expect(targetTurtle.singer.drumStyle).toEqual(["drum1"]);
            expect(targetTurtle.listeners[names[1]]).toBeUndefined();
            expect(activity.logo.stage.removeEventListener).toHaveBeenCalledWith(
                names[1],
                expect.any(Function),
                false
            );

            activity.logo.setTurtleListener.mock.calls[1][2]();
            expect(targetTurtle.singer.drumStyle).toEqual(["drum1"]);

            stageListeners[names[0]]();
            expect(targetTurtle.singer.drumStyle).toEqual([]);
            expect(targetTurtle.listeners).toEqual({});
        });

        it("uses activity.logo.constructListenerName when available", () => {
            activity.logo.constructListenerName = jest.fn(
                (prefix, blk, turIdx) => `_custom_${prefix}_${turIdx}_${blk}`
            );
            Singer.DrumActions[actionName]("d1", 0, 1);
            expect(activity.logo.constructListenerName).toHaveBeenCalledWith(listenerPrefix, 1, 0);
            expect(activity.logo.setDispatchBlock).toHaveBeenCalledWith(
                1,
                0,
                `_custom_${listenerPrefix}_0_1`
            );
            expect(activity.logo.setTurtleListener).toHaveBeenCalledWith(
                0,
                `_custom_${listenerPrefix}_0_1`,
                expect.any(Function)
            );
        });
    });

    describe("mapPitchToDrum with a drum played from a URL", () => {
        beforeEach(() => {
            targetTurtle.singer.drumStyle = [];
        });

        it("keeps the URL, like Play Drum does", () => {
            const url = "https://example.com/clap.wav";
            Singer.DrumActions.mapPitchToDrum(url, 0, 1);

            expect(targetTurtle.singer.drumStyle).toEqual([url]);
            expect(Singer.DrumActions.GetDrumname(url)).toBe(url);
        });

        it("still uses the default drum for a name that is not a drum or a URL", () => {
            Singer.DrumActions.mapPitchToDrum("clap.wav", 0, 1);
            Singer.DrumActions.mapPitchToDrum(42, 0, 1);

            expect(targetTurtle.singer.drumStyle).toEqual(["defaultDrum", "defaultDrum"]);
        });
    });

    describe("setDrum with a drum played from a URL", () => {
        beforeEach(() => {
            targetTurtle.singer.drumStyle = [];
        });

        it("keeps the URL, like Play Drum does", () => {
            const url = "https://example.com/clap.wav";
            Singer.DrumActions.setDrum(url, 0, 1);

            expect(targetTurtle.singer.drumStyle).toEqual([url]);
            expect(Singer.DrumActions.GetDrumname(url)).toBe(url);
        });

        it("still uses the default drum for a name that is not a drum or a URL", () => {
            Singer.DrumActions.setDrum("clap.wav", 0, 1);
            Singer.DrumActions.setDrum(42, 0, 1);

            expect(targetTurtle.singer.drumStyle).toEqual(["defaultDrum", "defaultDrum"]);
        });
    });

    describe("setDrum: pitchDrumTable scoping (issue #8199)", () => {
        beforeEach(() => {
            targetTurtle.singer.drumStyle = [];
            activity.logo.setTurtleListener.mockClear();
        });

        it("preserves a pre-existing mapping (e.g. from Map Pitch to Drum) across an unrelated Set Drum block", () => {
            targetTurtle.singer.pitchDrumTable = { C4: "drum2" };

            Singer.DrumActions.setDrum("d1", 0, 1);
            const closeListener = activity.logo.setTurtleListener.mock.calls[0][2];
            closeListener();

            expect(targetTurtle.singer.pitchDrumTable).toEqual({ C4: "drum2" });
        });

        it("still discards entries the clamp itself added, once it closes", () => {
            targetTurtle.singer.pitchDrumTable = { C4: "drum2" };

            Singer.DrumActions.setDrum("d1", 0, 1);
            // A note played inside the clamp records itself into pitchDrumTable,
            // exactly as js/turtle-singer.js:1150-1153 does for a real pitch.
            targetTurtle.singer.pitchDrumTable.D4 = "drum1";

            const closeListener = activity.logo.setTurtleListener.mock.calls[0][2];
            closeListener();

            // D4 (added inside the clamp) is gone; C4 (pre-existing) survives.
            expect(targetTurtle.singer.pitchDrumTable).toEqual({ C4: "drum2" });
        });

        it("restores a pre-existing mapping's original drum if the clamp overwrote it", () => {
            targetTurtle.singer.pitchDrumTable = { C4: "drum2" };

            Singer.DrumActions.setDrum("d1", 0, 1);
            // The same pitch (C4) is played again inside this clamp, overwriting
            // the earlier mapping for the duration of the clamp.
            targetTurtle.singer.pitchDrumTable.C4 = "drum1";

            const closeListener = activity.logo.setTurtleListener.mock.calls[0][2];
            closeListener();

            expect(targetTurtle.singer.pitchDrumTable).toEqual({ C4: "drum2" });
        });

        it("nested Set Drum blocks each discard only what they themselves added", () => {
            targetTurtle.singer.pitchDrumTable = { preexisting: "drum2" };

            Singer.DrumActions.setDrum("d1", 0, 1); // outer clamp opens
            const outerClose = activity.logo.setTurtleListener.mock.calls[0][2];
            targetTurtle.singer.pitchDrumTable.fromOuter = "drum1";

            activity.logo.setTurtleListener.mockClear();
            Singer.DrumActions.setDrum("d2", 0, 1); // inner clamp opens
            const innerClose = activity.logo.setTurtleListener.mock.calls[0][2];
            targetTurtle.singer.pitchDrumTable.fromInner = "drum2";

            innerClose();
            expect(targetTurtle.singer.pitchDrumTable).toEqual({
                preexisting: "drum2",
                fromOuter: "drum1"
            });

            outerClose();
            expect(targetTurtle.singer.pitchDrumTable).toEqual({ preexisting: "drum2" });
        });

        it("recursive Set Drum clamps dispatched by name do not overwrite each other's pitchDrumTable snapshot", () => {
            targetTurtle.listeners = {};
            const stageListeners = {};
            activity.logo.stage = {
                addEventListener: jest.fn((name, fn) => {
                    stageListeners[name] = fn;
                }),
                removeEventListener: jest.fn(name => {
                    delete stageListeners[name];
                }),
                dispatchEvent: jest.fn(name => stageListeners[name]?.())
            };
            activity.logo.setTurtleListener = jest.fn((_turtle, name, fn) => {
                if (name in targetTurtle.listeners) {
                    activity.logo.stage.removeEventListener(
                        name,
                        targetTurtle.listeners[name],
                        false
                    );
                }
                targetTurtle.listeners[name] = fn;
                activity.logo.stage.addEventListener(name, fn, false);
            });

            targetTurtle.singer.pitchDrumTable = { preexisting: "drum2" };

            Singer.DrumActions.setDrum("d1", 0, 1);
            const outerSignal = activity.logo.setDispatchBlock.mock.calls[0][2];
            targetTurtle.singer.pitchDrumTable.fromOuter = "drum1";

            Singer.DrumActions.setDrum("d2", 0, 1);
            const innerSignal = activity.logo.setDispatchBlock.mock.calls[1][2];
            targetTurtle.singer.pitchDrumTable.fromInner = "drum2";

            activity.logo.stage.dispatchEvent(innerSignal);
            expect(targetTurtle.singer.pitchDrumTable).toEqual({
                preexisting: "drum2",
                fromOuter: "drum1"
            });

            activity.logo.stage.dispatchEvent(outerSignal);
            expect(targetTurtle.singer.pitchDrumTable).toEqual({ preexisting: "drum2" });
            expect(targetTurtle.listeners).toEqual({});
        });
    });

    describe("playNoise", () => {
        it("should play noise in a note block", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.noteBeatValues[2] = [];
            Singer.DrumActions.playNoise("n1", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("noise1");
            expect(targetTurtle.singer.noteBeatValues[2]).toContain(1);
            expect(targetTurtle.singer.pushedNote).toBe(true);
        });

        it("should throw an error for standalone noise block", () => {
            Singer.DrumActions.playNoise("n1", 0, 1);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Noise Block: Did you mean to use a Note block?",
                1
            );
        });

        it("should handle direct noise name input", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.noteBeatValues[2] = [];

            Singer.DrumActions.playNoise("noise2", 0, 1);

            expect(targetTurtle.singer.noteDrums[2]).toContain("noise2");
        });

        it("should initialize synthVolume if not defined", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.noteBeatValues[2] = [];
            targetTurtle.singer.synthVolume = {};

            Singer.DrumActions.playNoise("n1", 0, 1);

            expect(targetTurtle.singer.synthVolume["noise1"]).toEqual([DEFAULTVOLUME]);
            expect(targetTurtle.singer.crescendoInitialVolume["noise1"]).toEqual([DEFAULTVOLUME]);
        });

        it("guards against unmapped noise names and does not push them into noteDrums", () => {
            targetTurtle.singer.inNoteBlock.push(3);
            targetTurtle.singer.noteDrums[3] = [];
            targetTurtle.singer.noteBeatValues[3] = [];
            Singer.DrumActions.playNoise("foo", 0, 3);
            expect(targetTurtle.singer.noteDrums[3]).not.toContain("foo");
            expect(targetTurtle.singer.noteDrums[3]).toHaveLength(0);
            expect(targetTurtle.singer.pushedNote).toBe(false);
        });

        it("keeps a noise sample loaded from a URL, like Play Drum does", () => {
            const url = "https://example.com/custom-noise.wav";
            targetTurtle.singer.inNoteBlock.push(7);
            targetTurtle.singer.noteDrums[7] = [];
            targetTurtle.singer.noteBeatValues[7] = [];
            Singer.DrumActions.playNoise(url, 0, 7);
            expect(targetTurtle.singer.noteDrums[7]).toEqual([url]);
        });

        it("lowercases only the URL scheme, so the sample still loads", () => {
            targetTurtle.singer.inNoteBlock.push(8);
            targetTurtle.singer.noteDrums[8] = [];
            targetTurtle.singer.noteBeatValues[8] = [];
            Singer.DrumActions.playNoise("HTTPS://example.com/Custom-Noise.wav", 0, 8);
            expect(targetTurtle.singer.noteDrums[8]).toEqual([
                "https://example.com/Custom-Noise.wav"
            ]);
        });

        it("ignores values that only start with http but are not a URL", () => {
            targetTurtle.singer.inNoteBlock.push(9);
            targetTurtle.singer.noteDrums[9] = [];
            targetTurtle.singer.noteBeatValues[9] = [];
            Singer.DrumActions.playNoise("http-invalid", 0, 9);
            expect(targetTurtle.singer.noteDrums[9]).toHaveLength(0);
        });

        it("ignores a URL with no host, such as http://?", () => {
            targetTurtle.singer.inNoteBlock.push(10);
            targetTurtle.singer.noteDrums[10] = [];
            targetTurtle.singer.noteBeatValues[10] = [];
            Singer.DrumActions.playNoise("http://?", 0, 10);
            expect(targetTurtle.singer.noteDrums[10]).toHaveLength(0);
            expect(targetTurtle.singer.pushedNote).toBe(false);
        });

        it("resolves noise names case-insensitively, with trimmed whitespace, or omitted spaces", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.noteBeatValues[2] = [];
            Singer.DrumActions.playNoise("  White  ", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("noise1");

            Singer.DrumActions.playNoise("WHITE NOISE", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("noise1");

            Singer.DrumActions.playNoise("whitenoise", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("noise1");

            Singer.DrumActions.playNoise("  N2  ", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("noise2");
        });

        it("guards against non-string and empty noise inputs", () => {
            targetTurtle.singer.inNoteBlock.push(5);
            targetTurtle.singer.noteDrums[5] = [];
            targetTurtle.singer.noteBeatValues[5] = [];
            Singer.DrumActions.playNoise(null, 0, 5);
            Singer.DrumActions.playNoise(123, 0, 5);
            Singer.DrumActions.playNoise("   ", 0, 5);
            expect(targetTurtle.singer.noteDrums[5]).toHaveLength(0);
        });

        it("should not reinitialize synthVolume if already defined", () => {
            targetTurtle.singer.inNoteBlock.push(4);
            targetTurtle.singer.noteDrums[4] = [];
            targetTurtle.singer.noteBeatValues[4] = [];
            targetTurtle.singer.synthVolume = { noise1: [50] };
            targetTurtle.singer.crescendoInitialVolume = { noise1: [60] };
            Singer.DrumActions.playNoise("n1", 0, 4);
            expect(targetTurtle.singer.synthVolume["noise1"]).toEqual([50]);
            expect(targetTurtle.singer.crescendoInitialVolume["noise1"]).toEqual([60]);
        });

        it("resolves a nickname that does not match the first NOISENAMES entry", () => {
            targetTurtle.singer.inNoteBlock.push(2);
            targetTurtle.singer.noteDrums[2] = [];
            targetTurtle.singer.noteBeatValues[2] = [];
            Singer.DrumActions.playNoise("n2", 0, 1);
            expect(targetTurtle.singer.noteDrums[2]).toContain("noise2");
            expect(targetTurtle.singer.noteDrums[2]).not.toContain("n2");
        });
    });

    describe("playDrum cleanup", () => {
        it("does not remove an unrelated block from inNoteBlock when blk is absent", () => {
            let capturedCallback = null;
            Singer.processNote.mockImplementation((act, beat, flag, blk, tur, cb) => {
                capturedCallback = cb;
            });
            targetTurtle.singer.noteDrums[10] = [];
            Singer.DrumActions.playDrum("d1", 0, 10);

            expect(typeof capturedCallback).toBe("function");
            targetTurtle.singer.inNoteBlock = [99];
            capturedCallback();

            expect(targetTurtle.singer.inNoteBlock).toEqual([99]);
        });
    });
});
