#!/usr/bin/env python3
"""Unit tests for issue-dashboard.py."""

# Copyright (c) 2026 Sugar Labs
#
# This program is free software: you can redistribute it and/or modify it
# under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your
# option) any later version.

import contextlib
import importlib.util
import io
import json
import pathlib
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock


SCRIPT = pathlib.Path(__file__).with_name("issue-dashboard.py")
SPEC = importlib.util.spec_from_file_location("issue_dashboard", SCRIPT)
dashboard = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(dashboard)

NOW = datetime(2026, 12, 13, tzinfo=timezone.utc)
REPO = "sugarlabs/musicblocks"


def iso(days_ago):
    return (NOW - timedelta(days=days_ago)).strftime("%Y-%m-%dT%H:%M:%SZ")


def user(name, bot=False):
    return {"login": name, "__typename": "Bot" if bot else "User"}


def issue(number, labels=(), assignees=(), updated=1, author="alice", merged_prs=(), bot=False,
          title=None, mentioned_by=(), created=None, merged_in_fork=()):
    """mentioned_by: (pr_number, merged, repo) tuples for PRs that cross-reference the issue."""
    return {
        "number": number, "title": title or f"Issue {number}", "url": f"https://github.com/{REPO}/issues/{number}",
        "createdAt": iso(created if created is not None else updated + 10), "updatedAt": iso(updated),
        "author": user(author, bot),
        "labels": {"nodes": [{"name": l} for l in labels]},
        "assignees": {"nodes": [{"login": a} for a in assignees]},
        "closedByPullRequestsReferences": {"nodes": [{"number": n, "merged": True, "repository": {"nameWithOwner": REPO}}
                                                     for n in merged_prs]
                                           + [{"number": n, "merged": True,
                                               "repository": {"nameWithOwner": "contributor/musicblocks"}}
                                              for n in merged_in_fork]},
        "timelineItems": {"nodes": [
            {"source": {"__typename": "PullRequest", "number": n, "merged": merged,
                        "url": f"https://github.com/{r}/pull/{n}", "repository": {"nameWithOwner": r}}}
            for n, merged, r in mentioned_by]},
    }


def pr(number, author="bob", closes=(), body="", draft=False, reviews=(), comments=(),
       ci="SUCCESS", committed=1, bot=False, closes_elsewhere=()):
    return {
        "number": number, "title": f"PR {number}", "body": body,
        "url": f"https://github.com/{REPO}/pull/{number}", "isDraft": draft, "createdAt": iso(committed + 1),
        "author": user(author, bot),
        "closingIssuesReferences": {"nodes": [{"number": n, "repository": {"nameWithOwner": REPO}} for n in closes]
                                    + [{"number": n, "repository": {"nameWithOwner": "sugarlabs/sugar"}}
                                       for n in closes_elsewhere]},
        "reviews": {"nodes": [{"author": user(r, r == "coderabbitai"), "state": s} for r, s in reviews]},
        "comments": {"nodes": [{"author": user(c, c == "coderabbitai"), "createdAt": iso(d)} for c, d in comments]},
        "commits": {"nodes": [{"commit": {"committedDate": iso(committed),
                                          "statusCheckRollup": {"state": ci} if ci else None}}]},
    }


