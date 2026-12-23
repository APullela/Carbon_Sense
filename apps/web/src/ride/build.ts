/** Everything that stands on the road: the big letters with their lamps, the boards, the wheels, and the lights along the edge. */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  FrontSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  NoBlending,
  Object3D,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clock, type Grid } from '@cs/grid';
import { clamp } from '@/lib/env';
import type { Chunk, Track } from './coaster';
import glyphs from './glyphs.json';
import { glow, type Lamp } from './glow';
import { C, flat, lit, painted, printed, shade, slices, type Piece } from './paper';
import { onRoad, roadDepth, U } from './shape';
import { cabAt, cabPath, cabsOf, WHEELS, type WheelKind } from './wheel-shape';

export { C, flat };
const font = new Font(glyphs as unknown as FontData),
  bulbsOf = glyphs.glyphs as Record<string, { b: number[] }>;
/** Where the letters stand inside their line, from the font's own numbers. */
export const ASCENT = 0.99,
  LINE = 1.262;

export type Letter = { ch: string; x: number; y: number; w: number };
export type Lettering = { size: number; letters: Letter[]; x0: number; x1: number; base: number; top: number };
/** Where the browser really put each letter, so wrapping and spacing come along. */
export function readWord(el: HTMLElement, main: DOMRect): Lettering {
  const node = el.firstChild as Text,
    size = parseFloat(getComputedStyle(el).fontSize),
    r = document.createRange(),
    letters: Letter[] = [];
  for (let i = 0; i < node.length; i++) {
    if (!node.data[i]!.trim()) continue;
    r.setStart(node, i);
    r.setEnd(node, i + 1);
    const q = r.getBoundingClientRect();
    letters.push({
      ch: node.data[i]!,
      x: q.left - main.left,
      y: q.top - main.top + ASCENT * size + (q.height - LINE * size) / 2,
      w: q.width,
    });
  }
  return {
    size,
    letters,
    x0: Math.min(...letters.map((l) => l.x)),
    x1: Math.max(...letters.map((l) => l.x + l.w)),
    base: Math.max(...letters.map((l) => l.y)),
    top: Math.min(...letters.map((l) => l.y)) - size * 0.8,
  };
}
export type Word3 = { group: Group; face: MeshLambertMaterial; lamps: InstancedMesh; halo: ReturnType<typeof glow> };
const bulb = new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
/** Thick cream letters with brass sides and a row of lamps down the middle of every stroke. Its origin is the middle of the lowest line. */
export function buildWord(w: Lettering, cx: number): Word3 {
  const g = mergeGeometries(
      w.letters.map((l) =>
        new TextGeometry(l.ch, {
          font,
          size: w.size,
          depth: 1,
          curveSegments: 8,
          bevelEnabled: true,
          bevelSize: w.size * 0.012,
          bevelOffset: -w.size * 0.012,
          bevelThickness: 0.07,
          bevelSegments: 2,
        }).translate(l.x - cx, w.base - l.y, -1),
      ),
      false,
    )!,
    n = g.attributes.normal!,
    idx: number[][] = [[], []];
  for (let v = 0; v < n.count; v += 3) idx[Math.abs(n.getZ(v)) > 0.9 ? 0 : 1]!.push(v, v + 1, v + 2);
  g.setIndex([...idx[0]!, ...idx[1]!]);
  g.clearGroups();
  g.addGroup(0, idx[0]!.length, 0);
  g.addGroup(idx[0]!.length, idx[1]!.length, 1);
  const face = lit(C.cream, { emissive: C.cream, emissiveIntensity: 0 }),
    m = new Mesh(g, [face, lit(C.brass, { emissive: '#7A3F12', emissiveIntensity: 0.12 })]);
  m.scale.z = w.size * 0.2;
  m.castShadow = m.receiveShadow = true;
  const spots: { x: number; y: number }[] = [];
  for (const l of w.letters) {
    const b = bulbsOf[l.ch]?.b ?? [];
    for (let i = 0; i < b.length; i += 2)
      spots.push({ x: l.x - cx + (b[i]! * w.size) / 1000, y: w.base - l.y + (b[i + 1]! * w.size) / 1000 });
  }
  const lamps = new InstancedMesh(bulb, lit('#FFC765', { emissive: '#FFAA33', emissiveIntensity: 0.35 }), spots.length),
    o = new Object3D(),
    r = w.size * 0.031;
  spots.forEach((s, i) => {
    o.position.set(s.x, s.y, w.size * 0.012);
    o.scale.set(r, r, r * 0.9);
    o.updateMatrix();
    lamps.setMatrixAt(i, o.matrix);
  });
  lamps.frustumCulled = false;
  const halo = glow(spots.map((s, i): Lamp => ({ x: s.x, y: s.y, z: w.size * 0.06, r: w.size * 0.16, p: i * 0.35 }))),
    group = new Group();
  group.add(m, lamps, halo);
  return { group, face, lamps, halo };
}

