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
const { parse } = require("yaml");

const DEFAULT_CHECKS = ["CI passed", "Check DCO sign-off"];
const REQUIRED_JOBS = ["commitlint", "lint", "build", "test", "e2e"];

function readWorkflows(directory = path.join(__dirname, "../.github/workflows")) {
    return fs
        .readdirSync(directory)
        .filter(file => /\.ya?ml$/.test(file))
        .sort()
        .map(file => {
            try {
                return {
                    file,
                    workflow: parse(fs.readFileSync(path.join(directory, file), "utf8"))
                };
            } catch (error) {
                throw new Error(`${file}: ${error.message}`, { cause: error });
            }
        });
}

// GitHub accepts a single event, a list of events, or a mapping with optional filters.
function triggers(on, event, action) {
    if (typeof on === "string") return on === event;
    if (Array.isArray(on)) return on.includes(event);
    if (!on || !Object.hasOwn(on, event)) return false;
    const types = on[event]?.types;
    return types === undefined || [types].flat().includes(action);
}

function isAlwaysCondition(value) {
    if (typeof value !== "string") return false;
    let expr = value.trim();
    if (expr.startsWith("${{") && expr.endsWith("}}")) {
        expr = expr.slice(3, -2).trim();
    }
    return expr === "always()";
}

function checkMergeQueue(workflows, extraChecks = []) {
    const errors = [];
    const jobs = workflows.flatMap(({ file, workflow }) => {
        const workflowJobs = workflow?.jobs || {};
        return Object.entries(workflowJobs).map(([id, job]) => ({
            file,
            on: workflow.on,
            workflowJobs,
            job,
            name: job?.name || id
        }));
    });

    for (const name of new Set([...DEFAULT_CHECKS, ...extraChecks])) {
        const matches = jobs.filter(item => item.name === name);
        if (!matches.length) {
            errors.push(
                `${name}: no matching job. Check the name or verify the provider manually.`
            );
            continue;
        }
        if (matches.length > 1) {
            errors.push(
                `${name}: ambiguous job name in ${matches.map(item => item.file).join(", ")}`
            );
            continue;
        }
        const { file, on, workflowJobs, job } = matches[0];
        const label = `${file} (${name})`;
        for (const action of ["opened", "synchronize"]) {
            if (!triggers(on, "pull_request", action)) {
                errors.push(`${label}: missing pull_request ${action} trigger`);
            }
        }
        if (!triggers(on, "merge_group", "checks_requested")) {
            errors.push(`${label}: missing merge_group checks_requested trigger`);
        }
        if (name === "CI passed") {
            const needs = [job.needs].flat().filter(Boolean);
            const missing = REQUIRED_JOBS.filter(id => !needs.includes(id));
            if (missing.length) errors.push(`${label}: missing needs for ${missing.join(", ")}`);
            const unresolved = needs.filter(id => !Object.hasOwn(workflowJobs, id));
            if (unresolved.length) {
                errors.push(`${label}: unresolved needs for ${unresolved.join(", ")}`);
            }
            if (!isAlwaysCondition(job.if)) {
                errors.push(`${label}: expected always() so failures reach the aggregate check`);
            }
        }
    }
    return errors;
}

if (require.main === module) {
    const errors = checkMergeQueue(readWorkflows(), process.argv.slice(2));
    if (errors.length) {
        console.error(errors.join("\n"));
        process.exitCode = 1;
    } else {
        console.log(
            "Workflow trigger and CI dependency checks passed. Verify live branch rules separately."
        );
    }
}

module.exports = { readWorkflows, checkMergeQueue };
