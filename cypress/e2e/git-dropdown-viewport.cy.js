// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global cy, describe, it, expect */
describe("My Project viewport evidence", () => {
    for (const version of ["after"]) {
        it(version, () => {
            cy.viewport(320, 240);

            cy.visit("http://127.0.0.1:3000", {
                onBeforeLoad(win) {
                    win.localStorage.clear();
                }
            });
            cy.waitForAppReady();
            cy.get(".windowFrame .wftButton.close").click({ multiple: true, force: true });
            cy.get(".windowFrame:visible").should("not.exist");
            cy.get("#gitProjectBtn").scrollIntoView().click();
            cy.get("#gitdropdown").should("be.visible").and("have.css", "opacity", "1");
            cy.screenshot(`menu-${version}-pointer`, { capture: "viewport" });
            let pointer;
            const check = () =>
                cy.get("#gitdropdown").should($m => {
                    const r = $m[0].getBoundingClientRect();
                    expect(r.left).to.be.at.least(0);
                    expect(r.right).to.be.at.most(320);
                    expect(r.top).to.be.at.least(0);
                    expect(r.bottom).to.be.at.most(240);
                    const w = $m[0].ownerDocument.defaultView;
                    const hit = $m[0].ownerDocument.elementFromPoint(
                        r.left + r.width / 2,
                        r.top + r.height / 2
                    );
                    const list = [];
                    for (let e = hit; e; e = e.parentElement) {
                        const c = w.getComputedStyle(e);
                        list.push([e.id, e.className, c.zIndex, c.position]);
                    }
                    expect(
                        $m,
                        JSON.stringify({ rect: r, style: $m[0].getAttribute("style"), hit: list })
                    ).to.be.visible;
                });
            if (version === "after")
                check().then($m => {
                    pointer = [$m[0].style.top, $m[0].style.maxHeight];
                });
            cy.get("#gitProjectBtn").click();
            cy.get("#gitdropdown").should("not.be.visible");
            cy.get("#gitProjectBtn").focus().trigger("keydown", { key: "Enter", keyCode: 13 });
            cy.get("#gitdropdown").should("be.visible").and("have.css", "opacity", "1");
            cy.screenshot(`menu-${version}-keyboard`, { capture: "viewport" });
            if (version === "after")
                check().then($m =>
                    expect([$m[0].style.top, $m[0].style.maxHeight]).to.deep.equal(pointer)
                );
            cy.clock();
            cy.get("#gitProjectBtn").click();
            cy.tick(100);
            cy.get("#gitProjectBtn").click();
            cy.tick(500);
            cy.clock().then(clock => clock.restore());
            cy.get("#gitdropdown").should("be.visible").and("have.css", "opacity", "1");
            cy.screenshot(`menu-${version}-reopen`, { capture: "viewport" });
            if (version === "after") check();
        });
    }
});
