/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Music Blocks Contributors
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

const { EmbeddedGraphicsScheduler } = require("../embedded-graphics-scheduler");
const logoconstants = require("../logoconstants");

Object.assign(global, logoconstants);

const buildPainter = () => ({
    penState: true,
    doPenUp: jest.fn(),
    doPenDown: jest.fn(),
    doSetColor: jest.fn(),
    doSetHue: jest.fn(),
    doSetValue: jest.fn(),
    doSetPenAlpha: jest.fn(),
    doSetTranslucency: jest.fn(),
    doClear: jest.fn(),
    doSetChroma: jest.fn(),
    doSetPensize: jest.fn(),
    doSetFont: jest.fn(),
    doSetXY: jest.fn(),
    doSetHeading: jest.fn(),
    doRight: jest.fn(),
    doForward: jest.fn(),
    doArc: jest.fn(),
    doScrollXY: jest.fn(),
    setControlPoint1: jest.fn(),
    setControlPoint2: jest.fn(),
    doBezier: jest.fn(),
    doStartFill: jest.fn(),
    doEndFill: jest.fn(),
    doStartHollowLine: jest.fn(),
    doEndHollowLine: jest.fn()
});

const buildTurtle = () => ({
    singer: {
        suppressOutput: false,
        dispatchFactor: 1,
        embeddedGraphics: {}
    },
    embeddedGraphicsPending: 0,
    embeddedGraphicsGeneration: 0,
    painter: buildPainter()
});

const buildLogo = turtle => ({
    turtles: {
        ithTurtle: jest.fn(() => turtle),
        setBackgroundColor: jest.fn()
    },
    blockList: [],
    parseArg: jest.fn(() => 9),
    processShow: jest.fn(),
    processSpeak: jest.fn(),
    receivedArg: null,
    _keptValues: null,
    stopTurtle: false,
    svgBackground: true,
    _timerManager: {
        setGuardedTimeout: jest.fn(fn => {
            fn();
            return 1;
        })
    },
    deps: {
        utils: {
            delayExecution: jest.fn(() => Promise.resolve())
        },
        textMsg: jest.fn()
    }
});

