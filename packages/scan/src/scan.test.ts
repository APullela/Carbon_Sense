import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply, langOf, scan, toPatch, wanted, type Finding, type Tools } from './index.ts';
import { nodeTools } from './node.ts';
import { CASES } from './testset.ts';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const root = new URL('../../../sample/lemonade/', import.meta.url).pathname;
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? (n === '__pycache__' ? [] : walk(p)) : [p];
  });
const lemonade = () => walk(root).map((p) => ({ path: relative(root, p), text: readFileSync(p, 'utf8') }));
describe('test set', () => {
  it('has 30 with waste and 30 traps', () => {
    expect(CASES.filter((c) => c.waste)).toHaveLength(30);
    expect(CASES.filter((c) => !c.waste)).toHaveLength(30);
  });
  it('finds at least 27 of 30, and flags at most 2 traps', async () => {
    const missed: string[] = [],
      fooled: string[] = [];
    for (const c of CASES) {
      const f = await scan([{ path: c.path, text: c.code }], tools, { size: c.size ?? 1 });
      if (c.waste && !f.some((x) => x.rule === c.rule)) missed.push(c.name);
      if (!c.waste && f.length) fooled.push(`${c.name}: ${f.map((x) => x.rule)}`);
    }
    console.log(
      'RESULT',
      JSON.stringify({ found: 30 - missed.length, fooled: fooled.length }),
      'missed',
      missed,
      'fooled',
      fooled,
    );
    expect(missed.length).toBeLessThanOrEqual(3);
    expect(fooled.length).toBeLessThanOrEqual(2);
  });
});
describe('Lemonade', () => {
  let found: Finding[];
  beforeAll(async () => {
    found = await scan(lemonade(), tools);
  });
  it('finds the six problems and none of the traps', () =>
    expect(found.map((f) => `${f.file} ${f.rule}`).sort()).toEqual([
      'lemonade/orders.py nested-loop',
      'lemonade/orders.py parse-in-loop',
      'lemonade/orders.py regex-in-loop',
      'lemonade/recipes.py uncached-recompute',
      'lemonade/stand.py busy-polling',
      'web/receipt.js uncached-recompute',
    ]));
  it('every built-in fix makes a patch git accepts, and keeps the tests passing', () => {
    const fixes = found.filter((f) => f.fix);
    expect(fixes.length).toBeGreaterThanOrEqual(5);
    for (const f of fixes) {
      const d = mkdtempSync(join(tmpdir(), 'cs-fix-'));
      cpSync(root, d, { recursive: true });
      const text = readFileSync(join(d, f.file), 'utf8'),
        patch = toPatch([{ path: f.file, text, edits: f.fix!.edits }]);
      writeFileSync(join(d, 'fix.patch'), patch);
      execFileSync('git', ['init', '-q'], { cwd: d });
      execFileSync('git', ['apply', 'fix.patch'], { cwd: d });
      expect(readFileSync(join(d, f.file), 'utf8')).toBe(apply(text, f.fix!.edits));
      execFileSync('python3', ['-m', 'unittest', 'discover', '-s', 'tests'], { cwd: d, stdio: 'pipe' });
      execFileSync('node', ['--test', 'web/receipt.test.js'], { cwd: d, stdio: 'pipe' });
    }
  });
});
describe('files', () => {
  it('skips what people did not write', () => {
    expect(wanted('node_modules/x/a.js', 10)).toBe(false);
    expect(wanted('src/a.min.js', 10)).toBe(false);
    expect(wanted('src/a.py', 2e6)).toBe(false);
    expect(wanted('src/a.py', 100)).toBe(true);
    expect(langOf('.github/workflows/ci.yml')).toBe('actions');
  });
  it('survives broken code', async () => {
    await expect(
      scan(
        [
          { path: 'a.py', text: 'def (:\n  while' },
          { path: '.github/workflows/a.yml', text: 'a: [b' },
          { path: 'b.ts', text: 'const = {' },
        ],
        tools,
      ),
    ).resolves.toBeInstanceOf(Array);
  });
  it('can be stopped', async () => {
    let n = 0;
    await scan(
      Array.from({ length: 40 }, (_, i) => ({ path: `a${i}.py`, text: 'x = 1\n' })),
      tools,
      { stop: () => ++n > 5 },
    );
    expect(n).toBe(6);
  });
});
