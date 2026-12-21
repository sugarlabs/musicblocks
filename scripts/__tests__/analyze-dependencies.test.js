// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const SCRIPT_PATH = path.join(__dirname, "../analyze-dependencies.py");

function runAnalyzer(jsDir, outputDir) {
    execFileSync(
        "python3",
        [SCRIPT_PATH, "--js-dir", jsDir, "--output-dir", outputDir, "--no-svg"],
        { encoding: "utf8" }
    );
    const reportPath = path.join(outputDir, "dependency-analysis-report.json");
    const dotPath = path.join(outputDir, "dependency-graph.dot");
    return {
        report: JSON.parse(fs.readFileSync(reportPath, "utf8")),
        dot: fs.readFileSync(dotPath, "utf8")
    };
}

describe("analyze-dependencies.py", () => {
    let tmpDir;
    let jsDir;
    let outDir;

    beforeEach(() => {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-analyze-deps-"));
        jsDir = path.join(tmpDir, "js");
        outDir = path.join(tmpDir, "out");
        fs.mkdirSync(jsDir);
    });

    afterEach(() => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it("tracks duplicate exported symbols with sorted owners and deterministic edges", () => {
        fs.mkdirSync(path.join(jsDir, "sub"));
        fs.mkdirSync(path.join(jsDir, "__tests__"));

        fs.writeFileSync(path.join(jsDir, "b.js"), "/* exported sharedFn, onlyB */\n");
        fs.writeFileSync(path.join(jsDir, "a.js"), "/* exported sharedFn */\n");
        fs.writeFileSync(
            path.join(jsDir, "sub", "consumer.js"),
            "/* global sharedFn, sharedFn, onlyB */\n"
        );
        fs.writeFileSync(
            path.join(jsDir, "__tests__", "ignored.test.js"),
            "/* exported sharedFn */\n"
        );

        const { report, dot } = runAnalyzer(jsDir, outDir);
        const ownerA = path.join(jsDir, "a.js").replace(/\\/g, "/");
        const ownerB = path.join(jsDir, "b.js").replace(/\\/g, "/");
        const consumer = path.join(jsDir, "sub", "consumer.js").replace(/\\/g, "/");

        expect(report.modules_total).toBe(3);
        expect(report.symbol_mapping_total).toBe(2);
        expect(report.duplicate_symbols_total).toBe(1);
        expect(report.duplicate_symbols).toEqual({
            sharedFn: [ownerA, ownerB]
        });
        expect(report.dependencies_total).toBe(3);

        const edgeA = `"${consumer}" -> "${ownerA}" [label="sharedFn"];`;
        const edgeB = `"${consumer}" -> "${ownerB}" [label="sharedFn"];`;
        const edgeOnlyB = `"${consumer}" -> "${ownerB}" [label="onlyB"];`;
        expect(dot.indexOf(edgeA)).toBeGreaterThan(-1);
        expect(dot.indexOf(edgeB)).toBeGreaterThan(dot.indexOf(edgeA));
        expect(dot.indexOf(edgeOnlyB)).toBeGreaterThan(-1);
    });

    it("produces identical output across repeated runs and skips self-dependencies", () => {
        fs.writeFileSync(path.join(jsDir, "self.js"), "/* exported foo */\n/* global foo */\n");
        fs.writeFileSync(path.join(jsDir, "other.js"), "/* exported bar */\n/* global foo */\n");

        const first = runAnalyzer(jsDir, path.join(tmpDir, "out1"));
        const second = runAnalyzer(jsDir, path.join(tmpDir, "out2"));

        expect(first.report).toEqual(second.report);
        expect(first.dot).toBe(second.dot);
        expect(first.report.duplicate_symbols_total).toBe(0);
        expect(first.report.duplicate_symbols).toEqual({});
        expect(first.report.dependencies_total).toBe(1);
    });
});
