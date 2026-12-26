/** A fix must never change what the code does. These all come from a review that found fixes that did. */
import { beforeAll, describe, expect, it } from 'vitest';
import { scan, type Tools } from './index.ts';
import { nodeTools } from './node.ts';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const look = (path: string, code: string) => scan([{ path, text: code }], tools, { size: 1 });
const fixes = async (path: string, code: string) => (await look(path, code)).filter((f) => f.fix);
describe('no fix when the value is changed or handed on', () => {
  const none: [string, string, string][] = [
    [
      'changed in place',
      'a.py',
      'import json\nfor u in users:\n    row = json.loads(template)\n    row["name"] = u\n    send(row)\n',
    ],
    ['stored in a list', 'a.py', 'import json\nfor u in users:\n    row = json.loads(template)\n    out.append(row)\n'],
    ['handed to other code', 'a.py', 'import json\nfor u in users:\n    fill(json.loads(template), u)\n'],
    [
      'a piece of it is changed',
      'a.py',
      'import json\nfor u in users:\n    row = json.loads(template)\n    tags = row["tags"]\n    tags.append(u)\n',
    ],
    ['an open file', 'a.py', 'for u in users:\n    text = open(path).read()\n    print(u, text)\n'],
    [
      'changed in JavaScript',
      'a.js',
      'for (const u of users) {\n  const row = JSON.parse(template);\n  row.name = u;\n  out.push(row);\n}\n',
    ],
    [
      'given back',
      'a.js',
      'for (const u of users) {\n  const row = JSON.parse(template);\n  if (u.ok) return row;\n}\n',
    ],
    [
      'a pattern that remembers its place',
      'a.js',
      'for (const u of users) {\n  const re = new RegExp(word, "g");\n  if (re.test(u)) n++;\n}\n',
    ],
  ];
  it.each(none)('%s', async (_, path, code) => {
    expect(await fixes(path, code)).toEqual([]);
  });
});
describe('still a fix when the value is only looked at', () => {
  const some: [string, string, string][] = [
    [
      'compared',
      'a.py',
      'import json\nfor u in users:\n    row = json.loads(template)\n    if row["name"] == u:\n        n += 1\n',
    ],
    [
      'looked up in JavaScript',
      'a.js',
      'for (const u of users) {\n  const menu = JSON.parse(text);\n  total += menu[u].price;\n}\n',
    ],
    [
      'a plain pattern',
      'a.js',
      'for (const u of users) {\n  const re = new RegExp(word, "i");\n  if (re.test(u)) n++;\n}\n',
    ],
  ];
  it.each(some)('%s', async (_, path, code) => {
    expect((await fixes(path, code)).length).toBe(1);
  });
});
describe('loops that rest to keep time', () => {
  it.each([
    ['a game', 'import time\nwhile running:\n    move()\n    draw()\n    time.sleep(0.016)\n'],
    [
      'typing one letter at a time',
      'import time\nwhile i < len(text):\n    print(text[i], end="")\n    i += 1\n    time.sleep(0.05)\n',
    ],
  ])('%s is left alone', async (_, code) => {
    expect((await look('a.py', code)).filter((f) => f.rule === 'busy-polling')).toEqual([]);
  });
  it('asking over and over is still found', async () => {
    const f = await look('a.py', 'import time\nwhile True:\n    if done():\n        break\n    time.sleep(0.01)\n');
    expect(f.map((x) => x.rule)).toContain('busy-polling');
    expect(f[0]!.fix!.edits[0]!.add).toEqual(['    time.sleep(0.1)']);
  });
  it('doesn’t change a pause whose number stands in the loop twice', async () => {
    const f = await look(
      'a.py',
      'import time\nwhile not stop.is_set():\n    before = now()\n    time.sleep(0.25)\n    lag = now() - before - 0.25\n',
    );
    expect(f.filter((x) => x.fix)).toEqual([]);
  });
  it.each([
    'setInterval(() => this.stepAutoScroll(), 50)',
    'setInterval(send, 100)',
    'setInterval(() => dragTo(x), 30)',
  ])('leaves %s alone, because it isn’t asking', async (code) => {
    expect(await look('a.js', `const t = ${code};\n`)).toEqual([]);
  });
  it('still finds a timer that asks', async () => {
    const f = await look('a.js', 'const t = setInterval(() => { if (ready()) go(); }, 50);\n');
    expect(f[0]!.fix!.edits[0]!.add[0]).toContain('500');
  });
  it('a few tries that end by themselves are left alone', async () => {
    const js = `async function load(tries) {
  while (true) {
    try { return await get(); } catch (e) {
      tries--;
      if (tries <= 0) throw e;
      await sleep(100);
    }
  }
}
`;
    expect(await look('a.js', js)).toEqual([]);
    const py = 'import time\nn = 0\nwhile not done() and n < 5:\n    n += 1\n    time.sleep(0.1)\n';
    expect(await look('a.py', py)).toEqual([]);
    expect(await look('a.js', js.replace('if (tries <= 0) throw e;', ''))).toHaveLength(1);
  });
  it('a program that looks a thousand times a second isn’t slowed down to one', async () => {
    const f = await look('a.js', 'function wait(j) {\n  while (!j.done) {\n    sleep(1);\n  }\n}\n');
    expect(f[0]!.fix!.edits[0]!.add).toEqual(['    sleep(50);']);
    expect(f[0]!.fix!.careful).toContain('50 milliseconds');
  });
});
describe('no calmer pause for a loop that passes something on', () => {
  const loops: [string, string, string][] = [
    [
      'a terminal that reads 4 KB each time',
      'a.py',
      'import time\ndef run(self):\n    while self.on:\n        if self.ch.recv_ready():\n            self._queue_output(self.ch.recv(4096))\n        time.sleep(0.02)\n',
    ],
    [
      'the mouse, sent on to another window',
      'a.js',
      'setInterval(() => {\n  const p = screen.getCursorScreenPoint();\n  if (p.x !== x) overlay.webContents.send("pos", p);\n}, 30);\n',
    ],
  ];
  it.each(loops)('%s', async (_, path, code) => {
    const found = await look(path, code);
    expect(found.map((f) => f.rule)).toEqual(['busy-polling']);
    expect(found[0]!.fix).toBeNull();
  });
  it('still gives one to a loop that only asks', async () => {
    expect(await fixes('a.py', 'import time\nwhile not server.started:\n    time.sleep(0.01)\n')).toHaveLength(1);
  });
});
describe('debug messages', () => {
  const top =
    'import logging\nroot = logging.getLogger()\nroot.setLevel(logging.DEBUG)\nout = logging.StreamHandler()\n';
  it('leaves a logger alone when its outputs pick their own level', async () => {
    expect(await look('a.py', `${top}out.setLevel(logging.DEBUG if verbose else logging.INFO)\n`)).toEqual([]);
    expect(await look('a.py', `${top}out.setLevel(logging.WARNING)\n`)).toEqual([]);
  });
  it('still finds one that lets everything out', async () => {
    expect(await fixes('a.py', top)).toHaveLength(1);
    expect(await fixes('a.py', `${top}out.setLevel(logging.DEBUG)\n`)).toHaveLength(1);
  });
});
describe('odd files', () => {
  it('skips the odd ones by name and reads the rest', async () => {
    const skipped: string[] = [],
      wf = '.github/workflows/',
      found = await scan(
        [
          { path: `${wf}a.yml`, text: 'on: push\njobs:\n  x:\n    steps: npm ci\n' },
          { path: `${wf}b.yml`, text: 'on: push\njobs: *nope\n' },
          { path: 'deep.py', text: `x = ${Array(6000).fill('"a"').join(' + ')}\n` },
          { path: 'big.py', text: '# line\n'.repeat(90_000) },
          { path: 'fine.py', text: 'while not ready:\n    pass\n' },
        ],
        tools,
        { skip: (p) => skipped.push(p) },
      );
    expect(found.map((f) => f.file)).toContain('fine.py');
    expect(skipped).toContain(`${wf}b.yml`);
    expect(skipped).toContain('big.py');
  });
  it('reads 200 KB of Python in a few seconds', async () => {
    const code = Array.from(
      { length: 2600 },
      (_, i) => `def f${i}(rows):\n    for r in rows:\n        t = max(rows)\n        g(r, t, ${i})\n`,
    ).join('');
    const t = performance.now();
    await look('long.py', code);
    expect(performance.now() - t).toBeLessThan(6000);
  });
});
