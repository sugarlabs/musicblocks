/**
 * Reports Cypress tests that needed a retry.
 *
 * cypress.config.js retries a failed test up to twice in `cypress run`, so a
 * flaky test that passes on its second or third attempt leaves the job green
 * and nobody hears about it until it fails three times in a row on an
 * unrelated pull request. This module is called from the `after:run` event
 * and lists every retried test:
 *   - in the job summary ($GITHUB_STEP_SUMMARY), as a table, and
 *   - as one `::warning` annotation per test, shown on the pull request.
 *
 * It only reads the run results Cypress passes in. It does not change test
 * results, does not fail the run, and does nothing outside GitHub Actions
 * except print the same list to the terminal.
 */

const fs = require("fs");

/** Tests that took more than one attempt, with their final state. */
function collectRetried(results) {
    const retried = [];
    const runs = (results && Array.isArray(results.runs) && results.runs) || [];
    for (const run of runs) {
        const spec = (run && run.spec && run.spec.relative) || "(unknown spec)";
        for (const test of (run && run.tests) || []) {
            const attempts = Array.isArray(test.attempts) ? test.attempts.length : 1;
            if (attempts < 2) continue;
            retried.push({
                spec,
                title: Array.isArray(test.title) ? test.title.join(" > ") : String(test.title),
                attempts,
                state: test.state
            });
        }
    }
    return retried;
}

function escapeCell(text) {
    return String(text).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function formatSummary(retried) {
    if (retried.length === 0) {
        return "### Cypress retries\n\nNo test needed a retry. ✅\n";
    }
    const lines = [
        "### Cypress retries",
        "",
        `${retried.length} test(s) needed more than one attempt. A test that passed on a ` +
            "retry is flaky: it can fail other pull requests at random.",
        "",
        "| Spec | Test | Attempts | Final result |",
        "| --- | --- | --- | --- |"
    ];
    for (const r of retried) {
        const result = r.state === "passed" ? "passed on retry (flaky)" : r.state;
        lines.push(
            `| ${escapeCell(r.spec)} | ${escapeCell(r.title)} | ${r.attempts} | ${escapeCell(result)} |`
        );
    }
    return lines.join("\n") + "\n";
}

/** GitHub workflow-command annotation; ',' ':' and newlines must be escaped. */
function formatAnnotation(r) {
    const prop = value =>
        String(value)
            .replace(/%/g, "%25")
            .replace(/\r/g, "%0D")
            .replace(/\n/g, "%0A")
            .replace(/:/g, "%3A")
            .replace(/,/g, "%2C");
    const data = value =>
        String(value).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
    const verdict = r.state === "passed" ? "passed only on attempt" : "failed after attempt";
    return (
        `::warning file=${prop(r.spec)},title=${prop("Retried Cypress test")}::` +
        data(`${r.title} ${verdict} ${r.attempts}.`)
    );
}

/** `after:run` handler. Never throws: reporting must not break the run. */
function reportRetries(results, env = process.env, log = console.log) {
    try {
        const retried = collectRetried(results);
        const summary = formatSummary(retried);
        log(summary);
        if (env.GITHUB_ACTIONS === "true") {
            retried.forEach(r => log(formatAnnotation(r)));
        }
        if (env.GITHUB_STEP_SUMMARY) {
            fs.appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
        }
        return retried;
    } catch (error) {
        log(`Could not report Cypress retries: ${error.message}`);
        return [];
    }
}

module.exports = { collectRetried, formatSummary, formatAnnotation, reportRetries };
