#!/usr/bin/env python3
import argparse
import re
import os
import json
import shlex
import subprocess
import sys
from pathlib import Path
from collections import Counter

DEFAULT_BASELINE_PATH = Path(__file__).resolve().parent / "dependency-baseline.json"
FACADE_PATTERN = re.compile(r"^musicutils(?:-[^.]+)?\.js$")


def parse_global_symbols(comment_body):
    """Extract normalized global symbol names, stripping ESLint access qualifiers."""
    symbols = []
    normalized = re.sub(r"\s*:\s*", ":", comment_body)
    for token in re.split(r"[,\s]+", normalized):
        token = token.strip()
        if not token:
            continue
        if ":" in token:
            symbol, qualifier = token.split(":", 1)
            if qualifier.lower() == "off":
                continue
            symbol = symbol.strip()
            if symbol:
                symbols.append(symbol)
        else:
            symbols.append(token)
    return symbols


def parse_header_comments(file_path):
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()

    # Extract exported
    exports = []
    for match in re.findall(r"/\*\s*exported\s*(.*?)\*/", content, re.DOTALL):
        exports.extend([e.strip() for e in re.split(r"[,\s]+", match) if e.strip()])

    # Extract global/globals combined (normalizing ESLint qualifiers like :writable/:writeable)
    globals_used = []
    for match in re.findall(r"/\*\s*globals?\s*(.*?)\*/", content, re.DOTALL):
        globals_used.extend(parse_global_symbols(match))

    return exports, globals_used


def collect_modules(js_dir):
    """Collect module metadata with root-relative POSIX paths and sorted owners."""
    root_dir = Path(js_dir).resolve()
    module_data = {}
    symbol_owners = {}

    for root, dirs, files in os.walk(root_dir):
        dirs[:] = sorted(d for d in dirs if d != "__tests__")
        for file in sorted(files):
            if not file.endswith(".js"):
                continue
            discovered_path = Path(root) / file
            path = discovered_path.relative_to(root_dir).as_posix()
            exports, globals_used = parse_header_comments(discovered_path)
            unique_exports = sorted(set(exports))
            unique_globals = sorted(set(globals_used))
            module_data[path] = {
                "exports": unique_exports,
                "globals": unique_globals,
                "file": file,
            }
            for symbol in unique_exports:
                symbol_owners.setdefault(symbol, []).append(path)

    symbol_to_modules = {
        symbol: sorted(set(owners)) for symbol, owners in sorted(symbol_owners.items())
    }
    duplicate_symbols = {
        symbol: owners for symbol, owners in symbol_to_modules.items() if len(owners) > 1
    }
    return module_data, symbol_to_modules, duplicate_symbols


def build_dependency_graph(module_data, symbol_to_modules):
    """Build deterministic (source, target, symbol) edges and usage counts."""
    edge_set = set()
    for path in sorted(module_data):
        for symbol in module_data[path]["globals"]:
            for target in symbol_to_modules.get(symbol, ()):
                if target != path:
                    edge_set.add((path, target, symbol))

    dependencies = sorted(edge_set)
    unique_usages = sorted({(source, symbol) for source, _, symbol in dependencies})
    symbol_usage = Counter(symbol for _, symbol in unique_usages)
    return dependencies, symbol_usage


def is_facade_duplicate(owners):
    """Return True when a symbol is re-exported solely by musicutils.js and one sibling submodule."""
    if len(owners) != 2:
        return False
    paths = [Path(owner) for owner in owners]
    basenames = [p.name for p in paths]
    return (
        paths[0].parent == paths[1].parent
        and "musicutils.js" in basenames
        and all(FACADE_PATTERN.match(name) for name in basenames)
    )


def classify_duplicates(duplicate_symbols):
    """Split duplicate exports into intentional facade re-exports and real collisions."""
    real_duplicates = {}
    facade_duplicates = {}
    for symbol, owners in sorted(duplicate_symbols.items()):
        if is_facade_duplicate(owners):
            facade_duplicates[symbol] = owners
        else:
            real_duplicates[symbol] = owners
    return real_duplicates, facade_duplicates


