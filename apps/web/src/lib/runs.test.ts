import { repeats } from '@cs/repeats';
import { expect, test, vi } from 'vitest';
import { gateStopped, readRuns } from './runs';
const steps = (...list: [string, string][]) => list.map(([name, conclusion]) => ({ name, conclusion }));
test('a job counts as stopped when everything after the gate was skipped', () => {
  // As GitHub answered for one of our own runs.
  expect(
    gateStopped(
      steps(
        ['Set up job', 'success'],
        ['Run actions/checkout@v6', 'success'],
        ['Run ./gate', 'success'],
        ['Run npm ci', 'skipped'],
        ['Run npm run unit', 'skipped'],
        ['Post Run actions/checkout@v6', 'success'],
        ['Complete job', 'success'],
      ),
    ),
  ).toBe(true);
});
test('a step that only runs when something fails doesn’t make it stopped', () => {
  expect(
    gateStopped(
      steps(
        ['Run actions/checkout@v6', 'success'],
        ['Run APullela/Carbon_Sense/gate@main', 'success'],
        ['Run npm test', 'success'],
        ['Upload pictures of the failure', 'skipped'],
        ['Complete job', 'success'],
      ),
    ),
  ).toBe(false);
});
test('no gate, nothing after it, or no answer: not stopped', () => {
  expect(gateStopped(steps(['Run npm test', 'success'], ['Tell everybody', 'skipped']))).toBe(false);
  expect(gateStopped(steps(['Run ./gate', 'success'], ['Complete job', 'success']))).toBe(false);
  expect(gateStopped(undefined)).toBe(false);
});
test('a run that comes on two pages is read once, and isn’t its own repeat', async () => {
  const run = (id: number) => ({
      id,
      workflow_id: 1,
      name: 'Test',
      path: '.github/workflows/test.yml',
      event: 'push',
      conclusion: 'success',
      head_commit: { tree_id: `tree ${id}` },
      created_at: new Date(1.7e12 + id * 60e3).toISOString(),
      html_url: '',
    }),
    list = Array.from({ length: 150 }, (_, i) => run(1000 - i));
  // Two new runs end between the first page and the second.
  vi.stubGlobal('fetch', async (url: string) => {
    const from = url.endsWith('page=1') ? 0 : 98;
    return Response.json({ total_count: 152, workflow_runs: list.slice(from, from + 100) });
  });
  const { runs } = await readRuns('a/b', 5, new AbortController().signal, () => {});
  vi.unstubAllGlobals();
  expect(runs).toHaveLength(150);
  expect(repeats(runs).repeats).toHaveLength(0);
});
test('after the first page the others are asked for together, and only those that exist', async () => {
  const asked: number[] = [],
    list = (from: number, n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: from + i,
        workflow_id: 1,
        path: '.github/workflows/test.yml',
        event: 'push',
        conclusion: 'success',
        head_commit: { tree_id: `t${from + i}` },
        created_at: new Date(1.7e12).toISOString(),
      }));
  let open = 0,
    most = 0,
    bad = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    const p = Number(/&page=(\d+)$/.exec(url)![1]);
    asked.push(p);
    most = Math.max(most, ++open);
    await new Promise((r) => setTimeout(r, 5));
    open--;
    if (p === bad) return new Response('', { status: 500 });
    return Response.json({ total_count: 330, workflow_runs: list(p * 1000, p < 4 ? 100 : 30) });
  });
  const read = async () => (await readRuns('a/b', 5, new AbortController().signal, () => {})).runs.length;
  expect(await read()).toBe(330);
  expect(asked).toEqual([1, 2, 3, 4]);
  expect(most).toBe(3);
  // One page is missing: what came before it still counts.
  bad = 3;
  expect(await readRuns('a/b', 5, new AbortController().signal, () => {})).toMatchObject({
    cut: true,
    runs: { length: 200 },
  });
  // Without the first one there is nothing to show.
  bad = 1;
  await expect(read()).rejects.toThrow('500');
  vi.unstubAllGlobals();
});
