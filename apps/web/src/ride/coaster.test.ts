import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import type { Grid } from '@cs/grid';
import { buildCoaster } from './coaster';

// Made-up hours for the test only: a day with one dirty hill and one clean valley.
const next24 = Array.from({ length: 24 }, (_, i) => ({
    at: new Date(Date.UTC(2026, 11, 23, i)).toISOString(),
    grams: 400 + Math.round(20 * Math.sin((i / 24) * Math.PI * 2)),
  })),
  grid = { next24 } as unknown as Grid,
  total = 14000,
  t = buildCoaster(grid, 1440, 900, 900, total, { start: 15, length: 3 });

test('the train is a plain answer to where you have scrolled: always forward, and never a jump', () => {
  let was = t.far(0),
    most = 0;
  for (let y = 10; y <= total; y += 10) {
    const d = t.far(y);
    expect(d).toBeGreaterThanOrEqual(was);
    most = Math.max(most, d - was);
    was = d;
  }
  // Ten dots of scrolling never move it more than one car's length, not even inside a double loop.
  expect(most).toBeLessThan(50);
  expect(was).toBeGreaterThan(t.length * 0.98);
});

test('the train never runs out of the picture ahead of you or behind you', () => {
  const s = { p: new Vector3(), t: new Vector3(), u: new Vector3() };
  for (let y = 700; y <= total - 700; y += 50) expect(Math.abs(t.at(t.far(y), s).p.z - y)).toBeLessThan(0.55 * 900);
});
