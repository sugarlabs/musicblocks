/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { selectSpecs } = require("../cypress-shard");

describe("Cypress spec selection", () => {
    const files = ["z.cy.ts", "a.cy.js", "nested/c.cy.jsx", "b.cy.tsx", "helper.js"];

    test("uses stable order and includes nested specs exactly once", () => {
        const reversed = [...files].reverse();
        expect(selectSpecs(files, 1, 2)).toEqual(["a.cy.js", "nested/c.cy.jsx"]);
        expect(selectSpecs(reversed, 2, 2)).toEqual(["b.cy.tsx", "z.cy.ts"]);
    });

    test.each([
        [0, 2],
        [3, 2],
        [1, 0],
        [1, NaN],
        [1.5, 2],
        [1, 5]
    ])("rejects invalid or empty shard assignments (%s/%s)", (shard, total) => {
        expect(() => selectSpecs(files, shard, total)).toThrow();
    });

    test.each(["a,b.cy.js", "spec[1].cy.js", "a\nkey=b.cy.js", "a*.cy.js"])(
        "rejects ambiguous spec arguments %j",
        file => {
            expect(() => selectSpecs([file], 1, 1)).toThrow(/Unsupported character/);
        }
    );

    test("the two CI invocations cover nested spec files exactly once", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cypress-shard-"));
        try {
            fs.mkdirSync(path.join(root, "cypress/e2e/nested"), { recursive: true });
            for (const file of files) {
                fs.writeFileSync(path.join(root, "cypress/e2e", file), "");
            }
            const actual = ["1", "2"].flatMap(shard => {
                const output = execFileSync(
                    process.execPath,
                    [require.resolve("../cypress-shard"), shard, "2"],
                    {
                        cwd: root,
                        encoding: "utf8"
                    }
                );
                expect(output).toMatch(/^files=.+\n$/);
                return output.trim().slice("files=".length).split(",");
            });
            expect(actual.sort()).toEqual([
                "cypress/e2e/a.cy.js",
                "cypress/e2e/b.cy.tsx",
                "cypress/e2e/nested/c.cy.jsx",
                "cypress/e2e/z.cy.ts"
            ]);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
