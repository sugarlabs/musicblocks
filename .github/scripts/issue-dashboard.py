#!/usr/bin/env python3
"""Keep one issue up to date with a dashboard of open issues and the pull requests linked to them.

Usage:
    issue-dashboard.py --source-repo OWNER/NAME --issue-repo OWNER/NAME
                       [--creator LOGIN] [--dry-run]
                       [--save-json PATH] [--from-json PATH]

Reads open issues and open pull requests from --source-repo and writes the
rendered dashboard into the body of the open issue titled ISSUE_TITLE on
--issue-repo, created by --creator, creating it on the first run. All GitHub
calls go through the `gh` CLI, so the only credential needed is GH_TOKEN with
permission to write issues on --issue-repo.

The dashboard is read-only awareness. It never assigns, labels, locks, closes,
or comments on anything; it only edits its own issue. Usernames are rendered as
links, not @mentions, so updating it notifies nobody.

Sections:

  Issues by category    one row per Issue-* type label, plus "No type label"
  Linked pull requests  open PRs that reference an open issue, drafts included,
                        with CodeRabbit, human-review and CI coverage
  Contributors          open issues and PRs per person, and reviews given
  Needs triage          issues without an Issue-* label
  More than one PR      issues with two or more open linked PRs
  Fixed, still open     issues with a merged linked PR that are still open
  Issues with PRs       per category, every linked PR with a short checklist

A PR is linked to an issue when GitHub links it (closing keywords or the
Development sidebar) or when its title or description references the issue
with a keyword such as "Fixes #N". The keyword matching is shared with
issue-context.py so the dashboard and the /context command always agree.
"""

# Copyright (c) 2026 Sugar Labs
#
# This program is free software: you can redistribute it and/or modify it
# under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or (at your
# option) any later version.
#
# This program is distributed in the hope that it will be useful, but WITHOUT
# ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
# FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License
# for more details.

import argparse
import importlib.util
import json
import pathlib
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from urllib.parse import quote_plus

_SPEC = importlib.util.spec_from_file_location(
    "issue_context", pathlib.Path(__file__).with_name("issue-context.py"))
issue_context = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(issue_context)

ISSUE_TITLE = "Issue dashboard"
STALE_DAYS = 90  # same threshold as pr-dashboard.py
TITLE_MAX = 64
BODY_LIMIT = 60000  # GitHub rejects issue bodies over 65536 characters
CODERABBIT = "coderabbitai"
GOOD_FIRST = "Good first issue"
# Matched ignoring case, spaces and hyphens, so "good-first-issue" also counts.
GOOD_FIRST_KEY = "goodfirstissue"
NO_TYPE = "No type label"
# Issue-* labels from .github/labels.yml, in display order. Any other Issue-*
# label found on an issue is shown after these.
TYPE_LABELS = [
    "Issue-Bug", "Issue-Enhancement", "Issue-Documentation", "Issue-Performance",
    "Issue-Testing", "Issue-Question", "Issue-Wontfix", "Issue-Duplicate",
]
TYPE_PREFIX = "Issue-"

COLORS = {
    "needs triage": "cf222e", "open for work": "2ea043", "has PR": "0969da",
    "2+ PRs": "bf8700", "PRs without review": "bf8700", "stale": "8b949e",
}

ISSUES_QUERY = """
query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 50, after: $cursor, states: OPEN, orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title url createdAt updatedAt
        author { login __typename }
        labels(first: 20) { nodes { name } }
        assignees(first: 10) { nodes { login } }
        closedByPullRequestsReferences(first: 10, includeClosedPrs: true) { nodes { number merged } }
      }
    }
  }
}
"""

PRS_QUERY = """
query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(first: 40, after: $cursor, states: OPEN, orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title body url isDraft createdAt
        author { login __typename }
        closingIssuesReferences(first: 10) { nodes { number } }
        reviews(first: 50) { nodes { author { login __typename } state } }
        comments(last: 20) { nodes { author { login __typename } createdAt } }
        commits(last: 1) { nodes { commit { committedDate statusCheckRollup { state } } } }
      }
    }
  }
}
"""


# ---------------------------------------------------------------- fetching

def gh(*args, stdin=None, write=False):
    """Run gh. Reads are retried by issue-context.run_gh; writes are not."""
    try:
        return issue_context.run_gh(*args, stdin=stdin, attempts=1 if write else 3, timeout=120)
    except issue_context.GitHubAPIError as exc:
        sys.exit(str(exc))


