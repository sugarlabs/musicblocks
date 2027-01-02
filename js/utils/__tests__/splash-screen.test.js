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
 * @file splash-screen.test.js
 * @description Tests for js/utils/splash-screen.js
 */

describe("splash-screen", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;
    let originalLanguage;

    beforeEach(() => {
        jest.resetModules();
        jest.useFakeTimers();
        originalLanguage = navigator.language;

        document.body.innerHTML = `
            <div id="loading-media"></div>
            <div id="loadingText"></div>
            <div id="languagedropdown">
                <a id="enUS" href="#">English</a>
                <a id="frFR" href="#">French</a>
            </div>
        `;

        delete global.THIS_IS_TURTLE_BLOCKS;
        delete global.getSplashScreenSrc;
        delete global.LOADING_TEXTS;
        delete window.requirejs;
        delete window.intervalId;
        delete window.splashTimeoutId;
        delete window.stopSplashLoadingText;

        try {
            localStorage.clear();
        } catch (e) {
            // jsdom localStorage always available in tests
        }

        global.requirejs = jest.fn((deps, callback) => callback(text => text));
        window.requirejs = global.requirejs;

        addEventListenerSpy = jest
            .spyOn(document, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "DOMContentLoaded") {
                    domContentLoadedCallback = callback;
                }
            });
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        addEventListenerSpy.mockRestore();
        delete global.THIS_IS_TURTLE_BLOCKS;
        delete global.getSplashScreenSrc;
        delete global.LOADING_TEXTS;
        Object.defineProperty(navigator, "language", {
            value: originalLanguage,
            configurable: true
        });
    });

    test("renders the video splash by default", () => {
        require("../splash-screen");
        domContentLoadedCallback();

        expect(document.getElementById("loading-media").innerHTML).toContain("<video");
    });

    test("renders the Turtle Blocks image splash when THIS_IS_TURTLE_BLOCKS is set", () => {
        global.THIS_IS_TURTLE_BLOCKS = true;
        global.getSplashScreenSrc = jest.fn(() => "turtle.svg");

        require("../splash-screen");
        domContentLoadedCallback();

        expect(document.getElementById("loading-media").innerHTML).toContain("turtle.svg");
        expect(global.getSplashScreenSrc).toHaveBeenCalledWith(true);
    });

    test("renders the Japanese loading image for a ja browser language", () => {
        Object.defineProperty(navigator, "language", { value: "ja-JP", configurable: true });

        require("../splash-screen");
        domContentLoadedCallback();

        expect(document.getElementById("loading-media").innerHTML).toContain(
            "loading-animation-ja.png"
        );
    });

    test("cycles the loading text via window.intervalId after the delay", () => {
        global.LOADING_TEXTS = ["one", "two"];

        require("../splash-screen");
        domContentLoadedCallback();

        jest.advanceTimersByTime(3000);

        expect(window.intervalId).toBeDefined();

        jest.advanceTimersByTime(1500);
        expect(document.getElementById("loadingText").textContent).toBe("one");

        jest.advanceTimersByTime(1500);
        expect(document.getElementById("loadingText").textContent).toBe("two");
    });

    test("writes the new language preference when a different language is picked", () => {
        require("../splash-screen");
        domContentLoadedCallback();

        document.getElementById("frFR").click();

        expect(localStorage.getItem("languagePreference")).toBe("frFR");
    });

    test("leaves the stored preference untouched when the same language is clicked again", () => {
        localStorage.setItem("languagePreference", "enUS");
        const setItemSpy = jest.spyOn(Storage.prototype, "setItem");

        require("../splash-screen");
        domContentLoadedCallback();

        document.getElementById("enUS").click();

        expect(setItemSpy).not.toHaveBeenCalledWith("languagePreference", expect.anything());
    });

    test("a saved Japanese preference overrides an English browser language", () => {
        Object.defineProperty(navigator, "language", { value: "en-US", configurable: true });
        localStorage.setItem("languagePreference", "ja-kanji");

        require("../splash-screen");
        domContentLoadedCallback();

        expect(document.getElementById("loading-media").innerHTML).toContain(
            "loading-animation-ja.png"
        );
    });

    test("still renders the splash media when reading the stored preference throws", () => {
        const getItemSpy = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("storage unavailable");
        });

        require("../splash-screen");

        expect(() => domContentLoadedCallback()).not.toThrow();
        expect(document.getElementById("loading-media").innerHTML).toContain("<video");

        getItemSpy.mockRestore();
    });

    test("routes the loading text through the translation function once i18next is initialized", () => {
        global.LOADING_TEXTS = ["one"];
        global.requirejs = jest.fn((deps, callback) => callback(text => `translated:${text}`));
        window.requirejs = global.requirejs;
        window.i18next = { isInitialized: true };

        require("../splash-screen");
        domContentLoadedCallback();

        jest.advanceTimersByTime(3000);
        jest.advanceTimersByTime(1500);

        expect(document.getElementById("loadingText").textContent).toBe("translated:one");

        delete window.i18next;
    });

    test("does not reload when writing the new language preference throws", () => {
        // jsdom's location.reload() is a non-configurable own property, so it
        // cannot be mocked directly. It throws jsdom's "Not implemented:
        // navigation" error through console.error whenever it actually runs,
        // and splash-screen.js never calls console.error itself, so a silent
        // console.error is a reliable signal that reload was never reached.
        const setItemSpy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("storage unavailable");
        });
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

        require("../splash-screen");
        domContentLoadedCallback();

        document.getElementById("frFR").click();

        expect(errorSpy).not.toHaveBeenCalled();

        setItemSpy.mockRestore();
        errorSpy.mockRestore();
    });

    test("stopSplashLoadingText cancels pending timeout before 3s so no interval starts later", () => {
        global.LOADING_TEXTS = ["one", "two"];

        require("../splash-screen");
        domContentLoadedCallback();

        expect(window.splashTimeoutId).toBeDefined();
        expect(window.intervalId).toBeUndefined();

        window.stopSplashLoadingText();
        expect(window.splashTimeoutId).toBeUndefined();
        expect(jest.getTimerCount()).toBe(0);
        document.getElementById("loadingText").textContent = "Loading Complete!";

        jest.advanceTimersByTime(10000);

        expect(window.intervalId).toBeUndefined();
        expect(document.getElementById("loadingText").textContent).toBe("Loading Complete!");
    });

    test("stopSplashLoadingText clears an active interval and stops further text updates", () => {
        global.LOADING_TEXTS = ["one", "two"];

        require("../splash-screen");
        domContentLoadedCallback();

        jest.advanceTimersByTime(4500);
        expect(window.intervalId).toBeDefined();
        expect(document.getElementById("loadingText").textContent).toBe("one");

        window.stopSplashLoadingText();
        expect(window.intervalId).toBeUndefined();
        expect(jest.getTimerCount()).toBe(0);

        document.getElementById("loadingText").textContent = "Loading Complete!";
        jest.advanceTimersByTime(10000);
        expect(document.getElementById("loadingText").textContent).toBe("Loading Complete!");
    });

    test("skips scheduling splash timer when requirejs completes after stopping", () => {
        let deferredCallback;
        global.requirejs = jest.fn((deps, callback) => {
            deferredCallback = callback;
        });
        window.requirejs = global.requirejs;
        global.LOADING_TEXTS = ["one"];

        require("../splash-screen");
        domContentLoadedCallback();

        window.stopSplashLoadingText();
        deferredCallback(text => text);

        expect(window.splashTimeoutId).toBeUndefined();
        expect(window.intervalId).toBeUndefined();
        expect(jest.getTimerCount()).toBe(0);
    });

    test("stops active interval if #loadingText is removed from DOM", () => {
        global.LOADING_TEXTS = ["one", "two"];

        require("../splash-screen");
        domContentLoadedCallback();

        jest.advanceTimersByTime(4500);
        expect(window.intervalId).toBeDefined();
        expect(document.getElementById("loadingText").textContent).toBe("one");

        document.getElementById("loadingText").remove();
        jest.advanceTimersByTime(1500);

        expect(window.intervalId).toBeUndefined();
        expect(jest.getTimerCount()).toBe(0);
    });

    test("does not throw when #loading-media or #loadingText are missing from DOM", () => {
        document.body.innerHTML = "";
        global.LOADING_TEXTS = ["one"];

        require("../splash-screen");
        expect(() => domContentLoadedCallback()).not.toThrow();

        jest.advanceTimersByTime(5000);
        expect(window.intervalId).toBeUndefined();
    });
});
