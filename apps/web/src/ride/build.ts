/** Everything that is made of paper: letters, boards, wheels, the coaster, the clouds and the little power plants. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  NoBlending,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clock, tierOf, type Fuel, type Grid } from '@cs/grid';
import { clamp } from '@/lib/env';
import glyphs from './glyphs.json';
import { onRoad } from './shape';
import { cabAt, cabPath, cabsOf, WHEELS, type WheelKind } from './wheel-shape';

export const C = {
  ink: '#0A1F44',
  paper: '#FFFFFF',
  sun: '#FFCB1F',
  sky: '#4CC3F7',
  coral: '#FF6A4D',
  pink: '#FF93C9',
  lime: '#9BE03C',
  mint: '#3ED6A8',
};
export const flat = (c: string | Color, o = {}) => new MeshBasicMaterial({ color: c, toneMapped: false, ...o });
const shade = (c: string, k: number) => new Color(c).multiplyScalar(k);
const fonts = new Map(Object.entries(glyphs).map(([y, d]) => [Number(y), new Font(d as unknown as FontData)]));
export const ASCENT = 1.07;
/** Many flat shapes in one mesh, each with its own color. */
export function painted(list: [BufferGeometry, string | Color][]) {
  const parts = list.map(([g0, c]) => {
    const g = g0.index ? g0.toNonIndexed() : g0,
      k = new Color(c),
      n = g.attributes.position!.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) k.toArray(a, i * 3);
    g.setAttribute('color', new BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    return g;
  });
  return mergeGeometries(parts)!;
}

export type Letter = { ch: string; x: number; y: number; w: number };
export type Lettering = { size: number; letters: Letter[]; x0: number; x1: number; base: number; top: number };
/** Where the browser really put each letter, so wrapping and spacing come along. */
export function readWord(el: HTMLElement, year: number, main: DOMRect): Lettering {
  const node = el.firstChild as Text,
    size = parseFloat(getComputedStyle(el).fontSize),
    r = document.createRange(),
    letters: Letter[] = [],
    t = el.style.transition;
  el.style.transition = 'none';
  el.style.fontVariationSettings = `"YEAR" ${year}`;
  for (let i = 0; i < node.length; i++) {
    if (!node.data[i]!.trim()) continue;
    r.setStart(node, i);
    r.setEnd(node, i + 1);
    const q = r.getBoundingClientRect();
    letters.push({
      ch: node.data[i]!,
      x: q.left - main.left,
      y: q.top - main.top + ASCENT * size + (q.height - 1.33 * size) / 2,
      w: q.width,
    });
  }
  el.style.fontVariationSettings = '';
  void el.offsetWidth;
  el.style.transition = t;
  return {
    size,
    letters,
    x0: Math.min(...letters.map((l) => l.x)),
    x1: Math.max(...letters.map((l) => l.x + l.w)),
    base: Math.max(...letters.map((l) => l.y)),
    top: Math.min(...letters.map((l) => l.y)) - size * 0.8,
  };
}
/** A hillside sign: ink faces, white sides. Its origin is the middle of the lowest baseline. */
export function buildWord(w: Lettering, year: number, cx: number) {
  const font = fonts.get(year) ?? fonts.get(1979)!,
    g = mergeGeometries(
      w.letters.map((l) =>
        new TextGeometry(l.ch, { font, size: w.size, depth: 1, curveSegments: 7, bevelEnabled: false }).translate(
          l.x - cx,
          w.base - l.y,
          -1,
        ),
      ),
      false,
    )!;
  const n = g.attributes.normal!,
    idx: number[][] = [[], []];
  for (let v = 0; v < n.count; v += 3) idx[Math.abs(n.getZ(v)) > 0.9 ? 0 : 1]!.push(v, v + 1, v + 2);
  g.setIndex([...idx[0]!, ...idx[1]!]);
  g.clearGroups();
  g.addGroup(0, idx[0]!.length, 0);
  g.addGroup(idx[0]!.length, idx[1]!.length, 1);
  const m = new Mesh(g, [flat(C.ink), flat(C.paper)]);
  m.scale.z = w.size * 0.16;
  return m;
}

