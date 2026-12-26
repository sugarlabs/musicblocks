#!/usr/bin/env python3
"""Automated PR workflow status tests."""

# Copyright (c) 2026 Sugar Labs
#
# This program is free software: you can redistribute it and/or modify it
# under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your
# option) any later version.

import importlib.util
import json
import pathlib
import subprocess
import unittest
from unittest import mock


SCRIPT = pathlib.Path(__file__).with_name("pr-dashboard.py")
SPEC = importlib.util.spec_from_file_location("pr_dashboard", SCRIPT)
dashboard = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(dashboard)

PR = {"number": 42, "headRefOid": "abc", "author": {"__typename": "Bot"}, "isDraft": False}


def run(number, conclusion="action_required", workflow="ci", **extra):
    return {
        "path": f".github/workflows/{workflow}.yml", "run_number": number,
        "head_sha": "abc", "pull_requests": [{"number": 42}],
        "html_url": f"https://github.com/org/repo/actions/runs/{number}",
        "conclusion": conclusion, "status": "completed", **extra,
    }


class BotWorkflowTests(unittest.TestCase):
    def test_links_each_workflow_independently(self):
        status = dashboard.bot_workflow_status(PR, [run(1), run(2, "failure", "dco-check")])
        self.assertIn("[CI action required](https://github.com/org/repo/actions/runs/1)", status)
        self.assertIn("[DCO failure](https://github.com/org/repo/actions/runs/2)", status)

    def test_newer_run_supersedes_approval_in_both_orders(self):
        runs = [run(1), run(2, "success")]
        for order in (runs, runs[::-1]):
            status = dashboard.bot_workflow_status(PR, order)
            self.assertIn("CI success", status)
            self.assertNotIn("action required", status)

    def test_in_progress_and_missing_are_distinct(self):
        status = dashboard.bot_workflow_status(PR, [run(1, None, status="in_progress")])
        self.assertIn("CI in progress", status)
        self.assertIn("DCO run not found", status)

    def test_unrelated_runs_cannot_replace_current_results(self):
        runs = [run(1, "success"), run(2, head_sha="old"), run(3, pull_requests=[]),
                run(4, pull_requests=[{"number": 99}]), run(5, workflow="docker")]
        status = dashboard.bot_workflow_status(PR, runs)
        self.assertIn("CI success", status)
        self.assertNotIn("action required", status)

    @mock.patch.object(subprocess, "run")
    def test_only_open_non_draft_bots_need_a_lookup(self, api):
        api.return_value.stdout = json.dumps({"total_count": 1, "workflow_runs": [run(7)]})
        prs = [PR, dict(PR, isDraft=True), dict(PR, author=None),
               dict(PR, author={"__typename": "User"})]
        statuses = dashboard.fetch_bot_workflows(prs, "org/repo")
        api.assert_called_once()
        self.assertIn("event=pull_request&head_sha=abc", api.call_args.args[0][-1])
        self.assertIn("CI action required", statuses[42])

    @mock.patch("sys.stderr")
    @mock.patch.object(subprocess, "run")
    def test_unavailable_or_partial_responses_are_explicit(self, api, stderr):
        for failure in (subprocess.TimeoutExpired("gh", 15), subprocess.CalledProcessError(1, "gh"),
                        mock.Mock(stdout="invalid"), mock.Mock(stdout='{"total_count": 3, "workflow_runs": []}')):
            api.side_effect = [failure]
            self.assertEqual(dashboard.fetch_bot_workflows([PR], "org/repo"),
                             {42: "Workflow status unavailable"})

    def test_render_preserves_existing_blockers_and_counts(self):
        now = dashboard.NOW.isoformat()
        pr = dict(PR, title="Bot update", url="https://example.org/42", createdAt=now,
                  author={"__typename": "Bot", "login": "bot"}, mergeable="CONFLICTING",
                  reviewDecision="REVIEW_REQUIRED", commits={"nodes": []},
                  files={"nodes": [], "totalCount": 0})
        for field in ("latestReviews", "comments", "labels", "reviewRequests"):
            pr[field] = {"nodes": []}
        body = dashboard.render([pr], "org/repo", [], ["Other"], {42: "CI action required"})
        self.assertIn("CI action required · <kbd>merge conflict</kbd>", body)
        self.assertEqual(body.count("[#42]"), 1)
        self.assertIn("1 automated", body)