def find_sccs_and_cyclic_edges(module_data, dependencies):
    """Find non-trivial SCCs (Tarjan, iterative) and intra-SCC file edges."""
    adj = {path: set() for path in sorted(module_data)}
    for source, target, _ in dependencies:
        adj.setdefault(source, set()).add(target)

    file_edges = sorted((source, target) for source in sorted(adj) for target in sorted(adj[source]))
    adj_sorted = {node: sorted(targets) for node, targets in adj.items()}

    index_counter = 0
    indices = {}
    lowlink = {}
    on_stack = set()
    tarjan_stack = []
    sccs = []

    for start in sorted(adj_sorted):
        if start in indices:
            continue
        call_stack = [(start, 0)]
        indices[start] = lowlink[start] = index_counter
        index_counter += 1
        tarjan_stack.append(start)
        on_stack.add(start)

        while call_stack:
            node, neighbor_idx = call_stack[-1]
            neighbors = adj_sorted.get(node, ())
            if neighbor_idx < len(neighbors):
                call_stack[-1] = (node, neighbor_idx + 1)
                neighbor = neighbors[neighbor_idx]
                if neighbor not in indices:
                    indices[neighbor] = lowlink[neighbor] = index_counter
                    index_counter += 1
                    tarjan_stack.append(neighbor)
                    on_stack.add(neighbor)
                    call_stack.append((neighbor, 0))
                elif neighbor in on_stack:
                    lowlink[node] = min(lowlink[node], indices[neighbor])
            else:
                call_stack.pop()
                if call_stack:
                    parent = call_stack[-1][0]
                    lowlink[parent] = min(lowlink[parent], lowlink[node])
                if lowlink[node] == indices[node]:
                    component = []
                    while True:
                        member = tarjan_stack.pop()
                        on_stack.remove(member)
                        component.append(member)
                        if member == node:
                            break
                    if len(component) > 1:
                        sccs.append(sorted(component))

    sccs.sort()
    node_to_scc = {}
    for scc_idx, component in enumerate(sccs):
        for member in component:
            node_to_scc[member] = scc_idx

    cyclic_edges = [
        [source, target]
        for source, target in file_edges
        if source in node_to_scc and node_to_scc[source] == node_to_scc.get(target)
    ]
    return file_edges, sccs, cyclic_edges


def build_baseline_snapshot(module_data, duplicate_symbols, dependencies):
    """Build a deterministic dependency baseline snapshot."""
    real_duplicates, facade_duplicates = classify_duplicates(duplicate_symbols)
    file_edges, sccs, cyclic_edges = find_sccs_and_cyclic_edges(module_data, dependencies)
    return {
        "modules_total": len(module_data),
        "dependencies_total": len(dependencies),
        "file_edges_total": len(file_edges),
        "real_duplicate_symbols": real_duplicates,
        "facade_duplicates_count": len(facade_duplicates),
        "sccs": sccs,
        "cyclic_edges": cyclic_edges,
    }


REQUIRED_INT_METRICS = (
    "modules_total",
    "dependencies_total",
    "file_edges_total",
    "facade_duplicates_count",
)


def _is_non_negative_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


