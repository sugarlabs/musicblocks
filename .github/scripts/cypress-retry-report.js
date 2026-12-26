/**
 * MusicBlocks v3.8.0
 *
 * @author Utkarsh Anand
 *
 * @copyright 2026 Utkarsh Anand
 *
 * @license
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

/**
 * Reports Cypress tests that needed a retry.
 *
 * cypress.config.js retries a failed test up to twice in `cypress run`, so a
 * flaky test that passes on its second or third attempt leaves the job green
 * and nobody hears about it until it fails three times in a row on an
 * unrelated pull request. This module is called from the `after:run` event
 * and lists every retried test in the job summary ($GITHUB_STEP_SUMMARY).
 * Only tests that pass on retry get a `::warning` annotation.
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
    return (
        `::warning file=${prop(r.spec)},title=${prop("Retried Cypress test")}::` +
        data(`${r.title} passed only on attempt ${r.attempts}.`)
    );
}

/** `after:run` handler. Never throws: reporting must not break the run. */
function reportRetries(results, env = process.env, log = console.log) {
    try {
        if (!Array.isArray(results?.runs) || results.runs.length === 0) return [];
        const retried = collectRetried(results);
        const summary = formatSummary(retried);
        log(summary);
        if (env.GITHUB_ACTIONS === "true") {
            for (const r of retried) {
                if (r.state === "passed") log(formatAnnotation(r));
            }
        }
        if (env.GITHUB_STEP_SUMMARY) {
            fs.appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
        }
        return retried;
    } catch (error) {
        try {
            log(`Could not report Cypress retries: ${error.message}`);
        } catch {
            // A broken logger must not fail the Cypress run.
        }
        return [];
    }
}

module.exports = { collectRetried, formatSummary, formatAnnotation, reportRetries };
