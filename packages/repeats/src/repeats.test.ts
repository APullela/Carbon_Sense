import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { decide, jobRan } from '../../../gate/gate.mjs';
import { projectOf, wordOf, repeats, toRun, type Raw, type Run } from './index.ts';
let n = 0;
const run = (o: Partial<Run>): Run => ({
  id: ++n,
  flow: 1,
  name: 'Tests',
  path: '.github/workflows/test.yml',
  event: 'push',
  end: 'success',
  tree: 'a',
  at: new Date(Date.UTC(2026, 11, 1, n)).toISOString(),
  secs: 60,
  url: '',
  ...o,
});
describe('what counts as a repeat', () => {
  it('is the same check on the same files after it passed', () => {
    const x = repeats([run({ event: 'pull_request' }), run({}), run({ tree: 'b' }), run({ event: 'merge_group' })]);
    expect(x.checks).toHaveLength(4);
    expect(x.repeats.map((r) => [r.run.event, r.first.event])).toEqual([
      ['push', 'pull_request'],
      ['merge_group', 'pull_request'],
    ]);
  });
  it('is not: another check, a check that failed before, a pull request, or a check that was stopped', () => {
    for (const two of [
      [run({}), run({ flow: 2 })],
      [run({ end: 'failure' }), run({})],
      [run({}), run({ event: 'pull_request' })],
      [run({}), run({ end: 'cancelled' })],
      [run({ tree: '' }), run({ tree: '' })],
    ])
      expect(repeats(two).repeats).toHaveLength(0);
  });
  it('is not: a check that started before the first one had ended, or when nobody knows its end', () => {
    const at = (m: number) => new Date(Date.UTC(2026, 11, 2, 0, m)).toISOString();
    expect(repeats([run({ at: at(0), secs: 600 }), run({ at: at(9) })]).repeats).toHaveLength(0);
    expect(repeats([run({ at: at(0), secs: 600 }), run({ at: at(10) })]).repeats).toHaveLength(1);
    expect(repeats([run({ at: at(0), secs: 0 }), run({ at: at(50) })]).repeats).toHaveLength(0);
    // Somebody ran the first one again, so it ended much later than it was made.
    expect(repeats([run({ at: at(0), secs: 60, done: at(30) }), run({ at: at(20) })]).repeats).toHaveLength(0);
    // The second pass was over before the first, so the third is a repeat of the second.
    const [a, b, c] = [run({ at: at(0), secs: 3000 }), run({ at: at(1) }), run({ at: at(5) })];
    expect(repeats([a, b, c]).repeats.map((x) => [x.run.id, x.first.id])).toEqual([[c.id, b.id]]);
  });
  it('leaves out jobs that send things, and timers that never look at code', () => {
    expect(repeats([run({ name: 'Deploy' }), run({ name: 'Deploy' })]).checks).toHaveLength(0);
    expect(repeats([run({ event: 'schedule' }), run({ event: 'schedule' })]).checks).toHaveLength(0);
  });
  it('does not mind the order they come in', () => {
    const a = [run({}), run({}), run({ tree: 'b' }), run({})];
    expect(repeats([...a].reverse()).repeats.map((r) => r.run.id)).toEqual(repeats(a).repeats.map((r) => r.run.id));
  });
  it('ignores times that can’t be right', () => {
    const raw = (end: string): Raw => ({
      id: 1,
      workflow_id: 1,
      event: 'push',
      conclusion: 'success',
      created_at: '2026-12-01T00:00:00Z',
      run_started_at: '2026-12-01T00:00:00Z',
      updated_at: end,
      html_url: '',
    });
    expect(toRun(raw('2026-12-01T00:02:00Z')).secs).toBe(120);
    expect(toRun(raw('2026-12-09T00:02:00Z')).secs).toBe(0);
  });
});
describe('reading a project’s name', () => {
  it.each([
    ['vitejs/vite', 'vitejs/vite'],
    [' https://github.com/vitejs/vite/actions?x=1 ', 'vitejs/vite'],
    ['github.com/vitejs/vite.git', 'vitejs/vite'],
    ['git@github.com:vitejs/vite.git', 'vitejs/vite'],
    ['ssh://git@github.com/vitejs/vite.git', 'vitejs/vite'],
    ['git@example.com:vitejs/vite.git', null],
    ['vite', null],
    ['a/..', null],
    ['https://example.com/a/b', null],
    ['', null],
    ['git clone https://github.com/vitejs/vite.git', 'vitejs/vite'],
    ['gh repo clone vitejs/vite', 'vitejs/vite'],
    ['vitejs / vite', 'vitejs/vite'],
    ['"vitejs/vite"', 'vitejs/vite'],
    ['@vitejs/vite', 'vitejs/vite'],
    ['<https://github.com/vitejs/vite>', 'vitejs/vite'],
    ['vitejs\\vite', 'vitejs/vite'],
    ['vitejs／vite', 'vitejs/vite'],
    ['https://github.dev/vitejs/vite', 'vitejs/vite'],
    ['https://raw.githubusercontent.com/vitejs/vite/main/README.md', 'vitejs/vite'],
    ['https://vitejs.github.io/vite/', 'vitejs/vite'],
    ['https://github.com/orgs/vitejs/repositories', null],
    ['https://gitlab.com/a/b', null],
  ])('%s', (a, b) => expect(projectOf(a)).toBe(b));
  it.each([
    ['vite', { word: 'vite', who: false }],
    [' three.js ', { word: 'three.js', who: false }],
    ['https://github.com/vitejs', { word: 'vitejs', who: true }],
    ['https://github.com/orgs/vitejs/repositories', { word: 'vitejs', who: true }],
    ['github.com/vitejs?tab=repositories', { word: 'vitejs', who: true }],
    ['vitejs/vite', null],
    // Never sent anywhere.
    ['somebody@example.com', null],
    ['not a project', null],
    ['<script>', null],
    ['https://github.com/search?q=x', null],
    ['..', null],
    ['', null],
  ])('half a name: %s', (a, b) => expect(wordOf(a)).toEqual(b));
});

