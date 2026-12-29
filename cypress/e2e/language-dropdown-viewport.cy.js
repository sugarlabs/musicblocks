// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, beforeEach, it, expect */
const languageTrigger = "#languageSelectIcon";
const languageMenu = "#languagedropdown";

const expectReachable = item => {
    const rect = item.getBoundingClientRect();
    const doc = item.ownerDocument;
    const target = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);

    expect(item.contains(target), item.id).to.equal(true);
};

// Materialize 0.100.2 opens dropdowns with a 300ms slideDown that clears
// inline style.height on completion while animating opacity to 1.
const waitForDropdownSettled = () => {
    cy.get(languageMenu)
        .should("be.visible")
        .should($menu => {
            const menu = $menu[0];
            const style = menu.ownerDocument.defaultView.getComputedStyle(menu);
            expect(menu.style.height, "inline height cleared after slideDown").to.equal("");
            expect(parseFloat(style.opacity), "opacity animation complete").to.equal(1);
        });
};

describe("Language dropdown viewport", () => {
    beforeEach(() => {
        cy.viewport(375, 667);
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
        cy.get("#toggleAuxBtn").click();
        cy.get("#aux-toolbar").should("be.visible");
    });

    [320, 375, 529, 760, 768, 1024].forEach(width => {
        it(`keeps Language menu items reachable at ${width}px`, () => {
            cy.viewport(width, 667);
            cy.get(languageTrigger).scrollIntoView().click();

            waitForDropdownSettled();

            cy.get(`${languageMenu} li a`)
                .first()
                .should($first => {
                    expectReachable($first[0]);
                });

            cy.get(languageMenu).should($menu => {
                const rect = $menu[0].getBoundingClientRect();
                expect(rect.right).to.be.at.most(width);
                expect(rect.bottom).to.be.at.most(667);
            });
        });
    });

    it("caps height and scrolls to the last language on a short viewport (375x320)", () => {
        cy.viewport(375, 320);
        cy.get(languageTrigger).scrollIntoView().click();

        waitForDropdownSettled();

        cy.get(languageMenu).should($menu => {
            const menu = $menu[0];
            const rect = menu.getBoundingClientRect();
            expect(rect.right).to.be.at.most(375);
            expect(rect.bottom).to.be.at.most(320);
            expect(menu.scrollHeight).to.be.greaterThan(menu.clientHeight);
        });

        cy.get(`${languageMenu} li a:visible`)
            .last()
            .scrollIntoView()
            .should($last => {
                expectReachable($last[0]);
            });

        cy.get(languageMenu).should($menu => {
            const rect = $menu[0].getBoundingClientRect();
            expect(rect.right).to.be.at.most(375);
            expect(rect.bottom).to.be.at.most(320);
        });
    });
});
