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
    buildErrorPreview,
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

        test.each([
            ["milliseconds", "Expected 100ms", "Expected 200ms"],
            ["object values", 'Error: expected {"tempo":120}', 'Error: expected {"tempo":100}'],
            ["ratios", 'Expected: "3:2"', 'Expected: "3:4"'],
            [
                "syntax error values",
                "SyntaxError: invalid ratio (12:3)",
                "SyntaxError: invalid ratio (15:7)"
            ],
            [
                "failing lines",
                "SyntaxError: bad\n  > 12 | x();\n       | ^",
                "SyntaxError: bad\n  > 12 | y();\n       | ^"
            ],
            [
                "values next to a code frame",
                "Error: bad\n| received: 120\n  > 12 | x();\n       | ^",
                "Error: bad\n| received: 100\n  > 12 | x();\n       | ^"
            ],
            [
                "numbered text outside a code frame",
                "Error: bad\n  120 | row\n  > 12 | x();\n       | ^",
                "Error: bad\n  100 | row\n  > 12 | x();\n       | ^"
            ],
            [
                "syntax error values after a file name",
                "SyntaxError: bad ratio in song.js: got (12:3)",
                "SyntaxError: bad ratio in song.js: got (15:7)"
            ],
            [
                "numbers in rows that look like a code frame",
                "Error: bad\n> 3 | 5",
                "Error: bad\n> 4 | 5"
            ],
            ["IPv6 values", 'Received: "::1:1234"', 'Received: "::1:5678"'],
            [
                "remote addresses",
                "connect ENETUNREACH 2001:db8::1:1234:443",
                "connect ENETUNREACH 2001:db8::1:5678:443"
            ],
            ["URL ports", 'Received: "http://localhost:3000"', 'Received: "http://localhost:4000"']
        ])("tells errors apart when only their %s differ", (_name, a, b) => {
            expect(computeErrorFingerprint(a)).not.toBe(computeErrorFingerprint(b));
        });

        test.each([
            [
                "syntax error position",
                "SyntaxError: /ws/js/a.js: Unexpected token (12:3)",
                "SyntaxError: /ws/js/a.js: Unexpected token (15:7)"
            ],
            [
                "syntax error position in a path with spaces",
                "SyntaxError: /ws/js/a b.js: Unexpected token (12:3)",
                "SyntaxError: /ws/js/a b.js: Unexpected token (15:7)"
            ],
            ["source location", "Error in /ws/js/a.js:12:3", "Error in /ws/js/a.js:90:1"],
            [
                "code frame",
                "ReferenceError: x\n    11 | foo();\n  > 12 | x();\n       | ^",
                "ReferenceError: x\n    14 | foo();\n  > 15 | x();\n       | ^"
            ],
            [
                "line next to the error",
                "ReferenceError: x\n    11 | foo();\n  > 12 | x();\n       | ^",
                "ReferenceError: x\n    11 | bar();\n  > 12 | x();\n       | ^"
            ],
            [
                "local port",
                "connect ECONNREFUSED 127.0.0.1:41233",
                "connect ECONNREFUSED 127.0.0.1:50999"
            ]
        ])("ignores a changed %s", (_name, a, b) => {
            expect(computeErrorFingerprint(a, "/ws")).toBe(computeErrorFingerprint(b, "/ws"));
        });
    });

    describe("buildErrorPreview", () => {
        test.each([
            [
                "Error: expect(received).toBe(expected)\n\nExpected: 120\nReceived: 100\n    at x (/ws/a.js:1:2)",
                "Expected: 120, Received: 100"
            ],
            [
                'Error: expect(received).toEqual(expected)\n\n- Expected  - 1\n+ Received  + 1\n\n  Object {\n-   "a": 1,\n+   "a": 2,\n  }',
                '- "a": 1, + "a": 2'
            ],
            ["TypeError: /ws/js/a.js is broken", "TypeError: js/a.js is broken"],
            [
                "● Test suite failed to run\n\n    ReferenceError: x is not defined",
                "ReferenceError: x is not defined"
            ]
        ])("summarizes %j", (message, expected) => {
            expect(buildErrorPreview(message, "/ws")).toBe(expected);
        });

        test("stays within 160 characters and still shows the received value", () => {
            const preview = buildErrorPreview(`Expected: ${"a".repeat(500)}\nReceived: 7`);
            expect(preview.length).toBeLessThanOrEqual(160);
            expect(preview).toMatch(/…, Received: 7$/);
            expect(buildErrorPreview("")).toBeNull();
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
                    errorFingerprint: expect.stringMatching(/^[a-f0-9]{16}$/),
                    errorPreview: "Error: huge stack trace"
                },
                {
                    id: "jest :: js/__tests__/crashed.test.js :: [suite error]",
                    key: suiteErrKey,
                    job: "Jest",
                    file: "js/__tests__/crashed.test.js",
                    title: "[suite error]",
                    kind: "suite_error",
                    errorFingerprint: expect.stringMatching(/^[a-f0-9]{16}$/),
                    errorPreview: "SyntaxError: Unexpected token"
                }
            ]);

            expect(parseManifest(serialized)).toEqual({
                schemaVersion: 2,
                fingerprintVersion: 2,
                duplicates: {},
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

    describe("compareManifests with error details", () => {
        const build = tests =>
            buildJestFailureManifest(
                {
                    testResults: [
                        {
                            name: "/ws/js/a.test.js",
                            status: tests.some(test => test[1] === "failed") ? "failed" : "passed",
                            assertionResults: tests.map(([title, status, error]) => ({
                                ancestorTitles: ["S"],
                                title,
                                status,
                                failureMessages: error ? [error] : []
                            }))
                        }
                    ]
                },
                { workspaceRoot: "/ws" }
            );
        const count = diff => [
            diff.existing.length,
            diff.newFailures.length,
            diff.fixed.length,
            diff.inconclusive.length
        ];
        const FAIL = ["same name", "failed", "Error: one"];
        const OTHER_FAIL = ["same name", "failed", "Error: two"];
        const THIRD_FAIL = ["same name", "failed", "Error: three"];
        const PASS = ["same name", "passed"];
        const SKIP = ["same name", "pending"];

        // Counts are [existing, new, fixed, inconclusive].
        test.each([
            ["a passing test is added above the failure", [FAIL], [PASS, FAIL], [1, 0, 0, 0]],
            ["tests are reordered", [FAIL, PASS], [PASS, FAIL], [1, 0, 0, 0]],
            ["the failing test is removed", [PASS, FAIL], [PASS], [0, 0, 0, 1]],
            ["the first failing test is removed", [FAIL, PASS], [PASS], [0, 0, 0, 1]],
            ["the failing test is skipped", [FAIL, PASS], [PASS, SKIP], [0, 0, 0, 1]],
            ["every test passes", [FAIL, PASS], [PASS, PASS], [0, 0, 1, 0]],
            ["a different failure moves", [FAIL, PASS], [PASS, OTHER_FAIL], [0, 0, 0, 1]],
            ["a second failure is added", [FAIL, PASS], [FAIL, OTHER_FAIL], [1, 1, 0, 0]],
            ["two failures become one", [FAIL, OTHER_FAIL], [THIRD_FAIL, PASS], [0, 0, 0, 2]],
            ["one failure becomes two", [FAIL, PASS], [OTHER_FAIL, THIRD_FAIL], [0, 1, 0, 1]],
            ["two failures swap places", [FAIL, OTHER_FAIL], [OTHER_FAIL, FAIL], [2, 0, 0, 0]],
            ["master had no failures", [PASS, PASS], [PASS, FAIL], [0, 1, 0, 0]]
        ])("handles duplicate names when %s", (_name, master, pr, expected) => {
            const viaJson = tests => parseManifest(JSON.stringify(build(tests)));
            const diff = compareManifests(viaJson(master), viaJson(pr));
            expect(count(diff)).toEqual(expected);
            expect(diff.existing.some(item => item.errorChanged)).toBe(false);
        });

        test("does not claim fixed for duplicates when an older manifest has no counts", () => {
            const master = build([PASS, FAIL]);
            delete master.duplicates;
            expect(count(compareManifests(master, build([PASS, PASS])))).toEqual([0, 0, 0, 1]);
        });

        test("keeps both errors when a duplicate cannot be matched", () => {
            const prManifest = build([PASS, OTHER_FAIL]);
            const diff = compareManifests(build([FAIL, PASS]), prManifest);
            const comment = formatFailureComment({
                prRun: { id: 1 },
                masterBaseline: { matchType: "pr-base", run: {}, manifest: {} },
                diff,
                prManifest
            });
            expect(comment).toContain("  - On `master`: `Error: one`");
            expect(comment).toContain("  - In this PR: `Error: two`");
        });

        test("does not guess that duplicates in the same position are the same test", () => {
            const diff = compareManifests(build([FAIL, PASS]), build([OTHER_FAIL, PASS]));
            expect(count(diff)).toEqual([0, 0, 0, 1]);
            expect(diff.inconclusive[0].reason).toBe("duplicate_name");
        });

        test("cuts long comments between lines and closes the open section", () => {
            const items = Array.from({ length: 15 }, (_, i) => ({
                id: `t${i}`,
                job: "Jest",
                file: "a.test.js",
                title: "t".repeat(4100),
                kind: "assertion",
                errorPreview: `Expected: <img src=x> ${"z".repeat(100)}`
            }));
            for (let extra = 0; extra < 300; extra += 10) {
                items[0].title = "t".repeat(4100 + extra);
                const comment = formatFailureComment({
                    prRun: { id: 1 },
                    masterBaseline: { matchType: "pr-base", run: {}, manifest: {} },
                    diff: { existing: [], newFailures: items, fixed: [], inconclusive: [] },
                    prManifest: { failures: items }
                });
                expect(comment.length).toBeLessThanOrEqual(60000);
                expect(comment).toContain("output truncated");
                for (const line of comment.split("\n")) {
                    expect(line.split("`").length % 2).toBe(1);
                }
                expect(comment.match(/^<details/gm)).toHaveLength(
                    comment.match(/^<\/details>/gm).length
                );
            }
        });

        test.each([
            ["most copies were removed", 20000, 1],
            ["most copies have no recorded pass", 20000, 20000],
            ["the PR claims an impossible count", 2, 1e12]
        ])("does not claim fixed when %s", (_name, masterCount, prCount) => {
            const hash = hashId(JSON.stringify(["assertion", "js/a.test.js", ["S"], "same name"]));
            const withCount = (tests, total) =>
                parseManifest(JSON.stringify({ ...build(tests), duplicates: { [hash]: total } }));
            const diff = compareManifests(
                withCount([FAIL], masterCount),
                withCount([PASS], prCount)
            );
            expect(count(diff)).toEqual([0, 0, 0, 1]);
        });

        test("ignores duplicate counts attached to a job", () => {
            const id = "job :: Cypress E2E";
            const master = { failures: [{ id, job: "Cypress E2E", file: "", kind: "job" }] };
            const pr = { failures: [], passedJobs: [], duplicates: { [hashId(id)]: 2 } };
            expect(compareManifests(master, pr).inconclusive).toEqual([
                expect.objectContaining({ id, reason: "job_not_succeeded" })
            ]);
        });

        test("shows both errors when the error changed", () => {
            const diff = compareManifests(build([FAIL]), build([OTHER_FAIL]));
            expect(diff.existing).toEqual([
                expect.objectContaining({
                    errorChanged: true,
                    masterErrorPreview: "Error: one",
                    errorPreview: "Error: two"
                })
            ]);
            const comment = formatFailureComment({
                prRun: { id: 1 },
                masterBaseline: { matchType: "pr-base", run: {}, manifest: {} },
                diff,
                prManifest: build([OTHER_FAIL])
            });
            expect(comment).toContain("  - On `master`: `Error: one`");
            expect(comment).toContain("  - In this PR: `Error: two`");
        });

        test("does not compare fingerprints made by different versions", () => {
            const master = build([FAIL]);
            delete master.fingerprintVersion;
            const prManifest = build([FAIL]);
            const diff = compareManifests(master, prManifest);
            expect(diff.existing[0]).toMatchObject({ errorNotCompared: true });
            expect(diff.existing[0].errorChanged).toBeUndefined();

            const comment = formatFailureComment({
                prRun: { id: 1 },
                masterBaseline: { matchType: "pr-base", run: {}, manifest: master },
                diff,
                prManifest
            });
            expect(comment).toContain("could not be compared");
            expect(comment).not.toContain("No new regressions");
        });

        test.each([
            ["a skipped test", "pending", undefined, "could not be verified"],
            ["a new failure", "failed", "Error: new", "**1 new failure(s)**"]
        ])("mentions uncompared errors together with %s", (_name, status, error, verdict) => {
            const master = build([
                FAIL,
                ["other", status === "failed" ? "passed" : "failed", error || "Error: old"]
            ]);
            delete master.fingerprintVersion;
            const prManifest = build([FAIL, ["other", status, error]]);
            const comment = formatFailureComment({
                prRun: { id: 1 },
                masterBaseline: { matchType: "pr-base", run: {}, manifest: master },
                diff: compareManifests(master, prManifest),
                prManifest
            });
            expect(comment).toContain(verdict);
            expect(comment).toContain("could not be compared");
        });

        test("limits and escapes untrusted manifest values", () => {
            const parsed = parseManifest(
                JSON.stringify({
                    failures: [{ id: "x", errorPreview: `\`<!-- a --> < 5\n${"b".repeat(900)}` }],
                    duplicates: { ok: 2, huge: 1e12, bad: "3" }
                })
            );
            expect(parsed.failures[0].errorPreview.length).toBe(160);
            expect(parsed.duplicates).toEqual({ ok: 2, huge: 1e12 });

            const comment = formatFailureComment({ prRun: { id: 1 }, prManifest: parsed });
            expect(comment).toContain("  - `'&lt;!-- a --> < 5 bbb");
            expect(comment).not.toContain("<!-- a -->");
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
