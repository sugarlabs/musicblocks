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
const zlib = require("zlib");

const COMPARISON_MARKER = "<!-- pr-ci-comparison:v1 -->";
const RECHECK_NOTE_START = "<!-- recheck-note:start -->";
const RECHECK_NOTE_END = "<!-- recheck-note:end -->";
const RECHECK_HEADING = "### CI Recheck";
const REBASE_TITLE = "Please rebase your PR";
const WARNING_TITLE = "Don't merge yet";
const TRUSTED_BOT_AUTHOR = "github-actions[bot]";
const MANIFEST_ARTIFACT_NAME = "jest-failure-manifest";
const MANIFEST_ARTIFACT_PREFIX = "failure-manifest-";
const MANIFEST_FILE_NAME = "jest-failure-manifest.json";
const UNIFIED_MANIFEST_FILE_NAME = "failure-manifest.json";
const FAILED_CONCLUSIONS = new Set(["failure", "timed_out"]);
const VALID_BASELINE_CONCLUSIONS = new Set(["success", "failure"]);
const AGGREGATOR_JOB_NAMES = new Set(["CI passed"]);
const STRUCTURED_JOB_MAP = {
    "Jest tests & coverage": "Jest",
    "Lint & format-check changed JS files": "Lint"
};
const MAX_DISPLAY_ITEMS = 15;
const MAX_ERROR_PREVIEW_LENGTH = 160;
// Bump whenever normalizeErrorMessage changes, so old and new hashes are never compared.
const FINGERPRINT_VERSION = 2;
const MAX_COMMENT_LENGTH = 60000;
const MAX_MANIFEST_BYTES = 5 * 1024 * 1024;
const KNOWN_ROOT_DIRS = ["js/", "planet/", ".github/", "scripts/", "test/", "cypress/"];
const SKIPPED_STATUSES = new Set(["pending", "todo", "disabled"]);
const ANSI_ESCAPE_RE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, "g");
const SUITE_EXEC_ERROR_RE = /^\s*●\s+Test suite failed to run\b/m;
// Babel reports syntax errors as `SyntaxError: <path>.js: <message> (12:3)`. Only a full path may
// contain spaces, so a message that merely mentions a file keeps its values.
const SYNTAX_ERROR_POSITION_RE =
    /^(\s*SyntaxError: (?:(?:<workspace>|[A-Za-z]:)?\/[^:]+|[^:\s]+)\.(?:[cm]?[jt]sx?|json): .*)\(\d+:\d+\)\s*$/;
const SOURCE_LOCATION_RE = /(\.(?:[cm]?[jt]sx?|json|html)):\d+(?::\d+)?\b/g;
// Tests that start a local server get a random port on 127.0.0.1, which shows up in connection
// errors. Ports anywhere else can be the value under test, so they are kept.
const CONNECTION_ERROR_RE = /\b(?:connect|listen) E[A-Z]+\b/;
const LOCAL_PORT_RE = /\b(127\.0\.0\.1):\d+\b/g;
const CODE_FRAME_MARKER_RE = /^\s*>\s*(\d+)\s*\|/;
const CODE_FRAME_NUMBERED_RE = /^\s*(\d+)\s*\|/;
const CODE_FRAME_CARET_RE = /^\s*\|[\s^]*$/;

/**
 * Escapes `<` and normalizes whitespace/backticks in untrusted strings so PR-controlled
 * test or job names cannot forge HTML markers or break Markdown formatting.
 *
 * @param {string} value - Raw untrusted string.
 * @returns {string} Sanitized single-line Markdown text.
 */
