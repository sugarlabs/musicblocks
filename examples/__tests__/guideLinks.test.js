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

const ROOT = path.resolve(__dirname, "..", "..");
const GUIDE_INDEX = path.join(ROOT, "Docs", "guide", "index.html");
const EXAMPLE_DIRS = [path.join(ROOT, "examples"), path.join(ROOT, "TurtleDocs", "examples")];
const ANCHOR_PATTERN = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
const HREF_PATTERN = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;
const EXTERNAL_LINK_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

function collectExamplePages(dir) {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name.endsWith(".html"))
        .map(entry => path.join(dir, entry.name));
}

function extractGuideLinks(html) {
    const links = [];

    for (const match of html.matchAll(ANCHOR_PATTERN)) {
        const text = match[2]
            .replace(/<!--[\s\S]*?-->/g, "")
            .replace(/<[^>]*>/g, "")
            .replace(/\s+/g, " ")
            .trim();
        if (text !== "Music Blocks Guide") {
            continue;
        }

        const hrefMatch = match[1].match(HREF_PATTERN);
        if (!hrefMatch) {
            continue;
        }

        const link = hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3];
        if (EXTERNAL_LINK_PATTERN.test(link) || link.startsWith("//")) {
            continue;
        }

        links.push(link);
    }

    return links;
}

describe("example page guide links", () => {
    test("every Music Blocks Guide link resolves to the guide page", () => {
        let checked = 0;

        for (const dir of EXAMPLE_DIRS) {
            for (const pagePath of collectExamplePages(dir)) {
                const html = fs.readFileSync(pagePath, "utf8");
                const links = extractGuideLinks(html);

                for (const link of links) {
                    checked++;
                    expect(link.startsWith("/")).toBe(false);
                    const targetPath = path.resolve(path.dirname(pagePath), link);
                    expect(targetPath).toBe(GUIDE_INDEX);
                    expect(fs.existsSync(targetPath)).toBe(true);
                    expect(fs.statSync(targetPath).isFile()).toBe(true);
                }
            }
        }

        expect(checked).toBeGreaterThan(0);
    });

    test("finds local guide links regardless of attribute order, whitespace, or markup", () => {
        const html = `
            <a target="_blank" href="../Docs/guide/index.html">
                <span>Music Blocks</span> <b>Guide</b>
            </a>
            <a href='/Docs/guide/index.html'> Music Blocks Guide </a>
            <a href="https://example.com/guide">Music Blocks Guide</a>
            <a href="../Docs/guide/index.html">Other link</a>
        `;

        expect(extractGuideLinks(html)).toEqual([
            "../Docs/guide/index.html",
            "/Docs/guide/index.html"
        ]);
    });
});
