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
const SECTION_PAGES = [
    "01-getting-started.html",
    "02-making-sounds.html",
    "03-programming-with-music.html",
    "04-widgets.html",
    "05-beyond-music-blocks.html",
    "06-appendix.html"
];

function extractTargets(source) {
    return new Set([
        ...[...source.matchAll(/\b(?:id|name)\s*=\s*["']([^"']+)["']/g)].map(match => match[1])
    ]);
}

describe("English guide section links", () => {
    test.each(SECTION_PAGES)("%s links resolve to an existing page anchor", page => {
        const pagePath = path.join(GUIDE_DIR, page);
        const html = fs.readFileSync(pagePath, "utf8");
        const links = [...html.matchAll(/href\s*=\s*["']([^"']+)["']/g)]
            .map(match => match[1])
            .filter(link => link.startsWith("#") || /^[^/]+\.html(?:#.*)?$/.test(link));

        expect(links.length).toBeGreaterThan(0);

        for (const link of links) {
            const [targetPage, fragment] = link.startsWith("#")
                ? [page, link.slice(1)]
                : link.split("#");
            const targetPath = path.join(GUIDE_DIR, targetPage);
            expect(fs.existsSync(targetPath)).toBe(true);
            if (fragment) {
                const targets = extractTargets(fs.readFileSync(targetPath, "utf8"));
                expect(targets.has(fragment)).toBe(true);
            }
        }
    });
});
