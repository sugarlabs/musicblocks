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

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const MANIFEST_ARTIFACT_NAME = "jest-failure-manifest";
const MANIFEST_FILE_NAME = "jest-failure-manifest.json";
const KNOWN_ROOT_DIRS = ["js/", "planet/", ".github/", "scripts/", "test/", "cypress/"];
const SKIPPED_STATUSES = new Set(["pending", "todo", "disabled"]);
const ANSI_ESCAPE_RE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, "g");
const SUITE_EXEC_ERROR_RE = /^\s*●\s+Test suite failed to run\b/m;

function extractSuiteErrorText(message) {
    if (typeof message !== "string" || !message.trim()) {
        return "";
    }
    const clean = message.replace(ANSI_ESCAPE_RE, "");
    const match = SUITE_EXEC_ERROR_RE.exec(clean);
    return match ? clean.slice(match.index) : "";
}

/**
 * Computes a compact SHA-256 base64url digest for a test identifier.
 *
 * @param {string} id - Canonical failure/test identifier.
 * @returns {string} 12-character digest.
 */
// Keep the manifest compact by hashing passed test IDs instead of storing thousands of test names.
function hashId(id) {
    return crypto.createHash("sha256").update(String(id)).digest("base64url").slice(0, 12);
}

/**
 * Normalizes a Jest suite file path to a repository-relative POSIX path.
 *
 * @param {string} filePath - Raw `testResults[i].name` path from Jest.
 * @param {string} [workspaceRoot] - Workspace root directory path.
 * @returns {string} Normalized repository-relative path.
 */