class EvaluatePrTests(unittest.TestCase):
    def test_human_reviewers_exclude_bots_author_and_pending(self):
        p = dashboard.evaluate_pr(pr(1, reviews=[("walter", "APPROVED"), ("walter", "COMMENTED"),
                                                 ("coderabbitai", "COMMENTED"), ("bob", "COMMENTED"),
                                                 ("omar", "PENDING")]), NOW)
        self.assertEqual(p["humans"], ["walter"])
        self.assertEqual(p["coderabbit"], "reviewed")

    def test_coderabbit_statuses(self):
        self.assertEqual(dashboard.evaluate_pr(pr(1, draft=True), NOW)["coderabbit"], "skipped")
        self.assertEqual(dashboard.evaluate_pr(pr(1, comments=[("coderabbitai", 1)]), NOW)["coderabbit"], "summary")
        self.assertEqual(dashboard.evaluate_pr(pr(1), NOW)["coderabbit"], "none")

    def test_ci_states(self):
        for state, expected in (("SUCCESS", "passing"), ("FAILURE", "failing"), ("ERROR", "failing"),
                                ("PENDING", "running"), (None, "none")):
            self.assertEqual(dashboard.evaluate_pr(pr(1, ci=state), NOW)["ci"], expected)

    def test_stale_uses_author_activity_only(self):
        old = pr(1, committed=200, comments=[("walter", 1)])
        self.assertTrue(dashboard.evaluate_pr(old, NOW)["stale"])
        replied = pr(1, committed=200, comments=[("bob", 3)])
        self.assertFalse(dashboard.evaluate_pr(replied, NOW)["stale"])

    def test_states_partition(self):
        self.assertEqual(dashboard.evaluate_pr(pr(1), NOW)["state"], "active")
        self.assertEqual(dashboard.evaluate_pr(pr(1, draft=True), NOW)["state"], "draft")
        self.assertEqual(dashboard.evaluate_pr(pr(1, draft=True, committed=120), NOW)["state"], "stale")

    def test_links_from_github_and_text_references(self):
        p = dashboard.evaluate_pr(pr(1, closes=[5], body="Fixes #7\n<!-- Fixes #123 -->\n> Closes #8"), NOW)
        self.assertEqual(p["issues"], {5, 7})


class AnalyzeTests(unittest.TestCase):
    def analyze(self, issues, prs):
        return dashboard.analyze(issues, prs, NOW)

    def test_issue_flags(self):
        issues, _ = self.analyze(
            [issue(1), issue(2, labels=["Issue-Bug", "Good first issue"]), issue(3, assignees=["x"]),
             issue(4, labels=["Issue-Bug"], updated=100), issue(5, merged_prs=[50])],
            [pr(10, closes=[2], draft=True), pr(11, body="Fixes #2", draft=True), pr(12, body="Fixes #999")])
        by = {e["number"]: e for e in issues}
        self.assertTrue(by[1]["triage"])
        self.assertTrue(by[1]["no_known_pr"])
        self.assertFalse(by[2]["no_known_pr"])
        self.assertTrue(by[2]["draft_only"])
        self.assertEqual([p["number"] for p in by[2]["prs"]], [10, 11])
        self.assertTrue(by[2]["good_first"])
        self.assertTrue(by[3]["no_known_pr"])  # assigned, but assignment is not required here
        self.assertTrue(by[4]["stale"])
        self.assertTrue(by[5]["fixed"])

    def test_good_first_label_spellings(self):
        issues, _ = self.analyze([issue(1, labels=["good first issue"]), issue(2, labels=["good-first-issue"]),
                                  issue(3, labels=["Good First Issue"]), issue(4, labels=["first timers"])], [])
        self.assertEqual([e["good_first"] for e in issues], [True, True, True, False])

    def test_tracking_issues_are_excluded(self):
        issues, _ = self.analyze(
            [issue(1, author="github-actions", bot=True, title="Issue dashboard"),
             issue(2, author="github-actions", bot=True, title="Pull request dashboard"),
             issue(3, author="github-actions", bot=True, title="CI is failing on master"),
             issue(4, title="Issue dashboard")], [])
        self.assertEqual([e["number"] for e in issues], [3, 4])

    def test_cross_repository_closing_links_are_ignored(self):
        issues, prs = dashboard.analyze([issue(12), issue(13)],
                                        [pr(20, closes=[13], closes_elsewhere=[12])], NOW, REPO)
        self.assertEqual(prs[0]["issues"], {13})
        self.assertEqual([e["number"] for e in issues if e["prs"]], [13])

    def test_merged_mentions(self):
        issues, _ = dashboard.analyze(
            [issue(1, mentioned_by=[(50, True, REPO), (51, False, REPO), (52, True, "sugarlabs/sugar")]),
             issue(2, mentioned_by=[(60, True, REPO)], merged_prs=[60]),
             issue(3, mentioned_by=[(70, False, REPO)])], [], NOW, REPO)
        by = {e["number"]: e for e in issues}
        self.assertEqual([n for n, _ in by[1]["merged_refs"]], [50])
        self.assertFalse(by[1]["fixed"])
        self.assertEqual(by[2]["merged_refs"], [])  # already in "Fixed, still open"
        self.assertEqual(by[3]["merged_refs"], [])

    def test_pr_merged_in_a_fork_does_not_mark_the_issue_fixed(self):
        # Regression for #6019: its linked PR was merged into a contributor's fork, not upstream.
        issues, _ = dashboard.analyze([issue(6019, merged_in_fork=[1]), issue(2, merged_prs=[60])], [], NOW, REPO)
        self.assertEqual([e["fixed"] for e in issues], [False, True])

    def test_no_known_pr_excludes_wontfix_and_duplicate(self):
        issues, _ = self.analyze([issue(1, labels=["Issue-Wontfix"]), issue(2, labels=["Issue-Duplicate"]),
                                  issue(3, labels=["Issue-Bug"])], [])
        self.assertEqual([e["no_known_pr"] for e in issues], [False, False, True])

    def test_stale_days_shared_with_pr_dashboard(self):
        self.assertEqual(dashboard.STALE_DAYS, dashboard.pr_dashboard.STALE_DAYS)

    def test_issue_with_open_pr_is_not_stale(self):
        issues, _ = self.analyze([issue(1, updated=200)], [pr(2, closes=[1])])
        self.assertFalse(issues[0]["stale"])


