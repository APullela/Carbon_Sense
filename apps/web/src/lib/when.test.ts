import type { Run } from '@cs/repeats';
import { expect, it } from 'vitest';
import { hourWords, when } from './when';
// Local time on purpose: the picture uses the clock of whoever looks.
const run = (id: number, day: number, hour: number): Run => ({
    id,
    flow: 1,
    name: 'Tests',
    event: 'push',
    path: 'x',
    end: 'success',
    tree: 'a',
    at: new Date(2026, 11, day, hour, 30).toISOString(),
    secs: 60,
    url: '',
  }),
  found = (checks: Run[], hot: number[] = []) => ({
    checks,
    repeats: checks.filter((c) => hot.includes(c.id)).map((c) => ({ run: c, first: checks[0]! })),
  });
it('gives a few days a row each, also the empty ones between', () => {
  const w = when(found([run(1, 1, 9), run(2, 1, 9), run(3, 3, 23)], [2]))!;
  expect(w.dates).toBe(true);
  expect(w.rows.map((r) => [r.name, r.runs])).toEqual([
    ['Dec 1', 2],
    ['Dec 2', 0],
    ['Dec 3', 1],
  ]);
  expect(w.rows[0]!.hours[9]).toEqual({ runs: 2, repeats: 1 });
  expect(w.rows[2]!.hours[23]).toEqual({ runs: 1, repeats: 0 });
  expect([w.most, w.at]).toEqual([2, [0, 9]]);
});
it('puts a longer time together by weekday, Monday first', () => {
  // December 7 and 14, 2026 are Mondays, and the 20th is a Sunday.
  const w = when(found([run(1, 7, 10), run(2, 14, 10), run(3, 20, 0)], [2]))!;
  expect(w.dates).toBe(false);
  expect(w.rows.map((r) => r.runs)).toEqual([2, 0, 0, 0, 0, 0, 1]);
  expect(w.rows[0]).toMatchObject({ name: 'Mon', long: 'Mondays' });
  expect(w.rows[0]!.hours[10]).toEqual({ runs: 2, repeats: 1 });
});
it('loses no run, and has nothing to say about none', () => {
  const checks = Array.from({ length: 200 }, (_, i) => run(i, 1 + (i % 28), (i * 7) % 24)),
    w = when(found(checks))!;
  expect(w.rows.flatMap((r) => r.hours).reduce((s, h) => s + h.runs, 0)).toBe(200);
  expect(when(found([]))).toBeNull();
});
it('says the hours like people do', () => {
  expect([0, 11, 12, 23].map(hourWords)).toEqual([
    '12 AM to 1 AM',
    '11 AM to 12 PM',
    '12 PM to 1 PM',
    '11 PM to 12 AM',
  ]);
});
