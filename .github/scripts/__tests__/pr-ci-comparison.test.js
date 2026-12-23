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
const os = require("os");
const path = require("path");
const zlib = require("zlib");

const {
    COMPARISON_MARKER,
    MANIFEST_FILE_NAME,
    hashId,
    sanitizeText,
    normalizeTestFilePath,
    computeErrorFingerprint,
    buildJestFailureManifest,
    parseManifest,
    extractFileFromZipBuffer,
    appendJobLevelFailures,
    compareManifests,
    formatFailureComment,
    formatSuccessComment,
    runCli
} = require("../pr-ci-comparison");

function buildTestZip(entries, { compressed = true, omitLfhSizes = false } = {}) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const { name, content } of entries) {
        const nameBuf = Buffer.from(name, "utf8");
        const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
        const payloadBuf = compressed ? zlib.deflateRawSync(rawBuf) : rawBuf;
        const method = compressed ? 8 : 0;

        const lfh = Buffer.alloc(30);
        lfh.writeUInt32LE(0x04034b50, 0);
        lfh.writeUInt16LE(20, 4);
        lfh.writeUInt16LE(omitLfhSizes ? 0x08 : 0, 6);
        lfh.writeUInt16LE(method, 8);
        lfh.writeUInt32LE(omitLfhSizes ? 0 : payloadBuf.length, 18);
        lfh.writeUInt32LE(omitLfhSizes ? 0 : rawBuf.length, 22);
        lfh.writeUInt16LE(nameBuf.length, 26);

        localParts.push(lfh, nameBuf, payloadBuf);

        const cd = Buffer.alloc(46);
        cd.writeUInt32LE(0x02014b50, 0);
        cd.writeUInt16LE(20, 4);
        cd.writeUInt16LE(20, 6);
        cd.writeUInt16LE(omitLfhSizes ? 0x08 : 0, 8);
        cd.writeUInt16LE(method, 10);
        cd.writeUInt32LE(payloadBuf.length, 20);
        cd.writeUInt32LE(rawBuf.length, 24);
        cd.writeUInt16LE(nameBuf.length, 28);
        cd.writeUInt32LE(offset, 42);

        centralParts.push(cd, nameBuf);
        offset += lfh.length + nameBuf.length + payloadBuf.length;
    }

    const centralDir = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralDir.length, 12);
    eocd.writeUInt32LE(offset, 16);

    return Buffer.concat([...localParts, centralDir, eocd]);
}

