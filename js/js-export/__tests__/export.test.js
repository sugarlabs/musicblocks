/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

const { Mouse, MusicBlocks } = require("../export.js");
global.importMembers = jest.fn();
global.JSInterface = {
    validateArgs: jest.fn((method, args) => args)
};
global.Painter = {
    prototype: {
        method1: jest.fn(),
        method2: jest.fn()
    }
};

const JSEditor = {
    logConsole: jest.fn()
};
global.JSEditor = JSEditor;

const globalActivity = {
    turtles: {
        getTurtleCount: jest.fn(),
        getTurtle: jest.fn(),
        addTurtle: jest.fn(),
        getIndexOfTurtle: jest.fn(),
        removeTurtle: jest.fn(),
        screenX2turtleX: jest.fn(),
        screenY2turtleY: jest.fn()
    },
    logo: {
        prepSynths: jest.fn(),
        firstNoteTime: null,
        turtleHeaps: {},
        stage: {
            removeEventListener: jest.fn()
        }
    },
    textMsg: jest.fn(),
    stage: {
        dispatchEvent: jest.fn()
    }
};
global.globalActivity = globalActivity;
global.Singer = {
    resetMasterVolume: jest.fn(),
    RhythmActions: {
        getNoteValue: jest.fn()
    },
    MeterActions: {
        setPickup: jest.fn(),
        getWholeNotesPlayed: jest.fn(),
        getBeatCount: jest.fn(),
        getMeasureCount: jest.fn(),
        getBPM: jest.fn(),
        getBeatFactor: jest.fn(),
        getCurrentMeter: jest.fn()
    },
    PitchActions: {
        deltaPitch: jest.fn(),
        consonantStepSize: jest.fn()
    },
    IntervalsActions: {
        setMovableDo: jest.fn(),
        getCurrentKey: jest.fn(),
        getCurrentMode: jest.fn(),
        getModeLength: jest.fn()
    },
    VolumeActions: {
        setPanning: jest.fn(),
        setMasterVolume: jest.fn(),
        masterVolume: 1.0
    },
    ToneActions: {
        toneMethod: jest.fn()
    },
    OrnamentActions: {
        ornamentMethod: jest.fn()
    },
    DrumActions: {
        drumMethod: jest.fn()
    }
};
global.Turtle = {
    DictActions: {
        dictMethod: jest.fn()
    }
};

const { isUnsafeObjectKey } = jest.requireActual("../../utils/utils-logic");
global.isUnsafeObjectKey = isUnsafeObjectKey;
global.normalizeBoxName = require("../../blocks/BoxesBlocks").normalizeBoxName;

describe("Mouse Class", () => {
    let mouse;
    const mockFlow = jest.fn();

    beforeEach(() => {
        globalActivity.turtles.getTurtleCount.mockReturnValue(1);
        globalActivity.turtles.getTurtle.mockReturnValue({
            id: 1,
            initTurtle: jest.fn(),
            doWait: jest.fn()
        });
        mouse = new Mouse(mockFlow);
    });

    test("should create a new Mouse instance", () => {
        expect(mouse).toBeInstanceOf(Mouse);
        expect(Mouse.MouseList).toContain(mouse);
        expect(Mouse.TurtleMouseMap[1]).toBe(mouse);
    });

    test("should get Mouse from Turtle", () => {
        const turtle = { id: 1 };
        const result = Mouse.getMouseFromTurtle(turtle);
        expect(result).toBe(mouse);
    });

    test("should return null if Turtle is not in map", () => {
        const turtle = { id: 2 };
        const result = Mouse.getMouseFromTurtle(turtle);
        expect(result).toBeNull();
    });

    test("should run the flow", () => {
        mouse.run();
        expect(mouse.turtle.doWait).toHaveBeenCalledWith(0);
        expect(mockFlow).toHaveBeenCalledWith(mouse.MB);
    });
});

