// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, see <https://www.gnu.org/licenses/>.

const fs = require("fs");
const path = require("path");

const README_PATH = path.resolve(__dirname, "..", "..", "README.md");

function toHeadingSlug(heading) {
    return heading
        .replace(/<[^>]+>/g, "")
        .replace(/[`*_~]/g, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-");
}

describe("README internal anchor links", () => {
    test("every in-page link resolves to a rendered heading or anchor", () => {
        const readme = fs.readFileSync(README_PATH, "utf8");
        const targets = new Set(
            [...readme.matchAll(/<a\s+(?:name|id)\s*=\s*"([^"]+)"/g)].map(match => match[1])
        );

        for (const match of readme.matchAll(/^#{1,6}\s+(.+)$/gm)) {
            targets.add(toHeadingSlug(match[1]));
        }

        const links = [...readme.matchAll(/\]\(#([^)\s]+)\)/g)].map(match => match[1]);

        expect(links.length).toBeGreaterThan(0);
        for (const link of links) {
            expect(targets.has(link)).toBe(true);
        }
    });
});
