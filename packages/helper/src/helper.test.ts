import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Grid } from '@cs/grid';
import { putOnBranch } from './branch.ts';
import { checkFolder, inside, twoCopies } from './copies.ts';
import { main, oneLine, readRun } from './main.ts';
import { measure, type Run } from './measure.ts';
import { prove, refuse, summary, type Step } from './prove.ts';
import { serve } from './server.ts';
import { nextTime, parseLength, parseTime, plan } from './wait.ts';
const lemonade = fileURLToPath(new URL('../../../sample/lemonade/', import.meta.url)),
  fresh = () => {
    const d = mkdtempSync(join(tmpdir(), 'cs-test-'));
    cpSync(lemonade, join(d, 'lemonade'), { recursive: true });
    return join(d, 'lemonade');
  };
const FIX = [
  {
    file: 'lemonade/recipes.py',
    edits: [
      { line: 1, remove: 0, add: ['import functools'] },
      { line: 4, remove: 0, add: ['@functools.lru_cache(maxsize=None)'] },
    ],
  },
];
const git = (d: string, ...a: string[]) => execFileSync('git', a, { cwd: d, stdio: 'pipe' }).toString().trim(),
  repo = () => {
    const d = fresh();
    git(d, 'init', '-q', '-b', 'main');
    git(d, 'config', 'user.email', 'test@example.com');
    git(d, 'config', 'user.name', 'Test');
    git(d, 'add', '-A');
    git(d, 'commit', '-qm', 'start');
    return d;
  };
const run = (cpu: number, joules: number | null = cpu * 2): Run => ({
    code: 0,
    late: false,
    wall: cpu,
    cpu,
    joules,
    covered: 1,
    tail: '',
  }),
  all = async (g: AsyncGenerator<Step>) => {
    const out: Step[] = [];
    for await (const s of g) out.push(s);
    return out;
  };

/** Measuring needs a Mac or Linux, and only those keep sockets in a folder. */
const windows = process.platform === 'win32',
  notWindows = it.skipIf(windows);
