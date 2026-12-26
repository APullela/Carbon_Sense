import { expect, test } from 'vitest';
import { sight, under } from './floor';
const vh = 900,
  pose = { tilt: 1, high: 1.4 };
test('a place on the floor and the spot where you see it belong together', () => {
  for (const [x, y] of [
    [0, 0],
    [300, -250],
    [-500, 400],
  ] as const) {
    const s = sight(pose, x, y, 0, vh),
      f = under(pose, s.x, s.y, vh);
    expect(f.x).toBeCloseTo(x, 3);
    expect(f.y).toBeCloseTo(y, 3);
  }
});
test('a light high above the floor is seen nearer and larger than one on it', () => {
  expect(sight(pose, 100, 0, 700, vh).far).toBeLessThan(sight(pose, 100, 0, 0, vh).far * 0.85);
});
