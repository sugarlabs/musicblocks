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

/* global describe, it, expect, jest */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const WORKFLOWS_DIR = path.resolve(__dirname, "../../workflows");

function readWorkflow(filename) {
    return fs.readFileSync(path.join(WORKFLOWS_DIR, filename), "utf8");
}

function extractInlineScript(yamlText, stepName) {
    const lines = yamlText.split(/\r?\n/);
    const stepPattern = new RegExp(`^\\s*-\\s*name:\\s*${stepName}\\s*$`);
    const stepIndex = lines.findIndex(line => stepPattern.test(line));
    if (stepIndex === -1) {
        throw new Error(`Could not find step "${stepName}"`);
    }

    let scriptKeyIndex = -1;
    for (let i = stepIndex + 1; i < lines.length; i++) {
        if (/^\s*script:\s*\|\s*$/.test(lines[i])) {
            scriptKeyIndex = i;
            break;
        }
    }
    if (scriptKeyIndex === -1) {
        throw new Error(`Could not find script block for step "${stepName}"`);
    }

    const baseIndent = lines[scriptKeyIndex].match(/^(\s*)/)[1].length;
    const scriptLines = [];
    let bodyIndent = null;

    for (let i = scriptKeyIndex + 1; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim() === "") {
            scriptLines.push("");
            continue;
        }
        const indent = line.match(/^(\s*)/)[1].length;
        if (indent <= baseIndent) break;
        if (bodyIndent === null) bodyIndent = indent;
        scriptLines.push(line.slice(Math.min(bodyIndent, indent)));
    }

    return scriptLines.join("\n");
}

async function runWorkflowScript(filename, stepName, mocks) {
    const yamlText = readWorkflow(filename);
    const scriptSource = extractInlineScript(yamlText, stepName);
    const core = {
        info: jest.fn(),
        warning: jest.fn(),
        error: jest.fn(),
        setFailed: jest.fn(),
        setOutput: jest.fn(),
        ...(mocks.core || {})
    };
    const sandbox = {
        Buffer,
        Date,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        JSON,
        RegExp,
        Error,
        Promise,
        Set,
        Infinity,
        process: { env: mocks.env || {} },
        core,
        github: mocks.github,
        context: mocks.context
    };

    const wrapped = `(async () => {\n${scriptSource}\n})()`;
    await vm.runInNewContext(wrapped, sandbox, { filename: `${filename}:${stepName}` });
    return { core };
}

function encodeJsonContent(obj) {
    return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

describe("PR and stale workflow migration", () => {
    it("removes pull_request_target from all six migrated workflows", () => {
        for (const file of [
            "conflict-check.yml",
            "pr-category-check.yml",
            "pr-category-labels.yml",
            "pr-materials-check.yml",
            "stale.yml",
            "track-pr-push.yml"
        ]) {
            expect(readWorkflow(file)).not.toMatch(/^\s*pull_request_target:/m);
        }
    });

    it("never configures a workflow_run trigger that listens to its own workflow name", () => {
        for (const file of [
            "conflict-check.yml",
            "pr-category-check.yml",
            "pr-category-labels.yml",
            "pr-materials-check.yml",
            "stale.yml",
            "track-pr-push.yml"
        ]) {
            const yamlText = readWorkflow(file);
            const nameMatch = yamlText.match(/^name:\s*([^\r\n#]+)/m);
            expect(nameMatch).not.toBeNull();
            const workflowName = nameMatch[1].trim().replace(/^["']|["']$/g, "");
            const workflowsMatch = yamlText.match(
                /^\s*workflow_run:[\s\S]*?^\s*workflows:\s*\[([^\]]+)\]/m
            );
            if (workflowsMatch) {
                const listened = workflowsMatch[1]
                    .split(",")
                    .map(entry => entry.trim().replace(/^["']|["']$/g, ""));
                expect(listened).not.toContain(workflowName);
            }
        }
    });

    it("configures periodic and manual conflict scans without pull_request_target", () => {
        const conflictYaml = readWorkflow("conflict-check.yml");
        expect(conflictYaml).toContain('workflows: ["Auto Rebase PRs"]');
        expect(conflictYaml).toMatch(/^\s*schedule:/m);
        expect(conflictYaml).toMatch(/^\s*workflow_dispatch:/m);
        expect(conflictYaml).toMatch(/^\s*actions:\s*read\b/m);
        expect(conflictYaml).toContain("id: auto-rebase-check");
        expect(conflictYaml).toMatch(
            /-\s*name:\s*Label conflicting PRs\s*\r?\n\s*if:\s*steps\.auto-rebase-check\.outputs\.should_run == 'true'/
        );
    });

    it("separates read-only pull_request validation from success-gated write label sync", () => {
        const categoryYaml = readWorkflow("pr-category-check.yml");
        expect(categoryYaml).toMatch(/^name:\s*PR Category Check\s*$/m);
        expect(categoryYaml).toMatch(/^\s*pull_request:/m);
        expect(categoryYaml).not.toMatch(/^\s*workflow_run:/m);
        expect(categoryYaml).not.toMatch(/:\s*write\b/);
        expect(categoryYaml).toMatch(
            /check-pr-category:[\s\S]*?permissions:\s*\r?\n\s*contents:\s*read\s*\r?\n\s*pull-requests:\s*read/
        );

        const labelSyncYaml = readWorkflow("pr-category-labels.yml");
        expect(labelSyncYaml).toMatch(/^name:\s*PR Category Label Sync\s*$/m);
        expect(labelSyncYaml).toContain('workflows: ["PR Category Check"]');
        expect(labelSyncYaml).not.toContain('workflows: ["CI"');
        expect(labelSyncYaml).toMatch(
            /sync-pr-labels:[\s\S]*?github\.event\.workflow_run\.event == 'pull_request'\s*&&\s*\r?\n\s*github\.event\.workflow_run\.conclusion == 'success'[\s\S]*?concurrency:[\s\S]*?cancel-in-progress:\s*false[\s\S]*?queue:\s*max[\s\S]*?pull-requests:\s*write\s*\r?\n\s*issues:\s*write/
        );
    });
});

describe("conflict-check.yml Auto Rebase coordination", () => {
    it("skips scheduled conflict scan while Auto Rebase PRs is active", async () => {
        const { core } = await runWorkflowScript(
            "conflict-check.yml",
            "Check whether Auto Rebase PRs is active",
            {
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" }
                },
                github: {
                    rest: {
                        actions: {
                            listWorkflowRuns: jest.fn().mockResolvedValue({
                                data: {
                                    workflow_runs: [
                                        { id: 901, status: "in_progress", head_sha: "master-1" }
                                    ]
                                }
                            })
                        },
                        repos: {
                            getBranch: jest.fn()
                        }
                    }
                }
            }
        );

        expect(core.setOutput).toHaveBeenCalledWith("should_run", "false");
    });

    it("skips scheduled conflict scan while a recent master commit is awaiting Auto Rebase PRs", async () => {
        const recentDate = new Date(Date.now() - 20 * 1000).toISOString();
        const { core } = await runWorkflowScript(
            "conflict-check.yml",
            "Check whether Auto Rebase PRs is active",
            {
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" }
                },
                github: {
                    rest: {
                        actions: {
                            listWorkflowRuns: jest.fn().mockResolvedValue({
                                data: {
                                    workflow_runs: [
                                        { id: 900, status: "completed", head_sha: "old-master" }
                                    ]
                                }
                            })
                        },
                        repos: {
                            getBranch: jest.fn().mockResolvedValue({
                                data: {
                                    commit: {
                                        sha: "new-master",
                                        commit: { committer: { date: recentDate } }
                                    }
                                }
                            })
                        }
                    }
                }
            }
        );

        expect(core.setOutput).toHaveBeenCalledWith("should_run", "false");
    });

    it("allows conflict scan when Auto Rebase PRs is idle", async () => {
        const oldDate = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { core } = await runWorkflowScript(
            "conflict-check.yml",
            "Check whether Auto Rebase PRs is active",
            {
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" }
                },
                github: {
                    rest: {
                        actions: {
                            listWorkflowRuns: jest.fn().mockResolvedValue({
                                data: {
                                    workflow_runs: [
                                        { id: 900, status: "completed", head_sha: "master-1" }
                                    ]
                                }
                            })
                        },
                        repos: {
                            getBranch: jest.fn().mockResolvedValue({
                                data: {
                                    commit: {
                                        sha: "master-1",
                                        commit: { committer: { date: oldDate } }
                                    }
                                }
                            })
                        }
                    }
                }
            }
        );

        expect(core.setOutput).toHaveBeenCalledWith("should_run", "true");
    });
});

describe("pr-category-check.yml and pr-category-labels.yml head consistency", () => {
    it("skips label sync when a first-time contributor PR description fails validation", async () => {
        const listLabelsForRepo = jest.fn();
        const addLabels = jest.fn();
        const { core } = await runWorkflowScript(
            "pr-category-labels.yml",
            "Resolve PR and sync category labels",
            {
                context: {
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {
                        workflow_run: {
                            pull_requests: [{ number: 803 }],
                            head_sha: "head-1"
                        }
                    }
                },
                github: {
                    paginate: jest.fn(),
                    rest: {
                        pulls: {
                            get: jest.fn().mockResolvedValue({
                                data: {
                                    number: 803,
                                    state: "open",
                                    author_association: "FIRST_TIME_CONTRIBUTOR",
                                    head: { sha: "head-1" },
                                    body: "## Category\n- [x] Feature\n"
                                }
                            })
                        },
                        issues: {
                            listLabelsForRepo,
                            addLabels
                        }
                    }
                }
            }
        );

        expect(core.info).toHaveBeenCalledWith(
            expect.stringContaining("failed first-time contributor project link validation")
        );
        expect(core.setOutput).not.toHaveBeenCalled();
        expect(listLabelsForRepo).not.toHaveBeenCalled();
        expect(addLabels).not.toHaveBeenCalled();
    });

    it("skips label sync when a first-time contributor PR is missing screenshot media", async () => {
        const listLabelsForRepo = jest.fn();
        const addLabels = jest.fn();
        const { core } = await runWorkflowScript(
            "pr-category-labels.yml",
            "Resolve PR and sync category labels",
            {
                context: {
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {
                        workflow_run: {
                            pull_requests: [{ number: 804 }],
                            head_sha: "head-1"
                        }
                    }
                },
                github: {
                    paginate: jest.fn(),
                    rest: {
                        pulls: {
                            get: jest.fn().mockResolvedValue({
                                data: {
                                    number: 804,
                                    state: "open",
                                    author_association: "FIRST_TIME_CONTRIBUTOR",
                                    head: { sha: "head-1" },
                                    body: [
                                        "## MusicBlocks Project Link",
                                        "https://musicblocks.sugarlabs.org/index.html?repo=demo&run=True",
                                        "## MusicBlocks Project Screenshot or Screen-Recording",
                                        "None yet",
                                        "## Category",
                                        "- [x] Feature"
                                    ].join("\n")
                                }
                            })
                        },
                        issues: {
                            listLabelsForRepo,
                            addLabels
                        }
                    }
                }
            }
        );

        expect(core.info).toHaveBeenCalledWith(
            expect.stringContaining("failed first-time contributor screenshot validation")
        );
        expect(core.setOutput).not.toHaveBeenCalled();
        expect(listLabelsForRepo).not.toHaveBeenCalled();
        expect(addLabels).not.toHaveBeenCalled();
    });

    it("enforces first-time contributor validation for FIRST_TIMER in both jobs", async () => {
        const missingLinkBody = "## Category\n- [x] Feature\n";
        const { core: checkFailCore } = await runWorkflowScript(
            "pr-category-check.yml",
            "Validate PR categories and contributor links",
            {
                context: {
                    payload: {
                        pull_request: {
                            number: 805,
                            author_association: "FIRST_TIMER",
                            body: missingLinkBody
                        }
                    }
                },
                github: {}
            }
        );
        expect(checkFailCore.setFailed).toHaveBeenCalledWith(
            expect.stringContaining("First-Time Contributor MusicBlocks Project Link Required")
        );

        const listLabelsForRepo = jest.fn();
        const addLabels = jest.fn();
        const { core: syncFailCore } = await runWorkflowScript(
            "pr-category-labels.yml",
            "Resolve PR and sync category labels",
            {
                context: {
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {
                        workflow_run: {
                            pull_requests: [{ number: 805 }],
                            head_sha: "head-1"
                        }
                    }
                },
                github: {
                    paginate: jest.fn(),
                    rest: {
                        pulls: {
                            get: jest.fn().mockResolvedValue({
                                data: {
                                    number: 805,
                                    state: "open",
                                    author_association: "FIRST_TIMER",
                                    head: { sha: "head-1" },
                                    body: missingLinkBody
                                }
                            })
                        },
                        issues: { listLabelsForRepo, addLabels }
                    }
                }
            }
        );
        expect(syncFailCore.info).toHaveBeenCalledWith(
            expect.stringContaining("failed first-time contributor project link validation")
        );
        expect(syncFailCore.setOutput).not.toHaveBeenCalled();
        expect(listLabelsForRepo).not.toHaveBeenCalled();
        expect(addLabels).not.toHaveBeenCalled();
    });

    it("allows and syncs labels for FIRST_TIMER PRs with valid link and screenshot", async () => {
        const validBody = [
            "## MusicBlocks Project Link",
            "https://musicblocks.sugarlabs.org/index.html?repo=demo&run=True",
            "## MusicBlocks Project Screenshot or Screen-Recording",
            "![demo](https://github.com/user-attachments/assets/example-shot)",
            "## Category",
            "- [x] Feature"
        ].join("\n");

        const { core: checkPassCore } = await runWorkflowScript(
            "pr-category-check.yml",
            "Validate PR categories and contributor links",
            {
                context: {
                    payload: {
                        pull_request: {
                            number: 806,
                            author_association: "FIRST_TIMER",
                            body: validBody
                        }
                    }
                },
                github: {}
            }
        );
        expect(checkPassCore.setFailed).not.toHaveBeenCalled();

        const syncAddLabels = jest.fn().mockResolvedValue({});
        const { core: syncPassCore } = await runWorkflowScript(
            "pr-category-labels.yml",
            "Resolve PR and sync category labels",
            {
                context: {
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {
                        workflow_run: {
                            pull_requests: [{ number: 806 }],
                            head_sha: "head-1"
                        }
                    }
                },
                github: {
                    paginate: jest
                        .fn()
                        .mockImplementation(async (method, params) => method(params)),
                    rest: {
                        pulls: {
                            get: jest.fn().mockResolvedValue({
                                data: {
                                    number: 806,
                                    state: "open",
                                    author_association: "FIRST_TIMER",
                                    head: { sha: "head-1" },
                                    additions: 10,
                                    deletions: 2,
                                    body: validBody
                                }
                            })
                        },
                        issues: {
                            listLabelsForRepo: jest.fn().mockResolvedValue([{ name: "feature" }]),
                            createLabel: jest.fn().mockResolvedValue({}),
                            listLabelsOnIssue: jest.fn().mockResolvedValue([]),
                            addLabels: syncAddLabels,
                            removeLabel: jest.fn().mockResolvedValue({})
                        }
                    }
                }
            }
        );
        expect(syncPassCore.setOutput).toHaveBeenCalledWith("pr_number", 806);
        expect(syncAddLabels).toHaveBeenCalledWith(
            expect.objectContaining({
                issue_number: 806,
                labels: ["feature"]
            })
        );
    });

    it("skips ambiguous PR fallback matches when multiple open PRs match head", async () => {
        const pullsGet = jest.fn();
        const { core } = await runWorkflowScript(
            "pr-category-labels.yml",
            "Resolve PR and sync category labels",
            {
                context: {
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {
                        workflow_run: {
                            pull_requests: [],
                            head_sha: "shared-sha",
                            head_branch: "fix/topic",
                            head_repository: { full_name: "fork/musicblocks" }
                        }
                    }
                },
                github: {
                    rest: {
                        repos: {
                            listPullRequestsAssociatedWithCommit: jest.fn().mockResolvedValue({
                                data: [
                                    {
                                        number: 801,
                                        state: "open",
                                        head: {
                                            sha: "shared-sha",
                                            ref: "fix/topic",
                                            repo: { full_name: "fork/musicblocks" }
                                        }
                                    },
                                    {
                                        number: 802,
                                        state: "open",
                                        head: {
                                            sha: "shared-sha",
                                            ref: "fix/topic",
                                            repo: { full_name: "fork/musicblocks" }
                                        }
                                    }
                                ]
                            })
                        },
                        pulls: { get: pullsGet }
                    }
                }
            }
        );

        expect(core.warning).toHaveBeenCalledWith(
            expect.stringContaining("Multiple open PRs matched")
        );
        expect(pullsGet).not.toHaveBeenCalled();
    });

    it("skips size label when PR head moves after pr-info", async () => {
        const addLabels = jest.fn();
        const removeLabel = jest.fn();

        await runWorkflowScript("pr-category-labels.yml", "Apply PR size label", {
            env: {
                PR_NUMBER: "700",
                ADDITIONS: "5",
                DELETIONS: "2",
                EXPECTED_HEAD_SHA: "head-1"
            },
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } },
            github: {
                paginate: jest.fn(),
                rest: {
                    pulls: {
                        get: jest.fn().mockResolvedValue({
                            data: { state: "open", head: { sha: "head-2" } }
                        })
                    },
                    issues: {
                        listLabelsForRepo: jest.fn(),
                        listLabelsOnIssue: jest.fn(),
                        addLabels,
                        removeLabel
                    }
                }
            }
        });

        expect(addLabels).not.toHaveBeenCalled();
        expect(removeLabel).not.toHaveBeenCalled();
    });

    it("skips area labels when PR head moves before listing files", async () => {
        const listFiles = jest.fn();
        const addLabels = jest.fn();
        const removeLabel = jest.fn();

        await runWorkflowScript("pr-category-labels.yml", "Apply PR area labels", {
            env: { PR_NUMBER: "701", EXPECTED_HEAD_SHA: "head-1" },
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } },
            github: {
                paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
                rest: {
                    pulls: {
                        get: jest.fn().mockResolvedValue({
                            data: { state: "open", head: { sha: "head-2" } }
                        }),
                        listFiles
                    },
                    issues: {
                        listLabelsForRepo: jest.fn(),
                        listLabelsOnIssue: jest.fn(),
                        addLabels,
                        removeLabel
                    }
                }
            }
        });

        expect(listFiles).not.toHaveBeenCalled();
        expect(addLabels).not.toHaveBeenCalled();
        expect(removeLabel).not.toHaveBeenCalled();
    });

    it("skips area labels when PR head moves while listing files", async () => {
        const listFiles = jest.fn().mockResolvedValue([{ filename: "js/activity.js" }]);
        const addLabels = jest.fn();
        const removeLabel = jest.fn();
        const pullsGet = jest
            .fn()
            .mockResolvedValueOnce({ data: { state: "open", head: { sha: "head-1" } } })
            .mockResolvedValueOnce({ data: { state: "open", head: { sha: "head-2" } } });

        await runWorkflowScript("pr-category-labels.yml", "Apply PR area labels", {
            env: { PR_NUMBER: "702", EXPECTED_HEAD_SHA: "head-1" },
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } },
            github: {
                paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
                rest: {
                    pulls: {
                        get: pullsGet,
                        listFiles
                    },
                    issues: {
                        listLabelsForRepo: jest.fn(),
                        listLabelsOnIssue: jest.fn(),
                        addLabels,
                        removeLabel
                    }
                }
            }
        });

        expect(listFiles).toHaveBeenCalledTimes(1);
        expect(addLabels).not.toHaveBeenCalled();
        expect(removeLabel).not.toHaveBeenCalled();
    });

    it("applies area labels when PR head still matches EXPECTED_HEAD_SHA", async () => {
        const addLabels = jest.fn().mockResolvedValue({});
        const removeLabel = jest.fn().mockResolvedValue({});

        await runWorkflowScript("pr-category-labels.yml", "Apply PR area labels", {
            env: { PR_NUMBER: "703", EXPECTED_HEAD_SHA: "head-1" },
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } },
            github: {
                paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
                rest: {
                    pulls: {
                        get: jest.fn().mockResolvedValue({
                            data: { state: "open", head: { sha: "head-1" } }
                        }),
                        listFiles: jest.fn().mockResolvedValue([{ filename: "js/activity.js" }])
                    },
                    issues: {
                        listLabelsForRepo: jest
                            .fn()
                            .mockResolvedValue([{ name: "area/javascript" }]),
                        listLabelsOnIssue: jest.fn().mockResolvedValue([]),
                        createLabel: jest.fn(),
                        addLabels,
                        removeLabel
                    }
                }
            }
        });

        expect(addLabels).toHaveBeenCalledWith(
            expect.objectContaining({
                issue_number: 703,
                labels: ["area/javascript"]
            })
        );
        expect(removeLabel).not.toHaveBeenCalled();
    });
});

