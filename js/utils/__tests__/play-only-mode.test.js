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
 * @file play-only-mode.test.js
 * @description Tests for js/utils/play-only-mode.js
 */

describe("isPlayOnlyScreenSize", () => {
    test("is true when the width is below the breakpoint", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(600, 900)).toBe(true);
    });

    test("is true when the height is below the breakpoint", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(1024, 500)).toBe(true);
    });

    test("is false above both breakpoints", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(1024, 900)).toBe(false);
    });

    test("is false exactly at the width and height breakpoints", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(768, 600)).toBe(false);
    });

    test("is true one pixel below the width breakpoint", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(767, 600)).toBe(true);
    });

    test("is true one pixel below the height breakpoint", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(768, 599)).toBe(true);
    });
});

describe("play-only-mode DOMContentLoaded wiring", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;
    let windowAddEventListenerSpy;
    let originalInnerWidth;
    let originalInnerHeight;

    const ids = [
        "Show/hide blocks",
        "Expand/collapse blocks",
        "Decrease block size",
        "Increase block size",
        "grid",
        "palette"
    ];

    beforeEach(() => {
        jest.resetModules();

        originalInnerWidth = window.innerWidth;
        originalInnerHeight = window.innerHeight;

        document.body.innerHTML = ids.map(id => `<div id="${id}"></div>`).join("");
        document.body.classList.remove("play-only");

        addEventListenerSpy = jest
            .spyOn(document, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "DOMContentLoaded") {
                    domContentLoadedCallback = callback;
                }
            });

        windowAddEventListenerSpy = jest.spyOn(window, "addEventListener");
    });

    afterEach(() => {
        addEventListenerSpy.mockRestore();
        windowAddEventListenerSpy.mockRestore();
        Object.defineProperty(window, "innerWidth", {
            value: originalInnerWidth,
            configurable: true
        });
        Object.defineProperty(window, "innerHeight", {
            value: originalInnerHeight,
            configurable: true
        });
        document.body.classList.remove("play-only");
        document.getElementById("persistentNotification")?.remove();
    });

    test("enables play-only mode and shows the notification on a small screen", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(document.body.classList.contains("play-only")).toBe(true);
        expect(document.getElementById("persistentNotification")).not.toBeNull();
        expect(document.getElementById("grid").style.display).toBe("none");
    });

    test("disables play-only mode and removes the notification on a large screen", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(document.body.classList.contains("play-only")).toBe(false);
        expect(document.getElementById("persistentNotification")).toBeNull();
        expect(document.getElementById("grid").style.display).toBe("");
    });

    test("registers a resize listener that re-evaluates the mode", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");
        expect(resizeCall).toBeDefined();

        Object.defineProperty(window, "innerWidth", { value: 400, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 400, configurable: true });
        resizeCall[1]();

        expect(document.body.classList.contains("play-only")).toBe(true);
    });

    test("removes the notification, class, and hidden elements when resizing back up", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(document.body.classList.contains("play-only")).toBe(true);
        expect(document.getElementById("persistentNotification")).not.toBeNull();
        expect(document.getElementById("grid").style.display).toBe("none");

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });
        resizeCall[1]();

        expect(document.body.classList.contains("play-only")).toBe(false);
        expect(document.getElementById("persistentNotification")).toBeNull();
        expect(document.getElementById("grid").style.display).toBe("");
        expect(document.getElementById("palette").style.display).toBe("");
    });
});
