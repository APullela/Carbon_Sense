import { expect, test } from 'vitest';
import { ONE_IN } from '@/content/repeats';
import { isLit } from './lit';
test('the land lights one cell in as many as the study found repeats', () => {
  let n = 0;
  const W = 120;
  for (let i = -W / 2; i < W / 2; i++) for (let j = -W / 2; j < W / 2; j++) if (isLit(i, j)) n++;
  // If the count in data/repeats.json ever changes, the pattern has to change too.
  expect((W * W) / n).toBeCloseTo(ONE_IN, 1);
});
test('no two lit cells touch', () => {
  for (let j = -8; j < 8; j++)
    for (let i = -8; i < 8; i++)
      if (isLit(i, j)) {
        expect(isLit(i + 1, j)).toBe(false);
        for (const d of j & 1 ? [0, 1] : [-1, 0]) expect(isLit(i + d, j + 1)).toBe(false);
      }
});
