import { expect, test } from 'vitest';
import { fit, pileUp } from './stand';

const free = (s: { x: number; y: number }[], r: number) =>
  s.every((a, i) => s.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 2 * r - 1e-3));

test('no dot covers another one, and each keeps its place on the line', () => {
  const at = [0, 0, 0, 0.001, 0.02, 0.021, 0.3, 0.31, 1],
    s = pileUp(at, 500, 8);
  expect(free(s, 8)).toBe(true);
  s.forEach((d, i) => expect(d.x).toBeCloseTo(8 + at[i]! * 484));
  expect(s[0]!.y).toBe(8);
  expect(s.at(-1)).toEqual({ x: 492, y: 8 });
});
test('dots at the very same place stand on top of each other', () => {
  expect(pileUp([0.5, 0.5, 0.5], 100, 5).map((s) => s.y)).toEqual([5, 15, 25]);
});
test('when they would reach the ceiling, they get smaller', () => {
  const many = Array.from({ length: 20 }, () => 0),
    { r, spots } = fit(many, 400, 200, 11);
  expect(r).toBe(5);
  expect(Math.max(...spots.map((s) => s.y + r))).toBeLessThanOrEqual(200);
  expect(free(spots, r)).toBe(true);
  expect(fit([], 400, 200, 11).spots).toEqual([]);
});
