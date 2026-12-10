/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const fs = require("fs");
const path = require("path");

const WORKFLOWS_DIR = path.resolve(__dirname, "../../workflows");

/**
 * Extracts top-level job blocks from a GitHub Actions workflow file.
 * Assumes standard 4-space indentation for job keys under `jobs:` (or 2-space).
 *
 * @param {string} filename
 * @returns {Record<string, string>}
 */
function parseWorkflowJobs(filename) {
    const content = fs.readFileSync(path.join(WORKFLOWS_DIR, filename), "utf8");
    const lines = content.split(/\r?\n/);
    const jobsStart = lines.findIndex(line => /^jobs:\s*$/.test(line));
    if (jobsStart === -1) {
        return {};
    }

    const jobs = {};
    let currentJob = null;
    let jobIndent = null;

    for (let i = jobsStart + 1; i < lines.length; i++) {
        const line = lines[i];
        if (/^\S/.test(line) && !line.startsWith("#")) {
            break;
        }
        const match = line.match(/^( +)([a-zA-Z0-9_-]+):\s*(?:#.*)?$/);
        if (match && (jobIndent === null || match[1].length === jobIndent)) {
            jobIndent = match[1].length;
            currentJob = match[2];
            jobs[currentJob] = [line];
            continue;
        }
        if (currentJob !== null) {
            jobs[currentJob].push(line);
        }
    }

    return Object.fromEntries(
        Object.entries(jobs).map(([name, jobLines]) => [name, jobLines.join("\n")])
    );
}

describe("CI workflow merge-ref checkout configuration", () => {
    const ciJobs = parseWorkflowJobs("ci.yml");
    const lighthouseJobs = parseWorkflowJobs("lighthouse-ci.yml");

    test("commitlint keeps head.sha checkout for PR commit validation", () => {
        expect(ciJobs.commitlint).toBeDefined();
        expect(ciJobs.commitlint).toMatch(/uses:\s*actions\/checkout@/);
        expect(ciJobs.commitlint).toMatch(/fetch-depth:\s*0/);
        expect(ciJobs.commitlint).toMatch(/ref:\s*\$\{\{\s*github\.event\.pull_request\.head\.sha/);
        expect(ciJobs.commitlint).toMatch(
            /--from\s+\$\{\{\s*github\.event\.pull_request\.base\.sha/
        );
        expect(ciJobs.commitlint).toMatch(/--to\s+\$\{\{\s*github\.event\.pull_request\.head\.sha/);
    });

    test.each(["lint", "build", "test", "mutation", "e2e", "security"])(
        "ci.yml job '%s' does not pin pull_request.head.sha on checkout",
        jobName => {
            expect(ciJobs[jobName]).toBeDefined();
            expect(ciJobs[jobName]).toMatch(/uses:\s*actions\/checkout@/);
            expect(ciJobs[jobName]).not.toMatch(/ref:\s*\$\{\{[^\n]*pull_request\.head\.sha/);
        }
    );

    test("lint preserves fetch-depth: 0 and diffs merge result HEAD against base parent", () => {
        expect(ciJobs.lint).toMatch(/fetch-depth:\s*0/);
        expect(ciJobs.lint).toMatch(/HEAD\^1/);
        expect(ciJobs.lint).toMatch(/HEAD="\$\(git rev-parse HEAD\)"/);
        expect(ciJobs.lint).not.toMatch(/HEAD="\$\{\{\s*github\.event\.pull_request\.head\.sha/);
    });

    test("lighthouse-ci.yml does not pin pull_request.head.sha on checkout", () => {
        expect(lighthouseJobs.lighthouse).toBeDefined();
        expect(lighthouseJobs.lighthouse).toMatch(/uses:\s*actions\/checkout@/);
        expect(lighthouseJobs.lighthouse).not.toMatch(/ref:\s*\$\{\{[^\n]*pull_request\.head\.sha/);
    });
});
