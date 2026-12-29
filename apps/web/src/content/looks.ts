import type { RuleId } from '@cs/scan';
/** One small example for each pattern: the wasteful way, and a better one. `looks.test.ts` has our scanner read them all: it must find every first one and no second one. */
export const LOOKS: Record<
  RuleId,
  { /** Where the waste is. */ line: number; path: string; waste: string; better: string }
> = {
  'busy-polling': {
    line: 4,
    path: 'wait.py',
    waste: `import os, time

while not os.path.exists("cake.txt"):
    time.sleep(0.01)`,
    better: `import os, time

while not os.path.exists("cake.txt"):
    time.sleep(2)`,
  },
  'network-in-loop': {
    line: 6,
    path: 'prices.py',
    waste: `import requests

def prices(ids):
    out = []
    for i in ids:
        out.append(requests.get(f"https://shop.test/price/{i}").json())
    return out`,
    better: `import requests

def prices(ids):
    many = ",".join(ids)
    return requests.get(f"https://shop.test/prices?ids={many}").json()`,
  },
  'n-plus-one-query': {
    line: 4,
    path: 'orders.py',
    waste: `def names(db, orders):
    out = []
    for o in orders:
        row = db.execute("SELECT name FROM people WHERE id = ?", (o.person,))
        out.append(row.fetchone())
    return out`,
    better: `def names(db):
    return db.execute(
        "SELECT p.name FROM orders o JOIN people p ON p.id = o.person"
    ).fetchall()`,
  },
  'nested-loop': {
    line: 4,
    path: 'match.py',
    waste: `def match(orders, people):
    out = []
    for o in orders:
        for p in people:
            if o.person == p.id:
                out.append((o, p))
    return out`,
    better: `def match(orders, people):
    by_id = {p.id: p for p in people}
    return [(o, by_id[o.person]) for o in orders if o.person in by_id]`,
  },
  'uncached-recompute': {
    line: 4,
    path: 'share.py',
    waste: `def shares(prices):
    out = []
    for p in prices:
        out.append(p / sum(prices))
    return out`,
    better: `def shares(prices):
    total = sum(prices)
    return [p / total for p in prices]`,
  },
  'string-concat-loop': {
    line: 4,
    path: 'list.py',
    waste: `def page(rows):
    text = ""
    for r in rows:
        text += f"{r.name}\\n"
    return text`,
    better: `def page(rows):
    return "\\n".join(r.name for r in rows)`,
  },
  'regex-in-loop': {
    line: 6,
    path: 'find.py',
    waste: `import re

def years(lines):
    out = []
    for line in lines:
        year = re.compile(r"\\d{4}")
        out += year.findall(line)
    return out`,
    better: `import re

YEAR = re.compile(r"\\d{4}")

def years(lines):
    return [y for line in lines for y in YEAR.findall(line)]`,
  },
  'parse-in-loop': {
    line: 6,
    path: 'menu.py',
    waste: `import json

def bill(orders, menu_text):
    total = 0
    for o in orders:
        menu = json.loads(menu_text)
        total += menu[o]
    return total`,
    better: `import json

def bill(orders, menu_text):
    menu = json.loads(menu_text)
    return sum(menu[o] for o in orders)`,
  },
  'verbose-logging': {
    line: 3,
    path: 'app.py',
    waste: `import logging

logging.basicConfig(level=logging.DEBUG)`,
    better: `import logging

logging.basicConfig(level=logging.INFO)`,
  },
  'heavy-dependency': {
    line: 1,
    path: 'average.py',
    waste: `import pandas as pd

def rows(path):
    return pd.read_csv(path).values.tolist()`,
    better: `import csv

def rows(path):
    with open(path) as f:
        return list(csv.reader(f))`,
  },
  'ci-no-cache': {
    line: 10,
    path: '.github/workflows/test.yml',
    waste: `on: workflow_dispatch
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm test`,
    better: `on: workflow_dispatch
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test`,
  },
  'ci-no-path-filter': {
    line: 1,
    path: '.github/workflows/test.yml',
    waste: `on: push
concurrency:
  group: \${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: make test`,
    better: `on:
  push:
    paths-ignore: ['**.md', 'docs/**']
concurrency:
  group: \${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: make test`,
  },
  'ci-no-cancel': {
    line: 1,
    path: '.github/workflows/test.yml',
    waste: `on:
  push:
    paths-ignore: ['**.md']
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: make test`,
    better: `on:
  push:
    paths-ignore: ['**.md']
concurrency:
  group: \${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: make test`,
  },
};
