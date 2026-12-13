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


def issue(number, labels=(), assignees=(), updated=1, author="alice", merged_prs=(), bot=False):
    return {
        "number": number, "title": f"Issue {number}", "url": f"https://github.com/{REPO}/issues/{number}",
        "createdAt": iso(updated + 10), "updatedAt": iso(updated), "author": user(author, bot),
        "labels": {"nodes": [{"name": l} for l in labels]},
        "assignees": {"nodes": [{"login": a} for a in assignees]},
        "closedByPullRequestsReferences": {"nodes": [{"number": n, "merged": True} for n in merged_prs]},
    }


def pr(number, author="bob", closes=(), body="", draft=False, reviews=(), comments=(),
       ci="SUCCESS", committed=1, bot=False):
    return {
        "number": number, "title": f"PR {number}", "body": body,
        "url": f"https://github.com/{REPO}/pull/{number}", "isDraft": draft, "createdAt": iso(committed + 1),
        "author": user(author, bot),
        "closingIssuesReferences": {"nodes": [{"number": n} for n in closes]},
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
        self.assertTrue(by[1]["open_for_work"])
        self.assertFalse(by[2]["open_for_work"])
        self.assertTrue(by[2]["draft_only"])
        self.assertEqual([p["number"] for p in by[2]["prs"]], [10, 11])
        self.assertTrue(by[2]["good_first"])
        self.assertFalse(by[3]["open_for_work"])
        self.assertTrue(by[4]["stale"])
        self.assertTrue(by[5]["fixed"])

    def test_good_first_label_spellings(self):
        issues, _ = self.analyze([issue(1, labels=["good first issue"]), issue(2, labels=["good-first-issue"]),
                                  issue(3, labels=["Good First Issue"]), issue(4, labels=["first timers"])], [])
        self.assertEqual([e["good_first"] for e in issues], [True, True, True, False])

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
                        "## Fixed, still open · 0", "## Issues with pull requests · 1"):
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
