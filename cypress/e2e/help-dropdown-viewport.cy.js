// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, beforeEach, it, expect */
const helpTrigger = '[data-activates="helpdropdown"]';
const helpMenu = "#helpdropdown";

describe("Help dropdown viewport", () => {
    beforeEach(() => {
        cy.viewport(529, 667);
        cy.visit("http://127.0.0.1:3000", {
            onBeforeLoad(win) {
                win.localStorage.clear();
            }
        });
        cy.waitForAppReady();
        cy.get(".windowFrame .wftButton.close").click({
            multiple: true,
            force: true
        });
    });

    [320, 375, 529, 768, 769, 1024].forEach(width => {
        it(`keeps Help menu items reachable at ${width}px`, () => {
            cy.viewport(width, 667);
            cy.get(helpTrigger).scrollIntoView().click();

            cy.get(helpMenu).should("be.visible");

            cy.get(`${helpMenu} li a`).should($items => {
                expect($items).to.have.length(5);

                $items.each((index, item) => {
                    const rect = item.getBoundingClientRect();
                    const doc = item.ownerDocument;

                    const target = doc.elementFromPoint(
                        rect.left + rect.width / 2,
                        rect.top + rect.height / 2
                    );

                    expect(item.contains(target), item.textContent.trim()).to.equal(true);
                });
            });
        });
    });
});
