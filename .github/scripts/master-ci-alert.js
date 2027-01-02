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

const ALERT_MARKER = "<!-- master-ci-alert:v1 -->";
const LATEST_RUN_AT_PREFIX = "<!-- master-ci-alert:latest-run-at:";
const TRUSTED_BOT_AUTHOR = "github-actions[bot]";
const ISSUE_TITLE = "[CI] Master branch CI failure";
const MAX_SUSPECT_COMMITS = 10;
const FAILED_CONCLUSIONS = new Set(["failure", "timed_out", "action_required"]);

/**
 * Parses an ISO timestamp into epoch milliseconds, returning null if invalid.
 *
 * @param {string} value - ISO-8601 date string.
 * @returns {number|null} Timestamp in milliseconds or null.
 */
function parseTimestamp(value) {
    if (typeof value !== "string" || value.trim().length === 0) {
        return null;
    }
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
}

/**
 * Formats the hidden marker for a specific workflow run ID.
 *
 * @param {number|string} runId - GitHub Actions workflow run ID.
 * @returns {string} HTML comment marker.
 */
function runMarker(runId) {
    return `<!-- run:${String(runId)} -->`;
}

/**
 * Formats the hidden marker storing the latest observed run timestamp.
 *
 * @param {string} isoTimestamp - ISO-8601 run creation timestamp.
 * @returns {string} HTML comment marker.
 */
function latestRunAtMarker(isoTimestamp) {
    return `${LATEST_RUN_AT_PREFIX}${isoTimestamp} -->`;
}

/**
 * Checks whether an issue or comment was authored by the trusted GitHub Actions bot.
 * Prevents untrusted users from spoofing hidden markers to hijack alerts or suppress updates.
 *
 * @param {Object} item - GitHub issue or comment object.
 * @returns {boolean} True if authored by `github-actions[bot]`.
 */
function isTrustedBotAuthor(item) {
    return Boolean(item && item.user && item.user.login === TRUSTED_BOT_AUTHOR);
}

/**
 * Extracts the latest recorded run timestamp from a trusted issue body and trusted comments.
 *
 * @param {string} body - Issue body markdown from the trusted alert issue.
 * @param {Array<Object>} [comments] - Comments on the alert issue.
 * @returns {number|null} Latest timestamp in milliseconds or null.
 */
function extractLatestRecordedRunAt(body, comments = []) {
    const pattern = /<!--\s*master-ci-alert:latest-run-at:([^>\s]+)\s*-->/g;
    let latest = null;
    const trustedComments = Array.isArray(comments) ? comments.filter(isTrustedBotAuthor) : [];
    const sources = [body || "", ...trustedComments.map(c => c.body || "")];
    for (const text of sources) {
        let match;
        while ((match = pattern.exec(text)) !== null) {
            const parsed = parseTimestamp(match[1]);
            if (parsed !== null && (latest === null || parsed > latest)) {
                latest = parsed;
            }
        }
    }
    return latest;
}

/**
 * Checks whether a workflow run ID was already recorded on the trusted issue body or trusted comments.
 *
 * @param {number|string} runId - Workflow run ID.
 * @param {string} body - Issue body markdown from the trusted alert issue.
 * @param {Array<Object>} [comments] - Issue comments.
 * @returns {boolean} True if already recorded by the bot.
 */
function hasRecordedRun(runId, body, comments = []) {
    const marker = runMarker(runId);
    if (typeof body === "string" && body.includes(marker)) {
        return true;
    }
    return (
        Array.isArray(comments) &&
        comments.some(
            c => isTrustedBotAuthor(c) && typeof c.body === "string" && c.body.includes(marker)
        )
    );
}

/**
 * Selects failing jobs and their failed steps from workflow run jobs.
 *
 * @param {Array<Object>} jobs - GitHub Actions job objects.
 * @returns {Array<{name: string, conclusion: string, htmlUrl: string, failedSteps: string[]}>}
 */