const NOW = Date.parse('2026-12-20T12:00:00Z'),
  ago = (d: number) => new Date(NOW - d * 864e5).toISOString(),
  ran = (id: number, days: number, tree = 'T', event = 'push') => ({
    id,
    event,
    head_commit: { tree_id: tree },
    created_at: ago(days),
    run_started_at: ago(days),
    html_url: `https://github.com/x/${id}`,
  }),
  env = {
    GITHUB_REPOSITORY: 'x/y',
    GITHUB_RUN_ID: '9',
    GITHUB_JOB: 'test',
    GITHUB_EVENT_NAME: 'push',
    GITHUB_RUN_ATTEMPT: '1',
  },
  ask = (
    runs: object[],
    o: object = {},
    jobs: object[] | ((id: number) => object[]) = [{ name: 'test', conclusion: 'success' }],
  ) =>
    decide({
      get: async (p: string) =>
        p.includes('/jobs')
          ? { jobs: typeof jobs === 'function' ? jobs(Number(/runs\/(\d+)/.exec(p)![1])) : jobs }
          : p.includes('/workflows/')
            ? { workflow_runs: runs.slice(0, 100) }
            : { id: 9, workflow_id: 5 },
      tree: 'T',
      env,
      freshDays: 7,
      job: '',
      now: NOW,
      ...o,
    });
describe('the gate', () => {
  it('skips only when the same job passed on the same files not long ago', async () => {
    expect(await ask([ran(1, 2)])).toMatchObject({ needed: false, url: 'https://github.com/x/1' });
    expect(await ask([])).toMatchObject({ needed: true });
    expect(await ask([ran(1, 2, 'other')])).toMatchObject({ needed: true });
    expect(await ask([ran(9, 0)])).toMatchObject({ needed: true });
    expect(await ask([ran(1, 8)])).toMatchObject({ needed: true });
    expect(await ask([ran(1, 2)], {}, [{ name: 'test', conclusion: 'skipped' }])).toMatchObject({ needed: true });
    expect(await ask([ran(1, 2)], {}, [{ name: 'other', conclusion: 'success' }])).toMatchObject({ needed: true });
  });
  it('runs when a person asks for it', async () => {
    expect(await ask([ran(1, 2)], { env: { ...env, GITHUB_RUN_ATTEMPT: '2' } })).toMatchObject({ needed: true });
    expect(await ask([ran(1, 2)], { env: { ...env, GITHUB_EVENT_NAME: 'workflow_dispatch' } })).toMatchObject({
      needed: true,
    });
  });
  it('can’t be kept closed by its own skipped runs', async () => {
    // It really ran `real` days ago. Every other run was skipped, which GitHub also calls a success.
    const daily = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => ran(100 + d, d)),
      jobs = (real: number) => (id: number) => [
        {
          name: 'test',
          conclusion: 'success',
          steps: [{ conclusion: 'success' }, { conclusion: id === 100 + real ? 'success' : 'skipped' }],
        },
      ];
    expect(await ask(daily, {}, jobs(4))).toMatchObject({ needed: false, url: 'https://github.com/x/104' });
    expect(await ask(daily, {}, jobs(9))).toMatchObject({ needed: true });
  });
  it('knows a job by its name, also with versions behind it', () => {
    const ok = (name: string, conclusion = 'success') => ({ name, conclusion });
    expect(jobRan([ok('test (20)'), ok('test (22)')], 'test')).toBe(true);
    expect(jobRan([ok('test (20)'), ok('test (22)', 'failure')], 'test')).toBe(false);
    expect(jobRan([ok('tests')], 'test')).toBe(false);
    expect(jobRan([ok('Unit tests')], 'test', 'Unit tests')).toBe(true);
  });
  it('runs the check when GitHub doesn’t answer', () => {
    const d = mkdtempSync(join(tmpdir(), 'cs-gate-')),
      out = join(d, 'out');
    writeFileSync(out, '');
    const said = execFileSync('node', [fileURLToPath(new URL('../../../gate/gate.mjs', import.meta.url))], {
      env: {
        ...process.env,
        ...env,
        GITHUB_API_URL: 'http://127.0.0.1:9',
        'INPUT_FRESH-DAYS': '7',
        GITHUB_OUTPUT: out,
        GITHUB_STEP_SUMMARY: '',
      },
      encoding: 'utf8',
    });
    expect(said).toContain('Running the check.');
    expect(readFileSync(out, 'utf8')).toContain('needed=true');
  });
});
