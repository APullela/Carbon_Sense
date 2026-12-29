import { expect, test } from 'vitest';
import { FRESH, LENGTHS, PLAN, readMeeting, STEPS, where } from './meeting';

test('the steps of a meeting fill its whole time', () => {
  for (const n of LENGTHS) {
    expect(PLAN[n]).toHaveLength(STEPS.length);
    expect(PLAN[n].reduce((a, b) => a + b, 0)).toBe(n);
  }
});
test('the clock knows its step', () => {
  expect(where(30, 0)).toMatchObject({ step: 0, done: 0, left: 180 });
  expect(where(30, 3 * 60_000)).toMatchObject({ step: 1, left: 360 });
  expect(where(30, 6 * 60_000)).toMatchObject({ step: 1, done: 0.5, left: 180 });
  expect(where(30, 30 * 60_000)).toMatchObject({ step: 5, left: 0 });
  // Going to the end of a step lands on the next one.
  let at = 0;
  for (let i = 0; i < 5; i++) {
    expect(where(45, at).step).toBe(i);
    at = where(45, at).ends;
  }
  expect(where(45, at).step).toBe(5);
});
test('a remembered meeting goes on, and nonsense or an old one doesn’t', () => {
  const now = 1_800_000_000_000,
    m = { length: 60, from: now - 60_000, ran: 5000 };
  expect(readMeeting(JSON.stringify(m), now)).toEqual(m);
  expect(readMeeting(JSON.stringify({ ...m, from: now - 86_400_000 }), now)).toEqual({ length: 60, from: 0, ran: 0 });
  for (const x of [null, '', '{', '7', '{"length":31,"from":0,"ran":0}', '{"length":30,"from":0,"ran":-1}'])
    expect(readMeeting(x, now)).toEqual(FRESH);
});
