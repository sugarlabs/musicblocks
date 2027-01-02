// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, it, expect */
const newProjectTrigger = "[data-activates='newdropdown']";
const newProjectMenu = "#newdropdown";
const confirmationMessage = "#confirmation-message";
const confirmButton = "#new-project";
const cancelButton = "#cancel-project";

const expectReachable = item => {
    const rect = item.getBoundingClientRect();
    const doc = item.ownerDocument;
    const target = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);

    expect(item.contains(target), item.id).to.equal(true);
};

// Materialize 0.100.2 opens dropdowns with a 300ms slideDown that clears
// inline style.height on completion while animating opacity to 1.
const waitForDropdownSettled = () => {
    cy.get(newProjectMenu)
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

describe("New project dropdown viewport", () => {
    [320, 375, 390, 600, 768].forEach(width => {
        it(`keeps message and buttons inside the viewport at ${width}px`, () => {
            setupAtViewport(width, 667);
            cy.get(newProjectTrigger).filter(":visible").first().scrollIntoView().click();

            waitForDropdownSettled();

            cy.get(newProjectMenu).should($menu => {
                const rect = $menu[0].getBoundingClientRect();
                expect(rect.left, "menu left bound").to.be.at.least(0);
                expect(rect.right, "menu right bound").to.be.at.most(width);
                expect(rect.bottom, "menu bottom bound").to.be.at.most(667);
            });

            cy.get(confirmationMessage).should($msg => {
                const msg = $msg[0];
                const rect = msg.getBoundingClientRect();
                expect(rect.left, "message left bound").to.be.at.least(0);
                expect(rect.right, "message right bound").to.be.at.most(width);
                expect(msg.scrollWidth, "message text not clipped").to.be.at.most(msg.clientWidth);
            });

            [confirmButton, cancelButton].forEach(selector => {
                cy.get(selector).should($btn => {
                    const rect = $btn[0].getBoundingClientRect();
                    expect(rect.left, `${selector} left bound`).to.be.at.least(0);
                    expect(rect.right, `${selector} right bound`).to.be.at.most(width);
                    expectReachable($btn[0]);
                });
            });
        });
    });
});
