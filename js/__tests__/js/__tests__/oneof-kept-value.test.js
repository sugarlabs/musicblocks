/**
 * @license
 * Music Blocks
 * Copyright (C) 2026 Music Blocks Contributors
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

// logo.js builds these on load, so they have to exist before it is required.
global._ = str => str;
global.Notation = jest.fn().mockImplementation(() => ({
    notationStaging: {},
    notationDrumStaging: {},
    pickupPoint: {},
    pickupPOW2: {},
    doUpdateNotation: jest.fn(),
    notationInsertTie: jest.fn(),
    notationInsertDrumTie: jest.fn()
}));
global.Synth = jest.fn().mockImplementation(() => ({
    newTone: jest.fn(),
    createDefaultSynth: jest.fn(),
    loadSynth: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    stopSound: jest.fn(),
    disposeAllInstruments: jest.fn(),
    changeInTemperament: false,
    recorder: null,
    transport: {
        isAvailable: false,
        start: jest.fn(),
        stop: jest.fn(),
        cancel: jest.fn(),
        clear: jest.fn(),
        schedule: () => null
    }
}));
global.Singer = {
    setSynthVolume: jest.fn(),
    setMasterVolume: jest.fn(),
    resetMasterVolume: jest.fn(),
    clearPitchToFrequencyCache: jest.fn(),
    masterBPM: 90,
    defaultBPMFactor: 1,
    masterVolume: [50]
};
global.instruments = {};
global.instrumentsFilters = {};
global.instrumentsEffects = {};
global.DEFAULTVOICE = "electronic synth";
global.StatusMatrix = jest.fn();
global.last = arr => arr[arr.length - 1];
global.getIntervalDirection = jest.fn(() => 1);
global.getIntervalNumber = jest.fn(() => 5);
global.mixedNumber = jest.fn(n => n.toString());
global.rationalToFraction = jest.fn(n => [1, Math.round(1 / n)]);
global.doStopVideoCam = jest.fn();
global.CAMERAVALUE = "camera:";
global.VIDEOVALUE = "video:";
global.doUseCamera = jest.fn();
global.delayExecution = jest.fn(() => Promise.resolve());
global.getStatsFromNotation = jest.fn();
global.Tone = { UserMedia: jest.fn().mockImplementation(() => ({ open: jest.fn() })) };

jest.mock("tone", () => ({
    UserMedia: jest.fn().mockImplementation(() => ({ open: jest.fn() }))
}));

const { Logo } = require("../logo");

/**
 * A logo holding one block: a one-of whose argument counts how often it runs.
 *
 * @param {Function} arg - The block's argument function.
 * @returns {Object} The logo.
 */
const buildLogo = arg => {
    const logo = Object.create(Logo.prototype);
    logo.deps = { errorHandler: jest.fn(), utils: {} };
    logo.turtles = { ithTurtle: jest.fn(() => ({ parameterQueue: [] })) };
    logo.blockList = [
        null,
        {
            name: "oneOf",
            protoblock: { arg, parameter: false },
            connections: [0],
            value: null
        }
    ];
    logo._argValues = null;
    logo._keptValues = null;
    return logo;
};

describe("a one-of block's value for a graphics block in a Note", () => {
    test("is recorded while the note's blocks run", () => {
        const logo = buildLogo(() => 7);
        logo._argValues = new Map();

        expect(logo.parseArg(logo, 0, 1, 0)).toBe(7);
        // Playback reads this instead of picking a choice again.
        expect(logo._argValues.get(1)).toBe(7);
    });

    test("is what playback uses, so the block does not pick a second time", () => {
        const arg = jest.fn(() => 7);
        const logo = buildLogo(arg);
        logo._argValues = new Map();
        logo.parseArg(logo, 0, 1, 0);
        expect(arg).toHaveBeenCalledTimes(1);

        logo._argValues = null;
        logo._keptValues = new Map([[1, 7]]);

        expect(logo.parseArg(logo, 0, 1, 0)).toBe(7);
        expect(arg).toHaveBeenCalledTimes(1);
    });
});
