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
