import { expect, test } from 'vitest';
import { dayIn, jobOf, many, wereRepeats } from './count';
test('one is one, and more are more', () => {
  expect([many(1, 'run'), many(0, 'run'), many(7, 'run')]).toEqual(['1 run', '0 runs', '7 runs']);
  expect([wereRepeats(1), wereRepeats(2)]).toEqual(['checks was a repeat', 'checks were repeats']);
});
test('a job has the right little word', () => {
  expect([0.5, 1, 3, 8, 8.5, 11, 12].map(jobOf).join(', ')).toBe(
    'a half-hour job, a 1-hour job, a 3-hour job, an 8-hour job, an 8.5-hour job, an 11-hour job, a 12-hour job',
  );
});
test('a day in another year says its year', () => {
  const now = new Date('2027-01-10T12:00:00');
  expect(dayIn('2026-12-20T12:00:00', now)).toBe('December 20, 2026');
  expect(dayIn('2027-01-02T12:00:00', now)).toBe('January 2');
});
