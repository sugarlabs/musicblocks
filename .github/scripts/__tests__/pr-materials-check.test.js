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
const {
    SKIP_LABEL,
    getSection,
    cleanBody,
    isTestFile,
    evaluatePrMaterials,
    handlePrMaterials
} = require("../pr-materials-check");

const TEMPLATE = fs.readFileSync(
    path.join(__dirname, "..", "..", "pull_request_template.md"),
    "utf8"
);
const IMAGE = "![after](https://github.com/user-attachments/assets/abc-123)";

function tick(body, name) {
    return body.replace(`- [ ] ${name}`, `- [x] ${name}`);
}

function withVisual(body, content) {
    return body.replace("### After\n", `### After\n\n${content}\n`);
}

describe("getSection", () => {
    it("keeps ### sub-headings inside the section and stops at the next ##", () => {
        const body = cleanBody(withVisual(TEMPLATE, IMAGE));
        const section = getSection(body, "Visual Changes");
        expect(section).toContain("### Before");
        expect(section).toContain(IMAGE);
        expect(section).not.toContain("Testing Performed");
    });

    it("handles CRLF line endings", () => {
        const body = cleanBody(withVisual(TEMPLATE, IMAGE).replace(/\n/g, "\r\n"));
        expect(getSection(body, "Visual Changes")).toContain(IMAGE);
    });
});

describe("isTestFile", () => {
    it.each([
        "js/__tests__/turtle.test.js",
        "js/widgets/rhythmruler.test.js",
        "cypress/e2e/block-drag-drop.cy.js",
        "test/fixtures/song.musicxml",
        ".github/scripts/test_issue_dashboard.py"
    ])("treats %s as a test file", file => expect(isTestFile(file)).toBe(true));

    it("does not treat source files as tests", () => {
        expect(isTestFile("js/turtle-singer.js")).toBe(false);
    });
});

describe("evaluatePrMaterials", () => {
    it("passes the untouched template with only Documentation checked", () => {
        const result = evaluatePrMaterials({
            body: tick(TEMPLATE, "Documentation"),
            files: ["README.md"]
        });
        expect(result.failures).toEqual([]);
        expect(result.warnings).toEqual([]);
    });

    it("fails UI/UX when Visual Changes is empty", () => {
        const result = evaluatePrMaterials({
            body: tick(TEMPLATE, "UI/UX"),
            files: ["js/widgets/x.js"]
        });
        expect(result.failures).toHaveLength(1);
        expect(result.failures[0]).toMatch(/Visual Changes/);
    });

    it("passes UI/UX with a screenshot under Visual Changes", () => {
        const result = evaluatePrMaterials({
            body: withVisual(tick(TEMPLATE, "UI/UX"), IMAGE),
            files: []
        });
        expect(result.failures).toEqual([]);
    });

    it("does not count a screenshot placed only in the first-timer project section", () => {
        const body = tick(TEMPLATE, "UI/UX").replace(
            'This is NOT the before/after section for UI changes (see "Visual Changes"). -->',
            `This is NOT the before/after section for UI changes (see "Visual Changes"). -->\n${IMAGE}`
        );
        expect(evaluatePrMaterials({ body, files: [] }).failures).toHaveLength(1);
    });

    it("does not count an image hidden in an HTML comment", () => {
        const body = withVisual(tick(TEMPLATE, "UI/UX"), `<!-- ${IMAGE} -->`);
        expect(evaluatePrMaterials({ body, files: [] }).failures).toHaveLength(1);
    });

    it("warns, but does not fail, when CSS changes without UI/UX checked", () => {
        const result = evaluatePrMaterials({
            body: tick(TEMPLATE, "Chore / Refactor"),
            files: ["css/activities.css"]
        });
        expect(result.failures).toEqual([]);
        expect(result.warnings).toHaveLength(1);
    });

    it("fails a bug fix with no test and no example", () => {
        const result = evaluatePrMaterials({
            body: tick(TEMPLATE, "Bug Fix"),
            files: ["js/turtle-singer.js"]
        });
        expect(result.failures).toHaveLength(1);
        expect(result.failures[0]).toMatch(/test file/);
    });

    it("passes a bug fix that changes a test", () => {
        const result = evaluatePrMaterials({
            body: tick(TEMPLATE, "Bug Fix"),
            files: ["js/turtle-singer.js", "js/__tests__/turtle-singer.test.js"]
        });
        expect(result.failures).toEqual([]);
    });

    it.each([
        "https://github.com/user-attachments/files/123/song.musicxml",
        "https://musicblocks.sugarlabs.org/index.html?id=1700000000000&run=True",
        "https://example.org/tunes/reel.abc",
        "https://example.org/scores/score.ly"
    ])("passes a bug fix that attaches an example: %s", link => {
        const body = tick(TEMPLATE, "Bug Fix").replace(
            "## Testing Performed\n",
            `## Testing Performed\n\n${link}\n`
        );
        expect(evaluatePrMaterials({ body, files: ["js/abc.js"] }).failures).toEqual([]);
    });

    it("reports both problems when UI/UX and Bug Fix are both missing materials", () => {
        const body = tick(tick(TEMPLATE, "Bug Fix"), "UI/UX");
        expect(evaluatePrMaterials({ body, files: ["js/x.js"] }).failures).toHaveLength(2);
    });

    it("skips everything when the maintainer label is present", () => {
        const result = evaluatePrMaterials({
            body: tick(TEMPLATE, "UI/UX"),
            files: [],
            labels: [SKIP_LABEL]
        });
        expect(result.skipped).toBe(true);
        expect(result.failures).toEqual([]);
    });

    it("ignores ticked boxes written inside HTML comments", () => {
        const body = `${TEMPLATE}\n<!-- - [x] Bug Fix -->`;
        expect(evaluatePrMaterials({ body, files: [] }).failures).toEqual([]);
    });

    it("ignores a ticked box quoted outside the Category section", () => {
        const body = tick(TEMPLATE, "Documentation").replace(
            "## Changes Made\n",
            "## Changes Made\n\nExample:\n- [x] Bug Fix\n- [x] UI/UX\n"
        );
        expect(evaluatePrMaterials({ body, files: ["README.md"] }).failures).toEqual([]);
    });

    it("still reads categories when the Category heading was removed", () => {
        const body = "Fixes a crash.\n\n- [x] Bug Fix\n";
        expect(evaluatePrMaterials({ body, files: ["js/abc.js"] }).failures).toHaveLength(1);
    });

    it("does not count a deleted test file as adding or updating a test", () => {
        const files = [
            { path: "js/abc.js", status: "modified" },
            { path: "js/__tests__/abc.test.js", status: "removed" }
        ];
        expect(
            evaluatePrMaterials({ body: tick(TEMPLATE, "Bug Fix"), files }).failures
        ).toHaveLength(1);
    });

    it.each(["added", "modified", "renamed"])("counts a %s test file", status => {
        const files = [
            { path: "js/abc.js", status: "modified" },
            { path: "js/__tests__/abc.test.js", status }
        ];
        expect(evaluatePrMaterials({ body: tick(TEMPLATE, "Bug Fix"), files }).failures).toEqual(
            []
        );
    });
});

