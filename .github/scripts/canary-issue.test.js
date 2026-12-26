const fs = require("fs");
const os = require("os");
const path = require("path");
const {
    summarizeJobs,
    issueTitle,
    issueBody,
    planActions,
    listOpenCanaryIssues,
    applyActions,
    main
} = require("./canary-issue");

const RUN_URL = "https://github.com/sugarlabs/musicblocks/actions/runs/1";

function job(name, conclusion, extra = {}) {
    return { name, conclusion, html_url: `https://example.test/${name}`, ...extra };
}

function canaryIssue(number, name) {
    return {
        number,
        title: issueTitle(name),
        author: { is_bot: true, login: "app/github-actions" },
        body: issueBody({ name, status: "fail", url: null }, RUN_URL)
    };
}

describe("summarizeJobs", () => {
    test("maps success to pass and failure or timeout to fail", () => {
        const results = summarizeJobs({
            jobs: [
                job("Cypress on Chrome stable", "success"),
                job("Cypress on Chrome beta", "failure"),
                job("Jest on Node 24", "timed_out")
            ]
        });
        expect(results.map(r => [r.name, r.status])).toEqual([
            ["Cypress on Chrome stable", "pass"],
            ["Cypress on Chrome beta", "fail"],
            ["Jest on Node 24", "fail"]
        ]);
    });

    test("ignores cancelled, skipped and unfinished jobs, and the report job itself", () => {
        const results = summarizeJobs({
            jobs: [
                job("Cypress on Chrome dev", "cancelled"),
                job("npm audit (production dependencies)", "skipped"),
                job("Jest on Node 24", null),
                job("Report results", "failure")
            ]
        });
        expect(results).toEqual([]);
    });

    test("keeps only the latest attempt of a re-run job", () => {
        const results = summarizeJobs({
            jobs: [
                job("Cypress on Chrome beta", "failure"),
                job("Cypress on Chrome beta", "success")
            ]
        });
        expect(results).toHaveLength(1);
        expect(results[0].status).toBe("pass");
    });

    test("tolerates an empty or malformed payload", () => {
        expect(summarizeJobs(undefined)).toEqual([]);
        expect(summarizeJobs({})).toEqual([]);
        expect(summarizeJobs({ jobs: [null, {}] })).toEqual([]);
    });
});

describe("issueBody", () => {
    test("explains the job, links the run and the job log", () => {
        const body = issueBody(
            { name: "Cypress on Chrome beta", status: "fail", url: "https://example.test/job" },
            RUN_URL
        );
        expect(body).toContain("**Cypress on Chrome beta**");
        expect(body).toContain("Check the job log for setup or test failures");
        expect(body).toContain(`Run: ${RUN_URL}`);
        expect(body).toContain("Job log: https://example.test/job");
    });

    test("falls back to a generic explanation and omits a missing job link", () => {
        const body = issueBody({ name: "Something new", status: "fail", url: null }, RUN_URL);
        expect(body).toContain("A nightly canary check failed.");
        expect(body).not.toContain("Job log:");
    });

    test.each([
        ["Cypress on Chrome stable", "on stable Chrome failed"],
        ["Cypress on Chrome dev", "upcoming Chrome release"],
        ["Jest on Node 24", "The Jest job on Node 24 failed"],
        ["npm audit (production dependencies)", "If the audit confirms an advisory"]
    ])("explains %s", (name, phrase) => {
        expect(issueBody({ name, status: "fail", url: null }, RUN_URL)).toContain(phrase);
    });
});

