/**
 * @license
 * MusicBlocks v3.8.0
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

/**
 * @file createjs-stage-init.test.js
 * @description Tests for js/utils/createjs-stage-init.js
 */

describe("createjs-stage-init", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;
    let originalCreatejs;

    beforeEach(() => {
        jest.resetModules();
        jest.useFakeTimers();

        originalCreatejs = global.createjs;
        delete global.createjs;

        addEventListenerSpy = jest
            .spyOn(document, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "DOMContentLoaded") {
                    domContentLoadedCallback = callback;
                }
            });

        document.body.innerHTML = '<canvas id="canvas"></canvas>';
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        addEventListenerSpy.mockRestore();
        global.createjs = originalCreatejs;
    });

    test("registers a DOMContentLoaded listener", () => {
        require("../createjs-stage-init");

        expect(addEventListenerSpy).toHaveBeenCalledWith("DOMContentLoaded", expect.any(Function));
    });

    test("retries on a timer until createjs is defined", () => {
        const setTimeoutSpy = jest.spyOn(global, "setTimeout");

        require("../createjs-stage-init");

        domContentLoadedCallback();
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);

        global.createjs = {
            Stage: jest.fn(function (canvas) {
                this.canvas = canvas;
            }),
            Ticker: {}
        };

        jest.advanceTimersByTime(50);

        expect(global.createjs.Stage).toHaveBeenCalledWith(document.getElementById("canvas"));
        expect(global.createjs.Ticker.framerate).toBe(60);
    });

    test("creates the stage immediately when createjs is already defined", () => {
        global.createjs = {
            Stage: jest.fn(function (canvas) {
                this.canvas = canvas;
            }),
            Ticker: {}
        };

        require("../createjs-stage-init");
        domContentLoadedCallback();

        expect(global.createjs.Stage).toHaveBeenCalledWith(document.getElementById("canvas"));
        expect(global.createjs.Ticker.framerate).toBe(60);
    });
});
