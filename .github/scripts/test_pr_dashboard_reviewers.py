"""Regression tests for reviewer counts on the PR dashboard."""

# Copyright (c) 2026 Sugar Labs
#
# This program is free software: you can redistribute it and/or modify it
# under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your
# option) any later version.

import importlib.util
import pathlib
import unittest


SCRIPT = pathlib.Path(__file__).with_name("pr-dashboard.py")
SPEC = importlib.util.spec_from_file_location("pr_dashboard", SCRIPT)
dashboard = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(dashboard)


def pull(number, *reviewers):
    return {
        "number": number, "title": "Update tests", "url": f"/pull/{number}",
        "author": {"login": "author"}, "createdAt": "2026-01-01T00:00:00Z",
        "isDraft": False, "mergeable": "MERGEABLE", "reviewDecision": "REVIEW_REQUIRED",
        "commits": {"nodes": []}, "latestReviews": {"nodes": []},
        "comments": {"nodes": []}, "labels": {"nodes": []},
        "files": {"nodes": [{"path": "planet/a.js"}, {"path": "tests/a.js"}]},
        "reviewRequests": {"nodes": [{"requestedReviewer": r} for r in reviewers]},
    }


class ReviewerSummaryTest(unittest.TestCase):
    def render(self, *prs):
        rules = [(dashboard.codeowners_regex(p), ["owner"], p, area)
                 for p, area in [("/planet/", "Planet"), ("/tests/", "Tests")]]
        return dashboard.render(prs, "org/repo", rules, dashboard.area_order(rules))

    def test_counts_each_requested_user_once_per_pr_across_areas(self):
        first = pull(1, {"login": "owner"}, {"login": "sam"}, {"login": "lee"})
        second = pull(2, {"login": "sam"})
        draft = dict(pull(3, {"login": "sam"}), isDraft=True)
        body = self.render(first, second, draft)
        self.assertIn("| @owner | Planet, Tests | 1 |", body)
        self.assertIn("| @sam | 2 |", body)
        self.assertIn("| @lee | 1 |", body)
        self.assertNotIn("| @owner | 1 |", body)

    def test_excludes_requests_waiting_on_the_author(self):
        blocked = dict(pull(1, {"login": "sam"}), mergeable="CONFLICTING")
        body = self.render(blocked, pull(2, {"login": "sam"}))
        self.assertIn("| @sam | 1 |", body)

    def test_no_extra_table_for_owners_teams_or_past_reviewers(self):
        past = pull(2)
        past["latestReviews"]["nodes"].append({
            "author": {"login": "lee"}, "state": "COMMENTED",
            "submittedAt": "2025-12-31T00:00:00Z",
        })
        body = self.render(pull(1, {"login": "owner"}, {"name": "Team"}), past)
        self.assertNotIn("| Additional reviewer |", body)
