import { expect, test } from 'vitest';
import { bonds, buckyball, FORMS, spots, type Stretch } from './forms';
import { unit } from './shape';
test('the buckyball is the real one: 60 atoms, 90 bonds, three for each atom', () => {
  const a = buckyball(),
    b = bonds(a);
  expect(a).toHaveLength(60);
  expect(b).toHaveLength(90);
  for (const x of a) expect(b.filter((p) => p.includes(x))).toHaveLength(3);
});

const zone = (gap: Stretch['gap'], y0 = 0): Stretch => ({ side: 1, y0, top: y0 + 600, gap });
// The bare road between two cards, measured on the real page at these two sizes.
const ROADS: [number, number, [number, number][]][] = [
  [
    390,
    844,
    [
      [768, 1729],
      [3043, 3808],
      [4994, 5495],
      [7449, 7983],
      [9372, 10137],
      [10973, 11424],
      [12710, 13475],
    ],
  ],
  [
    320,
    568,
    [
      [506, 1294],
      [2410, 3038],
      [4237, 4864],
      [6893, 7520],
      [8732, 9359],
      [10591, 11218],
      [12451, 13078],
    ],
  ],
];
test.each(ROADS)('all seven stand on bare road on a phone %i wide', (W, H, road) => {
  const at = spots(
    road.map(([a, b]) => zone({ a, b })),
    W,
    unit(W, H),
  );
  expect(at.map((f) => f.n)).toEqual(FORMS.map((_, n) => n));
  at.forEach((f, n) => {
    expect(f.y).toBeGreaterThan(road[n]![0]);
    expect(f.y).toBeLessThan(road[n]![1]);
  });
});
test('a phone leaves one out when there is no room, and a big screen has seven', () => {
  expect(spots([zone(null), zone({ a: 0, b: 60 })], 390, unit(390, 844))).toEqual([]);
  const wide = Array.from({ length: 8 }, (_, i) => zone(null, i * 2000));
  expect(spots(wide, 1440, unit(1440, 900))).toHaveLength(7);
});
