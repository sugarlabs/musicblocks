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
 * @file syntax-highlighting.test.js
 * @description Tests for js/utils/syntax-highlighting.js
 */

describe("syntax-highlighting", () => {
    let domContentLoadedCallback;
    let addEventListenerSpy;

    beforeEach(() => {
        jest.resetModules();
        delete window.hljs;

        addEventListenerSpy = jest
            .spyOn(document, "addEventListener")
            .mockImplementation((event, callback) => {
                if (event === "DOMContentLoaded") {
                    domContentLoadedCallback = callback;
                }
            });
    });

    afterEach(() => {
        addEventListenerSpy.mockRestore();
        delete window.hljs;
    });

    test("registers a DOMContentLoaded listener", () => {
        require("../syntax-highlighting");

        expect(addEventListenerSpy).toHaveBeenCalledWith("DOMContentLoaded", expect.any(Function));
    });

    test("calls hljs.highlightAll when hljs is present", () => {
        window.hljs = { highlightAll: jest.fn() };

        require("../syntax-highlighting");
        domContentLoadedCallback();

        expect(window.hljs.highlightAll).toHaveBeenCalledTimes(1);
    });

    test("does nothing when hljs is absent", () => {
        require("../syntax-highlighting");

        expect(() => domContentLoadedCallback()).not.toThrow();
    });
});
