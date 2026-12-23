/**
 * The coaster. Its height is the next 24 hours of the grid: high track means dirtier power. The loops are only for fun.
 * The whole track is one line of points with an "up" for each, so the rails, the ties and the cars all agree, upside down too.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { tierOf, type Grid } from '@cs/grid';
import { clamp } from '@/lib/env';
import { C, lit, painted, shade, slices } from './paper';
import { glow } from './glow';
import { bend, onRoad, roadDepth, tip } from './shape';

/** Something that stands on one part of the road, and only needs drawing when that part is near. */
export type Chunk = { o: Object3D; y0: number; y1: number };
export type Track = {
  /** Pieces of the track, each with the part of the road it covers. */
  parts: Chunk[];
  shine: ReturnType<typeof glow>;
  x: number;
  y: (h: number) => number;
  high: (h: number) => number;
  /** The place `d` dots along the rails. */
  at: (d: number, out: Spot) => Spot;
  /** How far along the rails the reading cart is when the road under it is at `y`. */
  far: (y: number) => number;
  /** Which hour the rails belong to after `d`. */
  hour: (d: number) => number;
  length: number;
  platform: { from: number; to: number };
};
export type Spot = { p: Vector3; t: Vector3; u: Vector3 };
const TONE = { clean: C.mint, middle: C.sun, dirty: C.coral };

