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
        let stableObservations = 0;
        cy.window({ timeout: 30000 }).should(win => {
            const { blocks } = win.ActivityContext.getActivity();
            const pitchCount = blocks.blockList.filter(b => b.name === "pitch" && !b.trash).length;
            const hasColtrane = blocks.blockList.some(b => !b.trash && b.name === "coltranecircle");
            const fullyLoaded = blocks._loadCounter === 0 && hasColtrane && pitchCount === 6;
            stableObservations = fullyLoaded ? stableObservations + 1 : 0;
            expect(
                stableObservations,
                "coltrane fixture should remain fully loaded"
            ).to.be.at.least(5);
        });
        cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
        cy.get("#errorText").should("not.be.visible");
    });

    it("draws the melody, names the chord and starts afresh on the next run", () => {
        cy.get("#play").click();
        frame().should("be.visible");
        inFrame("svg.coltrane-svg").should("be.visible");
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
            const activity = win.ActivityContext.getActivity();
            const widget = activity.logo.coltraneCircle;
            activity.__firstWidget = widget;
            activity.__resetCount = 0;
            const origReset = widget.reset.bind(widget);
            widget.reset = () => {
                activity.__resetCount += 1;
                return origReset();
            };
        });
        cy.get("#play").click();
        cy.window({ timeout: 20000 }).should(win => {
            const activity = win.ActivityContext.getActivity();
            expect(activity.__resetCount, "second run reset widget").to.be.at.least(1);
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

        // Shrinking the viewport must shrink the SVG dial cleanly while keeping it square.
        cy.viewport(1400, 520);
        inFrame("svg.coltrane-svg").should($svg => {
            const rect = $svg[0].getBoundingClientRect();
            expect(Math.round(rect.width)).to.equal(Math.round(rect.height));
            expect(rect.height).to.be.lessThan(420);
            expect(rect.height).to.be.at.least(240);
        });
        cy.viewport(1400, 1000);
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
        inFrame("#coltraneAxesToggle").click();
        inFrame("#coltraneAxesToggle").should("have.attr", "aria-pressed", "false");
        inFrame("#coltraneAxesToggle").click();
        inFrame("#coltraneAxesToggle").should("have.attr", "aria-pressed", "true");

        cy.window().should(win => {
            const widget = win.ActivityContext.getActivity().logo.coltraneCircle;
            expect(widget._isRunning()).to.equal(false);
        });
        inFrame("#coltraneWalkBtn").should("have.attr", "title");
        inFrame("#coltranePlayAllBtn").should("have.attr", "title");
        inFrame("#coltraneStartSelect").select("7");
        inFrame('.coltrane-node[data-pc="7"] .coltrane-start-ring').should("exist");
        inFrame("#coltraneStartSelect").select("0");

        inFrame("#coltraneWalkBtn").click();
        inFrame(".coltrane-info").should("contain.text", "Walk");
        inFrame("#coltraneWalkBtn").click();
        inFrame("#coltranePlayAllBtn").click();
        inFrame(".coltrane-info").should("contain.text", "Play All");
        inFrame("#coltranePlayAllBtn").click();
        inFrame("#coltraneSaveStackBtn").click();
        cy.window().should(win => {
            const blocks = win.ActivityContext.getActivity().blocks;
            const ctCount = blocks.blockList.filter(
                b => b.name === "coltranecircle" && !b.trash
            ).length;
            expect(ctCount).to.be.at.least(2);
        });

        cy.window().then(win => {
            const blocks = win.ActivityContext.getActivity().blocks;
            for (const b of blocks.blockList) {
                if (b && b.name === "coltranecircle" && !b.trash) {
                    blocks.sendStackToTrash(b);
                }
            }
        });
        cy.get('.windowFrame[aria-label="coltrane circle"]').should("not.exist");
    });
});
