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

    test("is true when both width and height are below their breakpoints", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(500, 400)).toBe(true);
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

    test("is true for zero width", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(0, 900)).toBe(true);
    });

    test("is true for zero height", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(1024, 0)).toBe(true);
    });

    test("is false for very large dimensions", () => {
        const { isPlayOnlyScreenSize } = require("../play-only-mode");
        expect(isPlayOnlyScreenSize(3840, 2160)).toBe(false);
    });
});

describe("play-only-mode DOMContentLoaded wiring", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;
    let windowAddEventListenerSpy;
    let originalInnerWidth;
    let originalInnerHeight;

    const ids = [
        "showHideBlocksButton",
        "expandCollapseBlocksButton",
        "decreaseBlockSizeButton",
        "increaseBlockSizeButton",
        "grid",
        "palette"
    ];

    beforeEach(() => {
        jest.resetModules();
        jest.useFakeTimers();

        originalInnerWidth = window.innerWidth;
        originalInnerHeight = window.innerHeight;

        global._ = jest.fn(s => s);

        document.body.innerHTML = ids.map(id => `<div id="${id}"></div>`).join("");
        const toggle = document.createElement("button");
        toggle.id = "compactModeToggle";
        document.body.appendChild(toggle);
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
        jest.useRealTimers();
        addEventListenerSpy.mockRestore();
        windowAddEventListenerSpy.mockRestore();
        delete global._;
        Object.defineProperty(window, "innerWidth", {
            value: originalInnerWidth,
            configurable: true
        });
        Object.defineProperty(window, "innerHeight", {
            value: originalInnerHeight,
            configurable: true
        });
        document.body.classList.remove("play-only", "compact-screen", "compact-edit");
        document.getElementById("persistentNotification")?.remove();
    });

    // --- Initial mode detection ---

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

    // --- Element visibility ---

    test("hides all six toolbar elements on a small screen", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        ids.forEach(id => {
            expect(document.getElementById(id).style.display).toBe("none");
        });
    });

    test("shows all six toolbar elements on a large screen", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        ids.forEach(id => {
            expect(document.getElementById(id).style.display).toBe("");
        });
    });

    test("does not throw when toolbar elements are missing from the DOM", () => {
        document.body.innerHTML = "";
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");

        expect(() => domContentLoadedCallback()).not.toThrow();
    });

    // --- Notification ---

    test("notification text is passed through the i18n function when available", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(global._).toHaveBeenCalledWith(
            "Play only mode enabled. For full Music Blocks experience, use a larger display."
        );
    });

    test("falls back to the English string when _ is not loaded yet", () => {
        delete global._;
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        expect(() => domContentLoadedCallback()).not.toThrow();

        const notification = document.getElementById("persistentNotification");
        expect(notification.textContent).toBe(
            "Play only mode enabled. For full Music Blocks experience, use a larger display."
        );
    });

    test("notification div has the correct id", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const notification = document.getElementById("persistentNotification");
        expect(notification).not.toBeNull();
        expect(notification.id).toBe("persistentNotification");
    });

    test("notification is appended to document.body", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const notification = document.getElementById("persistentNotification");
        expect(notification.parentNode).toBe(document.body);
    });

    test("does not create duplicate notifications on repeated small-screen toggles", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");
        resizeCall[1]();
        jest.advanceTimersByTime(150);
        resizeCall[1]();
        jest.advanceTimersByTime(150);

        const notifications = document.querySelectorAll("#persistentNotification");
        expect(notifications.length).toBe(1);
    });

    // --- Body class ---

    test("adds play-only class to body on small screen", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(document.body.classList.contains("play-only")).toBe(true);
    });

    test("removes play-only class from body on large screen", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(document.body.classList.contains("play-only")).toBe(false);
    });

    // --- Resize + debounce ---

    test("registers exactly one resize listener", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const resizeCalls = windowAddEventListenerSpy.mock.calls.filter(
            call => call[0] === "resize"
        );
        expect(resizeCalls.length).toBe(1);
    });

    test("registers a debounced resize listener that re-evaluates the mode", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");
        expect(resizeCall).toBeDefined();

        Object.defineProperty(window, "innerWidth", { value: 400, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 400, configurable: true });
        resizeCall[1]();

        expect(document.body.classList.contains("play-only")).toBe(false);

        jest.advanceTimersByTime(150);

        expect(document.body.classList.contains("play-only")).toBe(true);
    });

    test("does not apply resize changes before the debounce period elapses", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");

        Object.defineProperty(window, "innerWidth", { value: 400, configurable: true });
        resizeCall[1]();

        jest.advanceTimersByTime(100);

        expect(document.body.classList.contains("play-only")).toBe(false);
    });

    test("debounce resets when resize fires repeatedly", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");

        Object.defineProperty(window, "innerWidth", { value: 400, configurable: true });

        resizeCall[1]();
        jest.advanceTimersByTime(100);

        resizeCall[1]();
        jest.advanceTimersByTime(100);

        expect(document.body.classList.contains("play-only")).toBe(false);

        jest.advanceTimersByTime(50);

        expect(document.body.classList.contains("play-only")).toBe(true);
    });

    // --- Resize transitions ---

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
        jest.advanceTimersByTime(150);

        expect(document.body.classList.contains("play-only")).toBe(false);
        expect(document.getElementById("persistentNotification")).toBeNull();
        expect(document.getElementById("grid").style.display).toBe("");
        expect(document.getElementById("palette").style.display).toBe("");
    });

    test("restores all six toolbar elements when resizing from small to large", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        ids.forEach(id => {
            expect(document.getElementById(id).style.display).toBe("none");
        });

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });
        resizeCall[1]();
        jest.advanceTimersByTime(150);

        ids.forEach(id => {
            expect(document.getElementById(id).style.display).toBe("");
        });
    });

    test("re-enables play-only mode when resizing from large back to small", () => {
        Object.defineProperty(window, "innerWidth", { value: 1200, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        expect(document.body.classList.contains("play-only")).toBe(false);

        const resizeCall = windowAddEventListenerSpy.mock.calls.find(call => call[0] === "resize");

        Object.defineProperty(window, "innerWidth", { value: 400, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 400, configurable: true });
        resizeCall[1]();
        jest.advanceTimersByTime(150);

        expect(document.body.classList.contains("play-only")).toBe(true);
        expect(document.getElementById("persistentNotification")).not.toBeNull();

        ids.forEach(id => {
            expect(document.getElementById(id).style.display).toBe("none");
        });
    });

    // --- Module export ---

    test("exports isPlayOnlyScreenSize via module.exports", () => {
        const mod = require("../play-only-mode");
        expect(typeof mod.isPlayOnlyScreenSize).toBe("function");
    });

    test("switches between compact Play and Edit modes", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const toggle = document.getElementById("compactModeToggle");
        expect(document.body.classList.contains("play-only")).toBe(true);
        expect(toggle.textContent).toBe("edit");

        toggle.click();

        expect(document.body.classList.contains("play-only")).toBe(false);
        expect(document.body.classList.contains("compact-edit")).toBe(true);
        expect(toggle.textContent).toBe("Play");

        toggle.click();

        expect(document.body.classList.contains("play-only")).toBe(true);
        expect(document.body.classList.contains("compact-edit")).toBe(false);
        expect(toggle.textContent).toBe("edit");
    });

    test("contains compact mode keyboard events and activates Space on keyup", () => {
        Object.defineProperty(window, "innerWidth", { value: 500, configurable: true });
        Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });

        require("../play-only-mode");
        domContentLoadedCallback();

        const toggle = document.getElementById("compactModeToggle");
        const enterDown = new KeyboardEvent("keydown", { key: "Enter", bubbles: true });
        const spaceDown = new KeyboardEvent("keydown", {
            key: " ",
            bubbles: true,
            cancelable: true
        });
        const spaceUp = new KeyboardEvent("keyup", {
            key: " ",
            bubbles: true,
            cancelable: true
        });
        const parentKeydown = jest.fn();
        const parentKeyup = jest.fn();
        document.body.addEventListener("keydown", parentKeydown);
        document.body.addEventListener("keyup", parentKeyup);

        toggle.dispatchEvent(enterDown);
        toggle.dispatchEvent(spaceDown);
        toggle.dispatchEvent(spaceUp);

        expect(parentKeydown).not.toHaveBeenCalled();
        expect(parentKeyup).not.toHaveBeenCalled();
        expect(spaceDown.defaultPrevented).toBe(true);
        expect(spaceUp.defaultPrevented).toBe(true);
        expect(document.body.classList.contains("compact-edit")).toBe(true);
    });
});