describe("MusicBlocks box methods", () => {
    let musicBlocks;

    beforeEach(() => {
        globalActivity.turtles.getTurtleCount.mockReturnValue(1);
        globalActivity.turtles.getTurtle.mockReturnValue({
            id: 1,
            initTurtle: jest.fn(),
            doWait: jest.fn(),
            container: { x: 10, y: 20 }
        });
        globalActivity.turtles.getIndexOfTurtle.mockReturnValue(0);
        globalActivity.logo.boxes = {};
        JSEditor.logConsole.mockClear();
        const mouse = new Mouse(jest.fn());
        musicBlocks = new MusicBlocks(mouse);
    });

    test("setBox stores a value under an ordinary name and getBox reads it back", () => {
        musicBlocks.setBox("mybox", 42);
        expect(Object.prototype.hasOwnProperty.call(globalActivity.logo.boxes, "mybox")).toBe(true);
        expect(musicBlocks.getBox("mybox")).toBe(42);
    });

    test("setBox refuses __proto__ and does not touch the prototype", () => {
        musicBlocks.setBox("__proto__", { polluted: true });
        const boxes = globalActivity.logo.boxes;
        expect(Object.prototype.hasOwnProperty.call(boxes, "__proto__")).toBe(false);
        expect(Object.getPrototypeOf(boxes)).toBe(Object.prototype);
        expect("polluted" in boxes).toBe(false);
        expect(JSEditor.logConsole).toHaveBeenCalledWith("The box name is reserved.", "maroon");
        expect(musicBlocks.getBox("__proto__")).toBe(0);
    });

    test("setBox stores an empty name as an own property and getBox returns a stored 0", () => {
        musicBlocks.setBox("", 0);
        const boxes = globalActivity.logo.boxes;
        expect(Object.prototype.hasOwnProperty.call(boxes, "")).toBe(true);
        expect(musicBlocks.getBox("")).toBe(0);
        expect(JSEditor.logConsole).not.toHaveBeenCalled();
    });

    test("setBox stores toString as an own property and getBox returns the stored value", () => {
        musicBlocks.setBox("toString", 0);
        const boxes = globalActivity.logo.boxes;
        expect(Object.prototype.hasOwnProperty.call(boxes, "toString")).toBe(true);
        expect(boxes.toString).toBe(0);
        expect(musicBlocks.getBox("toString")).toBe(0);
        musicBlocks.setBox("toString", 42);
        expect(musicBlocks.getBox("toString")).toBe(42);
    });

    test("setBox refuses constructor and prototype", () => {
        musicBlocks.setBox("constructor", { polluted: true });
        musicBlocks.setBox("prototype", { polluted: true });
        const boxes = globalActivity.logo.boxes;
        expect(Object.prototype.hasOwnProperty.call(boxes, "constructor")).toBe(false);
        expect(Object.prototype.hasOwnProperty.call(boxes, "prototype")).toBe(false);
        expect(boxes.constructor).toBe(Object);
    });

    test("incrementBox refuses __proto__ and does not touch the prototype", () => {
        musicBlocks.incrementBox("__proto__", 1);
        const boxes = globalActivity.logo.boxes;
        expect(Object.prototype.hasOwnProperty.call(boxes, "__proto__")).toBe(false);
        expect(Object.getPrototypeOf(boxes)).toBe(Object.prototype);
        expect(JSEditor.logConsole).toHaveBeenCalledWith("The box name is reserved.", "maroon");
        expect(musicBlocks.getBox("__proto__")).toBe(0);
    });

    test("incrementBox refuses constructor and prototype", () => {
        musicBlocks.incrementBox("constructor", 1);
        musicBlocks.incrementBox("prototype", 1);
        const boxes = globalActivity.logo.boxes;
        expect(Object.prototype.hasOwnProperty.call(boxes, "constructor")).toBe(false);
        expect(Object.prototype.hasOwnProperty.call(boxes, "prototype")).toBe(false);
        expect(boxes.constructor).toBe(Object);
    });

    test.each([" __proto__ ", "\tconstructor", "prototype\n"])(
        "setBox and incrementBox refuse the reserved name in %p",
        name => {
            musicBlocks.setBox(name, { polluted: true });
            musicBlocks.incrementBox(name, 1);
            const boxes = globalActivity.logo.boxes;
            expect(Object.getOwnPropertyNames(boxes)).toEqual([]);
            expect(Object.getPrototypeOf(boxes)).toBe(Object.prototype);
            expect(JSEditor.logConsole.mock.calls).toEqual([
                ["The box name is reserved.", "maroon"],
                ["The box name is reserved.", "maroon"]
            ]);
        }
    );

    test("the box methods ignore spaces around a name", () => {
        musicBlocks.setBox(" my box ", 1);
        musicBlocks.incrementBox("my box  ", 2);
        expect(globalActivity.logo.boxes).toEqual({ "my box": 3 });
        expect(musicBlocks.getBox("  my box")).toBe(3);
    });

    test.each([4, 0, false, null, undefined])("the box methods accept the name %p", name => {
        musicBlocks.setBox(name, 1);
        musicBlocks.incrementBox(name, 2);
        expect(globalActivity.logo.boxes).toEqual({ [String(name)]: 3 });
        expect(musicBlocks.getBox(name)).toBe(3);
    });

    test("incrementBox still increments ordinary and inherited names from zero", () => {
        musicBlocks.incrementBox("counter", 2);
        musicBlocks.incrementBox("counter", 3);
        expect(musicBlocks.getBox("counter")).toBe(5);
        musicBlocks.incrementBox("toString", 4);
        expect(Object.prototype.hasOwnProperty.call(globalActivity.logo.boxes, "toString")).toBe(
            true
        );
        expect(musicBlocks.getBox("toString")).toBe(4);
    });
});

