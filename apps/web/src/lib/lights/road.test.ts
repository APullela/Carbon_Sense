import { expect, test } from 'vitest';
import { clear, laid, lean, onRoad, PATH, pave, seen, under } from './road';
/** A laptop, a tablet and a phone: the window twice, and the lower edge of the dock. */
const roads = [
    pave(1440, 900, 1440, 900, 76),
    pave(1024, 768, 1024, 768, 70),
    pave(820, 1180, 820, 1180, 70),
    pave(390, 844, 390, 844, 66),
  ],
  /** From the top of the page until the camera has leaned back. */
  scrolls = [0.05, 0.2, 0.35, 0.6, 3],
  each = (f: (r: (typeof roads)[number], scroll: number) => void) => {
    for (const r of roads)
      for (const k of scrolls) {
        lean(r, k * r.vh);
        f(r, k);
      }
  };
/** What a browser makes of a transform around the middle of a box. `down` counts down, like CSS. */
const css = (m: string, x: number, down: number) => {
  const a = m
      .match(/-?[\d.]+(?:e-?\d+)?/g)!
      .slice(1)
      .map(Number),
    w = a[3]! * x + a[7]! * down + a[15]!;
  return { x: (a[0]! * x + a[4]! * down + a[12]!) / w, down: (a[1]! * x + a[5]! * down + a[13]!) / w };
};
test('the page opens flat and straight, in every window', () => {
  for (const r of roads) {
    lean(r, 0);
    expect(laid(r, 100, 300, 80)).toBe('');
    for (const u of [0, 200, r.vh / 2, r.vh]) {
      const [y, size] = seen(r, u);
      expect(y).toBeCloseTo(u, 6);
      expect(size).toBeCloseTo(1, 6);
    }
    expect(onRoad(r, null, 123, 400)).toEqual([123, 400, 1, 1]);
  }
});
test('a page that has to stay flat never leans', () => {
  const r = pave(1440, 900, 1440, 900, 76, true);
  lean(r, 5000);
  expect(r.C).toBe(0);
  expect(laid(r, 100, 300, 80)).toBe('');
});
test('with any amount of scrolling the road runs up the window: further is always higher, and smaller until it bends', () => {
  each((r, k) => {
    let [y, size] = seen(r, 0);
    for (let u = 20; u < r.vh * 5 && y < r.vh; u += 20) {
      const [y1, size1] = seen(r, u);
      expect(y1, `${r.vw} at ${k}, ${u}`).toBeGreaterThan(y);
      if (u <= r.far) expect(size1).toBeLessThan(size);
      [y, size] = [y1, size1];
    }
    expect(y, 'it comes all the way up').toBeGreaterThan(r.end);
  });
});
test('the road is as wide as the window at the bottom, and much narrower far away', () => {
  for (const r of roads) {
    lean(r, r.vh);
    expect(seen(r, 0)[0]).toBeLessThan(r.vh * 0.35);
    const far = seen(r, r.out)[1] * r.half * 2;
    if (r.vw >= 1000) expect(far).toBeLessThan(r.vw * 0.45);
    // A phone needs its width for the words.
    else expect(far).toBeLessThan(r.vw * 0.7);
    expect(far).toBeGreaterThan(r.vw * 0.3);
  }
});
test('nothing is read behind the dock, and until just below it everything is clear', () => {
  for (const r of roads) {
    lean(r, r.vh);
    expect(Math.abs(seen(r, r.out)[0] - r.end)).toBeLessThan(1.5);
    expect(clear(r, r.out)).toBe(0);
    expect(clear(r, 0)).toBe(1);
    for (let u = 0; u < r.vh * 5; u += 10) {
      const [y] = seen(r, u);
      if (y > r.end + 1.5) expect(clear(r, u)).toBe(0);
      if (y < r.end * 0.85) expect(clear(r, u)).toBeGreaterThan(0.95);
    }
  }
});
test('CSS puts the words exactly where the road is', () => {
  each((r) => {
    for (const zoom of [1, 1.25])
      for (const [x, u, high] of [
        [-300, 160, 80],
        [0, r.vh * 0.6, 300],
        [200, r.vh * 1.3, 60],
      ] as const) {
        const m = laid(r, x, u, high, zoom);
        expect(m).toMatch(/^matrix3d\(/);
        for (const dx of [-90, 0, 90])
          for (const down of [-high / 2, 0, high / 2]) {
            const at = css(m, dx / zoom, down / zoom),
              [y, size] = seen(r, u - down);
            expect(x + at.x * zoom).toBeCloseTo((x + dx) * size, 2);
            expect(u - at.down * zoom).toBeCloseTo(y, 2);
          }
      }
  });
});
test('a title touches the road with its lower edge, and leans up from there', () => {
  for (const r of roads) {
    lean(r, r.vh);
    const u = r.vh * 0.7,
      high = 120,
      m = laid(r, 0, u, high, 1, 0.4),
      flat = laid(r, 0, u, high);
    expect(u - css(m, 0, high / 2).down).toBeCloseTo(seen(r, u - high / 2)[0], 2);
    expect(-css(m, 0, -high / 2).down).toBeGreaterThan(-css(flat, 0, -high / 2).down + 5);
  }
});
test('a finger or mouse finds the place on the road that it is on', () => {
  each((r) => {
    for (const x of [-250, 0, 140])
      for (const u of [60, r.vh * 0.5, r.vh, r.far * 0.95]) {
        const [y, size] = seen(r, u),
          [X, U] = under(r, x * size, y);
        expect(X).toBeCloseTo(x, 3);
        expect(U).toBeCloseTo(u, 3);
      }
  });
});
test('a ball stays round, wherever it is on the road', () => {
  each((r) => {
    const mid = r.vh * 0.6,
      [x0, y0, size] = onRoad(r, 'lies', 100, mid, mid),
      [x1] = onRoad(r, 'lies', 150, mid, mid),
      [, y1] = onRoad(r, 'lies', 100, mid + 50, mid);
    expect(x1 - x0).toBeCloseTo(50 * size, 6);
    expect(y1 - y0).toBeCloseTo(50 * size, 6);
  });
});
/** The few lines of PATH that place a light, read as JavaScript. So a change on one side only is found. */
test('the graphics chip does the same sums as the page', () => {
  const code = PATH.slice(PATH.indexOf('vec2 knot('))
      .replace('vec2 knot(float u)', 'function knot(u)')
      .replace(/vec2 path\([^)]*\)/, 'function path(q, lies, mid)')
      .replace(/\b(float|vec2|int) (?=\w)/g, 'let ')
      .replace(/\bvec2\(/g, 'V(')
      .replace(/(\d)\.(?!\d)/g, '$1')
      .replace(/\b(min|max|sin|cos)\(/g, 'Math.$1(')
      .replaceAll('smoothstep(', 'smooth_('),
    chip = new Function(
      'q, lies, mid, cam, bend',
      `let z, c; const V=(x,y)=>({x,y}),
        smooth_=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)};
        ${code}; const p=path(q,lies,mid); return {x:p.x,y:p.y,z,c};`,
    ) as (
      q: object,
      lies: number,
      mid: object,
      cam: object,
      bend: object,
    ) => { x: number; y: number; z: number; c: number };
  each((r) => {
    const cam = { x: r.S, y: r.C, z: r.eye, w: r.vh },
      bend = { x: r.far, y: r.bend, z: r.end, w: r.out };
    for (const x of [-200, 0, 310])
      for (const u of [30, r.vh * 0.6, r.far + r.bend * 0.3, r.out - r.bend * 0.2, r.out + 30])
        for (const [way, mid] of [
          [null, null],
          ['lies', null],
          ['lies', u - 17],
        ] as const) {
          // The middle of the window is 0 for the chip.
          const H = r.vh / 2,
            g = chip({ x, y: u - H }, way ? 1 : 0, mid === null ? { x: 0, y: 0 } : { x: mid - H, y: 1 }, cam, bend),
            [X, U, size, shows] = onRoad(r, way, x, u, mid);
          expect(g.x).toBeCloseTo(X, 4);
          expect(g.y + H).toBeCloseTo(U, 4);
          expect(g.z).toBeCloseTo(size, 6);
          expect(g.c).toBeCloseTo(shows, 6);
        }
  });
});
