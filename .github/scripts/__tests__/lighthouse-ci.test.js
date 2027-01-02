/**
 * @license
 * MusicBlocks v3.8.0
 * Copyright (C) 2026 Sugar Labs
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

/* global describe, test, expect, beforeEach, afterEach */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const WORKFLOW = path.resolve(__dirname, "../../workflows/lighthouse-ci.yml");
const steps = fs.readFileSync(WORKFLOW, "utf8").split(/^ {6}- (?=name: )/m);

function findStep(name) {
    const step = steps.find(text => text.startsWith(`name: ${name}\n`));
    if (!step) throw new Error(`Could not find step "${name}"`);
    return step;
}

// Returns the script under a step's `run: |` key, without its indentation.
function getScript(name) {
    return findStep(name)
        .split("        run: |\n")[1]
        .replace(/^ {10}/gm, "");
}

const REPORT_LINK =
    "https://storage.googleapis.com/lighthouse-infrastructure.appspot.com/reports/" +
    "1798368458020-64119.report.html";
const RUN_LINK = "https://github.com/sugarlabs/musicblocks/actions/runs/42";

// The steps need bash and jq. GitHub's runners have both, so only skip locally.
const hasShellTools = ["bash", "jq"].every(tool => spawnSync(tool, ["--version"]).status === 0);
const describeShell = hasShellTools || process.env.CI ? describe : describe.skip;

// Windows may require Developer Mode or elevation to create a file symlink.
function canTestSymlinks() {
    if (process.platform !== "win32" || process.env.CI || !hasShellTools) return true;

    const probeDir = fs.mkdtempSync(path.join(os.tmpdir(), "lighthouse-symlink-"));
    try {
        const target = path.join(probeDir, "target");
        fs.writeFileSync(target, "");
        fs.symlinkSync(target, path.join(probeDir, "link"), "file");
        return true;
    } catch (error) {
        if (error.code === "EPERM" || error.code === "EACCES") return false;
        throw error;
    } finally {
        fs.rmSync(probeDir, { recursive: true, force: true });
    }
}

const testSymlinks = canTestSymlinks() ? test : test.skip;

