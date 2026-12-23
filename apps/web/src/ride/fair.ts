/**
 * What happens on the road between the stops: the fair's visitors, its stalls, and the pictures painted on the planks.
 * The visitors are decoration. They stand for nobody and count nothing.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { StopId } from '@/content/stops';
import { clamp } from '@/lib/env';
import type { Chunk } from './coaster';
import { glow, type Lamp } from './glow';
import { C, dice, lit, painted, shade, type Piece } from './paper';
import { bend, onRoad, PLANKS, roadDepth } from './shape';

/** An open part of the road, between the last card of one stop and the big word of the next. */
export type Gap = { from: number; to: number; edge: number; next: StopId | null; color: string };

const SHIRTS = ['#E2573F', '#F2B441', '#3F8FCB', '#4DAF84', '#EF86A9', '#F5EBD6', '#7FB043', '#E98A3C', '#5A6FB5'],
  PANTS = ['#26375E', '#3B4A6B', '#6B4A33', '#8A94A6', '#2F5D57', '#B98A55'],
  SKIN = ['#F6CFAE', '#E3AC82', '#C98A5E', '#9A6340', '#6E452E', '#F0BE98'],
  HAIR = ['#2A1D18', '#4B2F20', '#8A5A2C', '#C99A4B', '#1B1A22', '#A5482B', '#D8D3CB'],
  BALLOONS = ['#E2573F', '#F2B441', '#3F9BD6', '#EF86A9', '#58C79A'];

