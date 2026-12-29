<!--
Music Blocks
Copyright (C) 2026 Sugar Labs

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.
-->

# Continuous Integration Pipeline

Music Blocks uses GitHub Actions to check code quality, run tests, validate
pull requests, maintain repository metadata, and support releases. The
workflow definitions are in [`.github/workflows/`](../.github/workflows/).

This page describes the workflows currently present on `master`. When a
workflow changes, update this document in the same pull request whenever
possible.

**Related issue:** [#6153](https://github.com/sugarlabs/musicblocks/issues/6153)

**Last verified:** 2026-08-20 against `master` at commit `e0f443758`.

There are currently 11 workflow files.

## Workflows

| Workflow                                                                      | Main triggers                                                                    | Purpose                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`ci.yml`](../.github/workflows/ci.yml)                                       | Push or pull request targeting `master`                                          | Main CI: commit-message linting, changed-JavaScript lint and format checks, Node 20/22 dependency/build jobs, Jest with coverage, Cypress E2E tests, and a production-dependency security audit.                                              |
| [`coverage-delta.yml`](../.github/workflows/coverage-delta.yml)               | Pull request targeting `master`, except Renovate's                               | Compares coverage on the base commit and on the pull request merged with the base, and fails on a drop of more than 0.1 percentage points.                                                                                                    |
| [`auto-rebase.yml`](../.github/workflows/auto-rebase.yml)                     | Push to `master`; manual dispatch                                                | Attempts to rebase eligible open internal branch pull requests onto the latest `master` (fork PRs are skipped as `GITHUB_TOKEN` cannot push to forks). Pull requests marked `no-rebase`, `wip`, or `do-not-merge` are excluded.               |
| [`conflict-check.yml`](../.github/workflows/conflict-check.yml)               | Completion of the auto-rebase workflow; pull-request synchronization             | Applies the `needs-rebase` label and reports when a pull request still has merge conflicts after auto-rebase.                                                                                                                                 |
| [`dco-check.yml`](../.github/workflows/dco-check.yml)                         | Pull request opened, reopened, or synchronized against `master`                  | Verifies that every non-merge commit contains a `Signed-off-by:` trailer.                                                                                                                                                                     |
| [`label-sync.yml`](../.github/workflows/label-sync.yml)                       | Push to `master` when label definitions or this workflow change; manual dispatch | Synchronizes repository labels from [`.github/labels.yml`](../.github/labels.yml).                                                                                                                                                            |
| [`lighthouse-ci.yml`](../.github/workflows/lighthouse-ci.yml)                 | Pull request opened, reopened, or synchronized; push to `master`                 | Runs Lighthouse audits for desktop and mobile profiles, comments results on pull requests, and uploads reports.                                                                                                                               |
| [`po-to-json-validation.yml`](../.github/workflows/po-to-json-validation.yml) | Push or pull request changing `po/**/*.po`                                       | Converts changed translation files and fails if the generated files in `locales/` are not committed.                                                                                                                                          |
| [`pr-category-check.yml`](../.github/workflows/pr-category-check.yml)         | Pull request opened, edited, reopened, or synchronized                           | Requires a pull-request category checkbox and applies category, size, and area labels.                                                                                                                                                        |
| [`pr-title-check.yml`](../.github/workflows/pr-title-check.yml)               | Pull request opened, edited, reopened, or synchronized against `master`          | Checks the pull-request title against the repositoryÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢s Conventional Commit rules.                                                                                                                                            |
| [`release-please.yml`](../.github/workflows/release-please.yml)               | Push to `master`; manual dispatch                                                | Maintains the release pull request and changelog with Release Please. When a release is created, it reports the released version; production deployment remains manual.                                                                       |
| [`stale.yml`](../.github/workflows/stale.yml)                                 | Daily schedule; manual dispatch                                                  | Marks eligible pull requests stale after 60 days without qualifying human activity, including a human code push or Draft-to-Ready transition, and closes them three days after a successful warning. Issues are not managed by this workflow. |

## Stale pull-request policy

The stale workflow runs daily and supports manual dispatch. It measures
inactivity by qualifying human activity. After 60 days without a human code
push or a Draft-to-Ready transition, it adds the `stale` label and posts a
warning. A successful warning
starts a full three-day grace period; the pull request is closed afterward if
no new human activity occurs. A human push resets the inactivity clock and
starts a new stale cycle. Moving a pull request from Draft to Ready for Review
also records fresh human activity and starts a new inactivity period.

Draft pull requests and bot-authored pull requests are excluded from stale
processing. Contributors who are no longer actively working on a pull request
should convert it to Draft. Approval and review-waiting status do not exempt a
non-draft pull request from this inactivity policy.

Warning delivery is retried on later workflow runs when necessary, and
workflow-authored warnings are matched only within the current stale-label
cycle to prevent duplicate notifications and reuse of older warnings.

