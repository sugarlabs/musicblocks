// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, beforeEach, it, expect */
const themeMenu = "#themedropdown";

const expectReachable = item => {
    const rect = item.getBoundingClientRect();
    const target = item.ownerDocument.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
    );

    expect(item.contains(target), `${item.id} is reachable`).to.equal(true);
};

describe("Theme dropdown viewport", () => {
    beforeEach(() => {
        cy.viewport(529, 667);
        cy.visit("http://127.0.0.1:3000", {
            onBeforeLoad(win) {
                win.localStorage.clear();
                win.localStorage.setItem("themePreference", "light");
            }
        });
        cy.waitForAppReady();
        cy.get(".windowFrame .wftButton.close").click({
            multiple: true,
            force: true
        });
        cy.get("#toggleAuxBtn").click();
        cy.get("#aux-toolbar").should("be.visible");
    });

    [320, 375, 529, 768, 769, 1024].forEach(width => {
        it(`keeps theme options reachable at ${width}px`, () => {
            cy.viewport(width, 667);
            cy.get("#themeSelectIcon").scrollIntoView().click();

            // Check the menu where it opens: Cypress would scroll a clipped
            // option into view before clicking it, which a user cannot do.
            cy.get(`${themeMenu} li:visible a`).should($items => {
                expect($items.toArray().map(item => item.id)).to.deep.equal([
                    "dark",
                    "highcontrast"
                ]);
                $items.each((index, item) => {
                    expectReachable(item);
                });
            });

            cy.get("#dark").click({ scrollBehavior: false });
            cy.get("body").should("have.class", "dark");
        });
    });
});
