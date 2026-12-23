#!/usr/bin/env node
/**
 * Turns the results of the nightly canary workflow into GitHub issues, so
 * nobody has to watch the scheduled runs.
 *
 * For every canary job in the run:
 *   - failed, and no open issue  -> open one issue for that job
 *   - failed, open issue exists  -> add a comment with the new run link
 *   - passed, open issue exists  -> comment and close the issue
 *   - passed, no open issue      -> nothing
 * Cancelled and skipped jobs are ignored.
 *
 * Usage (inside the workflow's report job, with GH_TOKEN set):
 *   node canary-issue.js <jobs.json> <run-url>
 * where jobs.json is the output of
 *   gh api repos/OWNER/REPO/actions/runs/RUN_ID/jobs
 *
 * Uses the `gh` CLI that is preinstalled on GitHub-hosted runners. The
 * report job never installs or runs project dependencies.
 */

const fs = require("fs");
const { execFileSync } = require("child_process");

const TITLE_PREFIX = "Nightly canary: ";
const ISSUE_MARKER = "<!-- nightly-canary:v1 -->";
const REPORT_JOB = "Report results";

// What each canary job warns about, shown in the issue body.
const EXPLANATIONS = [
    {
        match: /^Cypress on Chrome stable$/,
        text:
            "The Cypress job on stable Chrome failed. Check the job log for setup " +
            "or test failures. The regular CI workflow runs Cypress on Electron."
    },
    {
        match: /^Cypress on Chrome (beta|dev)$/,
        text:
            "The Cypress job on an upcoming Chrome release failed. Check the job log " +
            "for setup or test failures. If the suite failed, check compatibility with " +
            "this Chrome channel."
    },
    {
        match: /^Jest on Node/,
        text:
            "The Jest job on Node 24 failed. Check the job log for setup or test " +
            "failures before regular CI adopts Node 24."
    },
    {
        match: /^npm audit/,
        text:
            "The npm audit job failed. Check the job log for an install failure, " +
            "an audit execution error, or a confirmed high or critical advisory. " +
            "If the audit confirms an advisory, review the affected production dependency."
    }
];

function explain(jobName) {
    const entry = EXPLANATIONS.find(e => e.match.test(jobName));
    return entry ? entry.text : "A nightly canary check failed.";
}

/** Keep the latest attempt of each canary job and map it to pass/fail. */
function summarizeJobs(jobsPayload) {
    const jobs = (jobsPayload && jobsPayload.jobs) || [];
    const results = new Map();
    for (const job of jobs) {
        if (!job || !job.name || job.name === REPORT_JOB) continue;
        let status = null;
        if (job.conclusion === "success") status = "pass";
        else if (job.conclusion === "failure" || job.conclusion === "timed_out") status = "fail";
        if (!status) continue; // cancelled, skipped, still running
        results.set(job.name, { name: job.name, status, url: job.html_url || null });
    }
    return [...results.values()];
}

function issueTitle(jobName) {
    return `${TITLE_PREFIX}${jobName} is failing`;
}

function issueBody(result, runUrl) {
    return [
        ISSUE_MARKER,
        `The nightly canary job **${result.name}** failed.`,
        "",
        explain(result.name),
        "",
        `- Run: ${runUrl}`,
        result.url ? `- Job log: ${result.url}` : null,
        "",
        "This issue is managed by `.github/workflows/nightly-canary.yml`. A comment is added " +
            "on every further failure, and the issue closes itself when the job passes again."
    ]
        .filter(line => line !== null)
        .join("\n");
}

/** Decide what to do, without calling GitHub. Easy to test. */
function planActions(results, openIssues, runUrl) {
    const byTitle = new Map(openIssues.map(issue => [issue.title, issue.number]));
    const actions = [];
    for (const result of results) {
        const title = issueTitle(result.name);
        const existing = byTitle.get(title);
        if (result.status === "fail" && existing === undefined) {
            actions.push({ type: "create", title, body: issueBody(result, runUrl) });
        } else if (result.status === "fail") {
            actions.push({
                type: "comment",
                number: existing,
                body: `Still failing in ${runUrl}`
            });
        } else if (existing !== undefined) {
            actions.push({
                type: "close",
                number: existing,
                body: `Passing again in ${runUrl}. Closing.`
            });
        }
    }
    return actions;
}

function defaultGh(args) {
    return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

function listOpenCanaryIssues(gh) {
    const out = gh([
        "issue",
        "list",
        "--state",
        "open",
        "--search",
        `"${TITLE_PREFIX.trim()}" in:title`,
        "--limit",
        "100",
        "--json",
        "number,title,author,body"
    ]);
    return JSON.parse(out || "[]").filter(
        issue =>
            issue.title.startsWith(TITLE_PREFIX) &&
            issue.author?.is_bot &&
            issue.author.login === "app/github-actions" &&
            issue.body?.startsWith(`${ISSUE_MARKER}\n`)
    );
}

function applyActions(actions, gh) {
    for (const action of actions) {
        if (action.type === "create") {
            gh(["issue", "create", "--title", action.title, "--body", action.body]);
        } else if (action.type === "comment") {
            gh(["issue", "comment", String(action.number), "--body", action.body]);
        } else if (action.type === "close") {
            gh(["issue", "close", String(action.number), "--comment", action.body]);
        }
        console.log(`${action.type}: ${action.title || "#" + action.number}`);
    }
}

function main(argv = process.argv, gh = defaultGh) {
    const [, , jobsPath, runUrl] = argv;
    if (!jobsPath || !runUrl) {
        console.error("Usage: node canary-issue.js <jobs.json> <run-url>");
        return 2;
    }
    const results = summarizeJobs(JSON.parse(fs.readFileSync(jobsPath, "utf8")));
    const actions = planActions(results, listOpenCanaryIssues(gh), runUrl);
    if (actions.length === 0) console.log("Nothing to report.");
    applyActions(actions, gh);
    return 0;
}

module.exports = {
    summarizeJobs,
    issueTitle,
    issueBody,
    planActions,
    listOpenCanaryIssues,
    applyActions,
    main
};

if (require.main === module) {
    process.exitCode = main();
}
