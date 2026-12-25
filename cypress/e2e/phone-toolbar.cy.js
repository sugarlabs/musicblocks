/* global cy, describe, it, expect */

describe("Phone toolbar", () => {
    const widths = [320, 360, 375];
    const modes = [
        { name: "beginner", stored: "true" },
        { name: "advanced", stored: "false" }
    ];

    modes.forEach(mode => {
        [true, false].forEach(showInstall => {
            widths.forEach(width => {
                const install = showInstall ? "shown" : "hidden";
                it(`keeps Help and the menu on screen at ${width}px in ${mode.name} mode with the install button ${install}`, () => {
                    cy.viewport(width, 700);
                    cy.visit("http://127.0.0.1:3000", {
                        onBeforeLoad(win) {
                            win.localStorage.setItem("beginnerMode", mode.stored);
                        }
                    });
                    cy.waitForAppReady();

                    cy.get("#installButton").then($button => {
                        $button[0].classList.toggle("hidden", !showInstall);
                    });

                    ["#helpIcon", "#menu"].forEach(selector => {
                        cy.get(selector).should($el => {
                            expect($el).to.be.visible;
                            const right = $el[0].getBoundingClientRect().right;
                            expect(right, `${selector} right edge`).to.be.at.most(width);
                        });
                    });
                });
            });
        });
    });
});
