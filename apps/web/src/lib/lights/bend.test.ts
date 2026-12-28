import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bend, between, css, EYE, opening, RIDE, see, TALL, under } from './bend';
const W = 1440,
  H = 900;
/** What a browser does with a corner of the box. */
const corner = (m: string, x: number, y: number, u: number, v: number) => {
  const n = m.slice(9, -1).split(',').map(Number),
    w = n[3]! * u + n[7]! * v + n[15]!;
  return { x: x + (n[0]! * u + n[4]! * v + n[12]!) / w, y: y + (n[1]! * u + n[5]! * v + n[13]!) / w };
};
describe('the page in front of you', () => {
  it('begins at the lower edge of the window, as wide as the window', () => {
    const q = see(0.5, bend(0));
    expect(q.x).toBeCloseTo(0.5);
    expect(q.y).toBeCloseTo(0.5);
  });
  it('goes up the window all the way, and never jumps where it bends', () => {
    let last = see(0.3, bend(-0.2));
    for (let s = -0.19; s < 2.75; s += 0.01) {
      const q = see(0.3, bend(s));
      expect(q.y).toBeLessThan(last.y);
      expect(Math.hypot(q.x - last.x, q.y - last.y)).toBeLessThan(0.02);
      last = q;
    }
    // By then it is above the window.
    expect(last.y).toBeLessThan(-0.38);
  });
  it('finds the place on the page under a spot of the window', () => {
    for (const [x, s, h] of [
      [0.4, 0.2, 0],
      [-0.3, 1.4, 0.03],
    ] as const) {
      const q = see(x, bend(s, h)),
        p = under(q.x, q.y, h);
      expect(p.x).toBeCloseTo(x);
      expect(p.s).toBeCloseTo(s);
    }
  });
  it('gives the browser the same place as the graphics chip, flat and in the bend', () => {
    for (const s of [150, 700, 1980, 2200]) {
      const tall = 80,
        m = css(100, 300, tall, s, 26, W, H)!,
        at = bend(s / H, 26 / H);
      for (const [u, v] of [
        [0, 0],
        [300, 0],
        [0, tall],
        [300, tall],
      ] as const) {
        const d = (TALL * (tall / 2 - v)) / H,
          q = see((100 + u - W / 2) / H, { y: at.y + d * Math.sin(at.a), z: at.z - d * Math.cos(at.a) }),
          c = corner(m, 100, 300, u, v);
        expect(c.x).toBeCloseTo(W / 2 + q.x * H, 1);
        expect(c.y).toBeCloseTo(H / 2 + q.y * H, 1);
      }
    }
  });
  it('lays the opening down the same way before our code is there', () => {
    const css = readFileSync(new URL('../../app/ride.css', import.meta.url), 'utf8').replace(/\s+/g, ' ');
    expect(css).toContain(`transform: ${opening()};`);
    expect(css).toContain(`--tall: ${TALL};`);
  });
  it('gives letters their usual shape again where you read', () => {
    const shape = (s: number) => {
      const a = see(0, bend(s)),
        b = see(0, bend(s + 0.001)),
        wide = see(0.001, bend(s)).x;
      return ((a.y - b.y) * TALL) / wide;
    };
    // From the lower edge to two thirds up the window. Before December 28 it was 0.51 up there.
    for (const s of [0, 0.3, 0.6, 0.9, 1.1]) {
      expect(shape(s)).toBeGreaterThan(0.72);
      expect(shape(s)).toBeLessThan(1.25);
    }
  });
  it('is nowhere behind the camera', () => {
    expect(css(100, 300, 80, -1.6 * H, 26, W, H)).toBeNull();
    expect(EYE.up).toBeGreaterThan(1);
    expect(RIDE.up).toBeGreaterThan(RIDE.rest);
  });
});
describe('the lights on their way', () => {
  const stays = [
    { from: 0, till: 1400 },
    { from: 2000, till: 2500 },
    { from: 3000, till: 9999 },
  ];
  it('stay with a picture, and go to the next as far as you scroll', () => {
    expect(between(stays, 900)).toEqual({ i: 0, way: 0 });
    expect(between(stays, 1700)).toEqual({ i: 0, way: 0.5 });
    expect(between(stays, 2000)).toEqual({ i: 1, way: 0 });
    expect(between(stays, 2750)).toEqual({ i: 1, way: 0.5 });
    expect(between(stays, 99999)).toEqual({ i: 2, way: 0 });
  });
});