function selectFailedJobs(jobs) {
    if (!Array.isArray(jobs)) {
        return [];
    }
    return jobs
        .filter(job => job && FAILED_CONCLUSIONS.has(job.conclusion))
        .map(job => {
            const failedSteps = Array.isArray(job.steps)
                ? job.steps
                      .filter(step => step && FAILED_CONCLUSIONS.has(step.conclusion))
                      .map(step => step.name)
                      .filter(Boolean)
                : [];
            return {
                name: job.name || "Unnamed job",
                conclusion: job.conclusion,
                htmlUrl: job.html_url || "",
                failedSteps
            };
        });
}

/**
 * Truncates and flattens a commit headline for safe inline markdown display.
 *
 * @param {string} message - Full git commit message.
 * @returns {string} Single-line safe summary.
 */
function summarizeCommitMessage(message) {
    const firstLine = String(message || "")
        .split(/\r?\n/)[0]
        .replace(/`/g, "'")
        .replace(/</g, "&lt;")
        .trim();
    if (!firstLine) {
        return "(no commit message)";
    }
    return firstLine.length > 90 ? `${firstLine.slice(0, 87)}...` : firstLine;
}

/**
 * Formats failed jobs into markdown bullet lines.
 *
 * @param {Array<{name: string, conclusion: string, htmlUrl: string, failedSteps: string[]}>} failedJobs
 * @returns {string[]} Formatted bullet lines.
 */
function formatFailedJobs(failedJobs) {
    if (!failedJobs.length) {
        return ["- _(No individual failed job metadata reported; inspect the run link above.)_"];
    }
    return failedJobs.map(job => {
        const safeName = String(job.name || "Unnamed job").replace(/</g, "&lt;");
        const label = job.htmlUrl ? `[${safeName}](${job.htmlUrl})` : safeName;
        const safeSteps = (job.failedSteps || []).map(step => String(step).replace(/</g, "&lt;"));
        const steps = safeSteps.length ? ` — step(s): \`${safeSteps.join("`, `")}\`` : "";
        return `- **${label}** (\`${job.conclusion}\`)${steps}`;
    });
}

/**
 * Formats suspect commits and linked PR numbers into markdown bullet lines.
 *
 * @param {Array<Object>} suspects - Suspect commit metadata objects.
 * @param {number} [totalCount] - Total commits since last green run before truncation.
 * @returns {string[]} Formatted bullet lines.
 */
function formatSuspectCommits(suspects, totalCount = suspects.length) {
    if (!suspects || !suspects.length) {
        return [
            "- _(Could not isolate commits since the last green run on `master`; inspect the failing commit directly.)_"
        ];
    }
    const lines = [];
    if (totalCount > suspects.length) {
        lines.push(
            `- _Showing the latest ${suspects.length} of ${totalCount} commit(s) since the last green \`master\` run:_`
        );
    }
    for (const commit of suspects) {
        const shortSha = (commit.sha || "").slice(0, 7) || "unknown";
        const prs =
            Array.isArray(commit.prs) && commit.prs.length
                ? ` (${commit.prs.map(n => `#${n}`).join(", ")})`
                : "";
        const author = commit.author ? ` — @${commit.author}` : "";
        const shaLink = commit.htmlUrl ? `[\`${shortSha}\`](${commit.htmlUrl})` : `\`${shortSha}\``;
        lines.push(`- ${shaLink} ${summarizeCommitMessage(commit.message)}${prs}${author}`);
    }
    return lines;
}

/**
 * Builds the markdown body for a newly opened master CI regression alert issue.
 *
 * @param {Object} params - Alert metadata.
 * @returns {string} Formatted issue body.
 */
