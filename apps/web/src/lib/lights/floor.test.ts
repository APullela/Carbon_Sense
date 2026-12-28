import { expect, test } from 'vitest';
import { eyeAt, past, sight, tipped, under } from './floor';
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
test('the section you read is flat, and what you have passed tilts back more and more, but only a little', () => {
  for (const by of [-2000, -1, 0, 50]) expect(past(by, vh)).toBe(0);
  let last = 0;
  for (let by = 60; by <= 900; by += 60) {
    expect(past(by, vh)).toBeGreaterThan(last);
    last = past(by, vh);
  }
  expect(last).toBeLessThan(0.63);
  expect(past(5000, vh)).toBeCloseTo(last, 9);
});
test('lights tilt exactly as CSS tilts the words', () => {
  for (const turn of [0.1, 0.35, 0.62])
    for (const [x, up] of [
      [0, 300],
      [-600, 80],
      [500, 850],
    ] as const) {
      // perspective(e) rotateX(turn) around the lower edge: y goes down in CSS, and z comes towards you.
      const y = -up * Math.cos(turn),
        z = -up * Math.sin(turn),
        w = 1 - z / eyeAt(vh),
        s = tipped(turn, x, up, vh);
      expect(s.x).toBeCloseTo(x / w, 6);
      expect(s.up).toBeCloseTo(-y / w, 6);
    }
  expect(tipped(0, 40, 90, vh)).toEqual({ x: 40, up: 90, far: 1 });
});
