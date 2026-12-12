/* global cy, describe, it, before, expect */

/**
 * A box named by a Number block gets a palette entry labelled with that
 * number. Opening another project afterwards, from a file or from Planet,
 * must still replace the workspace.
 */

describe("Box named by a number", () => {
    const openFile = fixture => {
        let loaded = false;
        cy.window().then(win => {
            win.pubsub.once("finishedLoading", () => {
                loaded = true;
            });
        });
        cy.get("#load").click();
        cy.get("#myOpenFile").selectFile(`cypress/fixtures/${fixture}`, { force: true });
        cy.wrap(null, { timeout: 30000 }).should(() => {
            expect(loaded, `${fixture} loaded`).to.equal(true);
        });
    };

    const blockNames = win =>
        win.ActivityContext.getActivity()
            .blocks.blockList.filter(block => block && !block.trash)
            .map(block => block.name);

    before(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
    });

    it("opens another project from a file", () => {
        openFile("numeric-box-name.tb");
        openFile("mute-two-mice.tb");
        cy.get("#errorText").should("not.be.visible");
        cy.window().then(win => {
            expect(blockNames(win)).not.to.include("storein");
        });
    });

    it("opens a saved project from Planet", () => {
        let targetId;
        openFile("mute-two-mice.tb");
        cy.window().then(win => {
            targetId =
                win.ActivityContext.getActivity().planet.planet.ProjectStorage.getCurrentProjectID();
        });
        openFile("numeric-box-name.tb");

        let loaded = false;
        cy.window().then(win => {
            win.pubsub.once("finishedLoading", () => {
                loaded = true;
            });
        });
        cy.get("#planetIcon").click();
        cy.get("#planet-iframe", { timeout: 20000 })
            .its("0.contentDocument.body")
            .then(body =>
                cy.wrap(body).find(`#local-project-image-${targetId}`, { timeout: 20000 })
            )
            .click();
        cy.wrap(null, { timeout: 30000 }).should(() => {
            expect(loaded, "mute-two-mice loaded").to.equal(true);
        });

        cy.get(".canvasHolder").should("not.have.class", "hide");
        cy.window().then(win => {
            expect(
                win.ActivityContext.getActivity().planet.planet.ProjectStorage.getCurrentProjectID()
            ).to.equal(targetId);
            expect(blockNames(win)).not.to.include("storein");
        });
    });
});