def validate_baseline(baseline):
    """Validate baseline JSON structure and nested types before comparison."""
    if not isinstance(baseline, dict):
        raise ValueError("baseline root must be a JSON object")

    for key in REQUIRED_INT_METRICS:
        if key not in baseline:
            raise ValueError(f"missing required integer field '{key}'")
        if not _is_non_negative_int(baseline[key]):
            raise ValueError(f"field '{key}' must be a non-negative integer")

    if "real_duplicate_symbols" not in baseline:
        raise ValueError("missing required object field 'real_duplicate_symbols'")
    real_dups = baseline["real_duplicate_symbols"]
    if not isinstance(real_dups, dict):
        raise ValueError("field 'real_duplicate_symbols' must be an object")
    for symbol, owners in real_dups.items():
        if not isinstance(symbol, str) or not symbol:
            raise ValueError("field 'real_duplicate_symbols' keys must be non-empty strings")
        if not isinstance(owners, list) or not all(
            isinstance(owner, str) and owner for owner in owners
        ):
            raise ValueError(
                f"field 'real_duplicate_symbols.{symbol}' must be a list of non-empty strings"
            )

    if "sccs" not in baseline:
        raise ValueError("missing required array field 'sccs'")
    sccs = baseline["sccs"]
    if not isinstance(sccs, list):
        raise ValueError("field 'sccs' must be a list of module-ID lists")
    for idx, component in enumerate(sccs):
        if not isinstance(component, list) or not all(
            isinstance(member, str) and member for member in component
        ):
            raise ValueError(f"field 'sccs[{idx}]' must be a list of non-empty strings")

    if "cyclic_edges" not in baseline:
        raise ValueError("missing required array field 'cyclic_edges'")
    cyclic_edges = baseline["cyclic_edges"]
    if not isinstance(cyclic_edges, list):
        raise ValueError("field 'cyclic_edges' must be a list of [source, target] string pairs")
    for idx, edge in enumerate(cyclic_edges):
        if (
            not isinstance(edge, list)
            or len(edge) != 2
            or not all(isinstance(node, str) and node for node in edge)
        ):
            raise ValueError(
                f"field 'cyclic_edges[{idx}]' must be a list of exactly two non-empty strings"
            )


def compare_baseline(current, baseline):
    """Compare current snapshot against baseline, reporting only regressions."""
    base_dups = baseline.get("real_duplicate_symbols", {})
    new_duplicate_symbols = {}
    for symbol, owners in sorted(current["real_duplicate_symbols"].items()):
        base_owners = set(base_dups.get(symbol, ()))
        if symbol not in base_dups or any(owner not in base_owners for owner in owners):
            new_duplicate_symbols[symbol] = owners

    base_scc_sets = [set(component) for component in baseline.get("sccs", ())]
    new_sccs = [
        component
        for component in current["sccs"]
        if not any(set(component).issubset(base_set) for base_set in base_scc_sets)
    ]

    base_cyclic = {(src, tgt) for src, tgt in baseline.get("cyclic_edges", ())}
    new_cyclic_edges = [
        edge for edge in current["cyclic_edges"] if (edge[0], edge[1]) not in base_cyclic
    ]

    dependencies_delta = current["dependencies_total"] - baseline.get("dependencies_total", 0)
    file_edges_delta = current["file_edges_total"] - baseline.get("file_edges_total", 0)

    has_regression = bool(
        new_duplicate_symbols
        or new_sccs
        or new_cyclic_edges
        or dependencies_delta > 0
        or file_edges_delta > 0
    )
    return {
        "ok": not has_regression,
        "dependencies_delta": dependencies_delta,
        "file_edges_delta": file_edges_delta,
        "new_duplicate_symbols": new_duplicate_symbols,
        "new_sccs": new_sccs,
        "new_cyclic_edges": new_cyclic_edges,
    }


