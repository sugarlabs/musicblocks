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

const GUIDE_DIR = path.resolve(__dirname, "..");
const INDEX_PATH = path.join(GUIDE_DIR, "index.html");

function extractTargets(source) {
    return new Set([
        ...[...source.matchAll(/\b(?:id|name)\s*=\s*["']([^"']+)["']/g)].map(match => match[1])
    ]);
}

describe("English guide table of contents", () => {
    test("every TOC link resolves to an existing guide page and anchor", () => {
        const html = fs.readFileSync(INDEX_PATH, "utf8");
        const start = html.indexOf('<h2><a name="TOC">');
        const end = html.indexOf("<p>Many of the examples", start);
        const toc = html.slice(start, end);
        const links = [...toc.matchAll(/href\s*=\s*["']([^"']+)["']/g)].map(match => match[1]);

        expect(start).toBeGreaterThan(-1);
        expect(end).toBeGreaterThan(start);
        expect(links.length).toBeGreaterThan(0);

        for (const link of links) {
            const [page, fragment] = link.split("#");
            const pagePath = path.resolve(GUIDE_DIR, page || "index.html");
            expect(fs.existsSync(pagePath)).toBe(true);
            if (fragment) {
                const targets = extractTargets(fs.readFileSync(pagePath, "utf8"));
                expect(targets.has(fragment)).toBe(true);
            }
        }
    });
});
