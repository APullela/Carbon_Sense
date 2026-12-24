import { expect, test } from 'vitest';
import { oneLine } from './build';
const size = 100,
  l = (ch: string, x: number, y: number, w: number) => ({ ch, x, y, w });
test('a title on two lines becomes one line, in order, with a space and without letters on top of each other', () => {
  const letters = [l('a', 50, 100, 40), l('b', 90, 100, 60), l('c', 50, 200, 30), l('d', 80, 200, 50)],
    { at, w } = oneLine({ size, letters, x0: 50, x1: 150, base: 200, top: 20 });
  for (let i = 1; i < at.length; i++) expect(at[i]!).toBeGreaterThanOrEqual(at[i - 1]! + letters[i - 1]!.w);
  expect(at[2]! - (at[1]! + 60)).toBeCloseTo(27);
  // The middle of the line is 0.
  expect(at[0]! + at[3]! + 50).toBeCloseTo(0);
  expect(w).toBeCloseTo(207);
});