def format_check_summary(current, baseline, diff, baseline_label=None):
    """Render a concise Markdown summary for CLI output and GitHub Actions."""
    status = "No regressions detected" if diff["ok"] else "Dependency regressions detected"
    lines = [
        f"### Dependency Baseline Check: {status}",
    ]
    if baseline_label:
        lines.extend(["", f"Baseline revision: `{baseline_label}`"])
    lines.extend(
        [
            "",
            "| Metric | Baseline | Current | Delta |",
            "| :--- | ---: | ---: | ---: |",
            f"| Modules | {baseline.get('modules_total', 0)} | {current['modules_total']} | {current['modules_total'] - baseline.get('modules_total', 0):+d} |",
            f"| Implicit global edges | {baseline.get('dependencies_total', 0)} | {current['dependencies_total']} | {diff['dependencies_delta']:+d} |",
            f"| File-level edges | {baseline.get('file_edges_total', 0)} | {current['file_edges_total']} | {diff['file_edges_delta']:+d} |",
            f"| Real duplicate symbols | {len(baseline.get('real_duplicate_symbols', {}))} | {len(current['real_duplicate_symbols'])} | {len(current['real_duplicate_symbols']) - len(baseline.get('real_duplicate_symbols', {})):+d} |",
            f"| Facade re-exports (ignored) | {baseline.get('facade_duplicates_count', 0)} | {current['facade_duplicates_count']} | {current['facade_duplicates_count'] - baseline.get('facade_duplicates_count', 0):+d} |",
            f"| Cycle groups (SCCs) | {len(baseline.get('sccs', []))} | {len(current['sccs'])} | {len(current['sccs']) - len(baseline.get('sccs', [])):+d} |",
            f"| Cyclic edges | {len(baseline.get('cyclic_edges', []))} | {len(current['cyclic_edges'])} | {len(current['cyclic_edges']) - len(baseline.get('cyclic_edges', [])):+d} |",
        ]
    )
    if diff["new_duplicate_symbols"]:
        lines.extend(["", "**New real duplicate symbols:**"])
        for symbol, owners in diff["new_duplicate_symbols"].items():
            lines.append(f"- `{symbol}`: {', '.join(f'`{owner}`' for owner in owners)}")
    if diff["new_sccs"]:
        lines.extend(["", "**New or expanded cycle groups (SCCs):**"])
        for component in diff["new_sccs"]:
            lines.append(f"- {', '.join(f'`{member}`' for member in component)}")
    if diff["new_cyclic_edges"]:
        lines.extend(["", "**New cyclic edges:**"])
        for source, target in diff["new_cyclic_edges"]:
            lines.append(f"- `{source}` -> `{target}`")
    return "\n".join(lines) + "\n"


def escape_dot_string(value):
    """Escape backslashes and double quotes for double-quoted DOT strings."""
    return value.replace("\\", "\\\\").replace('"', '\\"')


