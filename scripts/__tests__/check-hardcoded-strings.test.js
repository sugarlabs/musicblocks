/**
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Sugar Labs
 */

const fs = require("fs");
const os = require("os");
const path = require("path");

const { findInText, scan, filesOverBaseline } = require("../check-hardcoded-strings");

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
            ["btn.title = `Remove line ${n}`;", "Remove line"]
        ])("reports %s", (source, expected) => {
            expect(texts(source)).toEqual([expected]);
        });

        it.each([
            ['el.textContent = _("Save project");'],
            ['activity.errorMsg(`${_("Cannot find block")} ${name}`);'],
            ['el.textContent = "arrow_drop_down";'],
            ['el.textContent = "";'],
            ["el.textContent = `${a}/${b}`;"],
            ['el.setAttribute("class", "Big button");'],
            ['el.id = "Save project";'],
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

    describe("filesOverBaseline", () => {
        const found = count => new Array(count).fill({ line: 1, text: "Close" });

        it("passes files at or below their baseline", () => {
            expect(filesOverBaseline({ "a.js": found(2) }, { "a.js": 2 })).toEqual([]);
            expect(filesOverBaseline({ "a.js": found(1) }, { "a.js": 2 })).toEqual([]);
        });

        it("fails a new file and a file that grew, even if another shrank", () => {
            const results = { "a.js": found(1), "b.js": found(3), "c.js": found(1) };

            expect(filesOverBaseline(results, { "a.js": 5, "b.js": 2 })).toEqual(["b.js", "c.js"]);
        });
    });
});
