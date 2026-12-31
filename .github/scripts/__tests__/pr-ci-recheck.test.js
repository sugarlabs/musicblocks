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
const zlib = require("zlib");
const {
    parseDiff,
    countNames,
    scoreRelation,
    pickTests,
    rankPullRequests,
    findPreviousRoundSha,
    selectChecks,
    markPending,
    buildRecheckNote,
    reportChecks
} = require("../pr-ci-recheck");
const {
    COMPARISON_MARKER,
    buildJestFailureManifest,
    getAdvice,
    updateRecheckNote
} = require("../pr-ci-comparison");

const WORKFLOW = path.join(__dirname, "../../workflows/pr-ci-recheck.yml");
const TEST_FILE = "js/__tests__/blocks.test.js";
const diffOf = (file, ...lines) =>
    [
        `diff --git a/${file} b/${file}`,
        `--- a/${file}`,
        `+++ b/${file}`,
        "@@ -1 +1 @@",
        ...lines
    ].join("\n");
const results = failed => ({
    numTotalTests: 2,
    testResults: [
        {
            name: TEST_FILE,
            status: failed.length > 0 ? "failed" : "passed",
            assertionResults: ["one", "two"].map(title => ({
                title,
                status: failed.includes(title) ? "failed" : "passed",
                failureMessages: failed.includes(title) ? [`Error: ${title} broke`] : []
            }))
        }
    ]
});
const manifestOf = (...failed) => buildJestFailureManifest(results(failed));
const createCore = () => ({ info: jest.fn(), warning: jest.fn() });

