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

/**
 * Rechecks open PRs when master changes, without rerunning CI on all of them.
 *
 * - After a merge, it finds the open PRs most related to the merged code and runs only the tests
 *   both sides touch, on a temporary merge. PRs that break get a "Don't merge yet" note.
 * - When a broken test is fixed on master, it reruns the failed tests of the PRs that had the same
 *   failure, and asks the author to rebase only if they pass now.
 *
 * It only comments and sets a status next to the merge button. It never pushes to a PR branch,
 * reruns CI, or blocks a merge.
 */

const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const {
    MAX_DISPLAY_ITEMS,
    REBASE_TITLE,
    WARNING_TITLE,
    buildJestFailureManifest,
    compareManifests,
    downloadManifestForRun,
    extractFileFromZipBuffer,
    findTrustedComparisonComment,
    formatAlert,
    formatFailureSection,
    getAuthorMention,
    getItemKey,
    hashId,
    parseManifest,
    updateRecheckNote,
    upsertComparisonComment
} = require("./pr-ci-comparison");

const CI_WORKFLOW = "ci.yml";
const SELECT_JOB = "Pick PRs to recheck";
const RESULT_FILE = "recheck-result.json";
const STATUS_CONTEXT = "Recheck with latest master";
const NOT_FIXED_TITLE = "Rebasing alone will not fix this PR";
const CLASH_PRS_PER_MERGE = 10;
const MAX_CLASH_PRS = 30;
const MAX_RECOVERY_PRS = 20;
// Limits API calls when many of the best-ranked PRs turn out not to need a check.
const MAX_LOOKUPS = 60;
const MAX_MERGED_COMMITS = 30;
const MAX_TEST_FILES = 40;
const MIN_SCORE = 0.1;
// Names used in more files than this say little about whether two changes are related.
const MAX_FILES_PER_NAME = 40;
const RECOVERY_WINDOW_DAYS = 14;

const TEST_FILE_RE = /\.(?:spec|test)\.js$/;
const CODE_FILE_RE = /\.m?js$/;
const IGNORED_FILE_RE =
    /^(?:locales|po|dist|lib|sounds|node_modules|usermanual)\/|(?:^|\/)libs?\/|\.min\.js$/;
const NAME_RE = /[A-Za-z_$][A-Za-z0-9_$]{3,}/g;
// A larger diff is skipped instead of using up the runner's memory.
const GIT_BUFFER = 32 * 1024 * 1024;

const isCodeFile = file => CODE_FILE_RE.test(file) && !IGNORED_FILE_RE.test(file);
const getModuleName = file => path.posix.basename(file).replace(/(?:\.(?:spec|test))?\.m?js$/, "");

function git(...args) {
    return execFileSync("git", args, { encoding: "utf8", maxBuffer: GIT_BUFFER });
}

/**
 * Reads which code files a diff changes and which names its changed lines mention.
 *
 * @param {string} diff - Output of `git diff -U0`.
 * @returns {{files: Set<string>, names: Set<string>}} Changed files and names.
 */
function parseDiff(diff) {
    const files = new Set();
    const names = new Set();
    let file = null;
    let inHunk = false;
    for (const line of diff.split("\n")) {
        if (line.startsWith("diff --git ")) {
            file = line.slice(line.lastIndexOf(" b/") + 3);
            inHunk = false;
            if (isCodeFile(file)) {
                files.add(file);
            } else {
                file = null;
            }
        } else if (line.startsWith("@@")) {
            inHunk = true;
        } else if (file && inHunk && /^[+-]/.test(line)) {
            const code = line.slice(1).trim();
            if (!/^(?:\/\/|\/?\*)/.test(code)) {
                (code.match(NAME_RE) || []).forEach(name => names.add(name));
            }
        }
    }
    return { files, names };
}

/**
 * Counts in how many files each name appears, so rare names can weigh more than common ones.
 *
 * @param {Array<string>} contents - Source text of every code file.
 * @returns {Map<string, number>} File count per name.
 */
function countNames(contents) {
    const counts = new Map();
    for (const text of contents) {
        for (const name of new Set(text.match(NAME_RE) || [])) {
            counts.set(name, (counts.get(name) || 0) + 1);
        }
    }
    return counts;
}

