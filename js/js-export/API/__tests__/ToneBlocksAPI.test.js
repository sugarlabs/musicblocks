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

    test("evaluates ENDFLOWCOMMAND in finally when nested flow rejects after a null placeholder", async () => {
        const listeners = [];
        const dispatched = [];
        JSInterface.validateArgs.mockImplementation((_name, args) => args);
        toneBlocksAPI.runCommand = jest.fn(async command => {
            if (command === "doDistortion") {
                listeners.push("_distortion_outer");
            } else if (command === "doVibrato") {
                // Simulate ToneActions.doVibrato pushing a null placeholder on validation exit.
                listeners.push(null);
            }
        });
        Object.defineProperty(toneBlocksAPI, "ENDFLOWCOMMAND", {
            get() {
                return Promise.resolve().then(() => {
                    const signal = listeners.pop();
                    if (signal !== null && signal !== undefined) {
                        dispatched.push(signal);
                    }
                });
            },
            configurable: true
        });

        await toneBlocksAPI.doDistortion(0.5, async () => {
            await expect(
                toneBlocksAPI.doVibrato(0, 5, async () => {
                    throw new Error("callback failure");
                })
            ).rejects.toThrow("callback failure");
        });

        expect(listeners).toEqual([]);
        expect(dispatched).toEqual(["_distortion_outer"]);
        JSInterface.validateArgs.mockReset();
    });

    test("each clamp method still runs ENDFLOWCOMMAND when its callback rejects", async () => {
        const invocations = [
            ["setInstrument", ["piano"]],
            ["doVibrato", [0.5, 2]],
            ["doChorus", [1.2, 0.3, 0.7]],
            ["doPhaser", [0.8, 2, 440]],
            ["doTremolo", [4, 0.5]],
            ["doDistortion", [0.8]],
            ["doHarmonic", [3]]
        ];
        JSInterface.validateArgs.mockImplementation((_name, args) => args);

        for (const [method, args] of invocations) {
            const endFlowGetter = jest.fn(() => Promise.resolve("end"));
            Object.defineProperty(toneBlocksAPI, "ENDFLOWCOMMAND", {
                get: endFlowGetter,
                configurable: true
            });
            await expect(
                toneBlocksAPI[method](...args, async () => {
                    throw new Error("boom");
                })
            ).rejects.toThrow("boom");
            expect(endFlowGetter).toHaveBeenCalledTimes(1);
        }

        JSInterface.validateArgs.mockReset();
    });

    test("rejection cleanup pops and dispatches listener without cancelling a pending command timer", async () => {
        const prevActivity = global.globalActivity;
        const dispatched = [];
        global.globalActivity = { stage: { dispatchEvent: sig => dispatched.push(sig) } };
        JSInterface.validateArgs.mockImplementation((_name, args) => args);

        let endFlowCalls = 0;
        let timerCancelled = false;
        let resolvePending;
        const pendingCommand = new Promise(resolve => {
            resolvePending = resolve;
        });

        toneBlocksAPI.listeners = ["_distortion_outer"];
        toneBlocksAPI.runCommand = jest.fn(async command => {
            if (command === "doVibrato") {
                toneBlocksAPI.listeners.push("_vibrato_inner");
            }
        });
        Object.defineProperty(toneBlocksAPI, "ENDFLOWCOMMAND", {
            get() {
                endFlowCalls++;
                // Normal ENDFLOWCOMMAND cancels any pending shared timer before starting a new one.
                timerCancelled = true;
                return Promise.resolve().then(() => {
                    const sig = toneBlocksAPI.listeners.pop();
                    if (sig) dispatched.push(sig);
                });
            },
            configurable: true
        });

        try {
            await toneBlocksAPI.doDistortion(0.5, async () => {
                await expect(
                    toneBlocksAPI.doVibrato(10, 5, async () => {
                        await Promise.all([pendingCommand, Promise.reject(new Error("boom"))]);
                    })
                ).rejects.toThrow("boom");
                expect(endFlowCalls).toBe(0);
                expect(timerCancelled).toBe(false);
                resolvePending("done");
                await expect(pendingCommand).resolves.toBe("done");
            });

            expect(endFlowCalls).toBe(1);
            expect(toneBlocksAPI.listeners).toEqual([]);
            expect(dispatched).toEqual(["_vibrato_inner", "_distortion_outer"]);
        } finally {
            global.globalActivity = prevActivity;
            JSInterface.validateArgs.mockReset();
        }
    });
});
