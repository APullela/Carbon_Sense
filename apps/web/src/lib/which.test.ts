import type { Run } from '@cs/repeats';
import { expect, it } from 'vitest';
import { which } from './which';
const run = (id: number, flow: number, name: string, event = 'push'): Run => ({
  id,
  flow,
  name,
  event,
  path: `.github/workflows/${flow}.yml@main`,
  end: 'success',
  tree: 'a',
  at: '2026-12-29T10:00:00Z',
  secs: 60,
  url: '',
});
it('counts the repeats of each check, in the order they ran', () => {
  const checks = [run(1, 7, 'Old name'), run(2, 8, 'Lint'), run(3, 7, 'Tests'), run(4, 7, 'Tests', 'merge_group')],
    of = (id: number) => ({ run: checks.find((c) => c.id === id)!, first: checks[0]! }),
    w = which({ checks, repeats: [of(3)] });
  expect(w.all).toEqual([
    { name: 'Tests', path: '.github/workflows/7.yml', runs: [false, true, false], repeats: 1 },
    { name: 'Lint', path: '.github/workflows/8.yml', runs: [false], repeats: 0 },
  ]);
  expect(w.most).toEqual({ event: 'push', n: 1 });
});
it('has no reason to name when nothing was a repeat', () => {
  expect(which({ checks: [run(1, 7, 'Tests')], repeats: [] }).most).toBeUndefined();
});