const SPLIT = 0.43;
/** Everybody is one unit tall. Clothes, skin and hair are separate shapes, so each can have its own color. */
function parts() {
  const white = (l: BufferGeometry[]) =>
    painted(
      l.map((g) => [g, '#fff'] as Piece),
      true,
    );
  return {
    pants: white([-1, 1].map((s) => new BoxGeometry(0.105, SPLIT, 0.12).translate(s * 0.068, SPLIT / 2, 0))),
    shirt: white([
      new CylinderGeometry(0.115, 0.155, 0.36, 8).scale(1, 1, 0.78).translate(0, 0.585, 0),
      ...[-1, 1].map((s) => new BoxGeometry(0.07, 0.31, 0.085).rotateZ(s * 0.16).translate(s * 0.182, 0.59, 0)),
    ]),
    skin: white([
      new IcosahedronGeometry(0.118, 1).translate(0, 0.885, 0),
      new CylinderGeometry(0.045, 0.05, 0.08, 6).translate(0, 0.775, 0),
      ...[-1, 1].map((s) => new BoxGeometry(0.06, 0.06, 0.07).translate(s * 0.212, 0.42, 0)),
    ]),
    hair: white([
      new SphereGeometry(0.134, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(-0.34).translate(0, 0.9, -0.012),
    ]),
    balloon: painted(
      [
        [new CylinderGeometry(0.006, 0.006, 0.86, 3).translate(0.23, 0.86, 0), '#F5EBD6'],
        [new SphereGeometry(0.17, 12, 9).scale(1, 1.16, 1).translate(0.23, 1.48, 0), '#fff'],
        [new ConeGeometry(0.035, 0.05, 6).translate(0.23, 1.265, 0), '#fff'],
      ],
      true,
    ),
  };
}
/** Legs and arms swing against each other. A balloon drags behind and bobs. */
const STEP = `vec3 fw=instanceMatrix[2].xyz;float sw=sin(walk.x)*walk.y;
float low=max(0.,${SPLIT}-position.y),arm=step(.15,abs(position.x))*step(position.y,.8)*max(0.,.74-position.y);
p+=fw*sign(position.x)*(low*step(abs(position.x),.15)*sw*1.15-arm*sw*.9);`,
  FLOAT =
    'p.x+=sin(uTime*1.7+walk.x*.11)*max(0.,position.y-.5)*9.;p+=instanceMatrix[2].xyz*max(0.,position.y-.5)*-.22*walk.y;';

type One = {
  gap: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  turn: number;
  size: number;
  speed: number;
  wait: number;
  step: number;
  go: number;
  /** How high off the ground, and how fast it is going up. */
  hop: number;
  up: number;
};
export type Fair = {
  chunks: Chunk[];
  shine: ReturnType<typeof glow>;
  people: InstancedMesh[];
  step: (near: number, far: number, pop: number, dt: number, still: boolean) => void;
  /** Whoever is close to this place on the screen jumps. */
  greet: (x: number, y: number, r: number, see: (v: Vector3) => void) => boolean;
};

export function buildFair(gaps: Gap[], W: number, H: number, G: number): Fair {
  const u = G / 900,
    slim = W < 600,
    r = dice(804),
    chunks: Chunk[] = [],
    lamps: Lamp[] = [],
    half = W / 2 - (slim ? 34 : 66) * u,
    tall = (slim ? 40 : 58) * u,
    all: One[] = [];
  gaps.forEach((g, gi) => {
    const len = g.to - g.from;
    if (len < 60 * u) return;
    const n = Math.round(clamp((len / (100 * u)) * (slim ? 0.7 : 1.35), 2, slim ? 6 : 13));
    for (let i = 0; i < n; i++) {
      const kid = r() < 0.28;
      all.push({
        gap: gi,
        x: r(-0.8, 0.8) * half,
        y: r(g.from, g.to),
        tx: 0,
        ty: 0,
        turn: r(0, 6.28),
        size: tall * (kid ? r(0.58, 0.7) : r(0.92, 1.08)),
        speed: (kid ? 46 : 32) * r(0.8, 1.25) * u,
        wait: r(0, 3),
        step: r(0, 6),
        go: 0,
        hop: 0,
        up: 0,
      });
      Object.assign(all.at(-1)!, { tx: all.at(-1)!.x, ty: all.at(-1)!.y });
    }
  });

  // ---- the visitors ----
  const N = Math.max(1, all.length),
    walk = new InstancedBufferAttribute(new Float32Array(N * 2), 2),
    P = parts(),
    pick = <T>(a: T[]) => a[Math.floor(r() * 0.9999 * a.length)]!,
    dress = (geo: BufferGeometry, cols: string[], key: string, move: string) => {
      geo.setAttribute('walk', walk);
      const mat = onRoad(lit('#fff', { vertexColors: true }), move, key),
        old = mat.onBeforeCompile;
      mat.onBeforeCompile = (s, gl) => {
        old.call(mat, s, gl);
        s.vertexShader = `attribute vec2 walk;\n${s.vertexShader}`;
      };
      const m = new InstancedMesh(geo, mat, N),
        c = new Color();
      for (let i = 0; i < N; i++) m.setColorAt(i, c.set(pick(cols)));
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.customDepthMaterial = roadDepth;
      m.count = 0;
      return m;
    },
    people = [
      dress(P.pants, PANTS, 'walk', STEP),
      dress(P.shirt, SHIRTS, 'walk', STEP),
      dress(P.skin, SKIN, 'walk', STEP),
      dress(P.hair, HAIR, 'walk', STEP),
      dress(P.balloon, BALLOONS, 'float', FLOAT),
    ],
    // Colors belong to a person, but only people in sight are drawn, so each keeps its own colors in this list.
    looks = people.map((m) => (m.instanceColor!.array as Float32Array).slice()),
    holds = all.map(() => r() < 0.24),
    o = new Object3D(),
    seen: number[] = [];
  const step: Fair['step'] = (near, far, pop, dt, still) => {
    seen.length = 0;
    let n = 0,
      b = 0;
    const show = pop > 0.05;
    all.forEach((a, i) => {
      const s = near - a.y;
      if (!show || s < -0.12 * G || s > far) return;
      if (!still) stroll(a, dt);
      o.position.set(a.x, a.hop + Math.abs(Math.sin(a.step)) * 0.022 * a.size * a.go, a.y);
      o.rotation.set(0, a.turn, 0);
      o.scale.set(a.size, a.size * Math.min(1, pop), a.size);
      o.updateMatrix();
      walk.setXY(n, a.step, a.go);
      people.forEach((m, k) => {
        if (k === 4) return;
        m.setMatrixAt(n, o.matrix);
        for (let q = 0; q < 3; q++) m.instanceColor!.array[n * 3 + q] = looks[k]![i * 3 + q]!;
      });
      if (holds[i]) {
        // The people with balloons come first in their own list, and share the timing of whoever has that place.
        people[4]!.setMatrixAt(b, o.matrix);
        for (let q = 0; q < 3; q++) people[4]!.instanceColor!.array[b * 3 + q] = looks[4]![i * 3 + q]!;
        b++;
      }
      seen.push(i);
      n++;
    });
    people.forEach((m, k) => {
      m.count = k === 4 ? b : n;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    });
    walk.needsUpdate = true;
  };
  const stroll = (a: One, dt: number) => {
    const g = gaps[a.gap]!;
    if (a.hop > 0 || a.up > 0) {
      a.up -= 620 * u * dt;
      a.hop = Math.max(0, a.hop + a.up * dt);
      if (!a.hop) a.up = 0;
    }
    const dx = a.tx - a.x,
      dy = a.ty - a.y,
      d = Math.hypot(dx, dy);
    if (d < 3 * u) {
      a.go = Math.max(0, a.go - dt * 6);
      a.wait -= dt;
      if (a.wait < 0) {
        a.wait = r(0.6, 5);
        a.tx = r(-0.86, 0.86) * half;
        a.ty = r(g.from, g.to);
      }
      return;
    }
    a.go = Math.min(1, a.go + dt * 5);
    let to = Math.atan2(dx, dy) - a.turn;
    to = Math.atan2(Math.sin(to), Math.cos(to));
    a.turn += to * Math.min(1, dt * 5);
    let vx = (dx / d) * a.speed,
      vy = (dy / d) * a.speed;
    // Nobody walks through anybody.
    for (const b of all) {
      if (b === a || b.gap !== a.gap) continue;
      const ex = a.x - b.x,
        ey = a.y - b.y,
        q = Math.hypot(ex, ey);
      if (q > 0 && q < 0.62 * tall) {
        const f = ((0.62 * tall - q) / q) * 2.2;
        vx += ex * f;
        vy += ey * f;
      }
    }
    a.x = clamp(a.x + vx * dt, -half * 0.9, half * 0.9);
    a.y = clamp(a.y + vy * dt, g.from, g.to);
    a.step += dt * (a.speed / a.size) * 7.4;
  };
  const v = new Vector3();
  const greet: Fair['greet'] = (x, y, rad, see) => {
    let hit = false;
    for (const i of seen) {
      const a = all[i]!;
      bend(a.x, a.size * 0.6, a.y, v);
      see(v);
      if (Math.hypot(v.x - x, v.y - y) > rad) continue;
      hit = true;
      if (!a.hop) {
        a.up = r(150, 215) * u;
        a.hop = 0.01;
        // They turn to look at you.
        a.turn = r(-0.4, 0.4);
        a.tx = a.x;
        a.ty = a.y;
        a.wait = r(0.8, 2);
      }
    }
    return hit;
  };

  // ---- pictures painted on the road, one for the stop that comes next ----
  const art = gaps.filter((g) => g.next && g.to - g.edge > 200 * u),
    map = artwork(art);
  art.forEach((g, i) => {
    const room = g.to - g.edge,
      d = Math.min(W * (slim ? 0.74 : 0.46), room * 0.84),
      y = g.edge + room * 0.52,
      geo = new PlaneGeometry(d, d, 1, 24).rotateX(-Math.PI / 2).translate(0, 0.7, y),
      uv = geo.attributes.uv!;
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 2);
    const m = new Mesh(
      geo,
      onRoad(
        lit('#fff', {
          map,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        }),
        '',
        'art',
        PLANKS,
      ),
    );
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.renderOrder = 1;
    chunks.push({ o: m, y0: y - d / 2, y1: y + d / 2 });
  });
  // Where one color ends and the next begins: two rows of squares, like the line you race to.
  for (const g of gaps) {
    if (!g.next) continue;
    const n = Math.round(W / (30 * u)),
      w = W / n,
      pos: number[] = [],
      col: number[] = [],
      a = new Color(C.cream),
      b = new Color(shade(g.color, 0.55));
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + i * w,
          y = g.edge + (k - 1) * w,
          c = (i + k) % 2 ? a : b;
        pos.push(x, 0.5, y, x, 0.5, y + w, x + w, 0.5, y, x + w, 0.5, y, x, 0.5, y + w, x + w, 0.5, y + w);
        for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
      }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new Mesh(
      geo,
      onRoad(
        lit('#fff', { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
        '',
        'line',
        PLANKS,
      ),
    );
    m.frustumCulled = false;
    m.receiveShadow = true;
    chunks.push({ o: m, y0: g.edge - w, y1: g.edge + w });
  }

  // ---- stalls along both sides ----
  const kinds = [booth, popcorn, bench, flowers],
    stalls: Piece[][] = gaps.map(() => []);
  gaps.forEach((g, gi) => {
    const len = g.to - g.from;
    if (len < 200 * u) return;
    for (const s of [-1, 1]) {
      const count = slim ? 1 : Math.max(1, Math.round(len / (420 * u)));
      for (let i = 0; i < count; i++) {
        const k = kinds[(gi * 2 + (s > 0 ? 1 : 0) + i * 2) % 4]!,
          y = g.from + ((i + (s > 0 ? 0.66 : 0.34)) / count) * len,
          x = s * (W / 2 - (slim ? 30 : s > 0 ? 104 : 74) * u),
          m = new Matrix4()
            .makeRotationY(-s * 0.55)
            .scale(new Vector3().setScalar((slim ? 0.62 : 1.02) * u))
            .setPosition(x, 0, y);
        for (const [geo, c] of k()) stalls[gi]!.push([geo.applyMatrix4(m), c]);
        if (k !== flowers)
          lamps.push({
            x,
            y: (k === bench ? 104 : 62) * u,
            z: y,
            r: (k === bench ? 70 : 88) * u,
            c: '#FFB45A',
            p: gi + i,
          });
      }
    }
  });
  stalls.forEach((l, i) => {
    if (!l.length) return;
    const m = new Mesh(painted(l, true), onRoad(lit('#fff', { vertexColors: true, side: DoubleSide }), '', 'lit'));
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = roadDepth;
    chunks.push({ o: m, y0: gaps[i]!.from, y1: gaps[i]!.to });
  });
  void H;
  return { chunks, shine: glow(lamps, true), people, step, greet };
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z),
  /** A round roof with stripes, made of wedges. */
  roof = (rad: number, up: number, y: number, a: string, b: string, n = 12): Piece[] =>
    Array.from({ length: n }, (_, i): Piece => {
      const p = (k: number) => [Math.cos((k / n) * Math.PI * 2) * rad, y, Math.sin((k / n) * Math.PI * 2) * rad],
        g = new BufferGeometry(),
        f = (k: number) => {
          const [x, h, z] = p(k) as [number, number, number];
          return [x, h - up * 0.26, z];
        };
      g.setAttribute(
        'position',
        new Float32BufferAttribute([0, y + up, 0, ...p(i + 1), ...p(i), ...p(i), ...p(i + 1), ...f(i + 0.5)].flat(), 3),
      );
      g.computeVertexNormals();
      return [g, i % 2 ? a : b];
    });
function booth(): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < 6; i++) out.push([box(12, 46, 54, -30 + i * 12, 23, 0), i % 2 ? C.cream : C.red]);
  out.push(
    [box(82, 5, 64, 0, 48, 0), C.wood],
    [box(5, 44, 5, -34, 70, 24), C.cream],
    [box(5, 44, 5, 34, 70, 24), C.cream],
    [box(72, 44, 4, 0, 70, -24), '#FFD98A'],
    [box(30, 14, 3, 0, 84, 30), C.ink],
    [box(24, 3, 4, 0, 84, 31), C.sun],
    ...roof(56, 34, 92, C.red, C.cream),
    [new SphereGeometry(5, 8, 6).translate(0, 128, 0), C.sun],
  );
  return out;
}
function popcorn(): Piece[] {
  const r = dice(7),
    out: Piece[] = [
      [box(58, 28, 38, 0, 32, 0), C.red],
      [box(62, 4, 42, 0, 47, 0), C.sun],
      [box(50, 24, 32, 0, 60, 0), '#FFE9B4'],
      [box(62, 4, 42, 0, 85, 0), C.red],
      [box(34, 4, 4, 44, 44, 0), C.wood],
      ...roof(50, 22, 104, C.cream, C.red),
      [new CylinderGeometry(1.8, 1.8, 24, 6).translate(0, 96, 0), C.cream],
    ];
  for (const x of [-27, 27]) for (const z of [-17, 17]) out.push([box(3, 38, 3, x, 66, z), C.brass]);
  for (const z of [-20, 20])
    out.push(
      [new CylinderGeometry(17, 17, 3, 16).rotateX(Math.PI / 2).translate(-12, 17, z), C.ink],
      [new CylinderGeometry(12, 12, 4, 16).rotateX(Math.PI / 2).translate(-12, 17, z), C.sun],
    );
  for (let i = 0; i < 26; i++)
    out.push([
      new IcosahedronGeometry(r(3, 5), 0).translate(r(-22, 22), 72 + r(0, 7), r(-13, 13)),
      i % 3 ? '#FFF6DC' : '#FFE08A',
    ]);
  return out;
}
function bench(): Piece[] {
  const out: Piece[] = [];
  for (const z of [-7, 0, 7]) out.push([box(68, 3, 5.5, 0, 17, z), C.wood]);
  for (const y of [25, 32]) out.push([box(68, 5, 3, 0, y, -12), C.wood]);
  for (const x of [-27, 27]) out.push([box(4, 17, 20, x, 8.5, 0), C.ink], [box(4, 34, 3, x, 17, -13), C.ink]);
  out.push(
    [new CylinderGeometry(2.2, 3.4, 94, 8).translate(50, 47, -8), C.ink],
    [new CylinderGeometry(8, 5, 5, 10).translate(50, 94, -8), C.ink],
    [new SphereGeometry(9, 12, 9).translate(50, 104, -8), '#FFE2A0'],
    [new ConeGeometry(10, 7, 10).translate(50, 115, -8), C.ink],
  );
  return out;
}
function flowers(): Piece[] {
  const r = dice(12),
    out: Piece[] = [];
  for (const [x, z, k] of [
    [-26, 0, 1],
    [14, 10, 0.8],
    [34, -14, 1.1],
  ] as const) {
    out.push(
      [new CylinderGeometry(17 * k, 12 * k, 22 * k, 10).translate(x, 11 * k, z), '#C9683C'],
      [new IcosahedronGeometry(17 * k, 1).scale(1, 0.7, 1).translate(x, 25 * k, z), '#4E8A4A'],
    );
    for (let i = 0; i < 11; i++) {
      const a = r(0, 6.28),
        d = r(3, 15) * k;
      out.push([
        new IcosahedronGeometry(r(2.6, 4.2) * k, 0).translate(
          x + Math.cos(a) * d,
          (37 - d * 0.35) * k,
          z + Math.sin(a) * d,
        ),
        [C.coral, C.sun, C.pink, C.cream][i % 4]!,
      ]);
    }
  }
  return out;
}