def main(argv=None):
    parser = argparse.ArgumentParser(description="Analyze implicit global dependencies in JS files.")
    parser.add_argument("--js-dir", default="js", help="Directory to scan for JS files.")
    parser.add_argument(
        "--output-dir",
        default="Docs/architecture",
        help="Directory to write DOT, SVG, and JSON outputs.",
    )
    parser.add_argument("--no-svg", action="store_true", help="Skip Graphviz SVG generation.")
    parser.add_argument(
        "--baseline",
        default=str(DEFAULT_BASELINE_PATH),
        help="Path to the committed dependency baseline JSON file.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Compare current dependencies against --baseline without writing DOT/SVG/report files.",
    )
    parser.add_argument(
        "--update-baseline",
        action="store_true",
        help="Write the current dependency snapshot to --baseline without writing DOT/SVG/report files.",
    )
    parser.add_argument(
        "--baseline-label",
        default=None,
        help="Optional label (e.g., target commit SHA) identifying the baseline revision in the summary.",
    )
    parser.add_argument(
        "--summary-file",
        default=None,
        help="Optional path to append a Markdown summary (e.g., $GITHUB_STEP_SUMMARY) in --check mode.",
    )
    args = parser.parse_args(argv)

    if args.check and args.update_baseline:
        parser.error("--check and --update-baseline cannot be used together.")

    js_dir = Path(args.js_dir)
    if not js_dir.is_dir():
        parser.error(f"--js-dir must be an existing directory: {args.js_dir}")

    # 1. Collect modules and map symbols to all owning modules deterministically
    module_data, symbol_to_modules, duplicate_symbols = collect_modules(js_dir)

    # 2. Build dependency graph
    dependencies, symbol_usage = build_dependency_graph(module_data, symbol_to_modules)

    if args.update_baseline:
        baseline_path = Path(args.baseline)
        baseline_path.parent.mkdir(parents=True, exist_ok=True)
        snapshot = build_baseline_snapshot(module_data, duplicate_symbols, dependencies)
        with open(baseline_path, "w", encoding="utf-8") as f:
            json.dump(snapshot, f, indent=4)
            f.write("\n")
        print(f"Updated dependency baseline: {baseline_path}")
        return 0

    if args.check:
        baseline_path = Path(args.baseline)
        try:
            with open(baseline_path, "r", encoding="utf-8") as f:
                baseline = json.load(f)
            validate_baseline(baseline)
        except (OSError, json.JSONDecodeError, ValueError) as exc:
            print(f"Missing or invalid baseline file {baseline_path}: {exc}", file=sys.stderr)
            print(
                f"Run: python3 scripts/analyze-dependencies.py --update-baseline "
                f"--js-dir {shlex.quote(args.js_dir)} --baseline {shlex.quote(args.baseline)}",
                file=sys.stderr,
            )
            return 1

        snapshot = build_baseline_snapshot(module_data, duplicate_symbols, dependencies)
        diff = compare_baseline(snapshot, baseline)
        summary_md = format_check_summary(
            snapshot, baseline, diff, baseline_label=args.baseline_label
        )
        print(summary_md, end="")

        if args.summary_file:
            summary_path = Path(args.summary_file)
            summary_path.parent.mkdir(parents=True, exist_ok=True)
            with open(summary_path, "a", encoding="utf-8") as f:
                f.write(summary_md)

        return 0 if diff["ok"] else 1

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    dot_output = output_dir / "dependency-graph.dot"
    svg_output = output_dir / "dependency-graph.svg"
    report_output = output_dir / "dependency-analysis-report.json"

    # 3. Generate DOT file
    with open(dot_output, "w", encoding="utf-8") as f:
        f.write("digraph G {\n")
        f.write("  rankdir=LR;\n")
        f.write("  overlap=false;\n")
        f.write("  splines=true;\n")
        f.write("  concentrate=true;\n")
        f.write("\n")
        f.write("  node [shape=box, style=filled, fillcolor=lightyellow, fontsize=10];\n")
        f.write("  edge [arrowsize=0.6, fontsize=8];\n")
        f.write("\n")
        for path in sorted(module_data):
            data = module_data[path]
            node_id = f'"{escape_dot_string(path)}"'
            label = escape_dot_string(data["file"])
            f.write(f'  {node_id} [label="{label}"];\n')

        for source, target, symbol in dependencies:
            escaped_source = escape_dot_string(source)
            escaped_target = escape_dot_string(target)
            escaped_symbol = escape_dot_string(symbol)
            f.write(f'  "{escaped_source}" -> "{escaped_target}" [label="{escaped_symbol}"];\n')

        f.write("}\n")

    # 4. Generate SVG if Graphviz is installed
    if not args.no_svg:
        try:
            subprocess.run(["dot", "-Tsvg", str(dot_output), "-o", str(svg_output)], check=True)
            print(f"Generated {svg_output}")
        except (subprocess.CalledProcessError, FileNotFoundError):
            print("Note: Graphviz 'dot' command not found. SVG generation skipped.")

    print(f"Processed {len(module_data)} modules.")
    print(f"Found {len(dependencies)} implicit dependencies via globals.")
    print(f"Found {len(duplicate_symbols)} duplicate exported symbols.")
    print(f"Generated {dot_output}")

    # 5. Summary Report
    with open(report_output, "w", encoding="utf-8") as f:
        summary = {
            "modules_total": len(module_data),
            "dependencies_total": len(dependencies),
            "symbol_mapping_total": len(symbol_to_modules),
            "duplicate_symbols_total": len(duplicate_symbols),
            "duplicate_symbols": duplicate_symbols,
            "top_exported_symbols": [
                sym for sym, _ in sorted(symbol_usage.items(), key=lambda item: (-item[1], item[0]))[:20]
            ],
        }
        json.dump(summary, f, indent=2)
        f.write("\n")
    print(f"Generated {report_output}")


if __name__ == "__main__":
    raise SystemExit(main())