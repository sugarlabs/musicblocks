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

    for (const rootDir of KNOWN_ROOT_DIRS) {
        const idx = posixFile.indexOf(`/${rootDir}`);
        if (idx !== -1) {
            return posixFile.slice(idx + 1);
        }
        if (posixFile.startsWith(rootDir)) {
            return posixFile;
        }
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
        let suiteFailedCount = 0;
        let suiteRanAssertion = false;

        for (const assertion of assertions) {
            if (!assertion || typeof assertion !== "object") {
                continue;
            }
            const title = buildAssertionTitle(assertion);
            const id = `jest :: ${file} :: ${title}`;

            if (assertion.status === "failed") {
                suiteFailedCount += 1;
                suiteRanAssertion = true;
                if (!seen.has(id)) {
                    const errorFingerprint = computeErrorFingerprint(
                        assertion.failureMessages,
                        workspaceRoot
                    );
                    const item = { id, job: "Jest", file, title, kind: "assertion" };
                    if (errorFingerprint) {
                        item.errorFingerprint = errorFingerprint;
                    }
                    seen.set(id, item);
                }
            } else if (assertion.status === "passed") {
                suiteRanAssertion = true;
                passedHashSet.add(hashId(id));
            } else if (SKIPPED_STATUSES.has(assertion.status)) {
                skippedSet.add(id);
            }
        }

        // A suite can crash before any individual test runs (e.g. syntax or import error).
        // Record a single [suite error] item so we know tests in this file couldn't execute.
        if (suite.status === "failed" && suiteFailedCount === 0) {
            const title = "[suite error]";
            const id = `jest :: ${file} :: ${title}`;
            suiteErrorFileSet.add(file);
            if (!seen.has(id)) {
                const errorFingerprint = computeErrorFingerprint(suite.message, workspaceRoot);
                const item = { id, job: "Jest", file, title, kind: "suite_error" };
                if (errorFingerprint) {
                    item.errorFingerprint = errorFingerprint;
                }
                seen.set(id, item);
            }
        } else if (suiteRanAssertion) {
            executedFileSet.add(file);
        }
    }

    const failures = Array.from(seen.values()).sort((a, b) => a.id.localeCompare(b.id));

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
        ((masterManifest && masterManifest.failures) || []).map(item => [item.id, item])
    );
    const prFailures = (prManifest && prManifest.failures) || [];
    const prMap = new Map(prFailures.map(item => [item.id, item]));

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

    for (const [id, prItem] of prMap.entries()) {
        if (masterMap.has(id)) {
            const masterItem = masterMap.get(id);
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

    // Any master failure missing from PR failures is only "fixed" if we know it actually ran and passed.
    // If it was skipped, deleted, or blocked by a suite crash, mark it "inconclusive" instead.
    for (const [id, masterItem] of masterMap.entries()) {
        if (prMap.has(id)) {
            continue;
        }
        if (prSkippedSet.has(id)) {
            inconclusive.push({ ...masterItem, reason: "skipped" });
        } else if (masterItem.file && prSuiteErrorFiles.has(masterItem.file)) {
            inconclusive.push({ ...masterItem, reason: "suite_error" });
        } else if (masterItem.kind === "suite_error") {
            if (hasExecutedFiles && !prExecutedFiles.has(masterItem.file)) {
                inconclusive.push({ ...masterItem, reason: "file_not_run" });
            } else {
                fixed.push(masterItem);
            }
        } else if (masterItem.kind !== "job") {
            if (hasExecutedFiles && !prExecutedFiles.has(masterItem.file)) {
                inconclusive.push({ ...masterItem, reason: "file_not_run" });
            } else if (hasPassedHashes && !prPassedHashes.has(hashId(id))) {
                inconclusive.push({ ...masterItem, reason: "test_not_found" });
            } else {
                fixed.push(masterItem);
            }
        } else {
            fixed.push(masterItem);
        }
    }

    const byId = (a, b) => a.id.localeCompare(b.id);
    existing.sort(byId);
    newFailures.sort(byId);
    fixed.sort(byId);
    inconclusive.sort(byId);

    return { existing, newFailures, fixed, inconclusive };
}

if (require.main === module) {
    const args = process.argv.slice(2);
    if (args[0] === "--build-manifest") {
        const inputPath = args[1];
        const outputPath = args[2];
        if (!inputPath || !outputPath) {
            console.error("Usage: node pr-ci-comparison.js --build-manifest <input> <output>");
            process.exit(1);
        }
        const raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));
        const manifest = buildJestFailureManifest(raw, {
            workspaceRoot: process.env.GITHUB_WORKSPACE || process.cwd(),
            sha: process.env.GITHUB_SHA || null
        });
        fs.writeFileSync(outputPath, JSON.stringify(manifest));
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
    compareManifests
};
