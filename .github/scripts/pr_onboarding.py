# Copyright (C) 2027 Dinesh Yadav
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Measure the proposed two-PR guideline. Run with python3 and authenticated gh."""

import json
import re
import subprocess
import sys
from collections import Counter

REPO = "sugarlabs/musicblocks"
LIMIT = 2
OPEN = """
query($cursor: String) {
  repository(owner: "sugarlabs", name: "musicblocks") {
    pullRequests(states: OPEN, first: 100, after: $cursor,
                 orderBy: {field: CREATED_AT, direction: ASC}) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { number isDraft author { login __typename } }
    }
  }
}
"""


def graphql(query, **variables):
    args = ["gh", "api", "graphql", "--hostname", "github.com", "-f", "query=" + query]
    for key, value in variables.items():
        if value is not None:
            args.extend(["-f", f"{key}={value}"])
    result = subprocess.run(args, capture_output=True, check=True, timeout=45)
    response = json.loads(result.stdout)
    if response.get("errors"):
        raise ValueError("Incomplete response")
    return response["data"]


def open_prs():
    cursor = None
    seen = set()
    rows = {}
    expected = None
    while True:
        page = graphql(OPEN, cursor=cursor)["repository"]["pullRequests"]
        if expected is None:
            expected = page["totalCount"]
        if expected != page["totalCount"]:
            raise ValueError("Open count changed")
        for pr in page["nodes"]:
            if pr["number"] in rows:
                raise ValueError("Repeated PR")
            rows[pr["number"]] = pr
        info = page["pageInfo"]
        if not info["hasNextPage"]:
            break
        cursor = info["endCursor"]
        if not cursor or cursor in seen:
            raise ValueError("Invalid cursor")
        seen.add(cursor)
    if len(rows) != expected:
        raise ValueError("Missing PRs")
    return rows.values()


def merged_counts(logins):
    for start in range(0, len(logins), 8):
        batch = logins[start:start + 8]
        fields = []
        for i, login in enumerate(batch):
            if not re.fullmatch(r"[a-zA-Z0-9-]+", login):
                raise ValueError("Unsupported login")
            search = f"repo:{REPO} is:pr is:merged author:{login}"
            fields.append(f'q{i}: search(query: "{search}", type: ISSUE, first: 1) {{ issueCount }}')
        data = graphql("{" + " ".join(fields) + "}")
        for i, login in enumerate(batch):
            count = data[f"q{i}"]["issueCount"]
            if type(count) is not int or count < 0:
                raise ValueError("Invalid history")
            yield login, count


def report(prs):
    active = Counter()
    drafts = excluded = 0
    for pr in prs:
        author = pr["author"]
        if pr["isDraft"]:
            drafts += 1
        elif not author or author["__typename"] != "User":
            excluded += 1
        else:
            active[author["login"].lower()] += 1

    candidates = [login for login, count in active.items() if count > LIMIT]
    groups = [[], [], []]
    for login, merged in merged_counts(candidates):
        groups[min(merged, 2)].append(active[login])

    lines = [
        f"## {REPO} onboarding estimate",
        f"Excluded {drafts} drafts and {excluded} other PRs without a User author.",
        f"Of {len(active)} accounts with open non-drafts, {len(candidates)} have more than two.",
        "",
        "| Prior merges | Accounts above two | Open non-drafts | PRs beyond two |",
        "| --- | ---: | ---: | ---: |",
    ]
    for label, values in zip(("0", "1", "2+ (comparison only)", "0 or 1 combined"),
                             groups + [groups[0] + groups[1]]):
        excess = sum(count - LIMIT for count in values)
        lines.append(f"| {label} | {len(values)} | {sum(values)} | {excess} |")
    return "\n".join(lines)


def main():
    try:
        print(report(open_prs()))
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError, AttributeError):
        print("Estimate unavailable. Check gh access and retry the full scan.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