describe("EmbeddedGraphicsScheduler", () => {
    let turtle0;
    let mockLogo;
    let scheduler;
    let timeoutSpy;

    beforeEach(() => {
        jest.clearAllMocks();
        turtle0 = buildTurtle();
        mockLogo = buildLogo(turtle0);
        scheduler = new EmbeddedGraphicsScheduler(mockLogo);
    });

    afterEach(() => {
        if (timeoutSpy) {
            timeoutSpy.mockRestore();
            timeoutSpy = null;
        }
    });

    test("schedule handles early exits and executes embedded clear action", async () => {
        mockLogo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());

        turtle0.singer.embeddedGraphics = {};
        await scheduler.schedule(0, 0.5, 3, 0);
        expect(mockLogo.deps.utils.delayExecution).not.toHaveBeenCalled();

        turtle0.singer.embeddedGraphics = { 3: [] };
        await scheduler.schedule(0, 0.5, 3, 0);
        expect(mockLogo.deps.utils.delayExecution).not.toHaveBeenCalled();

        turtle0.singer.embeddedGraphics = { 3: [1] };
        mockLogo.blockList = [null, { name: "clear", connections: [] }];
        mockLogo.svgBackground = false;
        await scheduler.schedule(0, 0.5, 3, 0.1);

        expect(turtle0.painter.doClear).toHaveBeenCalledWith(true, true, true);
        expect(mockLogo.svgBackground).toBe(true);
        expect(mockLogo.deps.utils.delayExecution).toHaveBeenCalledWith(500);
        expect(turtle0.embeddedGraphicsPending).toBe(0);
    });

    test("each repeat of a block uses the values kept with it", async () => {
        mockLogo.blockList = [null, { name: "setcolor", connections: [null, 7] }];
        mockLogo.parseArg = jest.fn((logo, turtle, cblk) => logo._keptValues.get(cblk));
        turtle0.singer.embeddedGraphics = {
            3: [
                { blk: 1, values: new Map([[7, 0]]) },
                { blk: 1, values: new Map([[7, 30]]) }
            ]
        };

        await scheduler.schedule(0, 0.5, 3, 0);

        expect(turtle0.painter.doSetColor.mock.calls).toEqual([[0], [30]]);
        expect(mockLogo._keptValues).toBeNull();
    });

    test("each block reads its arguments after the graphics before it", async () => {
        const names = ["forward", "right", "arc", "setcolor", "show", "speak", "print"];
        mockLogo.blockList = [
            null,
            { name: "setxy", connections: [null, 6, 6] },
            ...names.map(name => ({ name, connections: [null, 7, 7] }))
        ];
        let x = 1;
        turtle0.painter.doSetXY = jest.fn(() => (x = 90));
        mockLogo.parseArg = jest.fn((logo, turtle, cblk) => (cblk === 7 ? x : 0));

        for (let i = 0; i < names.length; i++) {
            const timers = [];
            mockLogo._timerManager.setGuardedTimeout = jest.fn(fn => timers.push(fn));
            turtle0.singer.embeddedGraphics = { 3: [1, i + 2] };
            x = 1;
            await scheduler.schedule(0, 0.5, 3, 0);
            timers.forEach(fn => fn());
        }

        const sum = mock => mock.mock.calls.reduce((total, [step]) => total + step, 0);
        expect(sum(turtle0.painter.doForward)).toBeCloseTo(90);
        expect(sum(turtle0.painter.doRight)).toBeCloseTo(90);
        expect(sum(turtle0.painter.doArc)).toBeCloseTo(90);
        expect(turtle0.painter.doArc).toHaveBeenLastCalledWith(expect.any(Number), 90);
        expect(turtle0.painter.doSetColor).toHaveBeenCalledWith(90);
        expect(mockLogo.processShow).toHaveBeenCalledWith(0, null, 90, 90);
        expect(mockLogo.processSpeak).toHaveBeenCalledWith(90);
        expect(mockLogo.deps.textMsg).toHaveBeenCalledWith("90");
    });

    test("a moving argument is read once for the whole move", async () => {
        mockLogo.blockList = [null, { name: "forward", connections: [null, 7] }];
        turtle0.singer.embeddedGraphics = { 3: [1] };

        await scheduler.schedule(0, 0.5, 3, 0);

        expect(turtle0.painter.doForward.mock.calls.length).toBeGreaterThan(1);
        expect(mockLogo.parseArg).toHaveBeenCalledTimes(1);
    });

    test("reading an argument puts back the values of an argument around it", () => {
        mockLogo.blockList = [null, { name: "forward", connections: [null, 7] }];
        const inner = { blk: 1, values: new Map([[7, 5]]) };
        const outer = { blk: 1, values: new Map([[7, 2]]) };
        const read = () => mockLogo._keptValues.get(7);
        mockLogo.parseArg = jest
            .fn(read)
            // Calculate plays another note, then the rest of the argument is read.
            .mockImplementationOnce(() => [scheduler._parseArg(0, inner, 1), read()]);

        expect(scheduler._parseArg(0, outer, 1)).toEqual([5, 2]);
        expect(mockLogo._keptValues).toBeNull();
    });

    test("an argument that throws does not leave its values behind", () => {
        mockLogo.blockList = [null, { name: "forward", connections: [null, 7] }];
        mockLogo.parseArg = jest.fn(() => {
            throw new Error("bad input");
        });

        const entry = { blk: 1, values: new Map([[7, 5]]) };
        expect(() => scheduler._parseArg(0, entry, 1)).toThrow("bad input");
        expect(mockLogo._keptValues).toBeNull();
    });

    test.each(["forward", "right", "arc"])(
        "%s keeps the pen state when its argument throws with output off",
        async name => {
            mockLogo.blockList = [null, { name, connections: [null, 7, 7] }];
            mockLogo.parseArg = jest.fn(() => {
                throw new Error("bad input");
            });
            turtle0.singer.suppressOutput = true;
            turtle0.painter.penState = true;
            turtle0.singer.embeddedGraphics = { 3: [1] };

            await expect(scheduler.schedule(0, 0.5, 3, 0)).rejects.toThrow("bad input");

            expect(turtle0.painter.penState).toBe(true);
        }
    );

    test.each([
        ["setcolor", "doSetColor"],
        ["setheading", "doSetHeading"],
        ["forward", "doForward"],
        ["right", "doRight"],
        ["arc", "doArc"],
        ["setxy", "doSetXY"],
        ["scrollxy", "doScrollXY"],
        ["bezier", "doBezier"],
        ["controlpoint1", "setControlPoint1"],
        ["controlpoint2", "setControlPoint2"],
        ["show", "processShow"],
        ["speak", "processSpeak"],
        ["print", "textMsg"]
    ])("%s does nothing when reading its argument stops the run", async (name, effect) => {
        mockLogo.blockList = [null, { name, connections: [null, 7, 7] }];
        mockLogo.parseArg = jest.fn(() => {
            mockLogo.stopTurtle = true;
            return 5;
        });
        turtle0.painter.cp1x = turtle0.painter.cp2x = 0;
        turtle0.singer.embeddedGraphics = { 3: [1] };
        const timers = [];
        mockLogo._timerManager.setGuardedTimeout = jest.fn((fn, ms, stopped) =>
            timers.push(() => stopped() || fn())
        );

        await scheduler.schedule(0, 0.5, 3, 0);
        timers.forEach(fire => fire());

        expect(mockLogo.parseArg).toHaveBeenCalled();
        const target = { ...mockLogo, ...mockLogo.deps, ...turtle0.painter }[effect];
        if (typeof target === "function") {
            expect(target).not.toHaveBeenCalled();
        } else {
            expect(target).toBe(0);
        }
    });

    test("an argument is read with the action arguments the block was reached with", () => {
        mockLogo.blockList = [null, { name: "forward", connections: [null, 7] }];
        mockLogo.receivedArg = ["later"];

        scheduler._parseArg(0, { blk: 1, values: new Map(), receivedArg: [3] }, 1);
        scheduler._parseArg(0, 1, 1);

        expect(mockLogo.parseArg.mock.calls.map(call => call[4])).toEqual([[3], null]);
    });

    test("a muted mouse does not speak inside a note", () => {
        mockLogo.blockList = [null, { name: "speak", connections: [null, 7] }];

        turtle0.muted = true;
        scheduler._speak(false, 0, 1, 0);
        expect(mockLogo.processSpeak).not.toHaveBeenCalled();

        turtle0.muted = false;
        scheduler._speak(false, 0, 1, 0);
        expect(mockLogo.processSpeak).toHaveBeenCalledWith(9);
    });

    test("speech scheduled before the mouse is muted stays silent", () => {
        mockLogo.blockList = [null, { name: "speak", connections: [null, 7] }];
        let due;
        mockLogo._timerManager.setGuardedTimeout = jest.fn(fn => {
            due = fn;
        });

        turtle0.muted = false;
        scheduler._speak(false, 0, 1, 250);
        turtle0.muted = true;
        due();

        expect(mockLogo.processSpeak).not.toHaveBeenCalled();
    });

    test("set translucency in a note passes the block value, not an alpha, to the painter", async () => {
        mockLogo.parseArg = jest.fn(() => 50);
        mockLogo.blockList = [null, { name: "settranslucency", connections: [null, 7] }];
        turtle0.singer.embeddedGraphics = { 3: [1] };

        await scheduler.schedule(0, 0.5, 3, 0);

        expect(turtle0.painter.doSetTranslucency).toHaveBeenCalledWith(50);
        expect(turtle0.painter.doSetPenAlpha).not.toHaveBeenCalled();
    });

    test("a mouse stopped on its own draws none of its pending graphics", async () => {
        const guards = [];
        mockLogo._timerManager.setGuardedTimeout = jest.fn((fn, ms, aborted) => {
            guards.push(aborted);
            return guards.length;
        });
        turtle0.runGeneration = 0;
        mockLogo.blockList = [
            null,
            { name: "forward", connections: [null, 7] },
            { name: "setcolor", connections: [null, 7] },
            { name: "print", connections: [null, 7] }
        ];
        turtle0.singer.embeddedGraphics = { 3: [1, 2, 3] };

        await scheduler.schedule(0, 1, 3, 0);
        expect(guards.some(aborted => aborted())).toBe(false);

        turtle0.runGeneration += 1;
        expect(guards.every(aborted => aborted())).toBe(true);
    });

    test("clear in a note is scheduled after the note's earlier graphics", async () => {
        const calls = [];
        const timers = [];
        mockLogo._timerManager.setGuardedTimeout = jest.fn((fn, ms) => {
            timers.push([ms, fn]);
            return timers.length;
        });
        turtle0.painter.doForward = jest.fn(() => calls.push("forward"));
        turtle0.painter.doClear = jest.fn(() => calls.push("clear"));
        mockLogo.blockList = [
            null,
            { name: "forward", connections: [null, 7] },
            { name: "clear", connections: [] }
        ];
        turtle0.singer.embeddedGraphics = { 3: [1, 2] };

        await scheduler.schedule(0, 1, 3, 0);

        // Nothing runs before the timers fire.
        expect(calls).toEqual([]);
        timers.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());
        expect(calls[calls.length - 1]).toBe("clear");
        expect(calls.filter(c => c === "forward").length).toBeGreaterThan(0);
        expect(turtle0.painter.doSetXY).not.toHaveBeenCalled();
    });

    test("erasemedia in a note is scheduled after the note's earlier graphics", async () => {
        const calls = [];
        const timers = [];
        mockLogo._timerManager.setGuardedTimeout = jest.fn((fn, ms) => {
            timers.push([ms, fn]);
            return timers.length;
        });
        turtle0.painter.doForward = jest.fn(() => calls.push("forward"));
        turtle0.painter.doClearMedia = jest.fn(() => calls.push("erasemedia"));
        mockLogo.blockList = [
            null,
            { name: "forward", connections: [null, 7] },
            { name: "erasemedia", connections: [] }
        ];
        turtle0.singer.embeddedGraphics = { 3: [1, 2] };

        await scheduler.schedule(0, 1, 3, 0);

        expect(calls).toEqual([]);
        timers.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());
        expect(calls[calls.length - 1]).toBe("erasemedia");
        expect(calls.filter(c => c === "forward").length).toBeGreaterThan(0);
    });

    test("erasemedia in a note is ignored when suppressOutput is true", async () => {
        turtle0.singer.suppressOutput = true;
        turtle0.painter.doClearMedia = jest.fn();
        mockLogo.blockList = [null, { name: "erasemedia", connections: [] }];
        turtle0.singer.embeddedGraphics = { 3: [1] };

        await scheduler.schedule(0, 1, 3, 0);

        expect(turtle0.painter.doClearMedia).not.toHaveBeenCalled();
    });

    test("schedule covers broad graphics switch with deterministic timers", async () => {
        mockLogo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());

        turtle0.singer.suppressOutput = false;
        turtle0.embeddedGraphicsPending = 1;

        mockLogo.blockList = [];
        const names = [
            "setcolor",
            "sethue",
            "setshade",
            "settranslucency",
            "setgrey",
            "setpensize",
            "penup",
            "pendown",
            "fill",
            "hollowline",
            "controlpoint1",
            "controlpoint2",
            "bezier",
            "setheading",
            "right",
            "left",
            "forward",
            "back",
            "setxy",
            "scrollxy",
            "show",
            "speak",
            "print",
            "arc"
        ];

        names.forEach((name, index) => {
            mockLogo.blockList[index + 1] = { name, connections: [null, 101, 102] };
        });

        turtle0.singer.embeddedGraphics = {
            5: names.map((_, index) => index + 1)
        };

        await scheduler.schedule(0, 1, 5, 0);

        expect(turtle0.painter.doSetColor).toHaveBeenCalled();
        expect(turtle0.painter.doSetHue).toHaveBeenCalled();
        expect(turtle0.painter.doSetValue).toHaveBeenCalled();
        expect(turtle0.painter.doSetTranslucency).toHaveBeenCalledWith(9);
        expect(turtle0.painter.doSetChroma).toHaveBeenCalled();
        expect(turtle0.painter.doSetPensize).toHaveBeenCalled();
        expect(turtle0.painter.doPenUp).toHaveBeenCalled();
        expect(turtle0.painter.doPenDown).toHaveBeenCalled();
        expect(turtle0.painter.doStartFill).toHaveBeenCalled();
        expect(turtle0.painter.doStartHollowLine).toHaveBeenCalled();
        expect(turtle0.painter.setControlPoint1).toHaveBeenCalledWith(9, 9);
        expect(turtle0.painter.setControlPoint2).toHaveBeenCalledWith(9, 9);
        expect(turtle0.painter.doBezier).toHaveBeenCalled();
        expect(turtle0.painter.doSetHeading).toHaveBeenCalled();
        expect(turtle0.painter.doRight).toHaveBeenCalled();
        expect(turtle0.painter.doForward).toHaveBeenCalled();
        expect(turtle0.painter.doArc).toHaveBeenCalled();
        expect(turtle0.painter.doSetXY).toHaveBeenCalled();
        expect(turtle0.painter.doScrollXY).toHaveBeenCalled();
        expect(mockLogo.processShow).toHaveBeenCalled();
        expect(mockLogo.processSpeak).toHaveBeenCalled();
        expect(mockLogo.deps.textMsg).toHaveBeenCalledWith("9");
        expect(mockLogo.deps.utils.delayExecution).toHaveBeenCalledWith(1000);
    });

    test("schedule with suppressOutput true executes immediate graphics operations", async () => {
        mockLogo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());
        turtle0.singer.suppressOutput = true;
        mockLogo.parseArg = jest.fn(() => 7);
        mockLogo.blockList = [
            null,
            { name: "setheading", connections: [null, 9] },
            { name: "setxy", connections: [null, 9, 10] },
            { name: "scrollxy", connections: [null, 9, 10] },
            { name: "right", connections: [null, 9] },
            { name: "forward", connections: [null, 9] },
            { name: "arc", connections: [null, 9, 10] },
            { name: "fill", connections: [] },
            { name: "hollowline", connections: [] }
        ];
        turtle0.singer.embeddedGraphics = { 6: [1, 2, 3, 4, 5, 6, 7, 8] };

        await scheduler.schedule(0, 0.2, 6, 0);

        expect(turtle0.painter.doSetHeading).toHaveBeenCalledWith(7);
        expect(turtle0.painter.doSetXY).toHaveBeenCalledWith(7, 7);
        expect(turtle0.painter.doScrollXY).toHaveBeenCalledWith(7, 7);
        expect(turtle0.painter.doRight).toHaveBeenCalledWith(7);
        expect(turtle0.painter.doForward).toHaveBeenCalledWith(7);
        expect(turtle0.painter.doArc).toHaveBeenCalledWith(7, 7);
        expect(turtle0.painter.doStartFill).toHaveBeenCalled();
        expect(turtle0.painter.doStartHollowLine).toHaveBeenCalled();
    });

    test("animated forward passes the whole move to every part", async () => {
        mockLogo.parseArg = jest.fn(() => 2000000);
        mockLogo.blockList = [null, { name: "forward", connections: [null, 9] }];
        turtle0.singer.embeddedGraphics = { 3: [1] };

        await scheduler.schedule(0, 0.5, 3, 0);

        const calls = turtle0.painter.doForward.mock.calls;
        expect(calls.length).toBeGreaterThan(1);
        for (const [steps, , totalSteps] of calls) {
            expect(steps).toBeLessThan(2000000);
            expect(totalSteps).toBe(2000000);
        }
    });

    test.each([
        ["played", "on", false, true],
        ["played", "off", false, false],
        ["muted", "on", true, true],
        ["muted", "off", true, false]
    ])(
        "lines in a %s note are drawn with the wrap set around them, starting with %s",
        async (_, __, suppressOutput, start) => {
            mockLogo.blockList = [
                { name: "forward", connections: [null, 9] },
                { name: "wrap", connections: [null, 9] },
                { name: "back", connections: [null, 9] }
            ];
            const wrap = value => ({ blk: 1, wrap: value });
            turtle0.singer.embeddedGraphics = {
                3: [0, wrap(false), 0, 2, wrap(true), 2, wrap(false), 0, wrap(null), 0]
            };
            turtle0.singer.suppressOutput = suppressOutput;
            turtle0.painter.wrap = start;
            const drawn = [];
            turtle0.painter.doForward = (steps, part, total = steps) => {
                if (part === undefined || part === "first") {
                    drawn.push([total, turtle0.painter.wrap]);
                }
            };

            await scheduler.schedule(0, 1, 3, 0);

            expect(drawn).toEqual([
                [9, start],
                [9, false],
                [-9, false],
                [-9, true],
                [9, false],
                [9, null]
            ]);
            expect(turtle0.painter.wrap).toBe(start);
        }
    );

    test("schedule adjusts dispatchFactor for large stepTime", async () => {
        mockLogo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());
        turtle0.singer.suppressOutput = false;
        turtle0.singer.dispatchFactor = 1;
        mockLogo.parseArg = jest.fn(() => 8);
        mockLogo.blockList = [null, { name: "setcolor", connections: [null, 1] }];
        turtle0.singer.embeddedGraphics = { 8: [1] };

        await scheduler.schedule(0, 3, 8, 0);

        expect(turtle0.singer.dispatchFactor).toBe(NOTEDIV / 32);
    });

    test("schedule adds 0.1s delay when previous graphics not yet finished", async () => {
        mockLogo.deps.utils.delayExecution = jest.fn(() => Promise.resolve());
        turtle0.singer.suppressOutput = false;
        // Simulate a prior note's graphics still in-flight.
        turtle0.embeddedGraphicsPending = 1;
        mockLogo.parseArg = jest.fn(() => 5);
        mockLogo.blockList = [null, { name: "setcolor", connections: [null, 1] }];
        turtle0.singer.embeddedGraphics = { 9: [1] };

        // delay = 0 on entry; scheduler must add 0.1 → waitTime = 100ms.
        await scheduler.schedule(0, 0.5, 9, 0);

        expect(mockLogo._timerManager.setGuardedTimeout).toHaveBeenCalledWith(
            expect.any(Function),
            100,
            expect.any(Function)
        );
        // This call's own share of the count is cleared, but the prior
        // note's pending call (simulated above) is still outstanding.
        expect(turtle0.embeddedGraphicsPending).toBe(1);
    });

    test("an earlier call resolving does not clear a later, still-running call's pending count (#8639)", async () => {
        // turtle-singer.js never awaits dispatchTurtleSignals(), so it is
        // routine for one note's schedule() call to still be pending when
        // the next note's call starts. Under the old shared boolean, the
        // earlier call resolving would unconditionally mark all graphics as
        // finished, even while the later call's were still running.
        turtle0.singer.suppressOutput = false;
        mockLogo.parseArg = jest.fn(() => 5);
        mockLogo.blockList = [null, { name: "setcolor", connections: [null, 1] }];
        turtle0.singer.embeddedGraphics = { 9: [1], 10: [1] };

        let resolveFirst;
        let resolveSecond;
        const delays = [
            new Promise(resolve => {
                resolveFirst = resolve;
            }),
            new Promise(resolve => {
                resolveSecond = resolve;
            })
        ];
        let callIndex = 0;
        mockLogo.deps.utils.delayExecution = jest.fn(() => delays[callIndex++]);

        // Note N starts; nothing pending yet, so no compensating delay.
        const firstCall = scheduler.schedule(0, 0.5, 9, 0);
        expect(turtle0.embeddedGraphicsPending).toBe(1);

        // Note N+1 starts while N is still pending, so it must see that
        // and add the 0.1s compensating delay (delay 0 becomes waitTime 100ms).
        const secondCall = scheduler.schedule(0, 0.5, 10, 0);
        expect(turtle0.embeddedGraphicsPending).toBe(2);
        expect(mockLogo._timerManager.setGuardedTimeout).toHaveBeenLastCalledWith(
            expect.any(Function),
            100,
            expect.any(Function)
        );

        // Note N's call resolves first. This must not mark everything as
        // finished, since note N+1's graphics are still in flight.
        resolveFirst();
        await firstCall;
        expect(turtle0.embeddedGraphicsPending).toBe(1);

        // Only once note N+1's own call resolves does the count return to 0.
        resolveSecond();
        await secondCall;
        expect(turtle0.embeddedGraphicsPending).toBe(0);
    });

    test("a stale call's completion does not corrupt the count after a turtle/run reset (#8639 follow-up)", async () => {
        // runLogoCommands()/Turtle.initTurtle() reset embeddedGraphicsPending
        // to 0 (Stop button, or a "run" block restarting this turtle), but a
        // schedule() call already in flight at that moment does not know
        // about the reset. Without tracking a generation, that stale call's
        // eventual decrement would corrupt the fresh generation's count
        // instead of being ignored.
        turtle0.singer.suppressOutput = false;
        mockLogo.parseArg = jest.fn(() => 5);
        mockLogo.blockList = [null, { name: "setcolor", connections: [null, 1] }];
        turtle0.singer.embeddedGraphics = { 9: [1], 10: [1] };

        let resolveStale;
        let resolveFresh;
        const delays = [
            new Promise(resolve => {
                resolveStale = resolve;
            }),
            new Promise(resolve => {
                resolveFresh = resolve;
            })
        ];
        let callIndex = 0;
        mockLogo.deps.utils.delayExecution = jest.fn(() => delays[callIndex++]);

        // Note N's call starts and is still pending when a reset happens.
        const staleCall = scheduler.schedule(0, 0.5, 9, 0);
        expect(turtle0.embeddedGraphicsPending).toBe(1);

        // Simulate the reset performed by runLogoCommands()/initTurtle().
        turtle0.embeddedGraphicsPending = 0;
        turtle0.embeddedGraphicsGeneration += 1;

        // A genuinely new call starts in the new generation. It sees no
        // pending work (the reset cleared it), so no compensating delay.
        const freshCall = scheduler.schedule(0, 0.5, 10, 0);
        expect(turtle0.embeddedGraphicsPending).toBe(1);

        // The stale call from before the reset finally resolves. It must
        // not touch the new generation's count.
        resolveStale();
        await staleCall;
        expect(turtle0.embeddedGraphicsPending).toBe(1);

        // The fresh call resolving does decrement its own generation's count.
        resolveFresh();
        await freshCall;
        expect(turtle0.embeddedGraphicsPending).toBe(0);
    });

    test.each([null, undefined])("print in a note ignores %s without throwing", async value => {
        mockLogo.blockList = [null, { name: "print", connections: [null, null] }];
        turtle0.singer.embeddedGraphics = { 3: [1] };
        mockLogo.parseArg = jest.fn(() => value);

        await expect(scheduler.schedule(0, 0.5, 3, 0)).resolves.toBeUndefined();
        expect(mockLogo.deps.textMsg).not.toHaveBeenCalled();
    });

    test.each([
        [0, "0"],
        [false, "false"],
        ["", ""]
    ])("print in a note still prints falsy value %p", async (value, expected) => {
        mockLogo.blockList = [null, { name: "print", connections: [null, 7] }];
        turtle0.singer.embeddedGraphics = { 3: [1] };
        mockLogo.parseArg = jest.fn(() => value);

        await scheduler.schedule(0, 0.5, 3, 0);
        expect(mockLogo.deps.textMsg).toHaveBeenCalledWith(expected);
    });

    test.each([false, true])(
        "runs background and setfont in turn (suppressOutput %s)",
        async suppressOutput => {
            const turtle = buildTurtle();
            const logo = buildLogo(turtle);
            const order = [];
            turtle.singer.suppressOutput = suppressOutput;
            turtle.painter.doSetColor.mockImplementation(() => order.push("color"));
            turtle.painter.doSetFont.mockImplementation(() => order.push("font"));
            logo.turtles.setBackgroundColor.mockImplementation(() => order.push("background"));
            logo.svgOutput = "<path/>";
            logo.blockList = ["setcolor", "background", "setfont", "setcolor"].map(name => ({
                name,
                connections: [null, 1, null]
            }));
            turtle.singer.embeddedGraphics = { 9: [0, 1, 2, 3] };

            await new EmbeddedGraphicsScheduler(logo).schedule(0, 1, 9, 0);

            expect(order).toEqual(["color", "background", "font", "color"]);
            expect(logo.turtles.setBackgroundColor).toHaveBeenCalledWith(0);
            expect(logo.svgOutput).toBe("");
        }
    );

    test.each([false, true])(
        "routes controlpoint1 and controlpoint2 through TurtlePainter setters (suppressOutput %s)",
        async suppressOutput => {
            const turtle = buildTurtle();
            const logo = buildLogo(turtle);
            turtle.singer.suppressOutput = suppressOutput;
            turtle.painter.cp1x = 10;
            turtle.painter.cp1y = 20;
            turtle.painter.cp2x = 30;
            turtle.painter.cp2y = 40;
            logo.parseArg = jest
                .fn()
                .mockReturnValueOnce(NaN)
                .mockReturnValueOnce(25)
                .mockReturnValueOnce(50)
                .mockReturnValueOnce(Infinity);
            logo.blockList = [
                { name: "controlpoint1", connections: [null, 10, 11] },
                { name: "controlpoint2", connections: [null, 12, 13] }
            ];
            turtle.singer.embeddedGraphics = { 9: [0, 1] };

            await new EmbeddedGraphicsScheduler(logo).schedule(0, 1, 9, 0);

            expect(turtle.painter.setControlPoint1).toHaveBeenCalledWith(NaN, 25);
            expect(turtle.painter.setControlPoint2).toHaveBeenCalledWith(50, Infinity);
            expect([
                turtle.painter.cp1x,
                turtle.painter.cp1y,
                turtle.painter.cp2x,
                turtle.painter.cp2y
            ]).toEqual([10, 20, 30, 40]);
        }
    );
});
