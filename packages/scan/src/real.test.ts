/** Shapes from code we didn't write, where the scanner was once wrong. Shortened from Python's own library, npm, vitest, webpack, eslint, excalidraw,
 * requests, Django, mocha, Vite, FastAPI and scikit-learn. */
import { beforeAll, describe, expect, it } from 'vitest';
import { isLock, isTest, scan, wanted, type Tools } from './index.ts';
import { apply } from './patch.ts';
import { nodeTools } from './node.ts';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const look = async (path: string, code: string) => {
  const skipped: string[] = [],
    found = await scan([{ path, text: code }], tools, { size: 1, skip: (p) => skipped.push(p) });
  return { rules: found.map((f) => f.rule), skipped };
};
it.each([
  ['a name made from itself', 'def f(rows):\n    rows = rows.items()\n    for k, v in rows:\n        use(k, v)\n'],
  ['a name made from itself, with a call around it', 'rows = sorted(rows)\nfor r in rows:\n    use(r)\n'],
])('doesn’t skip a file with %s', async (_, code) => {
  expect(await look('a.py', code)).toEqual({ rules: [], skipped: [] });
});
it.each([
  ['reads to the end of a file', 'a.py', 'while f.read(4096):\n    pass\n'],
  [
    'looks for a letter in the alphabet',
    'a.py',
    'for letter in word:\n    for i in range(26):\n        if letters[i] == letter:\n            use(i)\n',
  ],
  ['pops until it finds one', 'a.py', 'while stack.pop() != node:\n    pass\n'],
  ['takes every ticket of a lock', 'a.py', 'while lock.acquire(False):\n    pass\n'],
  ['empties a stream', 'a.js', 'while (stream.read() != null) {\n  // Loop\n}\n'],
  ['works through a queue', 'a.js', 'do {} while (this[PROCESSENTRY](this[QUEUE].shift()));\n'],
  ['moves along in a text', 'a.js', 'while (s.pos < s.source.length && this.regexp_eatTerm(s)) {}\n'],
  [
    'starts its text over on every trip',
    'a.py',
    'for row in rows:\n    line = ""\n    line += " " + row\n    print(line)\n',
  ],
  [
    'takes its text apart on every trip',
    'a.py',
    'for p in projects:\n    path, target = split(p)\n    target += "_host"\n    save(path, target)\n',
  ],
  [
    'adds up a number that has the same name as text elsewhere',
    'a.py',
    'def a():\n    n = ""\n    return n\ndef b(rows, n):\n    for r in rows:\n        n += r.size\n    return n\n',
  ],
  [
    'takes the first text it meets, and never adds to it again',
    'a.py',
    's = ""\nseen = []\nfor r in rows:\n    if not s and not seen:\n        s += "- " + r\n        seen.extend(r)\n',
  ],
  [
    'goes through three numbers, in a file that does so twice',
    'a.py',
    'q = [1, 2, 3]\nfor x in q:\n    if x == min(q):\n        use(x)\nq = [1, 5, 9]\nfor x in q:\n    if x == min(q):\n        use(x)\n',
  ],
  ['wakes up every four hours', 'a.js', 'setInterval(() => {}, 2 ** 24);\n'],
  [
    'adds missing columns, each with its own statement',
    'a.py',
    'for col in cols:\n    stmt = f"ALTER TABLE {t} ADD COLUMN {col}"\n    conn.execute(text(stmt))\n',
  ],
  [
    'asks again until the answer is zero',
    'a.py',
    'while True:\n    count = sum(len(t) for t in inspect.active().values())\n    if count == 0:\n        break\n',
  ],
  [
    'draws a picture for every pair',
    'a.py',
    'for i, a in enumerate(df.columns):\n    for j, b in enumerate(df.columns):\n        ax = axes[i, j]\n        if i == j:\n            hist(ax, a)\n        else:\n            dots(ax, a, b)\n',
  ],
  [
    'ends its text just before it stops',
    'a.py',
    's = ""\nwhile True:\n    c = f.read()\n    if not c:\n        if s:\n            s += "."\n        break\n',
  ],
  [
    'looks around once, at the tenth try',
    'a.py',
    'tries = 0\nwhile True:\n    try:\n        make(tries)\n    except OSError:\n        tries += 1\n        if tries == 10:\n            top = max(map(int, names(root)))\n',
  ],
  ['is test data with a timer in it', 'tests/format/a.ts', 'this.id = setInterval(() => {\n  self.step();\n}, 30);\n'],
  ['is test data for a tool that tidies code', 'tests/data/cases/a.py', 'while (\n    cond\n):\n    pass\n'],
  [
    'waits for a button, but gives up after a while',
    'a.js',
    'async function find(ms) {\n  const end = Date.now() + ms;\n  while (Date.now() < end) {\n    const b = document.querySelector("#go");\n    if (b) return b;\n    await new Promise((r) => setTimeout(r, 100));\n  }\n}\n',
  ],
  [
    'looks twenty times and then stops',
    'a.js',
    'let tries = 0;\nconst t = setInterval(() => {\n  tries++;\n  if (isOpen() || tries >= 20) clearInterval(t);\n}, 100);\n',
  ],
  [
    'hands its questions over together',
    'a.ts',
    'const f = (rows) => prisma.$transaction(rows.map((r) => prisma.pupil.update({ where: { id: r.id }, data: r })));\n',
  ],
  ['looks something up in its own list', 'a.js', 'for (const r of rows) use(Colors.find((c) => c.id === r.color));\n'],
  ['moves a meter on the page', 'a.jsx', 'setInterval(() => {\n  setLevel(mic.volume());\n}, 100);\n'],
  [
    'saves what a person types, one by one',
    'a.py',
    'for i in range(count):\n    name = input("Name: ")\n    cursor.execute("INSERT INTO pupils VALUES (?)", (name,))\n',
  ],
  [
    'tries addresses until one answers',
    'a.js',
    'async function f(hosts) {\n  for (const h of hosts) {\n    const r = await fetch(h);\n    if (r.ok) {\n      found = h;\n      break;\n    }\n  }\n}\n',
  ],
  [
    'asks one address again after a pause',
    'a.js',
    'async function f() {\n  for (let i = 0; i < 60; i++) {\n    const r = await fetch(BASE + "/list");\n    if (r.ok) return r;\n    await new Promise((d) => setTimeout(d, 1000));\n  }\n}\n',
  ],
  [
    'opens a sound that is already there',
    'a.js',
    'async function f(voices) {\n  for (const v of voices) keep(await fetch(v.audioDataUrl));\n}\n',
  ],
  [
    'tells every server something',
    'a.js',
    'async function f(servers) {\n  for (const s of servers) await fetch(new URL("/api/fresh", s), { method: "POST" });\n}\n',
  ],
  [
    'asks where each picture is, and then gets it there',
    'a.js',
    'async function f(ids) {\n  return Promise.all(\n    ids.map(async (i) => {\n      const at = await contract.tokenURI(i);\n      return axios.get(at);\n    }),\n  );\n}\n',
  ],
  [
    'lets a handler pass on whatever the logger lets through',
    'a.py',
    'import logging\nfh = logging.FileHandler("a.log")\nfh.setLevel(logging.DEBUG)\n',
  ],
  [
    'uses numpy next to a library that needs it',
    'a.py',
    'import numpy as np\nfrom sklearn import svm\nx = np.linspace(0, 1, 9)\n',
  ],
  [
    'is a copy of a library',
    'static/plugins/move.js',
    '/*! Move 2.3.4\n * ©2008-2019 Some Company - example.com/license\n */\nthis.timer = setInterval(function () {\n  self.step();\n}, 5);\n',
  ],
  [
    'is a copy of a library that says so in code',
    'public/js/map.js',
    '!function (t, e) { "object" == typeof exports ? module.exports = e() : "function" == typeof define && define.amd ? define(e) : t.map = e() }(this, function () {\n  setInterval(function () { self.step(); }, 5);\n});\n',
  ],
  ['counts commas', 'a.py', 'n = 0\nfor v in rows:\n    n += 1 + v.count(",")\n'],
  [
    'adds a piece once and stops',
    'a.py',
    's = ""\nfor r in rows:\n    if r.last:\n        s += "end"\n        break\n',
  ],
  [
    'opens a new file on every trip',
    'a.py',
    'import json\nfor p in paths:\n    with open(p) as f:\n        d = json.load(f)\n    use(d)\n',
  ],
  [
    'walks over a grid',
    'a.js',
    'for (let y = 0; y < h; y++)\n  for (let x = 0; x < w; x++)\n    if (grid[y][x] === WHITE) paint(y, x);\n',
  ],
  [
    'uses the same names again in the inner loop',
    'a.py',
    'for k, v in olds:\n    use(k, v)\n    for k, v in news:\n        if v == "":\n            use(k)\n',
  ],
])('leaves code alone that %s', async (_, path, code) => {
  expect((await look(path, code)).rules).toEqual([]);
});
it.each([
  ['a flag', 'a.js', 'while (!ready) {}\n', 'busy-polling'],
  ['a question named is_ready', 'a.py', 'while not box.is_ready():\n    pass\n', 'busy-polling'],
  ['a question named ready', 'a.py', 'while not box.ready():\n    pass\n', 'busy-polling'],
  ['a file that isn’t there yet', 'a.js', 'while (!fs.existsSync(p)) {}\n', 'busy-polling'],
  [
    'a database behind another name',
    'a.ts',
    'async function f(ctx, pupils) {\n  for (const p of pupils) await ctx.prisma.lesson.findMany({ where: { pupil: p.id } });\n}\n',
    'n-plus-one-query',
  ],
  [
    'a model that saves one by one',
    'a.js',
    'async function f(rows) {\n  for (const r of rows) await Pupil.updateOne({ id: r.id }, r);\n}\n',
    'n-plus-one-query',
  ],
  [
    'a server, ten times a second',
    'a.jsx',
    'setInterval(async () => setNews(await fetch("/news")), 100);\n',
    'busy-polling',
  ],
  ['the clock', 'a.js', 'while (Date.now() < end) {}\n', 'busy-polling'],
  [
    'two numbers that add up',
    'a.py',
    'for i in range(len(a)):\n    for j in range(len(a)):\n        if a[i] + a[j] == goal:\n            use(i, j)\n',
    'nested-loop',
  ],
])('still finds waste around %s', async (_, path, code, rule) => {
  expect((await look(path, code)).rules).toContain(rule);
});
it.each([
  [
    'a license, but no version of its own',
    'static/a.js',
    '/* Copyright 2020 Somebody. Apache License, Version 2.0 */\n',
  ],
  ['a version and a license, but in the main folder of code', 'src/a.js', '/*! Mine v1.2.3, MIT license */\n'],
  ['no note at all', 'static/js/main.js', ''],
])('still reads a file with %s', async (_, path, note) => {
  expect(await look(path, `${note}while (!ready) {}\n`)).toEqual({ rules: ['busy-polling'], skipped: [] });
});
it('counts three questions in one loop as one thing', async () => {
  const code =
      'def f(staff):\n    for s in staff:\n        a = Day.objects.filter(who=s)\n        b = Leave.objects.filter(who=s)\n        use(a, b)\n        c = Room.objects.filter(who=s)\n    for s in staff:\n        Desk.objects.get(who=s)\n',
    f = await scan([{ path: 'a.py', text: code }], tools, { size: 1 });
  expect(f.map((x) => [x.line, x.also])).toEqual([
    [3, [4, 6]],
    [8, undefined],
  ]);
  expect(f[0]!.code.split('\n')).toHaveLength(4);
});
it('gives no fix for the pause after a pressed key', async () => {
  const code =
      'while True:\n    if pressed("e"):\n        spots.append(where())\n        sleep(0.25)\n    elif pressed("q"):\n        break\n',
    f = await scan([{ path: 'a.py', text: `from time import sleep\n${code}` }], tools, { size: 1 });
  expect(f.map((x) => [x.rule, x.fix])).toEqual([['busy-polling', null]]);
});
it('counts text built in one function once, however many lines add to it', async () => {
  const code = 'def f(rows):\n    s = ""\n    for r in rows:\n        s += r.name\n        s += "\\n"\n    return s\n';
  expect((await look('a.py', code)).rules).toEqual(['string-concat-loop']);
});
it.each([
  [
    'fills a table to tell how far two words are apart',
    'a.js',
    'const editDistance = (a, b) => {\n  for (let i = 1; i <= a.length; i++)\n    for (let j = 1; j <= b.length; j++) t[i][j] = a[i - 1] === b[j - 1] ? 0 : 1;\n};\n',
  ],
  [
    'leaves out the thing itself',
    'a.js',
    'for (const a of parts) {\n  for (const b of parts) {\n    if (a === b) continue;\n    join(a, b);\n  }\n}\n',
  ],
  [
    'takes the smallest of three numbers',
    'a.js',
    'while (pos < len) {\n  step(pos);\n  const near = Math.min(first, second, third);\n  pos += near;\n}\n',
  ],
  ['does its work in the question', 'a.js', 'while (merge(items, texts) && drop(items, texts));\n'],
  ['makes text with String.raw', 'a.js', 'for (const c of cases) test(String.raw`a${c}`);\n'],
  [
    'shows how far along it is',
    'a.js',
    'const updateProgress = () => {\n  bar.value = done;\n};\nsetInterval(updateProgress, 80);\n',
  ],
  [
    'asks again after a pause, because the answer changes',
    'a.js',
    'async function f() {\n  for (let i = 0; i < 400; i++) {\n    const paths = Object.keys(watcher.getWatched());\n    if (want.every((d) => paths.includes(d))) return;\n    await rest(5);\n  }\n}\n',
  ],
  [
    'reads it once and remembers',
    'a.js',
    'let m;\nfor (const o of outputs) {\n  m ??= JSON.parse(source);\n  use(m[o]);\n}\n',
  ],
  [
    'reads it once and remembers, in Python',
    'a.py',
    'import json\nm = None\nfor o in outputs:\n    if m is None:\n        m = json.loads(source)\n    use(m[o])\n',
  ],
  [
    'works it out right before it stops',
    'a.py',
    'import sys\nfor r in rows:\n    if r.ok:\n        best = sorted(names)\n        print(best)\n        sys.exit(0)\n',
  ],
  ['runs a list of different statements', 'a.py', 'for sql in statements:\n    cursor.execute(sql)\n'],
  [
    'fills in and runs a list of different statements',
    'a.py',
    'for t in statements:\n    stmt = t % names\n    cursor.execute(stmt)\n',
  ],
  [
    'looks in a different table each time',
    'a.py',
    'for t in tables:\n    cursor.execute("SELECT count(*) FROM %s" % t)\n',
  ],
  [
    'uses a big library only if it’s there',
    'a.py',
    'try:\n    import numpy\nexcept ImportError:\n    numpy = None\nif numpy:\n    numpy.array(x)\n',
  ],
  ['is a test that asks a server many times', 'tests/test_app.py', 'for p in pages:\n    client.get(p)\n'],
])('leaves other people’s code alone that %s', async (_, path, code) => {
  expect((await look(path, code)).rules).toEqual([]);
});
it.each([
  [
    'one question for every person',
    'a.py',
    'for u in users:\n    cursor.execute("SELECT * FROM orders WHERE user = ?", [u])\n',
    'n-plus-one-query',
  ],
  [
    'reading the same text every time',
    'a.py',
    'import json\nfor r in rows:\n    d = json.loads(source)\n    use(d, r)\n',
    'parse-in-loop',
  ],
  [
    'comparing two lists',
    'a.js',
    'for (const a of olds) {\n  for (const b of news) {\n    if (a.id === b.id) keep(a, b);\n  }\n}\n',
    'nested-loop',
  ],
  [
    'the biggest of a list, asked for every time',
    'a.js',
    'for (const r of rows) draw(r / Math.max(...rows));\n',
    'uncached-recompute',
  ],
])('still finds %s', async (_, path, code, rule) => {
  expect((await look(path, code)).rules).toContain(rule);
});
it('offers no fix when it can’t see what the code it asks does', async () => {
  const text =
      'for (const r of rows) {\n  const all = Object.keys(store.current());\n  console.log(all.length, r);\n}\n',
    f = await scan([{ path: 'a.js', text }], tools);
  expect(f.map((x) => [x.rule, x.fix])).toEqual([['uncached-recompute', null]]);
});
it('knows test files and lock files by name', () => {
  for (const p of ['tests/a.py', 'src/__tests__/a.ts', 'a.spec.tsx', 'x/test_a.py', 'shop/tests.py', 'bench/a.js'])
    expect(isTest(p)).toBe(true);
  for (const p of ['src/latest.js', 'contest/a.py', 'src/attest.ts', 'contests.py', 'testing.md.js'])
    expect(isTest(p)).toBe(false);
  for (const p of ['yarn.lock', 'web/package-lock.json', 'poetry.lock']) expect(isLock(p)).toBe(true);
  for (const p of ['node_modules/a/yarn.lock', 'package.json', 'src/lock.ts']) expect(isLock(p)).toBe(false);
  expect(wanted('src/__fixtures__/a.js', 9)).toBe(false);
});
it('leaves out checks that GitHub never runs, because they aren’t in the top folder', async () => {
  const text =
      'name: checks\non: pull_request\njobs:\n  one:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v6\n      - run: npm test\n',
    deep = { path: 'shop/.github/workflows/a.yml', text },
    top = { path: '.github/workflows/a.yml', text },
    look = async (files: (typeof deep)[], whole?: boolean) => {
      const out: string[] = [],
        f = await scan(files, tools, { size: 100, whole, skip: (p) => out.push(p) });
      return { at: [...new Set(f.map((x) => x.file))], out };
    };
  expect(await look([deep], true)).toEqual({ at: [], out: [deep.path] });
  expect(await look([deep, top])).toEqual({ at: [top.path], out: [deep.path] });
  // This folder may hold several projects.
  expect(await look([deep])).toEqual({ at: [deep.path], out: [] });
});
describe('GitHub Actions files', () => {
  const flow = async (
      on: string,
      steps: string,
      o: { size?: number; locks?: string[]; name?: string; job?: string } = {},
    ) => {
      const text = `name: ${o.name ?? 'checks'}\non:\n${on}\njobs:\n  one:\n${o.job ?? ''}    runs-on: ubuntu-latest\n    steps:\n${steps}`,
        f = await scan([{ path: '.github/workflows/a.yml', text }], tools, { size: o.size ?? 1, locks: o.locks });
      return { text, found: f, rules: f.map((x) => x.rule).sort() };
    },
    TIMED = "  schedule:\n    - cron: '0 5 * * *'",
    NODE = '      - uses: actions/setup-node@v6\n        with:\n          node-version: 24\n';
  it.each([
    ['one tool for the whole computer', `${NODE}      - run: npm install -g vercel\n`],
    ['one tool by name', `${NODE}      - run: npm install lighthouse\n`],
    ['packages with no lock file', `${NODE}      - run: npm install\n`],
    ['one Python tool', '      - uses: actions/setup-python@v6\n      - run: pip install build\n'],
    [
      'packages with uv, which keeps them itself',
      '      - uses: astral-sh/setup-uv@v7\n      - run: pip install -r a.txt\n',
    ],
    [
      'packages where keeping them was turned off',
      '      - uses: actions/setup-node@v6\n        with:\n          package-manager-cache: false\n      - run: npm ci\n',
    ],
  ])('doesn’t ask to keep %s', async (_, steps) => {
    expect((await flow(TIMED, steps)).rules).toEqual([]);
  });
  it('doesn’t keep packages in a run that publishes', async () => {
    expect((await flow(TIMED, `${NODE}      - run: npm ci\n`, { name: 'release' })).rules).toEqual([]);
  });
  it('puts the fix at the job that needs it, and says where the lock file is', async () => {
    const { text, found } = await flow(TIMED, `${NODE}      - run: npm install\n`, {
      locks: ['web/package-lock.json'],
    });
    expect(found.map((f) => f.rule)).toEqual(['ci-no-cache']);
    expect(apply(text, found[0]!.fix!.edits)).toContain(
      '        with:\n          cache: npm\n          cache-dependency-path: web/package-lock.json\n          node-version: 24\n',
    );
  });
  it.each([
    ['mvn', '      - run: mvn -B package --file pom.xml\n', 'maven'],
    ['the wrapper of Gradle', '      - run: chmod +x gradlew\n      - run: ./gradlew build\n', 'gradle'],
  ])('keeps the packages of Java: %s', async (_, run, kind) => {
    const { text, found } = await flow(
      TIMED,
      `      - uses: actions/checkout@v6\n      - uses: actions/setup-java@v5\n        with:\n          distribution: temurin\n${run}`,
    );
    expect(found.map((f) => f.rule)).toEqual(['ci-no-cache']);
    expect(apply(text, found[0]!.fix!.edits)).toContain(
      `        with:\n          cache: ${kind}\n          distribution`,
    );
  });
  it.each([
    ['the version', '      - run: mvn --version\n'],
    ['a comment', '      - run: |\n          # mvn package\n          echo hi\n'],
    ['a step that keeps them itself', '      - uses: gradle/actions/setup-gradle@v6\n      - run: ./gradlew build\n'],
    ['a file with that name', '      - run: chmod +x gradlew\n'],
  ])('doesn’t take this for bringing in packages: %s', async (_, steps) => {
    expect((await flow(TIMED, steps)).rules).toEqual([]);
  });
  it('has no fix when Java is set up before the project is there', async () => {
    const { found } = await flow(TIMED, '      - uses: actions/setup-java@v5\n      - run: mvn test\n');
    expect(found.map((f) => f.fix)).toEqual([null]);
  });
  const PY = '      - uses: actions/setup-python@v6\n',
    IN = '    defaults:\n      run:\n        working-directory: backend\n';
  it.each([
    ['the folder of the job', `${PY}      - run: pip install -r requirements.txt\n`, IN, 'backend/requirements.txt'],
    [
      'the folder of the step',
      `${PY}      - run: pip install -r ./dev.txt\n        working-directory: ./api/\n`,
      IN,
      'api/dev.txt',
    ],
    ['a `cd` before it', `${PY}      - run: cd api && pip install -r a.txt\n`, '', 'api/a.txt'],
    [
      'a `cd` inside a folder',
      `${PY}      - run: |\n          cd api\n          pip install -r a.txt\n`,
      IN,
      'backend/api/a.txt',
    ],
    ['a folder nobody can know', `${PY}      - run: cd $DIR && pip install -r a.txt\n`, '', null],
  ])('looks for the list of packages in the right folder: %s', async (_, steps, job, path) => {
    const { text, found } = await flow(TIMED, steps, { job }),
      fix = found.find((f) => f.rule === 'ci-no-cache')!.fix;
    if (path) expect(apply(text, fix!.edits)).toContain(`cache-dependency-path: ${path}\n`);
    else expect(fix).toBeNull();
  });
  it('takes the lock file of the folder it works in, and writes nothing when it doesn’t know one', async () => {
    const locks = ['package-lock.json', 'backend/package-lock.json', 'web/package-lock.json'],
      a = await flow(TIMED, `${NODE}      - run: npm ci\n`, { job: IN, locks }),
      b = await flow(TIMED, `${NODE}      - run: npm ci\n`, { job: IN });
    expect(apply(a.text, a.found[0]!.fix!.edits)).toContain('cache-dependency-path: backend/package-lock.json\n');
    expect(b.found[0]!.fix).toBeNull();
  });
  it('doesn’t give one name to all copies of a workflow that others call', async () => {
    const steps = '      - run: npm test\n',
      a = (await flow('  push:\n  workflow_call:', steps)).found.find((f) => f.rule === 'ci-no-cancel')!,
      b = (await flow('  push:', steps)).found.find((f) => f.rule === 'ci-no-cancel')!;
    expect(a.fix).toBeNull();
    expect(b.fix).not.toBeNull();
  });
  it('adds `with` where there was none', async () => {
    const { text, found } = await flow(
      TIMED,
      '      - uses: actions/setup-python@v6\n      - run: |\n          echo hi\n          pip install -r requirements.txt\n',
    );
    expect(found[0]!.line).toBe(text.split('\n').findIndex((l) => l.includes('pip install')) + 1);
    expect(apply(text, found[0]!.fix!.edits)).toContain(
      'setup-python@v6\n        with:\n          cache: pip\n          cache-dependency-path: requirements.txt\n      - run',
    );
  });
  const PR = '  pull_request:',
    TEST = '      - run: make test\n';
  it.each([
    ['tests on every pull request', PR, TEST, {}, ['ci-no-cancel', 'ci-no-path-filter']],
    ['a workflow that only starts when somebody adds a label', `${PR}\n    types: [labeled]`, TEST, {}, []],
    [
      'a workflow that starts for labels and for new pushes',
      `${PR}\n    types: [labeled, synchronize]`,
      TEST,
      {},
      ['ci-no-cancel', 'ci-no-path-filter'],
    ],
    [
      'a check that looks at the changed files by itself',
      PR,
      `      - run: git diff --name-only origin/main | grep src\n${TEST}`,
      {},
      ['ci-no-cancel'],
    ],
    [
      'a check that reads the docs too',
      PR,
      `      - run: prettier "docs/**/*.md" --check\n${TEST}`,
      {},
      ['ci-no-cancel'],
    ],
    ['a job that only adds a label', PR, '      - uses: actions/labeler@v6\n', {}, []],
    ['a run that sends something away', PR, '      - run: make test && git push\n', {}, []],
    ['pushes to one branch, where each needs its answer', '  push:\n    branches: [main]', TEST, {}, []],
    [
      'a job that waits for a label',
      PR,
      TEST,
      { job: "    if: contains(github.event.label.name, 'bench')\n" },
      ['ci-no-cancel'],
    ],
    [
      'a workflow that cancels old runs itself',
      PR,
      `      - uses: styfle/cancel-workflow-action@v1\n${TEST}`,
      {},
      ['ci-no-path-filter'],
    ],
  ] as const)('%s', async (_, on, steps, o, rules) => {
    expect((await flow(on, steps, { size: 100, ...o })).rules).toEqual(rules);
  });
});
describe('the same file, read on every trip', () => {
  it.each([
    [
      'json',
      'a.py',
      'for i in range(n):\n    with open("data.json") as f:\n        data = json.load(f)\n    use(data[i])\n',
    ],
    ['pandas', 'a.py', 'for i in ids:\n    df = pd.read_csv("people.csv")\n    out.append(df[df.id == i])\n'],
    [
      'a name',
      'a.py',
      'def f(rows, path):\n    for r in rows:\n        use(r, open(path, "r", encoding="utf-8").read())\n',
    ],
    [
      'a template',
      'a.js',
      'for (const u of users) {\n  const t = fs.readFileSync("mail.html", "utf8");\n  send(u, t);\n}\n',
    ],
  ])('finds %s, and leaves the fix to a person', async (_, path, code) => {
    const found = await scan([{ path, text: code }], tools, { size: 1 }),
      f = found.find((x) => x.rule === 'uncached-recompute');
    expect(f).toBeTruthy();
    expect(f!.fix).toBeNull();
  });
  it.each([
    ['writes', 'for r in rows:\n    with open("log.txt", "a") as f:\n        f.write(r)\n'],
    ['reads what it wrote', 'for r in rows:\n    save_state(r)\n    s = open("state.txt").read()\n'],
    ['reads what a program wrote', 'for r in rows:\n    subprocess.run(["make", r])\n    s = open("out.txt").read()\n'],
    [
      'reads a meter of the computer',
      'for i in range(100):\n    t = open("/sys/class/thermal/temp").read()\n    use(t)\n',
    ],
    ['reads another file each time', 'for p in paths:\n    use(open(p).read())\n'],
    ['reads it three times', 'for i in range(3):\n    use(open("a.txt").read())\n'],
    ['reads it for one of them', 'for r in rows:\n    if r.first:\n        use(open("a.txt").read())\n'],
    ['waits in between', 'for i in range(100):\n    s = open("a.txt").read()\n    time.sleep(5)\n'],
    ['stops after the first', 'for r in rows:\n    use(open("a.txt").read())\n    break\n'],
  ])('says nothing when it %s', async (_, code) => {
    expect((await look('a.py', code)).rules).toEqual([]);
  });
});
describe('what people write when they are learning', () => {
  it.each([
    ['network-in-loop', 'a.py', 'import requests\nt = [requests.get(url + c).json() for c in cities]\n'],
    [
      'n-plus-one-query',
      'a.py',
      'for u in users:\n    posts = Post.query.filter_by(user=u.id).all()\n    show(posts)\n',
    ],
    ['n-plus-one-query', 'a.py', 'for u in users:\n    show(db.collection("posts").document(u).get())\n'],
    ['n-plus-one-query', 'a.py', 'for u in users:\n    supabase.table("posts").select("*").eq("user", u).execute()\n'],
    ['n-plus-one-query', 'a.py', 'for i in ids:\n    show(session.get(User, i))\n'],
    [
      'n-plus-one-query',
      'a.js',
      'import { getDoc, doc } from "firebase/firestore";\nfor (const u of users) {\n  show(await getDoc(doc(db, "posts", u.id)));\n}\n',
    ],
    [
      'n-plus-one-query',
      'a.js',
      'for (const u of users) {\n  const { data } = await supabase.from("posts").select("*").eq("user", u.id);\n  show(data);\n}\n',
    ],
    [
      'nested-loop',
      'a.py',
      'for i in range(len(a)):\n    for j in range(i + 1, len(a)):\n        if a[i] == a[j]:\n            use(a[i])\n',
    ],
    ['uncached-recompute', 'a.py', 'for q in questions:\n    model = load_model("m.h5")\n    show(model.predict(q))\n'],
    ['uncached-recompute', 'a.py', 'for t in texts:\n    show(pipeline("sentiment-analysis")(t))\n'],
    ['uncached-recompute', 'a.py', 'parts = [x / sum(xs) for x in xs]\n'],
    ['string-concat-loop', 'a.py', 's = ""\nfor r in rows:\n    s = s + str(r)\n'],
    [
      'string-concat-loop',
      'a.js',
      'for (const r of rows) {\n  document.getElementById("list").innerHTML += "<li>" + r + "</li>";\n}\n',
    ],
    [
      'busy-polling',
      'a.py',
      'import pygame\nwhile running:\n    for e in pygame.event.get():\n        handle(e)\n    screen.fill((0, 0, 0))\n    pygame.display.flip()\n',
    ],
    ['busy-polling', 'a.py', 'while True:\n    if button.is_pressed:\n        led.on()\n'],
  ])('finds %s in %s: %s', async (rule, path, code) => {
    expect((await look(path, code)).rules).toContain(rule);
  });
  it.each([
    [
      'a game with a clock',
      'a.py',
      'import pygame\nwhile running:\n    for e in pygame.event.get():\n        handle(e)\n    pygame.display.flip()\n    clock.tick(60)\n',
    ],
    ['a button with a pause', 'a.py', 'while True:\n    if button.is_pressed:\n        led.on()\n    sleep(1)\n'],
    ['a list that is made from one answer', 'a.py', 'names = [x["name"] for x in requests.get(url).json()]\n'],
    ['a list that is sorted first', 'a.py', 'names = [use(x) for x in sorted(xs)]\n'],
    ['a box of its own for each', 'a.js', 'for (const box of boxes) {\n  box.innerHTML += "<b>new</b>";\n}\n'],
    ['text put in front', 'a.py', 's = ""\nfor r in rows:\n    s = str(r)\n    use(s)\n'],
    ['a tidy-up in the database', 'a.py', 'for old in rows:\n    session.delete(old)\n'],
    [
      'a pretend visitor',
      'a.py',
      'from django.test import Client\nclient = Client()\nfor p in paths:\n    check(client.get(p))\n',
    ],
    [
      'trying the same address a few times',
      'a.py',
      'for n in range(9):\n    try:\n        d = json.loads(ask(u).read())\n        break\n    except OSError:\n        pass\n',
    ],
    ['a level that can be set', 'a.py', 'def f(level):\n    log.setLevel(getattr(logging, level, logging.DEBUG))\n'],
  ])('leaves %s alone', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
});
describe('a loop that calls a function that asks', () => {
  const at = async (path: string, code: string) =>
    (await scan([{ path, text: code }], tools, { size: 1 })).map((f) => [f.rule, f.line, f.inside]);
  it('names the function and the line', async () => {
    expect(
      await at(
        'a.py',
        'import requests\ndef weather(c):\n    return requests.get(URL, params={"q": c}).json()\nfor c in cities:\n    show(weather(c))\nfor c in others:\n    show(weather(c))\n',
      ),
    ).toEqual([['network-in-loop', 5, { name: 'weather', line: 3 }]]);
    expect(
      await at(
        'a.js',
        'const posts = async (id) => {\n  return await db.query("select * from p where u = ?", [id]);\n};\nfor (const u of users) {\n  show(await posts(u.id));\n}\n',
      ),
    ).toEqual([['n-plus-one-query', 5, { name: 'posts', line: 2 }]]);
    expect(
      await at(
        'a.py',
        'def predict(x):\n    model = joblib.load("m.pkl")\n    return model.predict(x)\nfor x in xs:\n    show(predict(x))\n',
      ),
    ).toEqual([['uncached-recompute', 5, { name: 'predict', line: 2 }]]);
  });
  it.each([
    [
      'remembers',
      'import functools, requests\n@functools.lru_cache\ndef get(c):\n    return requests.get(U + c).text\nfor c in cities:\n    show(get(c))\n',
    ],
    [
      'is handed the whole question',
      'class A:\n    def run(self, sql):\n        self.cursor.execute(sql)\n    def all(self, todo):\n        for q in todo:\n            self.run(q)\n',
    ],
    [
      'has a name that two of them share',
      'class A:\n    def get(self, c):\n        return requests.get(U + c)\nclass B:\n    def get(self, c):\n        return c\nfor c in cities:\n    b.get(c)\n',
    ],
    [
      'is asked until one answers',
      'import requests\ndef ask(u):\n    return requests.get(u).text\ndef first(us):\n    for u in us:\n        t = ask(u)\n        if t:\n            return t\n',
    ],
    ['looks in a list', 'def one(c):\n    return names.get(c)\nfor c in cities:\n    show(one(c))\n'],
  ])('says nothing when the function %s', async (_, code) => {
    expect(await at('a.py', code)).toEqual([]);
  });
});
describe('waste that comes back for every visitor, click or change', () => {
  const ST = 'import streamlit as st\n';
  it.each([
    [
      'an effect without an end',
      'a.jsx',
      'function A() {\n  useEffect(() => {\n    fetch("/api/x").then((r) => r.json()).then(setData);\n  });\n}\n',
      'network-in-loop',
      'useEffect',
    ],
    [
      'a model for every visitor',
      'a.py',
      '@app.route("/predict")\ndef predict():\n    model = joblib.load("m.pkl")\n    return str(model.predict(x))\n',
      'uncached-recompute',
      'visitor',
    ],
    [
      'a table for every visitor',
      'a.py',
      '@app.get("/")\ndef home():\n    df = pd.read_csv("a.csv")\n    return df.to_html()\n',
      'uncached-recompute',
      'visitor',
    ],
    [
      'a table for every click',
      'a.py',
      ST + 'df = pd.read_csv("a.csv")\nst.write(df)\n',
      'uncached-recompute',
      'Streamlit',
    ],
    [
      'a game without a clock',
      'a.py',
      'import pygame\nwhile on:\n    for e in pygame.event.get():\n        use(e)\n    pygame.display.flip()\n',
      'busy-polling',
      'game',
    ],
  ])('finds %s, and says it in its own words', async (_, path, code, rule, word) => {
    const [f, ...more] = await scan([{ path, text: code }], tools, { size: 1 });
    expect(more).toEqual([]);
    expect(f).toMatchObject({ rule, fix: null });
    expect(f!.why + f!.todo).toContain(word);
  });
  it.each([
    [
      'an effect that runs once',
      'a.jsx',
      'useEffect(() => {\n  fetch("/api/x").then((r) => r.json()).then(setData);\n}, []);\n',
    ],
    ['an effect that changes nothing', 'a.jsx', 'useEffect(() => {\n  fetch("/api/seen");\n});\n'],
    ['an effect that looks first', 'a.jsx', 'useEffect(() => {\n  if (!data) fetch("/api/x").then(setData);\n});\n'],
    ['a kept table', 'a.py', ST + '@st.cache_data\ndef load():\n    return pd.read_csv("a.csv")\nst.write(load())\n'],
    ['a table that a person picks', 'a.py', ST + 'up = st.file_uploader("File")\nst.write(pd.read_csv(up))\n'],
    ['a table behind a button', 'a.py', ST + 'if st.button("Load"):\n    st.write(pd.read_csv("a.csv"))\n'],
    ['a table that the program writes', 'a.py', ST + 'df = pd.read_csv("a.csv")\ndf.to_csv("a.csv")\nst.write(df)\n'],
    [
      'a model that is loaded at the start',
      'a.py',
      'model = joblib.load("m.pkl")\n@app.route("/")\ndef home():\n    return str(model.predict(x))\n',
    ],
  ])('leaves %s alone', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
});
describe('things that looked like waste in 108 projects we had never seen', () => {
  it.each([
    [
      'a table for one part of a data project',
      'a.py',
      'import pandas as pd\nimport sklearn\ndf = pd.read_csv("a.csv")\n',
    ],
    ['a table that is grouped', 'a.py', 'import pandas as pd\nprint(pd.read_csv("a.csv").groupby("x").sum())\n'],
    ['one drawing', 'a.py', 'import matplotlib.pyplot as plt\nplt.plot([1, 2])\nplt.show()\n'],
    [
      'the first address that answers',
      'a.py',
      'def ask():\n    for base in urls:\n        try:\n            with urllib.request.urlopen(base) as r:\n                return r.read()\n        except OSError as e:\n            last = e\n',
    ],
    [
      'a question after a mistake',
      'a.js',
      'for (const s of subs) {\n  try {\n    push(s);\n  } catch {\n    await db.query("delete from subs where id = $1", [s.id]);\n  }\n}\n',
    ],
    [
      'how alike two words are',
      'a.js',
      'for (let i = 1; i <= a.length; i++) {\n  for (let j = 1; j <= b.length; j++) {\n    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));\n  }\n}\n',
    ],
    [
      'the letters of a short word',
      'a.py',
      'for t in tables:\n    for side in "SH":\n        n = table[table["x"] == side]\n        use(n, t)\n',
    ],
  ])('leaves %s alone', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
  it('still sees pandas that only reads one file', async () => {
    expect((await look('a.py', 'import pandas as pd\nrows = pd.read_csv("a.csv").values\n')).rules).toEqual([
      'heavy-dependency',
    ]);
  });
});
describe('things that looked like waste in 60 projects, the second time', () => {
  it.each([
    [
      'tries again after a mistake',
      'a.py',
      'import time\ndef page(u):\n    retries = 0\n    while True:\n        time.sleep(0.2)\n        try:\n            return ask(u)\n        except HTTPError:\n            if retries < MAX:\n                retries += 1\n                continue\n            raise\n',
    ],
    [
      'the best partner for each',
      'a.py',
      'for a in items:\n    for b in items:\n        if b == a or seen(a, b):\n            continue\n        gap = far(a, b)\n',
    ],
    [
      'the next one from a queue',
      'a.py',
      'for _ in range(limit):\n    job = db.scalar(select(Job).limit(1))\n    work(job)\n',
    ],
    [
      'another website each time',
      'a.py',
      'def fetch(url):\n    return urllib.request.urlopen(url).read()\nfor s in sources:\n    items.extend(parse(fetch(s["url"])))\n',
    ],
    [
      'only asked when nobody handed it over',
      'a.py',
      'def reasons(db, row, every=None):\n    every = every or db.execute("SELECT * FROM t").fetchall()\n    return look(row, every)\ndef waiting(db, rows, every):\n    return [reasons(db, row, every) for row in rows]\n',
    ],
    [
      'the last row of a table',
      'a.py',
      'for name, cls in [*CLASSES, ("All", None)]:\n    if cls is None:\n        n = sum(totals.values())\n    show(n)\n',
    ],
    ['a list called objects', 'a.py', 'for n in numbers:\n    use(self.objects.get(n))\n'],
    ['a free name', 'a.py', 'while name in taken:\n    name += "x"\n'],
    [
      'a dictionary called session',
      'a.py',
      'import requests\nfor s in sessions:\n    session = dict(s)\n    use(session.get("started_at"))\n',
    ],
    [
      'services that say the same',
      'a.py',
      'def ip():\n    for u in SERVICES:\n        try:\n            with urllib.request.urlopen(u) as r:\n                t = r.read()\n            if good(t):\n                return t\n        except OSError:\n            continue\n    raise ValueError("none")\n',
    ],
    [
      'a list that a function inside changes',
      'a.py',
      'def run(days):\n    book = []\n    def close(p):\n        book.remove(p)\n    for d in days:\n        close(d)\n        eq = cash + sum(P["v"] for P in book)\n',
    ],
    [
      'a wait that gives up after some seconds',
      'a.py',
      'import time\nend = time.monotonic() + 3\nwhile not ready():\n    if time.monotonic() >= end:\n        raise RuntimeError("late")\n    time.sleep(0.1)\n',
    ],
    [
      'a pause that lets others go first',
      'a.py',
      'import asyncio\nasync def read():\n    while True:\n        n = n + 1\n        await asyncio.sleep(0)\n        m = await line()\n        if not m:\n            break\n',
    ],
    [
      'a set that differs for each',
      'a.py',
      'for t, rows in tables.items():\n    if any(set(r) != cols for r in rows):\n        fail(t)\n',
    ],
  ])('leaves %s alone', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
});

describe('a table that grows one row at a time', () => {
  it.each([
    [
      'pandas',
      'import pandas as pd\ndf = pd.DataFrame()\nfor r in rows:\n    df = pd.concat([df, make(r)], ignore_index=True)\n',
    ],
    ['numpy', 'import numpy as np\na = np.array([])\nfor r in rows:\n    a = np.append(a, r)\n'],
    [
      'old pandas',
      'import pandas as pd\ndf = pd.DataFrame()\nshow(pd.to_datetime(day), pd.cut(age, 3))\nfor r in rows:\n    df = df.append(make(r))\n',
    ],
  ])('sees it with %s', async (_, code) => {
    const { rules } = await look('a.py', code);
    expect(rules).toEqual(['uncached-recompute']);
  });
  it.each([
    ['pieces in a list', 'import pandas as pd\nl = []\nfor r in rows:\n    l.append(make(r))\ndf = pd.concat(l)\n'],
    [
      'another table each time',
      'import pandas as pd\nfor r in rows:\n    x = pd.concat([base, make(r)])\n    show(x)\n',
    ],
    [
      'a table made new on each trip',
      'import pandas as pd\nfor r in rows:\n    df = load(r)\n    df = pd.concat([df, extra])\n    save(df)\n',
    ],
    [
      'five known files',
      'import pandas as pd\ndf = pd.DataFrame()\nfor r in ["a", "b", "c"]:\n    df = pd.concat([df, make(r)])\n',
    ],
  ])('leaves %s alone', async (_, code) => {
    expect((await look('a.py', code)).rules).toEqual([]);
  });
});

describe('a loop that calls a function in another file', () => {
  const DB = 'def get_user(id):\n    return db.execute("SELECT * FROM users WHERE id = ?", (id,)).fetchone()\n',
    at = async (files: Record<string, string>) =>
      (
        await scan(
          Object.entries(files).map(([path, text]) => ({ path, text })),
          tools,
          { size: 1 },
        )
      ).map((f) => [f.file, f.line, f.inside]),
    there = { name: 'get_user', line: 2 };
  it.each([
    [
      'from',
      { 'app.py': 'from store import get_user\nfor i in ids:\n    show(get_user(i))\n', 'store.py': DB },
      'store.py',
    ],
    [
      'from … as',
      { 'app.py': 'from store import get_user as g\nfor i in ids:\n    show(g(i))\n', 'store.py': DB },
      'store.py',
    ],
    ['import', { 'app.py': 'import store\nfor i in ids:\n    show(store.get_user(i))\n', 'store.py': DB }, 'store.py'],
    [
      'a dot',
      { 'a/app.py': 'from . import store\nfor i in ids:\n    show(store.get_user(i))\n', 'a/store.py': DB },
      'a/store.py',
    ],
    [
      'two dots',
      { 'a/b/app.py': 'from ..store import get_user\nfor i in ids:\n    show(get_user(i))\n', 'a/store.py': DB },
      'a/store.py',
    ],
    [
      'a file that hands it on',
      {
        'app.py': 'from store import get_user\nfor i in ids:\n    show(get_user(i))\n',
        'store/__init__.py': 'from .users import get_user\n',
        'store/users.py': DB,
      },
      'store/users.py',
    ],
    [
      'a class',
      {
        'app.py': 'from store import Store\ns = Store()\nfor i in ids:\n    show(s.get_user(i))\n',
        'store.py': 'class Store:\n    x = 1\n' + DB.replace(/^/gm, '    ').trimEnd() + '\n',
      },
      'store.py',
    ],
  ])('follows it in Python: %s', async (_, files, file) => {
    expect(await at(files as Record<string, string>)).toMatchObject([
      [Object.keys(files)[0], expect.any(Number), { ...there, line: expect.any(Number), file }],
    ]);
  });
  const JS = 'export async function user(id) {\n  return await db.query("select * from u where id = ?", [id]);\n}\n';
  it.each([
    ['import', 'import { user } from "./db";\nfor (const i of ids) show(await user(i));\n', 'src/db.js'],
    ['import *', 'import * as db from "./db.js";\nfor (const i of ids) show(await db.user(i));\n', 'src/db.js'],
    ['require', 'const { user: u } = require("./db");\nfor (const i of ids) show(await u(i));\n', 'src/db.js'],
    ['@/', 'import { user } from "@/db";\nfor (const i of ids) show(await user(i));\n', 'src/db.js'],
    ['a folder', 'import { user } from "./db";\nfor (const i of ids) show(await user(i));\n', 'src/db/index.js'],
  ])('follows it in JavaScript: %s', async (_, code, file) => {
    expect(await at({ 'src/a.js': code, [file]: JS })).toEqual([['src/a.js', 2, { name: 'user', line: 2, file }]]);
  });
  it.each([
    ['nobody brings it in', { 'app.py': 'for i in ids:\n    show(get_user(i))\n', 'store.py': DB }],
    [
      'the file isn’t in the project',
      { 'app.py': 'from store import get_user\nfor i in ids:\n    show(get_user(i))\n' },
    ],
    [
      'two files could be meant',
      {
        'app.py': 'from store import get_user\nfor i in ids:\n    show(get_user(i))\n',
        'a/store.py': DB,
        'b/store.py': DB,
      },
    ],
    ['it’s called once', { 'app.py': 'from store import get_user\nshow(get_user(4))\n', 'store.py': DB }],
    [
      'somebody presses a button',
      {
        'app.py':
          'from store import get_user\nfor i in ids:\n    if st.button("Show", key=i):\n        show(get_user(i))\n',
        'store.py': DB,
      },
    ],
  ])('says nothing when %s', async (_, files) => {
    expect(await at(files as Record<string, string>)).toEqual([]);
  });
});

describe('things that looked like waste in 60 more projects', () => {
  it.each([
    ['a copy for each listener', 'a.ts', 'for (const l of listeners) l(structuredClone(now));\n'],
    ['two known things', 'a.ts', 'for (const k of ["a", "b"] as const) await Plan.updateOne({ k }, { k: 1 });\n'],
    [
      'a new try while there is time',
      'a.py',
      'import time\nend = time.monotonic() + t\nwhile True:\n    try:\n        return look()\n    except OSError:\n        if time.monotonic() < end:\n            time.sleep(0.2)\n            continue\n        raise\n',
    ],
    [
      'page after page',
      'a.ts',
      'async function all() {\n  let after;\n  for (;;) {\n    const l = await prisma.user.findMany({ take: 500, cursor: { id: after } });\n    if (!l.length) return;\n    after = l.at(-1).id;\n  }\n}\n',
    ],
    [
      'a clock next to some work',
      'a.js',
      'async function m() {\n  const t = setInterval(() => { gap = now(); }, 100);\n  await work();\n  clearInterval(t);\n}\n',
    ],
    [
      'pictures, all at once',
      'a.js',
      'await Promise.all(tiles.map(async (t) => {\n  const r = await fetch(t.url);\n  show(await r.blob());\n}));\n',
    ],
    [
      'a message to each webhook',
      'a.py',
      'import requests\nfor webhook in hooks:\n    requests.post(webhook.url, json=body)\n',
    ],
    [
      'groups of fifty',
      'a.js',
      'for (let at = 0; at < all.length; at += MOST) {\n  await fetch(API, { method: "POST", body: JSON.stringify(all.slice(at, at + MOST)) });\n}\n',
    ],
    [
      'one more line for each try',
      'a.py',
      'def ask(prompt):\n    for attempt in range(N):\n        text = llm.chat(prompt)\n        prompt += "\\nTry again."\n',
    ],
    [
      'what is around each pair',
      'a.py',
      'for i in left:\n    for j in right:\n        k = 0\n        while a[i - k] == b[j - k]:\n            k += 1\n',
    ],
  ])('leaves %s alone', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
});

// From the third round of 60 projects.
describe('not waste, third round', () => {
  it.each([
    [
      'a job that is claimed first',
      'a.py',
      'for r in due():\n    if not Reminder.objects.filter(pk=r.pk, sent=None).update(sent=now()):\n        continue\n    send(r)\n',
    ],
    [
      'a job that is claimed first, in Prisma',
      'a.ts',
      'for (const { id } of jobs) {\n  const claim = await prisma.job.updateMany({ where: { id, free: true }, data: { free: false } });\n  if (!claim.count) continue;\n  const job = await prisma.job.findFirst({ where: { id } });\n  await run(job);\n}\n',
    ],
    [
      'the lines of a conversation',
      'a.py',
      'import httpx\nfor role, text in turns:\n    httpx.post(f"{SHOP}/message", json={"role": role, "text": text})\n',
    ],
    [
      'a map that wants one question at a time',
      'a.js',
      'for (const place of places) {\n  const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${place}`);\n  show(await r.json());\n}\n',
    ],
    [
      'a class out of a package',
      'a.ts',
      'import { PDFDocument } from "pdf-lib";\nfor (const page of pages) {\n  const pdf = await PDFDocument.create();\n  save(pdf, page);\n}\n',
    ],
    [
      'a list that is shuffled anew',
      'a.js',
      'for (const day of days) {\n  const picked = [...symptoms].sort(() => random() - 0.5).slice(0, 3);\n  save(day, picked);\n}\n',
    ],
    [
      'a file somebody picked on a phone',
      'a.ts',
      'for (const file of files) {\n  const blob = await (await fetch(file.uri)).blob();\n  form.append("file", blob);\n}\n',
    ],
  ])('leaves %s alone', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
});

describe('rows saved one by one in Django', () => {
  it.each([
    [
      'new rows',
      'from shop.models import Line\nfor item in items:\n    Line.objects.create(order=order, book=item)\n',
      1,
    ],
    ['changed rows', 'for user in User.objects.all():\n    user.active = False\n    user.save()\n', 1],
    [
      'locked rows',
      'for item in items:\n    book = Book.objects.select_for_update().get(pk=item.pk)\n    show(book)\n',
      1,
    ],
    [
      'a new row that is used right after',
      'for name in names:\n    group = Group.objects.create(name=name)\n    group.people.add(me)\n',
      0,
    ],
    ['three known rows', 'for name in ["a", "b", "c"]:\n    Tag.objects.create(name=name)\n', 0],
    ['already together', 'Line.objects.bulk_create([Line(order=order, book=i) for i in items])\n', 0],
    ['a picture and not a row', 'for picture in pictures:\n    picture.save("a.png")\n', 0],
  ])('%s', async (_, code, n) => {
    expect((await look('views.py', code)).rules).toHaveLength(n);
  });
});

describe('still waste, third round', () => {
  it.each([
    [
      'a table of the project',
      'a.ts',
      'import { Pupil } from "./models/pupil";\nfor (const p of people) {\n  await Pupil.create({ name: p });\n}\n',
    ],
    ['the same shuffled list', 'a.js', 'for (const day of days) {\n  const s = [...all].sort();\n  save(day, s);\n}\n'],
  ])('finds %s', async (_, path, code) => {
    expect((await look(path, code)).rules).toHaveLength(1);
  });
});

describe('the line where the loop begins', () => {
  it.each([
    ['a.py', 'import requests\nfor i in ids:\n    a = 1\n    b = 2\n    r = requests.get(URL + i)\n    show(r)\n', 2],
    [
      'a.js',
      'await Promise.all(\n  ids.map(async (id) => {\n    const a = 1;\n    const r = await fetch(`/x/${id}`);\n    show(r);\n  }),\n);\n',
      2,
    ],
  ])('is there in %s', async (path, text, line) => {
    const l = await scan([{ path, text }], tools, { size: 1 });
    expect(l.map((f) => f.loop)).toEqual([line]);
  });
  it('is not there without one', async () => {
    const l = await scan(
      [{ path: 'a.py', text: 'import logging\nlogging.basicConfig(level=logging.DEBUG)\n' }],
      tools,
      { size: 1 },
    );
    expect(l[0]!.loop).toBeUndefined();
  });
});

describe('mistakes from the fourth round of 60', () => {
  const sum = 'import hashlib\nfor name, files in trees.items():\n    h = hashlib.sha256()\n    for f in files:\n';
  it.each([
    ['an empty sum for each folder', 'a.py', `${sum}        h.update(f.data)\n    save(name, h.hexdigest())\n`],
    [
      'waits until another job is done',
      'a.py',
      'while job is None:\n    try:\n        job = start()\n    except Busy:\n        current().wait(0.5)\n',
    ],
    [
      'waits for a door to open, but not longer than ten seconds',
      'a.py',
      'async def wait(port):\n    end = loop().time() + 10\n    while loop().time() < end:\n        if is_open(port):\n            return\n        await asyncio.sleep(0.15)\n',
    ],
    [
      'makes one folder in another',
      'a.py',
      'async def make(path):\n    at = ""\n    for part in path.split("/"):\n        at += "/" + part\n        await make_one(at)\n',
    ],
    [
      'asks another table on every trip',
      'a.py',
      'for box in boxes:\n    model = box.model\n    rows = model.objects.filter(owner=me)\n    show(rows)\n',
    ],
    [
      'fills one table after another from a copy',
      'a.py',
      'for table in tables:\n    conn.execute(f\'INSERT INTO main."{table}" SELECT * FROM src."{table}"\')\n',
    ],
    [
      'works on the one field with that name',
      'a.py',
      'for field in fields:\n    if field.name == "tags" and field.name in data:\n        old = set(rows(owner))\n        for t in new:\n            if t not in old:\n                add(t)\n',
    ],
  ])('says nothing when it %s', async (_, path, code) => {
    expect((await look(path, code)).rules).toEqual([]);
  });
  it.each([
    ['the same sum again', 'for name in names:\n    h = hashlib.sha256(data)\n    save(name, h)\n'],
    [
      'a sorted list for every user of one kind',
      'for u in users:\n    if u.role == "a":\n        show(u, sorted(all))\n',
    ],
    ['one table asked for every row', 'for i in ids:\n    row = Book.objects.get(pk=i)\n    show(row)\n'],
    ['a long text, joined piece by piece', 'text = ""\nfor r in rows:\n    text += "x" + r\nprint(text)\n'],
    [
      'a private connection that is asked for every row',
      'for r in rows:\n    n = self._db.execute("SELECT COUNT(*) FROM b WHERE id=?", (r,)).fetchone()\n    show(n)\n',
    ],
    ['a job that is looked at all the time', 'while not job.done:\n    time.sleep(0.1)\n'],
  ])('still finds %s', async (_, code) => {
    expect((await look('a.py', `import hashlib, time\n${code}`)).rules).toHaveLength(1);
  });
  it.each([
    [
      'a question inside a transaction',
      'await prisma.$transaction(async (tx) => {\n  for (const i of items) {\n    const p = await tx.product.findFirst({ where: { code: i.code } });\n    show(p);\n  }\n});\n',
      1,
    ],
    [
      'rows handed to a transaction together',
      'await prisma.$transaction(rows.map((r) => prisma.row.update({ where: { id: r.id }, data: r })));\n',
      0,
    ],
    [
      'a question with more words behind it',
      "import { User } from './user.js';\nfor (const p of places) {\n  const u = await User.find({ place: p }).select('_id').lean();\n  show(u);\n}\n",
      1,
    ],
    [
      'a list that is only searched',
      'for (const p of places) {\n  const u = Users.find((x) => x.place === p);\n  show(u);\n}\n',
      0,
    ],
  ])('%s', async (_, code, n) => {
    expect((await look('a.js', code)).rules).toHaveLength(n);
  });
  it('says nothing about a function that looks after one table', async () => {
    const code = (v: string) =>
      `def there(name):\n    return db.execute("SELECT 1 FROM t WHERE n=?", (name,)).fetchone()\n\nfor ${v} in ALL:\n    if there(${v}):\n        tidy(${v})\n`;
    expect((await look('a.py', code('table'))).rules).toEqual([]);
    expect((await look('a.py', code('row'))).rules).toHaveLength(1);
  });
  const flow = (cron: string, more = '') =>
    `on:\n  schedule:\n    - cron: '${cron}'\n  workflow_dispatch:\n${more}jobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - run: pip install -r requirements.txt\n`;
  it.each([
    ['every Sunday', flow('0 2 * * 0'), 0],
    ['once a month', flow('0 2 1 * *'), 0],
    ['every day', flow('0 2 * * *'), 1],
    ['on weekdays', flow('0 2 * * 1-5'), 1],
    ['every Sunday and on a push', flow('0 2 * * 0', '  push:\n    branches: [main]\n'), 1],
  ])('keeping packages for a check that runs %s', async (_, code, n) => {
    const { rules } = await look('.github/workflows/a.yml', code);
    expect(rules.filter((r) => r === 'ci-no-cache')).toHaveLength(n);
  });
  it('offers no longer pause where the pause sets how fast a list gets shorter', async () => {
    const code = (work: string) =>
        `async def loop():\n    while True:\n        if waiting:\n            ${work}\n        await asyncio.sleep(0.2)\n`,
      fixes = async (work: string) =>
        (await scan([{ path: 'a.py', text: code(work) }], tools)).map((x) => [x.rule, !!x.fix]);
    expect(await fixes('await look_up(waiting.pop())')).toEqual([['busy-polling', false]]);
    expect(await fixes('show(waiting)')).toEqual([['busy-polling', true]]);
  });
  it('knows a smoke test by its name', () => {
    expect([isTest('scripts/smoke-test.js'), isTest('scripts/smoke_tests.py'), isTest('src/smoke.js')]).toEqual([
      true,
      true,
      false,
    ]);
  });
});
describe('mistakes from the fifth round of 60', () => {
  it.each([
    [
      'a booking that has to be claimed first',
      '{ _id: b._id, status: "pending" }, { status: "expired" }',
      'if (!mine) continue;',
      0,
    ],
    ['a booking that is only updated', '{ _id: b._id }, { seen: true }', 'if (!mine) continue;', 1],
    ['a booking nobody checks', '{ _id: b._id, status: "pending" }, { status: "expired" }', '', 1],
  ])('%s', async (_, what, then, n) => {
    const code = `for (const b of late) {\n  const mine = await Booking.findOneAndUpdate(${what});\n  ${then}\n  tell(b, mine);\n}\n`;
    expect((await look('a.js', code)).rules).toHaveLength(n);
  });
  it.each([
    ['one of two short lists', '(big ? [300, 500] : [10, 25, 50])', 0],
    ['one of three short lists', '[[300, 400], [400, 300], [500, 300]][round - 1]', 0],
    ['one of two lists nobody knows', '(big ? users : admins)', 1],
  ])('a question for each thing in %s', async (_, list, n) => {
    const code = `for (const x of ${list}) {\n  const r = await pool.query('SELECT * FROM t WHERE a = $1', [x]);\n  show(r);\n}\n`;
    expect((await look('a.js', code)).rules).toHaveLength(n);
  });
  it('says nothing about a wait that ends with the whole program', async () => {
    const code = (end: string) =>
      `function stop() {\n  setTimeout(() => ${end}, 25000);\n  server.close(async () => {\n    while (busy) await new Promise((r) => setTimeout(r, 100));\n  });\n}\n`;
    expect((await look('a.js', code('process.exit(1)'))).rules).toEqual([]);
    expect((await look('a.js', code('hello()'))).rules).toEqual(['busy-polling']);
  });
  it('knows a table with a place for every pair of letters, when the answer gets a name first', async () => {
    const code = (to: string) =>
      `function f(a, b) {\n  for (let i = 1; i <= a.length; i++)\n    for (let j = 1; j <= b.length; j++) {\n      const c = a[i - 1] === b[j - 1] ? 0 : 1;\n      ${to}\n    }\n}\n`;
    expect((await look('a.js', code('d[i][j] = Math.min(d[i - 1][j] + 1, d[i - 1][j - 1] + c);'))).rules).toEqual([]);
  });
  it('answers every message by itself, also with a function of the same file', async () => {
    const code = (name: string) =>
      `async function ${name}(to, text) {\n  await fetch('https://a.example/x', { method: 'POST', body: text });\n}\nfor (const m of messages) {\n  await ${name}(m.from, m.text);\n}\n`;
    expect((await look('a.js', code('sendMessage'))).rules).toEqual([]);
    expect((await look('a.js', code('saveRow'))).rules).toHaveLength(1);
  });
  it('knows more tests and load tests by their names', () => {
    for (const p of ['test.js', 'scripts/test-login.js', 'src/live-benchmark.js', 'tools/load_test.py', 'loadtest.js'])
      expect([p, isTest(p)]).toEqual([p, true]);
    for (const p of ['src/latest.js', 'src/test-drive/book.js', 'src/contest.js', 'app/testimonials.js'])
      expect([p, isTest(p)]).toEqual([p, false]);
  });
  it.each([
    [
      'a client called API',
      'for (const e of staff) {\n  const r = await API.get(`/leaves/${e.id}`);\n  show(r);\n}\n',
      1,
    ],
    ['a list called Apis', 'for (const e of staff) {\n  const r = Apis.get(e.id);\n  show(r);\n}\n', 0],
    [
      'a repository',
      'for (const m of members) {\n  const d = await departmentRepo.findById(tx, m.place);\n  show(d);\n}\n',
      1,
    ],
    [
      'a repository in memory',
      'for (const m of members) {\n  const d = departmentRepo.findById(m.place);\n  show(d);\n}\n',
      0,
    ],
    [
      'a function that takes SQL',
      'for (const u of late) {\n  await query(`UPDATE a SET b = 1 WHERE id = $1`, [u.id]);\n}\n',
      1,
    ],
    ['a function that only sounds like it', 'for (const u of late) {\n  await query(u.name);\n}\n', 0],
    [
      'Supabase under another name',
      "import { createClient } from '@supabase/supabase-js';\nfor (const v of kinds) {\n  await adminClient.from('kinds').insert({ name: v.name });\n}\n",
      1,
    ],
    ['another client', "for (const v of kinds) {\n  await adminClient.from('kinds').insert({ name: v.name });\n}\n", 0],
    [
      'Drizzle',
      "import { eq } from 'drizzle-orm';\nfor (const id of gone) {\n  await tx.delete(notes).where(eq(notes.id, id));\n}\n",
      1,
    ],
    [
      'counting in Firestore',
      "import { getCountFromServer } from 'firebase/firestore';\nfor (const c of codes) {\n  const n = await getCountFromServer(where(c));\n  show(n);\n}\n",
      1,
    ],
  ])('a question for every row through %s', async (_, code, n) => {
    expect((await look('a.js', code)).rules).toHaveLength(n);
  });
  it('knows SQLAlchemy’s scalars', async () => {
    const code = (to: string) =>
      `for dept in departments:\n    beds = ${to}(select(Bed).where(Bed.dept == dept.id)).all()\n    show(beds)\n`;
    expect((await look('a.py', code('db.scalars'))).rules).toEqual(['n-plus-one-query']);
    expect((await look('a.py', code('physics.scalars'))).rules).toEqual([]);
  });
  it.each([
    [
      'files of changes to the tables',
      "for (const file of files) {\n  const was = await pool.query('SELECT 1 FROM schema_migrations WHERE id = $1', [file]);\n  show(was);\n}\n",
      0,
    ],
    [
      'a mark right after its own mail',
      "for (const r of rows) {\n  await sendMail(r);\n  await query('UPDATE mails SET sent = 1 WHERE id = ?', [r.id]);\n}\n",
      0,
    ],
    [
      'a mark without a mail',
      "for (const r of rows) {\n  await query('UPDATE mails SET sent = 1 WHERE id = ?', [r.id]);\n}\n",
      1,
    ],
  ])('what has to go in turn: %s', async (_, code, n) => {
    expect((await look('a.js', code)).rules).toHaveLength(n);
  });
  it('locks one payment at a time', async () => {
    const code = (name: string) =>
      `def ${name}(db, id):\n    return db.execute(select(Payment).where(Payment.id == id).with_for_update())\n\nfor p in stale:\n    pay = ${name}(db, p)\n    settle(pay)\n`;
    expect((await look('a.py', code('lock_payment'))).rules).toEqual([]);
    expect((await look('a.py', code('_lock'))).rules).toEqual([]);
    for (const name of ['block_user', 'unblock', 'clock'])
      expect((await look('a.py', code(name))).rules).toHaveLength(1);
  });
});
