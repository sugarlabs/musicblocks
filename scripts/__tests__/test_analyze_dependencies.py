# Copyright (c) 2026 Sugar Labs
#
# This program is free software; you can redistribute it and/or
# modify it under the terms of the The GNU Affero General Public
# License as published by the Free Software Foundation; either
# version 3 of the License, or (at your option) any later version.
#
# You should have received a copy of the GNU Affero General Public
# License along with this library; if not, write to the Free Software
# Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest

SCRIPT_PATH = Path(__file__).resolve().parent.parent / "analyze-dependencies.py"


def load_analyzer_module():
    spec = importlib.util.spec_from_file_location("analyze_dependencies", SCRIPT_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


ANALYZER = load_analyzer_module()


def escape_dot(value):
    return value.replace("\\", "\\\\").replace('"', '\\"')


def invoke_main(argv, cwd=None):
    stdout = io.StringIO()
    stderr = io.StringIO()
    previous_cwd = os.getcwd()
    try:
        if cwd is not None:
            os.chdir(cwd)
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            try:
                exit_code = ANALYZER.main(argv)
            except SystemExit as exc:
                exit_code = exc.code
    finally:
        if cwd is not None:
            os.chdir(previous_cwd)

    if exit_code is None:
        exit_code = 0
    return exit_code, stdout.getvalue(), stderr.getvalue()


def valid_baseline():
    return {
        "modules_total": 0,
        "dependencies_total": 0,
        "file_edges_total": 0,
        "real_duplicate_symbols": {},
        "facade_duplicates_count": 0,
        "sccs": [],
        "cyclic_edges": [],
    }


class AnalyzeDependenciesTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory(prefix="mb-analyze-deps-")
        self.tmp_dir = Path(self._tmp.name)
        self.js_dir = self.tmp_dir / "js"
        self.out_dir = self.tmp_dir / "out"
        self.js_dir.mkdir()

    def tearDown(self):
        self._tmp.cleanup()

    def run_analyzer(self, js_dir, out_dir):
        code, _, stderr = invoke_main(
            ["--js-dir", str(js_dir), "--output-dir", str(out_dir), "--no-svg"]
        )
        self.assertEqual(code, 0, msg=stderr)
        report = json.loads((Path(out_dir) / "dependency-analysis-report.json").read_text("utf-8"))
        dot = (Path(out_dir) / "dependency-graph.dot").read_text("utf-8")
        return report, dot

    def test_tracks_duplicate_symbols_with_sorted_owners_and_deterministic_edges(self):
        (self.js_dir / "sub").mkdir()
        (self.js_dir / "__tests__").mkdir()

        (self.js_dir / "b.js").write_text("/* exported sharedFn, onlyB */\n", encoding="utf-8")
        (self.js_dir / "a.js").write_text("/* exported sharedFn */\n", encoding="utf-8")
        (self.js_dir / "sub" / "consumer.js").write_text(
            "/* global sharedFn, sharedFn, onlyB */\n", encoding="utf-8"
        )
        (self.js_dir / "__tests__" / "ignored.test.js").write_text(
            "/* exported sharedFn */\n", encoding="utf-8"
        )

        report, dot = self.run_analyzer(self.js_dir, self.out_dir)
        owner_a = "a.js"
        owner_b = "b.js"
        consumer = "sub/consumer.js"

        self.assertEqual(report["modules_total"], 3)
        self.assertEqual(report["symbol_mapping_total"], 2)
        self.assertEqual(report["duplicate_symbols_total"], 1)
        self.assertEqual(report["duplicate_symbols"], {"sharedFn": [owner_a, owner_b]})
        self.assertEqual(report["dependencies_total"], 3)

        edge_a = f'"{consumer}" -> "{owner_a}" [label="sharedFn"];'
        edge_b = f'"{consumer}" -> "{owner_b}" [label="sharedFn"];'
        edge_only_b = f'"{consumer}" -> "{owner_b}" [label="onlyB"];'
        self.assertGreater(dot.find(edge_a), -1)
        self.assertGreater(dot.find(edge_b), dot.find(edge_a))
        self.assertGreater(dot.find(edge_only_b), -1)

    def test_repeated_runs_are_identical_and_skip_self_dependencies(self):
        (self.js_dir / "self.js").write_text(
            "/* exported foo */\n/* global foo */\n", encoding="utf-8"
        )
        (self.js_dir / "other.js").write_text(
            "/* exported bar */\n/* global foo */\n", encoding="utf-8"
        )

        first_report, first_dot = self.run_analyzer(self.js_dir, self.tmp_dir / "out1")
        second_report, second_dot = self.run_analyzer(self.js_dir, self.tmp_dir / "out2")

        self.assertEqual(first_report, second_report)
        self.assertEqual(first_dot, second_dot)
        self.assertEqual(first_report["duplicate_symbols_total"], 0)
        self.assertEqual(first_report["duplicate_symbols"], {})
        self.assertEqual(first_report["dependencies_total"], 1)

    def test_rejects_missing_and_non_directory_js_dir_without_touching_outputs(self):
        self.out_dir.mkdir(parents=True, exist_ok=True)
        dot_path = self.out_dir / "dependency-graph.dot"
        report_path = self.out_dir / "dependency-analysis-report.json"
        dot_path.write_text("existing dot", encoding="utf-8")
        report_path.write_text("existing report", encoding="utf-8")

        missing_dir = self.tmp_dir / "missing"
        regular_file = self.tmp_dir / "not-a-dir.js"
        regular_file.write_text("/* exported foo */\n", encoding="utf-8")

        for invalid_path in (missing_dir, regular_file):
            code, _, stderr = invoke_main(
                ["--js-dir", str(invalid_path), "--output-dir", str(self.out_dir), "--no-svg"]
            )
            self.assertEqual(code, 2)
            self.assertIn("--js-dir", stderr)

        self.assertEqual(dot_path.read_text("utf-8"), "existing dot")
        self.assertEqual(report_path.read_text("utf-8"), "existing report")

    def test_allows_valid_empty_js_dir(self):
        report, _ = self.run_analyzer(self.js_dir, self.out_dir)
        self.assertEqual(report["modules_total"], 0)
        self.assertEqual(report["dependencies_total"], 0)
        self.assertEqual(report["symbol_mapping_total"], 0)
        self.assertEqual(report["duplicate_symbols_total"], 0)

    def test_scans_current_directory_when_js_dir_is_empty_string(self):
        (self.js_dir / "a.js").write_text("/* exported sharedFn */\n", encoding="utf-8")
        (self.js_dir / "b.js").write_text("/* global sharedFn */\n", encoding="utf-8")

        code, _, stderr = invoke_main(
            ["--js-dir", "", "--output-dir", str(self.out_dir), "--no-svg"],
            cwd=self.js_dir,
        )
        self.assertEqual(code, 0, msg=stderr)
        report = json.loads((self.out_dir / "dependency-analysis-report.json").read_text("utf-8"))
        dot = (self.out_dir / "dependency-graph.dot").read_text("utf-8")

        self.assertEqual(report["modules_total"], 2)
        self.assertEqual(report["dependencies_total"], 1)
        self.assertIn('"b.js" -> "a.js" [label="sharedFn"];', dot)

    def test_escapes_backslashes_and_double_quotes_in_dot(self):
        if os.name == "nt":
            self.skipTest("backslashes and double quotes are not valid Windows filename chars")

        quoted_dir = self.tmp_dir / 'analysis"fixture\\js'
        quoted_dir.mkdir(parents=True, exist_ok=True)
        owner_file = 'a"b\\c.js'
        (quoted_dir / owner_file).write_text("/* exported sharedFn */\n", encoding="utf-8")
        (quoted_dir / "consumer.js").write_text("/* global sharedFn */\n", encoding="utf-8")

        report, dot = self.run_analyzer(quoted_dir, self.out_dir)
        escaped = escape_dot(owner_file)

        self.assertEqual(report["modules_total"], 2)
        self.assertEqual(report["dependencies_total"], 1)
        self.assertIn(f'"{escaped}" [label="{escaped}"];', dot)
        self.assertIn(f'"consumer.js" -> "{escaped}" [label="sharedFn"];', dot)
        self.assertNotIn(f'"{owner_file}"', dot)

    def test_normalizes_eslint_global_access_qualifiers(self):
        (self.js_dir / "synthutils.js").write_text(
            "/* exported instrumentsEffects, saveMxmlOutput, readOnlyHelper, disabledGlobal */\n",
            encoding="utf-8",
        )
        (self.js_dir / "TimbreBlocks.js").write_text(
            "/* global instrumentsEffects:writeable, saveMxmlOutput:writable, "
            "readOnlyHelper: readonly, disabledGlobal:off */\n",
            encoding="utf-8",
        )

        report, dot = self.run_analyzer(self.js_dir, self.out_dir)

        self.assertEqual(report["modules_total"], 2)
        self.assertEqual(report["dependencies_total"], 3)
        self.assertIn('"TimbreBlocks.js" -> "synthutils.js" [label="instrumentsEffects"];', dot)
        self.assertIn('"TimbreBlocks.js" -> "synthutils.js" [label="saveMxmlOutput"];', dot)
        self.assertIn('"TimbreBlocks.js" -> "synthutils.js" [label="readOnlyHelper"];', dot)
        self.assertNotIn('label="disabledGlobal"', dot)

    def test_update_baseline_and_check_when_unchanged(self):
        baseline_path = self.tmp_dir / "baseline.json"
        unused_out_dir = self.tmp_dir / "unused-out"
        utils_dir = self.js_dir / "utils"
        utils_dir.mkdir(parents=True, exist_ok=True)

        (utils_dir / "musicutils-a.js").write_text("/* exported helperFn */\n", encoding="utf-8")
        (utils_dir / "musicutils.js").write_text("/* exported helperFn */\n", encoding="utf-8")
        (self.js_dir / "a.js").write_text(
            "/* exported fnA, dupSym */\n/* global fnB */\n", encoding="utf-8"
        )
        (self.js_dir / "b.js").write_text(
            "/* exported fnB, dupSym */\n/* global fnA */\n", encoding="utf-8"
        )

        code, _, stderr = invoke_main(
            [
                "--js-dir",
                str(self.js_dir),
                "--output-dir",
                str(unused_out_dir),
                "--baseline",
                str(baseline_path),
                "--update-baseline",
            ]
        )
        self.assertEqual(code, 0, msg=stderr)
        self.assertFalse(unused_out_dir.exists())

        baseline = json.loads(baseline_path.read_text("utf-8"))
        self.assertEqual(baseline["modules_total"], 4)
        self.assertEqual(baseline["dependencies_total"], 2)
        self.assertEqual(baseline["file_edges_total"], 2)
        self.assertEqual(baseline["facade_duplicates_count"], 1)
        self.assertEqual(baseline["real_duplicate_symbols"], {"dupSym": ["a.js", "b.js"]})
        self.assertEqual(baseline["sccs"], [["a.js", "b.js"]])
        self.assertEqual(baseline["cyclic_edges"], [["a.js", "b.js"], ["b.js", "a.js"]])

        check_code, check_out, check_err = invoke_main(
            ["--js-dir", str(self.js_dir), "--baseline", str(baseline_path), "--check"]
        )
        self.assertEqual(check_code, 0, msg=check_err)
        self.assertIn("No regressions detected", check_out)

    def test_check_fails_on_new_duplicates_cycles_or_edges_and_writes_summary(self):
        baseline_path = self.tmp_dir / "baseline.json"
        summary_path = self.tmp_dir / "summary.md"
        utils_dir = self.js_dir / "utils"
        utils_dir.mkdir(parents=True, exist_ok=True)

        (utils_dir / "musicutils-a.js").write_text("/* exported muOne */\n", encoding="utf-8")
        (utils_dir / "musicutils.js").write_text("/* exported muOne */\n", encoding="utf-8")
        (self.js_dir / "x.js").write_text("/* exported xFn */\n", encoding="utf-8")
        (self.js_dir / "y.js").write_text("/* exported yFn */\n", encoding="utf-8")

        code, _, stderr = invoke_main(
            ["--js-dir", str(self.js_dir), "--baseline", str(baseline_path), "--update-baseline"]
        )
        self.assertEqual(code, 0, msg=stderr)

        # Adding another intentional musicutils facade re-export should not regress duplicates.
        (utils_dir / "musicutils-a.js").write_text(
            "/* exported muOne, muTwo */\n", encoding="utf-8"
        )
        (utils_dir / "musicutils.js").write_text("/* exported muOne, muTwo */\n", encoding="utf-8")
        code, _, stderr = invoke_main(
            ["--js-dir", str(self.js_dir), "--baseline", str(baseline_path), "--check"]
        )
        self.assertEqual(code, 0, msg=stderr)

        # Introduce a real duplicate symbol and a new 2-file cycle.
        (self.js_dir / "x.js").write_text(
            "/* exported xFn, clash */\n/* global yFn */\n", encoding="utf-8"
        )
        (self.js_dir / "y.js").write_text(
            "/* exported yFn, clash */\n/* global xFn */\n", encoding="utf-8"
        )

        code, _, _ = invoke_main(
            [
                "--js-dir",
                str(self.js_dir),
                "--baseline",
                str(baseline_path),
                "--check",
                "--summary-file",
                str(summary_path),
            ]
        )
        self.assertEqual(code, 1)
        summary = summary_path.read_text("utf-8")
        self.assertIn("Dependency regressions detected", summary)
        self.assertIn("`clash`", summary)
        self.assertIn("New or expanded cycle groups (SCCs)", summary)
        self.assertIn("New cyclic edges", summary)

    def test_rejects_missing_baseline_and_conflicting_flags(self):
        custom_js = self.tmp_dir / "custom js"
        custom_js.mkdir()
        missing_baseline = self.tmp_dir / "missing baseline.json"

        code, _, stderr = invoke_main(
            ["--js-dir", str(custom_js), "--baseline", str(missing_baseline), "--check"]
        )
        self.assertEqual(code, 1)
        self.assertIn("--update-baseline", stderr)
        self.assertIn(f"--js-dir '{custom_js}'", stderr)
        self.assertIn(f"--baseline '{missing_baseline}'", stderr)

        conflict_code, _, _ = invoke_main(
            [
                "--js-dir",
                str(self.js_dir),
                "--baseline",
                str(missing_baseline),
                "--check",
                "--update-baseline",
            ]
        )
        self.assertEqual(conflict_code, 2)

    def test_flags_third_musicutils_submodule_exporting_facade_symbol(self):
        baseline_path = self.tmp_dir / "baseline.json"
        summary_path = self.tmp_dir / "summary.md"
        utils_dir = self.js_dir / "utils"
        utils_dir.mkdir(parents=True, exist_ok=True)

        (utils_dir / "musicutils.js").write_text("/* exported sharedPitch */\n", encoding="utf-8")
        (utils_dir / "musicutils-pitch.js").write_text(
            "/* exported sharedPitch */\n", encoding="utf-8"
        )

        code, _, stderr = invoke_main(
            ["--js-dir", str(self.js_dir), "--baseline", str(baseline_path), "--update-baseline"]
        )
        self.assertEqual(code, 0, msg=stderr)

        (utils_dir / "musicutils-rhythm.js").write_text(
            "/* exported sharedPitch */\n", encoding="utf-8"
        )

        code, _, _ = invoke_main(
            [
                "--js-dir",
                str(self.js_dir),
                "--baseline",
                str(baseline_path),
                "--check",
                "--summary-file",
                str(summary_path),
            ]
        )
        self.assertEqual(code, 1)
        summary = summary_path.read_text("utf-8")
        self.assertIn("`sharedPitch`", summary)
        self.assertIn("utils/musicutils-rhythm.js", summary)

    def test_matches_baselines_across_relative_absolute_and_copied_paths(self):
        baseline_path = self.tmp_dir / "baseline.json"
        copy_dir = self.tmp_dir / "copy-js"
        (self.js_dir / "utils").mkdir(parents=True, exist_ok=True)
        (copy_dir / "utils").mkdir(parents=True, exist_ok=True)

        (self.js_dir / "utils" / "a.js").write_text("/* exported dupFn */\n", encoding="utf-8")
        (self.js_dir / "b.js").write_text("/* exported dupFn */\n", encoding="utf-8")
        (copy_dir / "utils" / "a.js").write_text("/* exported dupFn */\n", encoding="utf-8")
        (copy_dir / "b.js").write_text("/* exported dupFn */\n", encoding="utf-8")

        code, _, stderr = invoke_main(
            ["--js-dir", "js", "--baseline", str(baseline_path), "--update-baseline"],
            cwd=self.tmp_dir,
        )
        self.assertEqual(code, 0, msg=stderr)

        abs_code, abs_out, abs_err = invoke_main(
            ["--js-dir", str(self.js_dir), "--baseline", str(baseline_path), "--check"]
        )
        self.assertEqual(abs_code, 0, msg=abs_err)
        self.assertIn("No regressions detected", abs_out)

        copy_code, copy_out, copy_err = invoke_main(
            ["--js-dir", str(copy_dir), "--baseline", str(baseline_path), "--check"]
        )
        self.assertEqual(copy_code, 0, msg=copy_err)
        self.assertIn("No regressions detected", copy_out)

    def test_symlink_outside_scan_dir_uses_logical_module_id(self):
        external_dir = self.tmp_dir / "external"
        external_dir.mkdir()
        external_target = external_dir / "outside.js"
        external_target.write_text("/* exported extFn */\n", encoding="utf-8")

        internal_target = self.js_dir / "real.js"
        internal_target.write_text("/* exported realFn */\n", encoding="utf-8")
        (self.js_dir / "consumer.js").write_text(
            "/* global extFn, realFn */\n", encoding="utf-8"
        )

        outside_link = self.js_dir / "linked.js"
        internal_link = self.js_dir / "alias.js"
        try:
            os.symlink(external_target, outside_link)
            os.symlink(internal_target, internal_link)
        except (OSError, NotImplementedError) as exc:
            self.skipTest(f"symlinks are unavailable in this environment: {exc}")

        report, dot = self.run_analyzer(self.js_dir, self.out_dir)

        self.assertEqual(report["modules_total"], 4)
        self.assertEqual(report["duplicate_symbols"], {"realFn": ["alias.js", "real.js"]})
        self.assertIn('"consumer.js" -> "linked.js" [label="extFn"];', dot)
        self.assertIn('"consumer.js" -> "alias.js" [label="realFn"];', dot)
        self.assertIn('"consumer.js" -> "real.js" [label="realFn"];', dot)

    def test_rejects_malformed_baseline_json_without_traceback(self):
        invalid_cases = [
            ("array root", []),
            ("empty object", {}),
            ("missing modules_total", {k: v for k, v in valid_baseline().items() if k != "modules_total"}),
            ("missing dependencies_total", {k: v for k, v in valid_baseline().items() if k != "dependencies_total"}),
            ("missing file_edges_total", {k: v for k, v in valid_baseline().items() if k != "file_edges_total"}),
            ("missing facade_duplicates_count", {k: v for k, v in valid_baseline().items() if k != "facade_duplicates_count"}),
            ("missing real_duplicate_symbols", {k: v for k, v in valid_baseline().items() if k != "real_duplicate_symbols"}),
            ("missing sccs", {k: v for k, v in valid_baseline().items() if k != "sccs"}),
            ("missing cyclic_edges", {k: v for k, v in valid_baseline().items() if k != "cyclic_edges"}),
            ("negative metric", {**valid_baseline(), "dependencies_total": -1}),
            ("bool metric", {**valid_baseline(), "modules_total": True}),
            ("string metric", {**valid_baseline(), "file_edges_total": "2"}),
            ("float metric", {**valid_baseline(), "facade_duplicates_count": 1.5}),
            ("non-object real_duplicate_symbols", {**valid_baseline(), "real_duplicate_symbols": []}),
            ("empty duplicate key", {**valid_baseline(), "real_duplicate_symbols": {"": ["a.js"]}}),
            ("non-list duplicate owners", {**valid_baseline(), "real_duplicate_symbols": {"dup": "a.js"}}),
            ("non-string duplicate owner", {**valid_baseline(), "real_duplicate_symbols": {"dup": [123]}}),
            ("empty duplicate owner", {**valid_baseline(), "real_duplicate_symbols": {"dup": [""]}}),
            ("non-list sccs", {**valid_baseline(), "sccs": {}}),
            ("non-list scc entry", {**valid_baseline(), "sccs": ["a.js"]}),
            ("non-string scc member", {**valid_baseline(), "sccs": [["a.js", 42]]}),
            ("non-list cyclic_edges", {**valid_baseline(), "cyclic_edges": {}}),
            ("cyclic_edge length 1", {**valid_baseline(), "cyclic_edges": [["a.js"]]}),
            ("cyclic_edge length 3", {**valid_baseline(), "cyclic_edges": [["a.js", "b.js", "c.js"]]}),
            ("non-string cyclic_edge node", {**valid_baseline(), "cyclic_edges": [["a.js", 9]]}),
        ]

        baseline_path = self.tmp_dir / "invalid-baseline.json"
        for label, payload in invalid_cases:
            with self.subTest(case=label):
                baseline_path.write_text(json.dumps(payload), encoding="utf-8")
                code, stdout, stderr = invoke_main(
                    ["--js-dir", str(self.js_dir), "--baseline", str(baseline_path), "--check"]
                )
                self.assertEqual(code, 1)
                self.assertEqual(stdout, "")
                self.assertIn("Missing or invalid baseline file", stderr)
                self.assertIn("--update-baseline", stderr)
                self.assertNotIn("Traceback", stderr)

    def test_check_uses_explicit_baseline_and_ignores_modified_repo_baseline(self):
        accepted_baseline = self.tmp_dir / "accepted-baseline.json"
        pr_repo_dir = self.tmp_dir / "pr-repo"
        pr_js_dir = pr_repo_dir / "js"
        pr_baseline = pr_repo_dir / "scripts" / "dependency-baseline.json"
        summary_path = self.tmp_dir / "summary.md"
        pr_js_dir.mkdir(parents=True)

        (pr_js_dir / "a.js").write_text("/* exported fnA */\n", encoding="utf-8")
        (pr_js_dir / "b.js").write_text("/* exported fnB */\n", encoding="utf-8")

        # Save the accepted target-branch baseline before the PR modifies code or its own snapshot.
        code, _, stderr = invoke_main(
            [
                "--js-dir",
                str(pr_js_dir),
                "--baseline",
                str(accepted_baseline),
                "--update-baseline",
            ]
        )
        self.assertEqual(code, 0, msg=stderr)

        # Simulate a PR that adds coupling and also overwrites scripts/dependency-baseline.json.
        (pr_js_dir / "a.js").write_text(
            "/* exported fnA, hiddenDup */\n/* global fnB */\n", encoding="utf-8"
        )
        (pr_js_dir / "b.js").write_text(
            "/* exported fnB, hiddenDup */\n/* global fnA */\n", encoding="utf-8"
        )
        code, _, stderr = invoke_main(
            ["--js-dir", str(pr_js_dir), "--baseline", str(pr_baseline), "--update-baseline"]
        )
        self.assertEqual(code, 0, msg=stderr)

        # Checking against the PR's self-updated baseline would falsely pass,
        # but checking against the explicit accepted baseline catches the regression.
        self_check_code, _, _ = invoke_main(
            ["--js-dir", str(pr_js_dir), "--baseline", str(pr_baseline), "--check"]
        )
        self.assertEqual(self_check_code, 0)

        base_sha = "0123456789abcdef"
        code, stdout, _ = invoke_main(
            [
                "--js-dir",
                str(pr_js_dir),
                "--baseline",
                str(accepted_baseline),
                "--baseline-label",
                base_sha,
                "--check",
                "--summary-file",
                str(summary_path),
            ]
        )
        self.assertEqual(code, 1)
        self.assertIn(f"Baseline revision: `{base_sha}`", stdout)
        summary = summary_path.read_text("utf-8")
        self.assertIn("Dependency regressions detected", summary)
        self.assertIn(f"Baseline revision: `{base_sha}`", summary)
        self.assertIn("`hiddenDup`", summary)
        self.assertIn("New cyclic edges", summary)

    def test_counts_unique_source_symbol_pairs_for_top_exported_symbols(self):
        # dupSym has 3 exporting modules but only 1 consumer (3 graph edges, usage count 1).
        # singleOwner has 1 exporting module and 2 consumers (2 graph edges, usage count 2).
        (self.js_dir / "owner1.js").write_text(
            "/* exported dupSym, singleOwner */\n", encoding="utf-8"
        )
        (self.js_dir / "owner2.js").write_text("/* exported dupSym */\n", encoding="utf-8")
        (self.js_dir / "owner3.js").write_text("/* exported dupSym */\n", encoding="utf-8")
        (self.js_dir / "consumer1.js").write_text(
            "/* global dupSym, singleOwner */\n", encoding="utf-8"
        )
        (self.js_dir / "consumer2.js").write_text("/* global singleOwner */\n", encoding="utf-8")

        report, dot = self.run_analyzer(self.js_dir, self.out_dir)
        self.assertEqual(report["dependencies_total"], 5)
        self.assertEqual(report["top_exported_symbols"], ["singleOwner", "dupSym"])
        self.assertEqual(dot.count('[label="dupSym"];'), 3)
        self.assertEqual(dot.count('[label="singleOwner"];'), 2)


if __name__ == "__main__":
    unittest.main()
