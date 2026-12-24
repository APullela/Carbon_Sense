/** Everything that stands on the road: the big letters with their lamps, the boards, the wheels, and the lights along the edge. */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NoBlending,
  Object3D,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  ShapeGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clock, type Grid } from '@cs/grid';
import { clamp } from '@/lib/env';
import type { Chunk, Track } from './coaster';
import glyphs from './glyphs.json';
import { glow, type Lamp } from './glow';
import { C, flat, lit, matte, painted, printed, slices, type Piece } from './paper';
import { ease, onRoad, roadDepth, U } from './shape';
import { cabAt, cabPath, cabsOf, WHEELS, type WheelKind } from './wheel-shape';

export { C, flat };
const font = new Font(glyphs as unknown as FontData);
/** Where the letters stand inside their line, from the font's own numbers. */
export const ASCENT = 0.878,
  LINE = 1.088;

export type Letter = { ch: string; x: number; y: number; w: number };
export type Lettering = { size: number; letters: Letter[]; x0: number; x1: number; base: number; top: number };
/** The same letters on one line: where each one goes, measured from the middle of that line, and how long the line is. */
export function oneLine(w: Lettering) {
  const at: number[] = [];
  let end = 0,
    row = NaN,
    from = 0;
  for (const l of w.letters) {
    if (Math.abs(l.y - row) > 2 || Number.isNaN(row)) {
      from = l.x - (Number.isNaN(row) ? 0 : end + w.size * 0.27);
      row = l.y;
    }
    at.push(l.x - from);
    end = l.x + l.w - from;
  }
  return { at: at.map((x) => x - end / 2), w: end };
}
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
export type Word3 = {
  group: Group;
  face: MeshLambertMaterial;
  side: MeshStandardMaterial;
  /** The plate the title is written on. It has the color of its own road, so the letters can be read in front of anything. */
  plate: Mesh;
  /** 0: where the page has the letters, maybe on two lines. 1: all on one line. */
  line: ((e: number) => void) | null;
};
const bulb = new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
/**
 * Thick letters with a plain, quiet face, so they are easy to read, and glowing sides that show how thick they are.
 * Their color depends on the road they stand on. The origin is the middle of the lowest line.
 */
