"""Counts the repeats of one public project on GitHub, without any code from the site.

    python3 tools/recount.py twbs/bootstrap

It follows the definition on /how-we-know word by word and compares every check with every other one. That's slow, but easy to check.
It reads the newest 500 finished runs, without a key. GitHub allows that 60 times an hour, and one count takes five.
"""

import json
import re
import sys
from datetime import datetime, timedelta
from urllib.request import Request, urlopen

# Doing these again can be the point, so they don't count.
LEFT_OUT = """deploy release publish website pages label copilot freeze docs sync nightly autofix codeql scorecard
secur audit secret vulnerab fuzz""".split()


def time(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def ended(run):
    """When a run was over, or None if we can't know. GitHub's own limit for a job is six hours."""
    start, end = time(run["run_started_at"] or run["created_at"]), time(run["updated_at"])
    return end if timedelta(0) < end - start < timedelta(hours=6) else None


def files(run):
    """The number Git gives to one state of all files."""
    return (run["head_commit"] or {}).get("tree_id")


def count(runs):
    of_code = {r["workflow_id"] for r in runs if r["event"] in ("push", "pull_request")}
    checks = [
        r
        for r in runs
        if files(r)
        and r["workflow_id"] in of_code
        and r["event"] in ("push", "pull_request", "merge_group")
        and r["conclusion"] in ("success", "failure")
        and not any(w in f"{r['path']} {r['name']}".lower() for w in LEFT_OUT)
    ]
    repeats = [
        r
        for r in checks
        if r["event"] != "pull_request"  # GitHub mixes those with the newest main branch.
        and any(
            p["workflow_id"] == r["workflow_id"]
            and files(p) == files(r)
            and p["conclusion"] == "success"
            and ended(p)
            and ended(p) <= time(r["created_at"])
            for p in checks
            if p["id"] != r["id"]
        )
    ]
    return checks, repeats


def read(project):
    runs = {}
    for page in range(1, 6):
        ask = Request(
            f"https://api.github.com/repos/{project}/actions/runs?per_page=100&status=completed&page={page}",
            headers={"Accept": "application/vnd.github+json", "User-Agent": "recount"},
        )
        with urlopen(ask, timeout=30) as answer:
            runs.update((r["id"], r) for r in json.load(answer)["workflow_runs"])
    return list(runs.values())


if __name__ == "__main__":
    if len(sys.argv) != 2 or not re.fullmatch(r"[\w.-]+/[\w.-]+", sys.argv[1]):
        sys.exit("Type a project like this: python3 tools/recount.py twbs/bootstrap")
    try:
        all_runs = read(sys.argv[1])
    except OSError as e:
        sys.exit(f"GitHub didn't give us the list: {e}")
    found = count(all_runs)
    print(f"{len(all_runs)} finished runs, {len(found[0])} of them checked code, {len(found[1])} of those were repeats.")
