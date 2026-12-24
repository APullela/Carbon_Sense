/** Every fix here really runs: the program before and the program after have to say the same thing, errors included. */
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { beforeAll, expect, it } from 'vitest';
import real from '../../../data/scan-real.json' with { type: 'json' };
import { apply, scan, type Tools } from './index.ts';
import { nodeTools } from './node.ts';
type Try = {
  name: string;
  /** Each call is one line whose answer is compared. */
  calls: string[];
  code: string;
  /** Whether there has to be a fix, or must not be one. Left out: either is fine, as long as nothing changes. */
  fix?: boolean;
};
const PY: Try[] = [
  {
    name: 'remembers answers in a file that starts with a function',
    calls: ['fib(12)'],
    code: 'def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
    fix: true,
  },
  {
    name: 'remembers answers after a line from the future',
    calls: ['fib(12)'],
    code: '"""Numbers."""\nfrom __future__ import annotations\nimport os\ndef fib(n: int) -> int:\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
    fix: true,
  },
  {
    name: 'remembers answers under a description that starts a line with "from"',
    calls: ['fib(12)', '__doc__'],
    code: '#!/usr/bin/env python3\n"""Numbers\nfrom the rabbits.\n"""\ndef fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
    fix: true,
  },
  {
    name: 'remembers answers when functools has another name here',
    calls: ['fib(12)'],
    code: 'import functools as ft\ndef fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
    fix: true,
  },
  {
    name: 'remembers answers when functools comes in later',
    calls: ['fib(12)'],
    code: 'import os\ndef fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\nimport functools\n',
    fix: true,
  },
  {
    name: 'the biggest of the list it goes through, which can be empty',
    calls: ['share([1, 2, 4])', 'share([])'],
    code: 'def share(parts):\n    out = []\n    for p in parts:\n        out.append(p / max(parts))\n    return out\n',
    fix: true,
  },
  {
    name: 'the biggest of another list, which can be empty',
    calls: ['share([1, 2], [4])', 'share([], [])'],
    code: 'def share(parts, all):\n    out = []\n    for p in parts:\n        out.append(p / max(all))\n    return out\n',
  },
  {
    name: 'only adds up a list when there is one',
    calls: ['add([1, 2], [3])', 'add([1, 2], None)'],
    code: 'def add(parts, extra):\n    out = []\n    for p in parts:\n        if extra is not None:\n            p += sum(extra)\n        out.append(p)\n    return out\n',
  },
  {
    name: 'goes on early when there is no list',
    calls: ['add([1, 2], [3])', 'add([1, 2], None)'],
    code: 'def add(parts, extra):\n    out = []\n    for p in parts:\n        if not extra:\n            continue\n        out.append(p + sum(extra))\n    return out\n',
  },
  {
    name: 'reads text that may be broken, and says so',
    calls: ['read([1, 2], "[1]")', 'read([1, 2], "oops")'],
    code: 'import json\ndef read(rows, raw):\n    out = []\n    for r in rows:\n        try:\n            data = json.loads(raw)\n            out.append(len(data) + 1)\n        except ValueError:\n            out.append("broken")\n    return out\n',
  },
  {
    name: 'reads it only for some',
    calls: ['read([1, 2], "[1]")', 'read([1], "[1]")'],
    code: 'import json\ndef read(rows, raw):\n    data = 0\n    out = []\n    for r in rows:\n        if r > 1:\n            data = json.loads(raw)\n        out.append(str(data))\n    return out\n',
  },
  {
    name: 'two things on one line',
    calls: ['read([1, 2], "[1]")'],
    code: 'import json\ndef read(rows, raw):\n    out = []\n    for r in rows:\n        data = json.loads(raw); out.append(r)\n        out.append(len(data))\n    return out\n',
  },
  {
    name: 'parses the same text on every trip',
    calls: ['read([1, 2], "[1]")'],
    code: 'import json\ndef read(rows, raw):\n    out = []\n    for r in rows:\n        data = json.loads(raw)\n        out.append((r, len(data)))\n    return out\n',
    fix: true,
  },
  {
    name: 'keeps what it has when a piece is broken',
    calls: ['page(["a", "b"])', 'page(["a", None])'],
    code: 'def page(rows):\n    try:\n        html = ""\n        for r in rows:\n            html += "<li>" + r\n    except TypeError:\n        pass\n    return html\n',
  },
  {
    name: 'builds a page',
    calls: ['page(["a", "b"])', 'page([])'],
    code: 'def page(rows):\n    html = ""\n    for r in rows:\n        html += "<li>" + r\n    return html\n',
    fix: true,
  },
  {
    name: 'the level has a short name here',
    calls: ['log.level'],
    code: 'import logging\nfrom logging import DEBUG\nlog = logging.getLogger("a")\nlog.setLevel(DEBUG)\nlog.level = 0\n',
  },
  {
    name: 'accents and an emoji on the same line',
    calls: ['logging.root.level > 10', 'page(["a"])'],
    code: 'import logging\nlogging.basicConfig(format="é 🙂 %(message)s", level=logging.DEBUG); logging.root.level = 30\ndef page(rows):\n    html = ""\n    for r in rows:\n        html += "🙂é" + r\n    return html\n',
    fix: true,
  },
  {
    name: 'a loop after else, and one inside a loop',
    calls: ['find([["a1"]], 1)', 'find([["a1"]], 0)', 'find([], 0)'],
    code: 'import re\ndef find(rows, on):\n    out = []\n    if on:\n        out.append(1)\n    else:\n        for row in rows:\n            for r in row:\n                p = re.compile("[0-9]")\n                out.append(p.findall(r))\n    return out\n',
    fix: true,
  },
];
const JS: Try[] = [
  {
    name: 'the loop is the only thing an if does',
    calls: ['read([1, 2], "[1]", true)', 'read([1], "[1]", false)'],
    code: 'function read(rows, raw, on) {\n  const out = [];\n  if (on)\n    for (const r of rows) {\n      const data = JSON.parse(raw);\n      out.push(r + data.length);\n    }\n  return out;\n}\n',
  },
  {
    name: 'a chain over several lines',
    calls: ['read([1, 2], "[1]")'],
    code: 'function read(rows, raw) {\n  return rows\n    .filter(Boolean)\n    .map((r) => {\n      const data = JSON.parse(raw);\n      return r + data.length;\n    });\n}\n',
    fix: true,
  },
  {
    name: 'the text gets its name in the same line of thought',
    calls: ['read([1, 2])'],
    code: 'function read(rows) {\n  const raw = "[1]",\n    out = rows.map((r) => {\n      const data = JSON.parse(raw);\n      return r + data.length;\n    });\n  return out;\n}\n',
  },
  {
    name: 'accents and an emoji on the same line',
    calls: ['read(["é1"])'],
    code: 'function read(rows) {\n  const out = [];\n  for (const r of rows) {\n    out.push("🙂é" + r.replace(new RegExp("[0-9]"), "🙂"));\n  }\n  return out;\n}\n',
  },
  {
    name: 'the outer value belongs to another function',
    calls: ['read([{ raw: "[1]", ys: [1, 2] }])'],
    code: 'function read(xs) {\n  return xs.map((x) =>\n    x.ys.map((y) => {\n      const data = JSON.parse(x.raw);\n      return y + data.length;\n    }),\n  );\n}\n',
  },
  {
    name: 'the same name outside',
    calls: ['read([1, 2], "[1]")'],
    code: 'function read(rows, raw) {\n  const data = [];\n  for (const r of rows) {\n    const data = JSON.parse(raw);\n    if (data.length !== 1) throw r;\n  }\n  return data;\n}\n',
  },
  {
    name: 'two things on one line',
    calls: ['read([1, 2], "[1]")'],
    code: 'function read(rows, raw) {\n  const out = [];\n  for (const r of rows) {\n    const data = JSON.parse(raw); out.push(r);\n    out.push(data.length + 1);\n  }\n  return out;\n}\n',
  },
  {
    name: 'text that may be broken',
    calls: ['read([1, 2], "[1]")', 'read([1, 2], "oops")'],
    code: 'function read(rows, raw) {\n  const out = [];\n  for (const r of rows) {\n    try {\n      const data = JSON.parse(raw);\n      out.push(data.length + 1);\n    } catch {\n      out.push("broken");\n    }\n  }\n  return out;\n}\n',
  },
  {
    name: 'only when there is something to read',
    calls: ['read([1, 2], "[1]")', 'read([1, 2], undefined)'],
    code: 'function read(rows, raw) {\n  const out = [];\n  for (const r of rows) {\n    if (raw) {\n      const data = JSON.parse(raw);\n      out.push(data.length + 1);\n    }\n  }\n  return out;\n}\n',
  },
  {
    name: 'the same pattern on every trip',
    calls: ['find(["a1", "b"])', 'find([])'],
    code: 'function find(rows) {\n  const out = [];\n  for (const r of rows) {\n    const p = new RegExp("\\\\d");\n    out.push(p.test(r));\n  }\n  return out;\n}\n',
    fix: true,
  },
];
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const fixed = async (path: string, t: Try) => {
  const f = await scan([{ path, text: t.code }], tools);
  return f.filter((x) => x.fix).reduce((s, x) => (s === t.code ? apply(s, x.fix!.edits) : s), t.code);
};
const RUN = `import json,sys
def go(code, calls):
    out = []
    try:
        g = {"__name__": "t"}
        exec(compile(code, "t", "exec"), g)
    except BaseException as e:
        return "WON'T START " + repr(e)
    for c in calls:
        try: out.append(repr(eval(c, g)))
        except BaseException as e: out.append("error " + type(e).__name__)
    return out
print(json.dumps([[go(a, c), go(b, c)] for a, b, c in json.load(sys.stdin)]))`;
it('there are as many programs as the site says', () => {
  expect(PY.length + JS.length).toBe(real.programs.tried);
});
it('Python says the same before and after', async () => {
  const all = await Promise.all(PY.map(async (t) => [t.code, await fixed('a.py', t), t.calls] as const)),
    said = JSON.parse(
      execFileSync('python3', ['-I', '-c', RUN], { input: JSON.stringify(all), encoding: 'utf8' }),
    ) as unknown[][];
  const wrong = PY.flatMap((t, i) => [
    ...(JSON.stringify(said[i]![0]) === JSON.stringify(said[i]![1])
      ? []
      : [`${t.name}: ${JSON.stringify(said[i])}\n${all[i]![1]}`]),
    ...(t.fix !== undefined && t.fix !== (all[i]![0] !== all[i]![1])
      ? [`${t.name}: ${t.fix ? 'no fix' : 'a fix'}`]
      : []),
  ]);
  expect(wrong).toEqual([]);
});
it('JavaScript says the same before and after', async () => {
  const run = (code: string, calls: string[]) =>
    calls.map((c) => {
      try {
        return JSON.stringify(runInNewContext(`${code};${c}`));
      } catch (e) {
        return `error ${(e as Error).name}`;
      }
    });
  const wrong: string[] = [];
  for (const t of JS) {
    const after = await fixed('a.js', t),
      [x, y] = [run(t.code, t.calls), run(after, t.calls)];
    if (JSON.stringify(x) !== JSON.stringify(y)) wrong.push(`${t.name}: ${x} | ${y}\n${after}`);
    if (t.fix !== undefined && t.fix !== (after !== t.code)) wrong.push(`${t.name}: ${t.fix ? 'no fix' : 'a fix'}`);
  }
  expect(wrong).toEqual([]);
});
