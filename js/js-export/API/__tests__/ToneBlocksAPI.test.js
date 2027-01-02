/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 omsuneri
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

const JSInterface = {
    validateArgs: jest.fn()
};
global.JSInterface = JSInterface;
const ToneBlocksAPI = require("../ToneBlocksAPI");
global.MusicBlocks = { BLK: "mockBlock" };

describe("ToneBlocksAPI", () => {
    let toneBlocksAPI;

    beforeEach(() => {
        toneBlocksAPI = new ToneBlocksAPI();
        toneBlocksAPI.turIndex = 1;
        toneBlocksAPI.ENDFLOWCOMMAND = "end";
        toneBlocksAPI.runCommand = jest.fn();
    });

    test("setInstrument calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue(["piano", mockFlow]);

        const result = await toneBlocksAPI.setInstrument("piano", mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("setInstrument", ["piano", mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("setTimbre", [
            "piano",
            toneBlocksAPI.turIndex,
            global.MusicBlocks.BLK
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("nested setInstrument calls get their own block number", async () => {
        let blockNo = 0;
        const savedMusicBlocks = global.MusicBlocks;
        global.MusicBlocks = {
            get BLK() {
                return "B" + blockNo++;
            }
        };
        JSInterface.validateArgs.mockImplementation((_name, args) => args);

        await toneBlocksAPI.setInstrument("piano", async () => {
            await toneBlocksAPI.setInstrument("piano", async () => {});
        });

        expect(toneBlocksAPI.runCommand.mock.calls).toEqual([
            ["setTimbre", ["piano", 1, "B0"]],
            ["setTimbre", ["piano", 1, "B1"]]
        ]);
        global.MusicBlocks = savedMusicBlocks;
        JSInterface.validateArgs.mockReset();
    });

    test("doVibrato calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([0.5, 2, mockFlow]);

        const result = await toneBlocksAPI.doVibrato(0.5, 2, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doVibrato", [0.5, 2, mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doVibrato", [
            0.5,
            2,
            toneBlocksAPI.turIndex
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("doChorus calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([1.2, 0.3, 0.7, mockFlow]);

        const result = await toneBlocksAPI.doChorus(1.2, 0.3, 0.7, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doChorus", [
            1.2,
            0.3,
            0.7,
            mockFlow
        ]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doChorus", [
            1.2,
            0.3,
            0.7,
            toneBlocksAPI.turIndex
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("doPhaser calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([0.8, 2, 440, mockFlow]);

        const result = await toneBlocksAPI.doPhaser(0.8, 2, 440, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doPhaser", [0.8, 2, 440, mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doPhaser", [
            0.8,
            2,
            440,
            toneBlocksAPI.turIndex
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("doTremolo calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([4, 0.5, mockFlow]);

        const result = await toneBlocksAPI.doTremolo(4, 0.5, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doTremolo", [4, 0.5, mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doTremolo", [
            4,
            0.5,
            toneBlocksAPI.turIndex
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("doDistortion calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([0.8, mockFlow]);

        const result = await toneBlocksAPI.doDistortion(0.8, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doDistortion", [0.8, mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doDistortion", [
            0.8,
            toneBlocksAPI.turIndex
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("doPitchShift calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([7, mockFlow]);

        const result = await toneBlocksAPI.doPitchShift(7, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doPitchShift", [7, mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doPitchShift", [
            7,
            toneBlocksAPI.turIndex
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });

    test("doPitchShift cleans up when the flow callback rejects", async () => {
        const error = new Error("flow failed");
        const mockFlow = jest.fn().mockRejectedValue(error);
        JSInterface.validateArgs.mockReturnValue([7, mockFlow]);
        const getEndCommand = jest.fn(() => Promise.resolve("end"));
        Object.defineProperty(toneBlocksAPI, "ENDFLOWCOMMAND", {
            configurable: true,
            get: getEndCommand
        });

        await expect(toneBlocksAPI.doPitchShift(7, mockFlow)).rejects.toBe(error);

        expect(mockFlow).toHaveBeenCalledTimes(1);
        expect(getEndCommand).toHaveBeenCalledTimes(1);
    });

    test("doPitchShift restores the previous shift through the real cleanup path", async () => {
        const saved = {
            Singer: global.Singer,
            Mouse: global.Mouse,
            MusicBlocks: global.MusicBlocks,
            importMembers: global.importMembers,
            globalActivity: global.globalActivity,
            safeNumber: global.safeNumber,
            last: global.last,
            translation: global._,
            noInputErrorMsg: global.NOINPUTERRORMSG
        };
        const savedWindow =
            typeof window !== "undefined"
                ? { Mouse: window.Mouse, MusicBlocks: window.MusicBlocks }
                : null;
        const stageListeners = {};
        const stage = {
            addEventListener: jest.fn((name, listener) => {
                stageListeners[name] = listener;
            }),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(name => {
                if (stageListeners[name]) stageListeners[name]();
            })
        };
        const turtle = {
            waitTime: 0,
            doWait: jest.fn(),
            listeners: {},
            singer: { pitchShift: [5] }
        };
        const { Logo } = require("../../../logo");
        const activity = {
            turtles: { ithTurtle: () => turtle },
            blocks: { blockList: {} },
            logo: {
                stage,
                turtles: { ithTurtle: () => turtle },
                blockList: {},
                setClampListener: Logo.prototype.setClampListener,
                constructListenerName: jest.fn((prefix, blk, idx) => `_${prefix}_${idx}_${blk}`),
                setTurtleListener: jest.fn((idx, name, listener) => {
                    turtle.listeners[name] = listener;
                    stageListeners[name] = listener;
                })
            },
            errorMsg: jest.fn()
        };
        const mouse = { turtle };
        const timerManager = {
            setTimeout: jest.fn(callback => {
                callback();
                return 1;
            }),
            clearTimeout: jest.fn(),
            clearAll: jest.fn()
        };
        let MusicBlocks;

        try {
            const setupToneActions = require("../../../turtleactions/ToneActions");
            ({ MusicBlocks } = require("../../export"));
            global.MusicBlocks.isRun = true;
            global.Singer = { ToneActions: {} };
            global.Mouse = { getMouseFromTurtle: () => mouse };
            global.importMembers = jest.fn((target, className) => {
                if (className === "ToneBlocksAPI") {
                    target.doPitchShift = ToneBlocksAPI.prototype.doPitchShift;
                }
            });
            global.globalActivity = {
                stage,
                logo: { _timerManager: timerManager },
                turtles: { getIndexOfTurtle: () => 1 }
            };
            global.safeNumber = require("../../../utils/utils-logic").safeNumber;
            global.last = require("../../../utils/utils-logic").last;
            global._ = msg => msg;
            global.NOINPUTERRORMSG = "Missing input";
            setupToneActions(activity);

            const blocks = new MusicBlocks(mouse);
            mouse.MB = blocks;
            MusicBlocks._methodList = { "Singer.ToneActions": ["doPitchShift"] };
            const error = new Error("flow failed");
            const mockFlow = jest.fn().mockRejectedValue(error);
            JSInterface.validateArgs.mockReturnValue([7, mockFlow]);

            await expect(blocks.doPitchShift(7, mockFlow)).rejects.toBe(error);

            expect(turtle.singer.pitchShift).toEqual([5]);
            expect(blocks.listeners).toEqual([]);
            expect(stage.dispatchEvent).toHaveBeenCalledTimes(1);
        } finally {
            if (MusicBlocks) {
                MusicBlocks._methodList = {};
            }
            global.Singer = saved.Singer;
            global.Mouse = saved.Mouse;
            global.MusicBlocks = saved.MusicBlocks;
            global.importMembers = saved.importMembers;
            global.globalActivity = saved.globalActivity;
            global.safeNumber = saved.safeNumber;
            global.last = saved.last;
            global._ = saved.translation;
            global.NOINPUTERRORMSG = saved.noInputErrorMsg;
            if (savedWindow) {
                window.Mouse = savedWindow.Mouse;
                window.MusicBlocks = savedWindow.MusicBlocks;
            }
        }
    });

    test("doHarmonic calls runCommand with validated arguments", async () => {
        const mockFlow = jest.fn();
        JSInterface.validateArgs.mockReturnValue([3, mockFlow]);

        const result = await toneBlocksAPI.doHarmonic(3, mockFlow);

        expect(JSInterface.validateArgs).toHaveBeenCalledWith("doHarmonic", [3, mockFlow]);
        expect(toneBlocksAPI.runCommand).toHaveBeenCalledWith("doHarmonic", [
            3,
            toneBlocksAPI.turIndex,
            MusicBlocks.BLK
        ]);
        expect(mockFlow).toHaveBeenCalled();
        expect(result).toBe(toneBlocksAPI.ENDFLOWCOMMAND);
    });
});
