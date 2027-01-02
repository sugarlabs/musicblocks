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

const fs = require("fs");
const path = require("path");
const { activateStylesheet, initAsyncStylesheets } = require("../async-stylesheets");

describe("async-stylesheets", () => {
    const originalGetEntriesByName =
        typeof performance !== "undefined" ? performance.getEntriesByName : undefined;

    beforeEach(() => {
        document.head.innerHTML = "";
        Object.defineProperty(document, "readyState", {
            value: "loading",
            configurable: true
        });
        if (typeof performance !== "undefined") {
            performance.getEntriesByName = jest.fn(() => []);
        }
    });

    afterEach(() => {
        if (typeof performance !== "undefined") {
            if (originalGetEntriesByName) {
                performance.getEntriesByName = originalGetEntriesByName;
            } else {
                delete performance.getEntriesByName;
            }
        }
    });

    test("activateStylesheet changes rel to stylesheet only when needed", () => {
        const link = document.createElement("link");
        link.rel = "preload";
        activateStylesheet(link);
        expect(link.rel).toBe("stylesheet");
        expect(() => activateStylesheet(null)).not.toThrow();
    });

    test("switches preloaded stylesheets to rel=stylesheet on load", () => {
        document.head.innerHTML =
            '<link rel="preload" href="css/darkmode.css" as="style" data-async-stylesheet />';
        const link = document.head.querySelector("link");

        initAsyncStylesheets(document);
        expect(link.rel).toBe("preload");

        link.dispatchEvent(new Event("load"));
        expect(link.rel).toBe("stylesheet");
    });

    test("activates immediately when the preload already has a performance entry", () => {
        document.head.innerHTML =
            '<link rel="preload" href="http://localhost/css/darkmode.css" as="style" data-async-stylesheet />';
        const link = document.head.querySelector("link");
        performance.getEntriesByName = jest.fn(() => [{ name: link.href }]);

        initAsyncStylesheets(document);
        expect(link.rel).toBe("stylesheet");
    });

    test("falls back to activating remaining links on window load", () => {
        document.head.innerHTML =
            '<link rel="preload" href="css/darkmode.css" as="style" data-async-stylesheet />';
        const link = document.head.querySelector("link");

        initAsyncStylesheets(document);
        expect(link.rel).toBe("preload");

        window.dispatchEvent(new Event("load"));
        expect(link.rel).toBe("stylesheet");
    });

    test("index.html contains no inline event handler attributes and tags all preloaded styles", () => {
        const html = fs.readFileSync(path.resolve(__dirname, "../../../index.html"), "utf8");
        expect(html).not.toMatch(/\bon[a-z]+\s*=/i);

        const parsed = new DOMParser().parseFromString(html, "text/html");
        const preloadedStyles = Array.from(
            parsed.querySelectorAll('link[rel="preload"][as="style"]')
        );
        expect(preloadedStyles.length).toBe(10);
        for (const link of preloadedStyles) {
            expect(link.hasAttribute("data-async-stylesheet")).toBe(true);
        }
        expect(html).toContain('<script src="js/utils/async-stylesheets.js" defer></script>');
    });
});
