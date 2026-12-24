/** Small programs with awkward but ordinary code. runs.test.ts runs each one before and after its fix. */
export type Try = {
  name: string;
  /** Each call is one line whose answer is compared. */
  calls: string[];
  code: string;
  /** Whether there has to be a fix, or must not be one. Left out: either is fine, as long as nothing changes. */
  fix?: boolean;
  /** Still goes wrong, and no rule can see it coming. */
  known?: boolean;
};
export const PY: Try[] = [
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
  // From here on, something changes that looks as if it stays the same, or the other way round.
  {
    name: 'alias grows',
    calls: ['f([1,2])'],
    code: 'def f(xs):\n    ys = xs\n    out = []\n    for i in [5, 6]*20:\n        ys.append(i)\n        out.append(i / sum(xs))\n    return out\n',
  },
  {
    name: 'helper grows',
    calls: ['f([1,2],[3,4])'],
    code: 'def grow(a, v):\n    a.append(v)\ndef f(xs, rows):\n    out = []\n    for r in rows:\n        grow(xs, r)\n        out.append(r / sum(xs))\n    return out\n',
  },
  {
    name: 'index write',
    calls: ['f([1,2],[3,4])'],
    code: 'def f(xs, rows):\n    out = []\n    for r in rows:\n        xs[0] = r\n        out.append(r / sum(xs))\n    return out\n',
  },
  {
    name: 'del item',
    calls: ['f([1,2,3],[3,4])'],
    code: 'def f(xs, rows):\n    out = []\n    for r in rows:\n        out.append(r / sum(xs))\n        del xs[0]\n    return out\n',
  },
  {
    name: 'iadd list',
    calls: ['f([1,2,3],[3,4])'],
    code: 'def f(xs, rows):\n    out = []\n    for r in rows:\n        out.append(r / sum(xs))\n        xs += [r]\n    return out\n',
  },
  {
    name: 'attr changes',
    calls: ['f([1,2])'],
    code: 'class A: pass\ndef f(rows):\n    a = A()\n    a.xs = [1]\n    out = []\n    for r in rows:\n        a.xs.append(r)\n        out.append(r / sum(a.xs))\n    return out\n',
  },
  {
    name: 'self method grows',
    calls: ['B().f([1,2])'],
    code: 'class B:\n    def __init__(self):\n        self.xs = [1]\n    def add(self, r):\n        self.xs.append(r)\n    def f(self, rows):\n        out = []\n        for r in rows:\n            self.add(r)\n            out.append(r / sum(self.xs))\n        return out\n',
  },
  {
    name: 'generator',
    calls: ['f(iter([1,2,3]), [1,2])'],
    code: 'def f(xs, rows):\n    out = []\n    for r in rows:\n        out.append(r + sum(xs))\n    return out\n',
    known: true,
  },
  {
    name: 'closure reads text',
    calls: ["f(['a','b'])"],
    code: "def f(rows):\n    seen = []\n    html = ''\n    show = lambda: seen.append(html)\n    html = ''\n    for r in rows:\n        html += '<li>' + r\n        show()\n    return html, seen\n",
  },
  {
    name: 'printed as it grows',
    calls: ["f(['a','b'])"],
    code: "def f(rows):\n    seen = []\n    html = ''\n    for r in rows:\n        html += '<li>' + r\n        seen.append(len(html))\n    return html, seen\n",
  },
  {
    name: 'early return',
    calls: ["f(['a','b'])"],
    code: "def f(rows):\n    html = ''\n    for r in rows:\n        html += '<li>' + r\n        if r == 'b':\n            return 'early'\n    return html\n",
  },
  {
    name: 'yield between',
    calls: ["list(f(['a','b']))"],
    code: "def f(rows):\n    html = ''\n    for r in rows:\n        html += '<li>' + r\n        yield r\n    yield html\n",
  },
  {
    name: 'nonlocal',
    calls: ["f(['a','b'])"],
    code: "def f(rows):\n    html = ''\n    seen = []\n    def show():\n        seen.append(html)\n    def go():\n        nonlocal html\n        html = ''\n        for r in rows:\n            html += '<li>' + r\n            show()\n    go()\n    return html, seen\n",
  },
  {
    name: 'global text',
    calls: ["go(['a','b'])", 'seen'],
    code: "seen = []\nhtml = ''\ndef show():\n    seen.append(html)\ndef go(rows):\n    global html\n    html = ''\n    for r in rows:\n        html += '<li>' + r\n        show()\n    return html\n",
  },
  {
    name: 'numbers and words',
    calls: ['f([1,2])'],
    code: "def f(rows):\n    t = ''\n    for r in rows:\n        t += str(r) + ','\n    return t\n",
  },
  {
    name: 'own += class',
    calls: ["f(['a'])"],
    code: "def f(rows):\n    t = ''\n    for r in rows:\n        t += r * 2\n    return t\n",
  },
  {
    name: 'fib with a list',
    calls: ['paths(4, [])'],
    code: 'def paths(n, seen):\n    if n < 1:\n        return 1\n    return paths(n - 1, seen) + paths(n - 2, seen)\n',
  },
  {
    name: 'fib that counts',
    calls: ['(fib(6), calls)'],
    code: 'calls = [0]\ndef fib(n):\n    calls[0] += 1\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
  },
  {
    name: 'fib by name',
    calls: ['fib(n=6)'],
    code: 'def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
  },
  {
    name: 'global in fib',
    calls: ['fib(5)', 'setk(7) or fib(5)'],
    code: 'k = 1\ndef setk(v):\n    global k\n    k = v\ndef fib(n):\n    if n < 2:\n        return k\n    return fib(n - 1) + fib(n - 2)\n',
  },
  {
    name: 'deep fib with print',
    calls: ['fib(3)'],
    code: 'import io\nlog = []\ndef fib(n):\n    log.append(n)\n    if n < 2:\n        return len(log)\n    return fib(n - 1) + fib(n - 2)\n',
  },
  {
    name: 'parsed then changed',
    calls: ['f([1,2],\'{"a":[]}\')'],
    code: "import json\ndef f(rows, raw):\n    out = []\n    for r in rows:\n        d = json.loads(raw)\n        d['a'].append(r)\n        out.append(len(d['a']) + 0)\n    return out\n",
  },
  {
    name: 'parsed then kept',
    calls: ['f([1,2],\'{"a":[]}\')'],
    code: "import json\ndef f(rows, raw):\n    out = []\n    for r in rows:\n        d = json.loads(raw)\n        x = d['a']\n        x.append(r)\n        out.append(len(x) + 0)\n    return out\n",
  },
  {
    name: 'parsed in a comprehension',
    calls: ["f([1,2],'[1]')"],
    code: 'import json\ndef f(rows, raw):\n    out = []\n    for r in rows:\n        out.append(sum(x + r for x in json.loads(raw)))\n    return out\n',
  },
  {
    name: 'text read again',
    calls: ['f([1,2])'],
    code: "import json\ndef f(rows):\n    raw = '[1]'\n    out = []\n    for r in rows:\n        out.append(len(json.loads(raw)))\n        raw = '[1,2]'\n    return out\n",
  },
  {
    name: 'max with key',
    calls: ['f([1,2],[])', 'f([], [])'],
    code: 'def f(rows, xs):\n    out = []\n    for r in rows:\n        out.append(r - max(rows, key=lambda x: -x))\n    return out\n',
  },
  {
    name: 'walrus',
    calls: ["f([1,2],'[1]')"],
    code: 'import json\ndef f(rows, raw):\n    out = []\n    for r in rows:\n        if (d := json.loads(raw)):\n            out.append(len(d) + r)\n    return out\n',
  },
  {
    name: 'in a while',
    calls: ["f('[1]')"],
    code: 'import json\ndef f(raw):\n    i = 0\n    out = []\n    while i < 3:\n        d = json.loads(raw)\n        out.append(len(d) + i)\n        i += 1\n    return out\n',
  },
  {
    name: 'in a while condition',
    calls: ['f([3,1])'],
    code: 'def f(xs):\n    out = []\n    while len(out) < sum(xs):\n        out.append(1)\n    return out\n',
  },
  {
    name: 'while max',
    calls: ['f([3,1])', 'f([])'],
    code: 'def f(xs):\n    i = 0\n    out = []\n    while i < 2 and xs:\n        out.append(max(xs) + i)\n        i += 1\n    return out\n',
  },
  {
    name: 'async loop',
    calls: ['f([1])'],
    code: "import asyncio, json\ndef f(rows):\n    async def go():\n        raw = '[1]'\n        out = []\n        for r in rows:\n            d = json.loads(raw)\n            await asyncio.sleep(0)\n            out.append(len(d) + r)\n        return out\n    return asyncio.run(go())\n",
  },
  {
    name: 'match',
    calls: ["f([1,2],'[1]')", "f([2],'x')"],
    code: 'import json\ndef f(rows, raw):\n    out = []\n    for r in rows:\n        if r == 1:\n            out.append(len(json.loads(raw)) + r)\n    return out\n',
  },
  {
    name: 'sorted copy popped',
    calls: ['f([1,2],[3,1])'],
    code: 'def f(rows, xs):\n    out = []\n    for r in rows:\n        s = sorted(xs)\n        out.append(s.pop() + r)\n    return out\n',
  },
  {
    name: 'sorted copy handed on',
    calls: ['f([1,2],[3,1])'],
    code: 'def eat(s):\n    return s.pop()\ndef f(rows, xs):\n    out = []\n    for r in rows:\n        out.append(eat(sorted(xs)) + r)\n    return out\n',
  },
  {
    name: 'file read each time',
    calls: ['f([1,2])'],
    code: "import os, tempfile\np = tempfile.mktemp()\ndef f(rows):\n    out = []\n    for r in rows:\n        with open(p, 'a') as w:\n            w.write('x')\n        out.append(len(open(p).read()))\n    return out\n",
  },
];
export const JS: Try[] = [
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
  {
    name: 'alias',
    calls: ['f([1,2],{a:1})'],
    code: 'function f(rows, o) {\n  const p = o;\n  const out = [];\n  for (const r of rows) {\n    p[r] = 1;\n    out.push(Object.keys(o).length + r);\n  }\n  return out;\n}\n',
  },
  {
    name: 'write',
    calls: ['f([1,2],{a:1})'],
    code: 'function f(rows, o) {\n  const out = [];\n  for (const r of rows) {\n    o[r] = 1;\n    out.push(Object.keys(o).length + r);\n  }\n  return out;\n}\n',
  },
  {
    name: 'delete',
    calls: ['f([1,2],{1:1,2:2})'],
    code: 'function f(rows, o) {\n  const out = [];\n  for (const r of rows) {\n    out.push(Object.keys(o).length + r);\n    delete o[r];\n  }\n  return out;\n}\n',
  },
  {
    name: 'helper',
    calls: ['f([1,2],{1:1,2:2})'],
    code: "function add(o, r) { o['x' + r] = 1; }\nfunction f(rows, o) {\n  const out = [];\n  for (const r of rows) {\n    add(o, r);\n    out.push(Object.keys(o).length + r);\n  }\n  return out;\n}\n",
  },
  {
    name: 'this',
    calls: ['new A().f([1,2])'],
    code: 'class A {\n  constructor() { this.o = {}; }\n  add(r) { this.o[r] = 1; }\n  f(rows) {\n    const out = [];\n    for (const r of rows) {\n      this.add(r);\n      out.push(Object.keys(this.o).length + r);\n    }\n    return out;\n  }\n}\n',
  },
  {
    name: 'assign',
    calls: ['f([1,2],{})'],
    code: "function f(rows, o) {\n  const out = [];\n  for (const r of rows) {\n    Object.assign(o, { ['k' + r]: 1 });\n    out.push(Object.keys(o).length + r);\n  }\n  return out;\n}\n",
  },
  {
    name: 'inner var',
    calls: ["f([1,2],'[1]')"],
    code: 'function f(rows, raw) {\n  const out = [];\n  rows.forEach((r) => {\n    const { length } = JSON.parse(raw);\n    out.push(length + r);\n  });\n  return out;\n}\n',
  },
  {
    name: 'callback param',
    calls: ["f([{raw:'[1]'},{raw:'[1,2]'}])"],
    code: 'function f(rows) {\n  const out = [];\n  rows.forEach(({ raw }) => {\n    const d = JSON.parse(raw);\n    out.push(d.length + 1);\n  });\n  return out;\n}\n',
  },
  {
    name: 'second param',
    calls: ["f([1,2],'[1]')"],
    code: 'function f(rows, raw) {\n  return rows.map((r, i) => {\n    const d = JSON.parse(raw);\n    return d.length + i;\n  });\n}\n',
  },
  {
    name: 'short arrow',
    calls: ["f([1,2],'[1]')"],
    code: 'const f = (rows, raw) => rows.map((r) => JSON.parse(raw).length + r);\n',
  },
  {
    name: 'template',
    calls: ["f(['a','b'],'x')"],
    code: 'function f(rows, k) {\n  const out = [];\n  for (const r of rows) {\n    out.push(new RegExp(`${k}`).test(r) ? 1 : 0);\n  }\n  return out;\n}\n',
  },
  {
    name: 'stateful pattern',
    calls: ["f(['ab','ab'],'a')"],
    code: "function f(rows, k) {\n  const out = [];\n  for (const r of rows) {\n    const p = new RegExp(k, 'g');\n    out.push(p.test(r));\n  }\n  return out;\n}\n",
  },
  {
    name: 'sorted copy',
    calls: ['f([1,2],[3,1])'],
    code: 'function f(rows, xs) {\n  const out = [];\n  for (const r of rows) {\n    const s = [...xs].sort();\n    out.push(s.pop() + r);\n  }\n  return out;\n}\n',
  },
  {
    name: 'do while',
    calls: ["f('[1]')"],
    code: 'function f(raw) {\n  let i = 0;\n  const out = [];\n  do {\n    const d = JSON.parse(raw);\n    out.push(d.length + i);\n    i++;\n  } while (i < 3);\n  return out;\n}\n',
  },
  {
    name: 'default param',
    calls: ['f([1,2])'],
    code: "function f(rows, raw = '[1]') {\n  const out = [];\n  for (const r of rows) {\n    const d = JSON.parse(raw);\n    if (d.length > r) out.push(r);\n    else out.push(d.length + 0);\n  }\n  return out;\n}\n",
  },
  {
    name: 'switch',
    calls: ["f([1,2],'[1]')"],
    code: 'function f(rows, raw) {\n  const out = [];\n  switch (rows.length) {\n    case 2:\n      for (const r of rows) {\n        const d = JSON.parse(raw);\n        out.push(d.length + r);\n      }\n      break;\n    default:\n  }\n  return out;\n}\n',
  },
  {
    name: 'two loops same name',
    calls: ["f([1,2],'[1]')"],
    code: 'function f(rows, raw) {\n  const out = [];\n  for (const r of rows) {\n    const d = JSON.parse(raw);\n    out.push(d.length + r);\n  }\n  for (const r of rows) {\n    const d = JSON.parse(raw);\n    out.push(d.length - r);\n  }\n  return out;\n}\n',
  },
];