const holeMat = new ShaderMaterial({
  vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // Black at a low strength over the real page: at night the cards are a little dimmer, like everything else.
  fragmentShader: 'uniform float uGlow;void main(){gl_FragColor=vec4(0.,0.,.004,uGlow*.045);}',
  uniforms: { uGlow: U.uGlow },
  blending: NoBlending,
  // The board right behind it gets very close when the page folds flat, so the hole always wins.
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -12,
});
/** A window in the drawing. The real piece of the page shows through it, so its text and buttons are the browser's own. */
export const hole = (w: number, h: number) => new Mesh(new PlaneGeometry(w, h).translate(0, h / 2, 0), holeMat);
/** The board behind a card: a wooden slab with a brass strip on top, and two legs. */
export function easel(w: number, h: number) {
  const g = new Group(),
    solid = (list: [BufferGeometry, string | Color][]) => {
      const m = new Mesh(painted(list, true), lit('#fff', { vertexColors: true }));
      m.castShadow = m.receiveShadow = true;
      return m;
    },
    leg = new Shape()
      .moveTo(0, 0)
      .lineTo(h * 0.5, 0)
      .lineTo(0, h * 0.7);
  g.add(
    solid([
      [new BoxGeometry(w + 12, h + 12, 20).translate(0, h / 2, -10.6), C.ink],
      [new BoxGeometry(w + 20, 7, 26).translate(0, h + 8, -10.5), C.brass],
      ...[-w * 0.32, w * 0.32].map((x): [BufferGeometry, string] => [
        new ExtrudeGeometry(leg, { depth: 10, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x, 0, -20),
        C.wood,
      ]),
    ]),
  );
  return g;
}
/** A dark show board with a row of lamps round it, for the words that lead each stop. */
export function rail(w: number, h: number) {
  const g = new Group(),
    solid = (geo: BufferGeometry, c: string) => {
      const m = new Mesh(geo, lit(c));
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    },
    p = 13;
  solid(new BoxGeometry(w + p * 2, h + p * 2, 18).translate(0, h / 2, -10), '#22335C');
  solid(new BoxGeometry(w + p * 2 + 8, h + p * 2 + 8, 8).translate(0, h / 2, -21), C.brass);
  for (const x of [-w * 0.36, w * 0.36]) solid(new BoxGeometry(14, h * 0.8, 12).translate(x, h * 0.3, -32), C.wood);
  const spots: [number, number][] = [],
    nx = Math.max(2, Math.round((w + p) / 34)),
    ny = Math.max(2, Math.round((h + p) / 34));
  // None along the bottom, where the board touches the road.
  for (let i = 0; i <= nx; i++) spots.push([(i / nx - 0.5) * (w + p), h + p / 2]);
  for (let i = 1; i < ny; i++) for (const x of [-1, 1]) spots.push([(x * (w + p)) / 2, -p / 2 + (i / ny) * (h + p)]);
  const lamps = new InstancedMesh(bulb, lit('#FFC765', { emissive: '#FFAA33', emissiveIntensity: 0.4 }), spots.length),
    o = new Object3D();
  spots.forEach(([x, y], i) => {
    o.position.set(x, y, -1);
    o.scale.setScalar(4.4);
    o.updateMatrix();
    lamps.setMatrixAt(i, o.matrix);
  });
  lamps.frustumCulled = false;
  g.add(lamps, glow(spots.map(([x, y], i) => ({ x, y, z: 4, r: 24, p: i * 0.5 }))));
  return g;
}
/** A sign that turns its letters over like a station board. */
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
const WORD = '"Tilt Warp","Arial Black",sans-serif';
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
    ink = C.cream,
    side = C.brass,
    edgeMat = lit('#2A3C66');
  // All beams that move together are one shape, so a whole wheel is drawn in a few strokes.
  const still: Piece[] = [],
    turning: Piece[] = [],
    two = [side, side, side, side, ink, ink],
    beam = (x1: number, y1: number, x2: number, y2: number, w: number, z: number, to: Piece[], d = D * 0.6) => {
      to.push([
        new BoxGeometry(Math.hypot(x2 - x1, y2 - y1) + w, w, d)
          .rotateZ(Math.atan2(y2 - y1, x2 - x1))
          .translate((x1 + x2) / 2, (y1 + y2) / 2, z),
        two,
      ]);
    },
    solid = (list: Piece[], to: Group) => {
      const m = new Mesh(painted(list, true), lit('#fff', { vertexColors: true }));
      m.castShadow = m.receiveShadow = true;
      to.add(m);
    };
  for (const z of [-D * 1.6, D * 0.2]) {
    beam(0, cy, -Q.foot, 0, 14, z, still);
    beam(0, cy, Q.foot, 0, 14, z, still);
  }
  beam(-Q.foot - 50, 0, Q.foot + 50, 0, 14, -D * 0.7, still, D * 3);
  still.push([
    new CylinderGeometry(Q.hub + 6, Q.hub + 6, D * 2.4, 48).rotateX(Math.PI / 2).translate(0, cy, D * 0.7),
    [side, ink, ink],
  ]);
  solid(still, group);
  turn.position.set(0, cy, 0);
  group.add(turn);
  for (const r of [Q.ring, Q.inner]) {
    const s = new Shape().absarc(0, 0, r + 5, 0, Math.PI * 2);
    s.holes.push(new Path().absarc(0, 0, r - 5, 0, Math.PI * 2, true));
    turning.push([
      new ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -D * 0.6),
      [ink, side],
    ]);
  }
  for (let i = 0; i < 8; i++) {
    const [x, y] = cabAt(kind, i, 0);
    beam(0, 0, x, -y, 7, 2, turning);
  }
  solid(turning, turn);
  // Lamps round the ring and along every spoke. After dark this is the brightest thing for miles.
  const bulbs: [BufferGeometry, string][] = [],
    shine: Lamp[] = [],
    lamp = (x: number, y: number, r: number, c: string, i: number) => {
      bulbs.push([new SphereGeometry(r, 8, 6).translate(x, y, D * 0.55), c]);
      shine.push({ x, y, z: D * 0.75, r: r * 6.4, c, p: i * 0.6 });
    };
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * Math.PI * 2;
    lamp(Math.sin(a) * Q.ring, Math.cos(a) * Q.ring, 4.6, i % 2 ? '#FFB84D' : '#FFE9C0', i);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    lamp(Math.sin(a) * Q.inner, Math.cos(a) * Q.inner, 3.8, i % 2 ? '#FF8A5C' : '#FFE9C0', i);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const r of [0.74, 0.86]) lamp(Math.sin(a) * Q.arm * r, Math.cos(a) * Q.arm * r, 3.6, '#FFD08A', i);
  }
  const ring = new Mesh(
    painted(bulbs, true),
    lit('#fff', { vertexColors: true, emissive: '#FFB84D', emissiveIntensity: 0.4 }),
  );
  turn.add(ring, glow(shine));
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
      m = new Mesh(geo, [printed(tex), edgeMat]);
    m.castShadow = m.receiveShadow = true;
    m.position.z = 8;
    m.userData.cab = c.i;
    g.add(m);
    if (c.best) {
      const pole = new Mesh(new BoxGeometry(4, 40, 4).translate(0, 32, 18), lit(ink)),
        f = new Shape().moveTo(0, 0).lineTo(34, 10).lineTo(0, 20),
        flag = new Mesh(new ExtrudeGeometry(f, { depth: 3, bevelEnabled: false }).translate(2, 32, 17), lit(C.red));
      g.add(pole, flag);
    }
    group.add(g);
    cabs.push(g);
  }
  const cap = new Mesh(
    new CircleGeometry(Q.hub - 4, 56),
    printed(
      face(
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
    ),
  );
  cap.position.set(0, cy, D * 1.95);
  group.add(cap);
  return { group, turn, cabs, kind, ring };
}

