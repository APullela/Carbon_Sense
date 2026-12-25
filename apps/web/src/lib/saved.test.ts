import { repeats, type Run } from '@cs/repeats';
import { expect, test } from 'vitest';
import { pack, saved, unpack } from './saved';
const run = (id: number, event: string, tree: string): Run => ({
  id,
  flow: 7,
  name: 'Tests',
  path: '.github/workflows/test.yml',
  event,
  end: id === 3 ? null : 'success',
  tree,
  at: `2026-12-01T10:0${id}:00.000Z`,
  secs: 60 + id,
  url: `https://github.com/a/b/actions/runs/${id}`,
});
test('what is packed comes out the same', () => {
  const runs = [run(1, 'pull_request', 'aaaaaaaa'), run(2, 'push', 'aaaaaaaa'), run(3, 'push', 'bbbbbbbb')];
  expect(unpack('a/b', pack(runs, 3, []))).toEqual(runs);
});
test('the projects we suggest have an answer without the internet, and others have none', async () => {
  for (const p of ['twbs/bootstrap', 'freeCodeCamp/freeCodeCamp', 'microsoft/VSCode']) {
    const s = (await saved(p))!;
    expect(repeats(s.runs).repeats.length).toBeGreaterThan(0);
    expect(s.on).toMatch(/^2026-/);
  }
  const own = (await saved('APullela/Carbon_Sense'))!;
  expect(own.stopped.size).toBeGreaterThan(0);
  expect(await saved('a/b')).toBeNull();
  // The old name of a project that moved finds the same answer.
  expect((await saved('Facebook/React'))!.runs).toEqual((await saved('react/react'))!.runs);
});
