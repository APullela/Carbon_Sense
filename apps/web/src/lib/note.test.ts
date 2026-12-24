import type { Run } from '@cs/repeats';
import { expect, test } from 'vitest';
import { note } from './note';
const run = (id: number, name = 'Tests') =>
    ({ id, name, at: `2026-12-0${id}T12:00:00Z`, url: `https://github.com/a/b/actions/runs/${id}` }) as Run,
  of = (...names: (string | undefined)[]) => ({
    repo: 'a/b',
    checks: Array.from({ length: 20 }, (_, i) => run((i % 9) + 1)),
    repeats: names.map((n, i) => ({ run: run(i + 2, n), first: run(i + 1, n) })),
  });
test('the note has the count, the newest three with both links, and what could be wrong', () => {
  const t = note(of(undefined, undefined, undefined, undefined), '20%', '30 min');
  expect(t).toContain('4 of the newest 20 code checks of a/b');
  expect(t.match(/^- /gm)).toHaveLength(3);
  expect(t).toContain(
    '- `Tests` on December 5: [this run](https://github.com/a/b/actions/runs/5), after [this one](https://github.com/a/b/actions/runs/4) had passed',
  );
  expect(t).not.toContain('runs/1)');
  expect(t).toContain('What could be wrong');
});
test('a strange name can’t call anybody or add lines', () => {
  const t = note(of('`@everyone`\n- [x](http://bad)'), '5%', '1 min');
  expect(t).toContain('- `@everyone - [x](http://bad)` on');
  expect(t.match(/^- /gm)).toHaveLength(1);
});