/**
 * Scores how likely two changes are to break each other. Sharing a rare name counts most, because
 * two PRs can clash without touching the same file, e.g. when one tests what the other changes.
 *
 * @param {{files: Set<string>, names: Set<string>}} merged - Change merged into master.
 * @param {{files: Set<string>, names: Set<string>}} pr - Change in the open PR.
 * @param {Map<string, number>} nameCounts - Result of countNames.
 * @returns {number} Score, 0 when unrelated.
 */
function scoreRelation(merged, pr, nameCounts) {
    let score = 0;
    for (const name of pr.names) {
        const count = nameCounts.get(name) || 0;
        if (merged.names.has(name) && count <= MAX_FILES_PER_NAME) {
            score += 1 / Math.max(count, 1);
        }
    }
    const split = files => ({
        tests: new Set([...files].filter(f => TEST_FILE_RE.test(f)).map(getModuleName)),
        sources: new Set([...files].filter(f => !TEST_FILE_RE.test(f)).map(getModuleName))
    });
    const a = split(merged.files);
    const b = split(pr.files);
    if ([...a.sources].some(n => b.tests.has(n)) || [...b.sources].some(n => a.tests.has(n))) {
        score += 0.5;
    }
    if ([...merged.files].some(file => pr.files.has(file))) {
        score += 0.25;
    }
    return score;
}

/**
 * Picks the tests worth running for two related changes: test files either side changed, plus the
 * test file named after each changed source file.
 *
 * @param {Array<{files: Set<string>}>} changes - Changes to cover.
 * @param {Array<string>} allFiles - Every tracked file.
 * @returns {Array<string>} Test file paths.
 */
function pickTests(changes, allFiles) {
    const changed = new Set(changes.flatMap(change => [...change.files]));
    const sources = new Set(
        [...changed].filter(file => !TEST_FILE_RE.test(file)).map(getModuleName)
    );
    const changedTests = [...changed].filter(file => TEST_FILE_RE.test(file)).sort();
    const matching = allFiles.filter(
        file => TEST_FILE_RE.test(file) && !changed.has(file) && sources.has(getModuleName(file))
    );
    return [...changedTests, ...matching].slice(0, MAX_TEST_FILES);
}

/**
 * Ranks open PRs by how related they are to the commits just merged.
 *
 * @param {Object} params - Parsed changes and name counts.
 * @returns {Array<Object>} Related PRs, best match first.
 */
function rankPullRequests({ commits, pulls, nameCounts, allFiles }) {
    return pulls
        .map(pull => {
            const matches = commits
                .map(commit => ({ commit, score: scoreRelation(commit, pull.change, nameCounts) }))
                .filter(match => match.score >= MIN_SCORE)
                .sort((a, b) => b.score - a.score)
                .slice(0, 3);
            return {
                number: pull.number,
                headSha: pull.headSha,
                score: matches.length > 0 ? matches[0].score : 0,
                causes: matches.map(match => match.commit.pr).filter(Boolean),
                mergedAt: Math.max(0, ...matches.map(match => match.commit.date)),
                tests: pickTests([...matches.map(match => match.commit), pull.change], allFiles)
            };
        })
        .filter(pull => pull.score > 0 && pull.tests.length > 0)
        .sort((a, b) => b.score - a.score || b.number - a.number);
}

async function listOpenPullRequests({ github, owner, repo }) {
    const pulls = await github.paginate(github.rest.pulls.list, {
        owner,
        repo,
        state: "open",
        base: "master",
        per_page: 100
    });
    return pulls.filter(pr => pr && !pr.draft && pr.head && pr.head.sha);
}

// The newest finished CI run for this commit. Runs waiting for a maintainer's approval do not
// count, so a first-time contributor's code is never executed here before it was approved.
async function findPrRun({ github, owner, repo, headSha }) {
    const res = await github.rest.actions.listWorkflowRuns({
        owner,
        repo,
        workflow_id: CI_WORKFLOW,
        event: "pull_request",
        head_sha: headSha,
        per_page: 20
    });
    return (
        res.data.workflow_runs.find(run => ["success", "failure"].includes(run.conclusion)) || null
    );
}