const holeMat = new ShaderMaterial({
  vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
  blending: NoBlending,
});
/** A window in the drawing. The real piece of the page shows through it, so its text and buttons are the browser's own. */
export const hole = (w: number, h: number) => new Mesh(new PlaneGeometry(w, h).translate(0, h / 2, 0), holeMat);
/** The ink edge and the paper leg behind a card. */
export function easel(w: number, h: number) {
  const g = new Group(),
    back = new Mesh(new BoxGeometry(w + 8, h + 8, 14).translate(0, h / 2, -7.6), flat(C.ink)),
    leg = new Shape()
      .moveTo(0, 0)
      .lineTo(h * 0.55, 0)
      .lineTo(0, h * 0.72);
  g.add(back);
  for (const x of [-w * 0.3, w * 0.3]) {
    const l = new Mesh(
      new ExtrudeGeometry(leg, { depth: 8, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x, 0, -14),
      flat(shade(C.paper, 0.86)),
    );
    g.add(l);
  }
  return g;
}

/** Signs are the color of the road, so all you see of them is a low ink rail and two feet. */
export function rail(w: number, h: number) {
  const g = new Group(),
    m = flat(C.ink);
  g.add(new Mesh(new BoxGeometry(w - 24, 6, 8).translate(0, -1, -5), m));
  for (const x of [-w * 0.4, w * 0.4])
    g.add(
      new Mesh(new BoxGeometry(8, h * 0.72, 6).translate(x, h * 0.36, -8), m),
      new Mesh(new BoxGeometry(46, 8, 26).translate(x, 0, -5), m),
    );
  return g;
}
/** A paper sign that turns its letters over like a station board. */
export function buildTell() {
  const W = 176,
    H = 84,
    cv = document.createElement('canvas');
  cv.width = W * 3;
  cv.height = (H + 14) * 3;
  const q = cv.getContext('2d')!,
    tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new Mesh(
    new PlaneGeometry(W, H + 14).translate(0, (H + 14) / 2, 0),
    flat('#fff', { map: tex, transparent: true, alphaTest: 0.5 }),
  );
  mesh.renderOrder = 6;
  let text = ['', '', ''],
    old = ['', '', ''],
    at = 0,
    done = true,
    fill = C.paper;
  const abc = ' 0123456789AMPgperkWh';
  const draw = (k: number) => {
    q.setTransform(3, 0, 0, 3, 0, 0);
    q.clearRect(0, 0, W, H + 14);
    q.fillStyle = fill;
    q.strokeStyle = C.ink;
    q.lineWidth = 4;
    q.lineJoin = 'round';
    q.beginPath();
    q.moveTo(2, 2);
    q.lineTo(W - 2, 2);
    q.lineTo(W - 2, H);
    q.lineTo(W / 2 + 10, H);
    q.lineTo(W / 2, H + 11);
    q.lineTo(W / 2 - 10, H);
    q.lineTo(2, H);
    q.closePath();
    q.fill();
    q.stroke();
    q.fillStyle = C.ink;
    q.textAlign = 'center';
    const small = !text[2],
      turn = (i: number) =>
        k >= 1 || (!small && i > 1)
          ? text[i]!
          : [...text[i]!]
              .map((c, j) =>
                k * 1.6 - j * 0.08 > 0.7 || c === old[i]![j] ? c : abc[(j * 7 + Math.floor(k * 14)) % abc.length]!,
              )
              .join('');
    q.font = `800 ${small ? 24 : 27}px ${FONT}`;
    q.fillText(turn(0), W / 2, small ? 38 : 30, W - 16);
    q.font = `700 17px ${FONT}`;
    q.fillText(turn(1), W / 2, small ? 62 : 51, W - 14);
    if (text[2]) {
      q.font = `600 15px ${FONT}`;
      q.fillText(text[2], W / 2, 71);
    }
    tex.needsUpdate = true;
  };
  return {
    mesh,
    set(t: string[], now: number, color = C.paper) {
      if (t.join() === text.join() && color === fill) return;
      old = text;
      text = t;
      fill = color;
      at = now;
      done = false;
    },
    step(now: number) {
      if (done) return;
      const k = Math.min(1, (now - at) / 420);
      draw(k);
      if (k >= 1) done = true;
    },
  };
}

const face = (w: number, h: number, draw: (q: CanvasRenderingContext2D) => void, k = 3) => {
  const cv = document.createElement('canvas');
  cv.width = w * k;
  cv.height = h * k;
  const q = cv.getContext('2d')!;
  q.scale(k, k);
  draw(q);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const FONT = '"Atkinson Hyperlegible Next Variable",Arial,sans-serif';
export type Wheel3 = { group: Group; turn: Group; cabs: Group[]; kind: WheelKind; ring: Mesh };
/** The ferris wheel. Its origin is the middle of its feet, and it is built standing up. */
export function buildWheel(kind: WheelKind, grid: Grid, picked: number): Wheel3 {
  const Q = WHEELS[kind],
    D = 18,
    group = new Group(),
    turn = new Group(),
    cy = Q.base - Q.cy,
    cabs: Group[] = [],
    ink = flat(C.ink),
    side = flat(shade(C.ink, 1.9));
  const beam = (x1: number, y1: number, x2: number, y2: number, w: number, z: number, p: Group, d = D * 0.6) => {
    const m = new Mesh(new BoxGeometry(Math.hypot(x2 - x1, y2 - y1) + w, w, d), [side, side, side, side, ink, ink]);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
    m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    p.add(m);
  };
  for (const z of [-D * 1.6, D * 0.2]) {
    beam(0, cy, -Q.foot, 0, 14, z, group);
    beam(0, cy, Q.foot, 0, 14, z, group);
  }
  beam(-Q.foot - 50, 0, Q.foot + 50, 0, 14, -D * 0.7, group, D * 3);
  turn.position.set(0, cy, 0);
  group.add(turn);
  for (const r of [Q.ring, Q.inner]) {
    const s = new Shape().absarc(0, 0, r + 5, 0, Math.PI * 2);
    s.holes.push(new Path().absarc(0, 0, r - 5, 0, Math.PI * 2, true));
    const m = new Mesh(new ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 64 }), [ink, side]);
    m.position.z = -D * 0.6;
    turn.add(m);
  }
  for (let i = 0; i < 8; i++) {
    const [x, y] = cabAt(kind, i, 0);
    beam(0, 0, x, -y, 7, 2, turn);
  }
  // Paper bulbs round the ring, like a fair at dusk.
  const bulbs: [BufferGeometry, string][] = [];
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * Math.PI * 2;
    bulbs.push([
      new CylinderGeometry(4.6, 4.6, 5, 12)
        .rotateX(Math.PI / 2)
        .translate(Math.sin(a) * Q.ring, Math.cos(a) * Q.ring, D * 0.55),
      i % 2 ? C.sun : C.paper,
    ]);
  }
  const ring = new Mesh(painted(bulbs), flat('#fff', { vertexColors: true }));
  turn.add(ring);
  const w = Q.cabW,
    h = Q.cabH,
    pad = 24;
  for (const c of cabsOf(kind, grid)) {
    const on = c.i === picked,
      edge = on ? 9 : c.best ? 7 : 4,
      s = new Shape(),
      a = w / 2 + edge / 2,
      b = h + edge / 2,
      t = -6 + edge / 2;
    s.moveTo(-a, t);
    s.quadraticCurveTo(0, 28 + edge / 2, a, t);
    s.lineTo(a, -b + 14);
    s.quadraticCurveTo(a, -b, a - 14, -b);
    s.lineTo(-a + 14, -b);
    s.quadraticCurveTo(-a, -b, -a, -b + 14);
    s.closePath();
    const geo = new ExtrudeGeometry(s, { depth: D * 1.7, bevelEnabled: false, curveSegments: 18 }),
      FW = w + pad * 2,
      FH = h + pad * 2 + 20;
    const tex = face(FW, FH, (q) => {
      q.fillStyle = C.ink;
      q.fillRect(0, 0, FW, FH);
      q.translate(FW / 2, pad + 20);
      const p = new Path2D(cabPath(w, h));
      q.fillStyle = on && kind === 'give' ? C.sun : c.fill;
      q.fill(p);
      q.strokeStyle = C.ink;
      q.lineWidth = edge;
      q.lineJoin = 'round';
      q.stroke(p);
      q.fillStyle = C.ink;
      q.textAlign = 'center';
      q.font = `800 ${Q.top}px ${FONT}`;
      q.fillText(c.top, 0, h * 0.46, w - 12);
      q.font = `${c.tall ? 800 : 650} ${Q.sub}px ${FONT}`;
      q.fillText(c.sub, 0, h * 0.46 + Q.sub + 6, w - 12);
    });
    const uv = geo.attributes.uv!,
      ps = geo.attributes.position!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + FW / 2) / FW, 1 - (pad + 20 - ps.getY(i)) / FH);
    const g = new Group(),
      m = new Mesh(geo, [flat('#fff', { map: tex }), side]);
    m.position.z = 8;
    m.userData.cab = c.i;
    g.add(m);
    if (c.best) {
      const pole = new Mesh(new BoxGeometry(4, 40, 4).translate(0, 32, 18), ink),
        f = new Shape().moveTo(0, 0).lineTo(34, 10).lineTo(0, 20),
        flag = new Mesh(new ExtrudeGeometry(f, { depth: 3, bevelEnabled: false }).translate(2, 32, 17), flat(C.paper));
      g.add(pole, flag);
    }
    group.add(g);
    cabs.push(g);
  }
  const hub = new Mesh(new CylinderGeometry(Q.hub + 6, Q.hub + 6, D * 2.4, 56).rotateX(Math.PI / 2), [side, ink, ink]);
  hub.position.set(0, cy, D * 0.7);
  group.add(hub);
  const cap = new Mesh(
    new CircleGeometry(Q.hub - 4, 56),
    flat('#fff', {
      map: face(
        100,
        100,
        (q) => {
          q.fillStyle = kind === 'hours' ? C.pink : C.sun;
          q.fillRect(0, 0, 100, 100);
          q.fillStyle = C.ink;
          q.textAlign = 'center';
          q.font = `800 23px ${FONT}`;
          q.fillText(Q.hubText[0], 50, 47);
          q.fillText(Q.hubText[1], 50, 72);
        },
        4,
      ),
    }),
  );
  cap.position.set(0, cy, D * 1.95);
  group.add(cap);
  return { group, turn, cabs, kind, ring };
}

