/**
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Sugar Labs
 */

const fs = require("fs");
const os = require("os");
const path = require("path");

const {
    countInText,
    countInFile,
    scanDirectory,
    summarize,
    compareBaseline
} = require("../check-console-usage");

describe("check-console-usage", () => {
    describe("countInText", () => {
        it("counts direct console.log/debug/warn/error calls", () => {
            expect(countInText("console.log('a')")).toBe(1);
            expect(countInText("console.debug('a'); console.warn('b'); console.error('c');")).toBe(
                3
            );
        });

        it("tolerates whitespace between console, method, and paren", () => {
            expect(countInText("console . log ( 'a' )")).toBe(1);
        });

        it.each([
            "// console.log('example')",
            "/* console.warn('example') */",
            "/** Example: console.error('example') */",
            "const sample = \"console.debug('example')\";",
            "const sample = `console.log('example')`;",
            "const pattern = /console.log(x)/;"
        ])("ignores console-like text in %s", source => {
            expect(countInText(source)).toBe(0);
        });

        it("counts calls in template interpolations and skips the literal text", () => {
            expect(countInText("`console.log('example') ${console.warn('actual')}`")).toBe(1);
        });

        it("counts real calls with comments between tokens", () => {
            expect(countInText("console /* explain */ . log(/* argument */ 'a')")).toBe(1);
        });

        it("counts optional calls and statically named computed methods", () => {
            expect(
                countInText("console?.log('a'); console.warn?.('b'); console['error']('c');")
            ).toBe(3);
        });

        it("recognizes explicit global console references and excludes unrelated objects", () => {
            expect(
                countInText(
                    "window.console.log('a'); globalThis['console'].warn('b'); self.console.debug('c'); global.console.error('d');"
                )
            ).toBe(4);
            expect(countInText("other.console.log('e'); other['console'].warn('f');")).toBe(0);
        });

        it.each([
            "const console = customLogger; console.log('a');",
            "function f(console) { console.warn('a'); }",
            "function f() { console.error('a'); var console; }",
            "import console from 'custom-logger'; console.debug('a');",
            "try {} catch (console) { console.log('a'); }",
            "function f(window) { window.console.log('a'); }",
            "function f(globalThis) { globalThis['console']?.warn('a'); }"
        ])("ignores a shadowed console receiver in %s", source => {
            expect(countInText(source)).toBe(0);
        });

        it("counts real global console calls outside shadowed scopes", () => {
            expect(
                countInText(
                    "console.log('a'); { const console = customLogger; console.log('b'); globalThis.console.log('c'); } console.warn('d');"
                )
            ).toBe(3);
        });

        it("does not count dynamic method names or references", () => {
            expect(
                countInText("console[method]('a'); console['log']; console.log.call(console, 'a');")
            ).toBe(0);
        });

        it("rejects invalid JavaScript instead of silently skipping it", () => {
            expect(() => countInText("console.log(")).toThrow();
        });

        it("ignores other console methods and non-calls", () => {
            expect(countInText("console.info('a'); console.table(rows);")).toBe(0);
            expect(countInText("console.log.bind(console)")).toBe(0);
            expect(countInText("myconsole.log('a')")).toBe(0);
        });
    });

    describe("countInFile", () => {
        it("identifies the malformed source file in parse errors", () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), "mb-console-usage-"));
            try {
                const file = path.join(root, "broken.js");
                fs.writeFileSync(file, "console.log(");
                expect(() => countInFile(file)).toThrow(/broken\.js/);
            } finally {
                fs.rmSync(root, { recursive: true, force: true });
            }
        });
    });

    describe("scanDirectory", () => {
        it("counts real calls and skips comments, __tests__, node_modules and non-JavaScript files", () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), "mb-console-usage-"));

            try {
                fs.mkdirSync(path.join(root, "sub"));
                fs.mkdirSync(path.join(root, "__tests__"));
                fs.mkdirSync(path.join(root, "node_modules"));
                fs.writeFileSync(
                    path.join(root, "node_modules", "dep.js"),
                    "console.log('skip');\n"
                );
                fs.writeFileSync(
                    path.join(root, "a.js"),
                    "console.log('a');\nconsole.warn('b');\n// console.error('example');\n"
                );
                fs.writeFileSync(path.join(root, "sub", "b.js"), "console.error('c');\n");
                fs.writeFileSync(
                    path.join(root, "__tests__", "c.test.js"),
                    "console.log('skip');\n"
                );
                fs.writeFileSync(path.join(root, "notes.txt"), "console.log('skip');\n");

                const results = scanDirectory(root);

                expect(results).toHaveLength(2);
                expect(summarize(results)).toBe(3);
                expect(compareBaseline(summarize(results), { count: 3 }).ok).toBe(true);
                fs.appendFileSync(path.join(root, "a.js"), "console.warn('new call');\n");
                expect(compareBaseline(summarize(scanDirectory(root)), { count: 3 }).ok).toBe(
                    false
                );
            } finally {
                fs.rmSync(root, { recursive: true, force: true });
            }
        });
    });

    describe("compareBaseline", () => {
        it("passes when the count is at or below the baseline", () => {
            expect(compareBaseline(10, { count: 10 }).ok).toBe(true);
            expect(compareBaseline(9, { count: 10 }).ok).toBe(true);
        });

        it("fails when the count increases", () => {
            const result = compareBaseline(11, { count: 10 });

            expect(result.ok).toBe(false);
            expect(result.delta).toBe(1);
        });
    });
});