// Smallest ZIP the reader accepts: one stored entry.
function zipOf(name, content) {
    const data = Buffer.from(JSON.stringify(content));
    const fileName = Buffer.from(name);
    const deflated = zlib.deflateRawSync(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(fileName.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(deflated.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(fileName.length, 28);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(1, 8);
    end.writeUInt16LE(1, 10);
    end.writeUInt32LE(46 + fileName.length, 12);
    end.writeUInt32LE(30 + fileName.length + deflated.length, 16);
    return Buffer.concat([local, fileName, deflated, central, fileName, end]);
}

describe("pr-ci-recheck", () => {
    describe("ranking", () => {
        const merged = parseDiff(
            diffOf("js/turtle-singer.js", "-        this.inDuplicate = false;")
        );
        const names = countNames(["this.inDuplicate; common", "common", "common"]);

        test("reads code files and changed names, and skips comments and other files", () => {
            const change = parseDiff(
                [
                    diffOf("js/logo.js", "+const newName = 1;", "+// commentWord", "-oldName();"),
                    diffOf("locales/es.json", "+translatedWord"),
                    diffOf("lib/vendor.js", "+vendorWord")
                ].join("\n")
            );

            expect([...change.files]).toEqual(["js/logo.js"]);
            expect(change.names).toEqual(new Set(["const", "newName", "oldName"]));
        });

        test("relates PRs that share a rare name but no file (#11210 and #10296)", () => {
            const pr = parseDiff(diffOf("js/x.js", "+expect(singer.inDuplicate)"));

            expect(scoreRelation(merged, pr, names)).toBeGreaterThanOrEqual(1);
        });

        test("ignores names that are used everywhere", () => {
            const everywhere = new Map([["inDuplicate", 500]]);
            const pr = parseDiff(diffOf("js/x.js", "+inDuplicate"));

            expect(scoreRelation(merged, pr, everywhere)).toBe(0);
        });

        test("relates a changed source file to a changed test of the same name", () => {
            const source = parseDiff(diffOf("js/pitch.js", "+a"));
            const test = parseDiff(diffOf("js/__tests__/pitch.test.js", "+b"));

            expect(scoreRelation(source, test, names)).toBe(0.5);
            expect(scoreRelation(test, source, names)).toBe(0.5);
        });

        test("runs tests changed by either side and tests named after changed files", () => {
            const pr = parseDiff(diffOf("js/__tests__/other.spec.js", "+x"));

            expect(
                pickTests(
                    [merged, pr],
                    ["js/__tests__/turtle-singer.test.js", "js/__tests__/unrelated.test.js"]
                )
            ).toEqual(["js/__tests__/other.spec.js", "js/__tests__/turtle-singer.test.js"]);
        });

        test("puts the most related PR first and drops unrelated ones", () => {
            const pull = (number, file, line) => ({
                number,
                headSha: `sha${number}`,
                change: parseDiff(diffOf(file, line))
            });
            const ranked = rankPullRequests({
                commits: [{ ...merged, pr: 11368, date: 5 }],
                pulls: [
                    pull(1, "js/__tests__/a.test.js", "+unrelatedName"),
                    pull(2, "js/turtle-singer.js", "+somethingElse"),
                    pull(3, "js/__tests__/turtle-singer.test.js", "+singer.inDuplicate")
                ],
                nameCounts: names,
                allFiles: ["js/__tests__/turtle-singer.test.js"]
            });

            expect(ranked.map(p => p.number)).toEqual([3, 2]);
            expect(ranked[0]).toMatchObject({ causes: [11368], mergedAt: 5 });
        });
    });

    test("starts from the last round that finished picking PRs", async () => {
        const run = (id, conclusion) => ({
            id,
            conclusion,
            head_sha: `sha${id}`,
            head_branch: "master"
        });
        const picked = { 4: "failure", 3: "success" };
        const github = {
            paginate: async (endpoint, { run_id }) => [
                { name: "Pick PRs to recheck", conclusion: picked[run_id] },
                { name: "Recheck #1", conclusion: "failure" }
            ],
            rest: {
                actions: {
                    listJobsForWorkflowRun: jest.fn(),
                    listWorkflowRuns: async () => ({
                        data: {
                            workflow_runs: [
                                run(6, null),
                                run(5, "cancelled"),
                                run(4, "failure"),
                                run(3, "failure"),
                                run(2, "success")
                            ]
                        }
                    })
                }
            }
        };

        expect(
            await findPreviousRoundSha({ github, owner: "o", repo: "r", context: { runId: 6 } })
        ).toBe("sha3");
        expect(fs.readFileSync(WORKFLOW, "utf8")).toContain("name: Pick PRs to recheck");
    });

    describe("PRs to recheck after master is fixed", () => {
        const pr = (number, extra = {}) => ({
            number,
            draft: false,
            head: { sha: `head${number}` },
            ...extra
        });

        async function select({ before, now, prs, prManifests }) {
            const manifests = { 1: before, 2: now, ...prManifests };
            const list = jest.fn();
            const listWorkflowRuns = jest.fn().mockResolvedValue({
                data: { workflow_runs: [{ id: 1, run_number: 1, conclusion: "failure" }] }
            });
            const artifacts = jest.fn();
            const github = {
                paginate: jest.fn(async (endpoint, params) => {
                    if (endpoint === list) {
                        return prs;
                    }
                    if (endpoint === listWorkflowRuns) {
                        return Object.keys(prManifests).map(id => ({
                            id: Number(id),
                            head_sha: `head${id}`
                        }));
                    }
                    return manifests[params.run_id]
                        ? [{ id: params.run_id, name: "jest-failure-manifest" }]
                        : [];
                }),
                rest: {
                    pulls: { list },
                    actions: {
                        listWorkflowRuns,
                        listWorkflowRunArtifacts: artifacts,
                        downloadArtifact: async ({ artifact_id }) => ({
                            data: zipOf("jest-failure-manifest.json", manifests[artifact_id])
                        })
                    }
                }
            };
            const checks = await selectChecks({
                github,
                core: createCore(),
                context: {
                    eventName: "workflow_run",
                    repo: { owner: "o", repo: "r" },
                    payload: { workflow_run: { id: 2, run_number: 2, workflow_id: 9 } }
                }
            });
            return { checks, github, list };
        }

        test("picks only PRs whose failure was fixed", async () => {
            const { checks } = await select({
                before: manifestOf("one"),
                now: manifestOf(),
                prs: [pr(10), pr(11), pr(12, { draft: true })],
                prManifests: { 10: manifestOf("one"), 11: manifestOf("two"), 12: manifestOf("one") }
            });

            expect(checks).toEqual([
                expect.objectContaining({ kind: "recovery", number: 10, tests: [TEST_FILE] })
            ]);
        });

        test("waits while master still has another failure of the PR", async () => {
            const { checks } = await select({
                before: manifestOf("one", "two"),
                now: manifestOf("two"),
                prs: [pr(10)],
                prManifests: { 10: manifestOf("one", "two") }
            });

            expect(checks).toEqual([]);
        });

        test("runs every test when a PR has too many failing files", async () => {
            const many = manifestOf("one");
            const [failure] = many.failures;
            many.failures = Array.from({ length: 41 }, (_, i) => {
                const file = `js/__tests__/file${i}.test.js`;
                return { ...failure, file, id: `${file} > one`, key: undefined };
            });
            many.failures.push(failure);
            const { checks } = await select({
                before: manifestOf("one"),
                now: manifestOf(),
                prs: [pr(10)],
                prManifests: { 10: many }
            });

            expect(checks[0].tests).toEqual([]);
        });

        test("does not look at any PR when nothing was fixed", async () => {
            const { checks, github, list } = await select({
                before: manifestOf("one"),
                now: manifestOf("one"),
                prs: [pr(10)],
                prManifests: { 10: manifestOf("one") }
            });

            expect(checks).toEqual([]);
            expect(github.paginate).not.toHaveBeenCalledWith(list, expect.anything());
        });
    });

    describe("notes", () => {
        const note = (kind, master, merged, extra = {}) =>
            buildRecheckNote({
                check: { kind, number: 1, causes: [], ...extra },
                result: { status: "tested", master, merged },
                masterSha: "abcdef1234",
                runUrl: "url"
            });

        test("warns about a clash and names the merged PR", () => {
            const text = note("clash", manifestOf(), manifestOf("one"), { causes: [11368] });

            expect(text).toContain("> [!CAUTION]\n> ### Don't merge yet\n");
            expect(text).toContain("**Maintainer:**");
            expect(text).toContain("**Contributor:** please rebase");
            expect(text).toContain("#11368");
            expect(text).toContain("one broke");
        });

        test("says nothing when the PR still works or master has the same failure", () => {
            expect(note("clash", manifestOf(), manifestOf())).toBeNull();
            expect(note("clash", manifestOf("one"), manifestOf("one"))).toBeNull();
        });

        test("suggests a rebase only when the tests pass with the fixed master", () => {
            expect(note("recovery", manifestOf(), manifestOf())).toContain(
                "### Please rebase your PR"
            );
            expect(note("recovery", manifestOf(), manifestOf("one"))).toContain(
                "### Rebasing alone will not fix this PR"
            );
            expect(note("recovery", manifestOf("one"), manifestOf("one"))).toBeNull();
        });

        test("does not suggest a rebase when no test ran", () => {
            const nothing = buildJestFailureManifest({ testResults: [] });

            expect(note("recovery", nothing, nothing)).toBeNull();
        });

        test("always answers a maintainer's request", () => {
            expect(note("requested", manifestOf(), manifestOf())).toContain("No new Jest failures");
        });

        test("says nothing about merge conflicts or outdated PRs", () => {
            for (const status of ["conflict", "outdated"]) {
                expect(
                    buildRecheckNote({ check: { kind: "clash" }, result: { status } })
                ).toBeNull();
            }
        });
    });

    describe("bot comment", () => {
        const comparison = `${COMPARISON_MARKER}\n<!-- recheck-note:start -->\nHold off\n<!-- recheck-note:end -->\n### CI Failure Comparison\n\ntable`;

        test("adds the note above the comparison and replaces older advice", () => {
            const first = updateRecheckNote(comparison, "first note");
            const second = updateRecheckNote(first, "second note");

            expect(first).not.toContain("Hold off");
            expect(second).toContain("second note");
            expect(second).not.toContain("first note");
            expect(second).toContain("table");
            expect(second.split(COMPARISON_MARKER)).toHaveLength(2);
        });

        test("keeps the heading on top when only the note changes", () => {
            const updated = updateRecheckNote(updateRecheckNote(null, "first note"), "second note");

            expect(updated).toBe(updateRecheckNote(null, "second note"));
        });

        test("starts a new comment that later runs can update", () => {
            expect(updateRecheckNote(null, "note").startsWith(COMPARISON_MARKER)).toBe(true);
        });

        test("advises holding off only while the latest master still fails", () => {
            const existing = manifestOf("one").failures;
            const diff = { existing, newFailures: [] };

            expect(getAdvice(diff, manifestOf("one"))).toContain("Hold off on rebasing");
            expect(getAdvice(diff, manifestOf())).toContain("Please rebase");
            expect(getAdvice(diff, null)).toBeNull();
            expect(getAdvice({ existing, newFailures: existing }, null, "@ada")).toContain(
                "### This PR has 1 new failure(s)"
            );
            expect(
                getAdvice(
                    { existing: [{ ...existing[0], errorChanged: true }], newFailures: [] },
                    manifestOf("one")
                )
            ).toBeNull();
            expect(
                getAdvice(
                    { existing: [{ ...existing[0], errorNotCompared: true }], newFailures: [] },
                    manifestOf("one")
                )
            ).toBeNull();
        });

        async function report({
            headSha = "head1",
            state = "open",
            result,
            kind = "clash",
            tests = [TEST_FILE],
            comment = null,
            comparedMaster = "identical"
        }) {
            const createComment = jest.fn().mockResolvedValue({});
            const updateComment = jest.fn().mockResolvedValue({});
            const deleteComment = jest.fn().mockResolvedValue({});
            const createCommitStatus = jest.fn().mockResolvedValue({});
            const comments = comment
                ? [{ id: 8, user: { login: "github-actions[bot]", type: "Bot" }, body: comment }]
                : [];
            const github = {
                paginate: jest.fn(async (endpoint, params) =>
                    params.run_id ? [{ id: 5, name: "recheck-1" }] : comments
                ),
                rest: {
                    actions: {
                        listWorkflowRunArtifacts: jest.fn(),
                        downloadArtifact: async () => ({
                            data: result ? zipOf("recheck-result.json", result) : Buffer.from("bad")
                        })
                    },
                    pulls: {
                        get: async () => ({
                            data: {
                                state,
                                head: { sha: headSha },
                                user: { login: "ada", type: "User" }
                            }
                        })
                    },
                    repos: {
                        createCommitStatus,
                        compareCommitsWithBasehead: async () => ({
                            data: { status: comparedMaster }
                        })
                    },
                    issues: { listComments: jest.fn(), createComment, updateComment, deleteComment }
                }
            };
            const outcomes = await reportChecks({
                github,
                core: createCore(),
                context: {
                    repo: { owner: "o", repo: "r" },
                    sha: "abcdef1234",
                    runId: 7,
                    serverUrl: "https://github.com"
                },
                checks: [{ kind, number: 1, headSha: "head1", tests, causes: [] }]
            });
            const status = createCommitStatus.mock.calls.map(call => call[0]);
            return {
                action: outcomes[0].action,
                createComment,
                updateComment,
                deleteComment,
                status
            };
        }
        const clash = { status: "tested", master: manifestOf(), merged: manifestOf("one") };

        test("comments on a clash, tells the author, and turns the status red", async () => {
            const { action, createComment, status } = await report({ result: clash });

            expect(action).toBe("created");
            expect(createComment.mock.calls[0][0]).toMatchObject({
                issue_number: 1,
                body: expect.stringContaining("Contributor (@ada)")
            });
            expect(status).toEqual([expect.objectContaining({ sha: "head1", state: "failure" })]);
        });

        test("keeps the related PR when a maintainer checks again", async () => {
            const comment = updateRecheckNote(
                null,
                "### Don't merge yet\nPossibly related: #11368, #11."
            );
            const { updateComment } = await report({ result: clash, kind: "requested", comment });

            expect(updateComment.mock.calls[0][0].body).toContain("Possibly related: #11368, #11.");
        });

        test("posts the comment again when the author has something new to do", async () => {
            const fixed = { ...clash, merged: manifestOf() };
            const input = { result: fixed, kind: "recovery" };
            const first = await report({ ...input, comment: comparison });
            const body = first.createComment.mock.calls[0][0].body;

            expect(first.action).toBe("reposted");
            expect(body).toContain("### Please rebase your PR");
            expect(body).toContain("@ada");
            expect(body).not.toContain("Hold off");
            expect(body).toContain("table");
            expect(first.deleteComment).toHaveBeenCalledWith(
                expect.objectContaining({ comment_id: 8 })
            );

            const second = await report({ ...input, comment: body });
            expect(second.action).toBe("updated");
            expect(second.createComment).not.toHaveBeenCalled();
            expect(second.deleteComment).not.toHaveBeenCalled();
        });

        test("never leaves a status pending", async () => {
            const working = { ...clash, merged: manifestOf() };
            for (const [result, state] of [
                [working, "success"],
                [{ status: "conflict" }, "error"],
                [{ status: "outdated" }, "error"],
                [null, "error"]
            ]) {
                const { status } = await report({ result });
                expect(status).toEqual([expect.objectContaining({ state })]);
            }
        });

        test("sets no status when it only checks whether a rebase helps", async () => {
            const working = { ...clash, merged: manifestOf() };

            expect((await report({ result: working, kind: "recovery" })).status).toEqual([]);
        });

        test("withdraws a warning only after running the tests it listed", async () => {
            const { createComment } = await report({ result: clash });
            const comment = createComment.mock.calls[0][0].body;
            const working = { ...clash, merged: manifestOf() };

            const cleared = await report({ result: working, comment });
            expect(cleared.updateComment.mock.calls[0][0].body).toContain(
                "### Works with master again"
            );
            expect(cleared.updateComment.mock.calls[0][0].body).not.toContain("Don't merge yet");
            expect(cleared.status[0].state).toBe("success");

            const other = await report({ result: working, comment, tests: ["js/other.test.js"] });
            expect(other.updateComment).not.toHaveBeenCalled();
            expect(other.status[0].state).toBe("failure");
        });

        test("keeps a warning while its test still fails, or a newer master gave it", async () => {
            const { createComment } = await report({ result: clash });
            const comment = createComment.mock.calls[0][0].body;
            const working = { ...clash, merged: manifestOf() };
            const brokenOnBoth = { ...clash, master: manifestOf("one") };
            const newerWarning = comment.replace("`abcdef1`", "`1234567`");
            const longWarning = comment.replace("breaks 1 test(s)", "breaks 16 test(s)");

            for (const input of [
                { result: brokenOnBoth, comment },
                { result: working, comment: newerWarning, comparedMaster: "ahead" },
                { result: working, comment: longWarning }
            ]) {
                const { updateComment, status } = await report(input);
                expect(updateComment).not.toHaveBeenCalled();
                expect(status[0].state).toBe("failure");
            }

            const cleared = [
                { result: working, comment: newerWarning, comparedMaster: "behind" },
                { result: working, comment: longWarning, tests: [], kind: "requested" }
            ];
            for (const input of cleared) {
                expect((await report(input)).status[0].state).toBe("success");
            }
        });

        test("updates the red status when a recovery check solves the warning", async () => {
            const { createComment } = await report({ result: clash });
            const { status, createComment: repost } = await report({
                result: { ...clash, merged: manifestOf() },
                kind: "recovery",
                comment: createComment.mock.calls[0][0].body
            });

            expect(status).toEqual([expect.objectContaining({ state: "success" })]);
            expect(repost.mock.calls[0][0].body).toContain("### Please rebase your PR");
        });

        test("does not claim that tests passed when none ran", async () => {
            const nothing = buildJestFailureManifest({ testResults: [] });
            const { status } = await report({
                result: { status: "tested", master: nothing, merged: nothing }
            });

            expect(status[0].description).toBe("No related tests to run");
        });

        test("does not claim that tests passed when master has the same failure", async () => {
            const shared = {
                status: "tested",
                master: manifestOf("one"),
                merged: manifestOf("one")
            };
            const { status, createComment } = await report({ result: shared });

            expect(status[0]).toMatchObject({
                state: "success",
                description: "No new failures, but 1 test(s) also fail on master"
            });
            expect(createComment).not.toHaveBeenCalled();
        });

        test("saves when a warning was given", async () => {
            const { createComment } = await report({ result: clash });

            expect(createComment.mock.calls[0][0].body).toMatch(
                /<!-- warned-at:\d{4}-\d\d-\d\dT[\d:.]+Z -->/
            );
        });

        test("marks selected PRs as pending, and continues if that fails", async () => {
            const createCommitStatus = jest.fn().mockRejectedValue(new Error("no access"));
            const core = createCore();
            await markPending({
                github: { rest: { repos: { createCommitStatus } } },
                context: { repo: { owner: "o", repo: "r" }, runId: 7, serverUrl: "url" },
                core,
                checks: [
                    { kind: "clash", number: 1, headSha: "head1" },
                    { kind: "recovery", number: 2, headSha: "head2" }
                ]
            });

            expect(createCommitStatus).toHaveBeenCalledTimes(1);
            expect(createCommitStatus.mock.calls[0][0]).toMatchObject({
                sha: "head1",
                state: "pending"
            });
            expect(core.warning).toHaveBeenCalled();
        });

        test("stays silent when the PR works, changed, closed, or its result is damaged", async () => {
            const working = { ...clash, merged: manifestOf() };
            for (const [input, action] of [
                [{ result: working }, "nothing-to-report"],
                [{ result: clash, headSha: "newer" }, "pr-changed"],
                [{ result: clash, state: "closed" }, "pr-changed"],
                [{ result: null }, "error"]
            ]) {
                const outcome = await report(input);
                expect(outcome.action).toBe(action);
                expect(outcome.createComment).not.toHaveBeenCalled();
            }
        });
    });

    test("the job that runs PR code has no write access and no cache", () => {
        const workflow = fs.readFileSync(WORKFLOW, "utf8");
        const job = workflow.slice(
            workflow.indexOf("\n    test:"),
            workflow.indexOf("\n    report:")
        );

        expect(workflow).toContain("permissions: {}");
        expect(job).toContain("persist-credentials: false");
        expect(job).toContain("package-manager-cache: false");
        expect(job).not.toMatch(/: write|secrets\.|GITHUB_TOKEN/);
        // Runs after a cancelled run too, so no status stays pending.
        expect(workflow.slice(workflow.indexOf("\n    report:"))).toContain("if: ${{ always() &&");
    });
});