export function buildCoaster(
  grid: Grid,
  W: number,
  H: number,
  G: number,
  total: number,
  best: { start: number; length: number },
): Track {
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v),
    slim = W < 600,
    k = G / 900,
    x = W / 2 + (slim ? 60 : Math.max(120, W * 0.15)),
    from = H * 0.15,
    to = total - H * 0.15,
    y = (h: number) => from + (h / 23) * (to - from);
  const high = (h: number) => {
    const i = Math.min(22, Math.max(0, Math.floor(h))),
      f = clamp(h - i),
      s = f * f * (3 - 2 * f);
    return G * (0.09 + 0.3 * ((v[i]! + (v[i + 1]! - v[i]!) * s - lo) / Math.max(1, hi - lo)));
  };
  // Loops: where, how big, and one or two in a row. They turn a little sideways, so you see them round and not from the edge.
  const loops: { h: number; r: number; n: number }[] = [];
  const every = (1.55 * H) / ((to - from) / 23);
  for (let h = 2.1, i = 0; h < 22; h += every, i++)
    loops.push({ h, r: (slim ? 0.1 : 0.135 + (i % 2) * 0.02) * G, n: i % 3 === 0 ? 2 : 1 });
  const pts: Vector3[] = [],
    ups: Vector3[] = [],
    step = 26 * k,
    weave = (yy: number) => x + Math.sin(yy / (0.9 * H)) * (slim ? 14 : 46) * k,
    UP = new Vector3(0, 1, 0);
  let yy = y(0),
    next = 0;
  while (yy < y(23)) {
    const L = loops[next];
    if (L && yy >= y(L.h)) {
      const a = 1.02, // how far the loop is turned away from the road
        dir = new Vector3(Math.sin(a), 0, Math.cos(a)),
        side = new Vector3(Math.cos(a), 0, -Math.sin(a)),
        base = new Vector3(weave(yy), high(L.h), yy),
        turns = L.n,
        N = 26 * turns;
      for (let i = 0; i <= N; i++) {
        const q = (i / N) * turns * Math.PI * 2,
          drift = (i / N - 0.5) * -L.r * 0.95 * turns,
          c = base.clone().addScaledVector(side, drift).addScaledVector(UP, L.r),
          p = c
            .clone()
            .addScaledVector(dir, Math.sin(q) * L.r * 0.92)
            .addScaledVector(UP, -Math.cos(q) * L.r);
        pts.push(p);
        ups.push(c.sub(p).normalize());
      }
      yy += L.r * 1.25 * turns;
      next++;
      continue;
    }
    pts.push(new Vector3(weave(yy), high(((yy - from) / (to - from)) * 23), yy));
    ups.push(
      UP.clone()
        .addScaledVector(new Vector3(1, 0, 0), Math.cos(yy / (0.9 * H)) * 0.16)
        .normalize(),
    );
    // Leave room before a loop, so the track can swing round into it.
    const gap = L ? y(L.h) - yy : 1e9;
    yy += gap > step && gap < step * 3.4 ? gap : step;
  }
  const curve = new CatmullRomCurve3(pts, false, 'centripetal'),
    N = pts.length * 3,
    P: Vector3[] = [],
    Q: Vector3[] = [],
    D: number[] = [0];
  for (let i = 0; i <= N; i++) {
    const f = (i / N) * (pts.length - 1),
      j = Math.min(pts.length - 2, Math.floor(f));
    P.push(curve.getPoint(i / N));
    Q.push(
      ups[j]!.clone()
        .lerp(ups[j + 1]!, f - j)
        .normalize(),
    );
    if (i) D.push(D[i - 1]! + P[i]!.distanceTo(P[i - 1]!));
  }
  const length = D[N]!;
  const spot = (d: number, out: Spot) => {
    const q = clamp(d, 0, length - 0.01);
    let a = 0,
      b = N;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (D[m]! <= q) a = m;
      else b = m;
    }
    const f = (q - D[a]!) / Math.max(1e-6, D[b]! - D[a]!);
    out.p.lerpVectors(P[a]!, P[b]!, f);
    out.t.subVectors(P[Math.min(N, b + 1)]!, P[Math.max(0, a - 1)]!).normalize();
    out.u.lerpVectors(Q[a]!, Q[b]!, f);
    out.u.addScaledVector(out.t, -out.u.dot(out.t)).normalize();
    return out;
  };
  // Scrolling moves the train. The furthest `y` reached so far only ever grows, so scrolling back runs the loops backwards.
  const reach: number[] = [];
  P.forEach((p, i) => reach.push(Math.max(p.z, i ? reach[i - 1]! + 0.05 : p.z)));
  const reached = (at: number) => {
    let a = 0,
      b = N;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (reach[m]! <= at) a = m;
      else b = m;
    }
    return D[a]! + (D[b]! - D[a]!) * clamp((at - reach[a]!) / Math.max(1e-6, reach[b]! - reach[a]!));
  };
  // A loop takes no room along the road, so the train would jump round it. Taking the average over a stretch gives every loop its share of the scrolling.
  const w = 0.36 * G,
    dot = 4,
    y0 = from - 2 * w,
    sums = [0];
  for (let q = y0, i = 0; q < to + 2 * w; q += dot, i++) sums.push(sums[i]! + reached(q + dot / 2) * dot);
  const sum = (at: number) => {
      const q = clamp((at - y0) / dot, 0, sums.length - 1.001),
        i = Math.floor(q);
      return sums[i]! + (sums[i + 1]! - sums[i]!) * (q - i);
    },
    far = (at: number) => {
      const q = clamp(at, from - w, to + w);
      return (sum(q + w) - sum(q - w)) / (2 * w);
    };
  const rails: [BufferGeometry, string | Color][] = [],
    legs: [BufferGeometry, string | Color][] = [],
    s: Spot = { p: new Vector3(), t: new Vector3(), u: new Vector3() },
    right = new Vector3(),
    rail = (dx: number, du: number, r: number, c: string) => {
      const line = P.map((p, i) => {
        spot(D[i]!, s);
        right.crossVectors(s.t, s.u);
        return p.clone().addScaledVector(right, dx).addScaledVector(s.u, du);
      });
      rails.push([new TubeGeometry(new CatmullRomCurve3(line), N, r, 5), c]);
    },
    wide = 15 * k;
  rail(-wide, 0, 3.8 * k, '#FFF3DC');
  rail(wide, 0, 3.8 * k, '#FFF3DC');
  rail(0, -13 * k, 6 * k, C.red);
  const m = new Matrix4();
  for (let d = 0; d < length; d += 30 * k) {
    spot(d, s);
    right.crossVectors(s.t, s.u);
    m.makeBasis(right, s.u, s.t.clone().negate()).setPosition(s.p.clone().addScaledVector(s.u, -4 * k));
    rails.push([new BoxGeometry(38 * k, 4 * k, 7 * k).applyMatrix4(m), '#E9D3A8']);
  }
  // A leg every so often. Its color says how clean that hour is.
  for (let d = 40 * k; d < length; d += 88 * k) {
    spot(d, s);
    const h = clamp(((s.p.z - from) / (to - from)) * 23, 0, 23),
      tone = TONE[tierOf(v[Math.round(h)]!, lo, hi)],
      top = s.p.y - 12 * k;
    if (s.u.y < 0.55 || top < 12) continue;
    for (const dx of [-1, 1])
      legs.push([
        new CylinderGeometry(3.6 * k, 4.6 * k, top + 72 * k, 6, 5).translate(
          s.p.x + dx * wide * 1.15,
          (top - 72 * k) / 2,
          s.p.z,
        ),
        dx < 0 ? tone : shade(tone, 0.78),
      ]);
    for (let q = 46 * k; q < top - 16 * k; q += 62 * k)
      legs.push([new BoxGeometry(wide * 2.4, 4 * k, 4 * k).translate(s.p.x, q, s.p.z), tone]);
  }
  // The platform where the cleanest hours begin.
  const a = y(best.start),
    b = y(Math.min(23, best.start + best.length)),
    n = Math.max(6, Math.round((b - a) / (44 * k)));
  for (let q = 0; q < n; q++) {
    const z = a + ((b - a) * (q + 0.5)) / n,
      hh = high(((z - from) / (to - from)) * 23) - 9 * k,
      px = weave(z) - 48 * k;
    legs.push([new BoxGeometry(44 * k, 7 * k, (b - a) / n - 3).translate(px, hh, z), C.mint]);
    if (q % 2 === 0)
      legs.push([
        new CylinderGeometry(3 * k, 3 * k, hh + 72 * k, 6, 4).translate(px - 14 * k, (hh - 72 * k) / 2, z),
        shade(C.mint, 0.7),
      ]);
  }
  const mat = onRoad(lit('#fff', { vertexColors: true }), '', 'lit'),
    parts: Chunk[] = [rails, legs].flatMap((l) =>
      slices(painted(l, true), H * 0.6).map(({ g, y0, y1 }) => {
        const o = new Mesh(g, mat);
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        o.customDepthMaterial = roadDepth;
        return { o, y0, y1 };
      }),
    );
  const lamps = [];
  for (let d = 0; d < length; d += 62 * k) {
    spot(d, s);
    lamps.push({
      x: s.p.x,
      y: s.p.y - 14 * k,
      z: s.p.z,
      r: 24 * k,
      c: d % (124 * k) < 62 * k ? '#FFC36B' : '#FF8A5C',
      p: d,
    });
  }
  return {
    parts,
    shine: glow(lamps, true),
    x,
    y,
    high,
    at: spot,
    far,
    hour: (d) => ((spot(d, s).p.z - from) / (to - from)) * 23,
    length,
    platform: { from: best.start, to: best.start + best.length },
  };
}

