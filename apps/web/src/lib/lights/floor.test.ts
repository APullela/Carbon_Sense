import { expect, test } from 'vitest';
import { lay, LOOK, sight, stand, under } from './floor';
const vh = 900,
  vw = 1440,
  stops = [0, 2000, 5000].map((top, i) => ({ scene: i, top, end: top, stay: i === 1 ? 1080 : 225 })),
  up = lay(stops, vw, vh),
  full = (LOOK.tilt * Math.PI) / 180;
test('every section is flat while you read it', () => {
  for (const s of stops)
    for (const y of [s.top, s.end + s.stay / 2]) expect(stand(stops, up, y)).toMatchObject({ tilt: 0, high: 1 });
});
test('on the way the floor stays tilted for more than half of it, and the camera only goes on', () => {
  let leaning = 0,
    last = Infinity;
  for (let i = 0; i <= 100; i++) {
    const p = stand(stops, up, 225 + (1775 * i) / 100);
    if (p.tilt > full * 0.99) leaning++;
    expect(p.at).toBeLessThanOrEqual(last);
    last = p.at;
  }
  expect(leaning).toBeGreaterThan(50);
});
test('each section lies below the one before, with floor between them', () => {
  for (let i = 1; i < up.length; i++) expect(up[i - 1]! - up[i]!).toBeGreaterThan(vh * (1 + LOOK.gap) - 1);
});
test('a place on the floor and the spot where you see it belong together', () => {
  const pose = { tilt: full, high: LOOK.high };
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
  const pose = { tilt: full, high: LOOK.high };
  expect(sight(pose, 100, 0, 700, vh).far).toBeLessThan(sight(pose, 100, 0, 0, vh).far * 0.85);
});
