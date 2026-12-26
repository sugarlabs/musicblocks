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
const EXAMPLE_DIRS = [path.join(ROOT, "examples"), path.join(ROOT, "TurtleDocs", "examples")];

function collectExamplePages(dir) {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name.endsWith(".html"))
        .map(entry => path.join(dir, entry.name));
}

describe("example page guide links", () => {
    test("every Music Blocks Guide link resolves to the guide page", () => {
        let checked = 0;

        for (const dir of EXAMPLE_DIRS) {
            for (const pagePath of collectExamplePages(dir)) {
                const html = fs.readFileSync(pagePath, "utf8");
                const links = [
                    ...html.matchAll(/<a\s+href=["']([^"']+)["'][^>]*>Music Blocks Guide<\/a>/g)
                ]
                    .map(match => match[1])
                    .filter(link => !/^[a-z][a-z0-9+.-]*:/i.test(link) && !link.startsWith("//"));

                for (const link of links) {
                    checked++;
                    expect(link.startsWith("/")).toBe(false);
                    const targetPath = path.resolve(path.dirname(pagePath), link);
                    expect(fs.existsSync(targetPath)).toBe(true);
                    expect(fs.statSync(targetPath).isFile()).toBe(true);
                }
            }
        }

        expect(checked).toBeGreaterThan(0);
    });
});
