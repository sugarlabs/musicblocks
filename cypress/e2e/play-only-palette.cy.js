/* global cy, describe, it */

describe("Play only mode palette", () => {
    it("hides the block palette at a phone sized window and shows it again at desktop size", () => {
        cy.viewport(400, 700);
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.waitForStylesheetsToLoad();

        cy.get("body").should("have.class", "play-only");
        cy.get("#palette").should("not.be.visible");

        cy.viewport(1200, 900);
        cy.get("body").should("not.have.class", "play-only");
        cy.get("#palette").should("be.visible");
    });
});
