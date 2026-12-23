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
const HTML_PATH = path.join(GUIDE_DIR, "index.html");
const README_PATH = path.join(GUIDE_DIR, "README.md");

function extractTargets(source) {
    return new Set([
        ...[...source.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map(match => match[1]),
        ...[...source.matchAll(/\bname\s*=\s*"([^"]+)"/g)].map(match => match[1])
    ]);
}

describe("Japanese guide in-page anchors", () => {
    test("index.html fragment links match an id or name target", () => {
        const html = fs.readFileSync(HTML_PATH, "utf8");
        const targets = extractTargets(html);
        const fragments = [...html.matchAll(/href\s*=\s*"#([^"]+)"/g)].map(match => match[1]);

        expect(fragments.length).toBeGreaterThan(0);
        for (const fragment of fragments) {
            expect(targets.has(fragment)).toBe(true);
        }
    });

    test("README.md in-page links match an explicit anchor", () => {
        const readme = fs.readFileSync(README_PATH, "utf8");
        const targets = extractTargets(readme);
        const links = [...readme.matchAll(/\]\(#((?:[^()\n]|\([^()\n]*\))+)\)/g)].map(
            match => match[1]
        );

        expect(links.length).toBeGreaterThan(0);
        for (const link of links) {
            expect(targets.has(link)).toBe(true);
        }
    });
});
