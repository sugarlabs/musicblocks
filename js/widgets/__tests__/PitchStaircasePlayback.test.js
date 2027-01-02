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

global.ManagedTimer = require("../../utils/ManagedTimer");
global.PitchStaircaseTimers = require("../PitchStaircaseTimers.js");
global.PitchStaircaseLayout = require("../PitchStaircaseLayout.js");
global.PitchStaircaseSteps = require("../PitchStaircaseSteps.js");
global.PitchStaircasePlayback = require("../PitchStaircasePlayback.js");
global.PitchStaircaseSave = require("../PitchStaircaseSave.js");
global.PitchStaircaseWindow = require("../PitchStaircaseWindow.js");
global.PitchStaircase = require("../pitchstaircase.js");

global._ = msg => msg;
global.SYNTHSVG = "<svg>SVGWIDTH XSCALE STOKEWIDTH</svg>";
global.base64Encode = s => s;
global.clampNumber = require("../../utils/utils-logic.js").clampNumber;
global.platformColor = { selectorBackgroundHOVER: "#e0e0e0" };
global.frequencyToPitch = () => ["B", 4, 4];
global.DEFAULTVOICE = "electronic synth";

const PitchStaircasePlayback = global.PitchStaircasePlayback;
const METHODS = [
    "_playOne",
    "_stopRow",
    "_playAll",
    "_stopChord",
    "playUpAndDown",
    "_playNext",
    "_stopScale"
];

