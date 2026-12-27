// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, expect, beforeEach, describe, it */

const RECURSIVE_MIXED_PROJECT = [
    [0, "start", 80, 120, [null, 1, null]],
    [1, ["nameddo", { value: "spiral" }], 0, 0, [0, null]],
    [2, "start", 80, 320, [null, 3, null]],
    [3, "setdrum", 0, 0, [2, 4, 5, null]],
    [4, ["drumname", { value: "kick drum" }], 0, 0, [3]],
    [5, ["nameddo", { value: "beat" }], 0, 0, [3, null]],
    [6, "action", 340, 120, [null, 7, 8, null]],
    [7, ["text", { value: "spiral" }], 0, 0, [6]],
    [8, ["nameddo", { value: "step" }], 0, 0, [6, 9]],
    [9, ["nameddo", { value: "outro" }], 0, 0, [8, null]],
    [10, "action", 340, 320, [null, 11, 12, null]],
    [11, ["text", { value: "step" }], 0, 0, [10]],
    [12, ["nameddo", { value: "spiral" }], 0, 0, [10, 13]],
    [13, "do", 0, 0, [12, 14, null]],
    [14, ["box", { value: "dyn" }], 0, 0, [13]],
    [15, "action", 900, 120, [null, 16, null, null]],
    [16, ["text", { value: "beat" }], 0, 0, [15]]
];

