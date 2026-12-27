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

function resolvePythonCommand() {
    const candidates = process.platform === "win32" ? ["python", "python3"] : ["python3", "python"];
    for (const cmd of candidates) {
        try {
            execFileSync(
                cmd,
                ["-c", "import sys; raise SystemExit(0 if sys.version_info >= (3, 6) else 1)"],
                { stdio: "ignore" }
            );
            return cmd;
        } catch {
            // Try next candidate
        }
    }
    return "python3";
}

const PYTHON = resolvePythonCommand();

function runAnalyzer(jsDir, outputDir) {
    execFileSync(PYTHON, [SCRIPT_PATH, "--js-dir", jsDir, "--output-dir", outputDir, "--no-svg"], {
        encoding: "utf8"
    });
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
        const ownerA = "a.js";
        const ownerB = "b.js";
        const consumer = "sub/consumer.js";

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

    it("rejects missing and non-directory --js-dir without touching outputs", () => {
        fs.mkdirSync(outDir, { recursive: true });
        const dotPath = path.join(outDir, "dependency-graph.dot");
        const reportPath = path.join(outDir, "dependency-analysis-report.json");
        fs.writeFileSync(dotPath, "existing dot");
        fs.writeFileSync(reportPath, "existing report");

        const missingDir = path.join(tmpDir, "missing");
        const regularFile = path.join(tmpDir, "not-a-dir.js");
        fs.writeFileSync(regularFile, "/* exported foo */\n");

        for (const invalidPath of [missingDir, regularFile]) {
            let err;
            try {
                execFileSync(
                    PYTHON,
                    [SCRIPT_PATH, "--js-dir", invalidPath, "--output-dir", outDir, "--no-svg"],
                    { encoding: "utf8", stdio: "pipe" }
                );
            } catch (caught) {
                err = caught;
            }
            expect(err).toBeDefined();
            expect(err.status).toBe(2);
            expect(err.stderr).toContain("--js-dir");
        }

        expect(fs.readFileSync(dotPath, "utf8")).toBe("existing dot");
        expect(fs.readFileSync(reportPath, "utf8")).toBe("existing report");
    });

    it("allows a valid empty --js-dir", () => {
        const { report } = runAnalyzer(jsDir, outDir);
        expect(report.modules_total).toBe(0);
        expect(report.dependencies_total).toBe(0);
        expect(report.symbol_mapping_total).toBe(0);
        expect(report.duplicate_symbols_total).toBe(0);
    });

    it("scans the current directory when --js-dir is an empty string", () => {
        fs.writeFileSync(path.join(jsDir, "a.js"), "/* exported sharedFn */\n");
        fs.writeFileSync(path.join(jsDir, "b.js"), "/* global sharedFn */\n");

        execFileSync(PYTHON, [SCRIPT_PATH, "--js-dir", "", "--output-dir", outDir, "--no-svg"], {
            cwd: jsDir,
            encoding: "utf8"
        });
        const report = JSON.parse(
            fs.readFileSync(path.join(outDir, "dependency-analysis-report.json"), "utf8")
        );
        const dot = fs.readFileSync(path.join(outDir, "dependency-graph.dot"), "utf8");

        expect(report.modules_total).toBe(2);
        expect(report.dependencies_total).toBe(1);
        expect(dot).toContain('"b.js" -> "a.js" [label="sharedFn"];');
    });

    it("escapes backslashes and double quotes in DOT identifiers and labels", () => {
        if (process.platform === "win32") {
            return;
        }
        const quotedDir = path.join(tmpDir, 'analysis"fixture\\js');
        fs.mkdirSync(quotedDir, { recursive: true });
        const ownerFile = 'a"b\\c.js';
        fs.writeFileSync(path.join(quotedDir, ownerFile), "/* exported sharedFn */\n");
        fs.writeFileSync(path.join(quotedDir, "consumer.js"), "/* global sharedFn */\n");

        const { report, dot } = runAnalyzer(quotedDir, outDir);
        const escapeDot = value => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

        expect(report.modules_total).toBe(2);
        expect(report.dependencies_total).toBe(1);
        expect(dot).toContain(`"${escapeDot(ownerFile)}" [label="${escapeDot(ownerFile)}"];`);
        expect(dot).toContain(`"consumer.js" -> "${escapeDot(ownerFile)}" [label="sharedFn"];`);
        expect(dot).not.toContain(`"${ownerFile}"`);
    });

    it("normalizes ESLint global access qualifiers including writable and writeable", () => {
        fs.writeFileSync(
            path.join(jsDir, "synthutils.js"),
            "/* exported instrumentsEffects, saveMxmlOutput, readOnlyHelper, disabledGlobal */\n"
        );
        fs.writeFileSync(
            path.join(jsDir, "TimbreBlocks.js"),
            "/* global instrumentsEffects:writeable, saveMxmlOutput:writable, readOnlyHelper: readonly, disabledGlobal:off */\n"
        );

        const { report, dot } = runAnalyzer(jsDir, outDir);

        expect(report.modules_total).toBe(2);
        expect(report.dependencies_total).toBe(3);
        expect(dot).toContain('"TimbreBlocks.js" -> "synthutils.js" [label="instrumentsEffects"];');
        expect(dot).toContain('"TimbreBlocks.js" -> "synthutils.js" [label="saveMxmlOutput"];');
        expect(dot).toContain('"TimbreBlocks.js" -> "synthutils.js" [label="readOnlyHelper"];');
        expect(dot).not.toContain('label="disabledGlobal"');
    });

    it("counts unique (source, symbol) pairs for top_exported_symbols while keeping all edges", () => {
        // dupSym has 3 exporting modules but only 1 consumer (3 graph edges, usage count 1).
        // singleOwner has 1 exporting module and 2 consumers (2 graph edges, usage count 2).
        fs.writeFileSync(path.join(jsDir, "owner1.js"), "/* exported dupSym, singleOwner */\n");
        fs.writeFileSync(path.join(jsDir, "owner2.js"), "/* exported dupSym */\n");
        fs.writeFileSync(path.join(jsDir, "owner3.js"), "/* exported dupSym */\n");
        fs.writeFileSync(path.join(jsDir, "consumer1.js"), "/* global dupSym, singleOwner */\n");
        fs.writeFileSync(path.join(jsDir, "consumer2.js"), "/* global singleOwner */\n");

        const { report, dot } = runAnalyzer(jsDir, outDir);
        expect(report.dependencies_total).toBe(5);
        expect(report.top_exported_symbols).toEqual(["singleOwner", "dupSym"]);
        expect(dot.match(/\[label="dupSym"\];/g)).toHaveLength(3);
        expect(dot.match(/\[label="singleOwner"\];/g)).toHaveLength(2);
    });

    it("writes a baseline snapshot with --update-baseline and passes --check when unchanged", () => {
        const baselinePath = path.join(tmpDir, "baseline.json");
        const unusedOutDir = path.join(tmpDir, "unused-out");
        const utilsDir = path.join(jsDir, "utils");
        fs.mkdirSync(utilsDir, { recursive: true });

        fs.writeFileSync(path.join(utilsDir, "musicutils-a.js"), "/* exported helperFn */\n");
        fs.writeFileSync(path.join(utilsDir, "musicutils.js"), "/* exported helperFn */\n");
        fs.writeFileSync(
            path.join(jsDir, "a.js"),
            "/* exported fnA, dupSym */\n/* global fnB */\n"
        );
        fs.writeFileSync(
            path.join(jsDir, "b.js"),
            "/* exported fnB, dupSym */\n/* global fnA */\n"
        );

        execFileSync(
            PYTHON,
            [
                SCRIPT_PATH,
                "--js-dir",
                jsDir,
                "--output-dir",
                unusedOutDir,
                "--baseline",
                baselinePath,
                "--update-baseline"
            ],
            { encoding: "utf8" }
        );

        expect(fs.existsSync(unusedOutDir)).toBe(false);
        const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));

        expect(baseline.modules_total).toBe(4);
        expect(baseline.dependencies_total).toBe(2);
        expect(baseline.file_edges_total).toBe(2);
        expect(baseline.facade_duplicates_count).toBe(1);
        expect(baseline.real_duplicate_symbols).toEqual({ dupSym: ["a.js", "b.js"] });
        expect(baseline.sccs).toEqual([["a.js", "b.js"]]);
        expect(baseline.cyclic_edges).toEqual([
            ["a.js", "b.js"],
            ["b.js", "a.js"]
        ]);

        const checkOut = execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", jsDir, "--baseline", baselinePath, "--check"],
            { encoding: "utf8" }
        );
        expect(checkOut).toContain("No regressions detected");
    });

    it("fails --check on new real duplicates, cycles, or edges and writes summary file", () => {
        const baselinePath = path.join(tmpDir, "baseline.json");
        const summaryPath = path.join(tmpDir, "summary.md");
        const utilsDir = path.join(jsDir, "utils");
        fs.mkdirSync(utilsDir, { recursive: true });

        fs.writeFileSync(path.join(utilsDir, "musicutils-a.js"), "/* exported muOne */\n");
        fs.writeFileSync(path.join(utilsDir, "musicutils.js"), "/* exported muOne */\n");
        fs.writeFileSync(path.join(jsDir, "x.js"), "/* exported xFn */\n");
        fs.writeFileSync(path.join(jsDir, "y.js"), "/* exported yFn */\n");

        execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", jsDir, "--baseline", baselinePath, "--update-baseline"],
            { encoding: "utf8" }
        );

        // Adding another intentional musicutils facade re-export should not regress duplicates
        fs.writeFileSync(path.join(utilsDir, "musicutils-a.js"), "/* exported muOne, muTwo */\n");
        fs.writeFileSync(path.join(utilsDir, "musicutils.js"), "/* exported muOne, muTwo */\n");
        execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", jsDir, "--baseline", baselinePath, "--check"],
            { encoding: "utf8" }
        );

        // Now introduce a real duplicate symbol and a new 2-file cycle
        fs.writeFileSync(path.join(jsDir, "x.js"), "/* exported xFn, clash */\n/* global yFn */\n");
        fs.writeFileSync(path.join(jsDir, "y.js"), "/* exported yFn, clash */\n/* global xFn */\n");

        let err;
        try {
            execFileSync(
                PYTHON,
                [
                    SCRIPT_PATH,
                    "--js-dir",
                    jsDir,
                    "--baseline",
                    baselinePath,
                    "--check",
                    "--summary-file",
                    summaryPath
                ],
                { encoding: "utf8", stdio: "pipe" }
            );
        } catch (caught) {
            err = caught;
        }

        expect(err).toBeDefined();
        expect(err.status).toBe(1);
        const summary = fs.readFileSync(summaryPath, "utf8");
        expect(summary).toContain("Dependency regressions detected");
        expect(summary).toContain("`clash`");
        expect(summary).toContain("New or expanded cycle groups (SCCs)");
        expect(summary).toContain("New cyclic edges");
    });

    it("rejects missing baseline and conflicting --check/--update-baseline flags", () => {
        const missingBaseline = path.join(tmpDir, "missing.json");

        let missingErr;
        try {
            execFileSync(
                PYTHON,
                [SCRIPT_PATH, "--js-dir", jsDir, "--baseline", missingBaseline, "--check"],
                { encoding: "utf8", stdio: "pipe" }
            );
        } catch (caught) {
            missingErr = caught;
        }
        expect(missingErr).toBeDefined();
        expect(missingErr.status).toBe(1);
        expect(missingErr.stderr).toContain("--update-baseline");

        let conflictErr;
        try {
            execFileSync(
                PYTHON,
                [
                    SCRIPT_PATH,
                    "--js-dir",
                    jsDir,
                    "--baseline",
                    missingBaseline,
                    "--check",
                    "--update-baseline"
                ],
                { encoding: "utf8", stdio: "pipe" }
            );
        } catch (caught) {
            conflictErr = caught;
        }
        expect(conflictErr).toBeDefined();
        expect(conflictErr.status).toBe(2);
    });

    it("flags a third musicutils submodule exporting an existing facade symbol", () => {
        const baselinePath = path.join(tmpDir, "baseline.json");
        const summaryPath = path.join(tmpDir, "summary.md");
        const utilsDir = path.join(jsDir, "utils");
        fs.mkdirSync(utilsDir, { recursive: true });

        fs.writeFileSync(path.join(utilsDir, "musicutils.js"), "/* exported sharedPitch */\n");
        fs.writeFileSync(
            path.join(utilsDir, "musicutils-pitch.js"),
            "/* exported sharedPitch */\n"
        );

        execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", jsDir, "--baseline", baselinePath, "--update-baseline"],
            { encoding: "utf8" }
        );

        // Adding the same symbol to a second submodule is a real collision, not a facade re-export.
        fs.writeFileSync(
            path.join(utilsDir, "musicutils-rhythm.js"),
            "/* exported sharedPitch */\n"
        );

        let err;
        try {
            execFileSync(
                PYTHON,
                [
                    SCRIPT_PATH,
                    "--js-dir",
                    jsDir,
                    "--baseline",
                    baselinePath,
                    "--check",
                    "--summary-file",
                    summaryPath
                ],
                { encoding: "utf8", stdio: "pipe" }
            );
        } catch (caught) {
            err = caught;
        }

        expect(err).toBeDefined();
        expect(err.status).toBe(1);
        const summary = fs.readFileSync(summaryPath, "utf8");
        expect(summary).toContain("`sharedPitch`");
        expect(summary).toContain("utils/musicutils-rhythm.js");
    });

    it("matches baselines across equivalent relative, absolute, and copied directory paths", () => {
        const baselinePath = path.join(tmpDir, "baseline.json");
        const copyDir = path.join(tmpDir, "copy-js");
        fs.mkdirSync(path.join(jsDir, "utils"), { recursive: true });
        fs.mkdirSync(path.join(copyDir, "utils"), { recursive: true });

        fs.writeFileSync(path.join(jsDir, "utils", "a.js"), "/* exported dupFn */\n");
        fs.writeFileSync(path.join(jsDir, "b.js"), "/* exported dupFn */\n");
        fs.writeFileSync(path.join(copyDir, "utils", "a.js"), "/* exported dupFn */\n");
        fs.writeFileSync(path.join(copyDir, "b.js"), "/* exported dupFn */\n");

        // Generate baseline using a relative --js-dir
        execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", "js", "--baseline", baselinePath, "--update-baseline"],
            { cwd: tmpDir, encoding: "utf8" }
        );

        // Verify with absolute path to the same directory
        const absOut = execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", jsDir, "--baseline", baselinePath, "--check"],
            { encoding: "utf8" }
        );
        expect(absOut).toContain("No regressions detected");

        // Verify with an identical tree in a completely different directory
        const copyOut = execFileSync(
            PYTHON,
            [SCRIPT_PATH, "--js-dir", copyDir, "--baseline", baselinePath, "--check"],
            { encoding: "utf8" }
        );
        expect(copyOut).toContain("No regressions detected");
    });
});
