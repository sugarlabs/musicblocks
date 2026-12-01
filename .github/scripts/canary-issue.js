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
const REPORT_JOB = "Report results";

// What each canary job warns about, shown in the issue body.
const EXPLANATIONS = [
    {
        match: /^Cypress on Chrome stable$/,
        text:
            "The E2E suite fails on the current stable Chrome. Required CI is not " +
            "affected, because it runs on a pinned browser, but the app or the " +
            "Cypress version needs attention before CI's browser is next updated."
    },
    {
        match: /^Cypress on Chrome (beta|dev)$/,
        text:
            "The E2E suite fails on an upcoming Chrome release. Chrome beta reaches " +
            "stable in about 4 weeks and dev in about 8, so this is early warning: " +
            "check whether a newer Cypress release already fixes it, or report it " +
            "upstream."
    },
    {
        match: /^Jest on Node/,
        text:
            "The Jest suite fails on the next Node.js LTS. Fix this before CI moves " +
            "to that Node version (Node 22 reaches end of life in April 2027)."
    },
    {
        match: /^npm audit/,
        text:
            "The npm audit job failed. Usually this means a high-severity advisory " +
            "affects a production dependency and a dependency update is needed; check " +
            "the job log, because an install failure also fails this job. Pull requests " +
            "that do not touch package.json or package-lock.json are not blocked by it."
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
        "number,title"
    ]);
    return JSON.parse(out || "[]").filter(issue => issue.title.startsWith(TITLE_PREFIX));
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
