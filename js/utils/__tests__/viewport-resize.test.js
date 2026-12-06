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
 * @file viewport-resize.test.js
 * @description Tests for js/utils/viewport-resize.js
 */

describe("viewport-resize", () => {
    let originalInnerHeight;

    beforeEach(() => {
        jest.resetModules();
        jest.useFakeTimers();
        originalInnerHeight = window.innerHeight;
        document.body.innerHTML = "<canvas></canvas><canvas></canvas>";
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        Object.defineProperty(window, "innerHeight", {
            value: originalInnerHeight,
            configurable: true
        });
    });

    test("sets the --vh custom property on load", () => {
        Object.defineProperty(window, "innerHeight", { value: 1000, configurable: true });

        require("../viewport-resize");

        expect(document.documentElement.style.getPropertyValue("--vh")).toBe("10px");
    });

    test("updates --vh and restretches the canvases on window resize", () => {
        Object.defineProperty(window, "innerHeight", { value: 1000, configurable: true });
        require("../viewport-resize");
        jest.advanceTimersByTime(150);

        document.querySelectorAll("canvas").forEach(c => {
            c.style.width = "50%";
            c.style.height = "50%";
        });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });
        window.dispatchEvent(new Event("resize"));

        expect(document.documentElement.style.getPropertyValue("--vh")).toBe("5px");
        document.querySelectorAll("canvas").forEach(c => {
            expect(c.style.width).toBe("100%");
            expect(c.style.height).toBe("100%");
        });
    });

    test("stretches every canvas to fill its container after the initial delay", () => {
        require("../viewport-resize");

        jest.advanceTimersByTime(150);

        document.querySelectorAll("canvas").forEach(c => {
            expect(c.style.width).toBe("100%");
            expect(c.style.height).toBe("100%");
        });
    });

    test("updates --vh and re-runs the canvas resize on fullscreenchange", () => {
        Object.defineProperty(window, "innerHeight", { value: 1000, configurable: true });
        require("../viewport-resize");
        jest.advanceTimersByTime(150);

        document.querySelectorAll("canvas").forEach(c => {
            c.style.width = "50%";
            c.style.height = "50%";
        });
        Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });

        document.dispatchEvent(new Event("fullscreenchange"));

        expect(document.documentElement.style.getPropertyValue("--vh")).toBe("8px");
        document.querySelectorAll("canvas").forEach(c => {
            expect(c.style.width).toBe("100%");
            expect(c.style.height).toBe("100%");
        });
    });
});