describeShell("lighthouse-ci.yml report steps", () => {
    let dir;

    // Runs a step the way the runner does: `bash -e`, with ${{ }} filled in first.
    function runStep(name, outputs = {}, outputName = "github-output") {
        const outputFile = path.join(dir, outputName);
        fs.writeFileSync(outputFile, "");
        const script = getScript(name).replace(
            /\$\{\{ steps\.parse\.outputs\.(\w+) \}\}/g,
            (match, key) => outputs[key] || ""
        );
        // A script file keeps jq's escapes intact when Node launches Git Bash on Windows.
        fs.writeFileSync(path.join(dir, "test-step.sh"), script);
        const result = spawnSync("bash", ["-e", "test-step.sh"], {
            cwd: dir,
            encoding: "utf8",
            env: {
                ...process.env,
                GITHUB_OUTPUT: outputFile,
                RUNNER_TEMP: dir,
                GITHUB_SERVER_URL: "https://github.com",
                GITHUB_REPOSITORY: "sugarlabs/musicblocks",
                GITHUB_RUN_ID: "42"
            }
        });
        const lines = fs.readFileSync(outputFile, "utf8").trim().split("\n");
        const written = Object.fromEntries(
            lines.map(line => [line.split("=")[0], line.slice(line.indexOf("=") + 1)])
        );
        expect(lines.every(line => /^[A-Z0-9_]+=.+$/.test(line))).toBe(true);
        expect(lines).toHaveLength(Object.keys(written).length);
        return { status: result.status, stderr: result.stderr, outputs: written };
    }

    function writeReport(index, performance, accessibility = 1, bestPractices = 1, seo = 1) {
        const categories = {
            "performance": { score: performance },
            "accessibility": { score: accessibility },
            "best-practices": { score: bestPractices },
            "seo": { score: seo }
        };
        fs.writeFileSync(
            path.join(dir, ".lighthouseci", `lhr-${index}.json`),
            JSON.stringify({ categories })
        );
    }

    function writeLinks() {
        fs.writeFileSync(
            path.join(dir, ".lighthouseci", "links.json"),
            JSON.stringify({ "http://localhost:45319/index.html": REPORT_LINK })
        );
    }

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "lighthouse-ci-"));
        fs.mkdirSync(path.join(dir, ".lighthouseci"));
    });

    afterEach(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });

    test("averages the scores of all runs and links to the uploaded report", () => {
        [0.8, 0.8, 0.77].forEach((score, i) => writeReport(i, score, 0.9, 0.7, 0.6));
        writeLinks();

        const { status, outputs } = runStep("Parse Lighthouse Results");

        expect(status).toBe(0);
        expect(outputs).toEqual({
            PERF_SCORE: "79",
            A11Y_SCORE: "90",
            BP_SCORE: "70",
            SEO_SCORE: "60",
            PERF_RUNS: "3/3",
            A11Y_RUNS: "3/3",
            BP_RUNS: "3/3",
            SEO_RUNS: "3/3",
            REPORT_LABEL: "View Full Lighthouse Report",
            REPORT_URL: REPORT_LINK
        });
    });

    test("does not lose a point to floating-point rounding", () => {
        // 0.29 * 100 is 28.999999999999996
        writeReport(0, 0.29);

        expect(runStep("Parse Lighthouse Results").outputs.PERF_SCORE).toBe("29");
    });

    test("counts only numeric scores per category, including zero", () => {
        writeReport(0, 0.6, null, 1, 0);
        writeReport(1, null, null, 1, 0);
        writeReport(2, 0, null, 1, 0);

        const { outputs } = runStep("Parse Lighthouse Results");

        expect(outputs).toEqual({
            PERF_SCORE: "30",
            PERF_RUNS: "2/3",
            A11Y_SCORE: "N/A",
            A11Y_RUNS: "0/3",
            BP_SCORE: "100",
            BP_RUNS: "3/3",
            SEO_SCORE: "0",
            SEO_RUNS: "3/3",
            REPORT_LABEL: "View workflow run",
            REPORT_URL: RUN_LINK
        });
    });

    test("keeps runs with a missing category in the denominator", () => {
        writeReport(0, 0.7);
        fs.writeFileSync(path.join(dir, ".lighthouseci", "lhr-1.json"), '{"categories":{}}');

        const { outputs } = runStep("Parse Lighthouse Results");

        expect(outputs.PERF_SCORE).toBe("70");
        expect(outputs.PERF_RUNS).toBe("1/2");
    });

    test("writes both steps' outputs to a path containing spaces", () => {
        const outputName = "github output";
        writeReport(0, 0.9);
        const parsed = runStep("Parse Lighthouse Results", {}, outputName);
        const emoji = runStep("Get Score Emoji", parsed.outputs, outputName);

        expect(parsed.status).toBe(0);
        expect(parsed.outputs.PERF_SCORE).toBe("90");
        expect(emoji.status).toBe(0);
        expect(emoji.outputs.PERF_EMOJI).toBe("🟢");
    });

    test("still writes every output when the reports directory is missing", () => {
        fs.rmdirSync(path.join(dir, ".lighthouseci"));

        const { status, outputs } = runStep("Parse Lighthouse Results");

        expect(status).toBe(0);
        expect(Object.keys(outputs)).toHaveLength(10);
        expect(outputs.PERF_SCORE).toBe("N/A");
        expect(outputs.PERF_RUNS).toBe("N/A");
        expect(outputs.REPORT_URL).toBe(RUN_LINK);
    });

    test("reports N/A and links to the workflow run when there are no reports", () => {
        const { status, outputs } = runStep("Parse Lighthouse Results");

        expect(status).toBe(0);
        expect(outputs).toEqual({
            PERF_SCORE: "N/A",
            A11Y_SCORE: "N/A",
            BP_SCORE: "N/A",
            SEO_SCORE: "N/A",
            PERF_RUNS: "N/A",
            A11Y_RUNS: "N/A",
            BP_RUNS: "N/A",
            SEO_RUNS: "N/A",
            REPORT_LABEL: "View workflow run",
            REPORT_URL: RUN_LINK
        });
    });

    test.each(["", '{"categories": {'])("reports N/A for an invalid report (%j)", content => {
        writeReport(0, 0.8);
        fs.writeFileSync(path.join(dir, ".lighthouseci", "lhr-1.json"), content);
        writeLinks();

        const { status, outputs } = runStep("Parse Lighthouse Results");

        expect(status).toBe(0);
        expect(outputs.PERF_SCORE).toBe("N/A");
        expect(outputs.PERF_RUNS).toBe("N/A");
        expect(outputs.REPORT_URL).toBe(REPORT_LINK);
    });

    test("rejects an empty file even when another file has two reports", () => {
        const report = JSON.stringify({ categories: { performance: { score: 0.8 } } });
        fs.writeFileSync(path.join(dir, ".lighthouseci", "lhr-0.json"), "");
        fs.writeFileSync(path.join(dir, ".lighthouseci", "lhr-1.json"), `${report}\n${report}`);

        const { outputs } = runStep("Parse Lighthouse Results");

        expect(outputs.PERF_SCORE).toBe("N/A");
        expect(outputs.PERF_RUNS).toBe("N/A");
    });

    test("reports N/A once when a report cannot be read", () => {
        writeReport(0, 0.8);
        fs.mkdirSync(path.join(dir, ".lighthouseci", "lhr-1.json"));

        const { outputs } = runStep("Parse Lighthouse Results");

        expect(Object.keys(outputs)).toHaveLength(10);
        expect(outputs.PERF_SCORE).toBe("N/A");
    });

    testSymlinks("ignores symlinks to reports and the link map", () => {
        writeReport(0, 0.8);
        writeLinks();
        for (const name of ["lhr-0.json", "links.json"]) {
            const file = path.join(dir, ".lighthouseci", name);
            const target = path.join(dir, name);
            fs.renameSync(file, target);
            fs.symlinkSync(target, file, "file");
        }

        const { outputs } = runStep("Parse Lighthouse Results");

        expect(outputs.PERF_SCORE).toBe("N/A");
        expect(outputs.REPORT_URL).toBe(RUN_LINK);
    });

    test("uses the first Lighthouse storage link after a null entry", () => {
        fs.writeFileSync(
            path.join(dir, ".lighthouseci", "links.json"),
            JSON.stringify({ first: null, second: REPORT_LINK })
        );

        const { outputs } = runStep("Parse Lighthouse Results");

        expect(outputs.REPORT_URL).toBe(REPORT_LINK);
        expect(outputs.REPORT_LABEL).toBe("View Full Lighthouse Report");
    });

    // A stray line in GITHUB_OUTPUT fails the step, so compare the whole output.
    test.each([
        ["points to another HTTPS host", '{"url": "https://example.org/123-456.report.html"}'],
        [
            "points to another bucket",
            '{"url": "https://storage.googleapis.com/other/123-456.report.html"}'
        ],
        ["has an insecure URL", '{"http://localhost/": "http://example.org/report"}'],
        ["is empty because the upload failed", "{}"],
        ["is not valid JSON", `{"http://localhost/": "${REPORT_LINK}"} oops`],
        ["holds something other than a link", '{"http://localhost/": {"a": 1, "b": 2}}'],
        ["holds a link with a line break", `{"http://localhost/": "${REPORT_LINK}\\nSEO_SCORE=1"}`]
    ])("links to the workflow run when links.json %s", (_, content) => {
        writeReport(0, 0.8);
        fs.writeFileSync(path.join(dir, ".lighthouseci", "links.json"), content);

        expect(runStep("Parse Lighthouse Results").outputs).toEqual({
            PERF_SCORE: "80",
            A11Y_SCORE: "100",
            BP_SCORE: "100",
            SEO_SCORE: "100",
            PERF_RUNS: "1/1",
            A11Y_RUNS: "1/1",
            BP_RUNS: "1/1",
            SEO_RUNS: "1/1",
            REPORT_LABEL: "View workflow run",
            REPORT_URL: RUN_LINK
        });
    });

    test("stages only regular report files, excluding hidden files and matching directories", () => {
        const reports = path.join(dir, ".lighthouseci");
        const files = ["assertion-results.json", "lhr-1.html", "lhr-1.json", "links.json"];
        for (const name of [...files, "unrelated.txt", ".hidden"]) {
            fs.writeFileSync(path.join(reports, name), name);
        }
        fs.mkdirSync(path.join(reports, "lhr-2.json"));
        fs.writeFileSync(path.join(reports, "lhr-2.json", ".hidden"), "hidden");

        const { status, outputs } = runStep("Stage Lighthouse Reports");

        expect(status).toBe(0);
        expect(fs.readdirSync(outputs.REPORT_PATH).sort()).toEqual(files);
        const upload = findStep("Upload Lighthouse Reports");
        expect(upload).toContain("path: ${{ steps.stage.outputs.REPORT_PATH }}");
        expect(upload).not.toContain("include-hidden-files: true");
    });

    testSymlinks("does not follow symlinks when staging reports", () => {
        const reports = path.join(dir, ".lighthouseci");
        writeReport(0, 0.8);
        fs.symlinkSync(path.join(reports, "lhr-0.json"), path.join(reports, "lhr-1.json"), "file");

        const { status, outputs } = runStep("Stage Lighthouse Reports");

        expect(status).toBe(0);
        expect(fs.readdirSync(outputs.REPORT_PATH)).toEqual(["lhr-0.json"]);
    });

    test("gives each parsed score the matching status", () => {
        writeReport(0, 0.49, 0.9, 0.5);
        const parsed = runStep("Parse Lighthouse Results").outputs;

        const { stderr, outputs } = runStep("Get Score Emoji", { ...parsed, SEO_SCORE: "N/A" });

        expect(stderr).toBe("");
        expect(outputs).toEqual({
            PERF_EMOJI: "🔴",
            A11Y_EMOJI: "🟢",
            BP_EMOJI: "🟠",
            SEO_EMOJI: "⚪"
        });
    });
});

describe("lighthouse-ci.yml report comment", () => {
    test("displays each score with its own run count and status", () => {
        const comment = findStep("Comment on PR");
        for (const key of ["PERF", "A11Y", "BP", "SEO"]) {
            const row = comment.split("\n").find(line => line.includes(`outputs.${key}_SCORE`));
            expect(row).toContain(`steps.parse.outputs.${key}_RUNS`);
            expect(row).toContain(`steps.emoji.outputs.${key}_EMOJI`);
        }
        expect(comment).toContain(
            "[${{ steps.parse.outputs.REPORT_LABEL }}](${{ steps.parse.outputs.REPORT_URL }})"
        );
    });
});