// Everything merged since the last round that finished picking PRs, so merges that happened while a
// round was running, or whose round could not start, are not missed.
async function findPreviousRoundSha({ github, owner, repo, context }) {
    const res = await github.rest.actions.listWorkflowRuns({
        owner,
        repo,
        workflow_id: "pr-ci-recheck.yml",
        event: "push",
        status: "completed",
        per_page: 20
    });
    for (const run of res.data.workflow_runs) {
        if (run.id === context.runId || run.head_branch !== "master") {
            continue;
        }
        if (run.conclusion === "success") {
            return run.head_sha;
        }
        if (run.conclusion === "failure") {
            // One PR's test job can fail too, which does not matter here.
            const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRun, {
                owner,
                repo,
                run_id: run.id,
                per_page: 100
            });
            if (jobs.some(job => job.name === SELECT_JOB && job.conclusion === "success")) {
                return run.head_sha;
            }
        }
    }
    return null;
}

/**
 * Finds PRs whose passing CI may be out of date because of what was just merged.
 *
 * @param {Object} params - API client and event context.
 * @returns {Promise<Array<Object>>} Checks to run.
 */
async function selectClashChecks({ github, context, core }) {
    const { owner, repo } = context.repo;
    const previousSha = await findPreviousRoundSha({ github, owner, repo, context });
    let range = [`${context.sha}^!`];
    if (previousSha && previousSha !== context.sha) {
        try {
            git("merge-base", "--is-ancestor", previousSha, context.sha);
            range = [`${previousSha}..${context.sha}`];
        } catch {
            core.info(`Previous round ${previousSha} is not on master; checking the last merge.`);
        }
    }
    const commits = git(
        "log",
        "--first-parent",
        `--max-count=${MAX_MERGED_COMMITS}`,
        "--format=%H %ct %s",
        ...range
    )
        .split("\n")
        .filter(Boolean)
        .map(line => {
            const [sha, date, ...subject] = line.split(" ");
            const pr = /\(#(\d+)\)$/.exec(subject.join(" "));
            const diff = git("diff", "-U0", "--no-color", "--no-renames", `${sha}^`, sha);
            return { ...parseDiff(diff), date: Number(date) * 1000, pr: pr ? Number(pr[1]) : null };
        });

    const openPulls = await listOpenPullRequests({ github, owner, repo });
    if (openPulls.length === 0) {
        return [];
    }
    git(
        "fetch",
        "--quiet",
        "--no-tags",
        "origin",
        ...openPulls.map(pr => `+refs/pull/${pr.number}/head:refs/recheck/${pr.number}`)
    );
    const pulls = openPulls.map(pr => {
        const ref = `refs/recheck/${pr.number}`;
        try {
            const diff = git(
                "diff",
                "-U0",
                "--no-color",
                "--no-renames",
                `${context.sha}...${ref}`
            );
            return { number: pr.number, headSha: pr.head.sha, change: parseDiff(diff) };
        } catch {
            return { number: pr.number, headSha: pr.head.sha, change: parseDiff("") };
        }
    });

    const allFiles = git("ls-files", "-z").split("\0").filter(isCodeFile);
    const nameCounts = countNames(allFiles.map(file => fs.readFileSync(file, "utf8")));
    const ranked = rankPullRequests({ commits, pulls, nameCounts, allFiles });
    core.info(`${commits.length} merged commit(s), ${ranked.length} related open PR(s).`);

    const limit = Math.min(MAX_CLASH_PRS, CLASH_PRS_PER_MERGE * commits.length);
    const checks = [];
    for (const pull of ranked.slice(0, MAX_LOOKUPS)) {
        if (checks.length === limit) {
            break;
        }
        const run = await findPrRun({ github, owner, repo, headSha: pull.headSha });
        // A failing PR already has a comparison comment. A newer run already includes the merge.
        const isOutdatedPass =
            run && run.conclusion === "success" && Date.parse(run.created_at) < pull.mergedAt;
        if (isOutdatedPass) {
            const { number, headSha, tests, causes } = pull;
            checks.push({ kind: "clash", number, headSha, tests, causes });
        }
    }
    return checks;
}

/**
 * Finds PRs that failed with tests that master has now fixed.
 *
 * @param {Object} params - API client and event context.
 * @returns {Promise<Array<Object>>} Checks to run.
 */
async function selectRecoveryChecks({ github, context, core }) {
    const { owner, repo } = context.repo;
    const masterRun = context.payload.workflow_run;
    const current = await downloadManifestForRun({ github, owner, repo, runId: masterRun.id });
    if (!current) {
        return [];
    }

    const masterRuns = await github.rest.actions.listWorkflowRuns({
        owner,
        repo,
        workflow_id: masterRun.workflow_id,
        branch: "master",
        event: "push",
        status: "completed",
        per_page: 20
    });
    const previousRun = masterRuns.data.workflow_runs.find(
        run =>
            run.run_number < masterRun.run_number && ["success", "failure"].includes(run.conclusion)
    );
    const previous =
        previousRun &&
        (await downloadManifestForRun({ github, owner, repo, runId: previousRun.id }));
    if (!previous) {
        return [];
    }

    const failingNow = new Set(current.failures.map(getItemKey));
    const passedNow = new Set(current.passedHashes || []);
    const fixed = new Set(
        previous.failures
            .map(getItemKey)
            .filter(key => !failingNow.has(key) && passedNow.has(hashId(key)))
    );
    core.info(`${fixed.size} test(s) fixed on master.`);
    if (fixed.size === 0) {
        return [];
    }

    const since = new Date(Date.now() - RECOVERY_WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const failedRuns = await github.paginate(github.rest.actions.listWorkflowRuns, {
        owner,
        repo,
        workflow_id: masterRun.workflow_id,
        event: "pull_request",
        status: "failure",
        created: `>=${since.toISOString().slice(0, 10)}`,
        per_page: 100
    });
    const runBySha = new Map();
    for (const run of failedRuns) {
        const known = runBySha.get(run.head_sha);
        if (!known || run.id > known.id) {
            runBySha.set(run.head_sha, run);
        }
    }

    const candidates = (await listOpenPullRequests({ github, owner, repo }))
        .filter(pr => runBySha.has(pr.head.sha))
        .sort((a, b) => b.number - a.number)
        .slice(0, MAX_LOOKUPS);
    const checks = [];
    for (const pr of candidates) {
        if (checks.length === MAX_RECOVERY_PRS) {
            break;
        }
        const runId = runBySha.get(pr.head.sha).id;
        const manifest = await downloadManifestForRun({ github, owner, repo, runId }).catch(
            () => null
        );
        const failures = manifest ? manifest.failures : [];
        const keys = failures.map(getItemKey);
        // While master still has one of these failures, holding off is still the right advice.
        if (keys.some(key => fixed.has(key)) && !keys.some(key => failingNow.has(key))) {
            const tests = [...new Set(failures.map(item => item.file))].filter(file =>
                TEST_FILE_RE.test(file)
            );
            checks.push({
                kind: "recovery",
                number: pr.number,
                headSha: pr.head.sha,
                // An empty list runs every test, so no failure is left out.
                tests: tests.length > MAX_TEST_FILES ? [] : tests,
                causes: []
            });
        }
    }
    return checks;
}

// A maintainer asked for one PR, so run every test instead of a selection.
async function selectRequestedCheck({ github, context }) {
    const { owner, repo } = context.repo;
    const number = Number(context.payload.inputs && context.payload.inputs.pr);
    if (!Number.isSafeInteger(number) || number <= 0) {
        throw new Error("Enter a PR number.");
    }
    const { data: pr } = await github.rest.pulls.get({ owner, repo, pull_number: number });
    if (pr.state !== "open" || pr.base.ref !== "master") {
        throw new Error(`PR #${number} is not an open PR for master.`);
    }
    return [{ kind: "requested", number, headSha: pr.head.sha, tests: [], causes: [] }];
}

// PRs waiting for master to be fixed are already red, so only these get a status.
const hasStatus = check => check.kind !== "recovery";

async function setStatus({ github, context, core, check, state, description }) {
    const { owner, repo } = context.repo;
    try {
        await github.rest.repos.createCommitStatus({
            owner,
            repo,
            sha: check.headSha,
            context: STATUS_CONTEXT,
            state,
            description,
            target_url: getRunUrl(context)
        });
    } catch (err) {
        core.warning(`PR #${check.number}: could not set the status: ${err.message}`);
    }
}

const getRunUrl = context =>
    `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;

/**
 * Shows a pending status on the selected PRs, so an outdated green result stops looking final
 * while the tests run.
 *
 * @param {Object} params - API client, event context, and the selected checks.
 */
async function markPending({ github, context, core, checks }) {
    await Promise.all(
        checks.filter(hasStatus).map(check =>
            setStatus({
                github,
                context,
                core,
                check,
                state: "pending",
                description: "master changed, running related tests"
            })
        )
    );
}

async function selectChecks({ github, context, core }) {
    const select = {
        push: selectClashChecks,
        workflow_run: selectRecoveryChecks,
        workflow_dispatch: selectRequestedCheck
    }[context.eventName];
    const checks = select ? await select({ github, context, core }) : [];
    core.info(`Selected: ${checks.map(c => `#${c.number}`).join(", ") || "none"}`);
    return checks;
}

function runJest(tests, resultPath) {
    const files = tests.filter(file => fs.existsSync(file));
    if (tests.length > 0 && files.length === 0) {
        return buildJestFailureManifest({ testResults: [] });
    }
    fs.rmSync(resultPath, { force: true });
    const args = ["jest", "--ci", "--coverage=false", "--json", `--outputFile=${resultPath}`];
    if (files.length > 0) {
        args.push("--runTestsByPath", ...files);
    }
    // Some tests write a job summary when this is set, which would mix with the summary of this run.
    const { GITHUB_STEP_SUMMARY: _summary, ...env } = process.env;
    spawnSync("npx", args, { stdio: "inherit", env });
    const results = JSON.parse(fs.readFileSync(resultPath, "utf8"));
    return buildJestFailureManifest(results, { workspaceRoot: process.cwd() });
}

function installIfChanged(fromRef) {
    const changed = git("diff", "--name-only", fromRef, "HEAD", "--", "package-lock.json");
    if (changed.trim()) {
        execFileSync("npm", ["ci", "--ignore-scripts"], { stdio: "inherit" });
    }
}

/**
 * Runs the selected tests on master and on master merged with the PR. The PR branch is not touched.
 *
 * @param {Object} check - One entry from selectChecks.
 * @param {string} outputDir - Folder for the result file.
 * @returns {Object} Test results of both sides, or a merge conflict.
 */
function runCheck(check, outputDir) {
    const save = result => {
        fs.writeFileSync(path.join(outputDir, RESULT_FILE), JSON.stringify(result));
        return result;
    };
    const resultPath = path.join(outputDir, "jest.json");
    const masterSha = git("rev-parse", "HEAD").trim();
    const master = runJest(check.tests, resultPath);

    git(
        "fetch",
        "--quiet",
        "--no-tags",
        "origin",
        `+refs/pull/${check.number}/head:refs/recheck/pr`
    );
    if (git("rev-parse", "refs/recheck/pr").trim() !== check.headSha) {
        return save({ status: "outdated" });
    }
    const user = ["-c", "user.name=CI", "-c", "user.email=ci@localhost"];
    try {
        git(...user, "merge", "--quiet", "--no-ff", "-m", "Recheck", check.headSha);
    } catch {
        return save({ status: "conflict" });
    }
    installIfChanged(masterSha);
    const merged = runJest(check.tests, resultPath);

    // Run new failures again, so one flaky test does not raise a warning.
    const newFailures = compareManifests(master, merged).newFailures;
    if (newFailures.length > 0) {
        const again = runJest([...new Set(newFailures.map(item => item.file))], resultPath);
        const failedAgain = new Set(again.failures.map(getItemKey));
        const flaky = new Set(newFailures.map(getItemKey).filter(key => !failedAgain.has(key)));
        merged.failures = merged.failures.filter(item => !flaky.has(getItemKey(item)));
    }
    return save({ status: "tested", master, merged });
}

/**
 * Builds the note for one checked PR.
 *
 * @param {Object} params - The check, its test results, the master commit used, and the PR author.
 * @returns {string|null} Markdown note, or null when there is nothing useful to say.
 */
function buildRecheckNote({ check, result, masterSha, runUrl, author = null }) {
    if (!result || result.status !== "tested") {
        return null;
    }
    const diff = compareManifests(result.master, result.merged);
    const run = `[recheck run](${runUrl})`;
    const sha = `\`${masterSha.slice(0, 7)}\``;
    const list = (label, items) =>
        formatFailureSection(label, items, { open: items.length <= MAX_DISPLAY_ITEMS });

    if (check.kind === "recovery") {
        const ranTests = result.merged.numTotalTests > 0;
        if (result.master.failures.length > 0 || !ranTests) {
            return null;
        }
        const to = author ? `${author}, ` : "";
        const count = result.merged.failures.length;
        if (count === 0) {
            return formatAlert("IMPORTANT", REBASE_TITLE, [
                `${to}\`master\` is fixed now. **Rebase on the latest \`master\`** and the test(s) that failed here should pass.`,
                "",
                `We already tried this PR with \`master\` ${sha} and they pass (${run}).`
            ]);
        }
        return [
            formatAlert("CAUTION", NOT_FIXED_TITLE, [
                `${to}\`master\` is fixed now, but **${count} test(s) still fail** when this PR is combined with \`master\` ${sha} (${run}). Please check them.`
            ]),
            "",
            list("Still failing with the latest master", result.merged.failures)
        ].join("\n");
    }

    if (diff.newFailures.length > 0) {
        const causes = check.causes.map(number => `#${number}`).join(", ");
        const related = causes ? ` Possibly related: ${causes}.` : "";
        const count = diff.newFailures.length;
        const contributor = author ? `Contributor (${author})` : "Contributor";
        return [
            formatAlert("CAUTION", WARNING_TITLE, [
                `This PR **breaks ${count} test(s)** when combined with the latest \`master\` ${sha} (${run}).`,
                "",
                `- **Maintainer:** merging it now would break \`master\`, even if its CI is green.${related}`,
                `- **${contributor}:** please rebase on the latest \`master\` and fix the test(s) below.`
            ]),
            "",
            list("New failures with the latest master", diff.newFailures),
            `<!-- warned-at:${new Date().toISOString()} -->`
        ].join("\n");
    }
    return check.kind === "requested" && result.merged.numTotalTests > 0
        ? formatAlert("NOTE", "Checked with the latest master", [
              `No new Jest failures with \`master\` ${sha} (${run}).`
          ])
        : null;
}

// GitHub does not notify anyone about an edited comment. When the author has something new to do,
// the comment is posted again and the old one removed, so the PR still has a single bot comment.
function needsNotification(note, oldBody) {
    return [WARNING_TITLE, REBASE_TITLE, NOT_FIXED_TITLE].some(
        title => note.includes(`### ${title}`) && !oldBody.includes(`### ${title}`)
    );
}

// An earlier warning may only be withdrawn when its tests ran again and nothing fails. The comment
// lists a limited number of tests, so a longer warning needs a full run.
function isWarningSolved({ check, result, body }) {
    const { merged } = result;
    if (merged.numTotalTests === 0 || merged.failures.length > 0) {
        return false;
    }
    const count = Number((/breaks (\d+) test/.exec(body) || [])[1]);
    const files = [...body.matchAll(/`([^`]+\.(?:spec|test)\.js)`/g)].map(match => match[1]);
    return (
        check.tests.length === 0 ||
        (count <= MAX_DISPLAY_ITEMS && files.every(file => check.tests.includes(file)))
    );
}

// A manual check can finish after a check of a newer master, whose warning must stay.
async function isWarningNewer({ github, context, body }) {
    const [, warnedSha] = /latest `master` `([0-9a-f]{7,40})`/.exec(body) || [];
    if (!warnedSha || context.sha.startsWith(warnedSha)) {
        return false;
    }
    const { data } = await github.rest.repos.compareCommitsWithBasehead({
        ...context.repo,
        basehead: `${context.sha}...${warnedSha}`
    });
    return data.status === "ahead";
}

function describeResult({ result, newFailures, stillWarned }) {
    if (!result) {
        return { state: "error", description: "Could not finish, open the run for details" };
    }
    if (result.status === "conflict") {
        return { state: "error", description: "Has merge conflicts with the latest master" };
    }
    if (result.status !== "tested") {
        return { state: "error", description: "The PR changed during the check" };
    }
    if (newFailures > 0) {
        return { state: "failure", description: `${newFailures} test(s) break with latest master` };
    }
    if (stillWarned) {
        return { state: "failure", description: "An earlier warning is still open" };
    }
    const shared = result.merged.failures.length;
    if (shared > 0) {
        return {
            state: "success",
            description: `No new failures, but ${shared} test(s) also fail on master`
        };
    }
    return result.merged.numTotalTests > 0
        ? { state: "success", description: "Related tests pass with the latest master" }
        : { state: "success", description: "No related tests to run" };
}

/**
 * Reads the results of all checks and updates the PR comments and statuses.
 *
 * @param {Object} params - API client, event context, and the selected checks.
 * @returns {Promise<Array<Object>>} What happened to each PR.
 */
async function reportChecks({ github, context, core, checks }) {
    const { owner, repo } = context.repo;
    const runUrl = getRunUrl(context);
    const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
        owner,
        repo,
        run_id: context.runId,
        per_page: 100
    });
    const outcomes = [];

    for (const check of checks) {
        const { number } = check;
        let outcome = { result: null };
        try {
            const artifact = artifacts
                .filter(item => item.name === `recheck-${number}` && !item.expired)
                .sort((a, b) => b.id - a.id)[0];
            if (!artifact) {
                outcomes.push({ number, action: "no-result" });
                continue;
            }
            const zip = await github.rest.actions.downloadArtifact({
                owner,
                repo,
                artifact_id: artifact.id,
                archive_format: "zip"
            });
            // The PR's code ran in the job that wrote this file, so treat it as untrusted.
            const raw = JSON.parse(
                extractFileFromZipBuffer(zip.data, RESULT_FILE).toString("utf8")
            );
            const result =
                raw.status === "tested"
                    ? {
                          status: "tested",
                          master: parseManifest(JSON.stringify(raw.master)),
                          merged: parseManifest(JSON.stringify(raw.merged))
                      }
                    : { status: raw.status };

            outcome = {
                result,
                newFailures:
                    result.status === "tested"
                        ? compareManifests(result.master, result.merged).newFailures.length
                        : 0
            };
            const { data: pr } = await github.rest.pulls.get({ owner, repo, pull_number: number });
            if (pr.state !== "open" || pr.head.sha !== check.headSha) {
                outcomes.push({ number, action: "pr-changed" });
                continue;
            }
            const existingComment = await findTrustedComparisonComment({
                github,
                owner,
                repo,
                prNumber: number
            });
            // A manual check does not know which merge caused the clash, so keep the earlier answer.
            const known =
                existingComment && /Possibly related: ([#\d, ]+)\./.exec(existingComment.body);
            const causes =
                check.causes.length === 0 && known
                    ? known[1].match(/\d+/g).map(Number)
                    : check.causes;
            let note = buildRecheckNote({
                check: { ...check, causes },
                result,
                masterSha: context.sha,
                runUrl,
                author: getAuthorMention(pr)
            });
            const isWarned =
                existingComment && existingComment.body.includes(`### ${WARNING_TITLE}`);
            outcome.isWarned = Boolean(isWarned);
            if (isWarned && result.status === "tested" && outcome.newFailures === 0) {
                const { body } = existingComment;
                // Stays true if the lookup below fails, so an error never clears a warning.
                outcome.stillWarned = true;
                outcome.stillWarned =
                    !isWarningSolved({ check, result, body }) ||
                    (await isWarningNewer({ github, context, body }));
                if (outcome.stillWarned) {
                    note = null;
                } else if (check.kind !== "recovery") {
                    note = formatAlert("TIP", "Works with master again", [
                        `The earlier warning is solved. The tests pass with \`master\` \`${context.sha.slice(0, 7)}\` ([recheck run](${runUrl})).`
                    ]);
                }
            }
            if (!note) {
                outcomes.push({ number, action: "nothing-to-report" });
                continue;
            }
            const isRepost = existingComment && needsNotification(note, existingComment.body);
            const op = await upsertComparisonComment({
                github,
                owner,
                repo,
                prNumber: number,
                existingComment: isRepost ? null : existingComment,
                body: updateRecheckNote(existingComment && existingComment.body, note)
            });
            if (isRepost) {
                await github.rest.issues.deleteComment({
                    owner,
                    repo,
                    comment_id: existingComment.id
                });
            }
            outcomes.push({ number, action: isRepost ? "reposted" : op });
        } catch (err) {
            core.warning(`PR #${number}: ${err.message}`);
            outcomes.push({ number, action: "error" });
        } finally {
            // A PR with a warning already has a red status, so recovery checks update it too.
            if (hasStatus(check) || outcome.isWarned) {
                await setStatus({ github, context, core, check, ...describeResult(outcome) });
            }
        }
    }
    return outcomes;
}

if (require.main === module) {
    runCheck(JSON.parse(process.env.CHECK), process.env.OUTPUT_DIR);
}

module.exports = {
    parseDiff,
    countNames,
    scoreRelation,
    pickTests,
    rankPullRequests,
    findPreviousRoundSha,
    selectChecks,
    markPending,
    runCheck,
    buildRecheckNote,
    reportChecks
};
