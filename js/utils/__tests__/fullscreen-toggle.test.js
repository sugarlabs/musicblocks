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
 * @file fullscreen-toggle.test.js
 * @description Tests for js/utils/fullscreen-toggle.js
 */

describe("fullscreen-toggle", () => {
    beforeEach(() => {
        jest.resetModules();
        document.body.innerHTML = `
            <button id="FullScreen" class="tooltipped"><i id="FullScrIcon"></i></button>
        `;
        delete global._;
        delete window.jQuery;
    });

    afterEach(() => {
        delete document.documentElement.requestFullscreen;
        delete document.exitFullscreen;
        delete document.fullscreenElement;
    });

    test("setIcon requests fullscreen and updates the icon when not fullscreen", () => {
        document.documentElement.requestFullscreen = jest.fn();

        const { setIcon } = require("../fullscreen-toggle");
        setIcon();

        expect(document.documentElement.requestFullscreen).toHaveBeenCalled();
        expect(document.getElementById("FullScrIcon").textContent).toBe("");
    });

    test("setIcon exits fullscreen and updates the icon when already fullscreen", () => {
        document.exitFullscreen = jest.fn();
        Object.defineProperty(document, "fullscreenElement", {
            value: document.body,
            configurable: true
        });

        const { setIcon } = require("../fullscreen-toggle");
        setIcon();

        expect(document.exitFullscreen).toHaveBeenCalled();
        expect(document.getElementById("FullScrIcon").textContent).toBe("");
    });

    test("handleFullscreenChange updates the tooltip text via the translation function", () => {
        global._ = text => `translated:${text}`;
        window.jQuery = jest.fn(() => ({ tooltip: jest.fn() }));
        Object.defineProperty(document, "fullscreenElement", {
            value: document.body,
            configurable: true
        });

        const { handleFullscreenChange } = require("../fullscreen-toggle");
        handleFullscreenChange();

        const fullScreenBtn = document.getElementById("FullScreen");
        expect(fullScreenBtn.getAttribute("data-tooltip")).toBe("translated:Exit Fullscreen");
        expect(window.jQuery).toHaveBeenCalledWith(fullScreenBtn);
    });

    test("handleFullscreenChange runs without a translation function", () => {
        Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });

        const { handleFullscreenChange } = require("../fullscreen-toggle");
        expect(() => handleFullscreenChange()).not.toThrow();
        expect(document.getElementById("FullScrIcon").textContent).toBe("");
    });

    test("is reachable as window.setIcon and binds click on #FullScreen", () => {
        document.documentElement.requestFullscreen = jest.fn();
        require("../fullscreen-toggle");
        expect(typeof window.setIcon).toBe("function");

        document.getElementById("FullScreen").click();
        expect(document.documentElement.requestFullscreen).toHaveBeenCalled();
        expect(document.getElementById("FullScrIcon").textContent).toBe("");
    });

    test.each(["Enter", " "])(
        "activates #FullScreen once on %j keydown and ignores repeats even with toolbar keyboard handlers",
        key => {
            const { makeKeyboardAccessible } = require("../dom-helpers");
            const parentKeydown = jest.fn();
            document.body.innerHTML = `
                <div id="toolbar">
                    <a id="FullScreen" role="button" tabindex="0"><i id="FullScrIcon"></i></a>
                </div>
            `;
            const toolbar = document.getElementById("toolbar");
            const btn = document.getElementById("FullScreen");
            toolbar.addEventListener("keydown", parentKeydown);
            document.documentElement.requestFullscreen = jest.fn();

            require("../fullscreen-toggle");
            // Simulate toolbar-ui.js attaching makeKeyboardAccessible after deferred scripts run.
            makeKeyboardAccessible(btn, undefined, () => btn.click());

            const press = new KeyboardEvent("keydown", {
                key,
                bubbles: true,
                cancelable: true,
                repeat: false
            });
            btn.dispatchEvent(press);

            expect(press.defaultPrevented).toBe(true);
            expect(parentKeydown).not.toHaveBeenCalled();
            expect(document.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
            expect(document.getElementById("FullScrIcon").textContent).toBe("");

            document.documentElement.requestFullscreen.mockClear();
            const repeat = new KeyboardEvent("keydown", {
                key,
                bubbles: true,
                cancelable: true,
                repeat: true
            });
            btn.dispatchEvent(repeat);

            expect(repeat.defaultPrevented).toBe(true);
            expect(parentKeydown).not.toHaveBeenCalled();
            expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
        }
    );

    test("ignores unrelated keys on anchor #FullScreen and skips custom keydown on <button>", () => {
        document.body.innerHTML = `
            <a id="FullScreen" role="button" tabindex="0"><i id="FullScrIcon"></i></a>
        `;
        document.documentElement.requestFullscreen = jest.fn();
        require("../fullscreen-toggle");

        const ignored = new KeyboardEvent("keydown", { key: "a", cancelable: true });
        document.getElementById("FullScreen").dispatchEvent(ignored);
        expect(ignored.defaultPrevented).toBe(false);
        expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();

        jest.resetModules();
        document.body.innerHTML = `
            <button id="FullScreen" class="tooltipped"><i id="FullScrIcon"></i></button>
        `;
        document.documentElement.requestFullscreen = jest.fn();
        require("../fullscreen-toggle");

        const enterOnButton = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });
        document.getElementById("FullScreen").dispatchEvent(enterOnButton);
        expect(enterOnButton.defaultPrevented).toBe(false);
        expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
    });

    test("initializes without throwing when #FullScreen is absent", () => {
        delete window.setIcon;
        document.body.innerHTML = "";
        expect(() => require("../fullscreen-toggle")).not.toThrow();
        expect(typeof window.setIcon).toBe("function");
    });

    test.each(["webkitRequestFullscreen", "msRequestFullscreen", "mozRequestFullscreen"])(
        "openFullscreen falls back to %s when requestFullscreen is unavailable",
        methodName => {
            const method = jest.fn();
            document.documentElement[methodName] = method;

            const { openFullscreen } = require("../fullscreen-toggle");
            openFullscreen();

            expect(method).toHaveBeenCalled();
            delete document.documentElement[methodName];
        }
    );

    test.each(["webkitExitFullscreen", "msExitFullscreen", "mozExitFullscreen"])(
        "closeFullscreen falls back to %s when exitFullscreen is unavailable",
        methodName => {
            const method = jest.fn();
            document[methodName] = method;

            const { closeFullscreen } = require("../fullscreen-toggle");
            closeFullscreen();

            expect(method).toHaveBeenCalled();
            delete document[methodName];
        }
    );

    test("every vendor-prefixed fullscreenchange event updates the icon and tooltip", () => {
        global._ = text => text;
        Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });

        const events = [
            "fullscreenchange",
            "webkitfullscreenchange",
            "mozfullscreenchange",
            "MSFullscreenChange"
        ];

        for (const eventName of events) {
            jest.resetModules();
            document.body.innerHTML = `
                <button id="FullScreen" class="tooltipped"><i id="FullScrIcon"></i></button>
            `;
            require("../fullscreen-toggle");

            document.dispatchEvent(new Event(eventName));

            expect(document.getElementById("FullScrIcon").textContent).toBe("");
            expect(document.getElementById("FullScreen").getAttribute("data-tooltip")).toBe(
                "Enter Fullscreen"
            );
        }
    });
});
