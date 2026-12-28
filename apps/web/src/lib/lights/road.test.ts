import { expect, test } from 'vitest';
import { board, clear, fades, KNOTS, laid, onRoad, PATH, pave, ROWS, seen, stepOf, stood } from './road';
/** A laptop, a tablet and a phone: window, section, how much is over the section, and the lower edge of the dock. */
const roads = [
  pave(1440, 900, 1152, 603, 297, 62),
  pave(820, 1180, 820, 873, 307, 62),
  pave(390, 844, 390, 658, 186, 64),
];
/** What a browser makes of a transform around the middle of a box, `up` pixels over that middle. */
const css = (m: string, x: number, up: number) => {
  const a = m.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
  return { x: a[0]! + a[2]! * x, up: -a[1]! + a[2]! * up };
};
test('what you read is flat and straight, in every window', () => {
  for (const r of roads)
    for (const u of [-r.h, -200, -1, 0]) {
      expect(seen(r, u)).toEqual([u, 1]);
      expect(onRoad(r, 'lies', 123, u)).toEqual([123, u, 1, 1]);
      expect(onRoad(r, null, 123, 400)).toEqual([123, 400, 1, 1]);
    }
});
test('what you have passed goes up the road: always higher and smaller, and never faster than you scroll', () => {
  for (const r of roads) {
    let [y, size] = seen(r, 0);
    for (let u = 20; u < r.top * 3; u += 20) {
      const [y1, size1] = seen(r, u);
      if (y1 > r.end) break;
      expect(y1).toBeGreaterThan(y);
      expect(size1).toBeLessThanOrEqual(size + 1e-6);
      expect(y1 - y).toBeLessThan(20.05);
      [y, size] = [y1, size1];
    }
    expect(y, 'it comes all the way up').toBeGreaterThan(r.end * 0.8);
    expect(size, 'much smaller far away').toBeLessThan(0.75);
  }
});
test('the road bends the right way: straight edges first, and far away it curves up', () => {
  for (const r of roads) {
    const half = (y: number) => r.rows[Math.round((y / r.top) * (ROWS - 1)) * 2 + 1]!,
      // How much narrower it gets from here to a tenth further up.
      closer = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((k) => half(k * r.end) - half((k + 0.1) * r.end));
    // As it was at the bend, for the first third. Rows are a few pixels apart, so not to the pixel.
    expect(closer[0]! + closer[1]! + closer[2]!).toBeGreaterThan(r.wider * r.end * 0.3 * 0.75);
    // Then the edges turn upwards, never outwards.
    expect(closer[8]! + closer[9]!).toBeLessThan((closer[0]! + closer[1]!) * 0.45);
    expect(Math.min(...closer)).toBeGreaterThan(-0.5);
  }
});
test('the road is wide at the bottom, narrow far away, and never wider than it was', () => {
  for (const r of roads) {
    const half = (k: number) => r.rows[k * 2 + 1]!;
    expect(half(0)).toBeCloseTo(r.half, 3);
    // On a narrow window its edges only come in above the bend, so where you read the road fills the window.
    if (r.vw >= 940) expect(r.half * 2).toBeLessThanOrEqual(r.vw * 0.8);
    else expect(Math.abs((r.half * 2) / r.vw - 1.02)).toBeLessThan(0.02);
    for (let k = 1; k < ROWS; k++) expect(half(k)).toBeLessThanOrEqual(half(k - 1) + 1e-3);
    expect(half(ROWS - 1)).toBeLessThan(r.half * 0.75);
    // Below the bend it only gets wider.
    expect(r.wider).toBeGreaterThan(0);
  }
});
test('nothing is seen any more before it comes to the dock', () => {
  for (const [k, r] of roads.entries()) {
    expect(clear(r, 0)).toBe(1);
    expect(clear(r, r.end)).toBe(0);
    // The dock's lower edge, and some air below it.
    expect(r.end, `road ${k}`).toBeLessThanOrEqual(r.top - 62 - 8);
    // What stands up on the road goes away instead of touching it, however high it is.
    for (const high of [80, 300, 600])
      for (let foot = -high; foot < r.top * 3; foot += 15) {
        const [y, size, shows] = stood(r, foot, high);
        if (shows > 0) expect(y + high * size).toBeLessThanOrEqual(r.end + 0.5);
      }
  }
});
test('a large card goes away from its far edge on, and has gone before the dock', () => {
  for (const r of roads)
    for (const [u, high] of [
      [40, 400],
      [150, 600],
      [r.top, 500],
    ] as const) {
      const [gone, whole] = fades(r, u, high),
        m = laid(r, 0, u, high),
        at = (down: number) => u + css(m, 0, high / 2 - down).up;
      expect(whole).toBeGreaterThan(gone);
      expect(at(gone)).toBeCloseTo(r.end * 0.86, 1);
      expect(at(whole)).toBeCloseTo(r.end * 0.35, 1);
    }
  // Not begun: all of it is still seen.
  expect(fades(roads[0]!, -290, 600)[1]).toBeLessThan(0);
});
test('something that stands is not slanted: it keeps its shape', () => {
  const r = roads[0]!,
    way = { foot: 90, at: stood(r, 90, 120) },
    [x0, u0, size] = onRoad(r, way, 0, 90),
    [x1, u1] = onRoad(r, way, 50, 190);
  expect(size).toBeLessThan(1);
  expect((x1 - x0) / 50).toBeCloseTo(size, 9);
  expect((u1 - u0) / 100).toBeCloseTo(size, 9);
});
test('CSS puts the words exactly where the road is, and letters keep their shape', () => {
  for (const r of roads)
    for (const zoom of [1, 1.25])
      for (const [x, u, high] of [
        [-300, 60, 80],
        [0, 120, 30],
        [200, 20, 160],
      ] as const) {
        const m = laid(r, x, u, high, zoom),
          put = (dx: number, dy: number) => {
            const at = css(m, dx / zoom, dy / zoom);
            return [x + at.x * zoom, u + at.up * zoom] as const;
          };
        // Parallel to the page: as much smaller in height as in width, and never slanted.
        expect(m).toMatch(/^translate\([^)]+\) scale\([\d.]+\)$/);
        for (const dx of [-90, 0, 90]) {
          for (const edge of [-0.5, 0.5]) expect(put(dx, edge * high)[1]).toBeCloseTo(seen(r, u + edge * high)[0], 1);
          expect(put(dx, 0)[0]).toBeCloseTo((x + dx) * board(r, u, high)[1], 1);
        }
        // A circle with its name is where its lights are.
        const disc = laid(r, x, u, high, zoom, 14);
        for (const [dx, dy] of [
          [0, 14],
          [20, 30],
          [-25, -8],
        ] as const) {
          const at = css(disc, dx / zoom, dy / zoom),
            [X, Y] = onRoad(r, 'lies', x + dx, u + dy, u + 14);
          expect(x + at.x * zoom).toBeCloseTo(X, 1);
          expect(u + at.up * zoom).toBeCloseTo(Y, 1);
        }
      }
  // Below the bend a box isn't touched.
  const still = css(laid(roads[0]!, 40, -300, 100), 25, 50);
  expect(still.x).toBeCloseTo(25, 4);
  expect(still.up).toBeCloseTo(50, 4);
});
test('nothing on the road is squashed: a piece of it is as high as it is wide, all the way up', () => {
  for (const r of roads)
    for (let u = 0; seen(r, u)[0] < r.end; u += 10) {
      const [, size] = board(r, u, 20);
      expect(Math.abs(size - seen(r, u)[1])).toBeLessThan(0.02);
    }
});
/** The few lines of PATH that place a light, read as JavaScript. So a change on one side only is found. */
test('the graphics chip does the same sums as the page', () => {
  const code = PATH.slice(PATH.indexOf('vec2 knot('))
      .replace('vec2 knot(float u)', 'function knot(u)')
      .replace(/vec2 path\([^)]*\)/, 'function path(q, st, on, mid)')
      .replaceAll('int(k)', 'Math.floor(k)')
      .replaceAll('float(i)', 'i')
      .replace(/\b(float|vec2|int) (?=\w)/g, 'let ')
      .replace(/\bvec2\(/g, 'V(')
      .replace(/(\d)\.(?!\d)/g, '$1')
      .replace(/\bmin\(/g, 'Math.min(')
      .replaceAll('smoothstep(', 'smooth_('),
    chip = new Function(
      'q, st, on, mid, hinge, along',
      `let z, c; const V=(x,y)=>({x,y}), mix=(a,b,t)=>V(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),
        smooth_=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)};
        ${code}; const p=path(q,st,on,mid); return {x:p.x,y:p.y,z,c};`,
    ) as (
      q: object,
      st: object,
      on: number,
      mid: object,
      hinge: object,
      along: object[],
    ) => { x: number; y: number; z: number; c: number };
  for (const r of roads) {
    // The middle of the window is 0 for the chip, and the bend is this high over it.
    const bend = r.vh / 2 - r.top,
      hinge = { x: bend, y: stepOf(r), z: r.end },
      along = Array.from({ length: KNOTS }, (_, i) => ({ x: r.along[i * 2], y: r.along[i * 2 + 1] }));
    for (const x of [-200, 0, 310])
      for (const u of [-80, 30, 111, 260]) {
        const at = stood(r, 60, 150),
          ways = [
            [null, { x: 0, y: 0, z: -1 }, 1, null],
            ['lies', { x: 0, y: 0, z: 0 }, 1, null],
            // In a circle whose middle is a little lower, and in one right at the bend.
            ['lies', { x: 0, y: 0, z: 0 }, 1, u - 17],
            ['lies', { x: 0, y: 0, z: 0 }, 1, 4],
            [{ foot: 60, at }, { x: 60, y: at[0], z: at[1] }, at[2], null],
          ] as const;
        for (const [way, st, on, disc] of ways) {
          const mid = disc === null ? { x: 0, y: 0 } : { x: bend + disc, y: 1 },
            g = chip({ x, y: bend + u }, st, on, mid, hinge, along),
            [X, U, size, shows] = onRoad(r, way, x, u, disc);
          expect(g.x).toBeCloseTo(X, 4);
          expect(g.y - bend).toBeCloseTo(U, 4);
          expect(g.z).toBeCloseTo(size, 6);
          expect(g.c).toBeCloseTo(shows, 6);
        }
      }
  }
  expect(KNOTS).toBeGreaterThan(20);
});