function sanitizeText(value) {
    if (typeof value !== "string") {
        return "";
    }
    return value
        .replace(/[\r\n]+/g, " ")
        .replace(/</g, "&lt;")
        .replace(/`/g, "'")
        .trim();
}

function escapeMarkdownLabel(value) {
    return sanitizeText(value)
        .replace(/([\\[\]])/g, "\\$1")
        .replace(/@/g, "&#64;");
}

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
 * Removes the source lines Jest prints around an error, keeping the failing line marked with
 * `>`. Only carets and lines numbered in sequence from the marker belong to a code frame, so
 * other text containing `|` is kept.
 *
 * @param {Array<string>} lines - Non-empty lines of a failure message.
 * @returns {Array<string>} Lines without code-frame context or marker line numbers.
 */
function stripCodeFrameContext(lines) {
    const context = new Set();
    const markers = new Set();
    lines.forEach((line, index) => {
        const marker = CODE_FRAME_MARKER_RE.exec(line);
        if (!marker) {
            return;
        }
        for (const step of [-1, 1]) {
            let expected = Number(marker[1]) + step;
            for (let i = index + step; i >= 0 && i < lines.length; i += step) {
                const numbered = CODE_FRAME_NUMBERED_RE.exec(lines[i]);
                if (numbered && Number(numbered[1]) === expected) {
                    expected += step;
                } else if (!CODE_FRAME_CARET_RE.test(lines[i])) {
                    break;
                }
                context.add(i);
                markers.add(index);
            }
        }
    });
    return lines
        .map((line, index) =>
            markers.has(index) ? line.replace(CODE_FRAME_MARKER_RE, "> |") : line
        )
        .filter((_line, index) => !context.has(index));
}

/**
 * Splits a Jest failure message into lines without the parts that move between runs:
 * ANSI codes, workspace paths, stack frames, and source locations. Numbers that belong to
 * the error itself (expected/received values, ratios, timeouts) are kept.
 *
 * @param {string|Array<string>} failureMessages - Raw Jest failure message(s).
 * @param {string} [workspaceRoot] - Workspace root directory path.
 * @returns {Array<string>} Cleaned, non-empty lines.
 */
function getStableErrorLines(failureMessages, workspaceRoot) {
    const raw = Array.isArray(failureMessages)
        ? failureMessages.filter(Boolean).join("\n")
        : typeof failureMessages === "string"
          ? failureMessages
          : "";

    let text = raw.replace(ANSI_ESCAPE_RE, "").replace(/\\/g, "/");
    if (typeof workspaceRoot === "string" && workspaceRoot.trim().length > 0) {
        const posixRoot = workspaceRoot.replace(/\\/g, "/").replace(/\/+$/, "");
        if (posixRoot) {
            text = text.split(posixRoot).join("<workspace>");
        }
    }

    const lines = stripCodeFrameContext(text.split(/\r?\n/).filter(line => line.trim()));
    const withoutStack = lines.filter(line => !/^\s*at\s+/.test(line));

    return (withoutStack.length > 0 ? withoutStack : lines).map(line => {
        let stable = line.replace(SYNTAX_ERROR_POSITION_RE, "$1");
        if (CONNECTION_ERROR_RE.test(line)) {
            stable = stable.replace(LOCAL_PORT_RE, "$1");
        }
        return stable.replace(SOURCE_LOCATION_RE, "$1");
    });
}

/**
 * Normalizes failure text into a single line for stable error fingerprinting.
 *
 * @param {string|Array<string>} failureMessages - Raw Jest failure message(s).
 * @param {string} [workspaceRoot] - Workspace root directory path.
 * @returns {string} Normalized error text.
 */
function normalizeErrorMessage(failureMessages, workspaceRoot) {
    return getStableErrorLines(failureMessages, workspaceRoot)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
}

function clipText(text, maxLength) {
    const chars = Array.from(text.replace(/\s+/g, " ").trim());
    return chars.length > maxLength
        ? `${chars
              .slice(0, maxLength - 1)
              .join("")
              .trimEnd()}…`
        : chars.join("");
}

/**
 * Picks a short, readable summary of a Jest failure for the PR comment. Display only:
 * use computeErrorFingerprint to decide whether two errors match.
 *
 * @param {string|Array<string>} failureMessages - Raw Jest failure message(s).
 * @param {string} [workspaceRoot] - Workspace root directory path.
 * @returns {string|null} Single-line preview, or null if no failure text was present.
 */
function buildErrorPreview(failureMessages, workspaceRoot) {
    const lines = getStableErrorLines(failureMessages, workspaceRoot)
        .map(line => line.replace(/<workspace>\/?/g, "").trim())
        .filter(line => line && !SUITE_EXEC_ERROR_RE.test(line));
    if (lines.length === 0) {
        return null;
    }

    // Prefer the values over `expect(received).toBe(expected)`, which says little on its own.
    const pickPair = (first, second) =>
        [lines.find(line => first.test(line)), lines.find(line => second.test(line))].filter(
            Boolean
        );
    let parts = pickPair(/^Expected[^:]*:\s*\S/, /^Received[^:]*:\s*\S/);
    if (parts.length === 0) {
        parts = pickPair(/^-\s+(?!Expected\b|Snapshot\b)\S/, /^\+\s+(?!Received\b)\S/);
    }
    if (parts.length === 0) {
        parts = [lines[0]];
    }

    // Share the space, so a long expected value cannot push out the received one.
    const separator = ", ";
    const budget = Math.floor(
        (MAX_ERROR_PREVIEW_LENGTH - separator.length * (parts.length - 1)) / parts.length
    );
    return parts.map(part => clipText(part.replace(/,$/, ""), budget)).join(separator);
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
    const duplicates = {};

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
                        item.errorPreview = buildErrorPreview(
                            assertion.failureMessages,
                            workspaceRoot
                        );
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

        for (const [baseKey, count] of titleCounts) {
            if (count > 1) {
                duplicates[hashId(baseKey)] = count;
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
                    item.errorPreview = buildErrorPreview(
                        suiteExecErrorText || suite.message,
                        workspaceRoot
                    );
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
        fingerprintVersion: FINGERPRINT_VERSION,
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
        passedHashes: Array.from(passedHashSet).sort(),
        duplicates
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
        // Manifests from PRs are untrusted, so enforce the length limit again here.
        if (typeof item.errorPreview === "string" && item.errorPreview.trim()) {
            entry.errorPreview = clipText(item.errorPreview, MAX_ERROR_PREVIEW_LENGTH);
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
    for (const key of ["skipped", "executedFiles", "passedHashes", "passedJobs"]) {
        if (Array.isArray(parsed[key])) {
            result[key] = parsed[key].filter(v => typeof v === "string");
        }
    }
    if (Number.isInteger(parsed.fingerprintVersion)) {
        result.fingerprintVersion = parsed.fingerprintVersion;
    }
    if (parsed.duplicates && typeof parsed.duplicates === "object") {
        result.duplicates = Object.fromEntries(
            Object.entries(parsed.duplicates).filter(
                ([, count]) => Number.isSafeInteger(count) && count > 1
            )
        );
    }
    return result;
}

/**
 * Extracts a single named file from a ZIP archive buffer using the Central Directory.
 * Handles streaming data-descriptor ZIPs from `actions/upload-artifact` v4 with zero dependencies.
 *
 * @param {Buffer|ArrayBuffer|Uint8Array} data - Raw ZIP archive bytes.
 * @param {string} targetFileName - Exact or basename-matching entry name to extract.
 * @returns {Buffer} Uncompressed file contents.
 */
function extractFileFromZipBuffer(data, targetFileName) {
    const buf = Buffer.isBuffer(data)
        ? data
        : data instanceof ArrayBuffer
          ? Buffer.from(data)
          : Buffer.from(data.buffer, data.byteOffset, data.byteLength);

    const minEocdOffset = Math.max(0, buf.length - 65557);
    let eocdOffset = -1;
    for (let i = buf.length - 22; i >= minEocdOffset; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error("Invalid ZIP archive: End of Central Directory not found.");
    }

    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    let cursor = cdOffset;

    for (let i = 0; i < totalEntries; i++) {
        if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) {
            throw new Error("Invalid ZIP archive: corrupt Central Directory header.");
        }

        const compressionMethod = buf.readUInt16LE(cursor + 10);
        const compressedSize = buf.readUInt32LE(cursor + 20);
        const uncompressedSize = buf.readUInt32LE(cursor + 24);
        const nameLen = buf.readUInt16LE(cursor + 28);
        const extraLen = buf.readUInt16LE(cursor + 30);
        const commentLen = buf.readUInt16LE(cursor + 32);
        const localHeaderOffset = buf.readUInt32LE(cursor + 42);

        const entryName = buf.toString("utf8", cursor + 46, cursor + 46 + nameLen);
        cursor += 46 + nameLen + extraLen + commentLen;

        if (entryName !== targetFileName && path.posix.basename(entryName) !== targetFileName) {
            continue;
        }

        if (uncompressedSize > MAX_MANIFEST_BYTES) {
            throw new Error(
                `Manifest entry exceeds max allowed size (${uncompressedSize} > ${MAX_MANIFEST_BYTES}).`
            );
        }

        if (
            localHeaderOffset + 30 > buf.length ||
            buf.readUInt32LE(localHeaderOffset) !== 0x04034b50
        ) {
            throw new Error("Invalid ZIP archive: corrupt Local File Header.");
        }

        const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
        const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
        const dataEnd = dataStart + compressedSize;

        if (dataEnd > buf.length) {
            throw new Error("Invalid ZIP archive: entry data extends past EOF.");
        }

        const compressedSlice = buf.subarray(dataStart, dataEnd);
        if (compressionMethod === 0) {
            if (compressedSize > MAX_MANIFEST_BYTES || compressedSize !== uncompressedSize) {
                throw new Error(
                    "Invalid ZIP archive: stored entry size mismatch or exceeds limit."
                );
            }
            return Buffer.from(compressedSlice);
        }
        if (compressionMethod === 8) {
            return zlib.inflateRawSync(compressedSlice, { maxOutputLength: MAX_MANIFEST_BYTES });
        }
        throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
    }

    throw new Error(`File '${targetFileName}' not found in artifact ZIP.`);
}

/**
 * Appends job-level failure items for failed CI jobs that do not have structured
 * per-item manifests (e.g. Cypress E2E, Security audit, Build, Mutation testing).
 *
 * @param {Object} manifest - Manifest object with `failures` array.
 * @param {Array<Object>} failedJobs - Failed jobs from GitHub Actions API.
 * @param {Array<string>} [passedJobs] - Job names that completed with `success`.
 * @returns {Object} Enriched manifest with job-level failures included.
 */
function appendJobLevelFailures(manifest, failedJobs, passedJobs) {
    const existing = Array.isArray(manifest && manifest.failures) ? manifest.failures : [];
    const presentJobs = new Set(existing.map(item => item.job));
    const merged = new Map(existing.map(item => [getItemKey(item), item]));

    for (const job of Array.isArray(failedJobs) ? failedJobs : []) {
        if (!job || !job.name || AGGREGATOR_JOB_NAMES.has(job.name)) {
            continue;
        }
        const structuredName = STRUCTURED_JOB_MAP[job.name];
        if (structuredName && presentJobs.has(structuredName)) {
            continue;
        }
        const id = `job :: ${job.name}`;
        if (!merged.has(id)) {
            merged.set(id, {
                id,
                job: job.name,
                file: "",
                title: "job failure",
                kind: "job"
            });
        }
    }

    const enriched = {
        ...(manifest || { schemaVersion: 2 }),
        failures: Array.from(merged.values()).sort(
            (a, b) => a.id.localeCompare(b.id) || (a.key || "").localeCompare(b.key || "")
        )
    };
    const resolvedPassedJobs = Array.isArray(passedJobs)
        ? passedJobs
        : Array.isArray(manifest && manifest.passedJobs)
          ? manifest.passedJobs
          : [];
    enriched.passedJobs = Array.from(
        new Set(
            resolvedPassedJobs.filter(
                name => typeof name === "string" && !AGGREGATOR_JOB_NAMES.has(name)
            )
        )
    ).sort();
    return enriched;
}

function getItemKey(item) {
    return typeof item.key === "string" && item.key.length > 0 ? item.key : item.id;
}

// Manifests written before fingerprintVersion existed used the first normalization.
function haveComparableFingerprints(masterManifest, prManifest) {
    const versionOf = manifest => (manifest && manifest.fingerprintVersion) || 1;
    return versionOf(masterManifest) === versionOf(prManifest);
}

// Returns the identity shared by every test with the same file, suites, and title, or null for
// failures that are not single tests (jobs, suite errors).
function getDuplicateBaseKey(key) {
    if (!key.startsWith('["assertion",')) {
        return null;
    }
    try {
        return JSON.stringify(JSON.parse(key).slice(0, 4));
    } catch {
        return null;
    }
}

// Stops at the first copy without a recorded pass, so a made-up count in a PR report costs nothing.
function didEveryCopyPass(baseKey, count, passedHashes) {
    const parts = JSON.parse(baseKey);
    for (let copy = 1; copy <= count; copy++) {
        const key = copy === 1 ? baseKey : JSON.stringify([...parts, copy]);
        if (!passedHashes.has(hashId(key))) {
            return false;
        }
    }
    return true;
}

/**
 * Classifies failures of tests that share one name. Jest gives them no stable identity, and
 * their "(#2)" position shifts when a test is added or removed, so they are matched by error
 * instead of position. Whatever cannot be matched is `inconclusive`, never "fixed".
 *
 * Handled entries are removed from both maps; the rest is left to the normal comparison.
 *
 * @param {Map<string, Object>} masterMap - `master` failures by identity.
 * @param {Map<string, Object>} prMap - PR failures by identity.
 * @param {Object} masterManifest - Baseline manifest from `master`.
 * @param {Object} prManifest - PR manifest.
 * @returns {{existing: Array<Object>, newFailures: Array<Object>, inconclusive: Array<Object>}} Classified failures.
 */
function classifyDuplicateFailures(masterMap, prMap, masterManifest, prManifest) {
    const result = { existing: [], newFailures: [], inconclusive: [] };
    const countIn = (manifest, hash) =>
        manifest && manifest.duplicates ? manifest.duplicates[hash] || 1 : null;
    const groups = new Map();
    for (const [side, map] of [
        ["master", masterMap],
        ["pr", prMap]
    ]) {
        for (const key of map.keys()) {
            const baseKey = getDuplicateBaseKey(key);
            if (!baseKey) {
                continue;
            }
            const group = groups.get(baseKey) || { master: [], pr: [], hasSuffix: false };
            group[side].push(key);
            group.hasSuffix = group.hasSuffix || key !== baseKey;
            groups.set(baseKey, group);
        }
    }

    const comparable = haveComparableFingerprints(masterManifest, prManifest);
    const prPassedHashes = new Set((prManifest && prManifest.passedHashes) || []);
    const unclear = item => ({ ...item, reason: "duplicate_name" });

    for (const [baseKey, group] of groups) {
        const hash = hashId(baseKey);
        const masterCount = countIn(masterManifest, hash);
        const prCount = countIn(prManifest, hash);
        const isDuplicate = group.hasSuffix || masterCount > 1 || prCount > 1;
        // Without failures on master, every PR failure is new.
        if (!isDuplicate || group.master.length === 0) {
            continue;
        }
        if (group.pr.length === 0) {
            // A pass only proves a fix if no test with this name was removed or skipped.
            const allPassed =
                prCount !== null &&
                masterCount !== null &&
                prCount >= masterCount &&
                didEveryCopyPass(baseKey, prCount, prPassedHashes);
            for (const key of group.master) {
                if (!allPassed && prPassedHashes.has(hashId(key))) {
                    result.inconclusive.push(unclear(masterMap.get(key)));
                    masterMap.delete(key);
                }
            }
            continue;
        }

        const masterLeft = group.master.map(key => masterMap.get(key));
        const prLeft = [];
        for (const key of group.pr) {
            const prItem = prMap.get(key);
            const match = comparable
                ? masterLeft.findIndex(
                      item =>
                          item.errorFingerprint && item.errorFingerprint === prItem.errorFingerprint
                  )
                : -1;
            if (match === -1) {
                prLeft.push(prItem);
            } else {
                masterMap.delete(getItemKey(masterLeft[match]));
                masterLeft.splice(match, 1);
                prMap.delete(key);
                result.existing.push(prItem);
            }
        }

        // Every leftover master failure stays unverified. If more copies fail in the PR than on
        // master, the extra ones must be new, even though their names cannot tell which.
        masterLeft.forEach((masterItem, index) => {
            const prItem = prLeft[index];
            result.inconclusive.push(
                unclear(
                    prItem ? { ...prItem, masterErrorPreview: masterItem.errorPreview } : masterItem
                )
            );
        });
        result.newFailures.push(...prLeft.slice(masterLeft.length));
        group.master.forEach(key => masterMap.delete(key));
        group.pr.forEach(key => prMap.delete(key));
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
    const hasPassedJobs = Array.isArray(prManifest && prManifest.passedJobs);
    const prPassedJobs = new Set(hasPassedJobs ? prManifest.passedJobs : []);

    const { existing, newFailures, inconclusive } = classifyDuplicateFailures(
        masterMap,
        prMap,
        masterManifest,
        prManifest
    );
    const fixed = [];
    const comparableFingerprints = haveComparableFingerprints(masterManifest, prManifest);

    for (const [key, prItem] of prMap.entries()) {
        if (masterMap.has(key)) {
            const masterItem = masterMap.get(key);
            // Job-level failures only share a job name and lack per-item/fingerprint details,
            // so matching failures on both sides cannot prove the same root cause.
            if (
                prItem.kind === "job" &&
                !(masterItem.errorFingerprint && prItem.errorFingerprint)
            ) {
                inconclusive.push({ ...prItem, reason: "job_not_comparable" });
                continue;
            }
            const hasBothErrors = Boolean(masterItem.errorFingerprint && prItem.errorFingerprint);
            if (hasBothErrors && !comparableFingerprints) {
                existing.push({ ...prItem, errorNotCompared: true });
            } else if (hasBothErrors && masterItem.errorFingerprint !== prItem.errorFingerprint) {
                const changed = { ...prItem, errorChanged: true };
                if (masterItem.errorPreview) {
                    changed.masterErrorPreview = masterItem.errorPreview;
                }
                existing.push(changed);
            } else {
                existing.push(prItem);
            }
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
        } else if (masterItem.kind === "job") {
            if (hasPassedJobs && !prPassedJobs.has(masterItem.job)) {
                inconclusive.push({ ...masterItem, reason: "job_not_succeeded" });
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

const REASON_LABELS = {
    skipped: "skipped",
    suite_error: "suite error",
    file_not_run: "file not run",
    test_not_found: "not found / deleted",
    missing_execution_evidence: "missing execution evidence",
    job_not_succeeded: "job did not succeed",
    job_not_comparable: "not comparable (job-level only)",
    master_jobs_unavailable: "master job statuses unavailable",
    duplicate_name: "several tests share this name"
};

// Inside backticks GitHub shows `&lt;` literally, so keep `<` readable and only break up `<!--`.
function formatErrorPreview(value) {
    return `\`${sanitizeText(value).replace(/&lt;(?!!--)/g, "<")}\``;
}

function formatErrorPreviewLines(item) {
    if (item.masterErrorPreview && item.errorPreview) {
        return [
            `  - On \`master\`: ${formatErrorPreview(item.masterErrorPreview)}`,
            `  - In this PR: ${formatErrorPreview(item.errorPreview)}`
        ];
    }
    return item.errorPreview ? [`  - ${formatErrorPreview(item.errorPreview)}`] : [];
}

/**
 * Formats a message as a coloured GitHub alert with a title, so it stands out from other comments.
 *
 * @param {string} type - NOTE, TIP, IMPORTANT, WARNING or CAUTION.
 * @param {string} title - Short title.
 * @param {Array<string>} lines - Markdown lines below the title.
 * @returns {string} Markdown alert.
 */
function formatAlert(type, title, lines) {
    return [`[!${type}]`, `### ${title}`, "", ...lines]
        .map(line => (line ? `> ${line}` : ">"))
        .join("\n");
}

// Mentions the author, except for bots such as Dependabot.
function getAuthorMention(pr) {
    return pr && pr.user && pr.user.login && pr.user.type !== "Bot" ? `@${pr.user.login}` : null;
}

function wrapNote(note) {
    return `${RECHECK_NOTE_START}\n${note}\n${RECHECK_NOTE_END}`;
}

/**
 * Shortens a comment between lines, so a cut never leaves an open code span or section.
 *
 * @param {string} body - Assembled Markdown comment.
 * @returns {string} Comment that fits within MAX_COMMENT_LENGTH.
 */
function truncateComment(body) {
    if (body.length <= MAX_COMMENT_LENGTH) {
        return body;
    }
    const kept = body.slice(0, body.lastIndexOf("\n", MAX_COMMENT_LENGTH - 100));
    const isSectionOpen = kept.lastIndexOf("\n<details") > kept.lastIndexOf("\n</details>");
    const closing = isSectionOpen ? "\n\n</details>" : "";
    return `${kept}${closing}\n\n_...output truncated due to length._`;
}

/**
 * Formats a collapsible list section for one failure category.
 *
 * @param {string} summaryLabel - Collapsible section summary label.
 * @param {Array<Object>} items - Failures in this category.
 * @param {Object} [options] - Formatting options.
 * @param {boolean} [options.open] - Whether `<details>` starts expanded.
 * @param {number} [options.maxItems] - Maximum items to render before truncating.
 * @returns {string} Markdown `<details>` block (or empty string if no items).
 */
function formatFailureSection(
    summaryLabel,
    items,
    { open = false, maxItems = MAX_DISPLAY_ITEMS } = {}
) {
    if (!Array.isArray(items) || items.length === 0) {
        return "";
    }
    const openAttr = open ? " open" : "";
    const displayed = items.slice(0, maxItems);
    const lines = displayed.flatMap(item => {
        const job = escapeMarkdownLabel(item.job || "CI");
        const tags = [];
        if (item.errorChanged) {
            tags.push("error changed");
        }
        if (item.errorNotCompared) {
            tags.push("error not compared");
        }
        if (item.reason) {
            tags.push(REASON_LABELS[item.reason] || sanitizeText(item.reason));
        }
        const suffix = tags.length > 0 ? ` _(${tags.join(", ")})_` : "";
        if (item.kind === "job") {
            return `- **[${job}]** \`${sanitizeText(item.title)}\`${suffix}`;
        }
        return [
            `- **[${job}]** \`${sanitizeText(item.file)}\` — \`${sanitizeText(item.title)}\`${suffix}`,
            ...formatErrorPreviewLines(item)
        ];
    });
    if (items.length > maxItems) {
        lines.push(`- _...and ${items.length - maxItems} more_`);
    }
    return [
        `<details${openAttr}>`,
        `<summary>${summaryLabel} (${items.length})</summary>`,
        "",
        ...lines,
        "",
        "</details>"
    ].join("\n");
}

/**
 * Formats failed CI jobs as a Markdown bullet list.
 *
 * @param {Array<Object>} failedJobs - Failed jobs from GitHub Actions API.
 * @returns {Array<string>} Markdown lines.
 */
function formatFailedJobsList(failedJobs, { jobsUnavailable = false } = {}) {
    if (!Array.isArray(failedJobs) || failedJobs.length === 0) {
        return [
            jobsUnavailable
                ? "- _Could not be fetched from GitHub Actions API._"
                : "- _None reported (or run failed before jobs started)._"
        ];
    }
    return failedJobs.map(job => {
        const name = escapeMarkdownLabel(job.name || "Unnamed job") || "Unnamed job";
        const ref = job.htmlUrl ? `[${name}](${job.htmlUrl})` : `**${name}**`;
        const conclusion = job.conclusion ? ` (${sanitizeText(job.conclusion)})` : "";
        return `- ${ref}${conclusion}`;
    });
}

/**
 * Builds the PR comment body when a CI run fails.
 *
 * @param {Object} params - Comparison payload.
 * @returns {string} Markdown comment body.
 */
function formatFailureComment({
    prRun,
    pr,
    masterBaseline,
    diff,
    prManifest,
    failedJobs,
    prJobsUnavailable = false,
    advice = null
}) {
    const prSha = (prRun && prRun.head_sha ? prRun.head_sha : "").slice(0, 7) || "unknown";
    const runRef =
        prRun && prRun.html_url
            ? `[Run #${prRun.run_number || prRun.id}](${prRun.html_url})`
            : `Run #${(prRun && (prRun.run_number || prRun.id)) || "unknown"}`;

    const lines = [
        COMPARISON_MARKER,
        `<!-- run:${String(prRun && prRun.id)} -->`,
        ...(advice ? [wrapNote(advice), ""] : []),
        "### CI Failure Comparison (`master` vs PR)",
        ""
    ];

    const hasExactBaseline = Boolean(masterBaseline && masterBaseline.matchType === "pr-base");
    const isUnverifiedBaseMatch = Boolean(
        masterBaseline && masterBaseline.matchType === "unverified-pr-base"
    );

    if (prManifest && masterBaseline && masterBaseline.manifest && diff) {
        const baselineSha = (masterBaseline.run.head_sha || "").slice(0, 7) || "unknown";
        const baselineRef = masterBaseline.run.html_url
            ? `[${baselineSha}](${masterBaseline.run.html_url})`
            : `\`${baselineSha}\``;
        const baseSha = (pr && pr.base && pr.base.sha ? pr.base.sha : "").slice(0, 7);
        let baselineNote;
        if (hasExactBaseline) {
            baselineNote = `${baselineRef} (PR base commit)`;
        } else if (isUnverifiedBaseMatch) {
            baselineNote = `${baselineRef} (\`pr.base.sha\` \`${baseSha || "unknown"}\`; exact tested \`master\` commit could not be verified)`;
        } else {
            baselineNote = `${baselineRef} (latest \`master\` run; PR base \`${baseSha || "unknown"}\` had no manifest)`;
        }

        const errorChangedCount = diff.existing.filter(item => item.errorChanged).length;
        const errorNotComparedCount = diff.existing.filter(item => item.errorNotCompared).length;
        let verdict;
        let usedJobsFallbackVerdict = false;
        if (isUnverifiedBaseMatch) {
            verdict = `> **Verdict (Inconclusive baseline):** Exact \`master\` commit tested by this PR could not be verified; comparing against \`pr.base.sha\` run ${baselineRef} for reference only — differences below may reflect \`master\` changes rather than this PR.`;
        } else if (!hasExactBaseline) {
            verdict = `> **Verdict (Inconclusive baseline):** Exact baseline for PR base \`${baseSha || "unknown"}\` is unavailable; comparing against latest \`master\` run ${baselineRef} for reference only — differences below may reflect \`master\` changes rather than this PR.`;
        } else if (diff.newFailures.length > 0) {
            verdict = `> **Verdict:** **${diff.newFailures.length} new failure(s)** introduced by this PR.`;
        } else if (errorChangedCount > 0 && diff.inconclusive.length > 0) {
            verdict = `> **Verdict (Needs review / Inconclusive):** No brand-new failing tests, but **${errorChangedCount}** existing failure(s) failed with a different error and **${diff.inconclusive.length}** baseline failure(s) could not be verified.`;
        } else if (errorChangedCount > 0) {
            verdict = `> **Verdict (Needs review):** No brand-new failing tests, but **${errorChangedCount}** existing failure(s) failed with a different error.`;
        } else if (diff.inconclusive.length > 0 && diff.existing.length > 0) {
            verdict = `> **Verdict (Inconclusive):** Existing \`master\` failures remain (no confirmed new failures), and **${diff.inconclusive.length}** baseline failure(s) could not be verified (skipped, deleted, not run, or sharing a test name).`;
        } else if (diff.inconclusive.length > 0) {
            verdict = `> **Verdict (Inconclusive):** No confirmed new failures, but **${diff.inconclusive.length}** baseline failure(s) could not be verified (skipped, deleted, not run, or sharing a test name).`;
        } else if (errorNotComparedCount > 0) {
            verdict = "> **Verdict (Inconclusive):** No brand-new failing tests.";
        } else if (prJobsUnavailable) {
            usedJobsFallbackVerdict = true;
            verdict =
                "> **Verdict (Inconclusive):** PR job statuses could not be fetched from GitHub, so failed non-Jest jobs could not be checked.";
        } else if (diff.existing.length > 0) {
            verdict =
                "> **Verdict:** No new regressions introduced — all failures below already exist on `master`.";
        } else {
            verdict = "> **Verdict:** No CI failures detected in compared checks.";
        }
        if (errorNotComparedCount > 0) {
            verdict += ` The errors of **${errorNotComparedCount}** existing failure(s) could not be compared with \`master\`.`;
        }
        if (prJobsUnavailable && !usedJobsFallbackVerdict) {
            verdict +=
                " PR job statuses could not be fetched, so failed non-Jest jobs may be missing.";
        }

        const baselineLabel = isUnverifiedBaseMatch ? "`pr.base.sha`" : "latest `master`";
        const existingCol = hasExactBaseline ? "Existing on `master`" : `In PR & ${baselineLabel}`;
        const newCol = hasExactBaseline ? "New in PR" : "Only in PR (approx.)";
        const fixedCol = hasExactBaseline ? "Fixed by PR" : `Only on ${baselineLabel}`;

        lines.push(
            verdict,
            "",
            `| ${existingCol} | ${newCol} | ${fixedCol} | Inconclusive |`,
            "| :---: | :---: | :---: | :---: |",
            `| **${diff.existing.length}** | **${diff.newFailures.length}** | **${diff.fixed.length}** | **${diff.inconclusive.length}** |`,
            "",
            `- **PR run:** ${runRef} at \`${prSha}\``,
            `- **Baseline:** \`master\` @ ${baselineNote}`
        );
    } else if (prManifest) {
        lines.push(
            `> **Verdict (Inconclusive):** No \`master\` baseline manifest is available for comparison (${runRef} at \`${prSha}\`).`,
            "",
            `- **PR failures recorded:** **${prManifest.failures.length}**`,
            `- **PR run:** ${runRef} at \`${prSha}\``
        );
    } else {
        lines.push(
            `> **Verdict (Inconclusive):** Failure manifest was not produced for ${runRef} (\`${prSha}\`); showing failed CI jobs only.`
        );
    }

    lines.push(
        "",
        "**Failing CI jobs:**",
        ...formatFailedJobsList(failedJobs, { jobsUnavailable: prJobsUnavailable })
    );

    if (prManifest && diff) {
        const baselineLabel = isUnverifiedBaseMatch ? "`pr.base.sha`" : "latest `master`";
        const newLabel = hasExactBaseline
            ? "New failures introduced by this PR"
            : `Only in PR (vs. ${baselineLabel} — reference only)`;
        const existingLabel = hasExactBaseline
            ? "Already failing on `master`"
            : `Failing in both PR and ${baselineLabel}`;
        const fixedLabel = hasExactBaseline
            ? "Failures fixed by this PR"
            : `Only failing on ${baselineLabel}`;

        const sections = [
            formatFailureSection(newLabel, diff.newFailures, {
                open:
                    hasExactBaseline &&
                    diff.newFailures.length > 0 &&
                    diff.newFailures.length <= MAX_DISPLAY_ITEMS
            }),
            formatFailureSection(existingLabel, diff.existing),
            formatFailureSection(
                "Inconclusive (skipped, deleted, not run, or sharing a test name)",
                diff.inconclusive
            ),
            formatFailureSection(fixedLabel, diff.fixed)
        ].filter(Boolean);

        if (sections.length > 0) {
            lines.push("", ...sections);
        }
    } else if (prManifest && prManifest.failures.length > 0) {
        const section = formatFailureSection("PR failures", prManifest.failures, {
            open: prManifest.failures.length <= MAX_DISPLAY_ITEMS
        });
        if (section) {
            lines.push("", section);
        }
    }

    return truncateComment(lines.join("\n"));
}

/**
 * Builds the PR comment body when a previously failing PR turns green.
 *
 * @param {Object} prRun - Passing `workflow_run` payload.
 * @returns {string} Markdown comment body.
 */
function formatSuccessComment(prRun) {
    const prSha = (prRun && prRun.head_sha ? prRun.head_sha : "").slice(0, 7) || "unknown";
    const runRef =
        prRun && prRun.html_url
            ? `[Run #${prRun.run_number || prRun.id}](${prRun.html_url})`
            : `Run #${(prRun && (prRun.run_number || prRun.id)) || "unknown"}`;

    return [
        COMPARISON_MARKER,
        `<!-- run:${String(prRun && prRun.id)} -->`,
        formatAlert("TIP", "All good now", [
            `CI is now passing on commit \`${prSha}\` (${runRef}). Previous failure comparison is resolved.`
        ])
    ].join("\n");
}

/**
 * Resolves the pull request associated with a `workflow_run` event, including fork PRs
 * where `workflow_run.pull_requests` is empty.
 *
 * @param {Object} params - API client and run metadata.
 * @returns {Promise<Object|null>} Pull request object or null.
 */
async function resolvePullRequest({ github, owner, repo, workflowRun }) {
    const linked = Array.isArray(workflowRun && workflowRun.pull_requests)
        ? workflowRun.pull_requests
        : [];
    if (linked.length > 0 && Number.isFinite(linked[0].number)) {
        const res = await github.rest.pulls.get({
            owner,
            repo,
            pull_number: linked[0].number
        });
        const pr = res && res.data;
        return pr && pr.state === "open" ? pr : null;
    }

    const headSha = workflowRun && workflowRun.head_sha;
    if (!headSha) {
        return null;
    }

    const openPrs = await github.paginate(github.rest.pulls.list, {
        owner,
        repo,
        state: "open",
        per_page: 100
    });
    const headRepo =
        workflowRun && workflowRun.head_repository && workflowRun.head_repository.full_name;
    const headBranch = workflowRun && workflowRun.head_branch;
    const exactMatches = openPrs.filter(pr => {
        if (!pr || !pr.head || pr.head.sha !== headSha) {
            return false;
        }
        const prRepo = pr.head.repo && pr.head.repo.full_name;
        const prBranch = pr.head.ref;
        if (headRepo && prRepo && prRepo !== headRepo) {
            return false;
        }
        if (headBranch && prBranch && prBranch !== headBranch) {
            return false;
        }
        return true;
    });
    const matched = exactMatches.length === 1 ? exactMatches[0] : null;
    if (!matched) {
        return null;
    }

    if (matched.base && matched.base.sha && matched.head && matched.head.sha) {
        return matched;
    }
    const fullPr = await github.rest.pulls.get({
        owner,
        repo,
        pull_number: matched.number
    });
    if (fullPr && fullPr.data) {
        return fullPr.data.state === "open" ? fullPr.data : null;
    }
    return matched;
}

/**
 * Lists failed and succeeded non-aggregator jobs for a workflow run.
 *
 * @param {Object} params - API client and run metadata.
 * @returns {Promise<{failedJobs: Array<Object>, passedJobs: Array<string>}>} Job summaries.
 */
async function fetchRunJobs({ github, owner, repo, runId }) {
    const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRun, {
        owner,
        repo,
        run_id: runId,
        per_page: 100
    });
    const failedJobs = [];
    const passedJobs = [];
    for (const job of jobs) {
        if (!job || !job.name || AGGREGATOR_JOB_NAMES.has(job.name)) {
            continue;
        }
        if (FAILED_CONCLUSIONS.has(job.conclusion)) {
            failedJobs.push({
                name: job.name,
                conclusion: job.conclusion,
                htmlUrl: job.html_url || ""
            });
        } else if (job.conclusion === "success") {
            passedJobs.push(job.name);
        }
    }
    return { failedJobs, passedJobs };
}

