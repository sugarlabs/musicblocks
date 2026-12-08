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
                event: "push",
                head_branch: "master",
                head_repository: { full_name: "sugarlabs/musicblocks" },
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
        paginate: jest.fn(async (endpoint, params = {}) => {
            const perPage = params.per_page || 100;
            const all = [];
            for (let page = 1; ; page++) {
                const res = await endpoint({ ...params, per_page: perPage, page });
                const items = Array.isArray(res && res.data) ? res.data : [];
                all.push(...items);
                if (items.length < perPage) {
                    break;
                }
            }
            return all;
        }),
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

        test("extractLatestRecordedRunAt returns the newest valid ISO timestamp across trusted body and bot comments", () => {
            const botUser = { login: "github-actions[bot]" };
            const latest = extractLatestRecordedRunAt(
                "<!-- master-ci-alert:latest-run-at:2026-12-03T08:00:00Z -->",
                [
                    { user: botUser, body: "<!-- master-ci-alert:latest-run-at:not-a-date -->" },
                    {
                        user: { login: "random-user" },
                        body: "<!-- master-ci-alert:latest-run-at:2099-01-01T00:00:00Z -->"
                    },
                    {
                        user: botUser,
                        body: "<!-- master-ci-alert:latest-run-at:2026-12-03T11:30:00Z -->"
                    },
                    {
                        user: botUser,
                        body: "<!-- master-ci-alert:latest-run-at:2026-12-03T09:15:00Z -->"
                    }
                ]
            );

            expect(latest).toBe(Date.parse("2026-12-03T11:30:00Z"));
        });

        test("hasRecordedRun checks trusted issue body and bot comments while ignoring non-bot comments", () => {
            const botUser = { login: "github-actions[bot]" };
            expect(hasRecordedRun(500, "body <!-- run:500 -->", [])).toBe(true);
            expect(hasRecordedRun(500, "body", [{ user: botUser, body: "<!-- run:500 -->" }])).toBe(
                true
            );
            expect(
                hasRecordedRun(500, "body", [
                    { user: { login: "random-user" }, body: "<!-- run:500 -->" }
                ])
            ).toBe(false);
            expect(hasRecordedRun(500, "body", [{ user: botUser, body: "<!-- run:501 -->" }])).toBe(
                false
            );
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

        test("ignores pull_request and fork-repository master runs so fork PRs never open or close alerts", async () => {
            const existingIssue = {
                number: 9001,
                body: `${ALERT_MARKER}\n<!-- run:500 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T10:00:00Z -->`
            };
            const github = createMockGithub({ openIssues: [existingIssue] });
            const core = createMockCore();

            const forkPrFailure = await handleMasterCiRun({
                github,
                context: createMockContext({
                    event: "pull_request",
                    head_branch: "master",
                    head_repository: { full_name: "guptadi0406-alt/musicblocks" },
                    conclusion: "failure"
                }),
                core
            });
            expect(forkPrFailure.action).toBe("ignored-non-push");

            const forkPrSuccess = await handleMasterCiRun({
                github,
                context: createMockContext({
                    event: "pull_request",
                    head_branch: "master",
                    head_repository: { full_name: "guptadi0406-alt/musicblocks" },
                    conclusion: "success"
                }),
                core
            });
            expect(forkPrSuccess.action).toBe("ignored-non-push");

            const forkRepoRun = await handleMasterCiRun({
                github,
                context: createMockContext({
                    event: "push",
                    head_branch: "master",
                    head_repository: { full_name: "guptadi0406-alt/musicblocks" },
                    conclusion: "success"
                }),
                core
            });
            expect(forkRepoRun.action).toBe("ignored-fork-run");

            const deletedForkRun = await handleMasterCiRun({
                github,
                context: createMockContext({
                    event: "push",
                    head_branch: "master",
                    head_repository: null,
                    conclusion: "failure"
                }),
                core
            });
            expect(deletedForkRun.action).toBe("ignored-fork-run");

            expect(github.rest.issues.listForRepo).not.toHaveBeenCalled();
            expect(github.rest.issues.create).not.toHaveBeenCalled();
            expect(github.rest.issues.createComment).not.toHaveBeenCalled();
            expect(github.rest.issues.update).not.toHaveBeenCalled();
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
            expect(github.rest.actions.listWorkflowRuns).toHaveBeenCalledWith(
                expect.objectContaining({
                    branch: "master",
                    event: "push",
                    status: "success"
                })
            );
        });

        test("queries push/success runs with pagination and ignores fork runs in workflow history", async () => {
            const page1Runs = Array.from({ length: 30 }, (_, idx) => ({
                id: 700 + idx,
                event: "push",
                head_branch: "master",
                head_repository: { full_name: "sugarlabs/musicblocks" },
                conclusion: "success",
                head_sha: `newer-${idx}`,
                created_at: "2026-12-03T12:00:00Z"
            }));
            const page2Runs = [
                {
                    id: 450,
                    event: "push",
                    head_branch: "master",
                    head_repository: { full_name: "someone/musicblocks" },
                    conclusion: "success",
                    head_sha: "forksha123",
                    created_at: "2026-12-03T09:30:00Z"
                },
                {
                    id: 440,
                    run_number: 35,
                    event: "push",
                    head_branch: "master",
                    head_repository: { full_name: "sugarlabs/musicblocks" },
                    conclusion: "success",
                    head_sha: "00000001111111",
                    created_at: "2026-12-03T09:00:00Z",
                    html_url: "https://github.com/sugarlabs/musicblocks/actions/runs/440"
                }
            ];

            const github = createMockGithub({
                openIssues: [],
                jobs: [{ name: "Jest tests & coverage", conclusion: "failure", steps: [] }],
                compareCommits: [
                    {
                        sha: "abcdef1234567890abcdef1234567890abcdef12",
                        html_url: "https://example.com/commit/abcdef1",
                        commit: { message: "fix(core): sample commit", author: { name: "Dev" } },
                        author: { login: "devuser" }
                    }
                ],
                prsBySha: {
                    abcdef1234567890abcdef1234567890abcdef12: [{ number: 10600 }]
                }
            });
            // First call is hasNewerGreenRun (after 2026-12-03T10:00:00Z) — return fork-only green run
            // Second/third calls are findLatestRunBefore (before 2026-12-03T10:00:00Z) page 1 & page 2
            github.rest.actions.listWorkflowRuns
                .mockResolvedValueOnce({
                    data: {
                        workflow_runs: [
                            {
                                id: 999,
                                event: "push",
                                head_branch: "master",
                                head_repository: { full_name: "guptadi0406-alt/musicblocks" },
                                conclusion: "success",
                                created_at: "2026-12-03T11:00:00Z"
                            }
                        ]
                    }
                })
                .mockResolvedValueOnce({ data: { workflow_runs: page1Runs } })
                .mockResolvedValueOnce({ data: { workflow_runs: page2Runs } });

            const core = createMockCore();
            const res = await handleMasterCiRun({
                github,
                context: createMockContext({ id: 500, created_at: "2026-12-03T10:00:00Z" }),
                core
            });

            expect(res.action).toBe("created-alert-issue");
            expect(github.rest.repos.compareCommitsWithBasehead).toHaveBeenCalledWith(
                expect.objectContaining({
                    basehead: "00000001111111...abcdef1234567890abcdef1234567890abcdef12"
                })
            );
            expect(github.rest.issues.create.mock.calls[0][0].body).toContain("#10600");
        });

        test("posts an update comment instead of creating a duplicate issue when already open", async () => {
            const existingIssue = {
                number: 9001,
                user: { login: "github-actions[bot]" },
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
                user: { login: "github-actions[bot]" },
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
                user: { login: "github-actions[bot]" },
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
                user: { login: "github-actions[bot]" },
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

        test("ignores spoofed alert issues and fake marker comments posted by non-bot users", async () => {
            const spoofedUserIssue = {
                number: 8888,
                user: { login: "random-user" },
                body: `${ALERT_MARKER}\n<!-- run:500 -->`
            };
            const githubCreate = createMockGithub({
                openIssues: [spoofedUserIssue],
                jobs: [{ name: "Jest tests & coverage", conclusion: "failure", steps: [] }]
            });
            const core = createMockCore();

            const createRes = await handleMasterCiRun({
                github: githubCreate,
                context: createMockContext({ id: 500 }),
                core
            });
            expect(createRes.action).toBe("created-alert-issue");
            expect(githubCreate.rest.issues.create).toHaveBeenCalledTimes(1);
            expect(githubCreate.rest.issues.createComment).not.toHaveBeenCalled();

            const botIssue = {
                number: 9001,
                user: { login: "github-actions[bot]" },
                body: `${ALERT_MARKER}\n<!-- run:500 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T10:00:00Z -->`
            };
            const spoofedComments = [
                {
                    user: { login: "random-user" },
                    body: "<!-- run:505 -->\n<!-- master-ci-alert:latest-run-at:2099-01-01T00:00:00Z -->"
                }
            ];

            const githubUpdate = createMockGithub({
                openIssues: [botIssue],
                comments: spoofedComments,
                jobs: [{ name: "Lint", conclusion: "failure", steps: [] }]
            });
            const updateRes = await handleMasterCiRun({
                github: githubUpdate,
                context: createMockContext({ id: 505, created_at: "2026-12-03T10:15:00Z" }),
                core
            });
            expect(updateRes.action).toBe("updated-open-issue");

            const githubRecover = createMockGithub({
                openIssues: [botIssue],
                comments: spoofedComments
            });
            const recoverRes = await handleMasterCiRun({
                github: githubRecover,
                context: createMockContext({
                    id: 520,
                    conclusion: "success",
                    created_at: "2026-12-03T10:30:00Z"
                }),
                core
            });
            expect(recoverRes.action).toBe("closed-recovered");
            expect(githubRecover.rest.issues.update).toHaveBeenCalledWith({
                owner: "sugarlabs",
                repo: "musicblocks",
                issue_number: 9001,
                state: "closed"
            });
        });

        test("paginates beyond 100 comments via github.paginate so later markers are never missed", async () => {
            const botUser = { login: "github-actions[bot]" };
            const botIssue = {
                number: 9001,
                user: botUser,
                body: `${ALERT_MARKER}\n<!-- run:400 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T08:00:00Z -->`
            };
            const page1Comments = Array.from({ length: 100 }, (_, idx) => ({
                user: botUser,
                body: `<!-- run:${401 + idx} -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T09:00:00Z -->`
            }));
            const page2Comments = [
                {
                    user: botUser,
                    body: "<!-- run:510 -->\n<!-- master-ci-alert:latest-run-at:2026-12-03T12:00:00Z -->"
                }
            ];

            const makePaginatedGithub = () => {
                const gh = createMockGithub({ openIssues: [botIssue] });
                gh.rest.issues.listComments.mockImplementation(async ({ page = 1 }) => ({
                    data: page === 1 ? page1Comments : page === 2 ? page2Comments : []
                }));
                return gh;
            };
            const core = createMockCore();

            const githubFail = makePaginatedGithub();
            const dupRes = await handleMasterCiRun({
                github: githubFail,
                context: createMockContext({ id: 510, created_at: "2026-12-03T12:00:00Z" }),
                core
            });
            expect(dupRes.action).toBe("skipped-duplicate-run");
            expect(githubFail.paginate).toHaveBeenCalledWith(
                githubFail.rest.issues.listComments,
                expect.objectContaining({ issue_number: 9001, per_page: 100 })
            );

            const githubRecover = makePaginatedGithub();
            const staleRecoverRes = await handleMasterCiRun({
                github: githubRecover,
                context: createMockContext({
                    id: 509,
                    conclusion: "success",
                    created_at: "2026-12-03T11:00:00Z"
                }),
                core
            });
            expect(staleRecoverRes.action).toBe("ignored-stale-recovery");
            expect(githubRecover.paginate).toHaveBeenCalledTimes(1);
            expect(githubRecover.rest.issues.update).not.toHaveBeenCalled();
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

        test("escapes '<' in commit headlines and job/step names to prevent marker forgery", async () => {
            const { formatFailedJobs } = require("../master-ci-alert");
            expect(
                summarizeCommitMessage(
                    "fix: <!-- master-ci-alert:latest-run-at:2099-01-01T00:00:00Z -->"
                )
            ).toContain("&lt;!-- master-ci-alert:latest-run-at:2099-01-01T00:00:00Z -->");

            const jobLines = formatFailedJobs([
                {
                    name: "Job <!-- run:999 -->",
                    conclusion: "failure",
                    htmlUrl: "",
                    failedSteps: [
                        "Step <!-- master-ci-alert:latest-run-at:2099-01-01T00:00:00Z -->"
                    ]
                }
            ]);
            expect(jobLines[0]).not.toContain("<!--");
            expect(jobLines[0]).toContain("&lt;!-- run:999 -->");
            expect(jobLines[0]).toContain("&lt;!-- master-ci-alert:latest-run-at:");
        });

        test("includes suspect commits and PRs in subsequent failure update comments", async () => {
            const github = createMockGithub({
                openIssues: [
                    {
                        number: 101,
                        title: "[CI] Master branch CI failure",
                        body: "<!-- master-ci-alert:v1 -->\n<!-- run:499 -->",
                        user: { login: "github-actions[bot]" }
                    }
                ],
                workflowRuns: [
                    {
                        id: 490,
                        conclusion: "success",
                        head_sha: "00000001111111",
                        created_at: "2026-12-03T09:00:00Z"
                    }
                ],
                jobs: [
                    {
                        name: "Lint",
                        conclusion: "failure",
                        steps: [{ name: "ESLint", conclusion: "failure" }]
                    }
                ],
                compareCommits: [
                    {
                        sha: "bbbbbbb2222222",
                        html_url: "https://github.com/sugarlabs/musicblocks/commit/bbbbbbb",
                        commit: { message: "fix(ui): subsequent failure" },
                        author: { login: "dev2" }
                    }
                ],
                prsBySha: {
                    bbbbbbb2222222: [{ number: 10999 }]
                }
            });

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({ id: 501, head_sha: "bbbbbbb2222222" }),
                core: createMockCore()
            });

            expect(res.action).toBe("updated-open-issue");
            const commentBody = github.rest.issues.createComment.mock.calls[0][0].body;
            expect(commentBody).toContain("**Suspect commits since last green run:**");
            expect(commentBody).toContain("bbbbbbb");
            expect(commentBody).toContain("#10999");
        });

        test("still posts failure update comment when attribution history lookup fails (HTTP 503)", async () => {
            const github = createMockGithub({
                openIssues: [
                    {
                        number: 101,
                        title: "[CI] Master branch CI failure",
                        body: "<!-- master-ci-alert:v1 -->\n<!-- run:499 -->",
                        user: { login: "github-actions[bot]" }
                    }
                ],
                jobs: [{ name: "Lint", conclusion: "failure", steps: [] }]
            });
            github.rest.actions.listWorkflowRuns
                .mockResolvedValueOnce({ data: { workflow_runs: [] } })
                .mockRejectedValueOnce(new Error("HTTP 503 Service Unavailable"));
            const core = createMockCore();

            const res = await handleMasterCiRun({
                github,
                context: createMockContext({ id: 502, created_at: "2026-12-03T11:00:00Z" }),
                core
            });

            expect(res.action).toBe("updated-open-issue");
            expect(core.warning).toHaveBeenCalledWith(
                expect.stringContaining("HTTP 503 Service Unavailable")
            );
            const commentBody = github.rest.issues.createComment.mock.calls[0][0].body;
            expect(commentBody).toContain("<!-- run:502 -->");
            expect(commentBody).toContain(
                "<!-- master-ci-alert:latest-run-at:2026-12-03T11:00:00Z -->"
            );
            expect(commentBody).toContain("**Failed jobs:**");
            expect(commentBody).not.toContain("**Suspect commits since last green run:**");
        });
    });
});
