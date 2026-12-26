// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or modify it
// under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

/* global cy, beforeEach, describe, it, expect */

describe("Help dropdown responsive viewport", () => {
    beforeEach(() => {
        cy.viewport(529, 667);
        cy.visit("http://127.0.0.1:3000", {
            onBeforeLoad(win) {
                win.localStorage.clear();
            }
        });
        cy.waitForAppReady();
        cy.get(".windowFrame .wftButton.close").click({ multiple: true, force: true });
    });

    it("opens completely below the toolbar on a 529px-wide viewport", () => {
        cy.get("#helpIcon").click({ force: true });

        cy.get("#helpdropdown")
            .should("be.visible")
            .and($menu => {
                const menuRect = $menu[0].getBoundingClientRect();
                const toolbarRect = Cypress.$("#toolbars")[0].getBoundingClientRect();

                expect(menuRect.left).to.be.at.least(0);
                expect(menuRect.right).to.be.at.most(529);
                expect(menuRect.top).to.be.at.least(Math.floor(toolbarRect.bottom));
                expect(menuRect.bottom).to.be.at.most(667);
            });

        cy.get("#helpdropdown li:visible").should("have.length", 5);
    });
});
