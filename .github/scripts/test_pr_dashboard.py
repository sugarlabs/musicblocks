#!/usr/bin/env python3
"""Regression tests for pull request dashboard readiness."""

# Copyright (c) 2026 Sugar Labs
#
# This program is free software: you can redistribute it and/or modify it
# under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your
# option) any later version.

import importlib.util
import pathlib
import unittest
from datetime import timedelta


SCRIPT = pathlib.Path(__file__).with_name("pr-dashboard.py")
SPEC = importlib.util.spec_from_file_location("pr_dashboard", SCRIPT)
dashboard = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(dashboard)


def check(name, conclusion="SUCCESS", app="github-actions"):
    return {"name": name, "conclusion": conclusion, "checkSuite": {"app": {"slug": app}}}


def approved_pr(number=1):
    now = dashboard.NOW.isoformat()
    created = (dashboard.NOW - timedelta(hours=1)).isoformat()
    rollup = {
        "state": "SUCCESS",
        "contexts": {
            "nodes": [check("CI passed"), check("Check DCO sign-off")],
            "pageInfo": {"hasNextPage": False},
        },
    }
    return {
        "number": number, "title": "Example", "url": f"https://example.org/pull/{number}",
        "author": {"login": "author", "__typename": "User"}, "createdAt": created,
        "isDraft": False, "mergeable": "MERGEABLE", "reviewDecision": "APPROVED",
        "commits": {"nodes": [{"commit": {"committedDate": now, "statusCheckRollup": rollup}}]},
        "files": {"nodes": [], "totalCount": 0}, "labels": {"nodes": []},
        "reviewRequests": {"nodes": []}, "comments": {"nodes": []},
        "latestReviews": {"nodes": [{"author": {"login": "owner"}, "state": "APPROVED",
                                     "submittedAt": now}]},
    }


def route(pr):
    return dashboard.evaluate(pr, [], ["Other"])["route"]


class ReadinessTests(unittest.TestCase):
    def test_approval_after_last_commit_respects_ci(self):
        for state, expected in (("SUCCESS", "ready"), ("PENDING", "waiting"), ("FAILURE", "author")):
            with self.subTest(state=state):
                pr = approved_pr()
                commit = pr["commits"]["nodes"][0]["commit"]
                commit["committedDate"] = (dashboard.NOW - timedelta(minutes=5)).isoformat()
                commit["statusCheckRollup"]["state"] = state
                self.assertEqual(route(pr), expected)

    def test_approval_does_not_hide_unanswered_comment(self):
        pr = approved_pr()
        pr["commits"]["nodes"][0]["commit"]["committedDate"] = (dashboard.NOW - timedelta(minutes=5)).isoformat()
        pr["comments"]["nodes"].append({
            "author": {"login": "reviewer", "__typename": "User"},
            "createdAt": (dashboard.NOW - timedelta(minutes=2)).isoformat(),
        })
        result = dashboard.evaluate(pr, [], ["Other"])
        self.assertEqual(result["route"], "author")
        self.assertEqual(result["waiting"], "<kbd>reply to</kbd> reviewer")

    def test_requires_successful_rollup(self):
        for state in ("PENDING", "EXPECTED", None):
            with self.subTest(state=state):
                pr = approved_pr()
                commit = pr["commits"]["nodes"][0]["commit"]
                commit["statusCheckRollup"] = {"state": state} if state else None
                self.assertEqual(route(pr), "waiting")

    def test_green_rollup_alone_is_insufficient(self):
        for checks in (
            [check("Other")],
            [check("CI passed")],
            [check("Check DCO sign-off")],
            [check("CI passed", "SKIPPED"), check("Check DCO sign-off")],
            [check("CI passed"), check("Check DCO sign-off", app="other")],
        ):
            with self.subTest(checks=checks):
                pr = approved_pr()
                rollup = pr["commits"]["nodes"][0]["commit"]["statusCheckRollup"]
                rollup["contexts"]["nodes"] = checks
                self.assertEqual(route(pr), "waiting")

    def test_incomplete_results_and_legacy_status(self):
        pr = approved_pr()
        contexts = pr["commits"]["nodes"][0]["commit"]["statusCheckRollup"]["contexts"]
        contexts["nodes"].append({})  # A legacy StatusContext has no CheckRun fields.
        self.assertEqual(route(pr), "ready")
        contexts["pageInfo"]["hasNextPage"] = True
        self.assertEqual(route(pr), "waiting")
        pr["commits"]["nodes"] = []
        self.assertEqual(route(pr), "waiting")

    def test_changes_requested_while_ci_pending(self):
        pr = approved_pr()
        pr["latestReviews"]["nodes"][0]["state"] = "CHANGES_REQUESTED"
        pr["reviewDecision"] = "CHANGES_REQUESTED"
        pr["commits"]["nodes"][0]["commit"]["statusCheckRollup"]["state"] = "PENDING"
        self.assertEqual(route(pr), "author")

    def test_existing_routes(self):
        pr = approved_pr()
        self.assertEqual(route(pr), "ready")
        pr["reviewDecision"] = "REVIEW_REQUIRED"
        self.assertEqual(route(pr), "review")
        pr["reviewDecision"] = "APPROVED"
        pr["mergeable"] = "UNKNOWN"
        self.assertEqual(route(pr), "waiting")
        pr["mergeable"] = "CONFLICTING"
        self.assertEqual(route(pr), "author")
        pr["mergeable"] = "MERGEABLE"
        pr["commits"]["nodes"][0]["commit"]["statusCheckRollup"]["state"] = "FAILURE"
        self.assertEqual(route(pr), "author")
        pr["labels"]["nodes"] = [{"name": "Code Freeze"}]
        self.assertEqual(route(pr), "hold")

    def test_render_separates_waiting_from_ready(self):
        waiting = approved_pr(2)
        waiting["commits"]["nodes"][0]["commit"]["statusCheckRollup"] = None
        bot = approved_pr(3)
        bot["author"]["__typename"] = "Bot"
        draft = approved_pr(4)
        draft["isDraft"] = True
        body = dashboard.render([approved_pr(), waiting, bot, draft], "owner/repo", [], ["Other"])
        self.assertIn("## Ready to merge · 1", body)
        self.assertIn("## Waiting for checks · 1", body)
        self.assertIn("[#2]", body.split("## Waiting for checks")[1].split("## ")[0])
        self.assertEqual(body.count("[#2]"), 1)
        self.assertIn("4 open = 2 above + 1 automated + 1 drafts", body)


if __name__ == "__main__":
    unittest.main()
