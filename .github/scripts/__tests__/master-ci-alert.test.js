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

const {
    ALERT_MARKER,
    ISSUE_TITLE,
    extractLatestRecordedRunAt,
    hasRecordedRun,
    selectFailedJobs,
    summarizeCommitMessage,
    buildAlertBody,
    buildRecoveryComment,
    handleMasterCiRun
} = require("../master-ci-alert");

function createMockContext(runOverrides = {}) {
    return {
        repo: { owner: "sugarlabs", repo: "musicblocks" },
        payload: {
            workflow_run: {
                id: 500,
                run_number: 42,
                workflow_id: 99,
                head_branch: "master",
                head_sha: "abcdef1234567890abcdef1234567890abcdef12",
                conclusion: "failure",
                created_at: "2026-12-03T10:00:00Z",
                html_url: "https://github.com/sugarlabs/musicblocks/actions/runs/500",
                ...runOverrides
            }
        }
    };
}

function createMockGithub({
    openIssues = [],
    comments = [],
    workflowRuns = [],
    jobs = [],
    compareCommits = [],
    prsBySha = {}
} = {}) {
    return {
        rest: {
            issues: {
                listForRepo: jest.fn().mockResolvedValue({ data: openIssues }),
                listComments: jest.fn().mockResolvedValue({ data: comments }),
                create: jest.fn().mockResolvedValue({ data: { number: 9001 } }),
                createComment: jest.fn().mockResolvedValue({ data: { id: 1 } }),
                update: jest.fn().mockResolvedValue({ data: {} })
            },
            actions: {
                listWorkflowRuns: jest.fn().mockResolvedValue({
                    data: { workflow_runs: workflowRuns }
                }),
                listJobsForWorkflowRun: jest.fn().mockResolvedValue({
                    data: { jobs }
                })
            },
            repos: {
                compareCommitsWithBasehead: jest.fn().mockResolvedValue({
                    data: { commits: compareCommits }
                }),
                listPullRequestsAssociatedWithCommit: jest.fn(async ({ commit_sha }) => ({
                    data: prsBySha[commit_sha] || []
                }))
            }
        }
    };
}

function createMockCore() {
    return {
        info: jest.fn(),
        warning: jest.fn()
    };
}