function buildAlertBody({ workflowRun, failedJobs, lastGreenRun, suspects, totalSuspectCount }) {
    const headSha = workflowRun.head_sha || "";
    const shortSha = headSha.slice(0, 7) || "unknown";
    const runRef = workflowRun.html_url
        ? `[Run #${workflowRun.run_number || workflowRun.id}](${workflowRun.html_url})`
        : `Run #${workflowRun.run_number || workflowRun.id}`;

    const lastGreenLine = lastGreenRun
        ? `- **Last green \`master\` run:** ${
              lastGreenRun.html_url
                  ? `[Run #${lastGreenRun.run_number || lastGreenRun.id}](${lastGreenRun.html_url})`
                  : `Run #${lastGreenRun.run_number || lastGreenRun.id}`
          } (\`${(lastGreenRun.head_sha || "").slice(0, 7)}\`)`
        : "- **Last green `master` run:** _Not found in recent workflow history_";

    const sections = [
        ALERT_MARKER,
        runMarker(workflowRun.id),
        workflowRun.created_at ? latestRunAtMarker(workflowRun.created_at) : "",
        "",
        `The \`CI\` workflow failed on \`master\` at commit \`${shortSha}\`.`,
        "",
        "### Run Summary",
        `- **Failing run:** ${runRef}`,
        `- **Commit:** \`${headSha || "unknown"}\``,
        lastGreenLine,
        "",
        "### Failed Jobs",
        ...formatFailedJobs(failedJobs),
        "",
        "### Suspect Commits Since Last Green Run",
        ...formatSuspectCommits(suspects, totalSuspectCount),
        "",
        "---",
        "_This issue is automatically updated on subsequent `master` failures and closed once `CI` passes on `master`._"
    ];

    return sections.filter(line => line !== undefined && line !== null).join("\n");
}

/**
 * Builds a follow-up comment when another `master` commit fails while an alert is open.
 *
 * @param {Object} params - Update metadata.
 * @returns {string} Formatted markdown comment.
 */
function buildUpdateComment({ workflowRun, failedJobs, suspects, totalSuspectCount }) {
    const shortSha = (workflowRun.head_sha || "").slice(0, 7) || "unknown";
    const runRef = workflowRun.html_url
        ? `[Run #${workflowRun.run_number || workflowRun.id}](${workflowRun.html_url})`
        : `Run #${workflowRun.run_number || workflowRun.id}`;

    const lines = [
        runMarker(workflowRun.id),
        workflowRun.created_at ? latestRunAtMarker(workflowRun.created_at) : "",
        `Still failing on \`master\` at \`${shortSha}\` (${runRef}).`,
        "",
        "**Failed jobs:**",
        ...formatFailedJobs(failedJobs)
    ];

    if (Array.isArray(suspects)) {
        lines.push(
            "",
            "**Suspect commits since last green run:**",
            ...formatSuspectCommits(suspects, totalSuspectCount)
        );
    }

    return lines.filter(Boolean).join("\n");
}

/**
 * Builds the recovery comment posted before closing the alert issue on green `master`.
 *
 * @param {Object} workflowRun - Passing GitHub Actions workflow_run payload.
 * @returns {string} Formatted recovery markdown.
 */
function buildRecoveryComment(workflowRun) {
    const shortSha = (workflowRun.head_sha || "").slice(0, 7) || "unknown";
    const runRef = workflowRun.html_url
        ? `[Run #${workflowRun.run_number || workflowRun.id}](${workflowRun.html_url})`
        : `Run #${workflowRun.run_number || workflowRun.id}`;

    return [
        runMarker(workflowRun.id),
        `Recovered: \`CI\` passed on \`master\` at \`${shortSha}\` (${runRef}). Closing this alert.`
    ].join("\n");
}

/**
 * Finds an open master CI regression alert issue authored by `github-actions[bot]`
 * using the hidden HTML marker.
 *
 * @param {Object} github - GitHub REST client.
 * @param {string} owner - Repository owner.
 * @param {string} repo - Repository name.
 * @returns {Promise<Object|null>} Open alert issue or null.
 */
async function findOpenAlertIssue(github, owner, repo) {
    for (let page = 1; page <= 15; page++) {
        const { data: issues } = await github.rest.issues.listForRepo({
            owner,
            repo,
            state: "open",
            creator: TRUSTED_BOT_AUTHOR,
            per_page: 100,
            page
        });
        if (!Array.isArray(issues) || issues.length === 0) {
            return null;
        }
        const match = issues.find(
            issue =>
                isTrustedBotAuthor(issue) &&
                !issue.pull_request &&
                typeof issue.body === "string" &&
                issue.body.includes(ALERT_MARKER)
        );
        if (match) {
            return match;
        }
        if (issues.length < 100) {
            return null;
        }
    }
    return null;
}

/**
 * Lists all comments on an alert issue using `github.paginate` so long red streaks
 * past 100 comments never miss the newest markers.
 *
 * @param {Object} github - GitHub REST client (`actions/github-script`).
 * @param {string} owner - Repository owner.
 * @param {string} repo - Repository name.
 * @param {number} issueNumber - Target issue number.
 * @returns {Promise<Array<Object>>} All issue comments in order.
 */
async function listAllIssueComments(github, owner, repo, issueNumber) {
    if (typeof github.paginate === "function") {
        const comments = await github.paginate(github.rest.issues.listComments, {
            owner,
            repo,
            issue_number: issueNumber,
            per_page: 100
        });
        return Array.isArray(comments) ? comments : [];
    }
    const { data: comments } = await github.rest.issues.listComments({
        owner,
        repo,
        issue_number: issueNumber,
        per_page: 100
    });
    return Array.isArray(comments) ? comments : [];
}

/**
 * Returns true if a listed workflow run belongs to a base-repository `push` on `master`
 * (rejecting fork PR runs whose head branch happens to be named `master`).
 *
 * @param {Object} run - GitHub Actions workflow run object.
 * @param {string} owner - Base repository owner.
 * @param {string} repo - Base repository name.
 * @returns {boolean} True when eligible as a base `master` push run.
 */
function isBaseMasterPushRun(run, owner, repo) {
    if (!run) {
        return false;
    }
    if (run.head_branch && run.head_branch !== "master") {
        return false;
    }
    if (run.event && run.event !== "push") {
        return false;
    }
    if (run.head_repository === null) {
        return false;
    }
    if (run.head_repository && run.head_repository.full_name !== `${owner}/${repo}`) {
        return false;
    }
    return true;
}

/**
 * Finds the most recent completed `push` run on base `master` matching a given conclusion
 * strictly before the reference run. Filters by `event: "push"` and `status: conclusion` so
 * cancelled/failed runs cannot push older passing runs past page boundaries.
 *
 * @param {Object} params - Search arguments.
 * @returns {Promise<Object|null>} Matching run or null.
 */
async function findLatestRunBefore({
    github,
    owner,
    repo,
    workflowId,
    beforeCreatedAt,
    conclusion
}) {
    if (!workflowId) {
        return null;
    }
    const refMs = parseTimestamp(beforeCreatedAt);
    const perPage = 30;

    for (let page = 1; page <= 5; page++) {
        const { data } = await github.rest.actions.listWorkflowRuns({
            owner,
            repo,
            workflow_id: workflowId,
            branch: "master",
            event: "push",
            status: conclusion,
            per_page: perPage,
            page
        });
        const runs = Array.isArray(data && data.workflow_runs) ? data.workflow_runs : [];
        const match = runs.find(run => {
            if (!isBaseMasterPushRun(run, owner, repo) || run.conclusion !== conclusion) {
                return false;
            }
            if (refMs === null) {
                return true;
            }
            const runMs = parseTimestamp(run.created_at);
            return runMs !== null && runMs < refMs;
        });
        if (match) {
            return match;
        }
        if (runs.length < perPage) {
            return null;
        }
    }
    return null;
}

/**
 * Checks whether a newer completed green `push` run already exists on base `master` after a failing run.
 *
 * @param {Object} params - Search arguments.
 * @returns {Promise<boolean>} True if a newer green run already superseded the failure.
 */
async function hasNewerGreenRun({ github, owner, repo, workflowId, afterCreatedAt }) {
    if (!workflowId) {
        return false;
    }
    const refMs = parseTimestamp(afterCreatedAt);
    if (refMs === null) {
        return false;
    }
    const { data } = await github.rest.actions.listWorkflowRuns({
        owner,
        repo,
        workflow_id: workflowId,
        branch: "master",
        event: "push",
        status: "success",
        per_page: 20
    });
    const runs = Array.isArray(data && data.workflow_runs) ? data.workflow_runs : [];
    return runs.some(run => {
        if (!isBaseMasterPushRun(run, owner, repo) || run.conclusion !== "success") {
            return false;
        }
        const runMs = parseTimestamp(run.created_at);
        return runMs !== null && runMs > refMs;
    });
}

/**
 * Collects suspect commits between `lastGreenSha` and `headSha` along with associated PR numbers.
 *
 * @param {Object} params - Lookup parameters.
 * @returns {Promise<{suspects: Array<Object>, totalSuspectCount: number}>}
 */
async function collectSuspectCommits({ github, owner, repo, lastGreenSha, headSha, core }) {
    if (!lastGreenSha || !headSha || lastGreenSha === headSha) {
        return { suspects: [], totalSuspectCount: 0 };
    }
    let commits = [];
    let totalSuspectCount = 0;
    try {
        const { data } = await github.rest.repos.compareCommitsWithBasehead({
            owner,
            repo,
            basehead: `${lastGreenSha}...${headSha}`
        });
        commits = Array.isArray(data && data.commits) ? data.commits : [];
        totalSuspectCount = Number.isFinite(data && data.total_commits)
            ? data.total_commits
            : commits.length;
    } catch (err) {
        if (core && core.warning) {
            core.warning(`Could not compare ${lastGreenSha}..${headSha}: ${err.message}`);
        }
        return { suspects: [], totalSuspectCount: 0 };
    }

    const recent = commits.slice(-MAX_SUSPECT_COMMITS);
    const suspects = [];

    for (const c of recent) {
        let prs = [];
        try {
            const { data: prData } = await github.rest.repos.listPullRequestsAssociatedWithCommit({
                owner,
                repo,
                commit_sha: c.sha
            });
            if (Array.isArray(prData)) {
                prs = prData.filter(pr => pr && Number.isFinite(pr.number)).map(pr => pr.number);
            }
        } catch (err) {
            if (core && core.warning) {
                core.warning(`Could not look up PR for commit ${c.sha}: ${err.message}`);
            }
        }
        suspects.push({
            sha: c.sha,
            htmlUrl: c.html_url || "",
            message: c.commit ? c.commit.message : "",
            author:
                (c.author && c.author.login) ||
                (c.commit && c.commit.author && c.commit.author.name) ||
                "",
            prs
        });
    }

    return { suspects, totalSuspectCount };
}

/**
 * Main entrypoint executed by `.github/workflows/master-ci-alert.yml`.
 *
 * @param {Object} params - `{ github, context, core }` from `actions/github-script`.
 * @returns {Promise<{action: string}>} Outcome summary for observability and testing.
 */
async function handleMasterCiRun({ github, context, core }) {
    const workflowRun = context && context.payload ? context.payload.workflow_run : null;
    if (!workflowRun) {
        return { action: "ignored-no-payload" };
    }

    if (workflowRun.head_branch !== "master") {
        return { action: "ignored-non-master" };
    }

    if (workflowRun.event !== "push") {
        return { action: "ignored-non-push" };
    }

    const { owner, repo } = context.repo;
    if (
        !workflowRun.head_repository ||
        workflowRun.head_repository.full_name !== `${owner}/${repo}`
    ) {
        return { action: "ignored-fork-run" };
    }

    const conclusion = workflowRun.conclusion;
    if (conclusion !== "failure" && conclusion !== "success") {
        return { action: `ignored-conclusion-${conclusion || "unknown"}` };
    }

    const openIssue = await findOpenAlertIssue(github, owner, repo);

    if (conclusion === "success") {
        if (!openIssue) {
            if (core && core.info) {
                core.info("Master CI is green and no open alert issue exists.");
            }
            return { action: "no-op-already-green" };
        }

        const comments = await listAllIssueComments(github, owner, repo, openIssue.number);
        const latestRecordedMs = extractLatestRecordedRunAt(openIssue.body, comments);
        const currentRunMs = parseTimestamp(workflowRun.created_at);

        if (latestRecordedMs !== null && currentRunMs !== null && currentRunMs < latestRecordedMs) {
            if (core && core.info) {
                core.info(
                    `Ignoring older green run #${workflowRun.id} (${workflowRun.created_at}) ` +
                        "that completed after a newer failure."
                );
            }
            return { action: "ignored-stale-recovery" };
        }

        await github.rest.issues.createComment({
            owner,
            repo,
            issue_number: openIssue.number,
            body: buildRecoveryComment(workflowRun)
        });
        await github.rest.issues.update({
            owner,
            repo,
            issue_number: openIssue.number,
            state: "closed"
        });
        return { action: "closed-recovered" };
    }

    // conclusion === "failure"
    if (
        await hasNewerGreenRun({
            github,
            owner,
            repo,
            workflowId: workflowRun.workflow_id,
            afterCreatedAt: workflowRun.created_at
        })
    ) {
        if (core && core.info) {
            core.info(
                `Ignoring stale failure run #${workflowRun.id}; master already has a newer green CI run.`
            );
        }
        return { action: "ignored-superseded-failure" };
    }

    const { data: jobData } = await github.rest.actions.listJobsForWorkflowRun({
        owner,
        repo,
        run_id: workflowRun.id,
        per_page: 100
    });
    const failedJobs = selectFailedJobs(jobData && jobData.jobs);

    if (openIssue) {
        const comments = await listAllIssueComments(github, owner, repo, openIssue.number);
        if (hasRecordedRun(workflowRun.id, openIssue.body, comments)) {
            return { action: "skipped-duplicate-run" };
        }
        let suspects;
        let totalSuspectCount;
        try {
            const lastGreenRun = await findLatestRunBefore({
                github,
                owner,
                repo,
                workflowId: workflowRun.workflow_id,
                beforeCreatedAt: workflowRun.created_at,
                conclusion: "success"
            });
            ({ suspects, totalSuspectCount } = await collectSuspectCommits({
                github,
                owner,
                repo,
                lastGreenSha: lastGreenRun ? lastGreenRun.head_sha : null,
                headSha: workflowRun.head_sha,
                core
            }));
        } catch (err) {
            if (core && core.warning) {
                core.warning(
                    `Failed to collect suspect attribution for update comment on run #${workflowRun.id}: ${err.message}`
                );
            }
        }
        await github.rest.issues.createComment({
            owner,
            repo,
            issue_number: openIssue.number,
            body: buildUpdateComment({ workflowRun, failedJobs, suspects, totalSuspectCount })
        });
        return { action: "updated-open-issue" };
    }

    const lastGreenRun = await findLatestRunBefore({
        github,
        owner,
        repo,
        workflowId: workflowRun.workflow_id,
        beforeCreatedAt: workflowRun.created_at,
        conclusion: "success"
    });

    const { suspects, totalSuspectCount } = await collectSuspectCommits({
        github,
        owner,
        repo,
        lastGreenSha: lastGreenRun ? lastGreenRun.head_sha : null,
        headSha: workflowRun.head_sha,
        core
    });

    await github.rest.issues.create({
        owner,
        repo,
        title: ISSUE_TITLE,
        body: buildAlertBody({
            workflowRun,
            failedJobs,
            lastGreenRun,
            suspects,
            totalSuspectCount
        })
    });
    return { action: "created-alert-issue" };
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        ALERT_MARKER,
        TRUSTED_BOT_AUTHOR,
        ISSUE_TITLE,
        parseTimestamp,
        runMarker,
        latestRunAtMarker,
        isTrustedBotAuthor,
        extractLatestRecordedRunAt,
        hasRecordedRun,
        isBaseMasterPushRun,
        selectFailedJobs,
        summarizeCommitMessage,
        formatFailedJobs,
        formatSuspectCommits,
        buildAlertBody,
        buildUpdateComment,
        buildRecoveryComment,
        findOpenAlertIssue,
        listAllIssueComments,
        findLatestRunBefore,
        hasNewerGreenRun,
        collectSuspectCommits,
        handleMasterCiRun
    };
}