describe("MusicBlocks Class", () => {
    let musicBlocks;
    let mouse;

    beforeEach(() => {
        globalActivity.turtles.getTurtleCount.mockReturnValue(1);
        globalActivity.turtles.getTurtle.mockReturnValue({
            id: 1,
            initTurtle: jest.fn(),
            doWait: jest.fn(),
            container: { x: 10, y: 20 }
        });
        globalActivity.turtles.getIndexOfTurtle.mockReturnValue(0);
        mouse = new Mouse(jest.fn());
        mouse.run = jest.fn();
        musicBlocks = new MusicBlocks(mouse);
    });

    test("should create a new MusicBlocks instance", () => {
        expect(musicBlocks).toBeInstanceOf(MusicBlocks);
        expect(musicBlocks.mouse).toBe(mouse);
        expect(musicBlocks.turtle).toBe(mouse.turtle);
    });
    test("should get BLK and increment _blockNo", () => {
        const before = MusicBlocks._blockNo;
        const blk = MusicBlocks.BLK;
        expect(blk).toBe("B" + before);
        expect(MusicBlocks._blockNo).toBe(before + 1);
    });
    test("should run all mice", () => {
        Mouse.MouseList.push(mouse);
        MusicBlocks.run();
        expect(globalActivity.logo.prepSynths).toHaveBeenCalled();
        expect(mouse.run).toHaveBeenCalled();
    });

    test("should handle ENDFLOW", async () => {
        const result = await musicBlocks.ENDFLOW;
        expect(result).toBeUndefined();
    });

    test("should handle ENDFLOWCOMMAND", async () => {
        musicBlocks.turtle.waitTime = 100;
        musicBlocks.turtle.doWait = jest.fn();
        musicBlocks.listeners.push("testSignal");

        await musicBlocks.ENDFLOWCOMMAND;
        expect(globalActivity.stage.dispatchEvent).toHaveBeenCalledWith("testSignal");
        expect(musicBlocks.turtle.doWait).toHaveBeenCalledWith(0);
    });

    test("should handle ENDMOUSE and remove mouse from list", async () => {
        const clearSpy = jest.spyOn(musicBlocks, "clearExecutionTimers");
        Mouse.MouseList = [mouse];
        Mouse.AddedTurtles = [];
        await musicBlocks.ENDMOUSE;
        expect(clearSpy).toHaveBeenCalled();
        expect(Mouse.MouseList).not.toContain(mouse);
    });

    test("should call init(false) when last mouse ends", async () => {
        Mouse.MouseList = [mouse];
        Mouse.AddedTurtles = [];
        await musicBlocks.ENDMOUSE;
        expect(MusicBlocks.isRun).toBe(false);
    });

    test("should print a message", () => {
        musicBlocks.print("test message");
        expect(JSEditor.logConsole).toHaveBeenCalled();
        expect(globalActivity.textMsg).toHaveBeenCalledWith("test message");
    });

    test("should handle undefined message", () => {
        musicBlocks.print(undefined);
        expect(globalActivity.textMsg).toHaveBeenCalledWith("undefined");
    });

    test("should handle null message", () => {
        musicBlocks.print(null);
        expect(globalActivity.textMsg).toHaveBeenCalledWith("null");
    });

    test("should get X coordinate", () => {
        globalActivity.turtles.screenX2turtleX.mockReturnValue(10);
        expect(musicBlocks.X).toBe(10);
    });

    test("should get Y coordinate", () => {
        globalActivity.turtles.screenY2turtleY.mockReturnValue(20);
        expect(musicBlocks.Y).toBe(20);
    });

    test("should get HEADING", () => {
        musicBlocks.turtle.orientation = 90;
        expect(musicBlocks.HEADING).toBe(90);
    });

    test("should get PENSIZE", () => {
        musicBlocks.turtle.painter = { stroke: 5 };
        expect(musicBlocks.PENSIZE).toBe(5);
    });

    test("should get COLOR", () => {
        musicBlocks.turtle.painter = { color: "red" };
        expect(musicBlocks.COLOR).toBe("red");
    });

    test("should get SHADE", () => {
        musicBlocks.turtle.painter = { value: 50 };
        expect(musicBlocks.SHADE).toBe(50);
    });

    test("should get GREY", () => {
        musicBlocks.turtle.painter = { chroma: 75 };
        expect(musicBlocks.GREY).toBe(75);
    });

    describe("Heap helpers", () => {
        test("should get HEAP as JSON string", () => {
            globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [1, 2, 3];
            expect(musicBlocks.HEAP).toBe(JSON.stringify([1, 2, 3]));
        });

        test("should get HEAPLENGTH", () => {
            globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [1, 2, 3, 4];
            expect(musicBlocks.HEAPLENGTH).toBe(4);
        });

        test("should get HEAPEMPTY when heap is missing", () => {
            delete globalActivity.logo.turtleHeaps[musicBlocks.turIndex];
            expect(musicBlocks.HEAPEMPTY).toBe(true);
        });

        test("should emptyHeap", () => {
            globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [1, 2];
            musicBlocks.emptyHeap();
            expect(globalActivity.logo.turtleHeaps[musicBlocks.turIndex]).toEqual([]);
        });

        test("should reverseHeap", () => {
            globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [1, 2, 3];
            musicBlocks.reverseHeap();
            expect(globalActivity.logo.turtleHeaps[musicBlocks.turIndex]).toEqual([3, 2, 1]);
        });

        test("should setHeapEntry", () => {
            globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [];
            musicBlocks.setHeapEntry(2, 5);
            expect(globalActivity.logo.turtleHeaps[musicBlocks.turIndex]).toEqual([0, 5]);

            musicBlocks.setHeapEntry(3, "testString");
            expect(globalActivity.logo.turtleHeaps[musicBlocks.turIndex]).toEqual([
                0,
                5,
                "testString"
            ]);
        });

        test.each([NaN, Infinity, -Infinity])(
            "should reject non-finite setHeapEntry index %s without modifying the heap",
            nonFinite => {
                JSEditor.logConsole.mockClear();
                globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [1, 2, 3];
                musicBlocks.setHeapEntry(nonFinite, 99);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    "Heap index must be a number.",
                    "maroon"
                );
                expect(globalActivity.logo.turtleHeaps[musicBlocks.turIndex]).toEqual([1, 2, 3]);
                expect(Object.keys(globalActivity.logo.turtleHeaps[musicBlocks.turIndex])).toEqual([
                    "0",
                    "1",
                    "2"
                ]);
            }
        );

        test.each([NaN, Infinity, -Infinity])(
            "should keep an absent heap absent when setHeapEntry index is %s",
            nonFinite => {
                JSEditor.logConsole.mockClear();
                delete globalActivity.logo.turtleHeaps[musicBlocks.turIndex];
                musicBlocks.setHeapEntry(nonFinite, 99);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    "Heap index must be a number.",
                    "maroon"
                );
                expect(musicBlocks.turIndex in globalActivity.logo.turtleHeaps).toBe(false);
            }
        );

        test("should push to heap", () => {
            globalActivity.logo.turtleHeaps[musicBlocks.turIndex] = [1];
            musicBlocks.push(2);
            expect(globalActivity.logo.turtleHeaps[musicBlocks.turIndex]).toEqual([1, 2]);
        });
    });

    test("should get NOTEVALUE", () => {
        Singer.RhythmActions.getNoteValue.mockReturnValue(1);
        expect(musicBlocks.NOTEVALUE).toBe(1);
    });

    describe("PICKUP setter", () => {
        beforeEach(() => {
            Singer.MeterActions.setPickup.mockClear();
        });

        test("should set PICKUP with positive value", () => {
            musicBlocks.PICKUP = 2;
            expect(Singer.MeterActions.setPickup).toHaveBeenCalledWith(2, musicBlocks.turIndex);
        });

        test("should clamp negative PICKUP value to 0", () => {
            musicBlocks.PICKUP = -5;
            expect(Singer.MeterActions.setPickup).toHaveBeenCalledWith(0, musicBlocks.turIndex);
        });

        test("should allow PICKUP value of 0", () => {
            musicBlocks.PICKUP = 0;
            expect(Singer.MeterActions.setPickup).toHaveBeenCalledWith(0, musicBlocks.turIndex);
        });
    });

    test("should get WHOLENOTESPLAYED", () => {
        Singer.MeterActions.getWholeNotesPlayed.mockReturnValue(4);
        expect(musicBlocks.WHOLENOTESPLAYED).toBe(4);
    });

    test("should get BEATCOUNT", () => {
        Singer.MeterActions.getBeatCount.mockReturnValue(16);
        expect(musicBlocks.BEATCOUNT).toBe(16);
    });

    test("should get MEASURECOUNT", () => {
        Singer.MeterActions.getMeasureCount.mockReturnValue(4);
        expect(musicBlocks.MEASURECOUNT).toBe(4);
    });

    test("should get BPM", () => {
        Singer.MeterActions.getBPM.mockReturnValue(120);
        expect(musicBlocks.BPM).toBe(120);
    });

    test("should get BEATFACTOR", () => {
        Singer.MeterActions.getBeatFactor.mockReturnValue(1.5);
        expect(musicBlocks.BEATFACTOR).toBe(1.5);
    });

    test("should get CURRENTMETER", () => {
        Singer.MeterActions.getCurrentMeter.mockReturnValue("4/4");
        expect(musicBlocks.CURRENTMETER).toBe("4/4");
    });

    test("should get SCALARCHANGEINPITCH", () => {
        Singer.PitchActions.deltaPitch.mockReturnValue(2);
        expect(musicBlocks.SCALARCHANGEINPITCH).toBe(2);
    });

    test("should get CHANGEINPITCH", () => {
        Singer.PitchActions.deltaPitch.mockReturnValue(1);
        expect(musicBlocks.CHANGEINPITCH).toBe(1);
    });

    test("should get SCALARSTEPUP", () => {
        Singer.PitchActions.consonantStepSize.mockReturnValue(1);
        expect(musicBlocks.SCALARSTEPUP).toBe(1);
    });

    test("should get SCALARSTEPDOWN", () => {
        Singer.PitchActions.consonantStepSize.mockReturnValue(-1);
        expect(musicBlocks.SCALARSTEPDOWN).toBe(-1);
    });

    test("should set MOVABLEDO", () => {
        musicBlocks.MOVABLEDO = true;
        expect(Singer.IntervalsActions.setMovableDo).toHaveBeenCalledWith(
            true,
            musicBlocks.turIndex
        );
    });

    test("should get CURRENTKEY", () => {
        Singer.IntervalsActions.getCurrentKey.mockReturnValue("C");
        expect(musicBlocks.CURRENTKEY).toBe("C");
    });

    test("should get CURRENTMODE", () => {
        Singer.IntervalsActions.getCurrentMode.mockReturnValue("major");
        expect(musicBlocks.CURRENTMODE).toBe("major");
    });

    test("should get MODELENGTH", () => {
        Singer.IntervalsActions.getModeLength.mockReturnValue(7);
        expect(musicBlocks.MODELENGTH).toBe(7);
    });

    test("should set PANNING", () => {
        musicBlocks.PANNING = 0.5;
        expect(Singer.VolumeActions.setPanning).toHaveBeenCalledWith(0.5, musicBlocks.turIndex);
    });

    test("should set MASTERVOLUME", () => {
        musicBlocks.MASTERVOLUME = 0.8;
        expect(Singer.VolumeActions.setMasterVolume).toHaveBeenCalledWith(
            0.8,
            musicBlocks.turIndex
        );
    });

    test("should get MASTERVOLUME", () => {
        expect(musicBlocks.MASTERVOLUME).toBe(1.0);
    });

    describe("ENDFLOWCOMMAND edge cases", () => {
        beforeEach(() => {
            musicBlocks.turtle.waitTime = 0;
            musicBlocks.turtle.doWait = jest.fn();
            globalActivity.stage.dispatchEvent.mockClear();
        });

        test("should handle empty listeners array", async () => {
            musicBlocks.listeners = [];
            await musicBlocks.ENDFLOWCOMMAND;
            expect(globalActivity.stage.dispatchEvent).not.toHaveBeenCalled();
        });

        test("should handle null signal in listeners", async () => {
            musicBlocks.listeners = [null];
            await musicBlocks.ENDFLOWCOMMAND;
            expect(globalActivity.stage.dispatchEvent).not.toHaveBeenCalled();
        });

        test("should pop and dispatch last listener only", async () => {
            musicBlocks.listeners = ["first", "second"];
            await musicBlocks.ENDFLOWCOMMAND;
            expect(globalActivity.stage.dispatchEvent).toHaveBeenCalledWith("second");
            expect(musicBlocks.listeners).toEqual(["first"]);
        });

        test("should route delayed ENDFLOWCOMMAND through ManagedTimer when available", async () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            const mockTimer = {
                setTimeout: jest.fn((cb, delay) => {
                    cb();
                    return 202;
                })
            };
            globalActivity.logo._timerManager = mockTimer;

            musicBlocks.turtle.waitTime = 200;
            musicBlocks.listeners = ["signal"];

            await musicBlocks.ENDFLOWCOMMAND;

            expect(mockTimer.setTimeout).toHaveBeenCalledWith(expect.any(Function), 200);
            expect(globalActivity.stage.dispatchEvent).toHaveBeenCalledWith("signal");
            expect(musicBlocks.turtle.doWait).toHaveBeenCalledWith(0);

            globalActivity.logo._timerManager = originalTimerManager;
        });

        test("should fall back to setTimeout for ENDFLOWCOMMAND when timerManager is unavailable", async () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            delete globalActivity.logo._timerManager;

            jest.spyOn(musicBlocks, "_getTimerManager").mockReturnValueOnce(null);
            const setTimeoutSpy = jest.spyOn(global, "setTimeout");

            musicBlocks.turtle.waitTime = 50;
            await musicBlocks.ENDFLOWCOMMAND;

            expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 50);

            setTimeoutSpy.mockRestore();
            globalActivity.logo._timerManager = originalTimerManager;
        });
    });

    describe("print edge cases", () => {
        beforeEach(() => {
            globalActivity.textMsg.mockClear();
            JSEditor.logConsole.mockClear();
        });

        test("should convert number to string", () => {
            musicBlocks.print(42);
            expect(globalActivity.textMsg).toHaveBeenCalledWith("42");
        });

        test("should handle empty string", () => {
            musicBlocks.print("");
            expect(globalActivity.textMsg).toHaveBeenCalledWith("");
        });

        test("should handle boolean false", () => {
            musicBlocks.print(false);
            expect(globalActivity.textMsg).toHaveBeenCalledWith("false");
        });
    });

    describe("PICKUP setter edge cases", () => {
        beforeEach(() => {
            Singer.MeterActions.setPickup.mockClear();
        });

        test("should clamp negative value to 0", () => {
            musicBlocks.PICKUP = -5;
            expect(Singer.MeterActions.setPickup).toHaveBeenCalledWith(0, musicBlocks.turIndex);
        });

        test("should allow zero value", () => {
            musicBlocks.PICKUP = 0;
            expect(Singer.MeterActions.setPickup).toHaveBeenCalledWith(0, musicBlocks.turIndex);
        });
    });
    describe("MusicBlocks.run", () => {
        beforeEach(() => {
            Mouse.MouseList = [];
            jest.clearAllMocks();
        });

        test("should call prepSynths on logo", () => {
            MusicBlocks.run();
            expect(globalActivity.logo.prepSynths).toHaveBeenCalled();
        });

        test("should reset firstNoteTime to null", () => {
            globalActivity.logo.firstNoteTime = 100;
            MusicBlocks.run();
            expect(globalActivity.logo.firstNoteTime).toBeNull();
        });

        test("should run all mice in MouseList", () => {
            const mouse1 = { run: jest.fn(), turtle: { listeners: {} } };
            const mouse2 = { run: jest.fn(), turtle: { listeners: {} } };
            Mouse.MouseList = [mouse1, mouse2];

            MusicBlocks.run();

            expect(mouse1.run).toHaveBeenCalled();
            expect(mouse2.run).toHaveBeenCalled();
        });

        test("should run all mice when earlier mice finish synchronously via ENDMOUSE", () => {
            const makeTurtle = id => ({
                id,
                initTurtle: jest.fn(),
                doWait: jest.fn(),
                listeners: {}
            });
            globalActivity.turtles.getTurtleCount.mockReturnValueOnce(3);
            globalActivity.turtles.getTurtleCount.mockReturnValueOnce(3);
            globalActivity.turtles.getTurtleCount.mockReturnValueOnce(3);
            globalActivity.turtles.getTurtle.mockReturnValueOnce(makeTurtle(10));
            globalActivity.turtles.getTurtle.mockReturnValueOnce(makeTurtle(11));
            globalActivity.turtles.getTurtle.mockReturnValueOnce(makeTurtle(12));

            MusicBlocks.init(true);
            const ran = [];
            new Mouse(async mb => {
                ran.push("m0");
                return mb.ENDMOUSE;
            });
            new Mouse(async mb => {
                ran.push("m1");
                return mb.ENDMOUSE;
            });
            new Mouse(async mb => {
                ran.push("m2");
                return mb.ENDMOUSE;
            });

            MusicBlocks.run();

            expect(ran).toEqual(["m0", "m1", "m2"]);
            expect(Mouse.MouseList).toEqual([]);
            expect(MusicBlocks.isRun).toBe(false);
        });

        test("should run remaining pending mice when an earlier mouse finishes synchronously", async () => {
            const makeTurtle = id => ({
                id,
                initTurtle: jest.fn(),
                doWait: jest.fn(),
                listeners: {}
            });
            globalActivity.turtles.getTurtleCount.mockReturnValueOnce(2);
            globalActivity.turtles.getTurtleCount.mockReturnValueOnce(2);
            globalActivity.turtles.getTurtle.mockReturnValueOnce(makeTurtle(20));
            globalActivity.turtles.getTurtle.mockReturnValueOnce(makeTurtle(21));

            MusicBlocks.init(true);
            const ran = [];
            let finishPending;
            new Mouse(async mb => {
                ran.push("sync");
                return mb.ENDMOUSE;
            });
            const pendingMouse = new Mouse(async mb => {
                ran.push("pending");
                await new Promise(resolve => {
                    finishPending = resolve;
                });
                return mb.ENDMOUSE;
            });

            MusicBlocks.run();

            expect(ran).toEqual(["sync", "pending"]);
            expect(Mouse.MouseList).toEqual([pendingMouse]);
            expect(MusicBlocks.isRun).toBe(true);

            finishPending();
            await Promise.resolve();
            await Promise.resolve();

            expect(Mouse.MouseList).toEqual([]);
            expect(MusicBlocks.isRun).toBe(false);
        });

        test("should remove active listeners from turtles", () => {
            const mockListener = jest.fn();
            const mockMouse = {
                run: jest.fn(),
                turtle: {
                    listeners: { testEvent: mockListener }
                }
            };
            Mouse.MouseList = [mockMouse];

            MusicBlocks.run();

            expect(globalActivity.logo.stage.removeEventListener).toHaveBeenCalledWith(
                "testEvent",
                mockListener,
                false
            );
            expect(mockMouse.turtle.listeners).toEqual({});
        });

        test("should handle empty MouseList without error", () => {
            Mouse.MouseList = [];
            expect(() => MusicBlocks.run()).not.toThrow();
        });

        test("should handle null stage gracefully", () => {
            const originalStage = globalActivity.logo.stage;
            globalActivity.logo.stage = null;
            const mockMouse = {
                run: jest.fn(),
                turtle: { listeners: { testEvent: jest.fn() } }
            };
            Mouse.MouseList = [mockMouse];

            expect(() => MusicBlocks.run()).not.toThrow();
            expect(mockMouse.run).toHaveBeenCalled();

            globalActivity.logo.stage = originalStage;
        });

        test("should clear all listeners even with multiple events", () => {
            const mockMouse = {
                run: jest.fn(),
                turtle: {
                    listeners: {
                        event1: jest.fn(),
                        event2: jest.fn(),
                        event3: jest.fn()
                    }
                }
            };
            Mouse.MouseList = [mockMouse];

            MusicBlocks.run();

            expect(mockMouse.turtle.listeners).toEqual({});
        });
        test("should only remove own properties from listeners and ignore inherited ones", () => {
            const baseListeners = { inheritedSignal: jest.fn() };
            const turtleListeners = Object.create(baseListeners);
            turtleListeners.ownSignal = jest.fn();

            const mockMouse = {
                run: jest.fn(),
                turtle: { listeners: turtleListeners }
            };
            Mouse.MouseList = [mockMouse];

            MusicBlocks.run();

            expect(globalActivity.logo.stage.removeEventListener).toHaveBeenCalledWith(
                "ownSignal",
                turtleListeners.ownSignal,
                false
            );
            expect(globalActivity.logo.stage.removeEventListener).not.toHaveBeenCalledWith(
                "inheritedSignal",
                expect.any(Function),
                expect.any(Boolean)
            );
        });
    });

    describe("runCommand", () => {
        beforeEach(() => {
            musicBlocks.turtle.waitTime = 0;
            musicBlocks.turtle.doWait = jest.fn();
            MusicBlocks._methodList = {};
        });

        test("should execute _anonymous command with callback", async () => {
            const callback = jest.fn();
            await musicBlocks.runCommand("_anonymous", callback);
            expect(callback).toHaveBeenCalled();
        });

        test("should handle _anonymous command with undefined args", async () => {
            const result = await musicBlocks.runCommand("_anonymous", undefined);
            expect(result).toBeUndefined();
        });

        test("should call method from _methodList with args", async () => {
            const mockMethod = jest.fn().mockReturnValue("result");
            global.TestActions = { testMethod: mockMethod };
            MusicBlocks._methodList["TestActions"] = ["testMethod"];

            await musicBlocks.runCommand("testMethod", ["arg1", "arg2"]);
            expect(mockMethod).toHaveBeenCalledWith("arg1", "arg2");
        });

        test("should call method with no args when args is empty array", async () => {
            const mockMethod = jest.fn().mockReturnValue(42);
            global.TestActions = { noArgMethod: mockMethod };
            MusicBlocks._methodList["TestActions"] = ["noArgMethod"];

            const result = await musicBlocks.runCommand("noArgMethod", []);
            expect(mockMethod).toHaveBeenCalledWith();
            expect(result).toBe(42);
        });

        test("should reset turtle waitTime to 0 after command", async () => {
            musicBlocks.turtle.waitTime = 500;
            await musicBlocks.runCommand("_anonymous", undefined);
            expect(musicBlocks.turtle.doWait).toHaveBeenCalledWith(0);
        });

        test("should use Painter when className is Painter", async () => {
            const mockPainterMethod = jest.fn().mockReturnValue("painted");
            musicBlocks.turtle.painter = { draw: mockPainterMethod };
            MusicBlocks._methodList["Painter"] = ["draw"];

            const result = await musicBlocks.runCommand("draw", []);
            expect(mockPainterMethod).toHaveBeenCalled();
            expect(result).toBe("painted");
        });

        test("should route delayed command execution through ManagedTimer when available", async () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            const mockTimer = {
                setTimeout: jest.fn((cb, delay) => {
                    cb();
                    return 101;
                })
            };
            globalActivity.logo._timerManager = mockTimer;

            musicBlocks.turtle.waitTime = 300;
            const callback = jest.fn();
            await musicBlocks.runCommand("_anonymous", callback);

            expect(mockTimer.setTimeout).toHaveBeenCalledWith(expect.any(Function), 300);
            expect(callback).toHaveBeenCalled();
            expect(musicBlocks.turtle.doWait).toHaveBeenCalledWith(0);

            globalActivity.logo._timerManager = originalTimerManager;
        });

        test("should fall back to setTimeout when timerManager is unavailable", async () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            delete globalActivity.logo._timerManager;

            jest.spyOn(musicBlocks, "_getTimerManager").mockReturnValueOnce(null);
            const setTimeoutSpy = jest.spyOn(global, "setTimeout");

            musicBlocks.turtle.waitTime = 50;
            await musicBlocks.runCommand("_anonymous", undefined);

            expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 50);

            setTimeoutSpy.mockRestore();
            globalActivity.logo._timerManager = originalTimerManager;
        });
    });

    describe("_setExecutionTimeout", () => {
        test("should cancel existing _executionTimeout before scheduling a new timeout", () => {
            const clearSpy = jest.spyOn(musicBlocks, "_clearExecutionTimeout");
            musicBlocks._executionTimeout = 12345;

            const newId = musicBlocks._setExecutionTimeout(() => {}, 10);

            expect(clearSpy).toHaveBeenCalledWith(12345);
            musicBlocks._clearExecutionTimeout(newId);
        });
    });

    describe("_clearExecutionTimeout", () => {
        test("should clear timer via ManagedTimer when available and return early if found", () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            const mockTimer = {
                clearTimeout: jest.fn().mockReturnValue(true)
            };
            globalActivity.logo._timerManager = mockTimer;
            const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

            musicBlocks._clearExecutionTimeout(999);
            expect(mockTimer.clearTimeout).toHaveBeenCalledWith(999);
            expect(clearTimeoutSpy).not.toHaveBeenCalled();

            clearTimeoutSpy.mockRestore();
            globalActivity.logo._timerManager = originalTimerManager;
        });

        test("should fall back to global.clearTimeout if ManagedTimer does not find the timer", () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            const mockTimer = {
                clearTimeout: jest.fn().mockReturnValue(false)
            };
            globalActivity.logo._timerManager = mockTimer;
            const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

            musicBlocks._clearExecutionTimeout(999);
            expect(mockTimer.clearTimeout).toHaveBeenCalledWith(999);
            expect(clearTimeoutSpy).toHaveBeenCalledWith(999);

            clearTimeoutSpy.mockRestore();
            globalActivity.logo._timerManager = originalTimerManager;
        });

        test("should clear timer via clearTimeout fallback when timerManager is unavailable", () => {
            jest.spyOn(musicBlocks, "_getTimerManager").mockReturnValueOnce(null);
            const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

            musicBlocks._clearExecutionTimeout(888);
            expect(clearTimeoutSpy).toHaveBeenCalledWith(888);

            clearTimeoutSpy.mockRestore();
        });

        test("should do nothing if id is null or undefined", () => {
            const originalTimerManager = globalActivity.logo._timerManager;
            const mockTimer = {
                clearTimeout: jest.fn()
            };
            globalActivity.logo._timerManager = mockTimer;

            musicBlocks._clearExecutionTimeout(null);
            musicBlocks._clearExecutionTimeout(undefined);
            expect(mockTimer.clearTimeout).not.toHaveBeenCalled();

            globalActivity.logo._timerManager = originalTimerManager;
        });
    });

    describe("clearExecutionTimers", () => {
        test("should clear _executionTimeout and reset it to null", () => {
            const clearSpy = jest.spyOn(musicBlocks, "_clearExecutionTimeout");
            musicBlocks._executionTimeout = 777;

            musicBlocks.clearExecutionTimers();

            expect(clearSpy).toHaveBeenCalledWith(777);
            expect(musicBlocks._executionTimeout).toBeNull();
        });

        test("should invoke _timerManager.clearAll() when an instance timer manager exists", () => {
            const mockInstanceTimer = { clearAll: jest.fn() };
            musicBlocks._timerManager = mockInstanceTimer;

            musicBlocks.clearExecutionTimers();

            expect(mockInstanceTimer.clearAll).toHaveBeenCalled();
        });
    });

    describe("MusicBlocks.init", () => {
        test("should initialize the API method list and set isRun to true when start is true", () => {
            MusicBlocks.init(true);

            expect(MusicBlocks.isRun).toBe(true);
            expect(MusicBlocks._methodList["Painter"]).toContain("method1");
            expect(MusicBlocks._methodList["Painter"]).not.toContain("constructor");
            expect(MusicBlocks._methodList["Turtle.DictActions"]).toContain("dictMethod");
            expect(MusicBlocks._methodList["Singer.ToneActions"]).toContain("toneMethod");
        });

        test("should clean up added turtles, clear state, and set isRun to false when start is false", () => {
            const mockTurtle = { container: { visible: true }, inTrash: false };
            Mouse.AddedTurtles = [mockTurtle];
            globalActivity.turtles.getIndexOfTurtle.mockReturnValue(5);

            MusicBlocks.init(false);

            expect(MusicBlocks.isRun).toBe(false);
            expect(MusicBlocks._methodList).toEqual({});
            expect(mockTurtle.container.visible).toBe(false);
            expect(mockTurtle.inTrash).toBe(true);
            expect(globalActivity.turtles.removeTurtle).toHaveBeenCalledWith(5);
            expect(MusicBlocks._blockNo).toBe(-1);
            expect(Mouse.MouseList).toEqual([]);
            expect(Mouse.TurtleMouseMap).toEqual({});
            // AddedTurtles is pushed to on every run, so it has to be reset
            // alongside its siblings or it keeps the removed turtles alive.
            expect(Mouse.AddedTurtles).toEqual([]);
        });

        test("should clear pending execution timers on all active mice when start is false", () => {
            const mockClearTimers = jest.fn();
            const mockMouse = { MB: { clearExecutionTimers: mockClearTimers } };
            Mouse.MouseList = [mockMouse];

            MusicBlocks.init(false);

            expect(mockClearTimers).toHaveBeenCalledTimes(1);
            expect(Mouse.MouseList).toEqual([]);
        });
    });

    describe("MusicBlocks.run", () => {
        test("should clear pending execution timers on active mice when starting run", () => {
            const mockClearTimers = jest.fn();
            const mockMouse = {
                MB: { clearExecutionTimers: mockClearTimers },
                turtle: { listeners: {} },
                run: jest.fn()
            };
            Mouse.MouseList = [mockMouse];

            MusicBlocks.run();

            expect(mockClearTimers).toHaveBeenCalledTimes(1);
            expect(mockMouse.run).toHaveBeenCalledTimes(1);
        });
    });

    describe("ENDMOUSE cleanup", () => {
        test("does not remove another mouse from Mouse.MouseList when this.mouse is absent", async () => {
            const otherMouse = { id: "activeMouse" };
            Mouse.MouseList = [otherMouse];
            await mouse.MB.ENDMOUSE;
            expect(Mouse.MouseList).toEqual([otherMouse]);
        });
    });
});
