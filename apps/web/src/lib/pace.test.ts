import type { Run } from '@cs/repeats';
import { expect, test } from 'vitest';
import { pace, roughly } from './pace';
const run = (day: number, secs = 600) => ({ at: new Date(Date.UTC(2026, 11, 1 + day)).toISOString(), secs }) as Run,
  found = (days: number[]) => ({
    checks: days.map((d) => run(d)),
    repeats: days.map((d) => ({ run: run(d), first: run(d) })),
  });
test('ten days with ten minutes of repeats each day make five hours a month', () => {
  const p = pace(found([0, 1, 2, 3, 4, 5, 6, 7, 8, 10]))!;
  expect(p.days).toBe(10);
  expect(p.runs).toBe(30);
  expect(p.secs).toBe(5 * 3600);
});
test('one busy day, or a handful of repeats, says nothing about a month', () => {
  expect(pace(found([0, 0, 0, 0, 0, 0]))).toBeNull();
  expect(pace(found([0, 5, 9]))).toBeNull();
  expect(pace({ checks: [], repeats: [] })).toBeNull();
});
test('a month is told in round words', () => {
  expect([100, 400, 1700, 3500, 4000, 5 * 3600 + 900, 4e6].map(roughly)).toEqual([
    'less than 5 minutes',
    'about 10 minutes',
    'about 30 minutes',
    'about an hour',
    'about an hour',
    'about 5 hours',
    'about 1,111 hours',
  ]);
});