describe("planActions", () => {
    const beta = { name: "Cypress on Chrome beta", status: "fail", url: null };
    const betaOk = { ...beta, status: "pass" };

    test("opens an issue for a new failure", () => {
        const [action] = planActions([beta], [], RUN_URL);
        expect(action.type).toBe("create");
        expect(action.title).toBe("Nightly canary: Cypress on Chrome beta is failing");
    });

    test("comments on the existing issue for a repeated failure", () => {
        const open = [{ number: 42, title: issueTitle(beta.name) }];
        expect(planActions([beta], open, RUN_URL)).toEqual([
            { type: "comment", number: 42, body: `Still failing in ${RUN_URL}` }
        ]);
    });

    test("closes the issue when the job passes again", () => {
        const open = [{ number: 42, title: issueTitle(beta.name) }];
        expect(planActions([betaOk], open, RUN_URL)).toEqual([
            { type: "close", number: 42, body: `Passing again in ${RUN_URL}. Closing.` }
        ]);
    });

    test("does nothing for a passing job with no open issue", () => {
        expect(planActions([betaOk], [], RUN_URL)).toEqual([]);
    });

    test("does not touch issues for other jobs", () => {
        const open = [{ number: 7, title: issueTitle("Jest on Node 24") }];
        const actions = planActions([betaOk], open, RUN_URL);
        expect(actions).toEqual([]);
    });
});

describe("GitHub calls", () => {
    test("lists only marked canary issues authored by GitHub Actions", () => {
        const owned = canaryIssue(1, "Jest on Node 24");
        const human = { ...owned, number: 2, author: { is_bot: false, login: "contributor" } };
        const otherWorkflow = { ...owned, number: 3, body: "Another workflow's issue" };
        const otherTitle = { ...owned, number: 4, title: "Discussion about the Nightly canary" };
        const gh = jest.fn(() => JSON.stringify([owned, human, otherWorkflow, otherTitle]));
        expect(listOpenCanaryIssues(gh)).toEqual([owned]);
        expect(gh.mock.calls[0][0]).toEqual(
            expect.arrayContaining([
                "issue",
                "list",
                "--state",
                "open",
                "--json",
                "number,title,author,body"
            ])
        );
    });

    test("maps each action to the matching gh command", () => {
        const gh = jest.fn(() => "");
        jest.spyOn(console, "log").mockImplementation(() => {});
        applyActions(
            [
                { type: "create", title: "T", body: "B" },
                { type: "comment", number: 3, body: "C" },
                { type: "close", number: 4, body: "D" }
            ],
            gh
        );
        expect(gh.mock.calls.map(call => call[0])).toEqual([
            ["issue", "create", "--title", "T", "--body", "B"],
            ["issue", "comment", "3", "--body", "C"],
            ["issue", "close", "4", "--comment", "D"]
        ]);
    });
});

describe("main", () => {
    let dir;
    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "canary-issue-"));
        jest.spyOn(console, "log").mockImplementation(() => {});
        jest.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    test("returns 2 and prints usage without arguments", () => {
        expect(main(["node", "canary-issue.js"], jest.fn())).toBe(2);
        expect(console.error).toHaveBeenCalledWith(expect.stringContaining("Usage"));
    });

    test("reads the jobs file, lists issues and applies the plan", () => {
        const jobsPath = path.join(dir, "jobs.json");
        fs.writeFileSync(
            jobsPath,
            JSON.stringify({
                jobs: [job("Cypress on Chrome dev", "failure"), job("Jest on Node 24", "success")]
            })
        );
        const gh = jest.fn(args => {
            if (args[1] === "list") {
                return JSON.stringify([canaryIssue(9, "Jest on Node 24")]);
            }
            return "";
        });

        expect(main(["node", "canary-issue.js", jobsPath, RUN_URL], gh)).toBe(0);

        const commands = gh.mock.calls.map(call => call[0].slice(0, 2).join(" "));
        expect(commands).toEqual(["issue list", "issue create", "issue close"]);
    });

    test("reports when there is nothing to do", () => {
        const jobsPath = path.join(dir, "jobs.json");
        fs.writeFileSync(jobsPath, JSON.stringify({ jobs: [job("Jest on Node 24", "success")] }));
        main(
            ["node", "canary-issue.js", jobsPath, RUN_URL],
            jest.fn(() => "[]")
        );
        expect(console.log).toHaveBeenCalledWith("Nothing to report.");
    });
});
