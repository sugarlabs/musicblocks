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
 * @file pwa-install-button.test.js
 * @description Tests for js/utils/pwa-install-button.js
 */

describe("pwa-install-button", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;
    let windowAddEventListenerSpy;
    let beforeInstallCallback;
    let logSpy;

    beforeEach(() => {
        jest.resetModules();

        document.body.innerHTML = '<button id="installButton" class="hidden"></button>';

        addEventListenerSpy = jest
            .spyOn(document, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "DOMContentLoaded") {
                    domContentLoadedCallback = callback;
                }
            });

        windowAddEventListenerSpy = jest
            .spyOn(window, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "beforeinstallprompt") {
                    beforeInstallCallback = callback;
                }
            });

        logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
        addEventListenerSpy.mockRestore();
        windowAddEventListenerSpy.mockRestore();
        logSpy.mockRestore();
    });

    test("reveals the install button when the browser offers to install", () => {
        require("../pwa-install-button");

        const installButton = document.getElementById("installButton");
        const event = { preventDefault: jest.fn() };

        beforeInstallCallback(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(installButton.classList.contains("hidden")).toBe(false);
    });

    test("prompts for install and hides the button again on click", async () => {
        require("../pwa-install-button");
        domContentLoadedCallback();

        const installButton = document.getElementById("installButton");
        const userChoice = Promise.resolve({ outcome: "accepted" });
        const promptEvent = {
            preventDefault: jest.fn(),
            prompt: jest.fn(),
            userChoice
        };

        beforeInstallCallback(promptEvent);
        installButton.classList.remove("hidden");

        installButton.click();
        await userChoice;
        await Promise.resolve();

        expect(promptEvent.prompt).toHaveBeenCalled();
        expect(installButton.classList.contains("hidden")).toBe(true);
    });

    test("does nothing on click when no install prompt has fired", () => {
        require("../pwa-install-button");
        domContentLoadedCallback();

        const installButton = document.getElementById("installButton");

        expect(() => installButton.click()).not.toThrow();
    });
});
