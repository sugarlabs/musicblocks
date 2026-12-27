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
 * @file service-worker-register.test.js
 * @description Tests for js/utils/service-worker-register.js
 */

const fs = require("fs");
const vm = require("vm");

describe("service-worker-register", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;
    let originalServiceWorker;
    let debugSpy;
    let logSpy;
    let errorSpy;

    beforeEach(() => {
        jest.resetModules();

        originalServiceWorker = navigator.serviceWorker;

        addEventListenerSpy = jest
            .spyOn(document, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "DOMContentLoaded") {
                    domContentLoadedCallback = callback;
                }
            });

        debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
        logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
        errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

        delete window.MB_ENV;
        try {
            localStorage.clear();
        } catch (e) {
            // jsdom localStorage always available in tests
        }
    });

    afterEach(() => {
        addEventListenerSpy.mockRestore();
        debugSpy.mockRestore();
        logSpy.mockRestore();
        errorSpy.mockRestore();
        Object.defineProperty(navigator, "serviceWorker", {
            value: originalServiceWorker,
            configurable: true
        });
    });

    const setServiceWorker = sw => {
        Object.defineProperty(navigator, "serviceWorker", {
            value: sw,
            configurable: true
        });
    };

    test("does nothing when serviceWorker is unsupported", () => {
        delete navigator.serviceWorker;
        window.MB_ENV = "production";

        require("../service-worker-register");
        domContentLoadedCallback();

        expect(debugSpy).not.toHaveBeenCalled();
        expect(logSpy).not.toHaveBeenCalled();
        expect(errorSpy).not.toHaveBeenCalled();
    });

    test("does not register a file URL when local PWA is enabled in dev mode", () => {
        const source = fs.readFileSync(require.resolve("../service-worker-register"), "utf8");
        const register = jest.fn();
        const getItem = jest.fn().mockReturnValue("true");
        let callback;
        const sandbox = {
            document: {
                addEventListener: jest.fn((event, listener) => {
                    if (event === "DOMContentLoaded") {
                        callback = listener;
                    }
                })
            },
            navigator: { serviceWorker: { controller: null, register } },
            window: { MB_ENV: "development", location: { protocol: "file:" } },
            localStorage: { getItem },
            console: { debug: jest.fn(), log: jest.fn(), error: jest.fn() }
        };

        vm.runInNewContext(source, sandbox);
        callback();

        expect(sandbox.window.location.protocol).toBe("file:");
        expect(getItem).not.toHaveBeenCalled();
        expect(register).not.toHaveBeenCalled();
    });

    test("skips registration in dev mode without allowLocalPwa", () => {
        setServiceWorker({ controller: null, register: jest.fn() });
        window.MB_ENV = "development";

        require("../service-worker-register");
        domContentLoadedCallback();

        expect(navigator.serviceWorker.register).not.toHaveBeenCalled();
        expect(logSpy).toHaveBeenCalled();
    });

    test("registers the service worker in production when no controller is active", () => {
        const register = jest.fn().mockResolvedValue({ scope: "/scope/" });
        setServiceWorker({ controller: null, register });
        window.MB_ENV = "production";

        require("../service-worker-register");
        domContentLoadedCallback();

        expect(register).toHaveBeenCalledWith("sw.js");
    });

    test("does not re-register when a controller is already active", () => {
        const register = jest.fn();
        setServiceWorker({ controller: {}, register });
        window.MB_ENV = "production";

        require("../service-worker-register");
        domContentLoadedCallback();

        expect(register).not.toHaveBeenCalled();
        expect(debugSpy).toHaveBeenCalled();
    });

    test("registers in dev mode when allowLocalPwa is enabled", () => {
        const register = jest.fn().mockResolvedValue({ scope: "/scope/" });
        setServiceWorker({ controller: null, register });
        window.MB_ENV = "development";
        localStorage.setItem("allowLocalPwa", "true");

        require("../service-worker-register");
        domContentLoadedCallback();

        expect(register).toHaveBeenCalledWith("sw.js");
    });

    test("logs an error when registration fails", async () => {
        const failure = new Error("network down");
        const register = jest.fn().mockRejectedValue(failure);
        setServiceWorker({ controller: null, register });
        window.MB_ENV = "production";

        require("../service-worker-register");
        domContentLoadedCallback();

        await Promise.resolve().then(() => Promise.resolve());

        expect(errorSpy).toHaveBeenCalledWith(
            "[PWA Builder] Service worker registration failed:",
            failure
        );
    });

    test("stays disabled in dev mode when reading allowLocalPwa from storage throws", () => {
        const register = jest.fn();
        setServiceWorker({ controller: null, register });
        window.MB_ENV = "development";
        const getItemSpy = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("storage unavailable");
        });

        require("../service-worker-register");
        domContentLoadedCallback();

        expect(register).not.toHaveBeenCalled();

        getItemSpy.mockRestore();
    });
});