describe("handlePrMaterials", () => {
    function makeDeps({ body, files, labels = [] }) {
        const apiFiles = files.map(file =>
            typeof file === "string" ? { filename: file, status: "modified" } : file
        );
        const core = { info: jest.fn(), warning: jest.fn(), setFailed: jest.fn() };
        const github = {
            rest: { pulls: { listFiles: jest.fn() } },
            paginate: jest.fn().mockResolvedValue(apiFiles)
        };
        const context = {
            repo: { owner: "sugarlabs", repo: "musicblocks" },
            payload: { pull_request: { number: 7, body, labels: labels.map(name => ({ name })) } }
        };
        return { github, context, core };
    }

    it("fails the check with a readable message", async () => {
        const deps = makeDeps({ body: tick(TEMPLATE, "Bug Fix"), files: ["js/abc.js"] });
        await handlePrMaterials(deps);
        expect(deps.github.paginate).toHaveBeenCalledWith(deps.github.rest.pulls.listFiles, {
            owner: "sugarlabs",
            repo: "musicblocks",
            pull_number: 7,
            per_page: 100
        });
        expect(deps.core.setFailed).toHaveBeenCalledWith(
            expect.stringContaining("## Missing PR materials")
        );
    });

    it("passes and logs when materials are present", async () => {
        const deps = makeDeps({
            body: withVisual(tick(TEMPLATE, "UI/UX"), IMAGE),
            files: ["css/a.css"]
        });
        await handlePrMaterials(deps);
        expect(deps.core.setFailed).not.toHaveBeenCalled();
        expect(deps.core.warning).not.toHaveBeenCalled();
    });

    it("passes the GitHub file status through so removed tests do not count", async () => {
        const deps = makeDeps({
            body: tick(TEMPLATE, "Bug Fix"),
            files: [
                { filename: "js/abc.js", status: "modified" },
                { filename: "js/__tests__/abc.test.js", status: "removed" }
            ]
        });
        await handlePrMaterials(deps);
        expect(deps.core.setFailed).toHaveBeenCalledWith(expect.stringContaining("Bug Fix"));
    });

    it("skips when the maintainer label is present", async () => {
        const deps = makeDeps({ body: tick(TEMPLATE, "UI/UX"), files: [], labels: [SKIP_LABEL] });
        await handlePrMaterials(deps);
        expect(deps.core.setFailed).not.toHaveBeenCalled();
    });
});

describe("pr-materials-check workflow", () => {
    const workflowPath = path.join(__dirname, "..", "..", "workflows", "pr-materials-check.yml");
    const workflow = fs.readFileSync(workflowPath, "utf8");
    const nonCommentLines = workflow
        .split(/\r?\n/)
        .filter(line => !line.trimStart().startsWith("#"))
        .join("\n");

    it("triggers on pull_request rather than pull_request_target", () => {
        expect(nonCommentLines).not.toMatch(/\bpull_request_target\s*:/);
        expect(nonCommentLines).toMatch(/\bpull_request\s*:/);
        for (const eventType of [
            "opened",
            "edited",
            "synchronize",
            "reopened",
            "labeled",
            "unlabeled"
        ]) {
            expect(nonCommentLines).toContain(eventType);
        }
    });

    it("keeps read-only permissions and checks out the trusted base SHA", () => {
        expect(nonCommentLines).toMatch(/contents:\s*read/);
        expect(nonCommentLines).toMatch(/pull-requests:\s*read/);
        expect(nonCommentLines).not.toMatch(/:\s*write\b/);
        expect(nonCommentLines).toContain("ref: ${{ github.event.pull_request.base.sha }}");
        expect(nonCommentLines).toContain("persist-credentials: false");
    });
});
