import { PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { poses, reaches, RIDE, sightY, standing } from './shape';

const along = Array.from({ length: 220 }, (_, i) => i / 100 - 0.4);
for (const slim of [false, true])
  for (const word of [false, true])
    test(`${word ? 'a title' : 'a card'} gets up once and lies down once${slim ? ', on a phone' : ''}`, () => {
      const v = along.map((f) => standing(f, word, false, slim)),
        top = v.indexOf(1);
      expect(top).toBeGreaterThan(0);
      expect(v[0]).toBe(0);
      expect(v.at(-1)).toBe(0);
      const last = v.lastIndexOf(1);
      for (let i = 1; i < v.length; i++) {
        if (i <= top) expect(v[i]!).toBeGreaterThanOrEqual(v[i - 1]!);
        if (i > last) expect(v[i]!).toBeLessThanOrEqual(v[i - 1]!);
        // No step is big enough to see as a jump.
        expect(Math.abs(v[i]! - v[i - 1]!)).toBeLessThan(0.08);
      }
    });
test('while you read a stop, everything in it stands', () => {
  for (const f of [0.2, 0.4, 0.6, 0.8])
    for (const word of [false, true]) expect(standing(f, word, false, false)).toBe(1);
});
test('a title is down before a card is, so two titles never stand together', () => {
  expect(standing(1.17, true, false, false)).toBe(0);
  expect(standing(1.22, false, false, false)).toBe(0);
  expect(standing(1.22, false, true, false)).toBe(1);
});
test('sightY says the same as the real camera', () => {
  const H = 790,
    G = 790,
    cam = new PerspectiveCamera(RIDE.fov, 1440 / H, 8, 9000),
    { ride } = poses(H, G);
  cam.position.copy(ride.p);
  cam.quaternion.copy(ride.q);
  cam.updateMatrixWorld();
  for (const [s, h] of [
    [0, 0],
    [120, 300],
    [900, 40],
    [1500, 500],
  ] as const)
    expect(sightY(s, h, G, H)).toBeCloseTo(((1 - new Vector3(0, h, -s).project(cam).y) / 2) * H, 3);
});
test('something lies down before its top gets under the menu, and small things may stay longer', () => {
  const [G, H] = [790, 790],
    out = (h: number) => reaches(104, h * 0.6, h, G, H) / G;
  expect(sightY(out(480) * G + 288, 480, G, H)).toBeCloseTo(104, 0);
  expect(out(300)).toBeGreaterThan(out(480));
  expect(standing(out(480), false, false, false, out(480))).toBe(1);
  expect(standing(out(480) + 0.24, false, false, false, out(480))).toBe(0);
});
