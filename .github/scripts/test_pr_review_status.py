"""Regression tests for the In review dashboard tables."""
import runpy
import unittest
from pathlib import Path

dashboard = runpy.run_path(str(Path(__file__).with_name("pr-dashboard.py")))


class ReviewStatusTest(unittest.TestCase):
    def entry(self, login=None, kind="User", more=False):
        reviews = [] if not login else [{
            "author": {"login": login, "__typename": kind},
            "state": "COMMENTED", "submittedAt": "2026-01-01T00:00:00Z",
        }]
        pr = {
            "number": 1, "title": "Example", "url": "https://example.org/1",
            "author": {"login": "alice"}, "createdAt": "2025-12-30T00:00:00Z",
            "mergeable": "MERGEABLE", "reviewDecision": "REVIEW_REQUIRED",
            "commits": {"nodes": [{"commit": {"committedDate": "2026-01-03T00:00:00Z"}}]},
            "comments": {"nodes": []}, "files": {"nodes": []}, "labels": {"nodes": []},
            "reviewRequests": {"nodes": [{"requestedReviewer": {"login": "bob"}}]},
            "latestReviews": {"nodes": reviews, "pageInfo": {"hasNextPage": more}},
        }
        return dashboard["evaluate"](pr, [], ["Other"])

    def test_requested_author_and_bot_do_not_count(self):
        for entry in (self.entry(), self.entry("alice"), self.entry("robot", "Bot")):
            self.assertEqual(entry["review_status"], "Needs review")

    def test_incomplete_results(self):
        self.assertEqual(self.entry(more=True)["review_status"], "Unknown")

    def test_previous_review_keeps_request_and_routing(self):
        entry = self.entry("carol")
        self.assertEqual(entry["route"], "review")
        self.assertEqual(entry["requested"], ["bob"])
        table = dashboard["table"]
        self.assertIn("| Reviewed |", table([entry], show_status=True))
        self.assertNotIn("Review status", table([entry]))