/**
 * Downloads the newest artifact per manifest name (`jest-failure-manifest` and `failure-manifest-*`)
 * for a workflow run while preserving execution, fingerprint, and duplicate metadata.
 *
 * @param {Object} params - API client and run metadata.
 * @returns {Promise<Object|null>} Merged manifest or null if none found.
 */
async function downloadManifestForRun({ github, owner, repo, runId }) {
    const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
        owner,
        repo,
        run_id: runId,
        per_page: 100
    });
    const latestByName = new Map();
    for (const item of artifacts) {
        if (
            !item ||
            item.expired ||
            (item.name !== MANIFEST_ARTIFACT_NAME &&
                !(typeof item.name === "string" && item.name.startsWith(MANIFEST_ARTIFACT_PREFIX)))
        ) {
            continue;
        }
        const prev = latestByName.get(item.name);
        if (!prev) {
            latestByName.set(item.name, item);
            continue;
        }
        const prevTime = Date.parse(prev.created_at || "");
        const itemTime = Date.parse(item.created_at || "");
        if (Number.isFinite(itemTime) && Number.isFinite(prevTime) && itemTime !== prevTime) {
            if (itemTime > prevTime) {
                latestByName.set(item.name, item);
            }
        } else if (Number(item.id) > Number(prev.id)) {
            latestByName.set(item.name, item);
        }
    }
    const manifestArtifacts = Array.from(latestByName.values());
    if (manifestArtifacts.length === 0) {
        return null;
    }

    const merged = new Map();
    const skippedSet = new Set();
    const executedFileSet = new Set();
    const passedHashSet = new Set();
    const duplicates = {};
    let hasSkipped = false;
    let hasExecutedFiles = false;
    let hasPassedHashes = false;
    let hasDuplicates = false;
    let manifestSha = null;
    let fingerprintVersion = null;

    for (const artifact of manifestArtifacts) {
        const res = await github.rest.actions.downloadArtifact({
            owner,
            repo,
            artifact_id: artifact.id,
            archive_format: "zip"
        });
        const targetFile =
            artifact.name === MANIFEST_ARTIFACT_NAME
                ? MANIFEST_FILE_NAME
                : UNIFIED_MANIFEST_FILE_NAME;
        let rawBuffer;
        try {
            rawBuffer = extractFileFromZipBuffer(res.data, targetFile);
        } catch {
            rawBuffer = extractFileFromZipBuffer(res.data, MANIFEST_FILE_NAME);
        }
        const parsed = parseManifest(rawBuffer.toString("utf8"));
        for (const item of parsed.failures) {
            const key = getItemKey(item);
            if (!merged.has(key)) {
                merged.set(key, item);
            }
        }
        if (parsed.sha && (!manifestSha || artifact.name === MANIFEST_ARTIFACT_NAME)) {
            manifestSha = parsed.sha;
        }
        if (
            Number.isInteger(parsed.fingerprintVersion) &&
            (fingerprintVersion === null || artifact.name === MANIFEST_ARTIFACT_NAME)
        ) {
            fingerprintVersion = parsed.fingerprintVersion;
        }
        if (parsed.duplicates && typeof parsed.duplicates === "object") {
            hasDuplicates = true;
            for (const [hash, count] of Object.entries(parsed.duplicates)) {
                duplicates[hash] = Math.max(duplicates[hash] || 0, count);
            }
        }
        if (Array.isArray(parsed.skipped)) {
            hasSkipped = true;
            parsed.skipped.forEach(entry => skippedSet.add(entry));
        }
        if (Array.isArray(parsed.executedFiles)) {
            hasExecutedFiles = true;
            parsed.executedFiles.forEach(file => executedFileSet.add(file));
        }
        if (Array.isArray(parsed.passedHashes)) {
            hasPassedHashes = true;
            parsed.passedHashes.forEach(hash => passedHashSet.add(hash));
        }
    }

    const manifest = {
        schemaVersion: 2,
        failures: Array.from(merged.values()).sort(
            (a, b) => a.id.localeCompare(b.id) || (a.key || "").localeCompare(b.key || "")
        )
    };
    if (manifestSha) {
        manifest.sha = manifestSha;
    }
    if (fingerprintVersion !== null) {
        manifest.fingerprintVersion = fingerprintVersion;
    }
    if (hasDuplicates) {
        manifest.duplicates = duplicates;
    }
    if (hasSkipped) {
        manifest.skipped = Array.from(skippedSet).sort();
    }
    if (hasExecutedFiles) {
        manifest.executedFiles = Array.from(executedFileSet).sort();
    }
    if (hasPassedHashes) {
        manifest.passedHashes = Array.from(passedHashSet).sort();
    }
    return manifest;
}

