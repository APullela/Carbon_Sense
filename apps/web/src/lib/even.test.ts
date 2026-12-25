import { expect, test } from 'vitest';
import { EDGE, spread } from './even';
test('every light has a place, and the tile never gets larger than its room', () => {
  for (const n of [1, 2, 7, 41, 88, 185, 499])
    for (const [w, h] of [
      [1296, 330],
      [340, 260],
      [100, 900],
    ] as const) {
      const { cols, rows, gap } = spread(n, w, h, 62);
      expect(cols * rows).toBeGreaterThanOrEqual(n);
      expect(cols * (rows - 1)).toBeLessThan(Math.max(1, n));
      expect((cols - 1 + 2 * EDGE) * gap).toBeLessThanOrEqual(w + 1e-3);
      expect((rows - 1 + 2 * EDGE) * gap).toBeLessThanOrEqual(h + 1e-3);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThanOrEqual(62);
    }
});
