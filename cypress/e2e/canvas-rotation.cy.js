/**
 * MusicBlocks v3.8.0
 *
 * @copyright 2026 Music Blocks contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

describe("Workspace rotation", () => {
    it("keeps the canvas within portrait width while the landscape resize settles", () => {
        const portrait = 390;
        const landscape = 844;
        cy.viewport(portrait, landscape);
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();

        cy.viewport(landscape, portrait);
        cy.get("#canvasContainer").should("have.css", "width", landscape + "px");
        cy.get("#myCanvas").should("have.css", "width", landscape + "px");

        // Measure before the debounced resize handler replaces the landscape dimensions.
        // Overflow at this point makes mobile Chrome scale the whole page down.
        let widths;
        cy.window().then(win => {
            const measure = () => {
                if (win.document.documentElement.clientWidth !== portrait) return;
                win.removeEventListener("resize", measure, true);
                widths = ["canvasContainer", "myCanvas"].map(
                    id => win.document.getElementById(id).getBoundingClientRect().width
                );
            };
            win.addEventListener("resize", measure, true);
        });
        cy.viewport(portrait, landscape);
        cy.window().should(win => {
            expect(widths).to.deep.equal([portrait, portrait]);
            const canvas = win.document.getElementById("myCanvas");
            expect(canvas.width).to.equal(Math.round(portrait * win.devicePixelRatio));
        });
    });
});