/** The curb, the posts with strings of lamps and flags between them, and the hours painted on the road. */
export function buildEdges(grid: Grid, W: number, H: number, G: number, total: number, t: Track) {
  const u = G / 900,
    from = -6 * H,
    end = total + H * 0.2,
    curb: [BufferGeometry, string | Color][] = [],
    posts: [BufferGeometry, string | Color][] = [],
    lamps: Lamp[] = [],
    balls: [number, number, number][] = [],
    cols = [C.coral, C.sun, C.mint, C.pink, C.cream, C.sky],
    piece = 48;
  for (let y = Math.floor(from / piece) * piece; y < end; y += piece)
    for (const s of [-1, 1])
      curb.push(
        [
          new BoxGeometry(17, 9 * u, piece, 1, 1, 2).translate(s * (W / 2 + 8.5), 0, y + piece / 2),
          (((y / piece) % 2) + 2) % 2 ? C.cream : C.red,
        ],
        // The road is a thick plank, so its side shows where the land is lower.
        [new BoxGeometry(5, 34 * u, piece, 1, 1, 2).translate(s * (W / 2 + 13), -20 * u, y + piece / 2), '#6B4530'],
      );
  const gap = 190 * u,
    tall = 74 * u,
    x = W / 2 + 13;
  for (let y = Math.floor((-3 * H) / gap) * gap, k = 0; y < end; y += gap, k++)
    for (const s of [-1, 1]) {
      posts.push(
        [new CylinderGeometry(2.6 * u, 3.4 * u, tall, 6).translate(s * x, tall / 2, y), C.cream],
        [new SphereGeometry(6 * u, 10, 8).translate(s * x, tall + 4 * u, y), C.sun],
      );
      lamps.push({ x: s * x, y: tall + 4 * u, z: y, r: 58 * u, c: '#FFC06A' });
      // A wire hangs between two posts. Lamps sit on it, and small flags hang from it.
      for (let i = 1; i < 8; i++) {
        const f = i / 8,
          yy = y + f * gap,
          h = tall - Math.sin(Math.PI * f) * 26 * u;
        balls.push([s * x, h - 3 * u, yy]);
        lamps.push({ x: s * x, y: h - 3 * u, z: yy, r: 24 * u, c: i % 2 ? '#FFB347' : '#FFE0A6' });
        const g = new BufferGeometry(),
          a = 10 * u;
        g.setAttribute(
          'position',
          new Float32BufferAttribute([s * x, h, yy - a, s * x, h, yy + a, s * x, h - 19 * u, yy], 3),
        );
        g.setAttribute('normal', new Float32BufferAttribute([s, 0, 0, s, 0, 0, s, 0, 0], 3));
        posts.push([g, cols[(k * 7 + i + (s > 0 ? 2 : 0)) % 6]!]);
      }
    }
  const mesh = (list: typeof curb, two = false): Chunk[] => {
      const mat = onRoad(lit('#fff', { vertexColors: true, side: two ? DoubleSide : FrontSide }), '', 'lit');
      return slices(painted(list, true), H * 0.6).map(({ g, y0, y1 }) => {
        const o = new Mesh(g, mat);
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        o.customDepthMaterial = roadDepth;
        return { o, y0, y1 };
      });
    },
    small = new IcosahedronGeometry(3.6 * u, 0),
    glass = onRoad(lit('#FFE3A6', { emissive: '#FFB347', emissiveIntensity: 0.5 }), '', 'lit'),
    o = new Object3D(),
    rows = new Map<number, typeof balls>(),
    bulbs: Chunk[] = [];
  for (const b of balls) {
    const k = Math.floor(b[2] / (H * 0.6)),
      l = rows.get(k);
    if (l) l.push(b);
    else rows.set(k, [b]);
  }
  for (const [k, l] of rows) {
    const m = new InstancedMesh(small, glass, l.length);
    l.forEach((b, i) => {
      o.position.set(...b);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.frustumCulled = false;
    bulbs.push({ o: m, y0: k * H * 0.6, y1: (k + 1) * H * 0.6 });
  }
  // The road runs through 24 hours, and each one is painted where it starts.
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 6 * 96;
  const q = cv.getContext('2d')!;
  q.fillStyle = '#FFF3DC';
  q.textBaseline = 'middle';
  q.font = `58px ${WORD}`;
  const marks: BufferGeometry[] = [];
  grid.next24.forEach((h, i) => {
    const cx = i % 4,
      cy = Math.floor(i / 4),
      w = 150 * u,
      ph = (w * 96) / 256;
    q.fillText(clock(h.at), cx * 256 + 8, cy * 96 + 50);
    const g = new PlaneGeometry(w, ph, 1, 2)
        .rotateX(-Math.PI / 2)
        .translate(-W * (W < 600 ? 0.4 : 0.5) + 34 * u + w / 2, 0.9, t.y(i)),
      uv = g.attributes.uv!;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k)) / 4, 1 - (cy + 1 - uv.getY(k)) / 6);
    marks.push(g);
  });
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 12;
  const hours = new Mesh(
    mergeGeometries(marks)!,
    onRoad(
      lit('#fff', {
        map,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
      '',
      'marks',
    ),
  );
  hours.frustumCulled = false;
  hours.renderOrder = 1;
  return { hours, curb: mesh(curb), stand: [...mesh(posts, true), ...bulbs], shine: glow(lamps, true) };
}
/** The cable that runs from the meter along the whole road. Light runs through it, faster when the page works harder. */
export function buildCable(W: number, H: number, G: number, total: number, fromX: number, fromY: number) {
  const u = G / 900,
    x = W / 2 - 24 * u,
    pts: Vector3[] = [
      new Vector3(fromX, 5 * u, fromY - 10 * u),
      new Vector3(fromX + 40 * u, 5 * u, fromY + 60 * u),
      new Vector3(x - 60 * u, 5 * u, fromY + 120 * u),
    ];
  for (let y = fromY + 200 * u; y < total; y += 0.22 * H)
    pts.push(new Vector3(x + Math.sin(y / (0.4 * H)) * 7 * u, 5 * u, y));
  const g = new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 7, 5.5 * u, 7),
    m = new Mesh(
      g,
      onRoad(
        lit('#1A2747'),
        '',
        'cable',
        'float run=fract(vRoad.z*.0032-uTime*(.16+uLoad*1.4));float hot=smoothstep(.8,1.,run);outgoingLight+=mix(vec3(1.,.62,.2),vec3(1.,.28,.1),uLoad)*hot*(.7+uLoad)*uBend;',
      ),
    );
  m.frustumCulled = false;
  m.castShadow = true;
  m.customDepthMaterial = roadDepth;
  return m;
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