/**
 * Resolves the exact `master` commit SHA that the PR CI run was merged against
 * (`parents[0].sha` of the tested merge commit) rather than a stale `pr.base.sha`.
 *
 * @param {Object} params - API client, PR, run, and PR manifest metadata.
 * @returns {Promise<{sha: string|null, exact: boolean}>} Tested `master` SHA and whether it was verified.
 */
async function resolveTestedBaseSha({ github, owner, repo, pr, workflowRun, prManifest }) {
    const fallbackBaseSha = (pr && pr.base && pr.base.sha) || null;
    const headSha = workflowRun && workflowRun.head_sha;
    const mergeSha =
        (prManifest && prManifest.sha) ||
        (pr && pr.head && pr.head.sha === headSha ? pr.merge_commit_sha : null);

    if (!mergeSha || mergeSha === headSha) {
        return { sha: fallbackBaseSha, exact: false };
    }

    try {
        const res = await github.rest.repos.getCommit({
            owner,
            repo,
            ref: mergeSha
        });
        const parents = Array.isArray(res && res.data && res.data.parents) ? res.data.parents : [];
        if (
            parents.length >= 2 &&
            parents[0] &&
            parents[0].sha &&
            (!headSha || (parents[1] && parents[1].sha === headSha))
        ) {
            return { sha: parents[0].sha, exact: true };
        }
    } catch {
        return { sha: fallbackBaseSha, exact: false };
    }

    return { sha: fallbackBaseSha, exact: false };
}

