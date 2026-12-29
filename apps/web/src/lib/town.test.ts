import { expect, test } from 'vitest';
import { CROWD, homeAt, MOST, reach, STEPS } from './town';
test('the slider goes up, and stops at each of the three examples', () => {
  expect([...STEPS].sort((a, b) => a - b)).toEqual([...STEPS]);
  for (const [, n] of CROWD) expect(STEPS).toContain(n);
  expect(STEPS.at(-1)).toBe(MOST);
});
test('no two homes stand on each other, and all of them are inside the reach', () => {
  const at = Array.from({ length: 600 }, (_, i) => homeAt(i));
  let near = Infinity;
  at.forEach(([x, y], i) => {
    expect(Math.hypot(x, y)).toBeLessThanOrEqual(reach(i + 1));
    for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(x - at[j]![0], y - at[j]![1]));
  });
  expect(near).toBeGreaterThan(0.75);
});
