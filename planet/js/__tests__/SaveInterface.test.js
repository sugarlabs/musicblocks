/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 e-esakman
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

const SaveInterface = require("../SaveInterface");

describe("SaveInterface", () => {
    let saveInterface;
    let mockPlanet;

    const originalUnderscore = global._;

    beforeAll(() => {
        global._ = jest.fn(str => str);
    });

    afterAll(() => {
        global._ = originalUnderscore;
    });

    beforeEach(() => {
        mockPlanet = { IsMusicBlocks: true };
        saveInterface = new SaveInterface(mockPlanet);
        document.body.innerHTML = "";
    });

    describe("constructor", () => {
        it("should set templates correctly for Music Blocks", () => {
            expect(saveInterface.buttonTemplate).toContain("Music Blocks");
            expect(saveInterface.htmlSaveTemplate).toContain("Music Blocks Project");
        });

        it("should set templates correctly for Turtle Blocks", () => {
            mockPlanet.IsMusicBlocks = false;
            const turtleInterface = new SaveInterface(mockPlanet);

            expect(turtleInterface.buttonTemplate).toContain("Turtle Blocks");
            expect(turtleInterface.htmlSaveTemplate).toContain("Turtle Blocks Project");
        });
    });

    describe("prepareHTML", () => {
        it("should replace template placeholders correctly", () => {
            const html = saveInterface.prepareHTML(
                "My Project",
                '{"blocks":[]}',
                "data:image/png;base64,123",
                "A cool project",
                "abc-123"
            );

            expect(html).toContain("My Project");
            expect(html).toContain(encodeURIComponent("abc-123"));
            expect(html).toContain("A cool project");
        });

        it("should escape HTML to prevent script injection", () => {
            const html = saveInterface.prepareHTML('<script>alert("xss")</script>', "", "", "", "");
            expect(html).not.toContain("<script>");
        });

        it("should escape project data safely", () => {
            const html = saveInterface.prepareHTML(
                "name",
                '<img src=x onerror=alert("xss")>',
                "",
                "desc",
                "id"
            );

            expect(html).not.toContain('<img src=x onerror=alert("xss")>');
            expect(html).toContain("&lt;img");
        });

        it("should reject invalid data URLs", () => {
            const html = saveInterface.prepareHTML(
                "name",
                "data",
                "data:text/html;base64,abc",
                "desc",
                "id"
            );

            expect(html).toContain('src=""');
        });

        it("allows http/https image URLs", () => {
            const url = "https://example.com/image.png";

            const html = saveInterface.prepareHTML("name", "data", url, "desc", "id");

            expect(html).toContain(url);
        });

        it("should handle missing project id gracefully", () => {
            const html = saveInterface.prepareHTML("name", "data", "", "desc", undefined);

            expect(html).not.toContain("Open in");
        });

        it("should handle empty image string safely", () => {
            const html = saveInterface.prepareHTML("name", "data", "", "desc", "id");

            expect(html).toContain('src=""');
        });

        it("should block unsafe image URLs", () => {
            const html = saveInterface.prepareHTML(
                "name",
                "data",
                "javascript:alert(1)",
                "desc",
                "id"
            );

            expect(html).toContain('src=""');
        });

        it("should allow valid image data URLs", () => {
            const validImage = "data:image/png;base64,iVBORw0KGgoAAAANS";
            const html = saveInterface.prepareHTML("name", "data", validImage, "desc", "id");

            expect(html).toContain(validImage);
        });

        it("should default description when null", () => {
            const html = saveInterface.prepareHTML("name", "data", "", null, "id");

            expect(html).toContain("No description provided");
        });

        it("handles undefined inputs safely", () => {
            const html = saveInterface.prepareHTML(
                undefined,
                undefined,
                undefined,
                undefined,
                undefined
            );

            expect(html).toBeDefined();
        });
    });

    describe("downloadURL", () => {
        it("should create an anchor element and triggers download", () => {
            const spyCreate = jest.spyOn(document, "createElement");
            const spyAppend = jest.spyOn(document.body, "appendChild");
            const spyRemove = jest.spyOn(document.body, "removeChild");

            saveInterface.downloadURL("test.html", "data:text/plain,hello");

            expect(spyCreate).toHaveBeenCalledWith("a");
            expect(spyAppend).toHaveBeenCalled();
            expect(spyRemove).toHaveBeenCalled();
        });
    });

    describe("saveHTML", () => {
        it("should generate encoded HTML and triggers download", () => {
            const spyPrepare = jest
                .spyOn(saveInterface, "prepareHTML")
                .mockReturnValue("<html>ok</html>");

            const spyDownload = jest
                .spyOn(saveInterface, "downloadURL")
                .mockImplementation(() => {});

            saveInterface.saveHTML("myfile", "data", "image", "desc", "id");

            expect(spyPrepare).toHaveBeenCalled();
            expect(spyDownload).toHaveBeenCalledTimes(1);
            expect(spyDownload.mock.calls[0][0]).toBe("myfile.html");
            expect(spyDownload.mock.calls[0][1]).toMatch(/^data:text\/plain/);
        });
    });

    describe("showToast", () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it("should render a toast element with text and remove after timeout", () => {
            saveInterface.showToast("Test notification");
            const toast = document.querySelector(".planet-toast");
            expect(toast).not.toBeNull();
            expect(toast.textContent).toBe("Test notification");
            expect(toast.getAttribute("role")).toBe("status");

            jest.advanceTimersByTime(3000);
            expect(toast.parentNode).toBeNull();
        });

        it("should render an error toast as an alert", () => {
            saveInterface.showToast("Error occurred", true);
            const toast = document.querySelector(".planet-toast");
            expect(toast).not.toBeNull();
            expect(toast.textContent).toBe("Error occurred");
            expect(toast.getAttribute("role")).toBe("alert");
            expect(toast.classList.contains("planet-toast-error")).toBe(true);
        });
    });
});

describe("Planet HTML export round trip", () => {
    const originalUnderscore = global._;

    beforeAll(() => {
        global._ = jest.fn(str => str);
    });

    afterAll(() => {
        global._ = originalUnderscore;
    });

    it("loads a downloaded project back with its apostrophes intact", () => {
        const { parseProjectFileData } = require("../../../js/utils/utils.js");
        const saveInterface = new SaveInterface({ IsMusicBlocks: true });
        const projectData = JSON.stringify([[0, ["text", { value: "Let's sing" }], 0, 0, [null]]]);

        const html = saveInterface.prepareHTML("Let's sing", projectData, "", "desc", "id");

        // Planet HTML exports write an apostrophe as &#39;.
        expect(html).toContain("Let&#39;s sing");

        const loaded = parseProjectFileData(html.replace(/\n/g, " "), "project.html");

        expect(loaded[0][1][1].value).toBe("Let's sing");
    });
});
