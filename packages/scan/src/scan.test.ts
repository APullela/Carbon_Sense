import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply, langOf, rank, scan, toPatch, wanted, type Finding, type Tools } from './index.ts';
import { nodeTools } from './node.ts';
import { CASES } from './testset.ts';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const root = fileURLToPath(new URL('../../../sample/lemonade/', import.meta.url));
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? (n === '__pycache__' ? [] : walk(p)) : [p];
  });
const lemonade = () =>
  walk(root).map((p) => ({ path: relative(root, p).split(sep).join('/'), text: readFileSync(p, 'utf8') }));
describe('test set', () => {
  it('has 30 with waste and 30 traps', () => {
    expect(CASES.filter((c) => c.waste)).toHaveLength(30);
    expect(CASES.filter((c) => !c.waste)).toHaveLength(30);
  });
  it('finds all 30 and flags no trap, as the README and the site say', async () => {
    const missed: string[] = [],
      fooled: string[] = [];
    for (const c of CASES) {
      const f = await scan([{ path: c.path, text: c.code }], tools, { size: c.size ?? 1 });
      if (c.waste && !f.some((x) => x.rule === c.rule)) missed.push(c.name);
      if (!c.waste && f.length) fooled.push(`${c.name}: ${f.map((x) => x.rule)}`);
    }
    expect(missed).toEqual([]);
    expect(fooled).toEqual([]);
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
      execFileSync('git', ['-c', 'core.autocrlf=false', 'apply', 'fix.patch'], { cwd: d });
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

describe('the order of the list', () => {
  const at = (rule: Finding['rule'], file: string, line = 1) =>
    ({ id: `${file}:${line}:${rule}`, rule, file, line, sure: 'high', runs: null, code: 'x' }) as Finding;
  it('mixes the kinds, and loses none', () => {
    const l = rank([
      ...Array.from({ length: 12 }, (_, i) => at('n-plus-one-query', 'app.py', i + 1)),
      at('ci-no-cancel', 'c.yml'),
    ]);
    expect(l).toHaveLength(13);
    expect(l.slice(0, 5).map((f) => f.rule)).toContain('ci-no-cancel');
    expect(l.filter((f) => f.file === 'app.py').map((f) => f.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it('puts reading row by row before writing row by row', () => {
    const w = { ...at('n-plus-one-query', 'a.py'), code: 'db.execute(\n  "INSERT INTO t VALUES (?)",' },
      r = { ...at('n-plus-one-query', 'b.py'), code: 'db.execute(\n  "SELECT * FROM t WHERE id = ?",' };
    expect(rank([w, r])[0]).toBe(r);
  });
  it('puts what somebody starts by hand last, until they say how often it runs', () => {
    const seed = at('n-plus-one-query', 'prisma/seed.ts'),
      app = at('n-plus-one-query', 'src/seeds.service/app.ts');
    expect(rank([seed, app])[0]).toBe(app);
    for (const path of ['evals/run.py', 'api/alembic/versions/1_new.py'])
      expect(rank([at('n-plus-one-query', path), app])[0]).toBe(app);
    const often = { ...seed, runs: 'constantly' as const };
    expect(rank([often, app])[0]).toBe(often);
  });
});