function normalizeTestFilePath(filePath, workspaceRoot) {
    if (typeof filePath !== "string" || filePath.trim().length === 0) {
        return "unknown-test-file";
    }

    const posixFile = filePath.replace(/\\/g, "/").trim();
    if (typeof workspaceRoot === "string" && workspaceRoot.trim().length > 0) {
        const posixRoot = workspaceRoot.replace(/\\/g, "/").replace(/\/+$/, "");
        const rel = path.posix.relative(posixRoot, posixFile);
        if (rel && !rel.startsWith("..") && !path.posix.isAbsolute(rel)) {
            return rel;
        }
    }

    // Pick the earliest matching repository root boundary so nested paths like
    // `/outside/planet/js/__tests__/a.test.js` keep `planet/` instead of matching `js/` first.
    let earliestIdx = -1;
    for (const rootDir of KNOWN_ROOT_DIRS) {
        if (posixFile.startsWith(rootDir)) {
            return posixFile;
        }
        const idx = posixFile.indexOf(`/${rootDir}`);
        if (idx !== -1 && (earliestIdx === -1 || idx < earliestIdx)) {
            earliestIdx = idx;
        }
    }
    if (earliestIdx !== -1) {
        return posixFile.slice(earliestIdx + 1);
    }

    return posixFile.replace(/^\.\//, "");
}

/**
 * Extracts and normalizes core failure text for stable error fingerprinting
 * (strips ANSI codes, workspace paths, stack frames, and volatile line numbers).
 *
 * @param {string|Array<string>} failureMessages - Raw Jest failure message(s).
 * @param {string} [workspaceRoot] - Workspace root directory path.
 * @returns {string} Normalized error text.
 */
function normalizeErrorMessage(failureMessages, workspaceRoot) {
    const raw = Array.isArray(failureMessages)
        ? failureMessages.filter(Boolean).join("\n")
        : typeof failureMessages === "string"
          ? failureMessages
          : "";
    if (!raw.trim()) {
        return "";
    }

    let text = raw.replace(ANSI_ESCAPE_RE, "").replace(/\\/g, "/");
    if (typeof workspaceRoot === "string" && workspaceRoot.trim().length > 0) {
        const posixRoot = workspaceRoot.replace(/\\/g, "/").replace(/\/+$/, "");
        if (posixRoot) {
            text = text.split(posixRoot).join("<workspace>");
        }
    }

    // Drop `at ...` stack lines, line:col numbers, and timings so shifting lines don't look like a new error.
    const coreLines = text
        .split(/\r?\n/)
        .filter(line => !/^\s*at\s+/.test(line))
        .join("\n")
        .replace(/:\d+(?::\d+)?\b/g, "")
        .replace(/\b\d+\s*ms\b/g, "<ms>")
        .replace(/\s+/g, " ")
        .trim();

    return coreLines || text.replace(/\s+/g, " ").trim();
}

/**
 * Computes a short, stable hash fingerprint for a Jest failure message.
 *
 * @param {string|Array<string>} failureMessages - Raw Jest failure message(s).
 * @param {string} [workspaceRoot] - Workspace root directory path.
 * @returns {string|null} 16-char hex digest, or null if no failure text was present.
 */
function computeErrorFingerprint(failureMessages, workspaceRoot) {
    const normalized = normalizeErrorMessage(failureMessages, workspaceRoot);
    if (!normalized) {
        return null;
    }
    return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

function buildAssertionTitle(assertion) {
    const ancestors = Array.isArray(assertion.ancestorTitles)
        ? assertion.ancestorTitles.filter(Boolean)
        : [];
    const titleParts = [...ancestors, assertion.title].filter(Boolean);
    return titleParts.length > 0 ? titleParts.join(" > ") : assertion.fullName || "(unnamed test)";
}

// Keep structured parts for identity so titles containing " > " or "[suite error]" cannot collide,
// while preserving the readable `id` for PR comments and cross-PR manifest schema compatibility.
function buildAssertionIdentity(file, assertion, occurrence = 1) {
    const ancestors = Array.isArray(assertion.ancestorTitles)
        ? assertion.ancestorTitles.filter(Boolean)
        : [];
    const rawTitle =
        typeof assertion.title === "string" && assertion.title.length > 0
            ? assertion.title
            : assertion.fullName || "(unnamed test)";
    const parts = ["assertion", file, ancestors, rawTitle];
    if (occurrence > 1) {
        parts.push(occurrence);
    }
    return JSON.stringify(parts);
}

/**
 * Compacts raw Jest `--json` output into a small failure manifest with normalized paths.
 * Strips stack traces (`failureMessages`) while recording stable error fingerprints,
 * skipped test IDs, executed file paths, and passed-test hashes for inconclusive detection.
 *
 * @param {Object} jestResults - Parsed JSON output from `jest --json`.
 * @param {Object} [options] - Normalization metadata.
 * @param {string} [options.workspaceRoot] - Runner workspace path.
 * @param {string} [options.sha] - Commit SHA that produced these results.
 * @returns {Object} Compact manifest object.
 */
function buildJestFailureManifest(jestResults, { workspaceRoot, sha } = {}) {
    const rawSuites = Array.isArray(jestResults && jestResults.testResults)
        ? jestResults.testResults
        : [];
    const seen = new Map();
    const skippedSet = new Set();
    const passedHashSet = new Set();
    const executedFileSet = new Set();
    const suiteErrorFileSet = new Set();

    for (const suite of rawSuites) {
        if (!suite || typeof suite !== "object") {
            continue;
        }
        const file = normalizeTestFilePath(suite.name, workspaceRoot);
        const assertions = Array.isArray(suite.assertionResults) ? suite.assertionResults : [];
        const titleCounts = new Map();
        let suiteFailedCount = 0;
        let suiteRanAssertion = false;

        for (const assertion of assertions) {
            if (!assertion || typeof assertion !== "object") {
                continue;
            }
            const baseTitle = buildAssertionTitle(assertion);
            const baseKey = buildAssertionIdentity(file, assertion);
            const occurrence = (titleCounts.get(baseKey) || 0) + 1;
            titleCounts.set(baseKey, occurrence);

            const title = occurrence > 1 ? `${baseTitle} (#${occurrence})` : baseTitle;
            const id = `jest :: ${file} :: ${title}`;
            const key =
                occurrence > 1 ? buildAssertionIdentity(file, assertion, occurrence) : baseKey;

            if (assertion.status === "failed") {
                suiteFailedCount += 1;
                suiteRanAssertion = true;
                if (!seen.has(key)) {
                    const errorFingerprint = computeErrorFingerprint(
                        assertion.failureMessages,
                        workspaceRoot
                    );
                    const item = { id, key, job: "Jest", file, title, kind: "assertion" };
                    if (errorFingerprint) {
                        item.errorFingerprint = errorFingerprint;
                    }
                    seen.set(key, item);
                }
            } else if (assertion.status === "passed") {
                suiteRanAssertion = true;
                passedHashSet.add(hashId(key));
            } else if (SKIPPED_STATUSES.has(assertion.status)) {
                skippedSet.add(key);
            }
        }

        if (suiteRanAssertion) {
            executedFileSet.add(file);
        }

        // Record [suite error] when a suite crashes before tests run, or when Jest reports a
        // suite-level hook failure ("Test suite failed to run", e.g. afterAll) alongside assertions.
        const suiteExecErrorText = extractSuiteErrorText(suite.message);
        if (suite.status === "failed" && (suiteFailedCount === 0 || suiteExecErrorText)) {
            const title = "[suite error]";
            const id = `jest :: ${file} :: ${title}`;
            const key = JSON.stringify(["suite_error", file]);
            if (!suiteRanAssertion) {
                suiteErrorFileSet.add(file);
            }
            if (!seen.has(key)) {
                const errorFingerprint = computeErrorFingerprint(
                    suiteExecErrorText || suite.message,
                    workspaceRoot
                );
                const item = { id, key, job: "Jest", file, title, kind: "suite_error" };
                if (errorFingerprint) {
                    item.errorFingerprint = errorFingerprint;
                }
                seen.set(key, item);
            }
        }
    }

    const failures = Array.from(seen.values()).sort(
        (a, b) => a.id.localeCompare(b.id) || (a.key || "").localeCompare(b.key || "")
    );

    return {
        schemaVersion: 2,
        job: "Jest",
        sha: typeof sha === "string" && sha.length > 0 ? sha : null,
        numTotalTests: Number.isFinite(jestResults && jestResults.numTotalTests)
            ? jestResults.numTotalTests
            : 0,
        numPassedTests: Number.isFinite(jestResults && jestResults.numPassedTests)
            ? jestResults.numPassedTests
            : 0,
        numFailedTests: Number.isFinite(jestResults && jestResults.numFailedTests)
            ? jestResults.numFailedTests
            : failures.length,
        failures,
        skipped: Array.from(skippedSet).sort(),
        executedFiles: Array.from(executedFileSet)
            .filter(file => !suiteErrorFileSet.has(file))
            .sort(),
        passedHashes: Array.from(passedHashSet).sort()
    };
}

/**
 * Parses and validates a manifest JSON string.
 *
 * @param {string} rawJson - Manifest JSON text.
 * @returns {Object} Validated manifest object.
 */
function parseManifest(rawJson) {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.failures)) {
        throw new Error("Invalid jest-failure-manifest format.");
    }
    const failures = [];
    for (const item of parsed.failures) {
        if (!item || typeof item !== "object" || typeof item.id !== "string") {
            continue;
        }
        const entry = {
            id: item.id,
            job: typeof item.job === "string" ? item.job : "Jest",
            file: typeof item.file === "string" ? item.file : "unknown-test-file",
            title: typeof item.title === "string" ? item.title : item.id,
            kind: item.kind || "assertion"
        };
        if (typeof item.key === "string" && item.key.length > 0) {
            entry.key = item.key;
        }
        if (typeof item.errorFingerprint === "string" && item.errorFingerprint.length > 0) {
            entry.errorFingerprint = item.errorFingerprint;
        }
        failures.push(entry);
    }

    const result = {
        schemaVersion: Number(parsed.schemaVersion) || 1,
        sha: typeof parsed.sha === "string" ? parsed.sha : null,
        numTotalTests: Number.isFinite(parsed.numTotalTests) ? parsed.numTotalTests : 0,
        numPassedTests: Number.isFinite(parsed.numPassedTests) ? parsed.numPassedTests : 0,
        numFailedTests: Number.isFinite(parsed.numFailedTests)
            ? parsed.numFailedTests
            : failures.length,
        failures
    };
    for (const key of ["skipped", "executedFiles", "passedHashes"]) {
        if (Array.isArray(parsed[key])) {
            result[key] = parsed[key].filter(v => typeof v === "string");
        }
    }
    return result;
}

