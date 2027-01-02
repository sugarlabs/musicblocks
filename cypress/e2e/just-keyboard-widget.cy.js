// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or modify it
// under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation; either version 3 of the License, or
// (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public License
// along with this library; if not, write to the Free Software Foundation,
// 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, beforeEach, afterEach, describe, expect, it */

/**
 * Cypress E2E test suite for the Just Intonation 2D Lattice Keyboard widget (Issue #1354).
 */

const JUST_KEYBOARD_DIALOG = '[role="dialog"][aria-label="just keyboard"]';
const CLOSE_BUTTON = '[role="button"][aria-label="Close window"]';

const loadJustKeyboardFixture = () => {
    cy.get("#load").click();
    cy.get("#myOpenFile").selectFile("cypress/fixtures/just-keyboard-widget-minimal.tb", {
        force: true
    });

    let stableObservations = 0;
    cy.window({ timeout: 30000 }).should(win => {
        const { blocks } = win.ActivityContext.getActivity();
        const fullyLoaded =
            blocks._loadCounter === 0 &&
            blocks.blockList.some(block => !block.trash && block.name === "justkeyboard");
        stableObservations = fullyLoaded ? stableObservations + 1 : 0;
        expect(
            stableObservations,
            "fixture justkeyboard block should remain fully loaded"
        ).to.be.at.least(5);
    });

    cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
    cy.get("#errorText").should("not.be.visible");
};

const openJustKeyboardWidget = () => {
    loadJustKeyboardFixture();
    cy.get("#play").click();

    cy.get(JUST_KEYBOARD_DIALOG, { timeout: 45000 }).should("be.visible");
    cy.get("#justLatticeContainer", { timeout: 45000 }).should("exist");
};

const justKeyboardFrame = () => cy.get(JUST_KEYBOARD_DIALOG);