/**
 * Finds the best `master` baseline run with an available manifest.
 * Prefers the exact tested `master` commit run; falls back to the latest valid `master` run.
 *
 * @param {Object} params - API client and lookup parameters.
 * @returns {Promise<{run: Object, manifest: Object, matchType: string}|null>} Baseline data or null.
 */
async function findBaselineMaster({
    github,
    owner,
    repo,
    workflowId,
    baseSha,
    exactBaseSha = true
}) {
    const expectedRepo = `${owner}/${repo}`;
    let fallback = null;

    for (let page = 1; page <= 3; page++) {
        let res;
        try {
            res = await github.rest.actions.listWorkflowRuns({
                owner,
                repo,
                workflow_id: workflowId,
                branch: "master",
                event: "push",
                status: "completed",
                per_page: 100,
                page
            });
        } catch (err) {
            if (fallback) {
                break;
            }
            throw err;
        }
        const runs = Array.isArray(res && res.data && res.data.workflow_runs)
            ? res.data.workflow_runs
            : [];
        const validRuns = runs.filter(
            run =>
                run &&
                VALID_BASELINE_CONCLUSIONS.has(run.conclusion) &&
                (!run.head_repository || run.head_repository.full_name === expectedRepo)
        );

        if (baseSha) {
            for (const run of validRuns) {
                if (run.head_sha !== baseSha) {
                    continue;
                }
                const manifest = await downloadManifestForRun({
                    github,
                    owner,
                    repo,
                    runId: run.id
                });
                if (manifest) {
                    return {
                        run,
                        manifest,
                        matchType: exactBaseSha ? "pr-base" : "unverified-pr-base"
                    };
                }
            }
        }

        if (!fallback) {
            for (const run of validRuns) {
                if (baseSha && run.head_sha === baseSha) {
                    continue;
                }
                const manifest = await downloadManifestForRun({
                    github,
                    owner,
                    repo,
                    runId: run.id
                });
                if (manifest) {
                    fallback = { run, manifest, matchType: "latest-master" };
                    break;
                }
            }
        }

        if (runs.length < 100) {
            break;
        }
    }

    return fallback;
}

