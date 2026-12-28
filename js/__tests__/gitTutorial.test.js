// Copyright (c) 2026 Harihara Vardhan
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

const GitTutorial = require("../gitTutorial");

describe("GitTutorial - 4-Step Interactive Guide", () => {
    let mockActivity;

    beforeAll(() => {
        window.HTMLMediaElement.prototype.play = jest.fn(() => Promise.resolve());
        window.HTMLMediaElement.prototype.pause = jest.fn();
        window.HTMLMediaElement.prototype.load = jest.fn();
    });

    beforeEach(() => {
        document.body.innerHTML = `
            <div id="toolbars"></div>
        `;

        mockActivity = {
            gitDropdownUI: {
                _showCreateFlow: jest.fn(),
                _showCommitFlow: jest.fn(),
                _showHistoryPanel: jest.fn()
            },
            planet: {
                openPlanet: jest.fn()
            }
        };
    });

    afterEach(() => {
        GitTutorial.close();
    });

    test("open() mounts tutorial overlay to the document body", () => {
        GitTutorial.open(mockActivity);

        const overlay = document.getElementById("git-tutorial-overlay");
        expect(overlay).not.toBeNull();

        const activeStep = overlay.querySelector("#gt-step-0");
        expect(activeStep).not.toBeNull();
        expect(activeStep.querySelector(".gt-chip").textContent).toContain("Track my project");
    });

    test("close() removes tutorial overlay from document", () => {
        GitTutorial.open(mockActivity);
        expect(document.getElementById("git-tutorial-overlay")).not.toBeNull();

        GitTutorial.close();
        expect(document.getElementById("git-tutorial-overlay")).toBeNull();
    });

    test("navigates through all 4 steps using Next and Back buttons", () => {
        GitTutorial.open(mockActivity);

        const nextBtn = document.getElementById("gt-next-btn");
        const backBtn = document.getElementById("gt-back-btn");

        // Step 1 -> Step 2
        nextBtn.click();
        const step1 = document.getElementById("gt-step-1");
        expect(step1.getAttribute("aria-hidden")).toBe("false");
        expect(step1.querySelector(".gt-chip").textContent).toContain("Mark this moment");

        // Step 2 -> Step 3
        nextBtn.click();
        const step2 = document.getElementById("gt-step-2");
        expect(step2.getAttribute("aria-hidden")).toBe("false");
        expect(step2.querySelector(".gt-chip").textContent).toContain("Time travel");

        // Step 3 -> Step 4
        nextBtn.click();
        const step3 = document.getElementById("gt-step-3");
        expect(step3.getAttribute("aria-hidden")).toBe("false");
        expect(step3.querySelector(".gt-chip").textContent).toContain("Remix from Planet");
        expect(nextBtn.textContent).toContain("Done");

        // Step 4 -> Step 3 (Back)
        const prevBtn = document.getElementById("gt-prev");
        prevBtn.click();
        expect(document.getElementById("gt-step-2").getAttribute("aria-hidden")).toBe("false");
    });

    test("clicking Done on the last step closes the tutorial", () => {
        GitTutorial.open(mockActivity);

        const nextBtn = document.getElementById("gt-next-btn");

        // Advance to step 4
        nextBtn.click();
        nextBtn.click();
        nextBtn.click();

        // Click Done
        nextBtn.click();
        expect(document.getElementById("git-tutorial-overlay")).toBeNull();
    });

    test("navigates using step indicator dots", () => {
        GitTutorial.open(mockActivity);

        const dots = document.querySelectorAll(".gt-dot");
        expect(dots.length).toBe(4);

        // Click step 3 dot (index 2: Time travel)
        dots[2].click();
        expect(document.getElementById("gt-step-2").getAttribute("aria-hidden")).toBe("false");

        // Click step 1 dot (index 0: Track my project)
        dots[0].click();
        expect(document.getElementById("gt-step-0").getAttribute("aria-hidden")).toBe("false");
    });

    test("Escape key closes the tutorial", () => {
        GitTutorial.open(mockActivity);
        expect(document.getElementById("git-tutorial-overlay")).not.toBeNull();

        // Dispatch Escape keydown
        const escEvent = new KeyboardEvent("keydown", { key: "Escape" });
        document.dispatchEvent(escEvent);

        expect(document.getElementById("git-tutorial-overlay")).toBeNull();
    });

    test("styles overlay and shell with scrollable behavior on short viewports", () => {
        GitTutorial.open(mockActivity);

        const styleEl = document.getElementById("git-tutorial-styles");
        expect(styleEl).not.toBeNull();
        expect(styleEl.textContent).toContain("overflow-y: auto");
        expect(styleEl.textContent).toContain("box-sizing: border-box");
        expect(styleEl.textContent).toContain("@media (max-height: 640px)");
        expect(styleEl.textContent).toContain("margin: 0 auto;");
    });

    test("lazy-loads tutorial videos only when their step becomes active", () => {
        const loadMock = jest.fn();
        const originalLoad = window.HTMLMediaElement.prototype.load;
        window.HTMLMediaElement.prototype.load = loadMock;

        try {
            GitTutorial.open(mockActivity);

            const video0 = document.getElementById("gt-video-0");
            const video1 = document.getElementById("gt-video-1");
            const video2 = document.getElementById("gt-video-2");

            // Only step 0 video should attach <source> and load on open()
            expect(video0.querySelector("source").getAttribute("src")).toBe(
                "videos/git-save-a-spot.mp4"
            );
            expect(video0.preload).toBe("auto");
            expect(video1.querySelector("source")).toBeNull();
            expect(video1.dataset.src).toBe("videos/git-mark-this-moment.mp4");
            expect(video1.preload).toBe("none");
            expect(video2.querySelector("source")).toBeNull();
            expect(video2.dataset.src).toBe("videos/git-timeline.mp4");
            expect(video2.preload).toBe("none");
            expect(loadMock).toHaveBeenCalledTimes(1);

            // Navigating to step 1 loads only step 1 video
            document.getElementById("gt-next-btn").click();
            expect(video1.querySelector("source").getAttribute("src")).toBe(
                "videos/git-mark-this-moment.mp4"
            );
            expect(video1.preload).toBe("auto");
            expect(video2.querySelector("source")).toBeNull();
            expect(loadMock).toHaveBeenCalledTimes(2);

            // Navigating to step 2 loads step 2 video
            document.getElementById("gt-next-btn").click();
            expect(video2.querySelector("source").getAttribute("src")).toBe(
                "videos/git-timeline.mp4"
            );
            expect(video2.preload).toBe("auto");
            expect(loadMock).toHaveBeenCalledTimes(3);

            // Revisiting step 0 does not duplicate <source> or call load() again
            document.querySelectorAll(".gt-dot")[0].click();
            expect(video0.querySelectorAll("source").length).toBe(1);
            expect(loadMock).toHaveBeenCalledTimes(3);
        } finally {
            window.HTMLMediaElement.prototype.load = originalLoad;
        }
    });
});

