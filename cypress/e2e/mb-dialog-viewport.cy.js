// Copyright (c) 2026 macayu17
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, it, expect */

describe("dialog overflow", { retries: 0 }, () => {
    const body = ".mb-system-dialog .wfWinBody";
    const action = ".mb-system-dialog .confirm-button";

    const assertScrollableActions = () => {
        cy.get(body).should($body => {
            expect($body[0].scrollHeight).to.be.greaterThan($body[0].clientHeight);
            expect($body[0].scrollWidth).to.be.at.most($body[0].clientWidth + 1);
        });
        cy.get(body).scrollTo("bottom");
        cy.get(action).should($button => {
            const rect = $button[0].getBoundingClientRect();
            const viewport = $button[0].ownerDocument.defaultView;
            expect(rect.top).to.be.at.least(0);
            expect(rect.bottom).to.be.at.most(viewport.innerHeight);
            expect(rect.left).to.be.at.least(0);
            expect(rect.right).to.be.at.most(viewport.innerWidth);
        });
    };

    it("keeps Track my project actions above the real toolbar", () => {
        cy.viewport(320, 240);
        cy.visit("http://127.0.0.1:3000/");
        cy.waitForAppReady();
        cy.waitForStylesheetsToLoad();
        cy.get("#gitProjectBtn").click();
        cy.get("#git-create").click();
        cy.window().should(win => {
            const windows = win.getComputedStyle(win.document.getElementById("floatingWindows"));
            const toolbar = win.getComputedStyle(win.document.getElementById("toolbars"));
            expect(Number(windows.zIndex)).to.be.greaterThan(Number(toolbar.zIndex));
        });
        cy.get(".mb-system-dialog .wfWinBody").scrollTo("bottom", { ensureScrollable: false });
        cy.contains(".mb-system-dialog .confirm-button", "Next")
            .should($button => {
                const button = $button[0];
                const rect = button.getBoundingClientRect();
                const doc = button.ownerDocument;
                for (const y of [rect.top + 2, rect.bottom - 2]) {
                    expect(
                        button.contains(doc.elementFromPoint(rect.left + rect.width / 2, y))
                    ).to.equal(true);
                }
            })
            .click();
        cy.contains(".mb-system-dialog .wftTitle", "About Your Project").should("be.visible");
        cy.get(".mb-system-dialog .wfWinBody").scrollTo("bottom", { ensureScrollable: false });
        cy.contains(".mb-system-dialog .cancel-button", "Cancel").click();
        cy.get(".windowFrame.mb-system-dialog").should("not.exist");
    });

    [320, 1024].forEach(width => {
        it(`keeps long-dialog actions reachable at ${width}px and after resize`, () => {
            cy.viewport(width, 240);
            // Isolate the dialog while loading the actual application styles.
            cy.intercept("GET", "/dialog-viewport-test", {
                headers: { "content-type": "text/html" },
                body: `<!doctype html><html><head>
                    <link rel="stylesheet" href="/css/tokens.css">
                    <link rel="stylesheet" href="/css/themes.css">
                    <link rel="stylesheet" href="/css/activities.css">
                    <link rel="stylesheet" href="/dist/css/style.css">
                    <link rel="stylesheet" href="/dist/css/windows.css">
                    <link rel="stylesheet" href="/css/darkmode.css">
                    </head><body><div id="floatingWindows"></div>
                    <script src="/js/utils/utils-logic.js"></script>
                    <script src="/js/utils/mb-dialog.js"></script></body></html>`
            });
            cy.visit("http://127.0.0.1:3000/dialog-viewport-test");
            cy.window().then(win => {
                win.MBDialog.alert("word ".repeat(100) + "\nline".repeat(30), "Long dialog");
            });
            assertScrollableActions();
            cy.screenshot(`dialog-${width}-initial`, { capture: "viewport" });
            cy.viewport(width === 320 ? 1024 : 320, 240);
            assertScrollableActions();
            let initialTop;
            cy.get(".windowFrame.mb-system-dialog").then($frame => {
                initialTop = $frame[0].getBoundingClientRect().top;
            });
            cy.get(".mb-system-dialog .wfTopBar").trigger("mousedown", {
                clientX: 100,
                clientY: 25,
                button: 0
            });
            cy.document().trigger("mousemove", { clientX: 100, clientY: 180 });
            cy.window().then(win => new Promise(resolve => win.requestAnimationFrame(resolve)));
            cy.get(".windowFrame.mb-system-dialog").should($frame => {
                const rect = $frame[0].getBoundingClientRect();
                expect(rect.top).not.to.equal(initialTop);
                expect(rect.top).to.equal(240 - rect.height);
                expect(rect.bottom).to.be.at.most(240);
            });
            cy.document().trigger("mouseup");
            assertScrollableActions();
            cy.get(action).click();
            cy.get(".windowFrame.mb-system-dialog").should("not.exist");
        });
    });
});
