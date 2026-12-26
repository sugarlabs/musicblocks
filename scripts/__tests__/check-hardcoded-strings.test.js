/**
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Sugar Labs
 */

const fs = require("fs");
const os = require("os");
const path = require("path");

const { findInText, scan, findNewStrings } = require("../check-hardcoded-strings");

const texts = source => findInText(source).map(entry => entry.text);

describe("check-hardcoded-strings", () => {
    describe("findInText", () => {
        it.each([
            ['el.textContent = "Save project";', "Save project"],
            ['el.title = "Close";', "Close"],
            ['input.placeholder = "Search";', "Search"],
            ['el.setAttribute("aria-label", "Close window");', "Close window"],
            ['activity.errorMsg("Error loading plugin: " + e);', "Error loading plugin:"],
            ['activity?.textMsg("Saved");', "Saved"],
            ['el.textContent = open ? "Hide panel" : _("Show");', "Hide panel"],
            ["btn.title = `Remove line ${n}`;", "Remove line"],
            ['el.setAttribute("data-tooltip", "Restore last item");', "Restore last item"],
            [
                'el.textContent = "Use this rule: .a { color: red; }";',
                "Use this rule: .a { color: red; }"
            ],
            [
                'const p = document.createElement("p"); p.textContent = "Save project";',
                "Save project"
            ],
            ["el.title = `Save\n    project`;", "Save project"],
            ['el["title"] = "Close";', "Close"],
            ['activity["errorMsg"]("Not saved");', "Not saved"],
            ['el["setAttribute"]("alt", "Project image");', "Project image"]
        ])("reports %s", (source, expected) => {
            expect(texts(source)).toEqual([expected]);
        });

        it.each([
            ['el.textContent = _("Save project");'],
            ['activity.errorMsg(`${_("Cannot find block")} ${name}`);'],
            ['el.textContent = "arrow_drop_down";'],
            ['el.textContent = "";'],
            ['const s = document.createElement("style"); s.textContent = ".a { color: red }";'],
            ['const s = document.createElement("style"); s.textContent = `.a { color: ${c}; }`;'],
            ['el.setAttribute("data-tooltip", _("Restore last item"));'],
            ["el.textContent = `${a}/${b}`;"],
            ['el.setAttribute("class", "Big button");'],
            ['el.id = "Save project";'],
            ['el[title] = "Save project";'],
            ['el["id"] = "Save project";'],
            ['// el.textContent = "Save project";']
        ])("ignores %s", source => {
            expect(texts(source)).toEqual([]);
        });

        it("reports the line of the string", () => {
            expect(findInText('\n\nel.title = "Close";')).toEqual([{ line: 3, text: "Close" }]);
        });
    });

    describe("scan", () => {
        it("groups findings by relative path and skips tests", () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), "mb-hardcoded-strings-"));

            try {
                fs.mkdirSync(path.join(root, "js", "sub", "__tests__"), { recursive: true });
                const source = 'el.title = "Close";\n';
                fs.writeFileSync(path.join(root, "js", "sub", "a.js"), source);
                fs.writeFileSync(path.join(root, "js", "sub", "notes.txt"), source);
                fs.writeFileSync(path.join(root, "js", "sub", "__tests__", "a.test.js"), source);

                expect(scan(root, ["js"])).toEqual({
                    "js/sub/a.js": [{ line: 1, text: "Close" }]
                });
            } finally {
                fs.rmSync(root, { recursive: true, force: true });
            }
        });
    });

    describe("findNewStrings", () => {
        const found = (...entries) => entries.map((text, i) => ({ line: i + 1, text }));

        it("passes strings at or below their baseline count", () => {
            const baseline = { "a.js": { Close: 2, Save: 1 } };

            expect(findNewStrings({ "a.js": found("Close", "Close", "Save") }, baseline)).toEqual(
                {}
            );
            expect(findNewStrings({ "a.js": found("Close") }, baseline)).toEqual({});
        });

        it("reports a new string even if another in the same file was translated", () => {
            expect(
                findNewStrings(
                    { "a.js": found("Close", "Open") },
                    { "a.js": { Close: 1, Save: 1 } }
                )
            ).toEqual({ "a.js": [{ line: 2, text: "Open" }] });
        });

        it("reports every occurrence of a string used more often than allowed", () => {
            expect(
                findNewStrings({ "a.js": found("Close", "Close") }, { "a.js": { Close: 1 } })
            ).toEqual({ "a.js": found("Close", "Close") });
        });

        it("reports strings in a file that is not in the baseline", () => {
            expect(findNewStrings({ "b.js": found("Close") }, { "a.js": { Close: 1 } })).toEqual({
                "b.js": found("Close")
            });
        });
    });
});