export type Track = {
  mesh: Mesh;
  x: number;
  y: (h: number) => number;
  high: (h: number) => number;
  platform: { from: number; to: number };
};
/** The coaster is the next 24 hours. High track means dirty power (SPEC 5.4). */
export function buildCoaster(
  grid: Grid,
  W: number,
  H: number,
  total: number,
  best: { start: number; length: number },
): Track {
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v),
    x = W / 2 + Math.max(96, W * 0.145),
    from = H * 0.15,
    to = total - H * 0.15,
    y = (h: number) => from + (h / 23) * (to - from);
  const high = (h: number) => {
    const i = Math.min(22, Math.max(0, Math.floor(h))),
      k = clamp(h - i),
      s = k * k * (3 - 2 * k);
    return H * (0.07 + 0.34 * ((v[i]! + (v[i + 1]! - v[i]!) * s - lo) / Math.max(1, hi - lo)));
  };
  const parts: [BufferGeometry, string | Color][] = [],
    N = 23 * 14,
    tones = { clean: C.mint, middle: C.sun, dirty: C.coral };
  for (const dx of [-15, 15])
    parts.push([
      new TubeGeometry(
        new CatmullRomCurve3(Array.from({ length: N + 1 }, (_, k) => new Vector3(x + dx, high(k / 14), y(k / 14)))),
        N,
        4.5,
        6,
      ),
      C.paper,
    ]);
  parts.push([
    new TubeGeometry(
      new CatmullRomCurve3(Array.from({ length: N + 1 }, (_, k) => new Vector3(x, high(k / 14) - 13, y(k / 14)))),
      N,
      6,
      6,
    ),
    C.ink,
  ]);
  for (let k = 0; k <= N; k += 3) {
    const h = k / 14;
    parts.push([new BoxGeometry(38, 3, 8).translate(x, high(h), y(h)), C.paper]);
  }
  for (let h = 0; h < 24; h++) {
    const c = tones[tierOf(v[h]!, lo, hi)],
      top = high(h) - 8;
    for (const dx of [-17, 17])
      parts.push([new BoxGeometry(9, top, 9, 1, 6, 1).translate(x + dx, top / 2, y(h)), dx < 0 ? c : shade(c, 0.8)]);
    for (let u = 60; u < top - 20; u += 90) parts.push([new BoxGeometry(36, 5, 5).translate(x, u, y(h)), c]);
    parts.push([new BoxGeometry(56, 6, 26).translate(x, 3, y(h)), C.ink]);
  }
  const a = y(best.start - 0.1),
    b = y(Math.min(23, best.start + best.length));
  for (let k = 0; k < 10; k++) {
    const z = a + ((b - a) * (k + 0.5)) / 10,
      hh = high(((z - from) / (to - from)) * 23) - 6;
    parts.push([new BoxGeometry(46, 8, (b - a) / 10 - 3).translate(x - 46, hh, z), C.mint]);
    if (k % 3 === 0) parts.push([new BoxGeometry(6, hh, 6, 1, 4, 1).translate(x - 64, hh / 2, z), C.mint]);
  }
  const mesh = new Mesh(painted(parts), onRoad(flat('#fff', { vertexColors: true })));
  mesh.frustumCulled = false;
  return { mesh, x, y, high, platform: { from: best.start, to: best.start + best.length } };
}
export function buildCart() {
  const g = new Group(),
    box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => {
      const m = new Mesh(
        new BoxGeometry(w, h, d),
        [shade(c, 0.82), shade(c, 0.82), c, c, c, c].map((k) => flat(k)),
      );
      m.position.set(x, y, z);
      g.add(m);
    };
  for (const z of [-46, 40]) {
    box(50, 26, 74, C.pink, 0, 22, z);
    box(54, 7, 78, C.ink, 0, 7, z);
    box(50, 24, 8, C.pink, 0, 44, z + 30);
    for (const [dx, c] of [
      [-12, C.ink],
      [12, C.paper],
    ] as const) {
      box(16, 20, 16, c, dx, 45, z);
    }
  }
  box(10, 6, 16, C.ink, 0, 10, -3);
  return g;
}
export function buildEdges(W: number, H: number, total: number) {
  const stripes: [BufferGeometry, string][] = [],
    flags: [BufferGeometry, string][] = [],
    cols = [C.coral, C.sun, C.mint, C.pink, C.paper, C.sky],
    from = Math.floor((-6 * H) / 48) * 48;
  for (let y = from; y < total + H * 0.2; y += 48)
    for (const s of [-1, 1])
      stripes.push([
        new PlaneGeometry(16, 48, 1, 2).rotateX(-Math.PI / 2).translate(s * (W / 2 + 8), 0, y + 24),
        (((y / 48) % 2) + 2) % 2 ? C.paper : C.coral,
      ]);
  for (let y = Math.floor((-2.4 * H) / 64) * 64, k = 0; y < total; y += 64, k++)
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + 18),
        g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute([x, 1, y + 3, x, 1, y + 57, x, 0.12, y + 30], 3));
      flags.push([g, cols[(k + (s > 0 ? 2 : 0)) % 6]!]);
      flags.push([new BoxGeometry(3.5, 1.06, 3.5).translate(x, 0.53, y), C.paper]);
    }
  const a = new Mesh(painted(stripes), onRoad(flat('#fff', { vertexColors: true }))),
    b = new Mesh(painted(flags), onRoad(flat('#fff', { vertexColors: true, side: DoubleSide })));
  a.frustumCulled = b.frustumCulled = false;
  return { stripes: a, flags: b };
}
export function buildClouds(dirty: number) {
  const clean = new Color(C.paper),
    gray = new Color('#B7A493'),
    list: Mesh[] = [];
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647,
    mat = flat(clean.lerp(gray, clamp((dirty - 0.4) / 0.6))),
    n = Math.round(22 + dirty * 22);
  for (let i = 0; i < n; i++) {
    const s = 0.05 + rnd() * 0.075,
      g = mergeGeometries(
        (
          [
            [0, 0, 1],
            [1.05, 0.15, 0.72],
            [-1.05, 0.2, 0.66],
            [0.4, -0.45, 0.75],
            [-0.45, -0.35, 0.6],
          ] as const
        ).map(([dx, dz, k]) => new CircleGeometry(s * k, 26).rotateX(-Math.PI / 2).translate(dx * s, 0, dz * s)),
      )!,
      m = new Mesh(g, mat);
    m.userData = { x: (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 1.7), z: rnd(), s, d: 0.4 + rnd() * 0.5 };
    list.push(m);
  }
  return list;
}

