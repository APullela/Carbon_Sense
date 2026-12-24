/** Shapes from code we didn't write, where the scanner was once wrong. Shortened from Python's own library, npm and vitest. */
import { beforeAll, expect, it } from 'vitest';
import { scan, type Tools } from './index.ts';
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
it('counts text built in one function once, however many lines add to it', async () => {
  const code = 'def f(rows):\n    s = ""\n    for r in rows:\n        s += r.name\n        s += "\\n"\n    return s\n';
  expect((await look('a.py', code)).rules).toEqual(['string-concat-loop']);
});