def fetch_all(repo, query, connection):
    owner, name = repo.split("/")
    nodes, cursor = [], None
    while True:
        payload = json.dumps({"query": query, "variables": {"owner": owner, "name": name, "cursor": cursor}})
        data = json.loads(gh("api", "graphql", "--input", "-", stdin=payload))
        if data.get("errors"):
            sys.exit("GitHub GraphQL error: " + "; ".join(e.get("message", "?") for e in data["errors"]))
        page = data["data"]["repository"][connection]
        nodes.extend(page["nodes"])
        if not page["pageInfo"]["hasNextPage"]:
            return nodes
        cursor = page["pageInfo"]["endCursor"]


# ---------------------------------------------------------------- helpers

def ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")) if s else None


def login(node):
    return (node or {}).get("login") or "ghost"


def is_bot(node):
    return (node or {}).get("__typename") == "Bot" or login(node).endswith("[bot]")


def nodes(conn):
    return (conn or {}).get("nodes") or []


def cell(text):
    text = (text or "").replace("|", "\\|").replace("\n", " ")
    return text[:TITLE_MAX - 1].rstrip() + "…" if len(text) > TITLE_MAX else text


def user_link(name):
    # A link, not an @mention: the dashboard is rewritten daily and must not notify anyone.
    return f"[{name}](https://github.com/{name})"


def details(summary, body, open_=False):
    return f"{'<details open>' if open_ else '<details>'}\n<summary>{summary}</summary>\n\n{body}\n\n</details>\n"


def badge(label, n):
    text = label.replace("-", "--").replace(" ", "_").replace("+", "%2B")
    return f'<img alt="{label}: {n}" src="https://img.shields.io/badge/{text}-{n}-{COLORS[label]}?style=for-the-badge">'


def search(repo, n, *qualifiers):
    q = quote_plus(" ".join(("is:issue", "is:open") + qualifiers))
    return f"[{n}](https://github.com/{repo}/issues?q={q})"


# ---------------------------------------------------------------- classification

def evaluate_pr(pr, now):
    """Summarize one open PR: state, reviewers, CodeRabbit and CI status."""
    author = login(pr.get("author"))
    reviews = [r for r in nodes(pr.get("reviews")) if r.get("state") != "PENDING"]
    humans = sorted({login(r["author"]) for r in reviews
                     if not is_bot(r.get("author")) and login(r.get("author")) != author})
    rabbit_reviewed = any(login(r.get("author")) == CODERABBIT for r in reviews)
    rabbit_commented = any(login(c.get("author")) == CODERABBIT for c in nodes(pr.get("comments")))
    if rabbit_reviewed:
        coderabbit = "reviewed"
    elif pr.get("isDraft"):
        coderabbit = "skipped"  # .coderabbit.yaml does not enable reviews of drafts
    elif rabbit_commented:
        coderabbit = "summary"
    else:
        coderabbit = "none"
    commits = nodes(pr.get("commits"))
    commit = commits[-1]["commit"] if commits else {}
    rollup = ((commit.get("statusCheckRollup") or {}).get("state") or "").upper()
    ci = {"SUCCESS": "passing", "FAILURE": "failing", "ERROR": "failing",
          "PENDING": "running", "EXPECTED": "running"}.get(rollup, "none")
    activity = [ts(commit.get("committedDate")), ts(pr.get("createdAt"))]
    activity += [ts(c.get("createdAt")) for c in nodes(pr.get("comments")) if login(c.get("author")) == author]
    last = max(a for a in activity if a)
    stale = (now - last).days >= STALE_DAYS
    linked = {i["number"] for i in nodes(pr.get("closingIssuesReferences"))}
    linked |= issue_context.referenced_issue_numbers(pr.get("title"))
    linked |= issue_context.referenced_issue_numbers(pr.get("body"))
    return {
        "number": pr["number"], "title": pr.get("title", ""), "url": pr["url"], "author": author,
        "bot": is_bot(pr.get("author")), "draft": bool(pr.get("isDraft")), "stale": stale,
        "humans": humans, "coderabbit": coderabbit, "ci": ci, "issues": linked,
        "state": "stale" if stale else ("draft" if pr.get("isDraft") else "active"),
    }


def label_key(name):
    return "".join(ch for ch in name.lower() if ch.isalnum())


