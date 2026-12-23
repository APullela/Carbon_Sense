/**
 * The land on both sides of the road: a strip of Virginia, 24 hours long, that curls up into the sky with the road.
 * Farm fields, woods, the Blue Ridge, a river, villages, a city, a fair, power lines, and the power plants that feed it all.
 * How many plants there are of each kind follows the grid's real mix.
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
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  Object3D,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  type Material,
} from 'three';
import type { Fuel, Grid } from '@cs/grid';
import { clamp, lerp } from '@/lib/env';
import type { Chunk } from './coaster';
import { glow, type Lamp } from './glow';
import { bumps, dice, lit, painted } from './paper';
import { onRoad, roadDepth } from './shape';

type Part = { m: Matrix4; c: Color; y: number };
const soft = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** One shape, drawn many times. It is cut into pieces along the road, and pieces you can't see aren't drawn. */
class Many {
  private list: Part[] = [];
  private o = new Object3D();
  constructor(
    private geo: BufferGeometry,
    private mat: Material,
    private casts = true,
  ) {}
  add(x: number, h: number, y: number, s: number | [number, number, number], turn = 0, c: string | Color = '#fff') {
    const o = this.o;
    o.position.set(x, h, y);
    o.rotation.set(0, turn, 0);
    if (typeof s === 'number') o.scale.setScalar(s);
    else o.scale.set(...s);
    o.updateMatrix();
    this.list.push({ m: o.matrix.clone(), c: new Color(c), y });
  }
  build(size: number): Chunk[] {
    const by = new Map<number, Part[]>();
    for (const p of this.list) {
      const k = Math.floor(p.y / size);
      by.set(k, [...(by.get(k) ?? []), p]);
    }
    return [...by].map(([k, ps]) => {
      const m = new InstancedMesh(this.geo, this.mat, ps.length);
      ps.forEach((p, i) => {
        m.setMatrixAt(i, p.m);
        m.setColorAt(i, p.c);
      });
      m.frustumCulled = false;
      m.castShadow = this.casts;
      m.receiveShadow = true;
      m.customDepthMaterial = roadDepth;
      return { o: m, y0: k * size, y1: (k + 1) * size };
    });
  }
}
const FIELDS = ['#7FA650', '#93B45A', '#6B9649', '#D2B95E', '#B3B65E', '#86A85A', '#C99B54', '#5F8C4B'],
  RIDGE = ['#4F7D58', '#466F63', '#48688A', '#5B7FA3'];

export type World = {
  chunks: Chunk[];
  /** Things that move by themselves. */
  turn: {
    o: Object3D;
    y: number;
    x: number;
    h: number;
    spin: (o: Group, now: number, dt: number, load: number) => void;
  }[];
};
/** How far the land reaches past the road's edge. */
export const reach = (y: number, s: number, H: number) =>
  H * (0.72 + 0.62 * bumps(y / (0.62 * H), s * 9.3, 3) + 0.1 * bumps(y / (0.13 * H), s * 4, 8));
const RIVERS = [0.255, 0.62, 0.93];