/**
 * Finds the bot's existing sticky comparison comment on a PR, ignoring non-bot comments.
 *
 * @param {Object} params - API client and PR number.
 * @returns {Promise<Object|null>} Existing comment or null.
 */
async function findTrustedComparisonComment({ github, owner, repo, prNumber }) {
    const comments = await github.paginate(github.rest.issues.listComments, {
        owner,
        repo,
        issue_number: prNumber,
        per_page: 100
    });
    for (let i = comments.length - 1; i >= 0; i--) {
        const comment = comments[i];
        if (
            comment &&
            comment.user &&
            comment.user.login === TRUSTED_BOT_AUTHOR &&
            typeof comment.body === "string" &&
            comment.body.includes(COMPARISON_MARKER)
        ) {
            return comment;
        }
    }
    return null;
}

/**
 * Creates or updates the sticky comparison comment on a PR.
 *
 * @param {Object} params - API client, PR number, existing comment, and body.
 * @returns {Promise<string>} `"created"` or `"updated"`.
 */
async function upsertComparisonComment({ github, owner, repo, prNumber, existingComment, body }) {
    if (existingComment && Number.isFinite(existingComment.id)) {
        await github.rest.issues.updateComment({
            owner,
            repo,
            comment_id: existingComment.id,
            body
        });
        return "updated";
    }
    await github.rest.issues.createComment({
        owner,
        repo,
        issue_number: prNumber,
        body
    });
    return "created";
}

