import { expect, test } from 'vitest';
import { LOUDEST, ONE_IN, ONE_IN_WITHOUT, SMALL } from './repeats';
// These numbers are also written by hand in the README and docs/problem.md. If one changes, change them there too.
test('the count, and the count without the project that weighs the most', () => {
  expect(ONE_IN).toBe(13);
  expect(LOUDEST.repeats).toBe(424);
  expect(ONE_IN_WITHOUT).toBe(21);
  // The words on Learn and in the README say 1 in 7.
  expect(SMALL.oneIn).toBe(7);
});
