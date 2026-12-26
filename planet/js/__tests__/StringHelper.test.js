/**
 * MusicBlocks v3.4.1
 *
 * @author Sapnil Biswas
 * @author AdityaM-IITH
 *
 * @copyright 2026 Music Blocks contributors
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

const StringHelper = require("../StringHelper");

// Mock global scope for translation _
global._ = jest.fn(str => str);

describe("StringHelper", () => {
    let helper;
    let mockPlanet;

    beforeEach(() => {
        // Reset DOM before each test
        document.body.innerHTML = "";
        mockPlanet = { IsMusicBlocks: true };
        helper = new StringHelper(mockPlanet);
        jest.clearAllMocks();
    });

    describe("Basic Functionality (Integrated)", () => {
        it("should instantiate with correct strings based on Planet.IsMusicBlocks", () => {
            const mockPlanetMusic = { IsMusicBlocks: true };
            const helperMusic = new StringHelper(mockPlanetMusic);
            const lastStringMusic = helperMusic.strings[helperMusic.strings.length - 1];
            expect(lastStringMusic[1]).toBe("Open in Music Blocks");

            const mockPlanetTurtle = { IsMusicBlocks: false };
            const helperTurtle = new StringHelper(mockPlanetTurtle);
            const lastStringTurtle = helperTurtle.strings[helperTurtle.strings.length - 1];
            expect(lastStringTurtle[1]).toBe("Open in Turtle Blocks");
        });

        it("should init and append textContent to elements matching id", () => {
            document.body.innerHTML = '<div id="logo-container">Initial</div>';
            const helperObj = new StringHelper({ IsMusicBlocks: true });

            helperObj.init();

            const elem = document.getElementById("logo-container");
            expect(elem.textContent).toBe("InitialGit Planet");
        });

        it("should init and set attribute if property is provided", () => {
            document.body.innerHTML = '<div id="close-planet"></div>';
            const helperObj = new StringHelper({ IsMusicBlocks: true });

            helperObj.init();

            const elem = document.getElementById("close-planet");
            expect(elem.getAttribute("data-tooltip")).toBe("Close Planet");
        });

        describe("toolbar icons", () => {
            const toolbarIds = ["close-planet", "planet-open-file", "planet-new-project"];
            const pressKey = (element, key) =>
                element.dispatchEvent(
                    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
                );

            beforeEach(() => {
                global.makeKeyboardAccessible =
                    require("../../../js/utils/dom-helpers").makeKeyboardAccessible;
                document.body.innerHTML =
                    toolbarIds.map(id => `<a id="${id}"></a>`).join("") +
                    '<a id="projectviewer-download-file"></a>';
            });

            afterEach(() => {
                delete global.makeKeyboardAccessible;
            });

            it("makes the icons named buttons that can be reached with Tab", () => {
                new StringHelper({ IsMusicBlocks: true }).init();

                const expectedNames = {
                    "close-planet": "Close Planet",
                    "planet-open-file": "Open project from file",
                    "planet-new-project": "New project"
                };
                for (const id of toolbarIds) {
                    const elem = document.getElementById(id);
                    expect(elem.getAttribute("role")).toBe("button");
                    expect(elem.getAttribute("tabindex")).toBe("0");
                    expect(elem.getAttribute("aria-label")).toBe(expectedNames[id]);
                }
            });

            it("activates the icons with Enter and Space", () => {
                new StringHelper({ IsMusicBlocks: true }).init();

                for (const id of toolbarIds) {
                    const elem = document.getElementById(id);
                    const onClick = jest.fn();
                    elem.addEventListener("click", onClick);

                    pressKey(elem, "Enter");
                    pressKey(elem, " ");
                    pressKey(elem, "a");

                    expect(onClick).toHaveBeenCalledTimes(2);
                }
            });

            it("leaves other tooltip icons alone", () => {
                new StringHelper({ IsMusicBlocks: true }).init();

                const other = document.getElementById("projectviewer-download-file");
                expect(other.getAttribute("data-tooltip")).toBe("Download as File");
                expect(other.hasAttribute("role")).toBe(false);
                expect(other.hasAttribute("tabindex")).toBe(false);
            });

            it("still sets the tooltips when the keyboard helper is not available", () => {
                delete global.makeKeyboardAccessible;

                expect(() => new StringHelper({ IsMusicBlocks: true }).init()).not.toThrow();
                expect(document.getElementById("close-planet").getAttribute("data-tooltip")).toBe(
                    "Close Planet"
                );
            });
        });

        it("should not throw error when init runs and elements are missing", () => {
            document.body.innerHTML = ""; // No elements exist
            const helperObj = new StringHelper({ IsMusicBlocks: true });

            expect(() => {
                helperObj.init();
            }).not.toThrow();
        });
    });

    describe("Detailed Coverage & Edge Cases (Improvements)", () => {
        describe("constructor", () => {
            it("should populate the strings array", () => {
                expect(Array.isArray(helper.strings)).toBe(true);
                expect(helper.strings.length).toBeGreaterThan(0);
            });

            it("should contain the expected element IDs", () => {
                const ids = helper.strings.map(entry => entry[0]);
                expect(ids).toContain("logo-container");
                expect(ids).toContain("close-planet");
                expect(ids).toContain("local-tab");
                expect(ids).toContain("global-tab");
                expect(ids).toContain("localtitle");
                expect(ids).toContain("globaltitle");
                expect(ids).toContain("publisher-submit");
                expect(ids).toContain("deleter-button");
                expect(ids).toContain("projectviewer-open-mb");
            });

            it("should have entries with 2 or 3 elements", () => {
                for (const entry of helper.strings) {
                    expect(entry.length === 2 || entry.length === 3).toBe(true);
                }
            });

            it("should include attribute entries for tooltip and placeholder strings", () => {
                const attrEntries = helper.strings.filter(entry => entry.length === 3);
                const attrs = attrEntries.map(entry => entry[2]);
                expect(attrs).toContain("data-tooltip");
                expect(attrs).toContain("placeholder");
            });

            it("should set 'Music' in open label when IsMusicBlocks is true", () => {
                const openEntry = helper.strings.find(e => e[0] === "projectviewer-open-mb");
                expect(openEntry[1]).toContain("Music");
                expect(openEntry[1]).not.toContain("Turtle");
            });

            it("should set 'Turtle' in open label when IsMusicBlocks is false", () => {
                const turtleHelper = new StringHelper({ IsMusicBlocks: false });
                const openEntry = turtleHelper.strings.find(e => e[0] === "projectviewer-open-mb");
                expect(openEntry[1]).toContain("Turtle");
                expect(openEntry[1]).not.toContain("Music");
            });

            it("should call the translation function _ for every string", () => {
                // Re-create to count fresh calls
                const originalMock = global._;
                global._ = jest.fn(str => str);
                const h = new StringHelper({ IsMusicBlocks: true });
                expect(global._).toHaveBeenCalledTimes(h.strings.length);
                global._ = originalMock;
            });
        });

        describe("init() improvements", () => {
            it("should set textContent for elements without a third property", () => {
                document.body.innerHTML = '<div id="logo-container"></div>';
                helper.init();
                const elem = document.getElementById("logo-container");
                expect(elem.textContent).toBe("Git Planet");
            });

            it("should append to existing textContent", () => {
                document.body.innerHTML = '<div id="logo-container">Prefix</div>';
                helper.init();
                const elem = document.getElementById("logo-container");
                expect(elem.textContent).toBe("PrefixGit Planet");
            });

            it("should set translated placeholders for project search inputs", () => {
                document.body.innerHTML = `
                    <input id="local-search" />
                    <input id="global-search" />
                `;

                helper.init();

                expect(document.getElementById("local-search").getAttribute("placeholder")).toBe(
                    "Search for projects"
                );
                expect(document.getElementById("global-search").getAttribute("placeholder")).toBe(
                    "Search for projects"
                );
            });

            it("should set accessible labels for project search inputs", () => {
                document.body.innerHTML = `
                    <input id="local-search" />
                    <input id="global-search" />
                `;

                helper.init();

                expect(document.getElementById("local-search").getAttribute("aria-label")).toBe(
                    "Search for projects"
                );

                expect(document.getElementById("global-search").getAttribute("aria-label")).toBe(
                    "Search for projects"
                );
            });

            it("should handle a mix of present and missing elements", () => {
                document.body.innerHTML =
                    '<div id="logo-container"></div><div id="localtitle"></div>';
                helper.init();
                expect(document.getElementById("logo-container").textContent).toBe("Git Planet");
                expect(document.getElementById("localtitle").textContent).toBe("My Projects");
            });

            it("should process all strings entries when all elements exist", () => {
                // Create DOM elements for every entry in the strings array
                let html = "";
                for (const entry of helper.strings) {
                    html += `<div id="${entry[0]}"></div>`;
                }
                document.body.innerHTML = html;

                helper.init();

                for (const entry of helper.strings) {
                    const elem = document.getElementById(entry[0]);
                    if (entry.length === 3) {
                        expect(elem.getAttribute(entry[2])).toBe(entry[1]);
                    } else if (entry[0] === "deleter-confirm") {
                        expect(elem.innerHTML).toContain('<span id="deleter-title"></span>');
                    } else if (entry[0] === "deleter-paragraph") {
                        expect(elem.innerHTML).toContain('<span id="deleter-name"></span>');
                    } else if (entry[0] === "projectviewer-report-conduct") {
                        expect(elem.innerHTML).toContain("<a ");
                    } else {
                        expect(elem.textContent).toContain(entry[1]);
                    }
                }
            });

            it("should not modify elements that are not in the strings list", () => {
                document.body.innerHTML =
                    '<div id="logo-container"></div><div id="unrelated">Original</div>';
                helper.init();
                expect(document.getElementById("unrelated").innerHTML).toBe("Original");
            });

            it("should be safe to call init() multiple times", () => {
                document.body.innerHTML = '<div id="local-tab"></div>';
                helper.init();
                helper.init();
                const elem = document.getElementById("local-tab");
                // textContent is appended, so calling init twice doubles the text
                expect(elem.textContent).toBe("LocalLocal");
            });

            it("should set data-tooltip for report-project and download-file entries", () => {
                document.body.innerHTML =
                    '<div id="projectviewer-report-project"></div>' +
                    '<div id="projectviewer-download-file"></div>';
                helper.init();
                expect(
                    document
                        .getElementById("projectviewer-report-project")
                        .getAttribute("data-tooltip")
                ).toBe("Report Project");
                expect(
                    document
                        .getElementById("projectviewer-download-file")
                        .getAttribute("data-tooltip")
                ).toBe("Download as File");
            });

            it("should render sort option labels as plain text", () => {
                document.body.innerHTML =
                    '<div id="option-recent"></div>' +
                    '<div id="option-created"></div>' +
                    '<div id="option-liked"></div>' +
                    '<div id="option-downloaded"></div>' +
                    '<div id="option-alphabetical"></div>';
                helper.init();
                expect(document.getElementById("option-recent").textContent).toBe(
                    "Recently updated"
                );
                expect(document.getElementById("option-created").textContent).toBe(
                    "Recently created"
                );
                expect(document.getElementById("option-liked").textContent).toBe("Most liked");
                expect(document.getElementById("option-downloaded").textContent).toBe(
                    "Most downloaded"
                );
                expect(document.getElementById("option-alphabetical").textContent).toBe("A-Z");
            });

            it("should preserve safe HTML only for allowlisted strings", () => {
                document.body.innerHTML =
                    '<div id="deleter-confirm"></div>' +
                    '<div id="projectviewer-report-conduct"></div>';

                helper.init();

                expect(document.getElementById("deleter-confirm").innerHTML).toContain(
                    '<span id="deleter-title"></span>'
                );
                const reportLink = document
                    .getElementById("projectviewer-report-conduct")
                    .querySelector("a");
                const reportElem = document.getElementById("projectviewer-report-conduct");

                expect(reportElem.querySelector("script")).toBe(null);
                expect(reportElem.querySelector("[onclick]")).toBe(null);
                expect(reportElem.querySelector('a[href^="javascript:"]')).toBe(null);
                expect(reportLink.getAttribute("href")).toBe(
                    "https://github.com/sugarlabs/sugar-docs/blob/master/CODE_OF_CONDUCT.md"
                );
                expect(reportLink.getAttribute("target")).toBe("_blank");
                expect(reportLink.getAttribute("rel")).toBe("noopener noreferrer");
            });

            it("should strip unsafe HTML from allowlisted localization strings", () => {
                document.body.innerHTML = '<div id="projectviewer-report-conduct"></div>';
                helper.strings = [
                    [
                        "projectviewer-report-conduct",
                        '<a href="javascript:alert(1)" onclick="alert(2)">Report</a><script>alert(3)</script>'
                    ]
                ];

                helper.init();

                const elem = document.getElementById("projectviewer-report-conduct");
                expect(elem.querySelector("script")).toBe(null);
                expect(elem.querySelector("[onclick]")).toBe(null);
                expect(elem.querySelector('a[href^="javascript:"]')).toBe(null);
                expect(elem.textContent).toContain("Report");
                expect(elem.textContent).toContain("alert(3)");
            });

            it("should render non-allowlisted HTML as plain text", () => {
                document.body.innerHTML = '<div id="logo-container"></div>';

                helper.strings = [["logo-container", "<img src=x onerror=alert(1)>"]];

                helper.init();

                const elem = document.getElementById("logo-container");

                expect(elem.querySelector("img")).toBe(null);
                expect(elem.querySelector("script")).toBe(null);
                expect(elem.querySelector("[onerror]")).toBe(null);
                expect(elem.textContent).toContain("<img");
            });
        });
    });
});
