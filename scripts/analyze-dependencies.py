#!/usr/bin/env python3
import argparse
import re
import os
import json
import subprocess
from pathlib import Path
from collections import Counter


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
    """Collect module metadata and sorted multi-owner symbol mappings."""
    module_data = {}
    symbol_owners = {}

    for root, dirs, files in os.walk(js_dir):
        dirs[:] = sorted(d for d in dirs if d != "__tests__")
        for file in sorted(files):
            if not file.endswith(".js"):
                continue
            path = Path(os.path.join(root, file)).as_posix()
            exports, globals_used = parse_header_comments(path)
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
    args = parser.parse_args(argv)

    js_dir = Path(args.js_dir)
    if not js_dir.is_dir():
        parser.error(f"--js-dir must be an existing directory: {args.js_dir}")

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    dot_output = output_dir / "dependency-graph.dot"
    svg_output = output_dir / "dependency-graph.svg"
    report_output = output_dir / "dependency-analysis-report.json"

    # 1. Collect modules and map symbols to all owning modules deterministically
    module_data, symbol_to_modules, duplicate_symbols = collect_modules(js_dir)

    # 2. Build dependency graph
    dependencies, symbol_usage = build_dependency_graph(module_data, symbol_to_modules)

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
    main()