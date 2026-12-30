"""Tests for links below long pull request tables."""

# Copyright (c) 2026 Sugar Labs
#
# This program is free software: you can redistribute it and/or modify it
# under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your
# option) any later version.

import importlib.util
import pathlib
import tempfile
import unittest
from unittest import mock


SCRIPT = pathlib.Path(__file__).with_name("pr-dashboard.py")
SPEC = importlib.util.spec_from_file_location("pr_dashboard", SCRIPT)
dashboard = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(dashboard)


def entries(count):
    return [{"number": n, "url": f"/pull/{n}", "title": "Fix CI",
             "waiting": "author", "age": n, "idle": count - n}
            for n in range(1, count + 1)]


class TableOverflowTest(unittest.TestCase):
    def test_exact_limit_has_no_footer(self):
        body = dashboard.table(entries(dashboard.MAX_ROWS))
        self.assertEqual(body.count("| [#"), dashboard.MAX_ROWS)
        self.assertNotIn("more", body)

    def test_overflow_follows_table_order_without_repeating_rows(self):
        body = dashboard.table(entries(dashboard.MAX_ROWS + 2))
        self.assertEqual(body.count("| [#"), dashboard.MAX_ROWS)
        self.assertTrue(body.endswith("2 more: [#2](/pull/2), [#1](/pull/1)"))
        self.assertEqual(body.count("[#2]"), 1)

    def test_single_link_uses_the_selected_sort_key(self):
        count = dashboard.MAX_ROWS + 1
        body = dashboard.table(entries(count), last_key="idle")
        self.assertTrue(body.endswith(f"1 more: [#{count}](/pull/{count})"))


class IssueSizeTest(unittest.TestCase):
    def test_overlapping_blockers_keep_all_links_in_both_groups(self):
        prs = entries(400)
        for pr in prs:
            pr["url"] = f"https://github.com/sugarlabs/musicblocks/pull/{pr['number']}"
            pr["title"] = "Fix failing CI checks and merge conflicts"
            pr["waiting"] = "merge conflict and CI failing"
        body = dashboard.subsections(prs, lambda e: ["conflicts", "ci"], ["conflicts", "ci"])
        repo = "sugarlabs/musicblocks"
        self.assertGreater(len(body), dashboard.BODY_LIMIT)
        compact = dashboard.fit_issue(body, repo, repo)
        self.assertLessEqual(len(compact), dashboard.BODY_LIMIT)
        self.assertEqual(compact.count("280 more: #280,"), 2)
        self.assertEqual(compact.count("| #400 Fix"), 2)

    def test_large_cross_repo_report_keeps_source_repo(self):
        body = "[#3](https://github.com/org/source/pull/3)"
        with mock.patch.object(dashboard, "BODY_LIMIT", 20):
            self.assertEqual(dashboard.fit_issue(body, "org/source", "org/dashboard"), "org/source#3")

    def test_oversized_report_links_to_complete_run_summary(self):
        body = "Overview\n## In review\n" + "x" * dashboard.BODY_LIMIT
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / "summary.md"
            env = {"GITHUB_STEP_SUMMARY": str(path), "GITHUB_RUN_ID": "42", "GITHUB_REPOSITORY": "org/repo"}
            with mock.patch.dict(dashboard.os.environ, env):
                result = dashboard.fit_issue(body, "org/repo", "org/repo")
            self.assertIn("github.com/org/repo/actions/runs/42", result)
            self.assertLessEqual(len(result), dashboard.BODY_LIMIT)
            self.assertEqual(path.read_text(), body + "\n")
