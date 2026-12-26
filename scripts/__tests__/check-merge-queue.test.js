/**
 * @jest-environment-options {"customExportConditions":["node","node-addons"]}
 */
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

const { checkMergeQueue, readWorkflows } = require("../check-merge-queue");

describe("Music Blocks merge queue", () => {
    const workflows = readWorkflows();
    const ci = workflows.find(({ file }) => file === "ci.yml");
    const dco = workflows.find(({ file }) => file === "dco-check.yml");

    function withCI(changes) {
        return [{ file: ci.file, workflow: { ...ci.workflow, ...changes } }, dco];
    }

    it("checks the proposed required jobs against the repository workflows", () => {
        expect(checkMergeQueue(workflows)).toEqual([]);
    });

    it.each([
        ["pull_request", "merge_group"],
        [["pull_request", "push"], "merge_group"],
        [{ pull_request: null, merge_group: { types: ["other"] } }, "checks_requested"],
        [{ pull_request: { types: ["opened"] }, merge_group: null }, "synchronize"],
        [{ pull_request: { types: ["synchronize"] }, merge_group: null }, "opened"]
    ])("reports incomplete triggers in %j", (on, reason) => {
        expect(checkMergeQueue(withCI({ on }))).toEqual([
            expect.stringMatching(new RegExp("ci.yml.*" + reason))
        ]);
    });

    it.each([
        [["pull_request", "merge_group"]],
        [{ pull_request: {}, merge_group: { types: ["checks_requested"] } }]
    ])("accepts compatible event declarations %j", on => {
        expect(checkMergeQueue(withCI({ on }))).toEqual([]);
    });

    it("catches missing DCO coverage independently of CI", () => {
        const changed = { ...dco.workflow, on: "pull_request" };
        expect(checkMergeQueue([ci, { file: dco.file, workflow: changed }])).toEqual([
            expect.stringContaining("dco-check.yml (Check DCO sign-off): missing merge_group")
        ]);
    });

    it("reports a missing dependency and a skipped failure aggregator together", () => {
        const jobs = { ...ci.workflow.jobs };
        const gate = jobs["ci-passed"];
        jobs["ci-passed"] = {
            ...gate,
            needs: gate.needs.filter(id => id !== "e2e"),
            if: "success()"
        };
        expect(checkMergeQueue(withCI({ jobs }))).toEqual([
            expect.stringContaining("missing needs for e2e"),
            expect.stringContaining("expected always()")
        ]);
    });

    it("detects unresolved needs and accepts normalized always() expressions", () => {
        const jobs = { ...ci.workflow.jobs };
        delete jobs.e2e;
        expect(checkMergeQueue(withCI({ jobs }))).toEqual([
            expect.stringContaining("unresolved needs for e2e")
        ]);

        for (const expr of ["${{always()}}", "always()\n"]) {
            const updatedJobs = {
                ...ci.workflow.jobs,
                "ci-passed": { ...ci.workflow.jobs["ci-passed"], if: expr }
            };
            expect(checkMergeQueue(withCI({ jobs: updatedJobs }))).toEqual([]);
        }
    });

    it("flags missing and ambiguous check names", () => {
        expect(checkMergeQueue([ci, ci], ["Unknown"])).toEqual([
            expect.stringContaining("ambiguous"),
            expect.stringContaining("Check DCO sign-off: no matching"),
            expect.stringContaining("Unknown: no matching")
        ]);
    });

    it("only checks extra jobs when named and reports each gap once", () => {
        const optional = {
            file: "example.yml",
            workflow: { on: "pull_request", jobs: { extra: {} } }
        };
        expect(checkMergeQueue([ci, dco, optional])).toEqual([]);
        expect(checkMergeQueue([ci, dco, optional], ["extra", "extra"])).toEqual([
            expect.stringContaining("example.yml (extra): missing merge_group")
        ]);
    });
});