/**
 * Tells the author what to do next: fix new failures, wait for master, or rebase. The PR may have
 * been tested on an older master, so shared failures are looked up on the latest one.
 *
 * @param {Object} diff - Result of compareManifests.
 * @param {Object|null} latestManifest - Manifest of the latest finished master run.
 * @param {string|null} [author] - Mention of the PR author.
 * @returns {string|null} Markdown alert, or null when there is no clear advice.
 */
function getAdvice(diff, latestManifest, author = null) {
    const to = author ? `${author}, ` : "";
    const count = diff.newFailures.length;
    if (count > 0) {
        return formatAlert("CAUTION", `This PR has ${count} new failure(s)`, [
            `${to}the failure(s) below happen on this PR but not on \`master\`. Please check them.`
        ]);
    }
    const isOnlyShared =
        diff.existing.length > 0 &&
        !diff.existing.some(item => item.errorChanged || item.errorNotCompared);
    if (!isOnlyShared || !latestManifest) {
        return null;
    }
    const failing = new Set(latestManifest.failures.map(getItemKey));
    const passed = new Set(latestManifest.passedHashes || []);
    const keys = diff.existing.map(getItemKey);
    if (keys.some(key => failing.has(key))) {
        return formatAlert("WARNING", "Hold off on rebasing", [
            `${to}the failing test(s) are broken on \`master\`, **not by this PR**. You don't need to do anything for them now. This comment will be updated when \`master\` is fixed.`
        ]);
    }
    return keys.every(key => passed.has(hashId(key)))
        ? formatAlert("IMPORTANT", REBASE_TITLE, [
              `${to}the failing test(s) already pass on the latest \`master\`. **Rebase on \`master\`** to get the fix.`
          ])
        : null;
}

/**
 * Adds or replaces the recheck note at the top of the bot comment and keeps the comparison below.
 *
 * @param {string|null} body - Current comment, if the PR has one.
 * @param {string} note - New note.
 * @returns {string} Updated comment.
 */
function updateRecheckNote(body, note) {
    const block = wrapNote(note);
    const recheckOnly = `${COMPARISON_MARKER}\n${RECHECK_HEADING}\n\n${block}`;
    if (!body) {
        return recheckOnly;
    }
    const start = body.indexOf(RECHECK_NOTE_START);
    const end = body.indexOf(RECHECK_NOTE_END);
    const rest =
        start !== -1 && end > start
            ? body.slice(0, start) + body.slice(end + RECHECK_NOTE_END.length)
            : body;
    const kept = rest
        .replace(COMPARISON_MARKER, "")
        .split("\n")
        .filter(line => line !== RECHECK_HEADING)
        .join("\n")
        .trim();
    if (!kept) {
        return recheckOnly;
    }
    return truncateComment(`${COMPARISON_MARKER}\n${block}\n\n${kept}`);
}

/**
 * Finds a "Don't merge yet" note that this CI run cannot answer. Running a job again keeps its
 * original merge commit, so a run created before the warning did not test the newer master.
 *
 * @param {Object|null} comment - Current bot comment.
 * @param {Object} workflowRun - CI run that finished.
 * @returns {string|null} Note to keep, or null.
 */