The workflow uses the recorded `pushedAt` timestamp when available. If a pull
request opened on or after 29 October 2026 at 00:00 UTC has no usable push
record, the workflow waits for the push tracker to reconcile it.

For older pull requests without a usable push timestamp, the workflow estimates
activity from the later of the pull request creation time and the current head
commit's committer date. If the committer date is missing or invalid, it uses
the author date for that comparison. A commit can be pushed long after it was
created, so this estimate cannot establish the actual push time. The workflow
can warn based on an estimate, but it now requires a recorded push before
automatic closure. A historical PR can remain open until tracking catches up.
Existing warnings still count toward the three-day grace period.

If the lookup fails or neither commit date is usable, the workflow skips the
pull request for that run. It rechecks tracking data and Ready for Review
events after posting a closure notice. A changed head or stale label during
confirmation also defers the action.

### PR activity snapshot v1

The daily stale scan writes `pr-activity-snapshot.json` to the existing
`automation/pr-push-state` branch using the Contents API. The tracker owns
`pr-push-state.json` separately. The stale job needs `contents: write` for
this fixed path. It runs on schedule or manual dispatch and does not check
out contributor code. The state branch and tracker file must already exist. A missing tracker file
marks the scan incomplete rather than treating every PR as untracked.

The dashboard should consume the result directly. Check the source repository
(owner/name), version, scan completeness and UTC generation time before
looking up a decimal PR number and comparing its head SHA with the live PR.
A 36-hour freshness limit is suggested for the daily schedule. Treat missing,
future, expired or mismatched data as unknown, with null closure eligibility.
A missing head cannot be matched and produces no entry.

```json
{
    "schemaVersion": 1,
    "repository": "sugarlabs/musicblocks",
    "generatedAt": "2026-12-29T19:30:00.000Z",
    "scanComplete": true,
    "scanReason": null,
    "policy": { "staleDays": 60, "graceDays": 3 },
    "pullRequests": {
        "42": {
            "headSha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            "lastActivityAt": "2026-09-01T00:00:00.000Z",
            "activitySource": "head_commit",
            "confidence": "estimated",
            "status": "stale",
            "reason": "ESTIMATED_ACTIVITY",
            "staleSince": "2026-12-23T19:30:00.000Z",
            "warningAt": "2026-12-23T19:30:01.000Z",
            "eligibleForClosure": false,
            "action": { "type": "none", "outcome": "skipped", "reason": "AWAITING_VERIFICATION" }
        }
    }
}
```

- `scanComplete` means enumeration finished. Ignore the whole snapshot if false.
  Reasons include `PR_LIST_FAILED`, `PUSH_STATE_UNAVAILABLE`, `OPERATION_LIMIT`
  and `SCAN_INTERRUPTED`. A per-PR lookup failure affects only that row.
- Activity comes from `push_record`, `ready_for_review`, `head_commit` or
  `unknown`. Confidence is `verified`, `estimated` or `unknown`. A ready event
  can establish recent activity without proving the last push time. For a draft
  or bot, verified refers to the exemption. Its activity source remains unknown.
- Status at decision time is `active`, `stale`, `grace_period`,
  `closure_eligible`, `exempt` (bot or draft) or `unknown`. Missing timestamps
  are null. The reason explains the decision. Do not infer closure from age.
- The action reports the last attempted operation (`add_label`, `warn`,
  `remove_label`, `close` or `none`). A warning can follow a successful label.
  Only `succeeded` confirms the operation. Show `failed` as unknown with the
  action reason, and treat `skipped` or any pending action as unconfirmed.
  Always use GitHub for the current open or closed state.
- Publication uses the snapshot file SHA. A write conflict or other publication
  failure fails the job without replaying PR actions. A cancelled run may leave
  the previous snapshot in place. Check freshness and workflow health.

## Pull-request checks

For a normal pull request targeting `master`, the main checks are:

1. `ci.yml` checks commits, changed JavaScript files, the build matrix, Jest,
   Cypress, and production dependencies.
2. `pr-title-check.yml` validates the pull-request title.
3. `dco-check.yml` validates commit sign-offs.
4. `pr-category-check.yml` validates the PR template and applies labels.
5. `lighthouse-ci.yml` runs desktop and mobile performance audits.
6. `conflict-check.yml` reports a conflict when automatic rebasing cannot
   make the branch mergeable.
7. `po-to-json-validation.yml` runs only when a pull request changes a PO
   translation file.
8. `coverage-delta.yml` fails if coverage drops by more than 0.1 percentage
   points or a measurement job fails.

The workflows that execute pull-request code use the `pull_request` event
rather than `pull_request_target`. For pull requests from forks, GitHub does
not provide repository secrets and restricts the token available to the job.
Permissions are still workflow-specific: for example,
`lighthouse-ci.yml` executes pull-request code and requests
`pull-requests: write` and `issues: write` so it can publish results. That
permission boundary should be reviewed whenever the workflow changes.

