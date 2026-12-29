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