function getItemKey(item) {
    return typeof item.key === "string" && item.key.length > 0 ? item.key : item.id;
}

/**
 * Compares baseline `master` and PR failure manifests.
 * Distinguishes genuinely fixed tests from skipped, deleted, or suite-error-blocked
 * tests (`inconclusive`) and flags `errorChanged` via error fingerprints.
 *
 * @param {Object} masterManifest - Baseline manifest from `master`.
 * @param {Object} prManifest - PR manifest.
 * @returns {{existing: Array<Object>, newFailures: Array<Object>, fixed: Array<Object>, inconclusive: Array<Object>}} Diff sets.
 */
function compareManifests(masterManifest, prManifest) {
    const masterMap = new Map(
        ((masterManifest && masterManifest.failures) || []).map(item => [getItemKey(item), item])
    );
    const prFailures = (prManifest && prManifest.failures) || [];
    const prMap = new Map(prFailures.map(item => [getItemKey(item), item]));

    const prSkippedSet = new Set(
        Array.isArray(prManifest && prManifest.skipped) ? prManifest.skipped : []
    );
    const prSuiteErrorFiles = new Set(
        prFailures.filter(item => item.kind === "suite_error" && item.file).map(item => item.file)
    );
    const hasExecutedFiles = Array.isArray(prManifest && prManifest.executedFiles);
    const prExecutedFiles = new Set(hasExecutedFiles ? prManifest.executedFiles : []);
    const hasPassedHashes = Array.isArray(prManifest && prManifest.passedHashes);
    const prPassedHashes = new Set(hasPassedHashes ? prManifest.passedHashes : []);

    const existing = [];
    const newFailures = [];
    const fixed = [];
    const inconclusive = [];

    for (const [key, prItem] of prMap.entries()) {
        if (masterMap.has(key)) {
            const masterItem = masterMap.get(key);
            const errorChanged = Boolean(
                masterItem.errorFingerprint &&
                prItem.errorFingerprint &&
                masterItem.errorFingerprint !== prItem.errorFingerprint
            );
            existing.push(errorChanged ? { ...prItem, errorChanged: true } : prItem);
        } else {
            newFailures.push(prItem);
        }
    }

    // Any master failure missing from PR failures is only "fixed" if we have execution/pass evidence
    // proving it actually ran and passed. Missing evidence, skips, deletions, or suite crashes are "inconclusive".
    for (const [key, masterItem] of masterMap.entries()) {
        if (prMap.has(key)) {
            continue;
        }
        if (prSkippedSet.has(key) || prSkippedSet.has(masterItem.id)) {
            inconclusive.push({ ...masterItem, reason: "skipped" });
        } else if (
            masterItem.file &&
            prSuiteErrorFiles.has(masterItem.file) &&
            (!hasExecutedFiles || !prExecutedFiles.has(masterItem.file))
        ) {
            inconclusive.push({ ...masterItem, reason: "suite_error" });
        } else if (masterItem.kind === "suite_error") {
            if (!hasExecutedFiles) {
                inconclusive.push({ ...masterItem, reason: "missing_execution_evidence" });
            } else if (!prExecutedFiles.has(masterItem.file)) {
                inconclusive.push({ ...masterItem, reason: "file_not_run" });
            } else {
                fixed.push(masterItem);
            }
        } else if (masterItem.kind === "assertion" || !masterItem.kind) {
            if (!hasExecutedFiles || !hasPassedHashes) {
                inconclusive.push({ ...masterItem, reason: "missing_execution_evidence" });
            } else if (!prExecutedFiles.has(masterItem.file)) {
                inconclusive.push({ ...masterItem, reason: "file_not_run" });
            } else if (!prPassedHashes.has(hashId(key))) {
                inconclusive.push({ ...masterItem, reason: "test_not_found" });
            } else {
                fixed.push(masterItem);
            }
        } else {
            fixed.push(masterItem);
        }
    }

    const byIdentity = (a, b) =>
        a.id.localeCompare(b.id) || (a.key || "").localeCompare(b.key || "");
    existing.sort(byIdentity);
    newFailures.sort(byIdentity);
    fixed.sort(byIdentity);
    inconclusive.sort(byIdentity);

    return { existing, newFailures, fixed, inconclusive };
}

/**
 * CLI runner for `--build-manifest <input> <output>`.
 *
 * @param {Array<string>} [args] - CLI arguments.
 * @param {Object} [env] - Environment variables.
 * @returns {boolean} True if `--build-manifest` ran.
 */
function runCli(args = process.argv.slice(2), env = process.env) {
    if (args[0] !== "--build-manifest") {
        return false;
    }
    const inputPath = args[1];
    const outputPath = args[2];
    if (!inputPath || !outputPath) {
        throw new Error("Usage: node pr-ci-comparison.js --build-manifest <input> <output>");
    }
    const raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));
    const manifest = buildJestFailureManifest(raw, {
        workspaceRoot: env.GITHUB_WORKSPACE || process.cwd(),
        sha: env.GITHUB_SHA || null
    });
    fs.writeFileSync(outputPath, JSON.stringify(manifest));
    return true;
}

if (require.main === module) {
    try {
        runCli();
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}

module.exports = {
    MANIFEST_ARTIFACT_NAME,
    MANIFEST_FILE_NAME,
    hashId,
    normalizeTestFilePath,
    computeErrorFingerprint,
    buildJestFailureManifest,
    parseManifest,
    compareManifests,
    runCli
};