The metadata-only workflows that need to write labels use
`pull_request_target`; they read pull-request metadata and do not check out
or execute fork code.

## Main CI details

### Branch protection check

`CI passed` reports on pull requests, merge-queue runs, and pushes to
`master`. It requires the lint, build, Jest, and Cypress jobs to pass.
Commitlint must also pass whenever it runs. Mutation testing and the
dependency audit retain their own results.

A repository maintainer can require `CI passed` and the separate
`Check DCO sign-off` check in the branch protection settings for `master`.

### Commit and source checks

The `ci` workflow runs on Node.js 22 for most checks:

- `commitlint` checks all pull-request commits against the base commit.
- `lint` runs ESLint and Prettier only on changed `.js` and `.mjs` files.
- `build` installs dependencies on Node.js 20 and 22, removes the checked-in
  `dist/vendor.min.js`, and runs `npm run build`. Removing the bundle first
  ensures the build regenerates it. The job fails if `dist/vendor.min.js`,
  `dist/css/style.css`, `dist/css/keyboard.css`, or `dist/css/windows.css` is
  missing or empty. It also runs `node --check dist/vendor.min.js` to check
  the generated JavaScript syntax.

### Jest and coverage

The test job runs:

```bash
npm test -- --coverage --ci
```

`jest.config.js` has no fixed coverage minimum. Coverage is uploaded to
Codecov when a token is available, and upload failures do not fail the job.

Coverage is gated by the separate
[`coverage-delta.yml`](../.github/workflows/coverage-delta.yml) workflow. It
measures coverage on the base commit and on the pull request merged with the
base, and its **Coverage delta vs base** check fails when statements,
branches, functions or lines drop by more than 0.1 percentage points.

### Cypress

The E2E job installs dependencies, starts Music Blocks with `npm start`, waits
for `http://127.0.0.1:3000`, and runs Cypress in Chrome. Video recording is
disabled. Screenshots are uploaded when the job fails.

### Security audit

The security job runs:

```bash
npm audit --omit=dev --audit-level=high
```

It audits production dependencies at the high-severity threshold.

## Lighthouse details

`lighthouse-ci.yml` runs three Lighthouse measurements for each of the
desktop and mobile profiles. The configured assertions are warnings rather
than errors, so a score below the configured target is reported but does not
itself fail the workflow.

The current warning targets are:

- Performance: at least 0.5
- Accessibility: at least 0.8
- Best practices: at least 0.8
- SEO: at least 0.8

The detailed timing thresholds and mobile emulation settings are maintained in
[`lighthouserc.js`](../lighthouserc.js).

## Known limitations and follow-up work

These observations come from the current configuration. They are follow-up
items rather than claims that the workflows are currently failing.

| Priority      | Observation                                                                                                 | Impact                                                                                             | Suggested next step                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| High          | `lighthouse-ci.yml` executes pull-request code while requesting `pull-requests: write` and `issues: write`. | A code-executing workflow has more permission than the other read-only CI jobs.                    | Review whether comment publication can be isolated into a separate trusted job or reduced to the minimum required permissions.      |
| Medium        | Lighthouse assertions are warning-only.                                                                     | Performance, accessibility, best-practice, and SEO regressions do not block CI.                    | Agree on stable thresholds and convert selected assertions to errors.                                                               |
| Low           | Cypress currently runs in Chrome only.                                                                      | Firefox, Edge, and other browser-specific regressions are not covered.                             | Add another browser to the matrix if the additional CI time is acceptable.                                                          |
| Low           | Codecov upload is optional for fork pull requests because repository secrets are unavailable there.         | Fork PRs are still gated by the coverage-delta check, but may not get a PR-vs-base Codecov report. | Keep the current behavior documented, or evaluate a tokenless/report-only upload strategy.                                          |
| Informational | Release deployment is intentionally manual.                                                                 | Releases are tagged and reported, but deployment is not automated.                                 | If deployment policy changes, add build, publish, or deployment steps to the release workflow with explicit permissions and review. |

## Keeping this page current

When adding, removing, or changing a workflow:

1. Update the workflow table and trigger descriptions above.
2. Update the pull-request flow if the required checks change.
3. Re-check referenced scripts and configuration files such as
   `package.json`, `jest.config.js`, and `lighthouserc.js`.
4. Re-check workflow permissions when a workflow starts executing new code or
   publishing new information.
5. Update the verification date and commit near the top of this page.
6. Mention documentation updates in the workflow changeÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢s pull request.

The source of truth is always the workflow file itself. This document is a
contributor-friendly summary and should not replace reading a workflow before
modifying it.

## Runner image

CI jobs run on `ubuntu-26.04` instead of `ubuntu-latest`, so that a runner image change arrives as a reviewed pull request. When GitHub releases the next Ubuntu LTS runner (around 2028), update the `runs-on` labels in `.github/workflows/ci.yml` and test the change in a pull request.
