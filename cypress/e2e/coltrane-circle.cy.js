/* global cy, beforeEach, describe, it */

/**
 * Cypress E2E test for the Coltrane circle widget.
 *
 * The fixture has a Coltrane circle block and one mouse that plays C4, E4 and
 * G♯4, then the three together. The notes are a major third apart, so they
 * divide the octave into three equal parts (an augmented triad) and stand on
 * one ring of the Coltrane layout.
 */

const FRAME = '.windowFrame[aria-label="coltrane circle"]';
const frame = () => cy.get(FRAME, { timeout: 30000 });
const inFrame = (selector, options = {}) =>
    cy.get(FRAME + " " + selector, { timeout: 30000, ...options });

describe("Coltrane circle widget", () => {
    beforeEach(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();

        cy.get("#load").click();
        cy.get("#myOpenFile").selectFile("cypress/fixtures/coltrane-circle-minimal.tb", {
            force: true
        });
        cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
        cy.get("#errorText").should("not.be.visible");
        cy.window({ timeout: 20000 }).should(win => {
            const blocks = win.ActivityContext.getActivity().blocks.blockList;
            expect(
                blocks.filter(b => b.name === "pitch" && !b.trash),
                "pitches loaded"
            ).to.have.length(6);
        });
    });

    it("draws the melody, names the chord and starts afresh on the next run", () => {
        cy.get("#play").click();
        frame().should("be.visible");
        inFrame("canvas").should("be.visible");
        inFrame("button").should("have.length.at.least", 12);

        inFrame(".coltrane-info")
            .should("contain.text", "C, E, G♯")
            .and("contain.text", "augmented triad");

        cy.window({ timeout: 20000 }).should(win => {
            // The mouse of the default project is in the trash, so take the only trail.
            const widget = win.ActivityContext.getActivity().logo.coltraneCircle;
            expect([...widget._trails.values()]).to.deep.equal([[0, 4, 8, 0]]);
        });
        cy.get("#errorText").should("not.be.visible");

        // The next run clears the trail of the last one, in the same window.
        cy.window().then(win => {
            win.ActivityContext.getActivity().__firstWidget =
                win.ActivityContext.getActivity().logo.coltraneCircle;
        });
        cy.get("#play").click();
        cy.window({ timeout: 20000 }).should(win => {
            const activity = win.ActivityContext.getActivity();
            expect(activity.logo.coltraneCircle).to.equal(activity.__firstWidget);
            expect([...activity.logo.coltraneCircle._trails.values()]).to.deep.equal([
                [0, 4, 8, 0]
            ]);
        });
        frame().should("have.length", 1);
    });

    it("switches layouts and closes with its block", () => {
        cy.get("#play").click();
        frame().should("be.visible");

        // A canvas fills its parent in the app's style sheet; resizing the browser
        // must not stretch the circle out of its window.
        cy.window().then(win => win.dispatchEvent(new win.Event("resize")));
        inFrame("canvas").should($canvas => {
            const rect = $canvas[0].getBoundingClientRect();
            expect(Math.round(rect.width)).to.equal(Math.round(rect.height));
            expect(rect.height).to.be.at.most(420);
        });
        inFrame(".coltrane-info").should("be.visible");
        inFrame("button[data-pc]")
            .first()
            .should($b => {
                expect($b[0].parentElement.getBoundingClientRect().width).to.be.at.most(1);
            });

        inFrame(".coltrane-title").should("contain.text", "Coltrane");
        inFrame('[role="button"][aria-label="Change the layout"]').first().click();
        inFrame(".coltrane-title").should("have.text", "Circle of fifths");
        inFrame('[role="button"][aria-label="Change the layout"]').first().click();
        inFrame(".coltrane-title").should("have.text", "Chromatic circle");
        inFrame('.coltrane-layout-btn[data-layout="coltrane"]').click();
        inFrame(".coltrane-title").should("contain.text", "Coltrane");
        inFrame("#coltraneAxesToggle").click().should("have.attr", "aria-pressed", "false");
        inFrame("#coltraneAxesToggle").click().should("have.attr", "aria-pressed", "true");

        cy.window().then(win => {
            const blocks = win.ActivityContext.getActivity().blocks;
            const blk = blocks.blockList.findIndex(b => b.name === "coltranecircle");
            blocks.sendStackToTrash(blocks.blockList[blk]);
        });
        cy.get('.windowFrame[aria-label="coltrane circle"]').should("not.exist");
    });
});