/** One small car with two riders in it. Forward is away from you. */
function car(front: boolean) {
  const g: [BufferGeometry, string | Color][] = [
    [new BoxGeometry(34, 15, 44).translate(0, 12, 0), C.red],
    [new BoxGeometry(37, 5, 47).translate(0, 4, 0), C.ink],
    [new BoxGeometry(34, 13, 5).translate(0, 25, 19), C.red],
    [new BoxGeometry(35, 3.5, 45).translate(0, 16, 0), C.sun],
  ];
  if (front)
    g.push([
      new CylinderGeometry(7.5, 17, 20, 4, 1)
        .rotateY(Math.PI / 4)
        .rotateX(-Math.PI / 2)
        .translate(0, 12, -31),
      C.sun,
    ]);
  for (const [dx, c] of [
    [-8.5, C.sky],
    [8.5, C.pink],
  ] as const)
    g.push(
      [new CylinderGeometry(5.5, 6.5, 13, 8).translate(dx, 23, 3), c],
      [new SphereGeometry(5.6, 10, 8).translate(dx, 34, 3), dx < 0 ? '#8A5A3C' : '#F0C6A0'],
      [new CylinderGeometry(1.5, 1.5, 13, 5).rotateX(-0.35).translate(dx - 4, 37, 0), c],
      [new CylinderGeometry(1.5, 1.5, 13, 5).rotateX(-0.35).translate(dx + 4, 37, 0), c],
    );
  return painted(g, true);
}
/** Trains that run by themselves, and the one that keeps pace with your reading. */
export function buildTrains(cars: number) {
  const mat = lit('#fff', { vertexColors: true }),
    fronts = new InstancedMesh(car(true), mat, cars),
    rest = new InstancedMesh(car(false), mat, cars * 4);
  for (const m of [fronts, rest]) {
    m.frustumCulled = false;
    m.castShadow = true;
  }
  const s: Spot = { p: new Vector3(), t: new Vector3(), u: new Vector3() },
    a = new Vector3(),
    b = new Vector3(),
    right = new Vector3(),
    m = new Matrix4(),
    size = new Matrix4();
  return {
    meshes: [fronts, rest],
    /** Puts one train with its nose `d` dots along the rails. Returns where the front car is. */
    put(t: Track, train: number, d: number, k: number, up: number, out?: Vector3) {
      for (let i = 0; i < 5; i++) {
        t.at(d - i * 50 * k, s);
        const y = s.p.z,
          a0 = tip(y),
          sin = Math.sin(a0),
          cos = Math.cos(a0),
          // The road runs away from you, so its -z is the ride's far end.
          lean = (v: Vector3) => v.set(v.x, v.y * cos + v.z * -sin, v.y * sin + v.z * cos);
        bend(s.p.x, s.p.y * up, y, a);
        lean(b.copy(s.t));
        lean(s.u);
        right.crossVectors(b, s.u);
        m.makeBasis(right, s.u, b.negate()).setPosition(a);
        m.multiply(size.makeScale(k, k, k));
        const hide = d - i * 50 * k < 0 || d - i * 50 * k > t.length;
        if (hide) m.makeScale(0, 0, 0);
        if (i) rest.setMatrixAt(train * 4 + i - 1, m);
        else {
          fronts.setMatrixAt(train, m);
          out?.copy(a);
        }
      }
      fronts.instanceMatrix.needsUpdate = rest.instanceMatrix.needsUpdate = true;
    },
  };
}