describe("stale.yml decision regressions", () => {
    const DAY_MS = 86400000;

    function createStaleGithub({
        prs,
        fullPrsByNumber,
        state,
        timelineEventsByPr,
        issueEventsByPr
    }) {
        const addLabels = jest.fn().mockResolvedValue({});
        const removeLabel = jest.fn().mockResolvedValue({});
        const createComment = jest.fn().mockResolvedValue({});
        const updatePull = jest.fn().mockResolvedValue({});

        const pullsList = jest.fn().mockResolvedValue(prs);
        const pullsGet = jest.fn().mockImplementation(async ({ pull_number: num }) => ({
            data: (fullPrsByNumber && fullPrsByNumber[num]) || prs.find(p => p.number === num)
        }));
        const getContent = jest.fn().mockResolvedValue({
            data: { content: encodeJsonContent(state) }
        });
        const listEvents = jest.fn().mockImplementation(async ({ issue_number: num }) => {
            const val = issueEventsByPr && issueEventsByPr[num];
            if (val instanceof Error) throw val;
            return val || [];
        });
        const listEventsForTimeline = jest
            .fn()
            .mockImplementation(async ({ issue_number: num }) => {
                return (timelineEventsByPr && timelineEventsByPr[num]) || [];
            });
        const listComments = jest.fn().mockResolvedValue([]);

        const paginate = jest.fn().mockImplementation(async (method, params) => method(params));

        const publish = jest.fn().mockResolvedValue({});
        const readSnapshot = () =>
            JSON.parse(Buffer.from(publish.mock.calls[0][0].content, "base64").toString());
        return {
            spies: {
                addLabels,
                removeLabel,
                createComment,
                updatePull,
                listEvents,
                publish,
                readSnapshot
            },
            github: {
                paginate,
                rest: {
                    pulls: { list: pullsList, get: pullsGet, update: updatePull },
                    repos: {
                        getContent: jest.fn(params =>
                            params.path === "pr-activity-snapshot.json"
                                ? { data: { sha: "snapshot-sha" } }
                                : getContent(params)
                        ),
                        createOrUpdateFileContents: publish
                    },
                    issues: {
                        listEvents,
                        listEventsForTimeline,
                        listComments,
                        addLabels,
                        removeLabel,
                        createComment
                    }
                }
            }
        };
    }

    it("skips a bot-only record when head SHA moves away from observedBotSha", async () => {
        const now = Date.now();
        const createdAt = new Date(now - 75 * DAY_MS).toISOString();
        const pr = {
            number: 501,
            state: "open",
            draft: false,
            created_at: createdAt,
            updated_at: createdAt,
            user: { login: "contributor", type: "User" },
            head: { sha: "human-conflicting-sha" },
            labels: []
        };
        const state = {
            501: {
                pushedAt: createdAt,
                sha: null,
                actor: null,
                observedBotSha: "bot-rebase-sha"
            }
        };
        const { github, spies } = createStaleGithub({ prs: [pr], state });

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.addLabels).not.toHaveBeenCalled();
        expect(spies.createComment).not.toHaveBeenCalled();
        expect(spies.updatePull).not.toHaveBeenCalled();
    });

    it("does not skip a bot-only record when head SHA still matches observedBotSha", async () => {
        const now = Date.now();
        const createdAt = new Date(now - 75 * DAY_MS).toISOString();
        const pr = {
            number: 502,
            state: "open",
            draft: false,
            created_at: createdAt,
            updated_at: createdAt,
            user: { login: "contributor", type: "User" },
            head: { sha: "bot-rebase-sha" },
            labels: []
        };
        const state = {
            502: {
                pushedAt: createdAt,
                sha: null,
                actor: null,
                observedBotSha: "bot-rebase-sha"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            timelineEventsByPr: {
                502: [
                    {
                        event: "labeled",
                        label: { name: "stale" },
                        created_at: new Date(now).toISOString()
                    }
                ]
            }
        });

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.addLabels).toHaveBeenCalledWith(
            expect.objectContaining({ issue_number: 502, labels: ["stale"] })
        );
    });

    it("detects a human ready_for_review transition after reconciliation and skips labeling", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const readyTime = new Date(now - 10 * 60 * 1000).toISOString();
        const pr = {
            number: 503,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: readyTime,
            user: { login: "contributor", type: "User" },
            head: { sha: "unchanged-head-sha" },
            labels: []
        };
        const state = {
            503: {
                pushedAt: oldPush,
                sha: "unchanged-head-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            issueEventsByPr: {
                503: [
                    {
                        event: "ready_for_review",
                        actor: { login: "contributor", type: "User" },
                        created_at: readyTime
                    }
                ]
            }
        });

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.addLabels).not.toHaveBeenCalled();
        expect(spies.updatePull).not.toHaveBeenCalled();
    });

    it("skips labeling if ready_for_review events cannot be fetched", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const updatedAt = new Date(now - 10 * 60 * 1000).toISOString();
        const pr = {
            number: 504,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: updatedAt,
            user: { login: "contributor", type: "User" },
            head: { sha: "unchanged-head-sha" },
            labels: []
        };
        const state = {
            504: {
                pushedAt: oldPush,
                sha: "unchanged-head-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            issueEventsByPr: {
                504: new Error("API timeout")
            }
        });

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.addLabels).not.toHaveBeenCalled();
    });

    it("removes an existing stale label and skips closure on human ready_for_review", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const staleAt = new Date(now - 5 * DAY_MS).toISOString();
        const warningAt = new Date(now - 4 * DAY_MS).toISOString();
        const readyTime = new Date(now - 10 * 60 * 1000).toISOString();
        const pr = {
            number: 505,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: readyTime,
            user: { login: "contributor", type: "User" },
            head: { sha: "unchanged-head-sha" },
            labels: [{ name: "stale" }]
        };
        const state = {
            505: {
                pushedAt: oldPush,
                sha: "unchanged-head-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            timelineEventsByPr: {
                505: [{ event: "labeled", label: { name: "stale" }, created_at: staleAt }]
            },
            issueEventsByPr: {
                505: [
                    {
                        event: "ready_for_review",
                        actor: { login: "contributor", type: "User" },
                        created_at: readyTime
                    }
                ]
            }
        });
        github.rest.issues.listComments = jest.fn().mockResolvedValue([
            {
                user: { login: "github-actions[bot]" },
                body: "This PR has had no qualifying human activity for 60 days.",
                created_at: warningAt
            }
        ]);

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.updatePull).not.toHaveBeenCalled();
        expect(spies.removeLabel).toHaveBeenCalledWith(
            expect.objectContaining({ issue_number: 505, name: "stale" })
        );
    });

    it("ignores bot ready_for_review events when evaluating stale PRs", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const botReadyTime = new Date(now - 10 * 60 * 1000).toISOString();
        const pr = {
            number: 506,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: botReadyTime,
            user: { login: "contributor", type: "User" },
            head: { sha: "unchanged-head-sha" },
            labels: []
        };
        const state = {
            506: {
                pushedAt: oldPush,
                sha: "unchanged-head-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            timelineEventsByPr: {
                506: [
                    {
                        event: "labeled",
                        label: { name: "stale" },
                        created_at: new Date(now).toISOString()
                    }
                ]
            },
            issueEventsByPr: {
                506: [
                    {
                        event: "ready_for_review",
                        actor: { login: "helper[bot]", type: "Bot" },
                        created_at: botReadyTime
                    }
                ]
            }
        });

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.addLabels).toHaveBeenCalledWith(
            expect.objectContaining({ issue_number: 506, labels: ["stale"] })
        );
    });

    it("removes an existing stale label on human ready_for_review even when head SHA is unrecorded", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const staleAt = new Date(now - 5 * DAY_MS).toISOString();
        const warningAt = new Date(now - 4 * DAY_MS).toISOString();
        const readyTime = new Date(now - 10 * 60 * 1000).toISOString();
        const pr = {
            number: 507,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: readyTime,
            user: { login: "contributor", type: "User" },
            head: { sha: "unrecorded-new-sha" },
            labels: [{ name: "stale" }]
        };
        const state = {
            507: {
                pushedAt: oldPush,
                sha: "old-recorded-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            timelineEventsByPr: {
                507: [{ event: "labeled", label: { name: "stale" }, created_at: staleAt }]
            },
            issueEventsByPr: {
                507: [
                    {
                        event: "ready_for_review",
                        actor: { login: "contributor", type: "User" },
                        created_at: readyTime
                    }
                ]
            }
        });
        github.rest.issues.listComments = jest.fn().mockResolvedValue([
            {
                user: { login: "github-actions[bot]" },
                body: "This PR has had no qualifying human activity for 60 days.",
                created_at: warningAt
            }
        ]);

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.updatePull).not.toHaveBeenCalled();
        expect(spies.removeLabel).toHaveBeenCalledWith(
            expect.objectContaining({ issue_number: 507, name: "stale" })
        );
    });

    const FULL_STALE_MESSAGE =
        "This PR has had no qualifying human activity for 60 days. " +
        "A human code push or moving it from Draft to Ready for Review resets the clock. " +
        "It will be closed after 3 additional days without new activity.";

    describe("historical PRs without push records", () => {
        const age = days => new Date(Date.now() - days * DAY_MS).toISOString();
        const tracked = () => ({
            512: { sha: "historical-head", pushedAt: age(90) }
        });
        const commit = date => ({ data: { commit: { committer: { date } } } });

        beforeEach(() => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date("2026-11-15T00:00:00Z"));
        });

        afterEach(() => jest.useRealTimers());

        function fixture({
            created = age(90),
            labeled = false,
            warning = age(4),
            state = {}
        } = {}) {
            const pr = {
                number: 512,
                state: "open",
                draft: false,
                created_at: created,
                updated_at: age(1),
                user: { login: "contributor", type: "User" },
                head: { sha: "historical-head" },
                labels: labeled ? [{ name: "stale" }] : []
            };
            const { github, spies } = createStaleGithub({
                prs: [pr],
                state,
                timelineEventsByPr: {
                    512: [{ event: "labeled", label: { name: "stale" }, created_at: age(5) }]
                }
            });
            const getCommit = jest.fn().mockResolvedValue(commit(age(90)));
            github.rest.repos.getCommit = getCommit;
            github.rest.issues.listComments.mockResolvedValue(
                labeled
                    ? [
                          {
                              user: { login: "github-actions[bot]" },
                              body: FULL_STALE_MESSAGE,
                              created_at: warning
                          }
                      ]
                    : []
            );
            const run = () =>
                runWorkflowScript("stale.yml", "Process stale pull requests", {
                    github,
                    context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
                });
            return { pr, github, spies, getCommit, run };
        }

        function expectNoChanges(spies) {
            for (const method of ["addLabels", "removeLabel", "createComment", "updatePull"]) {
                expect(spies[method]).not.toHaveBeenCalled();
            }
        }

        describe("dashboard activity snapshot", () => {
            const entry = spies => spies.readSnapshot().pullRequests["512"];

            it("writes one versioned snapshot to the state branch without modifying push history", async () => {
                const { run, spies } = fixture({ state: tracked(), labeled: true });
                await run();
                expect(spies.publish).toHaveBeenCalledTimes(1);
                expect(spies.publish).toHaveBeenCalledWith(
                    expect.objectContaining({
                        path: "pr-activity-snapshot.json",
                        branch: "automation/pr-push-state",
                        sha: "snapshot-sha"
                    })
                );
                expect(spies.readSnapshot()).toMatchObject({
                    schemaVersion: 1,
                    repository: "sugarlabs/musicblocks",
                    generatedAt: age(0),
                    scanComplete: true,
                    scanReason: null,
                    policy: { staleDays: 60, graceDays: 3 }
                });
                expect(entry(spies)).toEqual({
                    headSha: "historical-head",
                    lastActivityAt: age(90),
                    activitySource: "push_record",
                    confidence: "verified",
                    status: "closure_eligible",
                    reason: "GRACE_EXPIRED",
                    staleSince: age(5),
                    warningAt: age(4),
                    eligibleForClosure: true,
                    action: { type: "close", outcome: "succeeded", reason: null }
                });
                expect(spies.updatePull).toHaveBeenCalledTimes(1);
            });

            it("creates a missing snapshot on a fork", async () => {
                const { github, spies } = createStaleGithub({ prs: [], state: {} });
                github.rest.repos.getContent
                    .mockResolvedValueOnce({ data: { content: encodeJsonContent({}) } })
                    .mockRejectedValueOnce({ status: 404 });
                await runWorkflowScript("stale.yml", "Process stale pull requests", {
                    github,
                    context: { repo: { owner: "fork", repo: "test" } }
                });
                expect(spies.publish.mock.calls[0][0].sha).toBeUndefined();
                expect(spies.readSnapshot()).toMatchObject({
                    repository: "fork/test",
                    scanComplete: true,
                    pullRequests: {}
                });
            });

            it("distinguishes an estimate from verified inactivity after grace", async () => {
                const { run, spies } = fixture({ labeled: true });
                await run();
                expectNoChanges(spies);
                expect(entry(spies)).toMatchObject({
                    status: "stale",
                    confidence: "estimated",
                    activitySource: "head_commit",
                    eligibleForClosure: false,
                    action: { outcome: "skipped", reason: "AWAITING_VERIFICATION" }
                });
            });

            it("reports the final tracked decision after a same-head update", async () => {
                const { run, spies, github } = fixture({ labeled: true });
                github.rest.repos.getContent
                    .mockResolvedValueOnce({ data: { content: encodeJsonContent({}) } })
                    .mockResolvedValueOnce({
                        data: {
                            content: encodeJsonContent({
                                512: { sha: "historical-head", pushedAt: age(1) }
                            })
                        }
                    });
                await run();
                expectNoChanges(spies);
                expect(entry(spies)).toMatchObject({
                    status: "active",
                    lastActivityAt: age(1),
                    confidence: "verified",
                    eligibleForClosure: false
                });
            });

            it("records grace without closing", async () => {
                const { run, spies } = fixture({
                    state: tracked(),
                    labeled: true,
                    warning: age(2)
                });
                await run();
                expect(entry(spies)).toMatchObject({
                    status: "grace_period",
                    warningAt: age(2),
                    eligibleForClosure: false
                });
                expectNoChanges(spies);
            });

            it("tracks successful warnings separately from labels", async () => {
                const { run, spies } = fixture();
                spies.createComment.mockResolvedValue({ data: { created_at: age(0) } });
                await run();
                expect(entry(spies)).toMatchObject({
                    status: "stale",
                    staleSince: age(5),
                    warningAt: age(0),
                    action: { type: "warn", outcome: "succeeded" }
                });
            });

            it("identifies a human ready event as the source of fresh activity", async () => {
                const { run, spies, pr } = fixture({ labeled: true });
                spies.listEvents.mockResolvedValue([
                    { event: "ready_for_review", actor: pr.user, created_at: age(1) }
                ]);
                await run();
                expect(entry(spies)).toMatchObject({
                    activitySource: "ready_for_review",
                    lastActivityAt: age(1),
                    status: "active",
                    action: { type: "remove_label", outcome: "succeeded" }
                });
            });

            it.each([
                ["updatePull", "close", true],
                ["addLabels", "add_label", false],
                ["createComment", "warn", false]
            ])("never reports a failed %s as successful", async (method, type, labeled) => {
                const { run, spies } = fixture({ state: tracked(), labeled });
                spies[method].mockRejectedValue(new Error("private API response"));
                await run();
                expect(entry(spies).action).toEqual({
                    type,
                    outcome: "failed",
                    reason: "ACTION_API_ERROR"
                });
                expect(JSON.stringify(spies.readSnapshot())).not.toContain("private API response");
            });

            it("isolates activity lookup errors from other rows", async () => {
                const { run, spies, github, pr, getCommit } = fixture();
                getCommit.mockRejectedValue(new Error("503"));
                github.rest.pulls.list.mockResolvedValue([
                    pr,
                    { ...pr, number: 513, draft: true },
                    { ...pr, number: 514, user: { login: "helper[bot]", type: "Bot" } }
                ]);
                await run();
                expect(spies.readSnapshot()).toMatchObject({
                    scanComplete: true,
                    pullRequests: {
                        512: {
                            status: "unknown",
                            reason: "ACTIVITY_UNAVAILABLE",
                            eligibleForClosure: null
                        },
                        513: { status: "exempt", reason: "DRAFT" },
                        514: { status: "exempt", reason: "BOT_AUTHOR" }
                    }
                });
            });

            it.each(["PR_LIST_FAILED", "PUSH_STATE_UNAVAILABLE"])(
                "marks %s as incomplete",
                async reason => {
                    const { run, spies, github } = fixture();
                    const method =
                        reason === "PR_LIST_FAILED"
                            ? github.rest.pulls.list
                            : github.rest.repos.getContent;
                    method.mockRejectedValueOnce(new Error("503"));
                    const { core } = await run();
                    expect(core.setFailed).toHaveBeenCalled();
                    expect(spies.readSnapshot()).toMatchObject({
                        scanComplete: false,
                        scanReason: reason,
                        pullRequests: {}
                    });
                    expectNoChanges(spies);
                }
            );

            it("flags a truncated scan when the operation limit stops enumeration", async () => {
                const { run, spies, github, pr } = fixture();
                const prs = Array.from({ length: 151 }, (_, index) => ({
                    ...pr,
                    number: index + 1
                }));
                github.rest.pulls.list.mockResolvedValue(prs);
                github.rest.pulls.get.mockImplementation(async ({ pull_number: n }) => ({
                    data: prs[n - 1]
                }));
                github.rest.issues.listEventsForTimeline.mockResolvedValue([
                    { event: "labeled", label: { name: "stale" }, created_at: age(0) }
                ]);
                await run();
                expect(spies.addLabels).toHaveBeenCalledTimes(75);
                expect(spies.readSnapshot()).toMatchObject({
                    scanComplete: false,
                    scanReason: "OPERATION_LIMIT"
                });
            });

            it("does not treat a missing tracker file as an empty history", async () => {
                const { run, spies, github } = fixture();
                github.rest.repos.getContent.mockRejectedValueOnce({ status: 404 });
                const { core } = await run();
                expect(core.setFailed).toHaveBeenCalled();
                expect(spies.readSnapshot()).toMatchObject({
                    scanComplete: false,
                    scanReason: "PUSH_STATE_UNAVAILABLE"
                });
                expectNoChanges(spies);
            });

            it("does not overwrite a snapshot when its file lookup fails", async () => {
                const { run, spies, github } = fixture();
                github.rest.repos.getContent
                    .mockResolvedValueOnce({ data: { content: encodeJsonContent({}) } })
                    .mockResolvedValueOnce({ data: { content: encodeJsonContent({}) } })
                    .mockRejectedValueOnce({ status: 403, message: "denied" });
                const { core } = await run();
                expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining("snapshot"));
                expect(spies.publish).not.toHaveBeenCalled();
            });

            it("keeps a changed head out of the eligible list", async () => {
                const { run, spies, github, pr } = fixture({ state: tracked(), labeled: true });
                github.rest.pulls.get.mockResolvedValue({
                    data: { ...pr, head: { sha: "new-head" } }
                });
                await run();
                expectNoChanges(spies);
                expect(entry(spies)).toMatchObject({
                    status: "unknown",
                    reason: "PR_CHANGED_OR_UNAVAILABLE",
                    eligibleForClosure: null
                });
            });

            it("recognizes the new warning and waits for verification after grace", async () => {
                const { run, spies, github } = fixture({ labeled: true, warning: null });
                await run();
                const body = spies.createComment.mock.calls[0][0].body;
                github.rest.issues.listComments.mockResolvedValue([
                    { user: { login: "github-actions[bot]" }, body, created_at: age(4) }
                ]);
                spies.publish.mockClear();
                await run();
                expect(spies.createComment).toHaveBeenCalledTimes(1);
                expect(spies.updatePull).not.toHaveBeenCalled();
                expect(entry(spies).action.reason).toBe("AWAITING_VERIFICATION");
            });

            it("reports publication conflicts without replaying PR actions", async () => {
                const { run, spies } = fixture();
                spies.publish.mockRejectedValue({ status: 409, message: "conflict" });
                const { core } = await run();
                expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining("snapshot"));
                expect(spies.addLabels).toHaveBeenCalledTimes(1);
                expect(spies.publish).toHaveBeenCalledTimes(1);
            });
        });

        it("does not count time before the PR opened, even for a pre-tracking PR", async () => {
            const { run, spies, getCommit } = fixture({ created: age(59) });
            await run();
            expect(getCommit).toHaveBeenCalledTimes(1);
            expectNoChanges(spies);
        });

        it("labels at 60 days and checks the same head again before writing", async () => {
            const { run, spies, getCommit } = fixture({ created: age(60) });
            await run();
            expect(getCommit).toHaveBeenCalledTimes(2);
            expect(getCommit).toHaveBeenCalledWith(
                expect.objectContaining({ ref: "historical-head" })
            );
            expect(spies.addLabels).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).not.toHaveBeenCalled();
        });

        it.each([1, 16, 17])("waits for the tracker for a PR opened %i days ago", async days => {
            const { run, spies, getCommit } = fixture({ created: age(days) });
            await run();
            expect(getCommit).not.toHaveBeenCalled();
            expectNoChanges(spies);
        });

        it("defers even an old post-cutoff PR until a push record arrives", async () => {
            jest.setSystemTime(new Date("2027-02-01T00:00:00Z"));
            const { run, spies, getCommit } = fixture({ labeled: true });
            await run();
            expect(getCommit).not.toHaveBeenCalled();
            expectNoChanges(spies);
        });

        it.each([false, true])("skips on a failed lookup (labeled=%s)", async labeled => {
            const { run, spies, getCommit } = fixture({ labeled });
            getCommit.mockRejectedValue(new Error("503"));
            await run();
            expect(getCommit).toHaveBeenCalledTimes(1);
            expectNoChanges(spies);
        });

        it.each([false, true])("skips if the final lookup fails (labeled=%s)", async labeled => {
            const { run, spies, getCommit } = fixture({ labeled });
            getCommit
                .mockResolvedValueOnce(commit(age(90)))
                .mockRejectedValueOnce(new Error("503"));
            await run();
            expect(getCommit).toHaveBeenCalledTimes(2);
            expectNoChanges(spies);
        });

        it.each([{}, { data: {} }, commit("invalid"), commit(null)])(
            "defers incomplete commit data %j",
            async response => {
                const { run, spies, getCommit } = fixture({ labeled: true });
                getCommit.mockResolvedValue(response);
                await run();
                expectNoChanges(spies);
            }
        );

        it.each(["committer", "author"])("removes stale for a recent %s date", async field => {
            const { run, spies, getCommit } = fixture({ labeled: true });
            getCommit.mockResolvedValue({ data: { commit: { [field]: { date: age(1) } } } });
            await run();
            expect(spies.removeLabel).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).not.toHaveBeenCalled();
        });

        it("respects a recent human ready event on an old head", async () => {
            const { run, spies } = fixture();
            spies.listEvents.mockResolvedValue([
                { event: "ready_for_review", actor: { login: "contributor" }, created_at: age(1) }
            ]);
            await run();
            expectNoChanges(spies);
        });

        it.each([undefined, "invalid"])(
            "never closes after grace with only an estimated date (pushedAt=%s)",
            async pushedAt => {
                const { run, spies, getCommit } = fixture({
                    labeled: true,
                    state: { 512: { sha: "historical-head", pushedAt } }
                });
                await run();
                expect(getCommit).toHaveBeenCalledTimes(2);
                expectNoChanges(spies);
            }
        );

        it("warns once but does not close on an estimate after the warning expires", async () => {
            const { run, spies, github } = fixture({ labeled: true, warning: null });
            await run();
            expect(spies.createComment).toHaveBeenCalledTimes(1);
            const { body } = spies.createComment.mock.calls[0][0];
            expect(body).toContain("closure requires verified inactivity");
            github.rest.issues.listComments.mockResolvedValue([
                { user: { login: "github-actions[bot]" }, body, created_at: age(4) }
            ]);
            await run();
            expect(spies.createComment).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).not.toHaveBeenCalled();
        });

        it("honors a verified old push that arrives during confirmation", async () => {
            const { run, spies, github } = fixture({ labeled: true });
            github.rest.repos.getContent
                .mockResolvedValueOnce({ data: { content: encodeJsonContent({}) } })
                .mockResolvedValue({ data: { content: encodeJsonContent(tracked()) } });
            await run();
            expect(spies.updatePull).toHaveBeenCalledTimes(1);
        });

        it("does not close if tracking disappears during the closure notice", async () => {
            const { run, spies, github } = fixture({ labeled: true, state: tracked() });
            spies.createComment.mockImplementationOnce(async () => {
                github.rest.repos.getContent.mockResolvedValue({
                    data: { content: encodeJsonContent({}) }
                });
            });
            await run();
            expect(spies.createComment).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).not.toHaveBeenCalled();
        });

        it.each([2, 3])("checks the warning age before closing (%i days)", async days => {
            const { run, spies } = fixture({ state: tracked(), labeled: true, warning: age(days) });
            await run();
            expect(spies.updatePull).toHaveBeenCalledTimes(days === 3 ? 1 : 0);
        });

        it.each([false, true])(
            "skips if the head changes before the write (labeled=%s)",
            async labeled => {
                const { run, spies, github, pr } = fixture({ labeled });
                github.rest.pulls.get.mockResolvedValue({
                    data: { ...pr, head: { sha: "new-head" } }
                });
                await run();
                expectNoChanges(spies);
            }
        );

        it.each(["sha", "observedBotSha"])(
            "never uses a different recorded %s to close",
            async key => {
                const { run, spies } = fixture({
                    labeled: true,
                    state: { 512: { [key]: "other" } }
                });
                await run();
                expectNoChanges(spies);
            }
        );

        it.each([undefined, "invalid"])("skips an unknown creation date (%s)", async created => {
            const { run, spies, getCommit, pr } = fixture({ labeled: true });
            pr.created_at = created;
            await run();
            expect(getCommit).not.toHaveBeenCalled();
            expectNoChanges(spies);
        });

        it("does not close on a partial record with a timestamp but no SHA", async () => {
            const { run, spies, getCommit } = fixture({
                labeled: true,
                state: { 512: { pushedAt: age(90) } }
            });
            await run();
            expect(getCommit).not.toHaveBeenCalled();
            expectNoChanges(spies);
        });

        it("uses a new tracking record found at confirmation instead of closing", async () => {
            const { run, spies, getCommit, github } = fixture({ labeled: true });
            github.rest.repos.getContent
                .mockResolvedValueOnce({ data: { content: encodeJsonContent({}) } })
                .mockResolvedValue({
                    data: {
                        content: encodeJsonContent({
                            512: { sha: "historical-head", pushedAt: age(1) }
                        })
                    }
                });
            await run();
            expect(getCommit).toHaveBeenCalledTimes(1);
            expectNoChanges(spies);
        });

        it("preserves the label if a recent head cannot be confirmed", async () => {
            const { run, spies, getCommit } = fixture({ labeled: true });
            getCommit.mockResolvedValueOnce(commit(age(1))).mockRejectedValueOnce(new Error("503"));
            await run();
            expect(getCommit).toHaveBeenCalledTimes(2);
            expectNoChanges(spies);
        });

        it("uses the committer date before the author date", async () => {
            const { run, spies, getCommit } = fixture();
            getCommit.mockResolvedValue({
                data: { commit: { committer: { date: age(2) }, author: { date: age(90) } } }
            });
            await run();
            expectNoChanges(spies);
        });

        it("skips an unavailable head without requesting a commit", async () => {
            const { run, spies, getCommit, pr } = fixture({ labeled: true });
            pr.head = null;
            await run();
            expect(getCommit).not.toHaveBeenCalled();
            expectNoChanges(spies);
        });

        it("falls back to the author date when the committer date is unparsable", async () => {
            const { run, spies, getCommit } = fixture({ labeled: true });
            getCommit.mockResolvedValue({
                data: { commit: { committer: { date: "invalid" }, author: { date: age(2) } } }
            });
            await run();
            expect(spies.removeLabel).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).not.toHaveBeenCalled();
        });

        it.each([
            [true, true],
            [true, false],
            [false, true],
            [false, false]
        ])(
            "skips a label change during the ready check (tracked=%s, labeled=%s)",
            async (tracked, labeled) => {
                const state = tracked ? { 512: { sha: "historical-head", pushedAt: age(90) } } : {};
                const { run, spies, github, pr } = fixture({ state, labeled });
                spies.listEvents.mockResolvedValueOnce([]).mockImplementationOnce(async () => {
                    github.rest.pulls.get.mockResolvedValue({
                        data: { ...pr, labels: labeled ? [] : [{ name: "stale" }] }
                    });
                    return [];
                });
                await run();
                expect(spies.listEvents).toHaveBeenCalledTimes(2);
                expectNoChanges(spies);
            }
        );

        it("skips closure when the final PR read fails", async () => {
            const { run, spies, github, pr } = fixture({ labeled: true });
            github.rest.pulls.get
                .mockResolvedValueOnce({ data: pr })
                .mockRejectedValueOnce(new Error("503"));
            await run();
            expect(github.rest.pulls.get).toHaveBeenCalledTimes(2);
            expectNoChanges(spies);
        });

        it.each(["ready", "push", "unavailable"])(
            "rechecks activity after the closure comment (%s)",
            async change => {
                const { run, spies, github, pr } = fixture({ state: tracked(), labeled: true });
                spies.createComment.mockImplementationOnce(async () => {
                    if (change === "ready") {
                        spies.listEvents.mockResolvedValue([
                            {
                                event: "ready_for_review",
                                actor: pr.user,
                                created_at: age(0)
                            }
                        ]);
                    } else if (change === "push") {
                        const state = { 512: { sha: pr.head.sha, pushedAt: age(0) } };
                        github.rest.repos.getContent.mockResolvedValue({
                            data: { content: encodeJsonContent(state) }
                        });
                    } else {
                        spies.listEvents.mockRejectedValue(new Error("503"));
                    }
                });
                await run();
                expect(spies.createComment).toHaveBeenCalledTimes(1);
                expect(spies.updatePull).not.toHaveBeenCalled();
                expect(spies.createComment.mock.calls[0][0].body).not.toMatch(/closed due/i);
            }
        );

        it("does not repeat the grace-period notice when a deferred closure is retried", async () => {
            const { run, spies, github } = fixture({ state: tracked(), labeled: true });
            spies.createComment.mockImplementationOnce(async ({ body }) => {
                const comments = await github.rest.issues.listComments();
                github.rest.issues.listComments.mockResolvedValue([
                    ...comments,
                    { user: { login: "github-actions[bot]" }, body, created_at: age(0) }
                ]);
                spies.listEvents.mockRejectedValueOnce(new Error("503"));
            });
            await run();
            expect(spies.updatePull).not.toHaveBeenCalled();
            await run();
            expect(spies.createComment).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).toHaveBeenCalledTimes(1);
        });

        it("does not close if the label is removed while the closure comment is posted", async () => {
            const { run, spies, github, pr } = fixture({ state: tracked(), labeled: true });
            spies.createComment.mockImplementationOnce(async () => {
                github.rest.pulls.get.mockResolvedValue({ data: { ...pr, labels: [] } });
            });
            await run();
            expect(spies.createComment).toHaveBeenCalledTimes(1);
            expect(spies.updatePull).not.toHaveBeenCalled();
        });

        it("skips closing if the head changes while the confirmation commit lookup is pending", async () => {
            const { run, spies, github, pr } = fixture({ labeled: true });
            const movedHeadPr = { ...pr, head: { sha: "moved-head" } };
            github.rest.pulls.get
                .mockResolvedValueOnce({ data: pr })
                .mockResolvedValueOnce({ data: movedHeadPr });
            await run();
            expect(spies.updatePull).not.toHaveBeenCalled();
        });
    });

    it("still skips closing a stale PR when head SHA is unrecorded and no newer activity exists", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const staleAt = new Date(now - 5 * DAY_MS).toISOString();
        const warningAt = new Date(now - 4 * DAY_MS).toISOString();
        const pr = {
            number: 508,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: oldPush,
            user: { login: "contributor", type: "User" },
            head: { sha: "unrecorded-new-sha" },
            labels: [{ name: "stale" }]
        };
        const state = {
            508: {
                pushedAt: oldPush,
                sha: "old-recorded-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            timelineEventsByPr: {
                508: [{ event: "labeled", label: { name: "stale" }, created_at: staleAt }]
            }
        });
        github.rest.issues.listComments = jest.fn().mockResolvedValue([
            {
                user: { login: "github-actions[bot]" },
                body: FULL_STALE_MESSAGE,
                created_at: warningAt
            }
        ]);

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.removeLabel).not.toHaveBeenCalled();
        expect(spies.updatePull).not.toHaveBeenCalled();
    });

    it("closes the same stale PR after grace when its head SHA is recorded", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 75 * DAY_MS).toISOString();
        const staleAt = new Date(now - 5 * DAY_MS).toISOString();
        const warningAt = new Date(now - 4 * DAY_MS).toISOString();
        const pr = {
            number: 509,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: oldPush,
            user: { login: "contributor", type: "User" },
            head: { sha: "recorded-sha" },
            labels: [{ name: "stale" }]
        };
        const state = {
            509: {
                pushedAt: oldPush,
                sha: "recorded-sha",
                actor: "contributor"
            }
        };
        const { github, spies } = createStaleGithub({
            prs: [pr],
            state,
            timelineEventsByPr: {
                509: [{ event: "labeled", label: { name: "stale" }, created_at: staleAt }]
            }
        });
        github.rest.issues.listComments = jest.fn().mockResolvedValue([
            {
                user: { login: "github-actions[bot]" },
                body: FULL_STALE_MESSAGE,
                created_at: warningAt
            }
        ]);

        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            github,
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
        });

        expect(spies.updatePull).toHaveBeenCalledWith(
            expect.objectContaining({ pull_number: 509, state: "closed" })
        );
    });

    it("defers stale labeling when a post-cutoff PR has no recorded SHA yet and labels the matching-SHA control", async () => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date("2027-01-01T00:00:00Z"));
        try {
            const postCutoffCreated = "2026-10-30T00:00:00Z";
            const untrackedPr = {
                number: 510,
                state: "open",
                draft: false,
                created_at: postCutoffCreated,
                updated_at: postCutoffCreated,
                user: { login: "contributor", type: "User" },
                head: { sha: "untracked-sha" },
                labels: []
            };
            const controlPr = {
                number: 511,
                state: "open",
                draft: false,
                created_at: postCutoffCreated,
                updated_at: postCutoffCreated,
                user: { login: "contributor", type: "User" },
                head: { sha: "recorded-sha" },
                labels: []
            };
            const { github, spies } = createStaleGithub({
                prs: [untrackedPr, controlPr],
                state: {
                    511: {
                        pushedAt: postCutoffCreated,
                        sha: "recorded-sha",
                        actor: "contributor"
                    }
                },
                timelineEventsByPr: {
                    511: [
                        {
                            event: "labeled",
                            label: { name: "stale" },
                            created_at: "2027-01-01T00:00:00Z"
                        }
                    ]
                }
            });

            await runWorkflowScript("stale.yml", "Process stale pull requests", {
                github,
                context: { repo: { owner: "sugarlabs", repo: "musicblocks" } }
            });

            expect(spies.addLabels).toHaveBeenCalledTimes(1);
            expect(spies.addLabels).toHaveBeenCalledWith(
                expect.objectContaining({ issue_number: 511, labels: ["stale"] })
            );
            expect(spies.addLabels).not.toHaveBeenCalledWith(
                expect.objectContaining({ issue_number: 510 })
            );
            expect(spies.updatePull).not.toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });
});