describe("Just Intonation 2D Lattice Keyboard widget", () => {
    beforeEach(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.reload();
        cy.waitForAppReady();

        cy.document().then(doc => {
            if (!doc || !doc.body) return;
            const closeButtons = doc.querySelectorAll(".windowFrame .wftButton.close");
            closeButtons.forEach(btn => btn.click());
        });
    });

    afterEach(() => {
        cy.document().then(doc => {
            if (!doc || !doc.body) return;
            doc.body.classList.remove("dark", "highcontrast");
            const stopBtn = doc.querySelector("#stop");
            if (stopBtn) stopBtn.click();
            const closeButtons = doc.querySelectorAll(".windowFrame .wftButton.close");
            closeButtons.forEach(btn => btn.click());
        });
    });

    it("opens via block execution in calm Starter (3x3) mode, expands to 35-cell lattice, and supports Chord Hold 4:5:6", () => {
        openJustKeyboardWidget();

        justKeyboardFrame().should("be.visible");
        justKeyboardFrame()
            .find(".wftTitle")
            .should("be.visible")
            .and("contain.text", "just keyboard");

        justKeyboardFrame()
            .find("#justLatticeContainer")
            .should("have.class", "just-lattice-simple");
        justKeyboardFrame().find(".just-lattice-cell").should("have.length", 9);
        justKeyboardFrame().find('.just-lattice-cell-root[data-cell-key="0,0,0"]').should("exist");

        // Toggle movable 4:5:6 triad mode in Starter view and click G (1,0,0) to move the triad
        justKeyboardFrame().find("#justLatticeQuickTriadBtn").click({ scrollBehavior: false });
        justKeyboardFrame()
            .find("#justLatticeQuickTriadBtn")
            .should("have.attr", "aria-pressed", "true");
        justKeyboardFrame()
            .find('.just-lattice-cell[data-cell-key="1,0,0"]')
            .trigger("pointerdown", { scrollBehavior: false });
        justKeyboardFrame()
            .find('.just-lattice-cell-preset[data-cell-key="2,0,0"]')
            .should("exist");
        justKeyboardFrame().find("#justLatticeQuickTriadBtn").click({ scrollBehavior: false });

        justKeyboardFrame().find("#justLatticeModeFullBtn").click({ scrollBehavior: false });
        justKeyboardFrame().find(".just-lattice-cell").should("have.length", 35);

        // Latch a pure major triad: 1/1 (C) + 5/4 (E-) + 3/2 (G)
        justKeyboardFrame().find("#justLatticeLatchBtn").click({ scrollBehavior: false });
        justKeyboardFrame()
            .find('.just-lattice-cell[data-cell-key="0,0,0"]')
            .trigger("pointerdown", { scrollBehavior: false });
        justKeyboardFrame()
            .find('.just-lattice-cell[data-cell-key="0,1,0"]')
            .trigger("pointerdown", { scrollBehavior: false });
        justKeyboardFrame()
            .find('.just-lattice-cell[data-cell-key="1,0,0"]')
            .trigger("pointerdown", { scrollBehavior: false });

        justKeyboardFrame()
            .find("#justLatticeInspector")
            .should("contain.text", "Harmonic Ratio: 4 : 5 : 6");

        cy.document().then(doc => {
            doc.body.classList.remove("dark", "highcontrast");
        });
        cy.window().then(win => win.scrollTo(0, 0));
        cy.screenshot("just-lattice-light-triad", { capture: "viewport" });

        justKeyboardFrame().find("#justLatticeSilenceBtn").click({ scrollBehavior: false });
        justKeyboardFrame().find(".just-lattice-cell-active").should("have.length", 0);
    });

    it("highlights Wolf vs Pure Fifth & 7-limit presets, supports Dark Mode, exports blocks, and closes cleanly", () => {
        openJustKeyboardWidget();

        justKeyboardFrame().find("#justLatticeModeFullBtn").click({ scrollBehavior: false });

        // Highlight Wolf vs Pure Fifth comparison in Dark Mode
        justKeyboardFrame()
            .find("#justLatticePresetSelect")
            .select("wolf-vs-pure", { scrollBehavior: false });
        justKeyboardFrame().find('.just-lattice-cell-wolf[data-cell-key="2,0,0"]').should("exist");
        justKeyboardFrame()
            .find('.just-lattice-cell-preset[data-cell-key="-2,1,0"]')
            .should("exist");

        cy.document().then(doc => {
            doc.body.classList.add("dark");
        });
        cy.window().then(win => win.scrollTo(0, 0));
        cy.screenshot("just-lattice-dark-wolf", { capture: "viewport" });
        cy.document().then(doc => {
            doc.body.classList.remove("dark");
        });

        // Switch to Harmonic 7th preset -> auto-engages 7-limit layer (7/4)
        justKeyboardFrame().find("#justLatticePresetSelect").select("harmonic-seventh");
        justKeyboardFrame().find("#justLatticeLimitSelect").should("have.value", "1");
        justKeyboardFrame()
            .find('.just-lattice-cell[data-cell-key="0,0,1"]')
            .should("contain.text", "7/4");

        // Record a cell and export to blocks onto canvas
        justKeyboardFrame().find("#justLatticeRecordBtn").click();
        justKeyboardFrame()
            .find('.just-lattice-cell[data-cell-key="0,1,1"]')
            .trigger("pointerdown");
        justKeyboardFrame().find("#justLatticeSaveBtn").click();

        cy.window().should(win => {
            const { blocks } = win.ActivityContext.getActivity();
            const hasHertz = blocks.blockList.some(b => b && !b.trash && b.name === "hertz");
            expect(hasHertz).to.be.true;
        });

        // Close window cleanly
        justKeyboardFrame().find(CLOSE_BUTTON).click();
        cy.get("#justLatticeContainer").should("not.exist");
        cy.window().should(win => {
            const { logo } = win.ActivityContext.getActivity();
            expect(logo.insideJustKeyboard).to.be.false;
        });
    });
});
