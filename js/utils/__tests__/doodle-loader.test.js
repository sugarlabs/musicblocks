/**
 * @jest-environment jsdom
 */

/**
 * MusicBlocks v3.8.0
 *
 * @author Jaydeep Biswas
 *
 * @copyright 2027 Jaydeep Biswas
 *
 * @license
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

const { DOODLES, toKey, isInRange, findActive, pickDoodle, start } = require("../doodle-loader");

const day = (m, d) => new Date(2027, m - 1, d, 12);

// jsdom doesn't load files, so fire onload / onerror ourselves.
const autoLoad = (fail = () => false) => {
    const fire = el => setTimeout(() => (fail(el) ? el.onerror() : el.onload()), 0);
    jest.spyOn(document.head, "appendChild").mockImplementation(function (el) {
        Node.prototype.appendChild.call(this, el);
        fire(el);
        return el;
    });
    const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    jest.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(function (v) {
        desc.set.call(this, v);
        fire(this);
    });
};

const buildPage = ({ video = "loading-animation.webm", logo = "images/logo.svg" } = {}) => {
    document.head.innerHTML = "";
    document.documentElement.removeAttribute("data-doodle");
    document.body.innerHTML = `
        <div id="loading-image-container">
            <div id="loading-media"><div class="media-wrapper">
                <video><source src="${video}"></video>
            </div></div>
        </div>
        <div id="mb-logo"><img src="${logo}"></div>`;
};

afterEach(() => {
    localStorage.clear();
    delete navigator.connection;
});

describe("dates", () => {
    test("toKey pads month and day", () => {
        expect(toKey(day(1, 2))).toBe("01-02");
        expect(toKey(day(12, 31))).toBe("12-31");
    });

    test("isInRange handles normal and year-end ranges", () => {
        expect(isInRange("06-21", "06-21", "06-21")).toBe(true);
        expect(isInRange("06-22", "06-21", "06-21")).toBe(false);
        expect(isInRange("12-31", "12-31", "01-02")).toBe(true);
        expect(isInRange("01-02", "12-31", "01-02")).toBe(true);
        expect(isInRange("01-03", "12-31", "01-02")).toBe(false);
        expect(isInRange("12-30", "12-31", "01-02")).toBe(false);
    });

    test("findActive picks the occasion first, then the season", () => {
        expect(findActive(day(12, 25)).id).toBe("christmas");
        expect(findActive(day(1, 1)).id).toBe("new-year");
        expect(findActive(day(3, 14)).id).toBe("pi-day");
        expect(findActive(day(6, 21)).id).toBe("music-day");
        expect(findActive(day(11, 20)).id).toBe("childrens-day");
        expect(findActive(day(1, 15)).id).toBe("winter");
        expect(findActive(new Date(2028, 1, 29, 12)).id).toBe("winter");
        expect(findActive(day(3, 3)).id).toBe("summer");
        expect(findActive(day(6, 22)).id).toBe("rainy");
        expect(findActive(day(10, 31)).id).toBe("autumn");
        expect(findActive(day(3, 3), [])).toBeNull();
    });

    test("every day of the year has a doodle", () => {
        for (let d = new Date(2028, 0, 1); d.getFullYear() === 2028; d.setDate(d.getDate() + 1)) {
            expect(findActive(d)).not.toBeNull();
        }
    });

    test("seasons only change the lettering, never the cat", () => {
        DOODLES.filter(d => d.season).forEach(d => {
            expect(d.splash).toBe(true);
            expect(d.logo).toBeFalsy();
        });
    });

    test("every doodle has an id, valid dates and at least one layer", () => {
        const ids = new Set();
        DOODLES.forEach(d => {
            expect(d.id).toMatch(/^[a-z0-9-]+$/);
            expect(ids.has(d.id)).toBe(false);
            ids.add(d.id);
            expect(d.from).toMatch(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
            expect(d.to).toMatch(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
            expect(d.splash || d.logo).toBe(true);
        });
    });
});

describe("pickDoodle", () => {
    test("?doodle=<id> previews any doodle on any day", () => {
        expect(pickDoodle("?doodle=music-day", day(3, 3)).id).toBe("music-day");
    });

    test("?doodle=off and unknown ids show nothing", () => {
        expect(pickDoodle("?doodle=off", day(12, 25))).toBeNull();
        expect(pickDoodle("?doodle=nope", day(12, 25))).toBeNull();
    });

    test("the saved setting turns doodles off", () => {
        localStorage.setItem("mbDoodles", "off");
        expect(pickDoodle("", day(12, 25))).toBeNull();
    });

    test("the occasions setting skips seasons", () => {
        localStorage.setItem("mbDoodles", "occasions");
        expect(pickDoodle("", day(12, 25)).id).toBe("christmas");
        expect(pickDoodle("", day(3, 3))).toBeNull();
    });

    test("data saver turns doodles off", () => {
        navigator.connection = { saveData: true };
        expect(pickDoodle("", day(12, 25))).toBeNull();
    });

    test("a broken localStorage doesn't break it", () => {
        jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("blocked");
        });
        expect(pickDoodle("", day(12, 25)).id).toBe("christmas");
    });
});

describe("start", () => {
    test("adds nothing at all on a normal day", async () => {
        buildPage();
        const before = document.documentElement.outerHTML;
        await expect(start({ search: "", date: day(3, 3), doodles: [] })).resolves.toBeNull();
        expect(document.documentElement.outerHTML).toBe(before);
    });

    test("adds the splash and logo layers on a doodle day", async () => {
        buildPage();
        autoLoad();
        const doodle = await start({ search: "", date: day(12, 25) });

        expect(doodle.id).toBe("christmas");
        expect(document.documentElement.getAttribute("data-doodle")).toBe("christmas");
        expect(document.querySelector("link").getAttribute("href")).toBe("css/doodles.css");

        const splash = document.querySelector(".media-wrapper .mb-doodle-splash");
        expect(splash.getAttribute("src")).toBe("images/doodles/christmas/splash.svg");
        expect(splash.getAttribute("aria-hidden")).toBe("true");

        const logo = document.querySelector("#mb-logo .mb-doodle-logo");
        expect(logo.getAttribute("src")).toBe("images/doodles/christmas/logo.svg");
        // The original logo is still there, untouched.
        expect(document.querySelector("#mb-logo img").getAttribute("src")).toBe("images/logo.svg");
    });

    test("keeps the logo layer on the logo when it resizes", async () => {
        buildPage();
        autoLoad();
        let onResize;
        window.ResizeObserver = class {
            constructor(cb) {
                onResize = cb;
            }
            observe() {}
        };
        await start({ search: "", date: day(12, 25) });
        const logo = document.querySelector("#mb-logo img");
        const layer = document.querySelector(".mb-doodle-logo");
        const size = { offsetLeft: 4, offsetTop: 6, offsetWidth: 129, offsetHeight: 55 };
        Object.entries(size).forEach(([key, value]) =>
            Object.defineProperty(logo, key, { value, configurable: true })
        );
        onResize();
        expect(layer.style.left).toBe("4px");
        expect(layer.style.top).toBe("6px");
        expect(layer.style.width).toBe("129px");
        expect(layer.style.height).toBe("55px");
        delete window.ResizeObserver;
    });

    test("skips layers whose artwork no longer matches the page", async () => {
        buildPage({ video: "new-splash.webm", logo: "images/new-logo.svg" });
        autoLoad();
        await start({ search: "", date: day(12, 25) });
        expect(document.querySelector(".mb-doodle-layer")).toBeNull();
    });

    test("a season adds only the splash layer, the logo stays as it is", async () => {
        buildPage();
        autoLoad();
        await start({ search: "", date: day(7, 7) });
        expect(document.querySelector(".mb-doodle-splash").getAttribute("src")).toBe(
            "images/doodles/rainy/splash.svg"
        );
        expect(document.querySelector(".mb-doodle-logo")).toBeNull();
    });

    test("skips the splash layer for a renamed splash video", async () => {
        buildPage({ video: "loading-animation-v2.webm" });
        autoLoad();
        await start({ search: "", date: day(12, 25) });
        expect(document.querySelector(".mb-doodle-splash")).toBeNull();
        expect(document.querySelector(".mb-doodle-logo")).not.toBeNull();
    });

    test("skips the splash layer on dark and high-contrast themes", async () => {
        for (const theme of ["dark", "highcontrast"]) {
            buildPage();
            autoLoad();
            document.body.classList.add(theme);
            await start({ search: "", date: day(12, 25) });
            expect(document.querySelector(".mb-doodle-splash")).toBeNull();
            expect(document.querySelector(".mb-doodle-logo")).not.toBeNull();
            document.body.classList.remove(theme);
            jest.restoreAllMocks();
        }
    });

    test("skips the splash layer if the app finished loading first", async () => {
        buildPage();
        autoLoad();
        document.getElementById("loading-image-container").style.display = "none";
        await start({ search: "", date: day(12, 25) });
        expect(document.querySelector(".mb-doodle-splash")).toBeNull();
        expect(document.querySelector(".mb-doodle-logo")).not.toBeNull();
    });

    test("only adds the layers a doodle has", async () => {
        buildPage();
        autoLoad();
        const doodles = [{ id: "logo-only", from: "03-03", to: "03-03", logo: true }];
        await start({ search: "", date: day(3, 3), doodles });
        expect(document.querySelector(".mb-doodle-splash")).toBeNull();
        expect(document.querySelector(".mb-doodle-logo")).not.toBeNull();
    });

    test("a missing SVG leaves the page as it was", async () => {
        buildPage();
        autoLoad(el => el.tagName === "IMG");
        await expect(start({ search: "", date: day(12, 25) })).resolves.toMatchObject({
            id: "christmas"
        });
        expect(document.querySelector(".mb-doodle-layer")).toBeNull();
    });

    test("a missing stylesheet means no doodle at all", async () => {
        buildPage();
        autoLoad(el => el.tagName === "LINK");
        await expect(start({ search: "", date: day(12, 25) })).resolves.toBeNull();
        expect(document.querySelector(".mb-doodle-layer")).toBeNull();
        expect(document.documentElement.hasAttribute("data-doodle")).toBe(false);
    });

    test("works when the page has no splash or logo", async () => {
        document.head.innerHTML = "";
        document.body.innerHTML = "";
        autoLoad();
        await expect(start({ search: "", date: day(12, 25) })).resolves.toMatchObject({
            id: "christmas"
        });
    });
});

describe("artwork", () => {
    const fs = require("fs");
    const path = require("path");
    const dir = path.join(__dirname, "../../../images/doodles");

    DOODLES.forEach(d => {
        ["splash", "logo"]
            .filter(layer => d[layer])
            .forEach(layer => {
                test(`${d.id}/${layer}.svg exists, is small and safe`, () => {
                    const file = path.join(dir, d.id, layer + ".svg");
                    const svg = fs.readFileSync(file, "utf8");
                    expect(svg.length).toBeLessThan(40 * 1024);
                    expect(svg).not.toMatch(/<script|javascript:|\son\w+=|<foreignObject/i);
                    expect(svg).not.toMatch(/(href|src)=["']https?:/i);
                    expect(svg).toContain("prefers-reduced-motion");
                    const vb = layer === "splash" ? "0 0 3338 1442" : "0 0 34.131249 14.552089";
                    expect(svg).toContain(`viewBox="${vb}"`);
                });
            });
    });
});