describe("pr-ci-comparison (PR 1A manifest & diff)", () => {
    describe("normalizeTestFilePath", () => {
        test("strips Linux and Windows workspace prefixes and falls back to repo roots", () => {
            expect(
                normalizeTestFilePath(
                    "/home/runner/work/musicblocks/musicblocks/js/__tests__/midi.test.js",
                    "/home/runner/work/musicblocks/musicblocks"
                )
            ).toBe("js/__tests__/midi.test.js");

            expect(
                normalizeTestFilePath(
                    "D:\\a\\musicblocks\\musicblocks\\planet\\js\\__tests__\\sync.test.js",
                    "D:\\a\\musicblocks\\musicblocks"
                )
            ).toBe("planet/js/__tests__/sync.test.js");

            expect(
                normalizeTestFilePath(
                    "/Users/someone/dev/fork-name/js/__tests__/blocks.test.js",
                    "/home/runner/work/musicblocks/musicblocks"
                )
            ).toBe("js/__tests__/blocks.test.js");

            expect(normalizeTestFilePath("/outside/planet/js/__tests__/sync.test.js", "/ws")).toBe(
                "planet/js/__tests__/sync.test.js"
            );

            expect(normalizeTestFilePath("/outside/js/__tests__/sync.test.js", "/ws")).toBe(
                "js/__tests__/sync.test.js"
            );

            expect(normalizeTestFilePath("")).toBe("unknown-test-file");
        });
    });

    describe("computeErrorFingerprint", () => {
        test("is stable across ANSI codes, OS paths, and stack line shifts, and differs on new errors", () => {
            const esc = String.fromCharCode(27);
            const linuxErr = [
                `${esc}[31mError: expect(received).toBe(expected)${esc}[39m\nExpected: 120\nReceived: 100\n    at Object.<anonymous> (/ws/js/__tests__/midi.test.js:42:17)`
            ];
            const winErr = [
                "Error: expect(received).toBe(expected)\nExpected: 120\nReceived: 100\n    at Object.<anonymous> (D:\\a\\repo\\js\\__tests__\\midi.test.js:99:5)"
            ];
            const differentErr = ["TypeError: Cannot read properties of undefined (reading 'bpm')"];

            const fpLinux = computeErrorFingerprint(linuxErr, "/ws");
            const fpWin = computeErrorFingerprint(winErr, "D:\\a\\repo");
            const fpDiff = computeErrorFingerprint(differentErr, "/ws");

            expect(fpLinux).toMatch(/^[a-f0-9]{16}$/);
            expect(fpLinux).toBe(fpWin);
            expect(fpDiff).not.toBe(fpLinux);
            expect(computeErrorFingerprint([])).toBeNull();
        });
    });

    describe("buildJestFailureManifest & parseManifest", () => {
        test("extracts failures, suite crashes, skipped IDs, executedFiles, and passedHashes without stack traces", () => {
            const raw = {
                numTotalTests: 5,
                numPassedTests: 1,
                numFailedTests: 2,
                testResults: [
                    {
                        name: "/ws/js/__tests__/a.test.js",
                        status: "failed",
                        assertionResults: [
                            {
                                ancestorTitles: ["A"],
                                title: "passes",
                                status: "passed",
                                failureMessages: []
                            },
                            {
                                ancestorTitles: ["A"],
                                title: "skipped one",
                                status: "pending",
                                failureMessages: []
                            },
                            {
                                ancestorTitles: ["A", "nested"],
                                title: "fails here",
                                status: "failed",
                                failureMessages: [
                                    "Error: huge stack trace\n  at Object.<anonymous> (/ws/js/__tests__/a.test.js:12:3)"
                                ]
                            }
                        ]
                    },
                    {
                        name: "/ws/js/__tests__/crashed.test.js",
                        status: "failed",
                        message: "SyntaxError: Unexpected token",
                        assertionResults: []
                    }
                ]
            };

            const manifest = buildJestFailureManifest(raw, { workspaceRoot: "/ws", sha: "abc123" });
            const serialized = JSON.stringify(manifest);

            const passKey = JSON.stringify([
                "assertion",
                "js/__tests__/a.test.js",
                ["A"],
                "passes"
            ]);
            const skipKey = JSON.stringify([
                "assertion",
                "js/__tests__/a.test.js",
                ["A"],
                "skipped one"
            ]);
            const failKey = JSON.stringify([
                "assertion",
                "js/__tests__/a.test.js",
                ["A", "nested"],
                "fails here"
            ]);
            const suiteErrKey = JSON.stringify(["suite_error", "js/__tests__/crashed.test.js"]);

            expect(serialized).not.toContain("at Object.<anonymous>");
            expect(manifest.schemaVersion).toBe(2);
            expect(manifest.sha).toBe("abc123");
            expect(manifest.executedFiles).toEqual(["js/__tests__/a.test.js"]);
            expect(manifest.skipped).toEqual([skipKey]);
            expect(manifest.passedHashes).toEqual([hashId(passKey)]);
            expect(manifest.failures).toEqual([
                {
                    id: "jest :: js/__tests__/a.test.js :: A > nested > fails here",
                    key: failKey,
                    job: "Jest",
                    file: "js/__tests__/a.test.js",
                    title: "A > nested > fails here",
                    kind: "assertion",
                    errorFingerprint: expect.stringMatching(/^[a-f0-9]{16}$/)
                },
                {
                    id: "jest :: js/__tests__/crashed.test.js :: [suite error]",
                    key: suiteErrKey,
                    job: "Jest",
                    file: "js/__tests__/crashed.test.js",
                    title: "[suite error]",
                    kind: "suite_error",
                    errorFingerprint: expect.stringMatching(/^[a-f0-9]{16}$/)
                }
            ]);

            expect(parseManifest(serialized)).toEqual({
                schemaVersion: 2,
                sha: "abc123",
                numTotalTests: 5,
                numPassedTests: 1,
                numFailedTests: 2,
                failures: manifest.failures,
                skipped: manifest.skipped,
                executedFiles: manifest.executedFiles,
                passedHashes: manifest.passedHashes
            });
        });

        test("keeps structured identities distinct when display titles or [suite error] collide", () => {
            const manifest = buildJestFailureManifest(
                {
                    numTotalTests: 3,
                    numPassedTests: 0,
                    numFailedTests: 3,
                    testResults: [
                        {
                            name: "/ws/js/__tests__/collide.test.js",
                            status: "failed",
                            assertionResults: [
                                {
                                    ancestorTitles: ["a"],
                                    title: "b > c",
                                    status: "failed",
                                    failureMessages: ["Error: one"]
                                },
                                {
                                    ancestorTitles: ["a > b"],
                                    title: "c",
                                    status: "failed",
                                    failureMessages: ["Error: two"]
                                },
                                {
                                    ancestorTitles: [],
                                    title: "[suite error]",
                                    status: "failed",
                                    failureMessages: ["Error: assertion named suite error"]
                                }
                            ]
                        }
                    ]
                },
                { workspaceRoot: "/ws" }
            );

            expect(manifest.failures).toHaveLength(3);
            expect(new Set(manifest.failures.map(item => item.key)).size).toBe(3);
        });

        test("preserves duplicate test titles with occurrence suffixes across failures and passes", () => {
            const manifest = buildJestFailureManifest(
                {
                    numTotalTests: 3,
                    numPassedTests: 1,
                    numFailedTests: 2,
                    testResults: [
                        {
                            name: "/ws/js/__tests__/dup.test.js",
                            status: "failed",
                            assertionResults: [
                                {
                                    ancestorTitles: ["A"],
                                    title: "works",
                                    status: "failed",
                                    failureMessages: ["Error: first"]
                                },
                                {
                                    ancestorTitles: ["A"],
                                    title: "works",
                                    status: "failed",
                                    failureMessages: ["Error: second"]
                                },
                                {
                                    ancestorTitles: ["A"],
                                    title: "works",
                                    status: "passed",
                                    failureMessages: []
                                }
                            ]
                        }
                    ]
                },
                { workspaceRoot: "/ws" }
            );

            expect(manifest.failures.map(item => item.id)).toEqual([
                "jest :: js/__tests__/dup.test.js :: A > works",
                "jest :: js/__tests__/dup.test.js :: A > works (#2)"
            ]);
            expect(manifest.failures[0].errorFingerprint).not.toBe(
                manifest.failures[1].errorFingerprint
            );
            expect(manifest.passedHashes).toEqual([
                hashId(JSON.stringify(["assertion", "js/__tests__/dup.test.js", ["A"], "works", 3]))
            ]);
        });

        test("records suite-level hook errors alongside assertion failures without masking passed tests", () => {
            const manifest = buildJestFailureManifest(
                {
                    numTotalTests: 2,
                    numPassedTests: 1,
                    numFailedTests: 1,
                    testResults: [
                        {
                            name: "/ws/js/__tests__/hook.test.js",
                            status: "failed",
                            message:
                                "  ● A › fails\n\n    Expected: 2\n    Received: 1\n\n  ● Test suite failed to run\n\n    AFTER_ALL_BOOM",
                            assertionResults: [
                                {
                                    ancestorTitles: ["A"],
                                    title: "passes",
                                    status: "passed",
                                    failureMessages: []
                                },
                                {
                                    ancestorTitles: ["A"],
                                    title: "fails",
                                    status: "failed",
                                    failureMessages: ["Error: Expected: 2\nReceived: 1"]
                                }
                            ]
                        }
                    ]
                },
                { workspaceRoot: "/ws" }
            );

            expect(manifest.executedFiles).toEqual(["js/__tests__/hook.test.js"]);
            expect(manifest.failures.map(item => item.id)).toEqual([
                "jest :: js/__tests__/hook.test.js :: [suite error]",
                "jest :: js/__tests__/hook.test.js :: A > fails"
            ]);
            expect(manifest.failures[0].errorFingerprint).toBe(
                computeErrorFingerprint("● Test suite failed to run\n\nAFTER_ALL_BOOM", "/ws")
            );
        });

        test("parseManifest rejects invalid payloads", () => {
            expect(() => parseManifest("{}")).toThrow(/Invalid jest-failure-manifest/);
        });
    });

    describe("compareManifests", () => {
        test("classifies existing (with errorChanged), new, fixed, and inconclusive (skipped/deleted/suite-error)", () => {
            const master = {
                failures: [
                    {
                        id: "jest :: js/a.test.js :: same error",
                        file: "js/a.test.js",
                        kind: "assertion",
                        errorFingerprint: "1111111111111111"
                    },
                    {
                        id: "jest :: js/a.test.js :: changed error",
                        file: "js/a.test.js",
                        kind: "assertion",
                        errorFingerprint: "2222222222222222"
                    },
                    {
                        id: "jest :: js/a.test.js :: truly fixed",
                        file: "js/a.test.js",
                        kind: "assertion"
                    },
                    {
                        id: "jest :: js/a.test.js :: now skipped",
                        file: "js/a.test.js",
                        kind: "assertion"
                    },
                    {
                        id: "jest :: js/a.test.js :: deleted test",
                        file: "js/a.test.js",
                        kind: "assertion"
                    },
                    {
                        id: "jest :: js/missing.test.js :: file gone",
                        file: "js/missing.test.js",
                        kind: "assertion"
                    },
                    {
                        id: "jest :: js/crashed.test.js :: blocked by suite crash",
                        file: "js/crashed.test.js",
                        kind: "assertion"
                    }
                ]
            };

            const pr = {
                failures: [
                    {
                        id: "jest :: js/a.test.js :: same error",
                        file: "js/a.test.js",
                        kind: "assertion",
                        errorFingerprint: "1111111111111111"
                    },
                    {
                        id: "jest :: js/a.test.js :: changed error",
                        file: "js/a.test.js",
                        kind: "assertion",
                        errorFingerprint: "9999999999999999"
                    },
                    {
                        id: "jest :: js/crashed.test.js :: [suite error]",
                        file: "js/crashed.test.js",
                        kind: "suite_error"
                    },
                    {
                        id: "jest :: js/new.test.js :: regression",
                        file: "js/new.test.js",
                        kind: "assertion"
                    }
                ],
                skipped: ["jest :: js/a.test.js :: now skipped"],
                executedFiles: ["js/a.test.js"],
                passedHashes: [hashId("jest :: js/a.test.js :: truly fixed")]
            };

            const diff = compareManifests(master, pr);

            expect(diff.existing).toEqual([
                expect.objectContaining({
                    id: "jest :: js/a.test.js :: changed error",
                    errorChanged: true
                }),
                expect.objectContaining({ id: "jest :: js/a.test.js :: same error" })
            ]);
            expect(diff.existing[1].errorChanged).toBeUndefined();
            expect(diff.newFailures.map(x => x.id)).toEqual([
                "jest :: js/crashed.test.js :: [suite error]",
                "jest :: js/new.test.js :: regression"
            ]);
            expect(diff.fixed.map(x => x.id)).toEqual(["jest :: js/a.test.js :: truly fixed"]);
            expect(diff.inconclusive).toEqual([
                expect.objectContaining({
                    id: "jest :: js/a.test.js :: deleted test",
                    reason: "test_not_found"
                }),
                expect.objectContaining({
                    id: "jest :: js/a.test.js :: now skipped",
                    reason: "skipped"
                }),
                expect.objectContaining({
                    id: "jest :: js/crashed.test.js :: blocked by suite crash",
                    reason: "suite_error"
                }),
                expect.objectContaining({
                    id: "jest :: js/missing.test.js :: file gone",
                    reason: "file_not_run"
                })
            ]);
        });

        test("requires execution/pass metadata before marking baseline Jest failures fixed", () => {
            const master = {
                failures: [
                    {
                        id: "jest :: js/a.test.js :: t1",
                        file: "js/a.test.js",
                        kind: "assertion"
                    },
                    {
                        id: "jest :: js/b.test.js :: [suite error]",
                        file: "js/b.test.js",
                        kind: "suite_error"
                    },
                    {
                        id: "job :: Cypress E2E",
                        file: "",
                        kind: "job"
                    }
                ]
            };

            const incompletePr = parseManifest('{"failures":[]}');
            const diff = compareManifests(master, incompletePr);

            expect(diff.fixed.map(x => x.id)).toEqual(["job :: Cypress E2E"]);
            expect(diff.inconclusive).toEqual([
                expect.objectContaining({
                    id: "jest :: js/a.test.js :: t1",
                    reason: "missing_execution_evidence"
                }),
                expect.objectContaining({
                    id: "jest :: js/b.test.js :: [suite error]",
                    reason: "missing_execution_evidence"
                })
            ]);
        });
    });

    describe("CLI --build-manifest", () => {
        test("writes compact manifest JSON from Jest --json output", () => {
            const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "jest-manifest-"));
            const inputPath = path.join(tmpDir, "jest-results.json");
            const outputPath = path.join(tmpDir, "jest-failure-manifest.json");
            fs.writeFileSync(
                inputPath,
                JSON.stringify({
                    numTotalTests: 1,
                    numPassedTests: 0,
                    numFailedTests: 1,
                    testResults: [
                        {
                            name: path.join(tmpDir, "js", "__tests__", "sample.test.js"),
                            status: "failed",
                            assertionResults: [
                                {
                                    ancestorTitles: [],
                                    title: "fails",
                                    status: "failed",
                                    failureMessages: ["Error: boom"]
                                }
                            ]
                        }
                    ]
                })
            );

            try {
                expect(
                    runCli(["--build-manifest", inputPath, outputPath], {
                        GITHUB_WORKSPACE: tmpDir,
                        GITHUB_SHA: "deadbeef"
                    })
                ).toBe(true);
                const written = JSON.parse(fs.readFileSync(outputPath, "utf8"));
                expect(written.sha).toBe("deadbeef");
                expect(written.failures[0].id).toBe("jest :: js/__tests__/sample.test.js :: fails");
                expect(() => runCli(["--build-manifest", inputPath])).toThrow(/Usage:/);
            } finally {
                fs.rmSync(tmpDir, { recursive: true, force: true });
            }
        });
    });

    describe("extractFileFromZipBuffer", () => {
        test("extracts compressed, uncompressed, and data-descriptor ZIP entries", () => {
            const stored = buildTestZip([{ name: MANIFEST_FILE_NAME, content: '{"ok":1}' }], {
                compressed: false
            });
            expect(extractFileFromZipBuffer(stored, MANIFEST_FILE_NAME).toString("utf8")).toBe(
                '{"ok":1}'
            );

            const streaming = buildTestZip(
                [{ name: `nested/${MANIFEST_FILE_NAME}`, content: '{"ok":2}' }],
                { compressed: true, omitLfhSizes: true }
            );
            expect(extractFileFromZipBuffer(streaming, MANIFEST_FILE_NAME).toString("utf8")).toBe(
                '{"ok":2}'
            );
        });

        test("throws when target file is missing or stored entry size mismatches", () => {
            const zip = buildTestZip([{ name: "other.json", content: "{}" }]);
            expect(() => extractFileFromZipBuffer(zip, MANIFEST_FILE_NAME)).toThrow(/not found/);

            const mismatch = buildTestZip([{ name: MANIFEST_FILE_NAME, content: '{"ok":1}' }], {
                compressed: false
            });
            // Corrupt CD compressedSize/uncompressedSize mismatch at end of archive
            const cdPos = mismatch.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
            mismatch.writeUInt32LE(0, cdPos + 24);
            expect(() => extractFileFromZipBuffer(mismatch, MANIFEST_FILE_NAME)).toThrow(
                /size mismatch/
            );
        });
    });

    describe("appendJobLevelFailures", () => {
        test("excludes CI passed aggregator and marks cancelled/skipped baseline jobs inconclusive", () => {
            const master = appendJobLevelFailures(
                { failures: [] },
                [
                    { name: "Cypress E2E", conclusion: "failure" },
                    { name: "Security audit", conclusion: "failure" },
                    { name: "CI passed", conclusion: "failure" }
                ],
                []
            );
            const pr = appendJobLevelFailures({ failures: [] }, [], ["Cypress E2E"]);

            const diff = compareManifests(master, pr);
            expect(master.failures.map(f => f.id)).toEqual([
                "job :: Cypress E2E",
                "job :: Security audit"
            ]);
            expect(diff.fixed.map(f => f.id)).toEqual(["job :: Cypress E2E"]);
            expect(diff.inconclusive).toEqual([
                expect.objectContaining({
                    id: "job :: Security audit",
                    reason: "job_not_succeeded"
                })
            ]);

            // Calling appendJobLevelFailures without passedJobs still prevents false "fixed".
            const omitted = appendJobLevelFailures({ failures: [] }, []);
            expect(omitted.passedJobs).toEqual([]);
            expect(compareManifests(master, omitted).inconclusive).toHaveLength(2);
        });

        test("marks overlapping job-level failures inconclusive so different root causes are never claimed safe", () => {
            const master = appendJobLevelFailures(
                { failures: [] },
                [{ name: "Cypress E2E", conclusion: "failure" }],
                []
            );
            const pr = appendJobLevelFailures(
                { failures: [] },
                [{ name: "Cypress E2E", conclusion: "failure" }],
                []
            );

            const diff = compareManifests(master, pr);
            expect(diff.existing).toEqual([]);
            expect(diff.newFailures).toEqual([]);
            expect(diff.inconclusive).toEqual([
                expect.objectContaining({
                    id: "job :: Cypress E2E",
                    reason: "job_not_comparable"
                })
            ]);

            const body = formatFailureComment({
                prRun: { id: 91, run_number: 14, head_sha: "abcdef1234567" },
                pr: { base: { sha: "base1234" } },
                masterBaseline: {
                    run: { id: 62, head_sha: "base1234" },
                    manifest: { failures: [] },
                    matchType: "pr-base"
                },
                diff,
                prManifest: pr,
                failedJobs: [{ name: "Cypress E2E", conclusion: "failure", htmlUrl: "" }]
            });
            expect(body).toContain("Verdict (Inconclusive)");
            expect(body).toContain("_(not comparable (job-level only))_");
            expect(body).not.toContain("No new regressions introduced");
        });
    });

    describe("formatFailureComment, formatSuccessComment & sanitizeText", () => {
        test("truncates long failure lists, renders errorChanged/inconclusive tags, and escapes markers", () => {
            expect(sanitizeText("test <!-- pr-ci-comparison:v1 --> `cmd`\nline2")).toBe(
                "test &lt;!-- pr-ci-comparison:v1 --> 'cmd' line2"
            );

            const manyNew = Array.from({ length: 18 }, (_, i) => ({
                id: `jest :: js/__tests__/f${String(i).padStart(2, "0")}.test.js :: test <!-- ${i} -->`,
                job: "Jest",
                file: "f.js",
                title: `test <!-- ${i} -->`,
                kind: "assertion"
            }));

            const body = formatFailureComment({
                prRun: { id: 77, run_number: 10, head_sha: "1234567abcdef" },
                pr: { base: { sha: "base9999" } },
                masterBaseline: {
                    run: { id: 50, head_sha: "base9999" },
                    manifest: { failures: [] },
                    matchType: "pr-base"
                },
                diff: {
                    existing: [
                        {
                            id: "jest :: old.test.js :: existing",
                            job: "Jest",
                            file: "old.test.js",
                            title: "existing",
                            kind: "assertion",
                            errorChanged: true
                        }
                    ],
                    newFailures: manyNew,
                    fixed: [],
                    inconclusive: [
                        {
                            id: "jest :: skip.test.js :: skipped",
                            job: "Jest",
                            file: "skip.test.js",
                            title: "skipped",
                            kind: "assertion",
                            reason: "skipped"
                        }
                    ]
                },
                prManifest: { failures: manyNew },
                failedJobs: [
                    {
                        name: "audit](https://evil.invalid)[x",
                        conclusion: "failure",
                        htmlUrl: "https://github.com/run/1"
                    }
                ]
            });

            expect(body).toContain(COMPARISON_MARKER);
            expect(body).toContain("| **1** | **18** | **0** | **1** |");
            expect(body).toContain("...and 3 more");
            expect(body).toContain("_(error changed)_");
            expect(body).toContain("_(skipped)_");
            expect(body).toContain("&lt;!-- 0 -->");
            expect(body).not.toContain("<!-- 0 -->");
            expect(body).toContain(
                "[audit\\](https://evil.invalid)\\[x](https://github.com/run/1)"
            );
        });

        test("renders inconclusive baseline banner for latest-master fallback and clean green status update", () => {
            const fallbackBody = formatFailureComment({
                prRun: { id: 88, run_number: 11, head_sha: "abcdef1234567" },
                pr: { base: { sha: "untested123" } },
                masterBaseline: {
                    run: { id: 60, head_sha: "master987654" },
                    manifest: { failures: [] },
                    matchType: "latest-master"
                },
                diff: {
                    existing: [],
                    newFailures: [
                        {
                            id: "jest :: a.test.js :: new",
                            job: "Jest",
                            file: "a.test.js",
                            title: "new",
                            kind: "assertion"
                        }
                    ],
                    fixed: [],
                    inconclusive: []
                },
                prManifest: { failures: [] },
                failedJobs: [{ name: "Jest tests & coverage", conclusion: "failure", htmlUrl: "" }]
            });

            expect(fallbackBody).toContain("Verdict (Inconclusive baseline)");
            expect(fallbackBody).toContain("reference only");
            expect(fallbackBody).toContain("Only in PR (approx.)");

            const greenBody = formatSuccessComment({
                id: 89,
                run_number: 12,
                head_sha: "fedcba987654",
                html_url: "https://github.com/sugarlabs/musicblocks/actions/runs/89"
            });
            expect(greenBody).toContain(COMPARISON_MARKER);
            expect(greenBody).toContain("CI is now passing on commit `fedcba9`");
        });

        test("avoids claiming no regressions when errorChanged or inconclusive items coexist with existing failures", () => {
            const base = {
                prRun: { id: 90, run_number: 13, head_sha: "abcdef1234567" },
                pr: { base: { sha: "base1234" } },
                masterBaseline: {
                    run: { id: 61, head_sha: "base1234" },
                    manifest: { failures: [] },
                    matchType: "pr-base"
                },
                prManifest: { failures: [] },
                failedJobs: []
            };
            const existingChanged = {
                id: "jest :: a.test.js :: err",
                job: "Jest",
                file: "a.test.js",
                title: "err",
                kind: "assertion",
                errorChanged: true
            };
            const existingSame = {
                id: "jest :: a.test.js :: same",
                job: "Jest",
                file: "a.test.js",
                title: "same",
                kind: "assertion"
            };
            const skippedItem = {
                id: "jest :: b.test.js :: skip",
                job: "Jest",
                file: "b.test.js",
                title: "skip",
                kind: "assertion",
                reason: "skipped"
            };

            const changedOnly = formatFailureComment({
                ...base,
                diff: { existing: [existingChanged], newFailures: [], fixed: [], inconclusive: [] }
            });
            expect(changedOnly).toContain("Verdict (Needs review)");
            expect(changedOnly).not.toContain("No new regressions introduced");

            const existingPlusInconclusive = formatFailureComment({
                ...base,
                diff: {
                    existing: [existingSame],
                    newFailures: [],
                    fixed: [],
                    inconclusive: [skippedItem]
                }
            });
            expect(existingPlusInconclusive).toContain("Verdict (Inconclusive)");
            expect(existingPlusInconclusive).not.toContain("No new regressions introduced");

            const both = formatFailureComment({
                ...base,
                diff: {
                    existing: [existingChanged],
                    newFailures: [],
                    fixed: [],
                    inconclusive: [skippedItem]
                }
            });
            expect(both).toContain("Verdict (Needs review / Inconclusive)");
            expect(both).not.toContain("No new regressions introduced");
        });
    });
});