class RenderTests(unittest.TestCase):
    def body(self, issues, prs, max_rows=120):
        i, p = dashboard.analyze(issues, prs, NOW)
        return dashboard.render(i, p, REPO, NOW, max_rows)

    def test_sections_and_counts(self):
        out = self.body([issue(1, labels=["Issue-Bug"]), issue(2), issue(3, labels=["Issue-Bug"])],
                        [pr(10, closes=[1], reviews=[("walter", "APPROVED")]), pr(11, closes=[1], draft=True)])
        for heading in ("## Issues by category · 3", "## Linked pull requests · 2", "## Contributors",
                        "## Needs triage · 1", "## More than one open pull request · 1",
                        "## Fixed, still open · 0", "## Mentioned by a merged pull request · 0",
                        "## No known pull request · 2", "## Issues with pull requests · 1"):
            self.assertIn(heading, out)
        self.assertIn("| Bug | [2](", out)
        self.assertIn("| No type label | [1](", out)
        self.assertIn("| bob | ✅ | ⬜ | ✅ 1 · walter | ✅ |", out)
        self.assertIn("| ↳ | [#11](", out)
        self.assertIn("| bob | ⬜ draft | ⏭️ draft | ⬜ 0 | ✅ |", out)

    def test_contributors_counted_and_bots_excluded(self):
        out = self.body([issue(1, author="alice"), issue(2, author="dependabot", bot=True)],
                        [pr(10, author="bob", reviews=[("alice", "COMMENTED")]),
                         pr(11, author="bob", draft=True), pr(12, author="dependabot", bot=True)])
        self.assertIn("| [bob](https://github.com/bob) | 0 | 2 | 1 | 1 | 0 | 0 |", out)
        self.assertIn("| [alice](https://github.com/alice) | 1 | 0 | 0 | 0 | 0 | 1 |", out)
        self.assertNotIn("dependabot](", out)

    def test_no_mentions(self):
        out = self.body([issue(1, author="alice")], [pr(2, closes=[1], reviews=[("walter", "APPROVED")])])
        self.assertNotRegex(out, r"(?<![\w/])@[A-Za-z0-9]")

    def test_search_links(self):
        out = self.body([issue(1, labels=["Issue-Bug"])], [])
        self.assertIn("is%3Aissue+is%3Aopen+label%3A%22Issue-Bug%22", out)
        self.assertIn("-label%3A%22Issue-Bug%22", out)

    def test_new_lists(self):
        out = self.body([issue(1, labels=["Issue-Bug"], mentioned_by=[(50, True, REPO)]),
                         issue(2, labels=["Issue-Bug"], updated=30), issue(3, labels=["Issue-Bug"], updated=2)], [])
        self.assertIn("## Mentioned by a merged pull request · 1", out)
        self.assertIn(f"| [#50](https://github.com/{REPO}/pull/50) | 1d |", out)
        no_pr = out.split("## No known pull request")[1]
        self.assertLess(no_pr.index("[#3]"), no_pr.index("[#2]"))  # most recently active first
        self.assertIn("| Category | Open | No known PR |", out)

    def test_newcomer_list_skips_possibly_fixed_issues(self):
        out = self.body([issue(1, labels=["Issue-Bug"], mentioned_by=[(50, True, REPO)]),
                         issue(2, labels=["Issue-Bug"], merged_prs=[60]), issue(3, labels=["Issue-Bug"])], [])
        self.assertIn("## No known pull request · 3", out)
        newcomer = out.split("## No known pull request")[1].split("##")[0]
        self.assertNotIn("[#1]", newcomer)
        self.assertNotIn("[#2]", newcomer)
        self.assertIn("[#3]", newcomer)

    def test_ordering(self):
        out = self.body([issue(1, created=50), issue(2, created=5), issue(3, created=20),
                         issue(4, labels=["Issue-Bug"], updated=1), issue(5, labels=["Issue-Bug"], updated=9)],
                        [pr(10, closes=[4], reviews=[("walter", "APPROVED")]), pr(11, closes=[5])])
        triage = out.split("## Needs triage")[1].split("##")[0]
        self.assertLess(triage.index("[#2]"), triage.index("[#3]"))  # newest first
        self.assertLess(triage.index("[#3]"), triage.index("[#1]"))
        with_prs = out.split("## Issues with pull requests")[1]
        self.assertLess(with_prs.index("[#5]"), with_prs.index("[#4]"))  # unreviewed PR first

    def test_contributor_table_cap(self):
        out = self.body([issue(n, author=f"user{n:03d}") for n in range(1, 61)], [])
        self.assertIn(f"_and {60 - dashboard.CONTRIBUTOR_ROWS} more._", out)

    def test_contributor_table_is_collapsed(self):
        out = self.body([issue(1)], [])
        section = out.split("## Contributors")[1].split("## Needs triage")[0]
        self.assertIn("<details>\n<summary>Show table</summary>", section)

    def test_full_report_lists_everything(self):
        i, p = dashboard.analyze([issue(n, author=f"user{n:03d}") for n in range(1, 81)], [], NOW, REPO)
        full = dashboard.render(i, p, REPO, NOW, full=True)
        self.assertNotIn("more._", full)
        self.assertIn("[user080](", full)  # contributors are not capped
        self.assertIn("issues/80)", full.split("## No known pull request")[1])  # nor is the newcomer list

    def test_shortened_lists_link_to_the_full_report(self):
        i, p = dashboard.analyze([issue(n) for n in range(1, 8)], [], NOW, REPO)
        url = f"https://github.com/{REPO}/actions/workflows/issue-dashboard.yml"
        body = dashboard.render(i, p, REPO, NOW, max_rows=3, report_url=url)
        self.assertIn(f"_and 4 more in the [full report]({url})._", body)
        self.assertNotRegex(body, r"_and \d+ more\._")
        self.assertIn(f"Every list in full: [latest run's summary]({url})", body)

    def test_row_cap(self):
        out = self.body([issue(n) for n in range(1, 8)], [], max_rows=3)
        self.assertIn("_and 4 more._", out)

    def test_body_limit(self):
        issues = [issue(n, labels=["Issue-Bug"]) for n in range(1, 400)]
        prs = [pr(1000 + n, author=f"user{n}", closes=[n, n + 1], reviews=[("walter", "APPROVED")])
               for n in range(1, 400)]
        i, p = dashboard.analyze(issues, prs, NOW)
        self.assertLessEqual(len(dashboard.render_within_limit(i, p, REPO, NOW)), dashboard.BODY_LIMIT)


