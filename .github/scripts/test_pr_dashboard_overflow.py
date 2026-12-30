"""Tests for links below long pull request tables."""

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
