const fs = require("fs");
const os = require("os");
const path = require("path");
const {
    collectRetried,
    formatSummary,
    formatAnnotation,
    reportRetries
} = require("./cypress-retry-report");

function attempts(...states) {
    return states.map(state => ({ state }));
}

const RESULTS = {
    runs: [
        {
            spec: { relative: "cypress/e2e/meter-widget.cy.js" },
            tests: [
                {
                    title: ["Meter widget", "opens"],
                    state: "passed",
                    attempts: attempts("passed")
                },
                {
                    title: ["Meter widget", "plays"],
                    state: "passed",
                    attempts: attempts("failed", "passed")
                }
            ]
        },
        {
            spec: { relative: "cypress/e2e/tempo-widget.cy.js" },
            tests: [
                {
                    title: ["Tempo widget", "changes BPM"],
                    state: "failed",
                    attempts: attempts("failed", "failed", "failed")
                }
            ]
        }
    ]
};

describe("collectRetried", () => {
    test("lists only tests with more than one attempt", () => {
        expect(collectRetried(RESULTS)).toEqual([
            {
                spec: "cypress/e2e/meter-widget.cy.js",
                title: "Meter widget > plays",
                attempts: 2,
                state: "passed"
            },
            {
                spec: "cypress/e2e/tempo-widget.cy.js",
                title: "Tempo widget > changes BPM",
                attempts: 3,
                state: "failed"
            }
        ]);
    });

    test("handles a failed run, missing fields and a string title", () => {
        expect(collectRetried({ status: "failed", failures: 1, message: "x" })).toEqual([]);
        expect(collectRetried(undefined)).toEqual([]);
        expect(collectRetried({ runs: [null, { tests: [{ title: "t" }] }] })).toEqual([]);
        expect(
            collectRetried({
                runs: [
                    { tests: [{ title: "plain", state: "passed", attempts: attempts("f", "p") }] }
                ]
            })
        ).toEqual([{ spec: "(unknown spec)", title: "plain", attempts: 2, state: "passed" }]);
    });
});

describe("formatSummary", () => {
    test("says so when nothing was retried", () => {
        expect(formatSummary([])).toContain("No test needed a retry.");
    });

    test("renders a table and labels flaky passes", () => {
        const summary = formatSummary(collectRetried(RESULTS));
        expect(summary).toContain("2 test(s) needed more than one attempt.");
        expect(summary).toContain(
            "| cypress/e2e/meter-widget.cy.js | Meter widget > plays | 2 | passed on retry (flaky) |"
        );
        expect(summary).toContain(
            "| cypress/e2e/tempo-widget.cy.js | Tempo widget > changes BPM | 3 | failed |"
        );
    });

    test("escapes pipes and newlines in cells", () => {
        const summary = formatSummary([
            { spec: "a|b.cy.js", title: "x\ny", attempts: 2, state: "passed" }
        ]);
        expect(summary).toContain("| a\\|b.cy.js | x y |");
    });
});

describe("formatAnnotation", () => {
    test("builds a warning annotation for a flaky pass", () => {
        expect(
            formatAnnotation({
                spec: "cypress/e2e/meter-widget.cy.js",
                title: "Meter widget > plays",
                attempts: 2,
                state: "passed"
            })
        ).toBe(
            "::warning file=cypress/e2e/meter-widget.cy.js,title=Retried Cypress test::" +
                "Meter widget > plays passed only on attempt 2."
        );
    });

    test("escapes characters GitHub treats as separators", () => {
        const line = formatAnnotation({
            spec: "a,b:c.cy.js",
            title: "50% done\nnext",
            attempts: 3,
            state: "failed"
        });
        expect(line).toBe(
            "::warning file=a%2Cb%3Ac.cy.js,title=Retried Cypress test::" +
                "50%25 done%0Anext failed after attempt 3."
        );
    });
});

describe("reportRetries", () => {
    let dir;
    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "retry-report-"));
    });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    test("writes the job summary and annotations on GitHub Actions", () => {
        const summaryPath = path.join(dir, "summary.md");
        const log = jest.fn();
        const retried = reportRetries(
            RESULTS,
            { GITHUB_ACTIONS: "true", GITHUB_STEP_SUMMARY: summaryPath },
            log
        );
        expect(retried).toHaveLength(2);
        expect(fs.readFileSync(summaryPath, "utf8")).toContain("### Cypress retries");
        const annotations = log.mock.calls.filter(([line]) => line.startsWith("::warning"));
        expect(annotations).toHaveLength(2);
    });

    test("only prints to the terminal outside GitHub Actions", () => {
        const log = jest.fn();
        reportRetries(RESULTS, {}, log);
        expect(log).toHaveBeenCalledTimes(1);
        expect(log.mock.calls[0][0]).toContain("### Cypress retries");
    });

    test("never throws, even if the summary file cannot be written", () => {
        const log = jest.fn();
        const missing = path.join(dir, "no-such-dir", "summary.md");
        expect(() => reportRetries(RESULTS, { GITHUB_STEP_SUMMARY: missing }, log)).not.toThrow();
        expect(log.mock.calls.at(-1)[0]).toContain("Could not report Cypress retries");
    });
});
