// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, it, expect */
const saveTriggerBeg = "#saveButton";
const saveMenuBeg = "#saveddropdownbeg";
const saveTriggerAdv = "#saveButtonAdvanced";
const saveMenuAdv = "#saveddropdown";

const expectReachable = item => {
    const rect = item.getBoundingClientRect();
    const doc = item.ownerDocument;
    const target = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    // Disabled options (e.g. #save-png-beg before artwork is drawn) use
    // .inactiveLink (pointer-events: none), so hit-testing lands on the <li>.
    const container = item.classList.contains("inactiveLink") ? item.parentElement : item;

    expect(container.contains(target), item.id).to.equal(true);
};

// Materialize 0.100.2 opens dropdowns with a 300ms slideDown that clears
// inline style.height on completion while animating opacity to 1.
const waitForDropdownSettled = selector => {
    cy.get(selector)
        .should("be.visible")
        .should($menu => {
            const menu = $menu[0];
            const style = menu.ownerDocument.defaultView.getComputedStyle(menu);
            expect(menu.style.height, "inline height cleared after slideDown").to.equal("");
            expect(parseFloat(style.opacity), "opacity animation complete").to.equal(1);
        });
};

const setupAtViewport = (width, height) => {
    cy.viewport(width, height);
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
};

describe("Save dropdown viewport", () => {
    [320, 375, 529, 760, 768, 1024].forEach(width => {
        it(`keeps beginner Save menu items reachable at ${width}px`, () => {
            setupAtViewport(width, 667);
            cy.get(saveTriggerBeg).scrollIntoView().click();

            waitForDropdownSettled(saveMenuBeg);

            cy.get(`${saveMenuBeg} li a`).should($items => {
                expect($items.length).to.be.greaterThan(0);
                $items.each((_idx, item) => {
                    expectReachable(item);
                });
            });

            cy.get(saveMenuBeg).should($menu => {
                const rect = $menu[0].getBoundingClientRect();
                expect(rect.right).to.be.at.most(width);
                expect(rect.bottom).to.be.at.most(667);
            });
        });
    });

    it("caps height and scrolls to the last advanced Save item at 375x320", () => {
        setupAtViewport(375, 320);
        cy.get("#toggleAuxBtn").click();
        cy.get("#aux-toolbar").should("be.visible");
        cy.get("#advancedMode").scrollIntoView().click();
        cy.get(saveTriggerAdv).scrollIntoView().click();

        waitForDropdownSettled(saveMenuAdv);

        cy.get(saveMenuAdv).should($menu => {
            const menu = $menu[0];
            const rect = menu.getBoundingClientRect();
            expect(rect.right).to.be.at.most(375);
            expect(rect.bottom).to.be.at.most(320);
            expect(menu.scrollHeight).to.be.greaterThan(menu.clientHeight);
        });

        cy.get(`${saveMenuAdv} li a:visible`)
            .last()
            .scrollIntoView()
            .should($last => {
                expectReachable($last[0]);
            });
    });
});