/** Little paper power plants beside the road. How many of each there are follows the mix. */
export type Plant = { group: Group; rotor: Group | null; x: number; y: number };
function plant(f: Fuel) {
  const g = new Group();
  let rotor: Group | null = null;
  const cut = (s: Shape, c: string, z = 0, d = 10) => {
      const m = new Mesh(new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }), [
        flat(c),
        flat(C.ink),
      ]);
      m.position.z = z;
      g.add(m);
      return m;
    },
    box = (x: number, y: number, w: number, h: number) =>
      new Shape()
        .moveTo(x, y)
        .lineTo(x + w, y)
        .lineTo(x + w, y + h)
        .lineTo(x, y + h)
        .closePath();
  const puff = (x: number, y: number, r: number, c = C.paper) => {
    for (const [dx, dy, k] of [
      [0, 0, 1],
      [0.9, 0.5, 0.8],
      [1.9, 0.9, 0.6],
    ] as const)
      cut(new Shape().absarc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2), c, -4, 4);
  };
  if (f === 'nuclear') {
    for (const x of [-46, 44]) {
      const s = new Shape().moveTo(x - 42, 0);
      s.quadraticCurveTo(x - 14, 70, x - 26, 118);
      s.lineTo(x + 26, 118);
      s.quadraticCurveTo(x + 14, 70, x + 42, 0);
      cut(s, C.paper, x > 0 ? 8 : 0);
      puff(x, 136, 22);
    }
    cut(box(-20, 0, 40, 34), C.sky, 20);
  } else if (f === 'gas') {
    cut(box(-60, 0, 120, 46), C.sun);
    cut(box(-44, 46, 18, 84), C.paper);
    cut(box(-6, 46, 18, 64), C.paper);
    cut(box(30, 0, 40, 74), C.pink, 8);
    puff(-34, 146, 13);
  } else if (f === 'coal') {
    const s = new Shape()
      .moveTo(-70, 0)
      .lineTo(-70, 50)
      .lineTo(-40, 74)
      .lineTo(-40, 50)
      .lineTo(-10, 74)
      .lineTo(-10, 50)
      .lineTo(20, 74)
      .lineTo(20, 0);
    cut(s, C.coral);
    cut(box(30, 0, 22, 140), C.paper);
    puff(42, 160, 18, '#8C7B6E');
  } else if (f === 'solar') {
    for (const x of [-60, 0, 60]) {
      const s = new Shape()
        .moveTo(x - 30, 14)
        .lineTo(x + 20, 14)
        .lineTo(x + 32, 62)
        .lineTo(x - 18, 62)
        .closePath();
      cut(s, C.sky);
      cut(box(x - 3, 0, 6, 16), C.paper, -2);
    }
  } else if (f === 'wind') {
    cut(new Shape().moveTo(-6, 0).lineTo(6, 0).lineTo(3, 150).lineTo(-3, 150).closePath(), C.paper);
    rotor = new Group();
    for (let i = 0; i < 3; i++) {
      const m = new Mesh(
        new ExtrudeGeometry(new Shape().moveTo(-5, 0).lineTo(5, 0).lineTo(9, 22).lineTo(0, 88).closePath(), {
          depth: 5,
          bevelEnabled: false,
        }),
        [flat(C.paper), flat(C.ink)],
      );
      m.rotation.z = (i * Math.PI * 2) / 3;
      rotor.add(m);
    }
    rotor.position.set(0, 150, 14);
    g.add(rotor);
  } else if (f === 'hydro') {
    const s = new Shape().moveTo(-76, 0).lineTo(-60, 80).lineTo(60, 80).lineTo(76, 0);
    cut(s, C.paper);
    for (const x of [-36, 0, 36]) cut(box(x - 8, 0, 16, 56), C.sky, 8, 6);
  } else {
    cut(box(-40, 0, 80, 50), C.lime);
    cut(box(10, 50, 16, 60), C.paper);
    puff(18, 124, 12);
  }
  return { g, rotor };
}
export function buildPlants(grid: Grid, W: number, H: number, total: number): Plant[] {
  const mix = Object.entries(grid.now.mix) as [Fuel, number][],
    n = Math.max(8, Math.round(total / (H * 0.62))),
    have = new Map<Fuel, number>(),
    out: Plant[] = [];
  for (let i = 0; i < n; i++) {
    // Whoever is furthest behind their share goes next, so the row keeps the same proportions as the mix.
    const f = mix
      .map(([k, v]) => [k, v * (i + 1) - (have.get(k) ?? 0) * 100] as const)
      .sort((a, b) => b[1] - a[1])[0]![0];
    have.set(f, (have.get(f) ?? 0) + 1);
    const { g, rotor } = plant(f),
      k = (H * 0.155) / 160,
      island = new Mesh(new CylinderGeometry(108, 108, 12, 40).scale(1, 1, 0.55), [
        flat(C.ink),
        flat(C.lime),
        flat(C.ink),
      ]),
      hold = new Group();
    island.position.y = -6;
    g.position.z = -4;
    hold.add(island, g);
    hold.scale.setScalar(k);
    out.push({ group: hold, rotor, x: -(W / 2 + H * 0.19), y: -H * 0.4 + (i * (total + H * 0.2)) / n });
  }
  return out;
}
export const hourName = (grid: Grid, h: number) => clock(grid.next24[clamp(Math.round(h), 0, 23)]!.at);
export function toss(o: { traverse(f: (x: unknown) => void): void }) {
  o.traverse((x) => {
    const m = x as Mesh;
    m.geometry?.dispose();
    for (const t of [m.material].flat() as (Material & { map?: { dispose(): void } })[])
      if (t && t !== (holeMat as Material)) {
        t.map?.dispose();
        t.dispose();
      }
  });
}
