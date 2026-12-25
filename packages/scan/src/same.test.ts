/** Every fix has to come out the same in a patch and when we write it ourselves. Files from Windows end every line with two signs instead of one. They have to be read the same, and stay that way after a fix. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { place } from '@cs/repeats/place';
import { apply, scan, toPatch, type Finding } from './index.ts';
import { nodeTools } from './node.ts';
import { CASES } from './testset.ts';
const win = (s: string) => s.replace(/\r?\n/g, '\r\n'),
  short = (f: Finding[]) => f.map((x) => `${x.rule} ${x.line} ${x.sure} ${!!x.fix}`);
it('every example gives the same answer and the same fix, with its own line endings', async () => {
  const tools = await nodeTools(),
    d = mkdtempSync(join(tmpdir(), 'cs-win-'));
  let fixes = 0;
  for (const c of CASES) {
    const text = win(c.code),
      a = await scan([{ path: c.path, text: c.code }], tools, { size: c.size ?? 1 }),
      b = await scan([{ path: c.path, text }], tools, { size: c.size ?? 1 });
    expect(short(b), c.name).toEqual(short(a));
    for (const [i, f] of b.entries()) {
      if (!f.fix) continue;
      fixes++;
      const done = apply(text, f.fix.edits);
      expect(done, c.name).toBe(win(apply(c.code, a[i]!.fix!.edits)));
      writeFileSync(join(d, 'file'), text);
      writeFileSync(join(d, 'fix.patch'), toPatch([{ path: 'file', text, edits: f.fix.edits }]));
      execFileSync('git', ['-c', 'core.autocrlf=false', 'apply', 'fix.patch'], { cwd: d });
      expect(readFileSync(join(d, 'file'), 'utf8'), c.name).toBe(done);
    }
  }
  rmSync(d, { recursive: true });
  expect(fixes).toBeGreaterThan(5);
});
it('a gate goes into a check from Windows without mixing the endings', () => {
  const file = `name: Check
on: push
jobs:
  test:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm ci
      - name: Test
        if: github.ref != 'x'
        run: npm test
`,
    one = place(file, ['test'], false),
    two = place(win(file), ['test'], false);
  expect(two.placed).toEqual(['test']);
  expect(apply(win(file), two.edits)).toBe(win(apply(file, one.edits)));
});
it('an import a fix needs always stands above the line that uses it', async () => {
  const text = 'def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)\n',
    [f] = await scan([{ path: 'fib.py', text }], await nodeTools());
  expect(apply(text, f!.fix!.edits)).toMatch(/^import functools\n(\n)*@functools\.lru_cache/);
});
it('two fixes at the top of a file still make a program that runs', () => {
  const text = 'def fib(n):\n    return n\n',
    done = apply(text, [
      { line: 1, remove: 0, add: ['import functools'] },
      { line: 1, remove: 0, add: ['@functools.lru_cache(maxsize=None)'] },
      { line: 1, remove: 0, add: ['import re'] },
    ]);
  expect(done.split('\n').slice(0, 4)).toEqual([
    'import functools',
    'import re',
    '@functools.lru_cache(maxsize=None)',
    'def fib(n):',
  ]);
});
it('a file without a last empty line gets the same fix from git and from us', async () => {
  const tools = await nodeTools(),
    d = mkdtempSync(join(tmpdir(), 'cs-end-')),
    tries = [
      ...CASES.map((c) => ({ path: c.path, text: c.code.replace(/\n+$/, '') })),
      { path: 'last.py', text: 'import logging\nlogging.basicConfig(level=logging.DEBUG)' },
      { path: 'loop.py', text: 'html = ""\nfor r in rows:\n    html += "<li>" + r' },
    ];
  for (const { path, text } of tries)
    for (const f of await scan([{ path, text }], tools)) {
      if (!f.fix) continue;
      writeFileSync(join(d, 'file'), text);
      writeFileSync(join(d, 'fix.patch'), toPatch([{ path: 'file', text, edits: f.fix.edits }]));
      execFileSync('git', ['-c', 'core.autocrlf=false', 'apply', 'fix.patch'], { cwd: d });
      expect(readFileSync(join(d, 'file'), 'utf8'), path).toBe(apply(text, f.fix.edits));
    }
  rmSync(d, { recursive: true });
});
