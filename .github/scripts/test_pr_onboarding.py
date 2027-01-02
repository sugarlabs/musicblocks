# Copyright (C) 2027 Dinesh Yadav
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Regression tests for the aggregate onboarding report."""

import io
import subprocess
import unittest
from unittest.mock import patch

import pr_onboarding as pilot


def pr(number, login="person", draft=False, kind="User"):
    return {"number": number, "isDraft": draft,
            "author": {"login": login, "__typename": kind} if login else None}


def page(rows, total, cursor=None):
    return {"repository": {"pullRequests": {
        "nodes": rows, "totalCount": total,
        "pageInfo": {"hasNextPage": bool(cursor), "endCursor": cursor}
    }}}


@patch.object(pilot, "graphql")
class ReportTests(unittest.TestCase):
    def test_thresholds_and_aggregate_privacy(self, api):
        rows = [pr(i, name) for name, n in (("alice", 3), ("bob", 4), ("carol", 5))
                for i in range(n)]
        api.return_value = {f"q{i}": {"issueCount": i} for i in range(3)}
        output = pilot.report(rows)
        self.assertIn("| 0 | 1 | 3 | 1 |", output)
        self.assertIn("| 1 | 1 | 4 | 2 |", output)
        self.assertIn("| 2+ (comparison only) | 1 | 5 | 3 |", output)
        self.assertIn("| 0 or 1 combined | 2 | 7 | 3 |", output)
        self.assertNotIn("alice", output)

    def test_no_search_at_limit(self, api):
        rows = [pr(1), pr(2), pr(3, draft=True), pr(4, kind="Bot"), pr(5, None)]
        self.assertIn("| 0 or 1 combined | 0 | 0 | 0 |", pilot.report(rows))
        api.assert_not_called()

    def test_case_and_pagination(self, api):
        api.side_effect = [page([pr(1), pr(2)], 3, "next"), page([pr(3, "PERSON")], 3),
                           {"q0": {"issueCount": 1}}]
        self.assertIn("| 1 | 1 | 3 | 1 |", pilot.report(pilot.open_prs()))
        self.assertEqual(api.call_args_list[1].kwargs["cursor"], "next")

    def test_second_batch(self, api):
        api.side_effect = [{f"q{i}": {"issueCount": 4} for i in range(8)},
                           {"q0": {"issueCount": 0}}]
        counts = dict(pilot.merged_counts([f"user{i}" for i in range(9)]))
        self.assertEqual(counts["user8"], 0)
        self.assertEqual(counts["user7"], 4)

    def test_invalid_scan(self, api):
        for pages in ([page([], 1)], [page([pr(1), pr(1)], 2)],
                      [page([], 1, "a"), page([], 2)],
                      [page([], 1, "a"), page([], 1, "a")]):
            api.side_effect = pages
            with self.assertRaises(ValueError):
                pilot.open_prs()

    def test_history_failure_suppresses_entire_report(self, api):
        for failure in ({}, {"q0": {"issueCount": None}}, subprocess.TimeoutExpired("gh", 45)):
            api.side_effect = [page([pr(1), pr(2), pr(3)], 3), failure]
            with patch("sys.stdout", new_callable=io.StringIO) as output, patch("sys.stderr"):
                self.assertEqual(pilot.main(), 1)
                self.assertEqual(output.getvalue(), "")

    def test_invalid_login(self, api):
        with self.assertRaises(ValueError):
            list(pilot.merged_counts(["person other"]))
        api.assert_not_called()


if __name__ == "__main__":
    unittest.main()