/** Cutting a letter out of the font takes a few thousandths of a second, so each one is cut once, at size 1, and copied after that. */
const cut = new Map<string, BufferGeometry>();
function letter(ch: string) {
  const had = cut.get(ch);
  if (had) return had;
  const g = new TextGeometry(ch, {
    font,
    size: 1,
    depth: 1,
    curveSegments: 10,
    bevelEnabled: true,
    bevelSize: 0.024,
    bevelOffset: -0.024,
    bevelThickness: 0.1,
    bevelSegments: 3,
  });
  cut.set(ch, g);
  return g;
}
/** Cuts the letters of all titles ahead of time, a few at a time, so the page can still answer in between. */
export async function cutLetters(words: string[]) {
  let t = performance.now();
  for (const ch of new Set(words.join('').replace(/\s/g, ''))) {
    letter(ch);
    if (performance.now() - t < 8) continue;
    await new Promise((r) => setTimeout(r));
    t = performance.now();
  }
}
export function buildWord(
  w: Lettering,
  cx: number,
  tone: { road: string; word: string; side: string },
  one: number[] | null = null,
): Word3 {
  const g = mergeGeometries(
      w.letters.map((l) =>
        letter(l.ch)
          .clone()
          .scale(w.size, w.size, 1)
          .translate(l.x - cx, w.base - l.y, -1),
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
  const face = matte(tone.word, { emissive: tone.word, emissiveIntensity: 0 }),
    side = lit(tone.side, { emissive: tone.side, emissiveIntensity: 0.5, roughness: 0.18, metalness: 0.25 }),
    m = new Mesh(g, [face, side]);
  m.scale.z = w.size * 0.24;
  m.castShadow = m.receiveShadow = true;
  const group = new Group();
  const long = (one ? Math.max(...one.map((x, i) => x + w.letters[i]!.w)) * 2 : w.x1 - w.x0) + w.size * 0.5,
    low = w.letters.some((l) => /[gpy]/.test(l.ch) && w.base - l.y < 2) ? 0.27 : 0.13,
    high = (one ? 0 : w.base - w.top - w.size * 0.8) + w.size * (0.89 + low),
    r = w.size * 0.12,
    s = new Shape()
      .moveTo(-long / 2 + r, 0)
      .lineTo(long / 2 - r, 0)
      .quadraticCurveTo(long / 2, 0, long / 2, r)
      .lineTo(long / 2, high - r)
      .quadraticCurveTo(long / 2, high, long / 2 - r, high)
      .lineTo(-long / 2 + r, high)
      .quadraticCurveTo(-long / 2, high, -long / 2, high - r)
      .lineTo(-long / 2, r)
      .quadraticCurveTo(-long / 2, 0, -long / 2 + r, 0),
    plate = new Mesh(
      new ExtrudeGeometry(s, {
        depth: w.size * 0.1,
        bevelSize: w.size * 0.03,
        bevelThickness: w.size * 0.03,
        bevelSegments: 4,
        curveSegments: 8,
      }).translate(0, -low * w.size, -w.size * 0.39),
      [
        lit(tone.road, { roughness: 0.32, metalness: 0.1 }),
        lit(tone.road === '#0A3CFF' ? C.sky : C.cobalt, { roughness: 0.2, metalness: 0.4 }),
      ],
    );
  plate.castShadow = plate.receiveShadow = true;
  group.add(m, plate);
  return { group, face, side, plate, line: one && slide(m, w, cx, one) };
}

/** Lets every letter of a merged word slide between its two places. It only works while the page folds. */
function slide(o: Mesh, w: Lettering, cx: number, one: number[]) {
  const p = o.geometry.attributes.position!,
    was = (p.array as Float32Array).slice(),
    ends: number[] = [];
  let n = 0,
    old = -1;
  for (const l of w.letters) ends.push((n += letter(l.ch).attributes.position!.count));
  return (e: number) => {
    if (e === old) return;
    old = e;
    const a = p.array as Float32Array;
    let v = 0;
    // First to the side and then up, or the two lines would run through each other.
    const side = ease(clamp(e / 0.5)),
      up = ease(clamp((e - 0.42) / 0.5));
    w.letters.forEach((l, i) => {
      const x = (one[i]! - (l.x - cx)) * side,
        y = (l.y - w.base) * up;
      for (; v < ends[i]!; v++) {
        a[v * 3] = was[v * 3]! + x;
        a[v * 3 + 1] = was[v * 3 + 1]! + y;
      }
    });
    p.needsUpdate = true;
    o.geometry.computeBoundingSphere();
  };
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
export const hole = (w: number, h: number) => {
  const m = new Mesh(new PlaneGeometry(w, h).translate(0, h / 2, 0), holeMat);
  m.userData.hole = true;
  return m;
};
/** The real card is a hole in the drawing, so the mirror gets a plain sheet of its color instead. */
const inMirror = (w: number, h: number, c: string) => {
  const m = new Mesh(new PlaneGeometry(w, h).translate(0, h / 2, 1), flat(c));
  m.layers.set(1);
  return m;
};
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
  g.add(inMirror(w, h, '#EDF3FF'));
  g.add(
    solid([
      [new BoxGeometry(w + 12, h + 12, 20).translate(0, h / 2, -10.6), C.ink],
      [new BoxGeometry(w + 20, 7, 26).translate(0, h + 8, -10.5), C.sky],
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
  solid(new BoxGeometry(w + p * 2, h + p * 2, 18).translate(0, h / 2, -10), '#0B31DE');
  solid(new BoxGeometry(w + p * 2 + 8, h + p * 2 + 8, 8).translate(0, h / 2, -21), C.sky);
  g.add(inMirror(w, h, '#0A1C9C'));
  for (const x of [-w * 0.36, w * 0.36]) solid(new BoxGeometry(14, h * 0.8, 12).translate(x, h * 0.3, -32), C.wood);
  const spots: [number, number][] = [],
    nx = Math.max(2, Math.round((w + p) / 34)),
    ny = Math.max(2, Math.round((h + p) / 34));
  // None along the bottom, where the board touches the road.
  for (let i = 0; i <= nx; i++) spots.push([(i / nx - 0.5) * (w + p), h + p / 2]);
  for (let i = 1; i < ny; i++) for (const x of [-1, 1]) spots.push([(x * (w + p)) / 2, -p / 2 + (i / ny) * (h + p)]);
  const lamps = new InstancedMesh(bulb, lit('#F3FF99', { emissive: '#EFFF6A', emissiveIntensity: 0.4 }), spots.length),
    o = new Object3D();
  spots.forEach(([x, y], i) => {
    o.position.set(x, y, -1);
    o.scale.setScalar(4.4);
    o.updateMatrix();
    lamps.setMatrixAt(i, o.matrix);
  });
  lamps.frustumCulled = false;
  const shine = glow(spots.map(([x, y], i) => ({ x, y, z: 4, r: 24, p: i * 0.5 })));
  // So many small lights only make a smear in the road.
  lamps.userData.hole = shine.userData.hole = true;
  g.add(lamps, shine);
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
      e = 1 - (1 - k) ** 3;
    // The old line rolls away and the new one rolls in. Nothing in between may look like a number that isn't true.
    const line = (i: number, y: number, h: number, w: number) => {
      if (k >= 1 || !old[i] || old[i] === text[i]) return q.fillText(text[i]!, W / 2, y, w);
      q.save();
      q.beginPath();
      q.rect(4, y - h * 0.82, W - 8, h * 1.06);
      q.clip();
      q.fillText(old[i]!, W / 2, y - h * 1.1 * e, w);
      q.fillText(text[i]!, W / 2, y + h * 1.1 * (1 - e), w);
      q.restore();
    };
    q.font = `800 ${small ? 24 : 27}px ${FONT}`;
    line(0, small ? 38 : 30, 25, W - 16);
    q.font = `700 17px ${FONT}`;
    line(1, small ? 62 : 51, 17, W - 14);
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
      const k = Math.min(1, (now - at) / 260);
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
const WORD = '"Archivo Title","Arial Black",sans-serif';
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
    ink = C.pale,
    side = C.sky,
    edgeMat = lit('#0B31DE');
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
    lamp(Math.sin(a) * Q.ring, Math.cos(a) * Q.ring, 4.6, i % 2 ? '#F1FF80' : '#DDECFF', i);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    lamp(Math.sin(a) * Q.inner, Math.cos(a) * Q.inner, 3.8, i % 2 ? '#EBFF4F' : '#DDECFF', i);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const r of [0.74, 0.86]) lamp(Math.sin(a) * Q.arm * r, Math.cos(a) * Q.arm * r, 3.6, '#F5FFA9', i);
  }
  const ring = new Mesh(
    painted(bulbs, true),
    lit('#fff', { vertexColors: true, emissive: '#F1FF80', emissiveIntensity: 0.4 }),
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
    // For people who use the keyboard: a frame behind the cabin that's chosen right now.
    const [wide, tall] = [(w + 34) / w, (h + 40) / h];
    for (const [k, color, z] of [
      [1, C.ink, 5],
      [0.62, C.sun, 6],
    ] as const) {
      const f = new Mesh(new ShapeGeometry(s, 18), matte(color));
      f.scale.set(1 + (wide - 1) * k, 1 + (tall - 1) * k, 1);
      f.position.set(0, ((h - 14) / 2) * (tall - 1) * k, z);
      f.visible = false;
      f.userData.halo = true;
      g.add(f);
    }
    g.add(m);
    if (c.best) {
      const pole = new Mesh(new BoxGeometry(4, 40, 4).translate(0, 32, 18), lit(ink)),
        f = new Shape().moveTo(0, 0).lineTo(34, 10).lineTo(0, 20),
        flag = new Mesh(new ExtrudeGeometry(f, { depth: 3, bevelEnabled: false }).translate(2, 32, 17), lit(C.cobalt));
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
          q.fillStyle = C.sun;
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

/** The two bright lines along the road, and the hours painted on it. */
export function buildEdges(
  grid: Grid,
  W: number,
  H: number,
  G: number,
  total: number,
  t: Track,
  ink: (y: number) => string,
) {
  const u = G / 900,
    from = -6 * H,
    end = total + H * 0.2,
    piece = 0.06 * G,
    curb: Piece[] = [],
    line: Piece[] = [];
  for (let y = Math.floor(from / piece) * piece; y < end; y += piece)
    for (const s of [-1, 1]) {
      curb.push(
        [new BoxGeometry(15 * u, 12 * u, piece).translate(s * (W / 2 + 7.5 * u), 0, y + piece / 2), C.pale],
        // The road is a thick plate, so its side shows where the land is lower.
        [new BoxGeometry(6 * u, 60 * u, piece).translate(s * (W / 2 + 12 * u), -34 * u, y + piece / 2), C.ink],
      );
      line.push([new BoxGeometry(8 * u, 6 * u, piece).translate(s * (W / 2 + 7.5 * u), 6 * u, y + piece / 2), C.sun]);
    }
  const mesh = (list: Piece[], mat: Material): Chunk[] =>
      slices(painted(list, true), H * 0.6).map(({ g, y0, y1 }) => {
        const o = new Mesh(g, mat);
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        o.customDepthMaterial = roadDepth;
        return { o, y0, y1 };
      }),
    // Light runs along the edge, faster when the page works harder.
    bright = onRoad(
      lit('#fff', { vertexColors: true }),
      '',
      'edge',
      'float er=fract(vRoad.z*.0011-uTime*(.05+uLoad*.6));outgoingLight=vec3(.79,1.,.0)*(.95+.8*uGlow+(1.6+uLoad*3.)*smoothstep(.78,1.,er));',
      '',
      { haze: 0.5 },
    );
  // The road runs through 24 hours, and each one is painted where it starts.
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 6 * 96;
  const q = cv.getContext('2d')!;
  q.textBaseline = 'middle';
  q.font = `58px ${WORD}`;
  const marks: BufferGeometry[] = [];
  grid.next24.forEach((h, i) => {
    const cx = i % 4,
      cy = Math.floor(i / 4),
      w = 150 * u,
      ph = (w * 96) / 256;
    q.fillStyle = ink(t.y(i));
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
        // Just enough to lie on top of the road. More than that, and the hour shines through the foot of a card in front of it.
        polygonOffsetFactor: -0.25,
        polygonOffsetUnits: -4,
      }),
      '',
      'marks',
    ),
  );
  hours.frustumCulled = false;
  hours.renderOrder = 1;
  return {
    hours,
    curb: [...mesh(curb, onRoad(lit('#fff', { vertexColors: true }), '', 'lit')), ...mesh(line, bright)],
  };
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
        lit('#0A1876'),
        '',
        'cable',
        'float run=fract(vRoad.z*.0032-uTime*(.16+uLoad*1.4));float hot=smoothstep(.8,1.,run);outgoingLight+=mix(vec3(.9,1.,.2),vec3(.79,1.,.05),uLoad)*hot*(.7+uLoad)*uBend;',
      ),
    );
  m.frustumCulled = false;
  m.castShadow = true;
  m.customDepthMaterial = roadDepth;
  return m;
}

export const hourName = (grid: Grid, h: number) => clock(grid.next24[clamp(Math.round(h), 0, 23)]!.at);
/**
 * Old paints wait here while the road is built again. The graphics chip throws a program away with its last paint, and making
 * all of them anew froze the page for almost half a second.
 */
let kept: Material[] | null = null;
export const keep = () => {
  kept ??= [];
};
export const letGo = () => {
  const old = kept;
  kept = null;
  old?.forEach((m) => m.dispose());
};
export function toss(o: { traverse(f: (x: unknown) => void): void }) {
  o.traverse((x) => {
    const m = x as Mesh;
    m.geometry?.dispose();
    // Repeated shapes keep their places and colors in buffers of their own.
    if (x instanceof InstancedMesh) x.dispose();
    for (const t of [m.material].flat() as (Material & { map?: { dispose(): void } })[])
      if (t && t !== (holeMat as Material)) {
        t.map?.dispose();
        if (kept) kept.push(t);
        else t.dispose();
      }
  });
}