describe("Code Map Visualizer Widget", () => {
    let codeMapErrors;

    beforeEach(() => {
        codeMapErrors = [];
        cy.viewport(1400, 1000);
        cy.visit("http://127.0.0.1:3000", {
            onBeforeLoad(win) {
                win.localStorage.clear();
                const origError = win.console.error.bind(win.console);
                win.console.error = (...args) => {
                    const text = args.map(String).join(" ");
                    if (/CallGraph|codemap|code map/i.test(text)) {
                        codeMapErrors.push(text);
                    }
                    origError(...args);
                };
            }
        });
        cy.waitForAppReady();

        cy.window().then(win => {
            if (win.jQuery) {
                win.jQuery(win).off("beforeunload");
            }
        });

        // Dismiss the first-run "Take a Tour" guide if present
        cy.get("body").then($body => {
            const closeButtons = $body.find(".windowFrame .wftButton.close");
            if (closeButtons.length) {
                cy.wrap(closeButtons).click({ multiple: true, force: true });
            }
        });
    });

    it("enforces Beginner/Advanced mode visibility, opens without duplicates, and closes cleanly", () => {
        // 1. Open auxiliary toolbar in Beginner Mode -> Code Map button must stay hidden
        cy.get("#toggleAuxBtn").click();
        cy.get("#aux-toolbar").should("be.visible");
        cy.get("#codeMapIcon").should("not.be.visible");

        // 2. Switch to Advanced mode -> Code Map button appears with visible SVG icon
        cy.get("#advancedMode").click();
        cy.get("#codeMapIcon").should("be.visible");
        cy.get("#codeMapIcon svg.codemap-toolbar-icon")
            .should("be.visible")
            .and($svg => {
                const rect = $svg[0].getBoundingClientRect();
                expect(rect.width).to.be.greaterThan(10);
                expect(rect.height).to.be.greaterThan(10);
            });

        // 3. Open Code Map and ensure repeated clicks reuse the single window
        cy.get("#codeMapIcon").click();
        cy.get(".windowFrame.codemap-widget-frame .wftTitle", { timeout: 15000 })
            .should("be.visible")
            .and("contain.text", "Code Map");
        cy.get("#codeMapIcon").click();
        cy.get(".windowFrame.codemap-widget-frame").should("have.length", 1);

        // 4. Switching back to Beginner mode hides #codeMapIcon again
        cy.get("#beginnerMode").click();
        cy.get("#codeMapIcon").should("not.be.visible");
        cy.get("#advancedMode").click();
        cy.get("#codeMapIcon").should("be.visible");

        // 5. Close cleanly
        cy.get(".windowFrame.codemap-widget-frame .wftButton.close").click();
        cy.get(".windowFrame.codemap-widget-frame").should("not.exist");
        cy.then(() => {
            expect(codeMapErrors).to.have.length(0);
        });
    });

    it("renders recursive/missing/dynamic graphs, supports search, keyboard navigation, pan/zoom, themes, load errors, and narrow viewports", () => {
        // Load a project with Start, Drum, mutual recursion, missing call, and dynamic call via file import
        cy.get("#load").click();
        cy.get("#myOpenFile").selectFile(
            {
                contents: Cypress.Buffer.from(JSON.stringify(RECURSIVE_MIXED_PROJECT)),
                fileName: "codemap-test.tb",
                mimeType: "application/json"
            },
            { force: true }
        );
        cy.get("#load-container", { timeout: 20000 }).should("not.be.visible");
        cy.window({ timeout: 20000 }).should(win => {
            expect(win.ActivityContext.getActivity().blocks.isLoading()).to.eq(false);
        });

        cy.get("#toggleAuxBtn").click();
        cy.get("#aux-toolbar").should("be.visible");
        cy.get("body").then($body => {
            if ($body.find("#advancedMode").is(":visible")) {
                cy.get("#advancedMode").click();
            }
        });

        cy.get("#codeMapIcon").click();
        cy.get(".windowFrame.codemap-widget-frame .codemap-summary-badge", { timeout: 15000 })
            .should("be.visible")
            .and("contain.text", "3 Actions")
            .and("contain.text", "6 Calls")
            .and("contain.text", "2 Recursive")
            .and("contain.text", "1 Missing");

        // Verify node categories and non-interactive missing target
        cy.get(".codemap-node-root-start").should("have.length", 1);
        cy.get(".codemap-node-root-drum").should("have.length", 1);
        cy.get(".codemap-node-recursive").should("have.length", 2);
        cy.get(".codemap-edge-recursive").should("have.length", 2);
        cy.get(".codemap-node-dynamic").should("have.length", 1);
        cy.get(".codemap-node-missing")
            .should("have.length", 1)
            .and("not.have.attr", "role", "button")
            .and("not.have.attr", "tabindex");

        // Search filter dims non-matching nodes and typing Space does NOT start playback
        cy.get(".codemap-search-input").type("spiral ");
        cy.get(".codemap-node-dimmed").should("have.length", 6);
        cy.get("#play").should("have.attr", "aria-label", "Play project");
        cy.get(".codemap-search-input").clear();
        cy.get(".codemap-node-dimmed").should("have.length", 0);

        // Keyboard Enter on Action node selects it and pans workspace blocksContainer
        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            const initialX = activity.blocksContainer.x;
            cy.get('[data-node-id="action:beat"]')
                .focus()
                .trigger("keydown", { key: "Enter", bubbles: true });
            cy.get('[data-node-id="action:beat"]').should("have.class", "codemap-node-selected");
            cy.window().should(w => {
                w.scrollTo(0, 0);
                expect(w.ActivityContext.getActivity().blocksContainer.x).to.not.eq(initialX);
            });
        });

        // Pan & Zoom changes transform while theme switching preserves it and updates colors
        cy.get(".codemap-viewport").trigger("wheel", { deltaY: -120, clientX: 300, clientY: 250 });
        cy.get(".codemap-root-group")
            .invoke("attr", "transform")
            .then(beforeThemeTransform => {
                const openThemeAndPick = themeId => {
                    // The menu fades out after each pick. Clicking the icon before the fade
                    // ends leaves it marked active but hidden, so wait for it to close first.
                    cy.get("#themedropdown").should("not.be.visible");
                    cy.get("#themeSelectIcon").click();
                    cy.get(`#${themeId}`).should("be.visible").click();
                };

                cy.get("body").then($body => {
                    if (!$body.hasClass("light")) {
                        openThemeAndPick("light");
                        cy.get(".codemap-svg")
                            .should("have.attr", "style")
                            .and("include", "#F3C800");
                        cy.get(".codemap-root-group").should(
                            "have.attr",
                            "transform",
                            beforeThemeTransform
                        );
                    }
                });

                openThemeAndPick("dark");
                cy.get(".codemap-svg").should("have.attr", "style").and("include", "#FF8F00");
                cy.get(".codemap-root-group").should(
                    "have.attr",
                    "transform",
                    beforeThemeTransform
                );

                openThemeAndPick("highcontrast");
                cy.get(".codemap-svg").should("have.attr", "style").and("include", "#FFFF00");
                cy.get(".codemap-root-group").should(
                    "have.attr",
                    "transform",
                    beforeThemeTransform
                );

                openThemeAndPick("light");
                cy.get(".codemap-svg").should("have.attr", "style").and("include", "#F3C800");
            });

        // Fit to View & Refresh
        cy.get('.windowFrame.codemap-widget-frame [data-codemap-action="fit"]').click();
        cy.get('.windowFrame.codemap-widget-frame [data-codemap-action="refresh"]').click();
        cy.get(".codemap-summary-badge").should("contain.text", "3 Actions");

        // Narrow mobile viewport (375x667) fits cleanly below toolbar without horizontal or vertical overflow
        cy.viewport(375, 667);
        cy.window().trigger("resize");
        cy.get(".windowFrame.codemap-widget-frame").should($frame => {
            const rect = $frame[0].getBoundingClientRect();
            const toolbarRect = Cypress.$("#toolbars")[0].getBoundingClientRect();
            expect(rect.left).to.be.at.least(0);
            expect(rect.right).to.be.at.most(375);
            expect(rect.top).to.be.at.least(Math.floor(toolbarRect.bottom) - 1);
            expect(rect.bottom).to.be.at.most(667);
        });
        cy.get(".windowFrame.codemap-widget-frame .wftButton.close").should("be.visible");
        cy.get(".windowFrame.codemap-widget-frame .codemap-viewport").should($vp => {
            const rect = $vp[0].getBoundingClientRect();
            expect(rect.height).to.be.greaterThan(100);
            expect(rect.right).to.be.at.most(375);
        });

        // Invalid project load triggers loadFailed state cleanly
        cy.viewport(1400, 1000);
        cy.window().trigger("resize");
        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            activity.blocks.loadNewBlocks("not-an-array");
        });
        cy.get(".codemap-summary-badge", { timeout: 10000 }).should(
            "contain.text",
            "Project load failed."
        );
        cy.get(".codemap-empty-text").should("contain.text", "Project load failed.");

        cy.get(".windowFrame.codemap-widget-frame .wftButton.close").click();
        cy.get(".windowFrame.codemap-widget-frame").should("not.exist");
        cy.then(() => {
            expect(codeMapErrors).to.have.length(0);
        });
    });
});