describe("master-ci-alert", () => {
    describe("pure helpers", () => {
        test("selectFailedJobs keeps failure, timed_out, and action_required jobs with failed steps", () => {
            const jobs = selectFailedJobs([
                { name: "Build", conclusion: "success", steps: [] },
                {
                    name: "Jest tests & coverage",
                    conclusion: "failure",
                    html_url: "https://example.com/job/2",
                    steps: [
                        { name: "Install dependencies", conclusion: "success" },
                        { name: "Run Jest with coverage", conclusion: "failure" }
                    ]
                },
                {
                    name: "Cypress E2E",
                    conclusion: "timed_out",
                    html_url: "https://example.com/job/3",
                    steps: []
                }
            ]);

            expect(jobs).toEqual([
                {
                    name: "Jest tests & coverage",
                    conclusion: "failure",
                    htmlUrl: "https://example.com/job/2",
                    failedSteps: ["Run Jest with coverage"]
                },
                {
                    name: "Cypress E2E",
                    conclusion: "timed_out",
                    htmlUrl: "https://example.com/job/3",
                    failedSteps: []
                }
            ]);
        });

        test("extractLatestRecordedRunAt returns the newest valid ISO timestamp across body and comments", () => {
            const latest = extractLatestRecordedRunAt(
                "<!-- master-ci-alert:latest-run-at:2026-12-03T08:00:00Z -->",
                [
                    { body: "<!-- master-ci-alert:latest-run-at:not-a-date -->" },
                    { body: "<!-- master-ci-alert:latest-run-at:2026-12-03T11:30:00Z -->" },
                    { body: "<!-- master-ci-alert:latest-run-at:2026-12-03T09:15:00Z -->" }
                ]
            );

            expect(latest).toBe(Date.parse("2026-12-03T11:30:00Z"));
        });

        test("hasRecordedRun checks both issue body and comments", () => {
            expect(hasRecordedRun(500, "body <!-- run:500 -->", [])).toBe(true);
            expect(hasRecordedRun(500, "body", [{ body: "<!-- run:500 -->" }])).toBe(true);
            expect(hasRecordedRun(500, "body", [{ body: "<!-- run:501 -->" }])).toBe(false);
        });

        test("summarizeCommitMessage strips newlines, escapes backticks, and truncates cleanly", () => {
            const msg = summarizeCommitMessage("fix(ci): handle `edge` case\n\nextra body");
            expect(msg).toBe("fix(ci): handle 'edge' case");

            const longMsg = "a".repeat(120);
            expect(summarizeCommitMessage(longMsg)).toHaveLength(90);
            expect(summarizeCommitMessage("")).toBe("(no commit message)");
        });

        test("buildAlertBody formats failed jobs, last green run, and suspect PR commits", () => {
            const body = buildAlertBody({
                workflowRun: createMockContext().payload.workflow_run,
                failedJobs: [
                    {
                        name: "Jest tests & coverage",
                        conclusion: "failure",
                        htmlUrl: "https://example.com/job/2",
                        failedSteps: ["Run Jest with coverage"]
                    }
                ],
                lastGreenRun: {
                    id: 495,
                    run_number: 40,
                    head_sha: "11111112222222",
                    html_url: "https://example.com/runs/495"
                },
                suspects: [
                    {
                        sha: "abcdef19999999",
                        htmlUrl: "https://example.com/commit/abcdef1",
                        message: "feat(midi): keep source track names (#10543)",
                        author: "shivv23",
                        prs: [10543]
                    }
                ],
                totalSuspectCount: 1
            });

            expect(body).toContain(ALERT_MARKER);
            expect(body).toContain("<!-- run:500 -->");
            expect(body).toContain("Jest tests & coverage");
            expect(body).toContain("Run Jest with coverage");
            expect(body).toContain("#10543");
            expect(body).toContain("@shivv23");
            expect(body).toContain("`1111111`");
        });
    });

    describe("handleMasterCiRun", () => {
        test("ignores non-master branches and cancelled/skipped runs", async () => {
            const github = createMockGithub();
            const core = createMockCore();

            const nonMaster = await handleMasterCiRun({
                github,
                context: createMockContext({ head_branch: "feature-x" }),
                core
            });
            expect(nonMaster.action).toBe("ignored-non-master");

            const cancelled = await handleMasterCiRun({
                github,
                context: createMockContext({ conclusion: "cancelled" }),
                core
            });
            expect(cancelled.action).toBe("ignored-conclusion-cancelled");
            expect(github.rest.issues.listForRepo).not.toHaveBeenCalled();
        });

        test("creates a new regression issue with culprit commit and PR when master turns red", async () => {
            const github = createMockGithub({
                openIssues: [],
                workflowRuns: [
                    {
                        id: 490,
                        run_number: 39,
                        conclusion: "success",
                        head_sha: "00000001111111",
                        created_at: "2026-12-03T09:00:00Z",
                        html_url: "https://github.com/sugarlabs/musicblocks/actions/runs/490"
                    }
                ],
                jobs: [
                    {
                        name: "Jest tests & coverage",
                        conclusion: "failure",
                        html_url: "https://example.com/job/jest",
                        steps: [{ name: "Run Jest with coverage", conclusion: "failure" }]
                    }
                ],
                compareCommits: [
                    {
                        sha: "abcdef1234567890abcdef1234567890abcdef12",
                        html_url: "https://example.com/commit/abcdef1",
                        commit: {
                            message: "feat(midi): keep source track names",
                            author: { name: "Contributor" }
                        },
                        author: { login: "shivv23" }
                    }
                ],
                prsBySha: {
                    abcdef1234567890abcdef1234567890abcdef12: [{ number: 10543 }]
                }
            });
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext(),
                core
            });

            expect(res.action).toBe("created-alert-issue");
            expect(github.rest.issues.create).toHaveBeenCalledTimes(1);
            const createArg = github.rest.issues.create.mock.calls[0][0];
            expect(createArg.title).toBe(ISSUE_TITLE);
            expect(createArg.body).toContain(ALERT_MARKER);
            expect(createArg.body).toContain("#10543");
            expect(createArg.body).toContain("Jest tests & coverage");
        });

        test("posts an update comment instead of creating a duplicate issue when already open", async () => {
            const existingIssue = {
                number: 9001,
                body: `${ALERT_MARKER}\n<!-- run:499 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T09:30:00Z -->`
            };
            const github = createMockGithub({
                openIssues: [existingIssue],
                comments: [],
                jobs: [
                    {
                        name: "Lint & format-check changed JS files",
                        conclusion: "failure",
                        html_url: "https://example.com/job/lint",
                        steps: [{ name: "Run ESLint on changed files", conclusion: "failure" }]
                    }
                ]
            });
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({ id: 505, run_number: 43 }),
                core
            });

            expect(res.action).toBe("updated-open-issue");
            expect(github.rest.issues.create).not.toHaveBeenCalled();
            expect(github.rest.issues.createComment).toHaveBeenCalledTimes(1);
            expect(github.rest.issues.createComment.mock.calls[0][0].body).toContain(
                "<!-- run:505 -->"
            );
        });

        test("skips duplicate updates when the same workflow run ID was already recorded", async () => {
            const existingIssue = {
                number: 9001,
                body: `${ALERT_MARKER}\n<!-- run:500 -->`
            };
            const github = createMockGithub({ openIssues: [existingIssue] });
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({ id: 500 }),
                core
            });

            expect(res.action).toBe("skipped-duplicate-run");
            expect(github.rest.issues.createComment).not.toHaveBeenCalled();
        });

        test("ignores stale failures when a newer green run already exists on master", async () => {
            const github = createMockGithub({
                workflowRuns: [
                    {
                        id: 510,
                        conclusion: "success",
                        created_at: "2026-12-03T11:00:00Z"
                    }
                ]
            });
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({ id: 500, created_at: "2026-12-03T10:00:00Z" }),
                core
            });

            expect(res.action).toBe("ignored-superseded-failure");
            expect(github.rest.issues.create).not.toHaveBeenCalled();
        });

        test("closes the open alert issue when master recovers with a newer green run", async () => {
            const existingIssue = {
                number: 9001,
                body: `${ALERT_MARKER}\n<!-- run:500 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T10:00:00Z -->`
            };
            const github = createMockGithub({ openIssues: [existingIssue] });
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({
                    id: 520,
                    run_number: 45,
                    head_sha: "fedcba9876543210",
                    conclusion: "success",
                    created_at: "2026-12-03T10:30:00Z"
                }),
                core
            });

            expect(res.action).toBe("closed-recovered");
            expect(github.rest.issues.createComment).toHaveBeenCalledWith({
                owner: "sugarlabs",
                repo: "musicblocks",
                issue_number: 9001,
                body: buildRecoveryComment({
                    id: 520,
                    run_number: 45,
                    head_sha: "fedcba9876543210",
                    html_url: "https://github.com/sugarlabs/musicblocks/actions/runs/500"
                })
            });
            expect(github.rest.issues.update).toHaveBeenCalledWith({
                owner: "sugarlabs",
                repo: "musicblocks",
                issue_number: 9001,
                state: "closed"
            });
        });

        test("does not close an open alert issue on an older out-of-order green run", async () => {
            const existingIssue = {
                number: 9001,
                body: `${ALERT_MARKER}\n<!-- run:505 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T10:30:00Z -->`
            };
            const github = createMockGithub({ openIssues: [existingIssue] });
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({
                    id: 499,
                    conclusion: "success",
                    created_at: "2026-12-03T09:45:00Z"
                }),
                core
            });

            expect(res.action).toBe("ignored-stale-recovery");
            expect(github.rest.issues.update).not.toHaveBeenCalled();
        });

        test("succeeds cleanly even when PR lookup or compare commits API fails", async () => {
            const github = createMockGithub({
                workflowRuns: [
                    {
                        id: 490,
                        conclusion: "success",
                        head_sha: "00000001111111",
                        created_at: "2026-12-03T09:00:00Z"
                    }
                ],
                jobs: [{ name: "Jest tests & coverage", conclusion: "failure", steps: [] }]
            });
            github.rest.repos.compareCommitsWithBasehead.mockRejectedValue(
                new Error("API rate limit")
            );
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext(),
                core
            });

            expect(res.action).toBe("created-alert-issue");
            expect(core.warning).toHaveBeenCalled();
            expect(github.rest.issues.create).toHaveBeenCalledTimes(1);
        });
    });
});