export function buildWorld(grid: Grid, W: number, H: number, G: number, total: number, coaster: { x: number }): World {
  const u = G / 900,
    slim = W < 600,
    start = -2.6 * H,
    end = total + 0.5 * H,
    edge = W / 2 + 17,
    size = H * 0.9,
    r = dice(20261223),
    chunks: Chunk[] = [],
    turn: World['turn'] = [];
  const river = (x: number, k: number) =>
    total * RIVERS[k]! + Math.sin(x / (0.36 * H) + k * 2) * 0.17 * H + Math.sin(x / (0.13 * H)) * 0.03 * H;
  /** How far from the nearest river's middle, in river widths. */
  const wet = (x: number, y: number) => Math.min(...RIVERS.map((_, k) => Math.abs(y - river(x, k)) / (0.085 * H)));
  const ground = (d: number, y: number, s: number) => {
    const w = reach(y, s, H),
      t = d / w,
      x = s * (edge + d),
      flat = -16 * u + 20 * u * (bumps(x / (0.3 * H), y / (0.3 * H)) - 0.5) * soft(0, 0.25, t),
      ridge =
        soft(0.5, 0.86, t) *
        (0.05 + 0.27 * bumps(y / (0.24 * H), s * 7, 5) ** 1.4 + 0.06 * bumps(x / (0.08 * H), y / (0.08 * H), 2)) *
        H *
        (slim ? 0.6 : 1),
      dip = soft(1.5, 0.75, wet(x, y));
    return lerp(flat + ridge, -44 * u, dip);
  };
  // ---- the land itself, in small flat faces like folded paper ----
  const cell = 0.052 * H,
    cols = Math.ceil((1.5 * H) / cell);
  for (let y0 = Math.floor(start / size) * size; y0 < end; y0 += size) {
    const pos: number[] = [],
      col: number[] = [],
      c = new Color(),
      rows = Math.ceil(size / cell),
      put = (a: [number, number, number], b: [number, number, number], d: [number, number, number], k: Color) => {
        pos.push(...a, ...b, ...d);
        for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b);
      };
    for (const s of [-1, 1]) {
      const at = (i: number, j: number): [number, number, number] => {
        const y = y0 + (j / rows) * size,
          w = reach(y, s, H),
          jig = i === 0 || i === cols ? 0 : 0.34,
          d = clamp((i + jig * (bumps(i * 3.1, j * 1.7 + y0, 1) - 0.5) * 2) / cols, 0, 1) * w,
          yy = j === 0 || j === rows ? y : y + jig * cell * (bumps(i * 1.9, j * 2.3 + y0, 4) - 0.5) * 2;
        return [s * (edge + d), ground(d, yy, s), yy];
      };
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)] as const;
          for (const f of [
            [q[0], q[1], q[2]],
            [q[1], q[3], q[2]],
          ] as const) {
            const x = (f[0][0] + f[1][0] + f[2][0]) / 3,
              h = (f[0][1] + f[1][1] + f[2][1]) / 3,
              y = (f[0][2] + f[1][2] + f[2][2]) / 3,
              d = Math.abs(x) - edge,
              t = d / reach(y, s, H);
            if (wet(x, y) < 0.92) c.set('#3E8FC4').multiplyScalar(0.94 + 0.12 * bumps(x, y, 6));
            else if (wet(x, y) < 1.22) c.set('#E2CB92');
            else {
              // Fields are big crooked squares. Each has one color, with lighter and darker rows in it.
              const a = 0.5 * s,
                fx = (x * Math.cos(a) + y * Math.sin(a)) / (0.23 * H),
                fy = (y * Math.cos(a) - x * Math.sin(a)) / (0.31 * H),
                k = Math.floor(bumps(Math.floor(fx) * 5.3, Math.floor(fy) * 3.7, 11) * 7.99);
              c.set(FIELDS[k]!);
              if (k === 3 || k === 6 || k === 4) c.multiplyScalar(Math.floor(fx * 9) % 2 ? 1.05 : 0.9);
              const up = clamp((h + 10 * u) / (0.2 * H));
              if (t > 0.5) c.lerp(new Color(RIDGE[Math.min(3, Math.floor(up * 3.99))]), soft(0.5, 0.72, t));
              c.multiplyScalar(0.94 + 0.12 * bumps(x * 0.9, y * 0.9, 9));
            }
            if (s > 0) put(f[0], f[2], f[1], c);
            else put(f[0], f[1], f[2], c);
          }
        }
      // The cut edge of the land: a cliff of brown earth, so it looks like a slice of the world.
      for (let j = 0; j < rows; j++) {
        const a = at(cols, j),
          b = at(cols, j + 1),
          deep = (p: readonly number[], k: number): [number, number, number] => [
            p[0]! - s * k * 40 * u * bumps(p[2]! * 0.02, k),
            p[1]! - k * 58 * u,
            p[2]!,
          ];
        for (let k = 0; k < 3; k++) {
          c.set(['#8A6A45', '#70543B', '#4E3E35'][k]!);
          const p = [deep(a, k), deep(b, k), deep(a, k + 1), deep(b, k + 1)] as const;
          put(p[0], p[1], p[2], c);
          put(p[1], p[3], p[2], c);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new Mesh(g, landMat);
    m.frustumCulled = false;
    m.receiveShadow = true;
    chunks.push({ o: m, y0, y1: y0 + size });
  }
  // ---- things on the land ----
  const paint = () => onRoad(lit('#fff', { vertexColors: true, flatShading: true }), '', 'low'),
    // Trees lean a little in the wind, the top more than the foot.
    wind = onRoad(
      lit('#fff', { vertexColors: true, flatShading: true }),
      'p.x+=sin(uTime*1.3+p.z*.011+p.x*.017)*max(0.,position.y)*.03*length(instanceMatrix[1].xyz);',
      'wind',
    ),
    // Windows are the only yellow in a house, so the shader can find them and light them after dark.
    house = onRoad(lit('#fff', { vertexColors: true, flatShading: true }), '', 'house', LIT_WINDOWS),
    pine = new Many(
      painted([
        [new CylinderGeometry(0.06, 0.08, 0.3, 5).translate(0, 0.13, 0), '#6B4A33'],
        [new ConeGeometry(0.34, 0.62, 7).translate(0, 0.5, 0), '#FFFFFF'],
        [new ConeGeometry(0.25, 0.52, 7).translate(0, 0.84, 0), '#F2FFF0'],
      ]),
      wind,
    ),
    round = new Many(
      painted([
        [new CylinderGeometry(0.06, 0.09, 0.42, 5).translate(0, 0.2, 0), '#6B4A33'],
        [new IcosahedronGeometry(0.36, 1).scale(1, 0.92, 1).translate(0, 0.66, 0), '#FFFFFF'],
        [new IcosahedronGeometry(0.22, 0).translate(0.2, 0.86, 0.06), '#F6FFE8'],
      ]),
      wind,
    ),
    home = new Many(homeShape(), house),
    barn = new Many(barnShape(), house),
    church = new Many(churchShape(), house),
    tower = new Many(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cityMat()),
    tent = new Many(tentShape(), paint()),
    pole = new Many(poleShape(), paint()),
    bale = new Many(new CylinderGeometry(0.5, 0.5, 0.8, 10).rotateZ(Math.PI / 2).translate(0, 0.5, 0), paint()),
    lamps: Lamp[] = [];
  const GREENS = ['#4E8A4A', '#5D9A4E', '#3F7A4C', '#6CA653', '#478058'],
    FALL = ['#D9823B', '#C9582F', '#E0A93F', ...GREENS, ...GREENS],
    PINES = ['#2F6B4B', '#3A7750', '#275C46', '#467F52'],
    pick = <T>(a: T[]) => a[Math.floor(r() * 0.9999 * a.length)]!;
  const nearCoaster = (x: number) => x > 0 && Math.abs(x - coaster.x) < 74 * u;
  const taken: { x: number; y: number; r: number }[] = [],
    free = (x: number, y: number, q: number) => taken.every((t) => (t.x - x) ** 2 + (t.y - y) ** 2 > (t.r + q) ** 2),
    spot = (d: number, y: number, s: number) => ({ x: s * (edge + d), h: ground(d, y, s) });

  // Power plants, on the left where the coaster isn't.
  const mix = Object.entries(grid.now.mix) as [Fuel, number][],
    n = Math.max(9, Math.round(total / (H * 0.6))),
    have = new Map<Fuel, number>();
  for (let i = 0; i < n; i++) {
    // Whoever is furthest behind their share goes next, so the row keeps the same proportions as the mix.
    const f = mix
      .map(([k, v]) => [k, v * (i + 1) - (have.get(k) ?? 0) * 100] as const)
      .sort((a, b) => b[1] - a[1])[0]![0];
    have.set(f, (have.get(f) ?? 0) + 1);
    let y = H * 0.12 + (i * (total + H * 0.1)) / n;
    const d = (slim ? 74 : 165) * u;
    while (wet(-(edge + d), y) < 2.1) y += 20 * u;
    const p = spot(d, y, -1),
      made = plant(f);
    taken.push({ x: p.x, y, r: 120 * u });
    turn.push({ o: made.g, x: p.x, y, h: p.h + 4 * u, spin: made.spin });
    made.g.scale.setScalar((slim ? 0.62 : 0.95) * u);
  }
  // Power lines run from the plants, along the whole road, to everything that needs them.
  const wires: number[] = [],
    lineX = slim ? 150 * u : 330 * u;
  let was: { x: number; h: number; y: number } | null = null;
  for (let y = start; y < end; y += 0.42 * H) {
    const p = spot(lineX, y, -1),
      k = (slim ? 0.62 : 1) * u;
    pole.add(p.x, p.h - 4 * u, y, k);
    taken.push({ x: p.x, y, r: 34 * u });
    const now = { x: p.x, h: p.h - 4 * u, y };
    if (was)
      for (const [dx, dh] of [
        [-52, 176],
        [52, 176],
        [-36, 214],
        [36, 214],
      ] as const)
        for (let i = 0; i < 10; i++)
          for (const q of [i / 10, (i + 1) / 10])
            wires.push(
              lerp(was.x, now.x, q) + dx * k,
              lerp(was.h, now.h, q) + dh * k - Math.sin(Math.PI * q) * 34 * k,
              lerp(was.y, now.y, q),
            );
    was = now;
  }
  chunks.push({ o: wire(wires, 1.5 * u), y0: -1e9, y1: 1e9 });

  // A fair at the start and at the end: striped tents, and a merry-go-round that turns.
  for (const [y, s, list] of [
    [
      0.02 * H,
      1,
      [
        [330, 0, 1.25],
        [470, 90, 0.9],
        [400, -150, 1],
        [560, -60, 0.8],
      ],
    ],
    [
      -0.62 * H,
      -1,
      [
        [250, 0, 1.1],
        [390, 110, 0.85],
        [440, -80, 1.15],
      ],
    ],
    [
      total - 1.0 * H,
      1,
      [
        [330, 0, 1.2],
        [450, 120, 0.9],
        [470, -120, 1.05],
      ],
    ],
    [
      total - 0.5 * H,
      -1,
      [
        [470, 20, 1.1],
        [600, -80, 0.9],
      ],
    ],
  ] as [number, number, number[][]][])
    for (const [i, [d, dy, k]] of list.entries()) {
      const p = spot(d! * u, y + dy! * u, s);
      if (slim) continue;
      tent.add(p.x, p.h - 2 * u, y + dy! * u, 130 * k! * u, r() * 3, ['#F4F0E4', '#FFE7B8', '#FFD9CC'][i % 3]!);
      taken.push({ x: p.x, y: y + dy! * u, r: 86 * k! * u });
      lamps.push({ x: p.x, y: p.h + 60 * k! * u, z: y + dy! * u, r: 120 * k! * u, c: '#FF9A4A' });
    }
  if (!slim)
    for (const [y, s, d] of [
      [-0.18 * H, -1, 250],
      [total - 0.72 * H, -1, 250],
    ] as const) {
      const p = spot(d * u, y, s),
        g = merryGoRound();
      g.scale.setScalar(1.15 * u);
      taken.push({ x: p.x, y, r: 110 * u });
      turn.push({
        o: g,
        x: p.x,
        y,
        h: p.h,
        spin: (o, now) => {
          const top = o.children[0]!;
          top.rotation.y = now * 0.5;
          top.children.forEach((c, i) => {
            if (c.userData.horse) c.position.y = 24 + Math.sin(now * 2.4 + i * 1.7) * 7;
          });
        },
      });
      lamps.push({ x: p.x, y: p.h + 70 * u, z: y, r: 190 * u, c: '#FFB45A' });
    }

  // A small city, about as far down the road as "Right now".
  for (const [cy, s, d0, count] of [
    [total * 0.185, 1, 560, 26],
    [total * 0.72, -1, 640, 20],
  ] as const) {
    if (slim) break;
    for (let i = 0; i < count; i++) {
      const y = cy + r(-0.36, 0.36) * H,
        d = (d0 + r(-130, 190)) * u;
      if (wet(s * (edge + d), y) < 1.5 || !free(s * (edge + d), y, 26 * u)) continue;
      const p = spot(d, y, s),
        mid = 1 - Math.abs(y - cy) / (0.4 * H),
        w = r(34, 56) * u,
        h = (44 + 150 * mid * r(0.35, 1)) * u;
      tower.add(
        p.x,
        p.h - 6 * u,
        y,
        [w, h, w * r(0.8, 1.2)],
        r(-0.1, 0.1),
        pick(['#C9D3DA', '#D8C9B4', '#B7C4CF', '#C7B2A2', '#A9BAC9']),
      );
      taken.push({ x: p.x, y, r: w * 0.7 });
    }
  }
  // Villages. Houses stand in short rows, and one in each village has a church.
  for (let y = -0.9 * H, v = 0; y < end; y += r(0.5, 0.72) * H, v++) {
    const s = v % 2 ? 1 : -1,
      d0 = (slim ? 90 : s > 0 ? r(330, 470) : r(440, 540)) * u;
    if (wet(s * (edge + d0), y) < 2.6) continue;
    const c = spot(d0, y, s);
    if (free(c.x, y, 40 * u)) {
      church.add(c.x, c.h - 3 * u, y, 58 * u, r(-0.4, 0.4));
      taken.push({ x: c.x, y, r: 48 * u });
      lamps.push({ x: c.x, y: c.h + 30 * u, z: y, r: 70 * u });
    }
    for (let i = 0; i < 9; i++) {
      const yy = y + (i % 3) * 78 * u - 80 * u + r(-14, 14) * u,
        d = d0 + (Math.floor(i / 3) - 1) * 100 * u + r(-14, 14) * u,
        p = spot(d, yy, s);
      if (d < 30 * u || nearCoaster(p.x) || !free(p.x, yy, 34 * u) || wet(p.x, yy) < 1.6) continue;
      home.add(
        p.x,
        p.h - 3 * u,
        yy,
        r(34, 44) * u,
        pick([0, Math.PI / 2, Math.PI]) + r(-0.15, 0.15),
        pick(['#FFFFFF', '#FFE9C9', '#F6CFC0', '#D9E8F2', '#E7EBCB', '#F4D58C']),
      );
      taken.push({ x: p.x, y: yy, r: 30 * u });
      lamps.push({ x: p.x, y: p.h + 14 * u, z: yy, r: 46 * u, p: i });
    }
  }
  // Farms, with bales in the field.
  for (let y = -0.4 * H, i = 0; y < end; y += r(0.42, 0.66) * H, i++) {
    const s = i % 2 ? -1 : 1,
      d = r(slim ? 60 : 300, 520) * u,
      p = spot(d, y, s);
    if (!free(p.x, y, 56 * u) || wet(p.x, y) < 2 || nearCoaster(p.x)) continue;
    barn.add(p.x, p.h - 3 * u, y, r(52, 64) * u, r(-0.5, 0.5));
    taken.push({ x: p.x, y, r: 52 * u });
    for (let k = 0; k < 6; k++) {
      const yy = y + r(-120, 120) * u,
        q = spot(d + r(-120, 120) * u, yy, s);
      if (free(q.x, yy, 14 * u) && wet(q.x, yy) > 1.4) bale.add(q.x, q.h, yy, 15 * u, r(0, 3), '#E3BE62');
    }
  }
  // Woods: thick on the hills, in lines between fields, and a few alone.
  const tries = Math.round(((end - start) / H) * (slim ? 170 : 430));
  for (let i = 0; i < tries; i++) {
    const s = r() < 0.5 ? -1 : 1,
      y = r(start, end),
      w = reach(y, s, H),
      d = r(14 * u, w * 0.98),
      t = d / w,
      x = s * (edge + d);
    const a = 0.5 * s,
      fx = (x * Math.cos(a) + y * Math.sin(a)) / (0.23 * H),
      fy = (y * Math.cos(a) - x * Math.sin(a)) / (0.31 * H),
      hedge = Math.min(Math.abs(fx - Math.round(fx)) * 0.23, Math.abs(fy - Math.round(fy)) * 0.31) < 0.014,
      wood = bumps(x / (0.2 * H), y / (0.2 * H), 21) > 0.62;
    if (!(hedge || wood || t > 0.55 || r() < 0.1) || wet(x, y) < 1.35 || nearCoaster(x)) continue;
    const k = (t > 0.55 ? r(40, 66) : r(36, 60)) * u;
    if (!free(x, y, k * 0.3)) continue;
    const h = ground(d, y, s) - 3 * u;
    if (t > 0.5 ? r() < 0.8 : r() < 0.35) pine.add(x, h, y, [k, k * r(1, 1.35), k], r(0, 6), pick(PINES));
    else round.add(x, h, y, k, r(0, 6), pick(FALL));
  }
  for (const m of [pine, round, home, barn, church, tower, tent, pole, bale]) chunks.push(...m.build(size));

  // Balloons drift over the fields.
  if (!slim)
    for (let i = 0, y = -0.5 * H; y < total; y += 1.18 * H, i++) {
      const s = i % 2 ? -1 : 1,
        g = balloon(i),
        x = s * (edge + r(250, 520) * u),
        h = r(210, 330) * u,
        seed = r(0, 6);
      g.scale.setScalar(r(0.8, 1.15) * u);
      turn.push({
        o: g,
        x,
        y,
        h,
        spin: (o, now) => {
          o.children[0]!.position.set(Math.sin(now * 0.21 + seed) * 26, Math.sin(now * 0.37 + seed) * 18, 0);
          o.children[0]!.rotation.y = now * 0.12 + seed;
        },
      });
    }
  const night = glow(lamps, true);
  chunks.push({ o: night, y0: -1e9, y1: 1e9 });
  return { chunks, turn };
}