class MainTests(unittest.TestCase):
    def test_dry_run_from_json_makes_no_github_calls(self):
        data = {"issues": [issue(1)], "pull_requests": [pr(2, closes=[1])]}
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(data, f)
        out = io.StringIO()
        with mock.patch.object(dashboard.issue_context, "run_gh") as run_gh, contextlib.redirect_stdout(out):
            dashboard.main(["--source-repo", REPO, "--issue-repo", REPO, "--from-json", f.name, "--dry-run"], now=NOW)
        run_gh.assert_not_called()
        self.assertIn("## Issues by category · 1", out.getvalue())

    def run_main_with_existing(self, existing_body):
        data = {"issues": [issue(1)], "pull_requests": []}
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(data, f)
        found = json.dumps([{"number": 77, "title": "Issue dashboard", "body": existing_body}])
        calls = []

        def fake(*args, **kw):
            calls.append(args)
            return found if args[0] == "api" else ""

        out = io.StringIO()
        with mock.patch.object(dashboard.issue_context, "run_gh", side_effect=fake), contextlib.redirect_stdout(out):
            dashboard.main(["--source-repo", REPO, "--issue-repo", REPO, "--from-json", f.name], now=NOW)
        return calls, out.getvalue()

    def test_skips_write_when_only_the_date_changed(self):
        i, p = dashboard.analyze([issue(1)], [], NOW, REPO)
        body = dashboard.render_within_limit(i, p, REPO, NOW).replace("2026-12-13", "2026-12-12")
        calls, out = self.run_main_with_existing(body.replace("\n", "\r\n"))
        self.assertNotIn("edit", [c[1] for c in calls if len(c) > 1])
        self.assertIn("Unchanged", out)

    def test_writes_when_content_changed(self):
        calls, _ = self.run_main_with_existing("old body")
        self.assertEqual(calls[-1][:3], ("issue", "edit", "77"))

    def test_summary_file_gets_the_full_report(self):
        data = {"issues": [issue(n) for n in range(1, 4)], "pull_requests": []}
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(data, f)
        with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False) as s:
            s.write("earlier step\n")
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            dashboard.main(["--source-repo", REPO, "--issue-repo", REPO, "--from-json", f.name,
                            "--summary-file", s.name, "--dry-run"], now=NOW)
        summary = pathlib.Path(s.name).read_text()
        self.assertTrue(summary.startswith("earlier step\n"))  # appended, never overwritten
        self.assertIn("## Issues by category · 3", summary)
        self.assertIn("latest run's summary](", out.getvalue())

    def test_updates_existing_issue(self):
        data = {"issues": [issue(1)], "pull_requests": []}
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(data, f)
        found = json.dumps([{"number": 77, "title": "Issue dashboard"}, {"number": 5, "title": "Other"}])
        calls = []

        def fake(*args, **kw):
            calls.append(args)
            return found if args[0] == "api" else ""

        with mock.patch.object(dashboard.issue_context, "run_gh", side_effect=fake), \
                contextlib.redirect_stdout(io.StringIO()):
            dashboard.main(["--source-repo", REPO, "--issue-repo", REPO, "--from-json", f.name], now=NOW)
        self.assertEqual(calls[-1][:3], ("issue", "edit", "77"))


if __name__ == "__main__":
    unittest.main()