def evaluate_issue(issue, prs_by_issue, now):
    labels = [l["name"] for l in nodes(issue.get("labels"))]
    types = [l for l in labels if l.startswith(TYPE_PREFIX)] or [NO_TYPE]
    prs = sorted(prs_by_issue.get(issue["number"], []), key=lambda p: p["number"])
    assigned = bool(nodes(issue.get("assignees")))
    updated = ts(issue.get("updatedAt")) or ts(issue.get("createdAt"))
    idle = (now - updated).days
    return {
        "number": issue["number"], "title": issue.get("title", ""), "url": issue["url"],
        "author": login(issue.get("author")), "bot": is_bot(issue.get("author")),
        "types": types, "prs": prs, "idle": idle,
        "triage": types == [NO_TYPE],
        "good_first": any(label_key(l) == GOOD_FIRST_KEY for l in labels),
        "open_for_work": not assigned and not prs,
        "draft_only": bool(prs) and all(p["draft"] for p in prs),
        "fixed": any(p.get("merged") for p in nodes(issue.get("closedByPullRequestsReferences"))),
        "stale": idle >= STALE_DAYS and not prs,
    }


def analyze(raw_issues, raw_prs, now):
    prs = [evaluate_pr(p, now) for p in raw_prs]
    open_numbers = {i["number"] for i in raw_issues}
    prs_by_issue = defaultdict(list)
    for p in prs:
        for n in p["issues"]:
            if n in open_numbers:
                prs_by_issue[n].append(p)
    issues = [evaluate_issue(i, prs_by_issue, now) for i in raw_issues]
    return issues, prs


# ---------------------------------------------------------------- rendering

PR_COLUMNS = "| Issue | Pull request | Author | Ready | CodeRabbit | Human reviews | CI | Idle |"


def pr_checklist(p):
    """The checklist cells for one PR: ready, CodeRabbit, human reviews, CI."""
    ready = "⬜ draft" if p["draft"] else "✅"
    if p["stale"]:
        ready += " 💤 stale"
    rabbit = {"reviewed": "✅", "summary": "⬜ summary only", "skipped": "⏭️ draft", "none": "⬜"}[p["coderabbit"]]
    n = len(p["humans"])
    reviews = f"✅ {n} · {', '.join(p['humans'])}" if n else "⬜ 0"
    ci = {"passing": "✅", "failing": "❌", "running": "⏳", "none": "⬜"}[p["ci"]]
    return [ready, rabbit, reviews, ci]


def issue_table(entries, max_rows, with_prs=True):
    """Issues, one row each; with_prs adds one row per linked PR with its checklist."""
    if not entries:
        return "_Nothing here._\n"
    if with_prs:
        rows = [PR_COLUMNS, "|---|---|---|:---:|:---:|---|:---:|---:|"]
    else:
        rows = ["| Issue | Author | Idle |", "|---|---|---:|"]
    for e in entries[:max_rows]:
        issue = f"[#{e['number']}]({e['url']}) {cell(e['title'])}"
        if not with_prs:
            rows.append(f"| {issue} | {e['author']} | {e['idle']}d |")
            continue
        for i, p in enumerate(e["prs"]):
            first = i == 0
            cells = [issue if first else "↳", f"[#{p['number']}]({p['url']})", p["author"],
                     *pr_checklist(p), f"{e['idle']}d" if first else ""]
            rows.append("| " + " | ".join(cells) + " |")
    if len(entries) > max_rows:
        rows.append(f"\n_and {len(entries) - max_rows} more._")
    return "\n".join(rows)


def type_order(issues):
    found = {t for e in issues for t in e["types"]}
    extra = sorted(t for t in found if t not in TYPE_LABELS and t != NO_TYPE)
    return [t for t in TYPE_LABELS if t in found] + extra + [NO_TYPE]


def type_name(label):
    return label[len(TYPE_PREFIX):] if label.startswith(TYPE_PREFIX) else label