/** Cream paint, a little worn. Each picture tells what comes next: a bolt, a flame, a clock, a house, a tick, a gear, a heart. */
function artwork(list: Gap[]) {
  const S = 512,
    cv = document.createElement('canvas');
  cv.width = S * 4;
  cv.height = S * 2;
  const q = cv.getContext('2d')!,
    r = dice(31);
  list.forEach((g, i) => {
    q.save();
    q.beginPath();
    q.rect((i % 4) * S, Math.floor(i / 4) * S, S, S);
    q.clip();
    q.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2);
    const cream = '#FFF3DC',
      paint = `#${new Color(g.color).lerp(new Color(cream), 0.34).getHexString()}`,
      deep = shade(g.color, 0.62).getStyle();
    const ring = (rad: number, c: string) => {
      q.fillStyle = c;
      q.beginPath();
      q.arc(0, 0, rad, 0, 7);
      q.fill();
    };
    // Rays, a ring of dots, and the picture in the middle.
    q.fillStyle = paint;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2,
        w = Math.PI / 24 / 1.15;
      q.beginPath();
      q.moveTo(Math.cos(a - w) * 178, Math.sin(a - w) * 178);
      q.lineTo(Math.cos(a) * (k % 2 ? 232 : 250), Math.sin(a) * (k % 2 ? 232 : 250));
      q.lineTo(Math.cos(a + w) * 178, Math.sin(a + w) * 178);
      q.fill();
    }
    ring(180, cream);
    ring(168, deep);
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      q.fillStyle = k % 2 ? '#FFC24A' : cream;
      q.beginPath();
      q.arc(Math.cos(a) * 151, Math.sin(a) * 151, 7, 0, 7);
      q.fill();
    }
    ring(134, cream);
    ring(125, paint);
    q.fillStyle = q.strokeStyle = cream;
    q.lineWidth = 20;
    q.lineCap = q.lineJoin = 'round';
    ICONS[g.next!]?.(q, deep);
    q.setTransform(1, 0, 0, 1, (i % 4) * S, Math.floor(i / 4) * S);
    // Thousands of feet have been over it.
    q.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 420; k++) {
      q.globalAlpha = r(0.08, 0.5);
      q.fillRect(r(0, S), r(0, S), r(6, 70), r(0.6, 2.4));
    }
    q.globalAlpha = 1;
    q.restore();
  });
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 12;
  return t;
}
type Pen = CanvasRenderingContext2D;
const path = (q: Pen, p: number[]) => {
  q.beginPath();
  for (let i = 0; i < p.length; i += 2) q.lineTo(p[i]!, p[i + 1]!);
  q.closePath();
  q.fill();
};
const ICONS: Partial<Record<StopId, (q: Pen, deep: string) => void>> = {
  now: (q) => path(q, [22, -92, -54, 14, -6, 14, -22, 92, 54, -18, 8, -18]),
  wasted: (q, deep) => {
    const flame = (k: number) => {
      q.beginPath();
      q.moveTo(0, -92 * k);
      q.bezierCurveTo(14 * k, -44 * k, 66 * k, -22 * k, 62 * k, 32 * k);
      q.bezierCurveTo(58 * k, 74 * k, 26 * k, 88 * k, 0, 88 * k);
      q.bezierCurveTo(-34 * k, 88 * k, -62 * k, 66 * k, -62 * k, 28 * k);
      q.bezierCurveTo(-62 * k, 0, -40 * k, -14 * k, -34 * k, -38 * k);
      q.bezierCurveTo(-16 * k, -28 * k, -8 * k, -58 * k, 0, -92 * k);
      q.fill();
    };
    flame(1);
    q.fillStyle = deep;
    q.translate(2, 40);
    flame(0.46);
  },
  clean: (q) => {
    q.beginPath();
    q.arc(0, 0, 80, 0, 7);
    q.moveTo(0, -46);
    q.lineTo(0, 0);
    q.lineTo(34, 22);
    q.stroke();
  },
  home: (q, deep) => {
    path(q, [0, -84, 92, -4, 66, -4, 66, 76, -66, 76, -66, -4, -92, -4]);
    q.fillStyle = deep;
    q.fillRect(-18, 22, 36, 54);
  },
  proof: (q) => {
    q.lineWidth = 30;
    q.beginPath();
    q.moveTo(-62, 4);
    q.lineTo(-18, 50);
    q.lineTo(66, -48);
    q.stroke();
  },
  made: (q, deep) => {
    for (let k = 0; k < 8; k++) {
      q.rotate(Math.PI / 4);
      q.fillRect(-17, -88, 34, 40);
    }
    q.beginPath();
    q.arc(0, 0, 62, 0, 7);
    q.fill();
    q.fillStyle = deep;
    q.beginPath();
    q.arc(0, 0, 26, 0, 7);
    q.fill();
  },
  give: (q) => {
    q.beginPath();
    q.moveTo(0, 80);
    q.bezierCurveTo(-120, -4, -76, -92, -30, -74);
    q.bezierCurveTo(-12, -68, 0, -48, 0, -40);
    q.bezierCurveTo(0, -48, 12, -68, 30, -74);
    q.bezierCurveTo(76, -92, 120, -4, 0, 80);
    q.fill();
  },
};