describe("GitTutorial translations", () => {
    const originalTranslate = global._;

    beforeAll(() => {
        window.HTMLMediaElement.prototype.play = jest.fn(() => Promise.resolve());
        window.HTMLMediaElement.prototype.pause = jest.fn();
        window.HTMLMediaElement.prototype.load = jest.fn();
    });

    beforeEach(() => {
        document.body.innerHTML = "";
        global._ = text => `[${text}]`;
    });

    afterEach(() => {
        GitTutorial.close();
        global._ = originalTranslate;
    });

    test("translates the step text, keeping the bold labels as markup", () => {
        GitTutorial.open({});

        const step = document.getElementById("gt-step-0");
        expect(step.querySelector(".gt-chip").textContent).toContain("[Track my project]");
        expect(step.querySelector(".gt-heading").textContent).toBe("[Save your project!]");

        const body = step.querySelector(".gt-body-text");
        expect(body.textContent).toContain("[Click [Track my project] in the Git menu");
        expect(body.querySelector("strong").textContent).toBe("[Track my project]");
        expect(body.querySelectorAll("br").length).toBe(2);
        expect(step.querySelector(".gt-tip").textContent).toContain(
            "[You only need to do this once per project."
        );
    });

    test("translates every step, including the remix image alt text", () => {
        GitTutorial.open({});

        const chips = [...document.querySelectorAll(".gt-chip")].map(c => c.textContent.trim());
        expect(chips).toEqual([
            "[Track my project]",
            "[Mark this moment]",
            "[Time travel]",
            "[Remix from Planet]"
        ]);
        expect(document.querySelector(".gt-img").getAttribute("alt")).toBe("[Remix from Planet]");
        expect(document.getElementById("gt-step-2").querySelector("strong").textContent).toBe(
            "[Time travel]"
        );
    });

    test("translates the panel title, buttons and video controls", () => {
        GitTutorial.open({});

        expect(document.getElementById("gt-topbar-left").textContent).toContain("[Git Tutorial]");
        expect(document.getElementById("gt-close").textContent).toContain("[Close]");
        expect(document.getElementById("gt-prev").getAttribute("aria-label")).toBe("[Previous]");
        expect(document.getElementById("gt-next-arrow").getAttribute("aria-label")).toBe("[Next]");
        expect(document.querySelector(".gt-play-btn").getAttribute("aria-label")).toBe(
            "[Play / Pause]"
        );
        expect(document.querySelector(".gt-timeline").getAttribute("aria-label")).toBe(
            "[Video timeline]"
        );
    });

    test("fills in the step counter and switches Next to Done on the last step", () => {
        GitTutorial.open({});

        const stepNum = document.getElementById("gt-step-num");
        const nextBtn = document.getElementById("gt-next-btn");
        expect(stepNum.textContent).toBe("[Step 1 of 4]");
        expect(nextBtn.textContent).toBe("[Next] →");

        nextBtn.click();
        nextBtn.click();
        nextBtn.click();
        expect(stepNum.textContent).toBe("[Step 4 of 4]");
        expect(nextBtn.textContent).toBe("[Done]");
    });

    test("shows a translated message when the tutorial is finished", () => {
        const activity = { textMsg: jest.fn() };
        GitTutorial.open(activity);

        const nextBtn = document.getElementById("gt-next-btn");
        for (let i = 0; i < 4; i++) nextBtn.click();

        expect(activity.textMsg).toHaveBeenCalledWith(
            '[Ready! Click "[Track my project]" in the Git menu to save your project!]',
            4000
        );
    });

    test("keeps quotes in a translated image alt text inside the attribute", () => {
        global._ = text => (text === "Remix from Planet" ? 'Remix "Planet" & <more>' : text);
        GitTutorial.open({});

        const img = document.querySelector(".gt-img");
        expect(img.getAttribute("alt")).toBe('Remix "Planet" & <more>');
        expect(img.getAttribute("src")).toBe("images/fork_planet.png");
    });

    test("uses the new language when the tutorial is opened again", () => {
        GitTutorial.open({});
        GitTutorial.close();

        global._ = text => (text === "Save your project!" ? "¡Guarda tu proyecto!" : text);
        GitTutorial.open({});

        expect(document.querySelector("#gt-step-0 .gt-heading").textContent).toBe(
            "¡Guarda tu proyecto!"
        );
    });

    test("renders DOM safely without invoking innerHTML setter and treats markup in translations as text", () => {
        const headingPayload = '<img src=x onerror="alert(1)"><script>evil()</script>';
        const templatePayload = "<svg onload=1>%s</svg><b>not-bold</b>";
        const boldPayload = "<script>bold()</script>";
        const zeroPlaceholderTemplate = "Plain text <img src=x> without placeholder";
        const repeatedPlaceholderTemplate = "First %s then %s";

        const translations = {
            "Save your project!": headingPayload,
            "Click %s in the Git menu to save your project.": templatePayload,
            "Track my project": boldPayload,
            "Think of it like a %s that remembers everything you do.": zeroPlaceholderTemplate,
            "Click %s to see every moment you have saved, from most recent to oldest.":
                repeatedPlaceholderTemplate
        };
        global._ = text => translations[text] || text;

        const innerHTMLSpy = jest.spyOn(Element.prototype, "innerHTML", "set");
        try {
            GitTutorial.open({});

            expect(innerHTMLSpy).not.toHaveBeenCalled();

            const heading = document.querySelector("#gt-step-0 .gt-heading");
            expect(heading.textContent).toBe(headingPayload);
            expect(heading.querySelector("img, script")).toBeNull();

            const step0Body = document.querySelector("#gt-step-0 .gt-body-text");
            expect(step0Body.querySelector("img, script, svg, b")).toBeNull();
            const step0Strongs = [...step0Body.querySelectorAll("strong")].map(
                el => el.textContent
            );
            expect(step0Strongs).toEqual([boldPayload]);
            expect(step0Body.textContent).toContain(
                `<svg onload=1>${boldPayload}</svg><b>not-bold</b>`
            );
            expect(step0Body.textContent).toContain(zeroPlaceholderTemplate);

            const step2Body = document.querySelector("#gt-step-2 .gt-body-text");
            const step2Strongs = [...step2Body.querySelectorAll("strong")].map(
                el => el.textContent
            );
            expect(step2Strongs).toEqual(["Time travel", "Time travel", "Go back to this version"]);
            expect(step2Body.textContent).toContain("First Time travel then Time travel");

            const bulbIcon = document.querySelector("#gt-bulb svg");
            expect(bulbIcon).not.toBeNull();
            expect(bulbIcon.getAttribute("viewBox")).toBe("0 0 256 256");
        } finally {
            innerHTMLSpy.mockRestore();
        }
    });
});