def category_table(issues, repo):
    head = ["| Category | Open | Open for work | Has PR | Draft PR only | 2+ PRs | Good first | Stale |",
            "|---|---:|---:|---:|---:|---:|---:|---:|"]
    rows = []

    def counts(group, label_q):
        return [
            search(repo, len(group), *label_q),
            str(sum(e["open_for_work"] for e in group)),
            str(sum(bool(e["prs"]) for e in group)),
            str(sum(e["draft_only"] for e in group)),
            str(sum(len(e["prs"]) >= 2 for e in group)),
            search(repo, sum(e["good_first"] for e in group), *label_q, f'label:"{GOOD_FIRST}"'),
            str(sum(e["stale"] for e in group)),
        ]

    for t in type_order(issues):
        group = [e for e in issues if t in e["types"]]
        if not group and t != NO_TYPE:
            continue
        if t == NO_TYPE:
            types = [x for x in type_order(issues) if x != NO_TYPE] or TYPE_LABELS
            q = [f'-label:"{x}"' for x in types]
        else:
            q = [f'label:"{t}"']
        rows.append(f"| {type_name(t)} | " + " | ".join(counts(group, q)) + " |")
    rows.append("| **All** | " + " | ".join(f"**{c}**" for c in counts(issues, [])) + " |")
    return "\n".join(head + rows)


def linked_pr_table(prs):
    head = ["| State | PRs | CodeRabbit reviewed | 1+ human review | No human review | CI failing |",
            "|---|---:|---:|---:|---:|---:|"]
    rows = []
    for name, group in (("Ready for review", [p for p in prs if not p["draft"]]),
                        ("Draft", [p for p in prs if p["draft"]])):
        rabbit = "skipped" if name == "Draft" and not any(p["coderabbit"] == "reviewed" for p in group) \
            else str(sum(p["coderabbit"] == "reviewed" for p in group))
        rows.append(f"| {name} | {len(group)} | {rabbit} | {sum(bool(p['humans']) for p in group)} | "
                    f"{sum(not p['humans'] for p in group)} | {sum(p['ci'] == 'failing' for p in group)} |")
    return "\n".join(head + rows)


def contributor_table(issues, prs, max_rows):
    stats = defaultdict(Counter)
    for e in issues:
        if not e["bot"]:
            stats[e["author"]]["issues"] += 1
    for p in prs:
        if p["bot"]:
            continue
        stats[p["author"]]["prs"] += 1
        stats[p["author"]][p["state"]] += 1
        for r in p["humans"]:
            stats[r]["reviews"] += 1
    ranked = sorted(stats, key=lambda u: (-(stats[u]["prs"] + stats[u]["issues"] + stats[u]["reviews"]), u.lower()))
    rows = ["| Contributor | Issues opened | PRs open | Active | Draft | Stale | Reviews given |",
            "|---|---:|---:|---:|---:|---:|---:|"]
    for u in ranked[:max_rows]:
        s = stats[u]
        rows.append(f"| {user_link(u)} | {s['issues']} | {s['prs']} | {s['active']} | {s['draft']} | {s['stale']} | {s['reviews']} |")
    if len(ranked) > max_rows:
        rows.append(f"\n_and {len(ranked) - max_rows} more._")
    return len(ranked), "\n".join(rows)