function getNewerWarning(comment, workflowRun) {
    const body = comment ? comment.body : "";
    const start = body.indexOf(RECHECK_NOTE_START);
    const end = body.indexOf(RECHECK_NOTE_END);
    if (start === -1 || end < start) {
        return null;
    }
    const note = body.slice(start + RECHECK_NOTE_START.length, end).trim();
    // The comment's own date changes with every edit, so the note has its own.
    const [, warnedAt] = /<!-- warned-at:(\S+) -->/.exec(note) || [];
    const isNewer = Date.parse(workflowRun.created_at) < Date.parse(warnedAt);
    return isNewer && note.includes(`### ${WARNING_TITLE}`) ? note : null;
}

/**
 * Main handler invoked by `.github/workflows/pr-ci-comparison.yml`.
 *
 * @param {Object} params - `actions/github-script` context objects.
 * @returns {Promise<Object>} Outcome summary for workflow logging and tests.
 */
async function handlePrCiComparison({ github, context, core }) {
    const { owner, repo } = context.repo;
    const workflowRun = context.payload && context.payload.workflow_run;

    if (
        workflowRun &&
        workflowRun.repository &&
        workflowRun.repository.full_name &&
        workflowRun.repository.full_name !== `${owner}/${repo}`
    ) {
        return { action: "ignored-repository" };
    }
    if (!workflowRun || workflowRun.event !== "pull_request") {
        return { action: "ignored-non-pr" };
    }

    const conclusion = workflowRun.conclusion;
    const isSuccess = conclusion === "success";
    const isFailure = FAILED_CONCLUSIONS.has(conclusion);
    if (!isSuccess && !isFailure) {
        return { action: "ignored-conclusion", conclusion };
    }

    const pr = await resolvePullRequest({ github, owner, repo, workflowRun });
    if (!pr) {
        core.info(`No open PR found for head SHA ${workflowRun.head_sha || "unknown"}.`);
        return { action: "no-pr-found" };
    }

    if (pr.head && pr.head.sha !== workflowRun.head_sha) {
        core.info(
            `PR #${pr.number} head moved (${workflowRun.head_sha} -> ${pr.head.sha}); skipping stale run.`
        );
        return { action: "skipped-stale-head", prNumber: pr.number };
    }

    const existingComment = await findTrustedComparisonComment({
        github,
        owner,
        repo,
        prNumber: pr.number
    });

    const newerWarning = getNewerWarning(existingComment, workflowRun);
    if (isSuccess) {
        if (!existingComment) {
            return { action: "skipped-green-no-comment", prNumber: pr.number };
        }
        if (newerWarning) {
            return { action: "kept-recheck-warning", prNumber: pr.number };
        }
        const body = formatSuccessComment(workflowRun);
        const op = await upsertComparisonComment({
            github,
            owner,
            repo,
            prNumber: pr.number,
            existingComment,
            body
        });
        return { action: `${op}-resolved-comment`, prNumber: pr.number };
    }

    const [prJobs, prManifest] = await Promise.all([
        fetchRunJobs({ github, owner, repo, runId: workflowRun.id }).catch(err => {
            core.warning(`Failed to fetch job statuses: ${err.message}`);
            return { failedJobs: [], passedJobs: null, jobsUnavailable: true };
        }),
        downloadManifestForRun({ github, owner, repo, runId: workflowRun.id }).catch(err => {
            core.warning(`Failed to download PR manifest: ${err.message}`);
            return null;
        })
    ]);

    let masterBaseline = null;
    let testedBaseSha = pr.base && pr.base.sha;
    if (prManifest) {
        const resolvedBase = await resolveTestedBaseSha({
            github,
            owner,
            repo,
            pr,
            workflowRun,
            prManifest
        });
        testedBaseSha = resolvedBase.sha;
        masterBaseline = await findBaselineMaster({
            github,
            owner,
            repo,
            workflowId: workflowRun.workflow_id,
            baseSha: testedBaseSha,
            exactBaseSha: resolvedBase.exact
        }).catch(err => {
            core.warning(`Failed to fetch master baseline manifest: ${err.message}`);
            return null;
        });
    }

    let diff = null;
    if (prManifest && masterBaseline) {
        const masterJobs = await fetchRunJobs({
            github,
            owner,
            repo,
            runId: masterBaseline.run.id
        }).catch(err => {
            core.warning(`Failed to fetch master job statuses: ${err.message}`);
            return { failedJobs: [], passedJobs: null, jobsUnavailable: true };
        });
        const enrichedMaster = appendJobLevelFailures(
            masterBaseline.manifest,
            masterJobs.failedJobs,
            masterJobs.passedJobs
        );
        const enrichedPr = appendJobLevelFailures(prManifest, prJobs.failedJobs, prJobs.passedJobs);
        diff = compareManifests(enrichedMaster, enrichedPr);
        if (masterJobs.jobsUnavailable) {
            const remainingNew = [];
            for (const item of diff.newFailures) {
                if (item.kind === "job") {
                    diff.inconclusive.push({ ...item, reason: "master_jobs_unavailable" });
                } else {
                    remainingNew.push(item);
                }
            }
            diff.newFailures = remainingNew;
        }
    }

    let advice = null;
    if (diff && masterBaseline.matchType === "pr-base") {
        const isShared = diff.newFailures.length === 0 && diff.existing.length > 0;
        const latest = isShared
            ? await findBaselineMaster({
                  github,
                  owner,
                  repo,
                  workflowId: workflowRun.workflow_id,
                  baseSha: null
              }).catch(() => null)
            : null;
        advice = getAdvice(diff, latest && latest.manifest, getAuthorMention(pr));
    }

    const effectivePr = testedBaseSha
        ? { ...pr, base: { ...(pr.base || {}), sha: testedBaseSha } }
        : pr;
    const body = formatFailureComment({
        prRun: workflowRun,
        pr: effectivePr,
        masterBaseline,
        diff,
        prManifest,
        failedJobs: prJobs.failedJobs,
        prJobsUnavailable: Boolean(prJobs.jobsUnavailable),
        advice
    });

    const op = await upsertComparisonComment({
        github,
        owner,
        repo,
        prNumber: pr.number,
        existingComment,
        body: newerWarning ? updateRecheckNote(body, newerWarning) : body
    });

    return {
        action: `${op}-failure-comment`,
        prNumber: pr.number,
        baselineMatchType: masterBaseline ? masterBaseline.matchType : null,
        diffCounts: diff
            ? {
                  existing: diff.existing.length,
                  newFailures: diff.newFailures.length,
                  fixed: diff.fixed.length,
                  inconclusive: diff.inconclusive.length
              }
            : null
    };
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
    COMPARISON_MARKER,
    TRUSTED_BOT_AUTHOR,
    MANIFEST_ARTIFACT_NAME,
    MANIFEST_FILE_NAME,
    MAX_DISPLAY_ITEMS,
    hashId,
    sanitizeText,
    normalizeTestFilePath,
    computeErrorFingerprint,
    buildErrorPreview,
    buildJestFailureManifest,
    parseManifest,
    extractFileFromZipBuffer,
    appendJobLevelFailures,
    compareManifests,
    formatFailureSection,
    formatFailureComment,
    formatSuccessComment,
    getItemKey,
    getAdvice,
    formatAlert,
    getAuthorMention,
    REBASE_TITLE,
    WARNING_TITLE,
    updateRecheckNote,
    upsertComparisonComment,
    resolvePullRequest,
    fetchRunJobs,
    downloadManifestForRun,
    resolveTestedBaseSha,
    findBaselineMaster,
    findTrustedComparisonComment,
    handlePrCiComparison,
    runCli
};