const LIT_WINDOWS =
  'float yel=smoothstep(.55,.8,vColor.r)*smoothstep(.45,.7,vColor.g)*(1.-smoothstep(.12,.3,vColor.b));outgoingLight=mix(outgoingLight,vec3(1.,.7,.3)*1.15,yel*uGlow*(1.-.5*uLoad*step(.5,fract(sin(floor(uTime*13.)+floor(vRoad.x*.02)*7.)*91.))));';
const landMat = onRoad(lit('#fff', { vertexColors: true, flatShading: true, side: DoubleSide }), '', 'low2');
const WINDOW = '#FFC21A';

function gable(w: number, h: number, d: number, up: number, out = 0.06) {
  // A roof: a triangle pushed along the house.
  const a = w / 2 + out,
    b = d / 2 + out,
    g = new BufferGeometry(),
    p = [
      [-a, 0, b, a, 0, b, 0, up, b],
      [a, 0, -b, -a, 0, -b, 0, up, -b],
      [-a, 0, b, 0, up, b, 0, up, -b],
      [-a, 0, b, 0, up, -b, -a, 0, -b],
      [a, 0, b, a, 0, -b, 0, up, -b],
      [a, 0, b, 0, up, -b, 0, up, b],
      [-a, 0, -b, a, 0, -b, a, 0, b],
      [-a, 0, -b, a, 0, b, -a, 0, b],
    ].flat();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g.translate(0, h, 0);
}
const pane = (x: number, y: number, z: number, w = 0.16, h = 0.2, side = false) =>
  new BoxGeometry(side ? 0.03 : w, h, side ? w : 0.03).translate(x, y, z);