def render(issues, prs, repo, now, max_rows=120):
    linked = [p for p in prs if any(p in e["prs"] for e in issues)]
    triage = [e for e in issues if e["triage"]]
    multi = sorted((e for e in issues if len(e["prs"]) >= 2), key=lambda e: (-len(e["prs"]), e["idle"]))
    fixed = [e for e in issues if e["fixed"]]
    with_prs = sorted((e for e in issues if e["prs"]), key=lambda e: e["idle"])
    unreviewed = sum(1 for p in linked if not p["draft"] and not p["humans"])
    n_contrib, contrib = contributor_table(issues, prs, max_rows)

    out = [
        '<p align="center">',
        f'  <strong>{repo}</strong> · <a href="https://github.com/{repo}/issues">{len(issues)} open issues</a>'
        f' · <a href="https://github.com/{repo}/pulls">{len(prs)} open pull requests</a><br>',
        f"  <sub>{now.strftime('%Y-%m-%d')}</sub>",
        "</p>",
        '<p align="center">',
        "  " + " ".join([
            badge("needs triage", len(triage)),
            badge("open for work", sum(e["open_for_work"] for e in issues)),
            badge("has PR", sum(bool(e["prs"]) for e in issues)),
            badge("2+ PRs", len(multi)),
            badge("PRs without review", unreviewed),
            badge("stale", sum(e["stale"] for e in issues)),
        ]),
        "</p>",
        "",
        f"## Issues by category · {len(issues)}",
        "*Maintainers, start here. An issue with two type labels is counted under both. "
        "Open and Good first open the matching GitHub search.*",
        "",
        category_table(issues, repo),
        "",
        f"## Linked pull requests · {len(linked)}",
        "*Open pull requests that reference an open issue, drafts included. "
        "CodeRabbit does not review drafts in this repository.*",
        "",
        linked_pr_table(linked),
        "",
        f"## Contributors · {n_contrib}",
        "*Open work per person. This is awareness only: nothing here assigns, reserves, or blocks an issue.*",
        "",
        contrib,
        "",
        f"## Needs triage · {len(triage)}",
        "*No `Issue-*` type label yet. Adding one moves the issue into its category.*",
        "",
        details("Show list", issue_table(triage, max_rows, with_prs=False)) if triage else "_Nothing here._\n",
        "",
        f"## More than one open pull request · {len(multi)}",
        "*Several people are working on the same issue. Contributors, review these before opening another PR.*",
        "",
        details("Show list", issue_table(multi, max_rows)) if multi else "_Nothing here._\n",
        "",
        f"## Fixed, still open · {len(fixed)}",
        "*A linked pull request was merged but the issue is still open. A maintainer can confirm and close it.*",
        "",
        details("Show list", issue_table(fixed, max_rows, with_prs=False)) if fixed else "_Nothing here._\n",
        "",
        f"## Issues with pull requests · {len(with_prs)}",
        "*Every open linked pull request, with a checklist: ready or draft, CodeRabbit, human reviews, CI.*",
        "",
    ]
    for t in type_order(with_prs):
        group = [e for e in with_prs if t in e["types"]]
        if group:
            out.append(details(f"<b>{type_name(t)}</b> · {len(group)}", issue_table(group, max_rows)))
    out += [
        "",
        f"<sub>Linked = GitHub link or a keyword reference such as \"Fixes #N\" in the PR · "
        f"Open for work = no assignee and no linked open PR · Stale = no activity for {STALE_DAYS}+ days · "
        "Active / Draft / Stale partition each person's open PRs · Reviews given = open PRs reviewed · "
        "Idle = days since the issue last changed · Updated daily by GitHub Actions</sub>",
    ]
    return "\n".join(out)


def render_within_limit(issues, prs, repo, now):
    """Shrink the long lists until the body fits in one issue."""
    for max_rows in (120, 80, 50, 30, 20, 10, 5):
        body = render(issues, prs, repo, now, max_rows)
        if len(body) <= BODY_LIMIT:
            return body
    return body[:BODY_LIMIT]


# ---------------------------------------------------------------- main

def find_issue(repo, creator):
    """The open issue this workflow owns: exact title, opened by --creator."""
    found = json.loads(gh("api", f"repos/{repo}/issues?state=open&creator={quote_plus(creator)}&per_page=100"))
    numbers = sorted(i["number"] for i in found if i["title"] == ISSUE_TITLE and "pull_request" not in i)
    return numbers[0] if numbers else None


def main(argv=None, now=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    p.add_argument("--source-repo", required=True)
    p.add_argument("--issue-repo", required=True)
    p.add_argument("--creator", default="github-actions[bot]",
                   help="login that owns the dashboard issue (your own login when testing on a fork)")
    p.add_argument("--dry-run", action="store_true", help="print the body instead of writing the issue")
    p.add_argument("--save-json", help="also save the fetched data to this file")
    p.add_argument("--from-json", help="render from data saved with --save-json instead of calling GitHub")
    a = p.parse_args(argv)
    now = now or datetime.now(timezone.utc)

    if a.from_json:
        data = json.loads(pathlib.Path(a.from_json).read_text())
    else:
        data = {"issues": fetch_all(a.source_repo, ISSUES_QUERY, "issues"),
                "pull_requests": fetch_all(a.source_repo, PRS_QUERY, "pullRequests")}
    if a.save_json:
        pathlib.Path(a.save_json).write_text(json.dumps(data))

    issues, prs = analyze(data["issues"], data["pull_requests"], now)
    body = render_within_limit(issues, prs, a.source_repo, now)
    if a.dry_run:
        print(body)
        return 0
    number = find_issue(a.issue_repo, a.creator)
    if number is None:
        url = gh("issue", "create", "--repo", a.issue_repo, "--title", ISSUE_TITLE, "--body-file", "-",
                 stdin=body, write=True)
        print(f"Created {url.strip()} ({len(body)} chars)")
    else:
        gh("issue", "edit", str(number), "--repo", a.issue_repo, "--body-file", "-", stdin=body, write=True)
        print(f"Updated {a.issue_repo}#{number} ({len(body)} chars)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