it('no tool of ours breaks in a folder with a space in its name', () => {
  // `.pathname` turns a space into %20, and gives /C:/ on Windows.
  const at = new URL('../../../tools/', import.meta.url),
    bad = readdirSync(at).filter((f) => /import\.meta\.url\)\.pathname/.test(readFileSync(new URL(f, at), 'utf8')));
  expect(bad).toEqual([]);
});
describe('copies', () => {
  it('reads the project and never writes to it', async () => {
    const d = fresh(),
      was = readFileSync(join(d, 'lemonade/recipes.py'), 'utf8'),
      c = await twoCopies(d, FIX);
    expect(readFileSync(join(c.after, 'lemonade/recipes.py'), 'utf8')).toContain('lru_cache');
    expect(readFileSync(join(c.before, 'lemonade/recipes.py'), 'utf8')).toBe(was);
    expect(readFileSync(join(d, 'lemonade/recipes.py'), 'utf8')).toBe(was);
    await c.done();
    expect(() => readdirSync(c.before)).toThrow();
  });
  it('stays inside the project', async () => {
    const d = fresh();
    symlinkSync('/etc/hosts', join(d, 'link.py'));
    for (const f of ['../x.py', '/etc/hosts', 'a/../../x', 'link.py', '', 'nope.py'])
      await expect(inside(d, f)).rejects.toThrow();
  });
  it('leaves a file alone when its letters would get lost', async () => {
    const d = fresh();
    writeFileSync(join(d, 'old.py'), Buffer.from('name = "Caf\xe9"\nx = 1\n', 'latin1'));
    await expect(twoCopies(d, [{ file: 'old.py', edits: [{ line: 2, remove: 1, add: ['x = 2'] }] }])).rejects.toThrow(
      'UTF-8',
    );
  });
  notWindows('copies a project while one of its programs is running', async () => {
    const d = fresh(),
      talk = createServer().listen(join(d, 'talk.sock'));
    await once(talk, 'listening');
    const c = await twoCopies(d, FIX);
    expect(readdirSync(c.after)).toContain('lemonade');
    await c.done();
    talk.close();
  });
  it('refuses folders that are not projects', () => {
    expect(() => checkFolder('/')).toThrow();
    expect(() => checkFolder(process.env.HOME!)).toThrow();
  });
});
describe('commands', () => {
  it('never uses sudo', () => {
    for (const c of ['sudo npm test', 'npm test && sudo rm x', 'x;sudo y', '/usr/bin/sudo y', '$(sudo x)', '', 'a\nb'])
      expect(refuse(c)).toBeTruthy();
    for (const c of ['npm test', 'python3 -m unittest', 'node pseudo.js', 'npm run sudoku'])
      expect(refuse(c)).toBeNull();
  });
  it('reads run flags', () => {
    expect(readRun(['--by', '8am', '--for', '3h', '--', 'npm', 'run', 'train'])).toEqual({
      by: 480,
      length: 3,
      command: 'npm run train',
      folder: process.cwd(),
    });
    expect(readRun(['--in', tmpdir(), '--for', '1h', '--', 'npm', 'test'])).toMatchObject({ folder: tmpdir() });
    expect(readRun(['--in', '/no/such/folder', '--for', '1h', '--', 'npm', 'test'])).toHaveProperty('error');
    expect(readRun(['--for=90m', '--', 'echo', "it's here"])).toMatchObject({
      by: null,
      length: 1.5,
      command: windows ? `echo "it's here"` : `echo 'it'\\''s here'`,
    });
    for (const a of [
      [],
      ['--for', '3h'],
      ['--for', 'x', '--', 'a'],
      ['--by', '8', '--for', '1h', '--', 'a'],
      ['--', 'a'],
      ['--for', '30h', '--', 'a'],
      ['--what', '1', '--', 'a'],
    ])
      expect(readRun(a)).toHaveProperty('error');
  });
});
it('quotes words the way each computer reads them', () => {
  expect(oneLine(['echo', 'a b'], false)).toBe("echo 'a b'");
  expect(oneLine(['echo', 'a b', 'c'], true)).toBe('echo "a b" c');
});
describe('measuring', () => {
  notWindows('counts real work, and catches programs that programs start', async () => {
    const [busy, idle, tree] = await Promise.all([
      measure("python3 -c 'sum(range(6000000))'", lemonade),
      measure('sleep 0.2', lemonade),
      measure('sh -c "python3 -c \'sum(range(6000000))\'"; true', lemonade),
    ]);
    expect(busy.cpu).toBeGreaterThan(idle.cpu * 2);
    expect(tree.cpu).toBeGreaterThan(idle.cpu * 2);
    if (process.platform === 'darwin') {
      expect(busy.joules).toBeGreaterThan(idle.joules!);
      expect(tree.covered).toBeGreaterThan(0.8);
    }
  });
  notWindows('says when a command fails, takes too long or is stopped', async () => {
    const [bad, slow] = await Promise.all([
      measure('echo oh no; exit 3', lemonade),
      measure('sleep 9', lemonade, { limit: 0.3 }),
    ]);
    expect(bad).toMatchObject({ code: 3, tail: 'oh no\n' });
    expect(slow.late).toBe(true);
    const c = new AbortController();
    setTimeout(() => c.abort(), 150);
    await expect(measure('sleep 9', lemonade, { signal: c.signal })).rejects.toThrow('Stopped');
  });
  it('still runs the job where nothing can be measured, as on Windows', async () => {
    const o = { python: '', show: true };
    expect(await measure('exit 0', lemonade, o)).toMatchObject({ code: 0, joules: null, covered: 0 });
    expect(await measure('test -f busy_day.py && exit 3', lemonade, o)).toMatchObject({ code: 3 });
    const c = new AbortController();
    setTimeout(() => c.abort(), 150);
    await expect(measure('sleep 9', lemonade, { ...o, signal: c.signal })).rejects.toThrow('Stopped');
    expect(await measure('exit 4', lemonade, { python: '/usr/bin/false', show: true })).toMatchObject({ code: 4 });
    expect(await measure('exit 4', lemonade, { python: '/no/python3', show: true })).toMatchObject({ code: 4 });
    // A proof without numbers is no proof.
    await expect(measure('exit 0', lemonade, { python: '' })).rejects.toThrow('Measuring');
  });
});
describe('proving', () => {
  notWindows(
    'proves a real fix on the sample project',
    async () => {
      const s = await all(prove(lemonade, 'python3 busy_day.py', FIX, { runs: 6 })),
        last = s.at(-1)!;
      expect(last.kind).toBe('done');
      if (last.kind !== 'done') return;
      expect(last.proof.pairs).toHaveLength(6);
      expect(last.proof.before.middle).toBeGreaterThan(0);
      expect(last.proof.fix).toMatch(/^[0-9a-f]{32}$/);
    },
    60_000,
  );
  notWindows('stops when the fixed one fails', async () => {
    const s = await all(
      prove(
        lemonade,
        'python3 -m unittest discover -s tests',
        [{ file: 'lemonade/recipes.py', edits: [{ line: 7, remove: 1, add: ['    if cups < 3:'] }] }],
        { runs: 6 },
      ),
    );
    expect(s.at(-1)).toMatchObject({ kind: 'broken', which: 'after' });
  });
  it('takes turns, and gives the three answers', async () => {
    const order: string[] = [],
      fake = (a: number, b: number) =>
        (async (_c: string, dir: string) => {
          const one = /[\\/]one[\\/]/.test(dir);
          order.push(one ? 'b' : 'a');
          return run((one ? a : b) * (1 + (order.length % 5) / 500));
        }) as typeof measure;
    const get = async (a: number, b: number) => {
      const l = (await all(prove(lemonade, 'x', FIX, { measure: fake(a, b) }))).at(-1)!;
      return l.kind === 'done' ? l.proof.answer : l.kind;
    };
    expect(await get(1, 0.5)).toBe('proved');
    expect(order.slice(2, 10).join('')).toBe('baabbaab');
    expect(await get(1, 1)).toBe('no-difference');
    expect(await get(1, 1.4)).toBe('worse');
  });
  it('says estimated when energy is missing or half seen', () => {
    expect(summary(Array(12).fill(run(1)), Array(12).fill(run(0.5)), 'x').how).toBe('measured');
    expect(summary(Array(12).fill(run(1, null)), Array(12).fill(run(0.5, null)), 'x')).toMatchObject({
      how: 'estimated',
      before: { unit: 'cpu-seconds' },
    });
    expect(summary(Array(12).fill({ ...run(1), covered: 0.5 }), Array(12).fill(run(0.5)), 'x').how).toBe('estimated');
  });
});
describe('branches', () => {
  it('adds a commit on a new branch and touches nothing else', async () => {
    const d = repo(),
      was = [git(d, 'rev-parse', 'main'), git(d, 'status', '--porcelain')];
    const r = await putOnBranch(d, FIX, 'Remember answers');
    expect(r.branch).toBe('carbonsense/fix-1');
    expect([git(d, 'rev-parse', 'main'), git(d, 'status', '--porcelain')]).toEqual(was);
    expect(git(d, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('main');
    expect(git(d, 'show', '--stat', '--format=', r.branch)).toContain('recipes.py');
    expect(git(d, 'show', `${r.branch}:lemonade/recipes.py`)).toContain('lru_cache');
    expect((await putOnBranch(d, FIX, 'x')).branch).toBe('carbonsense/fix-2');
  });
  it('works from a folder inside the repo, and refuses changes that are not committed', async () => {
    const d = repo(),
      r = await putOnBranch(join(d, 'lemonade'), [{ ...FIX[0]!, file: 'recipes.py' }], 'x');
    expect(git(d, 'show', `${r.branch}:lemonade/recipes.py`)).toContain('lru_cache');
    writeFileSync(join(d, 'lemonade/recipes.py'), 'x = 1\n');
    await expect(putOnBranch(d, FIX, 'x')).rejects.toThrow('committed');
    await expect(putOnBranch(fresh(), FIX, 'x')).rejects.toThrow('git project');
  });
  it('changes only its own lines in a file with Windows endings', async () => {
    const d = repo(),
      file = join(d, 'lemonade/recipes.py');
    // What git does on Windows: one sign at the end of a line in its store, two in the folder.
    git(d, 'config', 'core.autocrlf', 'true');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\n/g, '\r\n'));
    git(d, 'add', '-A');
    expect(git(d, 'status', '--porcelain')).toBe('');
    const r = await putOnBranch(d, FIX, 'x');
    expect(git(d, 'diff', '--shortstat', 'main', r.branch)).toBe('1 file changed, 2 insertions(+)');
  });
  it('takes a file name as it is, even with brackets in it', async () => {
    const d = repo();
    mkdirSync(join(d, 'app/[id]'), { recursive: true });
    mkdirSync(join(d, 'app/i'));
    writeFileSync(join(d, 'app/[id]/ä b.js'), 'one\n');
    git(d, 'add', '-A');
    git(d, 'commit', '-qm', 'more');
    writeFileSync(join(d, 'app/i/ä b.js'), 'not committed\n');
    const r = await putOnBranch(d, [{ file: 'app/[id]/ä b.js', edits: [{ line: 1, remove: 1, add: ['two'] }] }], 'x');
    expect(git(d, 'show', `${r.branch}:app/[id]/ä b.js`)).toBe('two');
  });
});
describe('waiting', () => {
  it('reads times and lengths', () => {
    expect([
      parseTime('8am'),
      parseTime('8:30 PM'),
      parseTime('20:00'),
      parseTime('12am'),
      parseTime('noon'),
      parseTime('25:00'),
      parseTime('8'),
    ]).toEqual([480, 1230, 1200, 0, 720, null, null]);
    expect([
      parseLength('3h'),
      parseLength('90m'),
      parseLength('1h30m'),
      parseLength('2.5h'),
      parseLength('0h'),
      parseLength('soon'),
    ]).toEqual([3, 1.5, 1.5, 2.5, null, null]);
  });
  it('finds the next 8 AM on both clock-change days', () => {
    expect(nextTime(new Date('2027-03-14T01:00:00-05:00'), 480).toISOString()).toBe('2027-03-14T12:00:00.000Z');
    expect(nextTime(new Date('2027-11-07T00:30:00-04:00'), 480).toISOString()).toBe('2027-11-07T13:00:00.000Z');
  });
  const S = [
      312, 326, 341, 352, 349, 338, 322, 301, 276, 251, 243, 246, 258, 269, 281, 296, 318, 336, 330, 309, 291, 280, 284,
      298,
    ],
    t0 = Date.parse('2026-12-23T17:00:00Z'),
    grid = {
      next24: S.map((grams, i) => ({ at: new Date(t0 + i * 3600e3).toISOString(), grams, kind: 'forecast' })),
    } as unknown as Grid;
  it('waits for 9 PM, keeps the deadline, and never guesses', () => {
    const now = new Date(t0 + 20 * 60e3),
      eight = nextTime(now, 480),
      p = plan(grid, now, 3, eight);
    expect(p.why).toBe('wait');
    expect(p.start.toISOString()).toBe('2026-12-24T02:00:00.000Z');
    expect(Math.round(p.percent)).toBe(24);
    expect(p.end.getTime()).toBeLessThanOrEqual(eight.getTime());
    expect(plan(grid, now, 3, new Date(t0 + 3 * 3600e3)).why).toBe('too-tight');
    expect(plan(null, now, 3, null)).toMatchObject({ why: 'no-forecast', start: now });
    for (let l = 0.5; l <= 8; l += 0.5)
      for (let b = 1; b < 24; b++) {
        const by = new Date(t0 + b * 3600e3),
          q = plan(grid, now, l, by);
        if (q.why === 'wait') expect(q.end.getTime()).toBeLessThanOrEqual(by.getTime());
      }
  });
});
describe('the server', () => {
  let s: Awaited<ReturnType<typeof serve>>,
    base = '',
    site = '';
  beforeAll(async () => {
    site = mkdtempSync(join(tmpdir(), 'cs-site-'));
    mkdirSync(join(site, '_next'));
    writeFileSync(join(site, 'scan.html'), 'scan page');
    s = await serve(repo(), site);
    base = `http://127.0.0.1:${s.port}`;
  });
  afterAll(() => s.close());
  const ask = (path: string, o: RequestInit & { token?: string | null } = {}) =>
    fetch(base + path, {
      ...o,
      headers: {
        ...(o.token === null ? {} : { 'x-carbonsense-token': o.token ?? s.token }),
        ...(o.body ? { 'content-type': 'application/json' } : {}),
        ...(o.headers as object),
      },
    });
  it('needs its own token', async () => {
    expect((await ask('/api/local/hello', { token: null })).status).toBe(401);
    expect((await ask('/api/local/hello', { token: 'x' })).status).toBe(401);
    expect((await ask('/api/local/hello')).status).toBe(200);
  });
  it('turns away other websites and borrowed names', async () => {
    expect((await ask('/api/local/hello', { headers: { origin: 'https://evil.test' } })).status).toBe(403);
    const { request } = await import('node:http');
    const code = await new Promise((ok) =>
      request(
        {
          host: '127.0.0.1',
          port: s.port,
          path: '/api/local/hello',
          headers: { host: 'evil.test', 'x-carbonsense-token': s.token },
        },
        (r) => {
          r.resume();
          ok(r.statusCode);
        },
      ).end(),
    );
    expect(code).toBe(403);
  });
  it('needs a yes to this command and folder', async () => {
    const hello = (await (await ask('/api/local/hello')).json()) as { folder: string },
      go = (b: object) =>
        ask('/api/local/prove', {
          method: 'POST',
          body: JSON.stringify({ command: 'npm test', changes: FIX, folder: hello.folder, yes: true, ...b }),
        });
    expect((await go({ yes: false })).status).toBe(400);
    expect((await go({ folder: '/' })).status).toBe(400);
    expect((await go({ command: 'sudo ls' })).status).toBe(400);
    expect((await go({ changes: [] })).status).toBe(400);
  });
  it('serves its page and nothing outside it', async () => {
    expect(await (await ask('/scan', { token: null })).text()).toBe('scan page');
    for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/nope'])
      expect((await ask(p, { token: null })).status).toBeGreaterThanOrEqual(400);
  });
  it('reads the files worth scanning', async () => {
    const r = (await (await ask('/api/local/files')).json()) as { files: { path: string }[] };
    expect(r.files.map((f) => f.path)).toContain('lemonade/stand.py');
    expect(r.files.some((f) => f.path.endsWith('.md'))).toBe(false);
  });
  it('never puts an old fix into a file that has changed since the scan', async () => {
    const d = repo(),
      t = await serve(d, site),
      go = (path: string, b?: object) =>
        fetch(`http://127.0.0.1:${t.port}/api/local/${path}`, {
          method: b ? 'POST' : 'GET',
          headers: { 'x-carbonsense-token': t.token, 'content-type': 'application/json' },
          ...(b && { body: JSON.stringify(b) }),
        }),
      file = join(d, 'lemonade/recipes.py');
    await (await go('files')).json();
    expect((await go('branch', { yes: true, changes: FIX })).status).toBe(200);
    writeFileSync(file, `# a new first line\n${readFileSync(file, 'utf8')}`);
    git(d, 'commit', '-qam', 'later');
    const r = await go('branch', { yes: true, changes: FIX });
    expect([r.status, ((await r.json()) as { error: string }).error]).toEqual([
      400,
      'lemonade/recipes.py has changed since the scan. Scan again.',
    ]);
    await (await go('files')).json();
    expect((await go('branch', { yes: true, changes: FIX })).status).toBe(200);
    await t.close();
  });
});
describe('help', () => {
  it('only names the short command where it works', async () => {
    const say = vi.spyOn(process.stdout, 'write').mockReturnValue(true),
      was = process.env.CARBONSENSE_FROM;
    try {
      process.env.CARBONSENSE_FROM = 'npm';
      expect(await main(['--help'])).toBe(0);
      expect(await main(['once'])).toBe(2);
      const words = say.mock.calls.join('');
      expect(words).toContain('npm run helper -- once -- npm test');
      expect(words).not.toContain('npx');
    } finally {
      say.mockRestore();
      if (was === undefined) delete process.env.CARBONSENSE_FROM;
      else process.env.CARBONSENSE_FROM = was;
    }
  });
});