describe("PitchStaircasePlayback", () => {
    let psc;
    let synth;

    const playCellOf = i => psc._stepTables[i].rows[0].cells[0];
    const stepCellOf = i => psc._stepTables[i].rows[0].cells[1];
    const makeButton = () => {
        const button = document.createElement("td");
        button.classList.add("pitch-staircase-btn");
        return button;
    };
    const iconOf = button => button.querySelector("img").getAttribute("src");
    const playedFrequencies = () => synth.trigger.mock.calls.map(call => call[1]);

    beforeEach(() => {
        jest.useFakeTimers();
        psc = new PitchStaircase();
        synth = { trigger: jest.fn(), stopSound: jest.fn() };
        psc.activity = { logo: { synth } };
        psc._pscTable = document.createElement("table");
        psc._cellScale = 1;
        psc._playAllButton = makeButton();
        psc._playScaleButton = makeButton();
        // 5:4 and 3:2 above A3, which are between notes.
        psc.Stairs = [
            ["E", 4, 330, 2, 3, 220, 220],
            ["C#", 4, 275, 4, 5, 220, 220],
            ["A", 3, 220, 1, 1, 220, 220]
        ];
        psc._makeStairs();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe("editing during playback", () => {
        beforeEach(() => {
            psc._history = [];
            psc._musicRatio1 = { value: "3" };
            psc._musicRatio2 = { value: "2" };
        });

        test("adding a higher stair cancels queued scale notes until a fresh play", () => {
            psc.playUpAndDown();
            stepCellOf(0).click();

            expect(psc.Stairs[0][2]).toBe(495);
            expect(synth.stopSound).toHaveBeenCalledWith(0, DEFAULTVOICE, [330, 275, 220]);
            expect(psc._isPlayingScale).toBe(false);
            jest.runAllTimers();
            expect(playedFrequencies()).toEqual([[220]]);
            expect(psc._pscTable.querySelector(".active")).toBeNull();

            psc.playUpAndDown();
            jest.advanceTimersByTime(3000);
            expect(playedFrequencies().slice(1)).toEqual([[220], [275], [330], [495]]);
        });

        test("editing a chord releases the original frequencies and resets the button", () => {
            psc._playAll();
            stepCellOf(0).click();

            expect(synth.stopSound).toHaveBeenCalledWith(0, DEFAULTVOICE, [330, 275, 220]);
            expect(psc._isPlayingAll).toBe(false);
            expect(iconOf(psc._playAllButton)).toContain("play-chord.svg");
        });

        test("an out-of-range frequency keeps the scale playing", () => {
            psc._musicRatio1.value = "1000";
            psc.playUpAndDown();
            stepCellOf(0).click();
            jest.advanceTimersByTime(1000);
            expect(playedFrequencies()).toEqual([[220], [275]]);
            expect(synth.stopSound).not.toHaveBeenCalled();
        });

        test.each(["scale", "chord"])("an imprecise ratio keeps the %s playing", mode => {
            const stairs = psc.Stairs.map(stair => stair.slice());
            psc.activity.textMsg = jest.fn();
            // Almost 1:1 keeps the frequency in range, but the numerator exceeds MAX_SAFE_INTEGER.
            psc._musicRatio1.value = "9007199254740992";
            psc._musicRatio2.value = "9007199254740991";
            if (mode === "scale") {
                psc.playUpAndDown();
            } else {
                psc._playAll();
            }
            stepCellOf(2).click();

            expect(psc.activity.textMsg).toHaveBeenCalledWith(
                "Ratio exceeds maximum supported precision.",
                3000
            );
            expect(psc.Stairs).toEqual(stairs);
            expect(psc._history).toEqual([]);
            expect(synth.stopSound).not.toHaveBeenCalled();
            if (mode === "scale") {
                jest.advanceTimersByTime(1000);
                expect(playedFrequencies()).toEqual([[220], [275]]);
            } else {
                jest.advanceTimersByTime(999);
                expect(psc._isPlayingAll).toBe(true);
                expect(stepCellOf(2).classList.contains("active")).toBe(true);
                jest.advanceTimersByTime(1);
                expect(psc._isPlayingAll).toBe(false);
                expect(iconOf(psc._playAllButton)).toContain("play-chord.svg");
            }
        });
    });

    test("holds exactly the methods moved out of PitchStaircase", () => {
        const names = Object.getOwnPropertyNames(PitchStaircasePlayback.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on PitchStaircase.prototype", () => {
        expect(PitchStaircase.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(PitchStaircase.prototype[name]).toBe(PitchStaircasePlayback.prototype[name]);
            expect(Object.getOwnPropertyDescriptor(PitchStaircase.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    describe("one stair", () => {
        test("plays for a second, then resets", () => {
            psc._playOne(stepCellOf(1), playCellOf(1));

            expect(playedFrequencies()).toEqual([275]);
            expect(stepCellOf(1).classList.contains("active")).toBe(true);
            expect(iconOf(playCellOf(1))).toBe("header-icons/stop-button.svg");

            jest.advanceTimersByTime(1000);
            expect(stepCellOf(1).classList.contains("active")).toBe(false);
            expect(iconOf(playCellOf(1))).toBe("header-icons/play-button.svg");
            expect(psc._playingRowIndex).toBeNull();
        });

        test("playing another stair stops the first one", () => {
            psc._playOne(stepCellOf(0), playCellOf(0));
            jest.advanceTimersByTime(500);
            psc._playOne(stepCellOf(2), playCellOf(2));

            expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", 330);
            expect(stepCellOf(0).classList.contains("active")).toBe(false);
            expect(iconOf(playCellOf(0))).toBe("header-icons/play-button.svg");

            // The first stair's timeout must not reset the second while it still plays.
            jest.advanceTimersByTime(600);
            expect(psc._playingRowIndex).toBe(2);
            playCellOf(2).onclick();
            expect(synth.stopSound).toHaveBeenLastCalledWith(0, "electronic synth", 220);
            expect(synth.trigger).toHaveBeenCalledTimes(2);
        });

        test("_stopRow does nothing to the table if the rows were rebuilt", () => {
            psc._playOne(stepCellOf(1), playCellOf(1));
            psc._stepTables = [];

            expect(() => psc._stopRow()).not.toThrow();
            expect(psc._playingRowIndex).toBeNull();
        });
    });

    describe("chord", () => {
        test("plays every stair once, at its own frequency", () => {
            psc._playAll();

            expect(synth.trigger).toHaveBeenCalledTimes(1);
            expect(playedFrequencies()).toEqual([[330, 275, 220]]);
            expect(iconOf(psc._playAllButton)).toBe("header-icons/stop-button.svg");
            [0, 1, 2].forEach(i => expect(stepCellOf(i).classList.contains("active")).toBe(true));
        });

        test("resets after a second", () => {
            psc._playAll();
            jest.advanceTimersByTime(1000);

            expect(psc._isPlayingAll).toBe(false);
            expect(iconOf(psc._playAllButton)).toBe("header-icons/play-chord.svg");
            [0, 1, 2].forEach(i => expect(stepCellOf(i).classList.contains("active")).toBe(false));
        });

        test("doesn't trigger anything with no stairs", () => {
            psc.Stairs = [];
            psc._makeStairs();

            psc._playAll();

            expect(synth.trigger).not.toHaveBeenCalled();
            expect(psc._isPlayingAll).toBe(false);
            expect(psc._playAllButton.querySelector("img")).toBeNull();
        });

        test("handles rebuilt or closed table before chord timeout fires", () => {
            psc._playAll();
            psc._stepTables = [];
            expect(() => jest.advanceTimersByTime(1000)).not.toThrow();
            expect(psc._isPlayingAll).toBe(false);

            psc._makeStairs();
            psc._playAll();
            psc.closed = true;
            expect(() => jest.advanceTimersByTime(1000)).not.toThrow();
        });

        test("_stopChord stops it early", () => {
            psc._playAll();
            psc._stopChord();

            expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", [330, 275, 220]);
            expect(psc._isPlayingAll).toBe(false);
            expect(psc._playAllTimeout).toBeNull();
            expect(iconOf(psc._playAllButton)).toBe("header-icons/play-chord.svg");
        });

        test("_stopChord handles missing step table entries without throwing", () => {
            psc._playAll();
            psc._stepTables = [];

            expect(() => psc._stopChord()).not.toThrow();
            expect(psc._isPlayingAll).toBe(false);
        });
    });

    describe("scale", () => {
        test("plays up from the lowest stair and back down, at the stairs' frequencies", () => {
            psc.playUpAndDown();
            jest.advanceTimersByTime(10000);

            expect(playedFrequencies()).toEqual([[220], [275], [330], [330], [275], [220]]);
            expect(psc._isPlayingScale).toBe(false);
            expect(iconOf(psc._playScaleButton)).toBe("header-icons/play-scale.svg");
        });

        test("does nothing with no stairs", () => {
            psc.Stairs = [];
            psc._makeStairs();

            expect(() => psc.playUpAndDown()).not.toThrow();
            expect(synth.trigger).not.toHaveBeenCalled();
            expect(psc._isPlayingScale).toBe(false);
        });

        test("plays a single stair down and back up", () => {
            psc.Stairs = [["A", 3, 220, 1, 1, 220, 220]];
            psc._makeStairs();

            psc.playUpAndDown();
            jest.advanceTimersByTime(10000);

            expect(playedFrequencies()).toEqual([[220], [220]]);
        });

        test("_stopScale stops it before the next stair", () => {
            psc.playUpAndDown();
            jest.advanceTimersByTime(1000);
            psc._stopScale();
            jest.advanceTimersByTime(10000);

            expect(synth.trigger).toHaveBeenCalledTimes(2);
            expect(synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", [330, 275, 220]);
            expect(psc._isPlayingScale).toBe(false);
            [0, 1, 2].forEach(i => expect(stepCellOf(i).classList.contains("active")).toBe(false));
        });

        test("stops when the widget closes", () => {
            psc.playUpAndDown();
            psc.closed = true;
            jest.advanceTimersByTime(10000);

            expect(synth.trigger).toHaveBeenCalledTimes(1);
        });

        test("tracks scale timeouts even without a scale toolbar button", () => {
            psc._playScaleButton = null;
            psc.playUpAndDown();
            jest.advanceTimersByTime(1000);
            expect(psc._scaleStepTimeout).not.toBeNull();

            psc._stopScale();
            expect(psc._scaleStepTimeout).toBeNull();
            expect(psc._isPlayingScale).toBe(false);

            // Restart immediately so any uncancelled callback would interfere after _scaleStopped resets.
            synth.trigger.mockClear();
            psc.playUpAndDown();
            jest.advanceTimersByTime(10000);

            expect(playedFrequencies()).toEqual([[220], [275], [330], [330], [275], [220]]);
            expect(psc._isPlayingScale).toBe(false);
        });
    });

    describe("mode switching", () => {
        test("starting chord stops active scale and single stair", () => {
            psc.playUpAndDown();
            psc._playAll();

            expect(psc._isPlayingScale).toBe(false);
            expect(iconOf(psc._playScaleButton)).toBe("header-icons/play-scale.svg");
            expect(psc._isPlayingAll).toBe(true);

            jest.advanceTimersByTime(1000);
            expect(synth.trigger).toHaveBeenCalledTimes(2);
            expect(psc._isPlayingAll).toBe(false);
        });

        test("starting scale stops active chord and single stair", () => {
            psc._playOne(stepCellOf(0), playCellOf(0));
            psc.playUpAndDown();

            expect(psc._playingRowIndex).toBeNull();
            expect(iconOf(playCellOf(0))).toBe("header-icons/play-button.svg");
            expect(psc._isPlayingScale).toBe(true);

            psc._stopScale();
            psc._playAll();
            psc.playUpAndDown();

            expect(psc._isPlayingAll).toBe(false);
            expect(iconOf(psc._playAllButton)).toBe("header-icons/play-chord.svg");
        });

        test("starting a single stair stops active chord and scale", () => {
            psc._playAll();
            psc._playOne(stepCellOf(1), playCellOf(1));

            expect(psc._isPlayingAll).toBe(false);
            expect(iconOf(psc._playAllButton)).toBe("header-icons/play-chord.svg");
            expect(psc._playingRowIndex).toBe(1);

            psc.playUpAndDown();
            psc._playOne(stepCellOf(2), playCellOf(2));

            expect(psc._isPlayingScale).toBe(false);
            expect(iconOf(psc._playScaleButton)).toBe("header-icons/play-scale.svg");
            expect(psc._playingRowIndex).toBe(2);
        });
    });
});
