# Piloting the merge queue on master

Two PRs can each pass against the same version of master and still break when combined.
For example, one can rename a helper while another adds a call using its old name.
GitHub's merge queue builds a temporary commit with the current base and the changes ahead
of a PR in the queue. Required checks run against that combination before it reaches master.

## Check the workflows

After installing development dependencies with `npm ci`, run this from the repository root.

```sh
node scripts/check-merge-queue.js
```

The proposed starting checks are **CI passed** in [ci.yml](../.github/workflows/ci.yml)
and **Check DCO sign-off** in [dco-check.yml](../.github/workflows/dco-check.yml).
CI already tests the merged result on pull requests. The DCO job checks contributor
sign-offs on the PR and acknowledges that check for the synthetic queue commit.

An administrator should compare this list with the effective rulesets and classic branch
protection for master. Pass each additional required Actions job name as a quoted argument.
For example, to investigate making the PR title check required, run the following command.

```sh
node scripts/check-merge-queue.js "Lint PR title"
```

A PR-only workflow produces a missing `merge_group` diagnostic. Resolve that gap before
requiring the job in the queue. Keep optional checks optional. Review event-specific logic
before adding any trigger, especially steps that read `github.event.pull_request`.

The command reads local YAML and exits nonzero for missing or ambiguous job names,
missing PR update or queue triggers, or a change that weakens the expected aggregate
job dependencies or its `always()` condition. Jest runs the default check on repository
workflows. Update the defaults and tests when the team changes the required set.

This is a static check. It cannot read GitHub settings, evaluate expressions, expand matrix
names, validate branch or path filters, or verify external providers. Confirm those on
GitHub. The command does not change repository settings or require a token. The command
does not read the steps of the aggregate job, so it cannot detect changes to the shell
that reports dependency results.

## Pilot and rollback

1. Record the current master rules, required check names and providers, review requirements,
   and bypass permissions. Keep existing protections in place.
2. Confirm both proposed checks report on a normal PR. An administrator can then
   [configure the queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)
   for master. Start with one build at a time and one PR per merge.
3. Queue a small approved PR. Confirm a `merge_group` run appears on the temporary SHA
   and both checks report there. Watch the first few merges and compare their results
   with the subsequent master runs. Record wait times and unexpected failures.
4. If a check stays pending, compare the required name and provider with the checks on
   that SHA. If **CI passed** fails, open **Check required job results** and follow the
   named job to its first failing step. A skipped commitlint job is expected on queue runs.
5. If checks cannot report reliably, pause new entries, remove pending entries and restore
   the recorded branch settings. Verify the original checks still report on a PR before
   resuming normal merges. Investigate the failure before trying again.

The queue reduces integration failures. Flaky tests, service outages and untested
behaviors can still cause failures on master.