const homeShape = () =>
  painted([
    [new BoxGeometry(1, 0.62, 0.8).translate(0, 0.31, 0), '#FFFFFF'],
    [gable(1, 0.62, 0.8, 0.42), '#A8553F'],
    [new BoxGeometry(0.15, 0.42, 0.15).translate(0.26, 0.92, 0.1), '#9A6A55'],
    [pane(-0.26, 0.36, 0.41), WINDOW],
    [pane(0.26, 0.36, 0.41), WINDOW],
    [new BoxGeometry(0.16, 0.36, 0.03).translate(0, 0.18, 0.41), '#5A3E33'],
    [pane(-0.51, 0.36, 0.18, 0.18, 0.2, true), WINDOW],
    [pane(-0.51, 0.36, -0.18, 0.18, 0.2, true), WINDOW],
    [pane(0.51, 0.36, 0, 0.18, 0.2, true), WINDOW],
    [pane(-0.2, 0.36, -0.41), WINDOW],
    [pane(0.2, 0.36, -0.41), WINDOW],
  ]);
const barnShape = () =>
  painted([
    [new BoxGeometry(1, 0.6, 1.25).translate(0, 0.3, 0), '#B23A2A'],
    [gable(1, 0.6, 1.25, 0.46, 0.05), '#D8DDE0'],
    [new BoxGeometry(0.42, 0.44, 0.03).translate(0, 0.22, 0.635), '#F6EBDD'],
    [new BoxGeometry(0.34, 0.36, 0.04).translate(0, 0.2, 0.64), '#7C261C'],
    [pane(0, 0.78, 0.66, 0.16, 0.15), WINDOW],
    [new CylinderGeometry(0.23, 0.23, 1.15, 10).translate(0.82, 0.57, -0.2), '#C3CCD2'],
    [new SphereGeometry(0.235, 10, 6, 0, 6.3, 0, 1.57).translate(0.82, 1.14, -0.2), '#8FA0AE'],
  ]);
