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

const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
    hashId,
    normalizeTestFilePath,
    computeErrorFingerprint,
    buildJestFailureManifest,
    parseManifest,
    compareManifests
} = require("../pr-ci-comparison");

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

            expect(serialized).not.toContain("at Object.<anonymous>");
            expect(manifest.schemaVersion).toBe(2);
            expect(manifest.sha).toBe("abc123");
            expect(manifest.executedFiles).toEqual(["js/__tests__/a.test.js"]);
            expect(manifest.skipped).toEqual(["jest :: js/__tests__/a.test.js :: A > skipped one"]);
            expect(manifest.passedHashes).toEqual([
                hashId("jest :: js/__tests__/a.test.js :: A > passes")
            ]);
            expect(manifest.failures).toEqual([
                {
                    id: "jest :: js/__tests__/a.test.js :: A > nested > fails here",
                    job: "Jest",
                    file: "js/__tests__/a.test.js",
                    title: "A > nested > fails here",
                    kind: "assertion",
                    errorFingerprint: expect.stringMatching(/^[a-f0-9]{16}$/)
                },
                {
                    id: "jest :: js/__tests__/crashed.test.js :: [suite error]",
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
                execFileSync(
                    process.execPath,
                    [
                        path.resolve(__dirname, "../pr-ci-comparison.js"),
                        "--build-manifest",
                        inputPath,
                        outputPath
                    ],
                    {
                        env: { ...process.env, GITHUB_WORKSPACE: tmpDir, GITHUB_SHA: "deadbeef" }
                    }
                );
                const written = JSON.parse(fs.readFileSync(outputPath, "utf8"));
                expect(written.sha).toBe("deadbeef");
                expect(written.failures[0].id).toBe("jest :: js/__tests__/sample.test.js :: fails");
            } finally {
                fs.rmSync(tmpDir, { recursive: true, force: true });
            }
        });
    });
});