describe("track-pr-push.yml reconciliation regressions", () => {
    const DAY_MS = 86400000;

    it("refreshes pushedAt when transitioning from a bot-only record to a human commit", async () => {
        const now = Date.now();
        const createdAt = new Date(now - 80 * DAY_MS).toISOString();
        const state = {
            601: {
                pushedAt: createdAt,
                sha: null,
                actor: null,
                branch: "fix/test",
                headRepo: "fork/musicblocks",
                observedBotSha: "bot-sha-1"
            }
        };

        const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
        const github = {
            paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
            rest: {
                pulls: {
                    list: jest.fn().mockResolvedValue([
                        {
                            number: 601,
                            state: "open",
                            draft: false,
                            created_at: createdAt,
                            updated_at: createdAt,
                            user: { login: "alice", type: "User" },
                            head: {
                                sha: "human-sha-2",
                                ref: "fix/test",
                                repo: { full_name: "fork/musicblocks" }
                            }
                        }
                    ])
                },
                git: {
                    getRef: jest.fn().mockResolvedValue({ data: { object: { sha: "ref-sha" } } })
                },
                repos: {
                    getContent: jest.fn().mockResolvedValue({
                        data: { content: encodeJsonContent(state), sha: "state-file-sha" }
                    }),
                    getCommit: jest.fn().mockResolvedValue({
                        data: {
                            author: { login: "alice", type: "User" },
                            committer: { login: "alice", type: "User" }
                        }
                    }),
                    createOrUpdateFileContents
                },
                issues: {
                    listEvents: jest.fn().mockResolvedValue([])
                }
            }
        };

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = JSON.parse(
            Buffer.from(createOrUpdateFileContents.mock.calls[0][0].content, "base64").toString(
                "utf8"
            )
        );
        expect(writtenJson["601"].sha).toBe("human-sha-2");
        expect(writtenJson["601"].actor).toBe("alice");
        expect(Date.parse(writtenJson["601"].pushedAt)).toBeGreaterThanOrEqual(now - 5000);
    });

    it("records intervening human commits in a bot-head range while tracking observedBotSha", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 80 * DAY_MS).toISOString();
        const state = {
            602: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "fork/musicblocks"
            }
        };

        const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
        const github = {
            paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
            rest: {
                pulls: {
                    list: jest.fn().mockResolvedValue([
                        {
                            number: 602,
                            state: "open",
                            draft: false,
                            created_at: oldPush,
                            updated_at: oldPush,
                            user: { login: "alice", type: "User" },
                            head: {
                                sha: "bot-sha-3",
                                ref: "fix/test",
                                repo: { full_name: "fork/musicblocks" }
                            }
                        }
                    ]),
                    listCommits: jest.fn().mockResolvedValue([
                        {
                            sha: "human-sha-1",
                            author: { login: "alice", type: "User" },
                            committer: { login: "alice", type: "User" }
                        },
                        {
                            sha: "human-sha-2",
                            author: { login: "alice", type: "User" },
                            committer: { login: "alice", type: "User" }
                        },
                        {
                            sha: "bot-sha-3",
                            author: { login: "helper[bot]", type: "Bot" },
                            committer: { login: "helper[bot]", type: "Bot" }
                        }
                    ])
                },
                git: {
                    getRef: jest.fn().mockResolvedValue({ data: { object: { sha: "ref-sha" } } })
                },
                repos: {
                    getContent: jest.fn().mockResolvedValue({
                        data: { content: encodeJsonContent(state), sha: "state-file-sha" }
                    }),
                    getCommit: jest.fn().mockResolvedValue({
                        data: {
                            author: { login: "helper[bot]", type: "Bot" },
                            committer: { login: "helper[bot]", type: "Bot" }
                        }
                    }),
                    createOrUpdateFileContents
                },
                issues: {
                    listEvents: jest.fn().mockResolvedValue([])
                }
            }
        };

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = JSON.parse(
            Buffer.from(createOrUpdateFileContents.mock.calls[0][0].content, "base64").toString(
                "utf8"
            )
        );
        expect(writtenJson["602"].sha).toBe("human-sha-2");
        expect(writtenJson["602"].actor).toBe("alice");
        expect(writtenJson["602"].observedBotSha).toBe("bot-sha-3");
        expect(Date.parse(writtenJson["602"].pushedAt)).toBeGreaterThanOrEqual(now - 5000);
    });

    it("updates observedBotSha without resetting pushedAt for a verified bot-only range", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 80 * DAY_MS).toISOString();
        const state = {
            603: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "fork/musicblocks"
            }
        };

        const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
        const github = {
            paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
            rest: {
                pulls: {
                    list: jest.fn().mockResolvedValue([
                        {
                            number: 603,
                            state: "open",
                            draft: false,
                            created_at: oldPush,
                            updated_at: oldPush,
                            user: { login: "alice", type: "User" },
                            head: {
                                sha: "bot-sha-2",
                                ref: "fix/test",
                                repo: { full_name: "fork/musicblocks" }
                            }
                        }
                    ]),
                    listCommits: jest.fn().mockResolvedValue([
                        {
                            sha: "human-sha-1",
                            author: { login: "alice", type: "User" },
                            committer: { login: "alice", type: "User" }
                        },
                        {
                            sha: "bot-sha-2",
                            author: { login: "helper[bot]", type: "Bot" },
                            committer: { login: "helper[bot]", type: "Bot" }
                        }
                    ])
                },
                git: {
                    getRef: jest.fn().mockResolvedValue({ data: { object: { sha: "ref-sha" } } })
                },
                repos: {
                    getContent: jest.fn().mockResolvedValue({
                        data: { content: encodeJsonContent(state), sha: "state-file-sha" }
                    }),
                    getCommit: jest.fn().mockResolvedValue({
                        data: {
                            author: { login: "helper[bot]", type: "Bot" },
                            committer: { login: "helper[bot]", type: "Bot" }
                        }
                    }),
                    createOrUpdateFileContents
                },
                issues: {
                    listEvents: jest.fn().mockResolvedValue([])
                }
            }
        };

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = JSON.parse(
            Buffer.from(createOrUpdateFileContents.mock.calls[0][0].content, "base64").toString(
                "utf8"
            )
        );
        expect(writtenJson["603"].sha).toBe("human-sha-1");
        expect(writtenJson["603"].pushedAt).toBe(oldPush);
        expect(writtenJson["603"].observedBotSha).toBe("bot-sha-2");
    });

    it("preserves existing state when commit range inspection fails for a bot head", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 80 * DAY_MS).toISOString();
        const state = {
            604: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "fork/musicblocks"
            }
        };

        const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
        const github = {
            paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
            rest: {
                pulls: {
                    list: jest.fn().mockResolvedValue([
                        {
                            number: 604,
                            state: "open",
                            draft: false,
                            created_at: oldPush,
                            updated_at: oldPush,
                            user: { login: "alice", type: "User" },
                            head: {
                                sha: "bot-sha-2",
                                ref: "fix/test",
                                repo: { full_name: "fork/musicblocks" }
                            }
                        }
                    ]),
                    listCommits: jest.fn().mockRejectedValue(new Error("API failure"))
                },
                git: {
                    getRef: jest.fn().mockResolvedValue({ data: { object: { sha: "ref-sha" } } })
                },
                repos: {
                    getContent: jest.fn().mockResolvedValue({
                        data: { content: encodeJsonContent(state), sha: "state-file-sha" }
                    }),
                    getCommit: jest.fn().mockResolvedValue({
                        data: {
                            author: { login: "helper[bot]", type: "Bot" },
                            committer: { login: "helper[bot]", type: "Bot" }
                        }
                    }),
                    createOrUpdateFileContents
                },
                issues: {
                    listEvents: jest.fn().mockResolvedValue([])
                }
            }
        };

        const { core } = await runWorkflowScript(
            "track-pr-push.yml",
            "Record human push activity",
            {
                github,
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {}
                }
            }
        );

        expect(core.warning).toHaveBeenCalledWith(
            expect.stringContaining("Could not inspect commit range for PR #604")
        );
        expect(createOrUpdateFileContents).not.toHaveBeenCalled();
    });

    function createScheduleTrackGithub({
        pr,
        state,
        commit = {
            author: { login: "alice", type: "User" },
            committer: { login: "alice", type: "User" }
        },
        commits = [],
        events = []
    }) {
        const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
        const listEvents =
            events instanceof Error
                ? jest.fn().mockRejectedValue(events)
                : jest.fn().mockResolvedValue(events);

        return {
            createOrUpdateFileContents,
            listEvents,
            github: {
                paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
                rest: {
                    pulls: {
                        list: jest.fn().mockResolvedValue([pr]),
                        listCommits: jest.fn().mockResolvedValue(commits)
                    },
                    git: {
                        getRef: jest
                            .fn()
                            .mockResolvedValue({ data: { object: { sha: "ref-sha" } } })
                    },
                    repos: {
                        getContent: jest.fn().mockResolvedValue({
                            data: { content: encodeJsonContent(state), sha: "state-file-sha" }
                        }),
                        getCommit:
                            commit instanceof Error
                                ? jest.fn().mockRejectedValue(commit)
                                : jest.fn().mockResolvedValue({ data: commit }),
                        createOrUpdateFileContents
                    },
                    issues: { listEvents }
                }
            }
        };
    }

    function decodeWrittenState(createOrUpdateFileContents) {
        return JSON.parse(
            Buffer.from(createOrUpdateFileContents.mock.calls[0][0].content, "base64").toString(
                "utf8"
            )
        );
    }

    it("tracks auto-rebased head in observedBotSha without resetting pushedAt when human committer is preserved", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const rebaseAt = new Date(now - 2 * 60 * 60 * 1000).toISOString();
        const pr = {
            number: 605,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: rebaseAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "rebased-sha-2",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            },
            labels: []
        };
        const state = {
            605: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents, listEvents } = createScheduleTrackGithub({
            pr,
            state,
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "github-actions[bot]", type: "Bot" },
                    commit_id: "rebased-sha-2",
                    created_at: rebaseAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(listEvents).toHaveBeenCalledTimes(1);
        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["605"].sha).toBe("human-sha-1");
        expect(writtenJson["605"].pushedAt).toBe(oldPush);
        expect(writtenJson["605"].observedBotSha).toBe("rebased-sha-2");

        // Verify stale.yml treats the tracked auto-rebased head as recorded and marks the PR stale.
        const addLabels = jest.fn().mockResolvedValue({});
        const createComment = jest.fn().mockResolvedValue({});
        await runWorkflowScript("stale.yml", "Process stale pull requests", {
            context: { repo: { owner: "sugarlabs", repo: "musicblocks" } },
            github: {
                paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
                rest: {
                    pulls: {
                        list: jest.fn().mockResolvedValue([pr]),
                        get: jest.fn().mockResolvedValue({ data: pr }),
                        update: jest.fn()
                    },
                    repos: {
                        getContent: jest.fn().mockResolvedValue({
                            data: { content: encodeJsonContent(writtenJson) }
                        })
                    },
                    issues: {
                        listEvents: jest.fn().mockResolvedValue([]),
                        listEventsForTimeline: jest.fn().mockResolvedValue([
                            {
                                event: "labeled",
                                label: { name: "stale" },
                                created_at: new Date(now).toISOString()
                            }
                        ]),
                        listComments: jest.fn().mockResolvedValue([]),
                        addLabels,
                        removeLabel: jest.fn(),
                        createComment
                    }
                }
            }
        });
        expect(addLabels).toHaveBeenCalledWith(
            expect.objectContaining({ issue_number: 605, labels: ["stale"] })
        );
    });

    it("refreshes pushedAt when a human force-pushes after a bot auto-rebase", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const rebaseAt = new Date(now - 2 * 60 * 60 * 1000).toISOString();
        const humanPushAt = new Date(now - 30 * 60 * 1000).toISOString();
        const pr = {
            number: 606,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: humanPushAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "human-force-sha-3",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            }
        };
        const state = {
            606: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                observedBotSha: "rebased-sha-2",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "github-actions[bot]", type: "Bot" },
                    commit_id: "rebased-sha-2",
                    created_at: rebaseAt
                },
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "alice", type: "User" },
                    commit_id: "human-force-sha-3",
                    created_at: humanPushAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["606"].sha).toBe("human-force-sha-3");
        expect(writtenJson["606"].actor).toBe("alice");
        expect(Date.parse(writtenJson["606"].pushedAt)).toBeGreaterThanOrEqual(now - 5000);
    });

    it("records intervening human force-pushes that occurred right before a bot auto-rebase", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const humanPushAt = new Date(now - 2 * 60 * 60 * 1000).toISOString();
        const rebaseAt = new Date(now - 60 * 60 * 1000).toISOString();
        const pr = {
            number: 607,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: rebaseAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "rebased-sha-3",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            }
        };
        const state = {
            607: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "alice", type: "User" },
                    commit_id: "human-force-sha-2",
                    created_at: humanPushAt
                },
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "github-actions[bot]", type: "Bot" },
                    commit_id: "rebased-sha-3",
                    created_at: rebaseAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["607"].pushedAt).toBe(humanPushAt);
        expect(writtenJson["607"].actor).toBe("alice");
        expect(writtenJson["607"].sha).toBeNull();
        expect(writtenJson["607"].observedBotSha).toBe("rebased-sha-3");
    });

    it("updates observedBotSha when auto-rebase rewrites a PR whose head is a bot commit", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const rebaseAt = new Date(now - 60 * 60 * 1000).toISOString();
        const pr = {
            number: 608,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: rebaseAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "bot-rebased-sha-2",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            }
        };
        const state = {
            608: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                observedBotSha: "bot-sha-1",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            commit: {
                author: { login: "helper[bot]", type: "Bot" },
                committer: { login: "helper[bot]", type: "Bot" }
            },
            commits: [
                {
                    sha: "human-sha-1-rebased",
                    author: { login: "alice", type: "User" },
                    committer: { login: "alice", type: "User" }
                },
                {
                    sha: "bot-rebased-sha-2",
                    author: { login: "helper[bot]", type: "Bot" },
                    committer: { login: "helper[bot]", type: "Bot" }
                }
            ],
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "github-actions[bot]", type: "Bot" },
                    commit_id: "bot-rebased-sha-2",
                    created_at: rebaseAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["608"].sha).toBe("human-sha-1");
        expect(writtenJson["608"].pushedAt).toBe(oldPush);
        expect(writtenJson["608"].observedBotSha).toBe("bot-rebased-sha-2");
    });

    it("preserves existing state when timeline events fail to load during force-push check", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const updatedAt = new Date(now - 60 * 60 * 1000).toISOString();
        const pr = {
            number: 609,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: updatedAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "rebased-sha-2",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            }
        };
        const state = {
            609: {
                pushedAt: oldPush,
                sha: "human-sha-1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            events: new Error("API failure")
        });

        const { core } = await runWorkflowScript(
            "track-pr-push.yml",
            "Record human push activity",
            {
                github,
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {}
                }
            }
        );

        expect(core.warning).toHaveBeenCalledWith(
            expect.stringContaining("Could not inspect timeline events for PR #609")
        );
        expect(createOrUpdateFileContents).not.toHaveBeenCalled();
    });

    it("uses commit timestamp instead of pr.created_at when initializing missing state for a newer commit", async () => {
        const now = Date.now();
        const createdAt = "2026-11-01T00:00:00.000Z";
        const commitAt = new Date(now - 2 * 60 * 60 * 1000).toISOString();
        const pr = {
            number: 610,
            state: "open",
            draft: false,
            created_at: createdAt,
            updated_at: commitAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "newer-fork-sha",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state: {},
            commit: {
                author: { login: "alice", type: "User" },
                committer: { login: "alice", type: "User" },
                commit: { committer: { date: commitAt } }
            }
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["610"].sha).toBe("newer-fork-sha");
        expect(writtenJson["610"].pushedAt).toBe(commitAt);
    });

    it("skips initializing state when getCommit fails instead of certifying pr.created_at", async () => {
        const createdAt = "2026-11-01T00:00:00.000Z";
        const pr = {
            number: 611,
            state: "open",
            draft: false,
            created_at: createdAt,
            updated_at: createdAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "uninspected-sha",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state: {},
            commit: new Error("Commit API error")
        });

        const { core } = await runWorkflowScript(
            "track-pr-push.yml",
            "Record human push activity",
            {
                github,
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {}
                }
            }
        );

        expect(core.warning).toHaveBeenCalledWith(
            expect.stringContaining("Could not inspect commit uninspected-sha for PR #611")
        );
        expect(createOrUpdateFileContents).not.toHaveBeenCalled();
    });

    it("recovers anchorIdx === -1 when a human force-pushes and a bot adds a trailing commit", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const humanForceAt = new Date(now - 30 * 60 * 1000).toISOString();
        const pr = {
            number: 612,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: humanForceAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "bot-trailing-sha",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            }
        };
        const state = {
            612: {
                pushedAt: oldPush,
                sha: "old-human-sha",
                actor: "alice",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            commit: {
                author: { login: "helper[bot]", type: "Bot" },
                committer: { login: "helper[bot]", type: "Bot" }
            },
            commits: [
                {
                    sha: "rewritten-human-sha",
                    author: { login: "alice", type: "User" },
                    committer: { login: "alice", type: "User" }
                },
                {
                    sha: "bot-trailing-sha",
                    author: { login: "helper[bot]", type: "Bot" },
                    committer: { login: "helper[bot]", type: "Bot" }
                }
            ],
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "alice", type: "User" },
                    commit_id: "rewritten-human-sha",
                    created_at: humanForceAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["612"].pushedAt).toBe(humanForceAt);
        expect(writtenJson["612"].sha).toBe("rewritten-human-sha");
        expect(writtenJson["612"].observedBotSha).toBe("bot-trailing-sha");
    });

    it("does not treat an unverified later head as recorded via an earlier ready_for_review event", async () => {
        const now = Date.now();
        const createdAt = "2026-11-01T00:00:00.000Z";
        const readyAt = new Date(now - 60 * 60 * 1000).toISOString();
        const laterCommitAt = new Date(now - 30 * 60 * 1000).toISOString();
        const pr = {
            number: 613,
            state: "open",
            draft: false,
            created_at: createdAt,
            updated_at: laterCommitAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "conflicting-fork-head-b",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state: {},
            commit: {
                author: { login: "alice", type: "User" },
                committer: { login: "alice", type: "User" },
                commit: { committer: { date: laterCommitAt } }
            },
            events: [
                {
                    event: "ready_for_review",
                    actor: { login: "alice", type: "User" },
                    created_at: readyAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["613"].sha).toBe("conflicting-fork-head-b");
        expect(writtenJson["613"].pushedAt).toBe(laterCommitAt);

        const { github: rejectGithub, createOrUpdateFileContents: rejectWrites } =
            createScheduleTrackGithub({
                pr: { ...pr, number: 617 },
                state: {},
                commit: new Error("Commit API failure"),
                events: [
                    {
                        event: "ready_for_review",
                        actor: { login: "alice", type: "User" },
                        created_at: readyAt
                    }
                ]
            });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: rejectGithub,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(rejectWrites).toHaveBeenCalledTimes(1);
        const writtenReject = decodeWrittenState(rejectWrites);
        expect(writtenReject["617"].pushedAt).toBe(readyAt);
        expect(writtenReject["617"].sha).toBeNull();
    });

    it("does not apply an earlier force-push timestamp to a later human commit when anchorIdx === -1", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const forcePushAt = new Date(now - 3 * 60 * 60 * 1000).toISOString();
        const laterAt = new Date(now - 30 * 60 * 1000).toISOString();
        const pr = {
            number: 614,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: laterAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "bot-d",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            }
        };
        const state = {
            614: {
                pushedAt: oldPush,
                sha: "old-anchor-a",
                actor: "alice",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            commit: {
                author: { login: "helper[bot]", type: "Bot" },
                committer: { login: "helper[bot]", type: "Bot" }
            },
            commits: [
                {
                    sha: "force-pushed-b",
                    author: { login: "alice", type: "User" },
                    committer: { login: "alice", type: "User" }
                },
                {
                    sha: "later-human-c",
                    author: { login: "alice", type: "User" },
                    committer: { login: "alice", type: "User" }
                },
                {
                    sha: "bot-d",
                    author: { login: "helper[bot]", type: "Bot" },
                    committer: { login: "helper[bot]", type: "Bot" }
                }
            ],
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "alice", type: "User" },
                    commit_id: "force-pushed-b",
                    created_at: forcePushAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["614"].sha).toBe("later-human-c");
        expect(writtenJson["614"].observedBotSha).toBe("bot-d");
        expect(Date.parse(writtenJson["614"].pushedAt)).toBeGreaterThanOrEqual(now - 5000);
    });

    it("uses human head_ref_force_pushed event timestamp for untracked bot-headed PRs", async () => {
        const now = Date.now();
        const createdAt = "2026-11-01T00:00:00.000Z";
        const oldCommitDate = "2026-11-02T00:00:00.000Z";
        const forcePushAt = new Date(now - 45 * 60 * 1000).toISOString();
        const laterMetadataAt = new Date(now - 10 * 60 * 1000).toISOString();
        const pr = {
            number: 615,
            state: "open",
            draft: false,
            created_at: createdAt,
            updated_at: laterMetadataAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "bot-head-2",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state: {},
            commit: {
                author: { login: "helper[bot]", type: "Bot" },
                committer: { login: "helper[bot]", type: "Bot" }
            },
            commits: [
                {
                    sha: "older-human-commit",
                    author: { login: "alice", type: "User" },
                    committer: { login: "alice", type: "User" },
                    commit: { committer: { date: oldCommitDate } }
                },
                {
                    sha: "bot-head-2",
                    author: { login: "helper[bot]", type: "Bot" },
                    committer: { login: "helper[bot]", type: "Bot" }
                }
            ],
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "alice", type: "User" },
                    commit_id: "older-human-commit",
                    created_at: forcePushAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["615"].sha).toBe("older-human-commit");
        expect(writtenJson["615"].observedBotSha).toBe("bot-head-2");
        expect(writtenJson["615"].pushedAt).toBe(forcePushAt);
    });

    it("leaves bot head unresolved when truncated commit list omits pr.head.sha", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const pr = {
            number: 616,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: new Date(now).toISOString(),
            user: { login: "alice", type: "User" },
            head: {
                sha: "bot-head-beyond-250",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            }
        };
        const state = {
            616: {
                pushedAt: oldPush,
                sha: "human-anchor-249",
                actor: "alice",
                branch: "fix/test",
                headRepo: "fork/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            commit: {
                author: { login: "helper[bot]", type: "Bot" },
                committer: { login: "helper[bot]", type: "Bot" }
            },
            commits: [
                {
                    sha: "human-anchor-249",
                    author: { login: "alice", type: "User" },
                    committer: { login: "alice", type: "User" }
                },
                {
                    sha: "bot-250",
                    author: { login: "helper[bot]", type: "Bot" },
                    committer: { login: "helper[bot]", type: "Bot" }
                }
            ],
            events: []
        });

        const { core } = await runWorkflowScript(
            "track-pr-push.yml",
            "Record human push activity",
            {
                github,
                context: {
                    eventName: "schedule",
                    repo: { owner: "sugarlabs", repo: "musicblocks" },
                    payload: {}
                }
            }
        );

        expect(core.info).toHaveBeenCalledWith(
            expect.stringContaining("does not cover head bot-head-beyond-250")
        );
        expect(createOrUpdateFileContents).not.toHaveBeenCalled();
    });

    it("records a new CI workflow_run when a branch bounces back to a previously recorded SHA while ignoring re-runs", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const bounceRunAt = new Date(now - 5 * 60 * 1000).toISOString();
        const pr = {
            number: 618,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: bounceRunAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "sha-h1",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            }
        };
        const state = {
            618: {
                pushedAt: oldPush,
                sha: "sha-h1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "fork/musicblocks",
                workflowRunId: 100
            }
        };

        const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
        const makeWorkflowRunGithub = (events = []) => ({
            paginate: jest.fn().mockImplementation(async (method, params) => method(params)),
            rest: {
                pulls: { get: jest.fn().mockResolvedValue({ data: pr }) },
                git: { getRef: jest.fn().mockResolvedValue({ data: { object: { sha: "ref" } } }) },
                repos: {
                    getContent: jest.fn().mockResolvedValue({
                        data: { content: encodeJsonContent(state), sha: "state-file-sha" }
                    }),
                    createOrUpdateFileContents
                },
                issues: { listEvents: jest.fn().mockResolvedValue(events) }
            }
        });

        // Re-run of the old run (run_attempt: 2) on unchanged SHA is ignored.
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: makeWorkflowRunGithub(),
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 205,
                        run_attempt: 2,
                        event: "pull_request",
                        head_sha: "sha-h1",
                        created_at: bounceRunAt,
                        pull_requests: [{ number: 618 }]
                    }
                }
            }
        });
        expect(createOrUpdateFileContents).not.toHaveBeenCalled();

        // Unchanged-head reopen (reopened event, no force-push back to sha-h1) is ignored.
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: makeWorkflowRunGithub([
                {
                    event: "reopened",
                    actor: { login: "alice", type: "User" },
                    created_at: bounceRunAt
                }
            ]),
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 207,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-h1",
                        created_at: bounceRunAt,
                        pull_requests: [{ number: 618 }]
                    }
                }
            }
        });
        expect(createOrUpdateFileContents).not.toHaveBeenCalled();

        // Fresh CI run (run_attempt: 1, new id) after bouncing H1 -> H2 -> H1 updates pushedAt.
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: makeWorkflowRunGithub([
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "alice", type: "User" },
                    commit_id: "sha-h1",
                    created_at: bounceRunAt
                }
            ]),
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 206,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-h1",
                        created_at: bounceRunAt,
                        pull_requests: [{ number: 618 }]
                    }
                }
            }
        });
        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["618"].pushedAt).toBe(bounceRunAt);
        expect(writtenJson["618"].workflowRunId).toBe(206);
    });

    it("handles fast-forward H->B->H returns, ignores later reopens on earlier runs, and retries failed timeline verification", async () => {
        const now = Date.now();
        const oldPush = new Date(now - 65 * DAY_MS).toISOString();
        const earlierForcePushAt = new Date(now - 15 * 60 * 1000).toISOString();
        const pushAt = new Date(now - 10 * 60 * 1000).toISOString();
        const midForcePushAt = new Date(now - 5 * 60 * 1000).toISOString();
        const laterReopenAt = new Date(now - 2 * 60 * 1000).toISOString();
        const pr = {
            number: 619,
            state: "open",
            draft: false,
            created_at: oldPush,
            updated_at: laterReopenAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "sha-h1",
                ref: "fix/test",
                repo: { full_name: "fork/musicblocks" }
            },
            labels: []
        };
        const baseState = {
            619: {
                pushedAt: oldPush,
                sha: "sha-h1",
                actor: "alice",
                branch: "fix/test",
                headRepo: "fork/musicblocks",
                workflowRunId: 100
            }
        };

        const makeMock = (stateObj, eventsResult, isReject = false) => {
            const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
            const listEvents = isReject
                ? jest.fn().mockRejectedValue(new Error("API 503"))
                : jest.fn().mockResolvedValue(eventsResult);
            return {
                createOrUpdateFileContents,
                github: {
                    paginate: jest
                        .fn()
                        .mockImplementation(async (method, params) => method(params)),
                    rest: {
                        pulls: {
                            get: jest.fn().mockResolvedValue({ data: pr }),
                            list: jest.fn().mockResolvedValue([pr])
                        },
                        git: {
                            getRef: jest
                                .fn()
                                .mockResolvedValue({ data: { object: { sha: "ref" } } })
                        },
                        repos: {
                            getContent: jest.fn().mockResolvedValue({
                                data: { content: encodeJsonContent(stateObj), sha: "state-sha" }
                            }),
                            createOrUpdateFileContents
                        },
                        issues: { listEvents }
                    }
                }
            };
        };

        // 1) Fast-forward return H -> B -> H (force-push targets ancestor sha-b) + later reopen after run.
        const ffMock = makeMock(baseState, [
            {
                event: "head_ref_force_pushed",
                actor: { login: "alice", type: "User" },
                commit_id: "sha-b",
                created_at: pushAt
            },
            {
                event: "reopened",
                actor: { login: "alice", type: "User" },
                created_at: laterReopenAt
            }
        ]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: ffMock.github,
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 208,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-h1",
                        created_at: pushAt,
                        pull_requests: [{ number: 619 }]
                    }
                }
            }
        });
        expect(ffMock.createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const ffState = decodeWrittenState(ffMock.createOrUpdateFileContents);
        expect(ffState["619"].pushedAt).toBe(pushAt);
        expect(ffState["619"].workflowRunId).toBe(208);

        // 2) Later reopen-only run at laterReopenAt is still excluded even with a force-push
        //    newer than ffState.pushedAt but earlier than the reopen.
        const reopenMock = makeMock(ffState, [
            {
                event: "head_ref_force_pushed",
                actor: { login: "alice", type: "User" },
                commit_id: "sha-b",
                created_at: midForcePushAt
            },
            {
                event: "reopened",
                actor: { login: "alice", type: "User" },
                created_at: laterReopenAt
            }
        ]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: reopenMock.github,
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 209,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-h1",
                        created_at: laterReopenAt,
                        pull_requests: [{ number: 619 }]
                    }
                }
            }
        });
        expect(reopenMock.createOrUpdateFileContents).not.toHaveBeenCalled();

        // 3) Transient listEvents failure queues pending retry without advancing pushedAt,
        //    and subsequent schedule retry resolves push vs reopen cleanly.
        const failMock = makeMock(baseState, null, true);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: failMock.github,
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 211,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-h1",
                        created_at: pushAt,
                        pull_requests: [{ number: 619 }]
                    }
                }
            }
        });
        const pendingState = decodeWrittenState(failMock.createOrUpdateFileContents);
        expect(pendingState["619"].pushedAt).toBe(oldPush);
        expect(pendingState["619"].pendingVerifySha).toBe("sha-h1");
        expect(pendingState["619"].pendingVerifyRunId).toBe(211);

        const retryReopenMock = makeMock(pendingState, [
            {
                event: "head_ref_force_pushed",
                actor: { login: "alice", type: "User" },
                commit_id: "sha-b",
                created_at: earlierForcePushAt
            },
            {
                event: "reopened",
                actor: { login: "alice", type: "User" },
                created_at: pushAt
            }
        ]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: retryReopenMock.github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });
        const clearedState = decodeWrittenState(retryReopenMock.createOrUpdateFileContents);
        expect(clearedState["619"].pushedAt).toBe(oldPush);
        expect(clearedState["619"].pendingVerifySha).toBeUndefined();
        expect(clearedState["619"].pendingVerifyAt).toBeUndefined();
        expect(clearedState["619"].pendingVerifyRunId).toBeUndefined();

        const retryPushMock = makeMock(pendingState, [
            {
                event: "head_ref_force_pushed",
                actor: { login: "alice", type: "User" },
                commit_id: "sha-b",
                created_at: pushAt
            }
        ]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: retryPushMock.github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });
        const resolvedState = decodeWrittenState(retryPushMock.createOrUpdateFileContents);
        expect(resolvedState["619"].pushedAt).toBe(pushAt);
        expect(resolvedState["619"].workflowRunId).toBe(211);
        expect(resolvedState["619"].pendingVerifySha).toBeUndefined();
        expect(resolvedState["619"].pendingVerifyAt).toBeUndefined();
        expect(resolvedState["619"].pendingVerifyRunId).toBeUndefined();
    });

    it("ignores historical bot force-push events older than existing pushedAt when recovering a head SHA", async () => {
        const now = Date.now();
        const created = new Date(now - 65 * DAY_MS).toISOString();
        const historicalBotAt = new Date(now - 30 * DAY_MS).toISOString();
        const laterHumanAt = new Date(now - 5 * DAY_MS).toISOString();
        const restoredAt = new Date(now - 60 * 1000).toISOString();

        const pr = {
            number: 620,
            state: "open",
            draft: false,
            created_at: created,
            updated_at: restoredAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "sha-reused-bot",
                ref: "fix/test",
                repo: { full_name: "sugarlabs/musicblocks" }
            },
            labels: []
        };
        const state = {
            620: {
                pushedAt: laterHumanAt,
                sha: "sha-human-2",
                actor: "alice",
                branch: "fix/test",
                headRepo: "sugarlabs/musicblocks"
            }
        };

        const { github, createOrUpdateFileContents } = createScheduleTrackGithub({
            pr,
            state,
            commit: {
                author: { login: "alice", type: "User" },
                committer: { login: "alice", type: "User" },
                commit: { committer: { date: restoredAt } }
            },
            events: [
                {
                    event: "head_ref_force_pushed",
                    actor: { login: "github-actions[bot]", type: "Bot" },
                    commit_id: "sha-reused-bot",
                    created_at: historicalBotAt
                }
            ]
        });

        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github,
            context: {
                eventName: "schedule",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {}
            }
        });

        expect(createOrUpdateFileContents).toHaveBeenCalledTimes(1);
        const writtenJson = decodeWrittenState(createOrUpdateFileContents);
        expect(writtenJson["620"].sha).toBe("sha-reused-bot");
        expect(writtenJson["620"].actor).toBe("alice");
        expect(writtenJson["620"].observedBotSha).toBeUndefined();
        expect(Date.parse(writtenJson["620"].pushedAt)).toBeGreaterThan(Date.parse(laterHumanAt));
    });

    it("ignores reopen and re-run workflow_run events on a bot-only observedBotSha record", async () => {
        const now = Date.now();
        const oldHumanAt = new Date(now - 20 * DAY_MS).toISOString();
        const withinFiveMinAt = new Date(now - 20 * DAY_MS + 2 * 60 * 1000).toISOString();
        const reopenAt = new Date(now - 60 * 1000).toISOString();
        const pr = {
            number: 621,
            state: "open",
            draft: false,
            created_at: oldHumanAt,
            updated_at: reopenAt,
            user: { login: "alice", type: "User" },
            head: {
                sha: "sha-bot-1",
                ref: "fix/bot-head",
                repo: { full_name: "fork/musicblocks" }
            },
            labels: []
        };
        const botState = {
            621: {
                pushedAt: oldHumanAt,
                sha: null,
                observedBotSha: "sha-bot-1",
                actor: "alice",
                branch: "fix/bot-head",
                headRepo: "fork/musicblocks",
                workflowRunId: null
            }
        };

        const makeMock = events => {
            const createOrUpdateFileContents = jest.fn().mockResolvedValue({});
            const listEvents = jest.fn().mockResolvedValue(events);
            return {
                createOrUpdateFileContents,
                listEvents,
                github: {
                    paginate: jest
                        .fn()
                        .mockImplementation(async (method, params) => method(params)),
                    rest: {
                        pulls: {
                            get: jest.fn().mockResolvedValue({ data: pr }),
                            list: jest.fn().mockResolvedValue([pr])
                        },
                        git: {
                            getRef: jest
                                .fn()
                                .mockResolvedValue({ data: { object: { sha: "ref" } } })
                        },
                        repos: {
                            getContent: jest.fn().mockResolvedValue({
                                data: { content: encodeJsonContent(botState), sha: "state-sha" }
                            }),
                            createOrUpdateFileContents
                        },
                        issues: { listEvents }
                    }
                }
            };
        };

        // 1) Reopen without a new push must not promote observedBotSha to a fresh human push.
        const reopenMock = makeMock([
            {
                event: "reopened",
                actor: { login: "alice", type: "User" },
                created_at: reopenAt
            }
        ]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: reopenMock.github,
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 301,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-bot-1",
                        created_at: reopenAt,
                        pull_requests: [{ number: 621 }]
                    }
                }
            }
        });
        expect(reopenMock.createOrUpdateFileContents).not.toHaveBeenCalled();

        // 2) CI completion within 5 minutes of pushedAt on a bot-only record must not promote it.
        const quickRunMock = makeMock([]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: quickRunMock.github,
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 302,
                        run_attempt: 1,
                        event: "pull_request",
                        head_sha: "sha-bot-1",
                        created_at: withinFiveMinAt,
                        pull_requests: [{ number: 621 }]
                    }
                }
            }
        });
        expect(quickRunMock.createOrUpdateFileContents).not.toHaveBeenCalled();

        // 3) Re-run (run_attempt > 1) on a bot-only record is skipped without even checking events.
        const rerunMock = makeMock([]);
        await runWorkflowScript("track-pr-push.yml", "Record human push activity", {
            github: rerunMock.github,
            context: {
                eventName: "workflow_run",
                actor: "alice",
                repo: { owner: "sugarlabs", repo: "musicblocks" },
                payload: {
                    sender: { login: "alice", type: "User" },
                    workflow_run: {
                        id: 303,
                        run_attempt: 2,
                        event: "pull_request",
                        head_sha: "sha-bot-1",
                        created_at: reopenAt,
                        pull_requests: [{ number: 621 }]
                    }
                }
            }
        });
        expect(rerunMock.listEvents).not.toHaveBeenCalled();
        expect(rerunMock.createOrUpdateFileContents).not.toHaveBeenCalled();
    });
});