const churchShape = () =>
  painted([
    [new BoxGeometry(0.7, 0.6, 1.2).translate(0, 0.3, 0), '#FBF7EE'],
    [gable(0.7, 0.6, 1.2, 0.46), '#5B6C7C'],
    [new BoxGeometry(0.36, 1.15, 0.36).translate(0, 0.57, 0.66), '#FFFDF6'],
    [new ConeGeometry(0.28, 0.85, 4).rotateY(Math.PI / 4).translate(0, 1.56, 0.66), '#5B6C7C'],
    [pane(0, 0.86, 0.85, 0.14, 0.22), WINDOW],
    [pane(-0.36, 0.34, 0.2, 0.14, 0.28, true), WINDOW],
    [pane(-0.36, 0.34, -0.2, 0.14, 0.28, true), WINDOW],
    [pane(0.36, 0.34, 0.2, 0.14, 0.28, true), WINDOW],
    [pane(0.36, 0.34, -0.2, 0.14, 0.28, true), WINDOW],
    [new BoxGeometry(0.16, 0.32, 0.03).translate(0, 0.16, 0.85), '#8A3B2B'],
  ]);
function tentShape() {
  const list: [BufferGeometry, string][] = [],
    N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2,
      w = (Math.PI * 2) / N,
      c = i % 2 ? '#FFFFFF' : '#C8402A';
    list.push(
      [new CylinderGeometry(0.5, 0.5, 0.36, 1, 1, true, a, w).translate(0, 0.18, 0), c],
      [new CylinderGeometry(0.2, 0.56, 0.26, 1, 1, true, a, w).translate(0, 0.49, 0), c],
      [new CylinderGeometry(0.0, 0.2, 0.34, 1, 1, true, a, w).translate(0, 0.79, 0), c],
      [
        new CylinderGeometry(0.565, 0.565, 0.05, 1, 1, true, a, w).translate(0, 0.345, 0),
        i % 2 ? '#C8402A' : '#FFFFFF',
      ],
    );
  }
  list.push(
    [new CylinderGeometry(0.012, 0.012, 0.3, 5).translate(0, 1.08, 0), '#E9D3A8'],
    [new BoxGeometry(0.2, 0.1, 0.01).translate(0.1, 1.17, 0), '#FFC24A'],
  );
  return painted(list);
}
/** A steel tower that carries wires. */
function poleShape() {
  const list: [BufferGeometry, string][] = [],
    bar = (a: [number, number, number], b: [number, number, number], w = 3) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        o = new Object3D();
      o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      o.lookAt(b[0], b[1], b[2]);
      o.updateMatrix();
      list.push([new BoxGeometry(w, w, l).applyMatrix4(o.matrix), '#C3CDD6']);
    };
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      bar([x * 24, 0, z * 18], [x * 6, 176, z * 5]);
      bar([x * 6, 176, z * 5], [0, 236, 0], 2.5);
    }
  for (let k = 0; k < 4; k++) {
    const a = 1 - k * 0.19,
      b = 1 - (k + 1) * 0.19,
      h0 = k * 44,
      h1 = (k + 1) * 44;
    for (const z of [-1, 1]) {
      bar([-24 * a, h0, 18 * a * z], [24 * b, h1, 18 * b * z], 2);
      bar([24 * a, h0, 18 * a * z], [-24 * b, h1, 18 * b * z], 2);
    }
  }
  bar([-56, 180, 0], [56, 180, 0], 4);
  bar([-40, 218, 0], [40, 218, 0], 4);
  for (const [x, y] of [
    [-52, 176],
    [52, 176],
    [-36, 214],
    [36, 214],
  ] as const)
    list.push([new CylinderGeometry(2.5, 2.5, 9, 5).translate(x, y, 0), '#7FC6B8']);
  return painted(list);
}
/** Wires as thin ribbons that face you, because a line one dot wide would flicker. */
function wire(p: number[], w: number) {
  const pos: number[] = [];
  for (let i = 0; i < p.length; i += 6) {
    const a = p.slice(i, i + 3) as [number, number, number],
      b = p.slice(i + 3, i + 6) as [number, number, number];
    pos.push(
      a[0] - w,
      a[1],
      a[2],
      a[0] + w,
      a[1],
      a[2],
      b[0] + w,
      b[1],
      b[2],
      a[0] - w,
      a[1],
      a[2],
      b[0] + w,
      b[1],
      b[2],
      b[0] - w,
      b[1],
      b[2],
    );
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new Float32BufferAttribute(
      new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  const m = new Mesh(g, onRoad(lit('#DDE4EA', { side: DoubleSide }), '', 'wire'));
  m.frustumCulled = false;
  return m;
}
/** City towers. The windows are painted once, and about half of them are lit at night. */
function cityMat() {
  const r = dice(7),
    paint = (night: boolean) => {
      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 128;
      const q = cv.getContext('2d')!;
      q.fillStyle = night ? '#000' : '#fff';
      q.fillRect(0, 0, 64, 128);
      for (let y = 0; y < 10; y++)
        for (let x = 0; x < 5; x++) {
          const on = r() < 0.55;
          q.fillStyle = night
            ? on
              ? ['#FFC36B', '#FFDFA0', '#FFB04D'][Math.floor(r() * 2.99)]!
              : '#0A1024'
            : '#5D7487';
          q.fillRect(6 + x * 11, 8 + y * 12, 7, 7);
        }
      const t = new CanvasTexture(cv);
      t.colorSpace = SRGBColorSpace;
      return t;
    };
  const lamps = paint(true),
    m = onRoad(
      lit('#fff', { map: paint(false), emissiveMap: lamps, emissive: '#FFFFFF', flatShading: true }),
      '',
      'city',
      '',
    );
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, g) => {
    old.call(m, s, g);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uGlow;');
  };
  return m;
}
const solid = (list: [BufferGeometry, string | Color][], smooth = false) => {
  const m = new Mesh(painted(list, smooth), lit('#fff', { vertexColors: true, flatShading: !smooth }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** Puffs that rise from a chimney and fade by shrinking. */
function smoke(x: number, h: number, r: number, c = '#F3F1EA') {
  const g = new Group();
  for (let i = 0; i < 6; i++) {
    const m = new Mesh(new IcosahedronGeometry(r, 1), lit(c, { flatShading: true }));
    m.userData.i = i / 6;
    g.add(m);
  }
  g.position.set(x, h, 0);
  g.userData.puff = (now: number, load: number) => {
    for (const m of g.children) {
      const t = (now * (0.13 + load * 0.22) + (m.userData.i as number)) % 1;
      m.position.set(t * r * 4.4 + Math.sin(t * 7 + x) * r * 0.4, t * r * 6.5, 0);
      m.scale.setScalar(Math.max(0.01, Math.sin(Math.min(1, t * 1.12) * Math.PI) * (0.75 + t * 0.8)));
    }
  };
  return g;
}
/** One power plant. About 200 dots wide and standing on its own ground. */
function plant(f: Fuel) {
  const g = new Group(),
    add = (...o: Object3D[]) => g.add(...o),
    puffs: Group[] = [];
  let wheel: Object3D[] = [];
  const chimney = (x: number, z: number, h: number, w: number): [BufferGeometry, string][] => [
    [new CylinderGeometry(w * 0.72, w, h, 12).translate(x, h / 2, z), '#F1E7D8'],
    [new CylinderGeometry(w * 0.78, w * 0.82, h * 0.13, 12).translate(x, h * 0.9, z), '#C8402A'],
    [new CylinderGeometry(w * 0.86, w * 0.89, h * 0.13, 12).translate(x, h * 0.62, z), '#C8402A'],
  ];
  if (f === 'nuclear') {
    const tower = (x: number, z: number, k: number): [BufferGeometry, string] => [
      new LatheGeometry(
        Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          return new Vector2((34 + 26 * (1 - t) ** 2.2 + 7 * Math.max(0, t - 0.75) * 4) * k, t * 128 * k);
        }),
        22,
      ).translate(x, 0, z),
      '#EFE9DC',
    ];
    add(
      solid([tower(-50, -14, 1), tower(56, 14, 0.94)], true),
      solid([
        [new CylinderGeometry(22, 22, 40, 14).translate(2, 20, 62), '#DCE5EA'],
        [new SphereGeometry(22, 14, 7, 0, 6.3, 0, 1.57).translate(2, 40, 62), '#B9CBD6'],
        [new BoxGeometry(70, 24, 34).translate(-46, 12, 74), '#8FB4CB'],
      ]),
    );
    puffs.push(smoke(-50, 130, 24), smoke(56, 122, 22));
  } else if (f === 'gas') {
    add(
      solid([
        [new BoxGeometry(128, 44, 62).translate(0, 22, 0), '#E8B04C'],
        [new BoxGeometry(134, 6, 68).translate(0, 46, 0), '#5B6C7C'],
        [new BoxGeometry(44, 66, 48).translate(38, 33, 36), '#D7DEE3'],
        ...chimney(-42, -8, 134, 11),
        ...chimney(-8, -8, 116, 11),
        [new CylinderGeometry(20, 20, 26, 14).translate(-70, 13, 58), '#F6F1E6'],
        [new CylinderGeometry(20, 20, 26, 14).translate(-22, 13, 62), '#F6F1E6'],
      ]),
    );
    puffs.push(smoke(-42, 138, 11), smoke(-8, 120, 10));
  } else if (f === 'coal' || f === 'oil') {
    add(
      solid([
        [new BoxGeometry(118, 60, 64).translate(-10, 30, 0), '#9C5B45'],
        [gable(40, 60, 64, 20, 0).translate(-49, 0, 0), '#5E4A44'],
        [gable(40, 60, 64, 20, 0).translate(-9, 0, 0), '#5E4A44'],
        [gable(38, 60, 64, 20, 0).translate(30, 0, 0), '#5E4A44'],
        ...chimney(66, -10, 168, 14),
        [new ConeGeometry(38, 30, 9).translate(48, 15, 62), '#33302F'],
        [new ConeGeometry(28, 22, 9).translate(0, 11, 70), '#2B2928'],
      ]),
    );
    puffs.push(smoke(66, 172, 19, '#8D847C'));
  } else if (f === 'solar') {
    const list: [BufferGeometry, string][] = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const x = -72 + i * 48,
          z = -40 + j * 46;
        list.push(
          [new BoxGeometry(40, 3, 30).rotateX(0.55).translate(x, 20, z), '#1F4E86'],
          [new BoxGeometry(43, 2, 33).rotateX(0.55).translate(x, 18, z), '#DCE5EA'],
          [new BoxGeometry(1.5, 3.6, 30).rotateX(0.55).translate(x, 20.3, z), '#6FA8D8'],
          [new BoxGeometry(40, 3.6, 1.5).rotateX(0.55).translate(x, 20.3, z), '#6FA8D8'],
          [new CylinderGeometry(2, 2, 18, 5).translate(x, 8, z), '#8FA0AE'],
        );
      }
    add(solid(list));
  } else if (f === 'wind') {
    for (const [x, z, h] of [
      [-44, -20, 176],
      [46, 26, 148],
    ] as const) {
      add(
        solid([
          [new CylinderGeometry(3.4, 6.5, h, 10).translate(x, h / 2, z), '#F7F6F1'],
          [new BoxGeometry(11, 11, 24).translate(x, h, z + 3), '#E4E8EA'],
        ]),
      );
      const s = new Group(),
        blades: [BufferGeometry, string][] = [[new SphereGeometry(6.5, 10, 8), '#C8402A']];
      for (let i = 0; i < 3; i++)
        blades.push([
          new ConeGeometry(6, 74, 4)
            .scale(1, 1, 0.3)
            .translate(0, 40, 0)
            .rotateZ((i * Math.PI * 2) / 3),
          '#FFFFFF',
        ]);
      s.add(solid(blades));
      s.position.set(x, h, z + 18);
      s.userData.rate = 1.1 + x / 300;
      add(s);
      wheel.push(s);
    }
  } else if (f === 'hydro') {
    add(
      solid([
        [new CylinderGeometry(120, 132, 70, 20, 1, false, -0.7, 1.4).translate(0, 35, -112), '#D9D6CC'],
        [new BoxGeometry(150, 5, 14).translate(0, 72, -2), '#A9A79E'],
        [new BoxGeometry(170, 6, 60).translate(0, 3, 52), '#4AA3D8'],
        [new BoxGeometry(16, 56, 4).translate(-38, 28, 14), '#BFE6F7'],
        [new BoxGeometry(16, 56, 4).translate(0, 28, 20), '#BFE6F7'],
        [new BoxGeometry(16, 56, 4).translate(38, 28, 14), '#BFE6F7'],
      ]),
    );
    puffs.push(smoke(0, 6, 9, '#E9F7FD'));
  } else {
    add(
      solid([
        [new CylinderGeometry(30, 30, 64, 16).translate(-30, 32, 0), '#7FAF55'],
        [new SphereGeometry(30, 16, 7, 0, 6.3, 0, 1.57).translate(-30, 64, 0), '#9CC46F'],
        [new BoxGeometry(70, 38, 50).translate(38, 19, 6), '#E9DFC6'],
        ...chimney(52, -8, 92, 9),
      ]),
    );
    puffs.push(smoke(52, 96, 10));
  }
  if (puffs.length) add(...puffs);
  return {
    g,
    spin: (_: Group, now: number, dt: number, load: number) => {
      for (const p of puffs) (p.userData.puff as (n: number, l: number) => void)(now, load);
      for (const w of wheel) w.rotation.z -= dt * (w.userData.rate as number);
    },
  };
}
function merryGoRound() {
  const g = new Group(),
    top = new Group(),
    roof: [BufferGeometry, string][] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      c = i % 2 ? '#FFF3DC' : '#2A6F97';
    roof.push(
      [new CylinderGeometry(4, 84, 40, 1, 1, true, a, Math.PI / 6).translate(0, 116, 0), c],
      [new CylinderGeometry(84, 84, 16, 1, 1, true, a, Math.PI / 6).translate(0, 90, 0), i % 2 ? '#C8402A' : '#FFC24A'],
    );
  }
  roof.push(
    [new CylinderGeometry(14, 14, 90, 10).translate(0, 50, 0), '#FFC24A'],
    [new SphereGeometry(7, 10, 8).translate(0, 140, 0), '#C8402A'],
  );
  top.add(solid(roof));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      c = ['#FFFFFF', '#F28FB1', '#FFC24A', '#58C79A'][i % 4]!,
      h = solid([
        [new BoxGeometry(9, 12, 26), c],
        [new BoxGeometry(7, 18, 8).rotateX(-0.5).translate(0, 11, 13), c],
        [new BoxGeometry(7, 7, 13).translate(0, 19, 19), c],
        [new BoxGeometry(3, 14, 3).translate(3, -11, 9), c],
        [new BoxGeometry(3, 14, 3).translate(-3, -11, -9), c],
        [new CylinderGeometry(1.2, 1.2, 80, 5).translate(0, 26, 0), '#E9D3A8'],
      ]);
    h.position.set(Math.cos(a) * 62, 24, Math.sin(a) * 62);
    h.rotation.y = -a;
    h.userData.horse = true;
    top.add(h);
  }
  g.add(top, solid([[new CylinderGeometry(92, 96, 9, 28).translate(0, 4, 0), '#8A5B3A']]));
  return g;
}
function balloon(i: number) {
  const g = new Group(),
    b = new Group(),
    list: [BufferGeometry, string][] = [],
    two = [
      ['#C8402A', '#FFF3DC'],
      ['#FFC24A', '#1F6F8A'],
      ['#58C79A', '#FFF3DC'],
      ['#F28FB1', '#B5341F'],
      ['#5FB0E5', '#FFF3DC'],
    ][i % 5]!;
  for (let k = 0; k < 12; k++)
    list.push([
      new LatheGeometry(
        Array.from({ length: 12 }, (_, j) => {
          const t = (j / 11) * Math.PI;
          return new Vector2(
            Math.max(0.5, Math.sin(t) * 46 * (t < 1.57 ? 0.72 + 0.28 * Math.sin(t) : 1)),
            -Math.cos(t) * 54,
          );
        }),
        2,
        (k / 12) * Math.PI * 2,
        Math.PI / 6,
      ),
      two[k % 2]!,
    ]);
  list.push([new BoxGeometry(17, 13, 17).translate(0, -82, 0), '#8A5B3A']);
  for (const x of [-7, 7])
    for (const z of [-7, 7]) list.push([new CylinderGeometry(0.7, 0.7, 32, 4).translate(x, -62, z), '#E9D3A8']);
  b.add(solid(list, true));
  b.add(glow([{ x: 0, y: -40, z: 0, r: 90, c: '#FF9A3C' }]));
  g.add(b);
  return g;
}
