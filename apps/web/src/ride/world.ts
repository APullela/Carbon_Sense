/**
 * What stands on the carbon land (land.ts). The road tells one story and the land beside each stop belongs to it: diamonds, the power plants
 * of the real mix, a burning data center, wind and sun, homes, the same data center after the fix, the bare bones of it all, and a forest.
 */
import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  Object3D,
  Vector3,
  type Group,
  type Material,
} from 'three';
import type { Fuel, Grid } from '@cs/grid';
import { FUEL_NAME } from '@/content/fuels';
import { STOPS, type StopId } from '@/content/stops';
import type { Chunk } from './coaster';
import { glow, type Lamp } from './glow';
import { haze, type Light } from './light';
import { bumps, dice, lit, painted } from './paper';
import { buildLand, diamond, gem, molecules, plumes, RIDES_ALONG, shard, sparks, type Pad, type Stack } from './land';
import { form, spots } from './forms';
import { onRoad, roadDepth, U } from './shape';
import { board, hall, homeShape, LIT_WINDOWS, plant } from './shapes';

type Part = { m: Matrix4; c: Color; y: number };
/** One shape, drawn many times. It is cut into pieces along the road, and pieces you can't see aren't drawn. */
const propDepth = onRoad(new MeshDepthMaterial(), RIDES_ALONG.move, 'propDepth');
class Many {
  private list: Part[] = [];
  private o = new Object3D();
  constructor(
    readonly shape: BufferGeometry,
    private mat: Material,
    private casts = true,
  ) {}
  add(
    x: number,
    h: number,
    y: number,
    s: number | [number, number, number],
    turn: number | [number, number, number] = 0,
    c: string | Color = '#fff',
  ) {
    const o = this.o;
    o.position.set(x, h, y);
    if (typeof turn === 'number') o.rotation.set(0, turn, 0);
    else o.rotation.set(...turn);
    if (typeof s === 'number') o.scale.setScalar(s);
    else o.scale.set(...s);
    o.updateMatrix();
    this.list.push({ m: o.matrix.clone(), c: new Color(c), y });
  }
  build(size: number): Chunk[] {
    const by = new Map<number, Part[]>();
    for (const p of this.list) {
      const k = Math.floor(p.y / size),
        l = by.get(k);
      if (l) l.push(p);
      else by.set(k, [p]);
    }
    return [...by].map(([k, ps]) => {
      const m = new InstancedMesh(this.shape, this.mat, ps.length);
      ps.forEach((p, i) => {
        m.setMatrixAt(i, p.m);
        m.setColorAt(i, p.c);
      });
      m.frustumCulled = false;
      m.castShadow = this.casts;
      m.receiveShadow = true;
      m.customDepthMaterial = propDepth;
      m.userData.rises = true;
      return { o: m, y0: k * size, y1: (k + 1) * size, casts: this.casts };
    });
  }
}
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
  air: ReturnType<typeof molecules>;
};
const SUN = { value: new Vector3(-0.5, 0.7, 0.4) };
/** The haze takes the color of the sky, hour by hour, and smoke is lit from where the sun or the moon stands. */
export const tint = (l: Light, view: Matrix4) => {
  (U.uFog.value as Color).copy(l.fog);
  SUN.value.copy(l.sun.position).sub(l.sun.target.position).transformDirection(view);
};
/** `side` is where its big word stands: -1 left, 1 right. `top` is how far back its first card leans. */
export type Zone = {
  id: StopId;
  y0: number;
  y1: number;
  side: number;
  top: number;
  gap: { a: number; b: number } | null;
};
type Kind = 'plant' | 'hot' | 'calm' | 'homes' | 'solar' | 'gems';
type Place = Pad & { kind: Kind; side: number };

export function buildWorld(
  grid: Grid,
  W: number,
  H: number,
  G: number,
  total: number,
  coaster: { x: number },
  zones: Zone[],
): World {
  const u = G / 900,
    slim = W < 600,
    start = -2.6 * H,
    end = total + 0.5 * H,
    edge = W / 2,
    size = H * 0.9,
    big = slim ? 0.52 : 1,
    r = dice(20261223),
    chunks: Chunk[] = [],
    turn: World['turn'] = [],
    lamps: Lamp[] = [],
    stacks: Stack[] = [],
    embers: { x: number; y: number; h: number }[] = [],
    places: Place[] = [],
    zone = (id: StopId) => {
      const z = zones.find((q) => q.id === id)!;
      return { a: Math.max(z.y0, -2.2 * H), b: z.y1 };
    },
    place = (kind: Kind, side: number, d: number, y: number, rad: number, h: number) => {
      const p: Place = { kind, side, x: side * (edge + d * u), y, r: rad * big * u, h };
      places.push(p);
      return p;
    },
    L = slim ? 118 : 330,
    R = slim ? 215 : 760,
    /** `n` places spread from `a` to `b`. */
    spread = (a: number, b: number, n: number, f: (y: number, k: number) => void) => {
      for (let k = 0; k < n; k++) f(a + ((k + 0.5) / n) * (b - a), k);
    },
    fits = (a: number, b: number, w: number) => Math.max(1, Math.floor((b - a) / (w * 2 * big * u)));

  // ---- where everything goes ----
  const st = zone('start');
  place('gems', -1, L, -0.62 * H, 210, 40);
  if (!slim) {
    place('gems', 1, R + 40, -0.95 * H, 230, 80);
    place('gems', -1, L + 520, st.a + 0.5 * H, 260, 120);
  }
  // Right now: how many plants there are of each kind follows the grid's real mix, and each kind has its name on a board.
  const pw = zone('now'),
    from = pw.a - 0.3 * H,
    sides: [number, number][] = slim
      ? [
          [-1, L],
          [1, R],
        ]
      : [
          [-1, L],
          [1, R],
          [-1, L + 480],
        ],
    lines = fits(from, pw.b, 215),
    mix = Object.entries(grid.now.mix) as [Fuel, number][],
    have = new Map<Fuel, number>(),
    plants: { p: Place; f: Fuel; first: boolean }[] = [];
  for (let k = 0; k < lines; k++)
    sides.forEach(([s, d], j) => {
      // Whoever is furthest behind their share goes next, so the row keeps the same proportions as the mix.
      const n = plants.length + 1,
        f = mix.map(([q, v]) => [q, v * n - (have.get(q) ?? 0) * 100] as const).sort((x, y) => y[1] - x[1])[0]![0];
      have.set(f, (have.get(f) ?? 0) + 1);
      const y = from + ((k + 0.5 + (j ? 0.3 * (j === 1 ? 1 : -1) : 0)) / lines) * (pw.b - from);
      plants.push({ p: place('plant', s, d, y, 200, j === 2 ? 70 : 10), f, first: have.get(f) === 1 });
    });
  for (const id of ['wasted', 'proof'] as const) {
    const z = zone(id),
      n = Math.min(3, fits(z.a, z.b, 260));
    spread(z.a, z.b, n, (y, k) => {
      place(id === 'wasted' ? 'hot' : k % 2 ? 'gems' : 'calm', -1, L + 10, y, 225, 14);
      if (!slim) place(id === 'wasted' ? 'hot' : k % 2 ? 'calm' : 'gems', 1, R + 20, y + 0.12 * H, 230, 40);
    });
  }
  const cl = zone('clean');
  spread(cl.a, cl.b, Math.min(3, fits(cl.a, cl.b, 260)), (y) => place('solar', -1, L, y, 215, 26));
  const ho = zone('home');
  spread(ho.a, ho.b, Math.min(4, fits(ho.a, ho.b, 260)), (y) => {
    place('homes', -1, L + 10, y, 240, 20);
    if (!slim) place('homes', 1, R + 20, y + 0.1 * H, 240, 50);
  });

  // ---- the land, and what grows on single columns ----
  const paint = (key: string, frag = '') =>
      onRoad(lit('#fff', { vertexColors: true, flatShading: true }), RIDES_ALONG.move, `prop${key}`, frag),
    tree = new Many(
      painted([
        [new CylinderGeometry(0.05, 0.07, 0.3, 6).translate(0, 0.1, 0), '#152F54'],
        [new ConeGeometry(0.4, 0.5, 9).translate(0, 0.42, 0), '#C4D8F1'],
        [new ConeGeometry(0.33, 0.46, 9).translate(0, 0.66, 0), '#DCE8F7'],
        [new ConeGeometry(0.25, 0.42, 9).translate(0, 0.9, 0), '#EDF3FC'],
        [new ConeGeometry(0.16, 0.38, 9).translate(0, 1.14, 0), '#FFFFFF'],
      ]),
      onRoad(
        lit('#fff', { vertexColors: true, roughness: 0.8 }),
        `${RIDES_ALONG.move}p.x+=sin(uTime*1.2+p.z*.009+p.x*.013)*max(0.,position.y)*.035*length(instanceMatrix[1].xyz);`,
        'tree',
      ),
    ),
    // Windows are the only yellow in a house, so the shader can find them and light them after dark.
    house = new Many(homeShape(), paint('house', LIT_WINDOWS)),
    panel = new Many(
      painted([
        [new CylinderGeometry(0.42, 0.42, 0.035, 6).rotateY(Math.PI / 6), ['#B5CFEE', '#17345F', '#17345F']],
        [new CylinderGeometry(0.03, 0.03, 0.3, 6).translate(0, -0.15, 0), '#99B0CD'],
      ]),
      onRoad(
        lit('#fff', { vertexColors: true, flatShading: true, roughness: 0.12, metalness: 0.5 }),
        RIDES_ALONG.move,
        'panel',
        'vec2 pc=abs(fract(vRoad.xz/(9.*uUnit))-.5);outgoingLight*=mix(.72,1.12,step(.06,min(pc.x,pc.y)));',
      ),
    ),
    // Close to the road you can see single stones, and each one bends the light. This is the most expensive material here, so there are few.
    stone = diamond(true),
    crystal = new Many(shard(), stone),
    jewel = new Many(gem(), stone),
    wild = (y: number) => zones.findLast((z) => y >= z.y0)?.id ?? 'start',
    gi = zone('give'),
    home = [0, 1, 2, 3].map((k) => (k * Math.PI) / 3),
    TREES = ['#2C62A8', '#1F4477', '#3F74B8', '#1B3D6C'];
  chunks.push(
    ...buildLand({
      W,
      H,
      G,
      start,
      end,
      coaster: coaster.x,
      pads: places,
      patches: zones.map((z) => ({
        y0: z.y0,
        y1: z.y1,
        ground: STOPS.find((s) => s.id === z.id)!.ground,
        bare: z.id === 'made',
      })),
      heat: (y) => {
        const id = wild(y);
        if (id === 'made' || id === 'give' || id === 'proof') return 0;
        return 0.15 + 0.6 * haze(grid, ((y - H * 0.15) / (total - H * 0.3)) * 23);
      },
      veins: (y) => haze(grid, ((y - H * 0.15) / (total - H * 0.3)) * 23),
      seat: ({ x, y, h, pad, far, n }) => {
        const p = pad as Place | null,
          id = wild(y),
          lane = x > 0 && Math.abs(x - coaster.x) < 105 * u;
        if (p) {
          const q = Math.hypot(x - p.x, y - p.y) / p.r;
          if (p.kind === 'homes' && q < 0.98 && n < 0.72)
            house.add(x, h - 2 * u, y, (30 + n * 14) * u * (slim ? 0.9 : 1), home[Math.floor(n * 40) % 4]!, '#FFFFFF');
          else if (p.kind === 'solar' && q < 0.96) panel.add(x, h + 17 * u, y, 62 * u, [0.42, 0, 0], '#FFFFFF');
          else if (p.kind === 'gems' && q < 0.8 && n < 0.5 + 0.5 * (1 - q)) {
            const s = (70 + 300 * (1 - q) ** 1.6 * (0.55 + 0.45 * bumps(x, y, 3))) * u * (slim ? 0.62 : 1);
            crystal.add(
              x,
              h - 6 * u,
              y,
              [s * 1.05, s, s * 1.05],
              [((y - p.y) / p.r) * 0.5, n * 6, -((x - p.x) / p.r) * 0.5],
            );
          }
          return;
        }
        if (id === 'give' && !lane && y < gi.b && n < 0.62 && far > 30) {
          const s = (52 + 46 * n + 30 * bumps(x / (90 * u), y / (90 * u), 2)) * u * (slim ? 0.72 : 1);
          tree.add(x, h - 3 * u, y, s, n * 6, TREES[Math.floor(n * 97) % 4]!);
        } else if ((id === 'start' || id === 'proof') && !lane && n > 0.972 && far < 900) {
          const s = (30 + 1400 * (n - 0.972)) * u * (slim ? 0.7 : 1);
          jewel.add(x, h + s * 0.86, y, s, [0.15, n * 60, 0.1]);
        } else if (id === 'wasted' && far < 760 && n < (slim ? 0.5 : 0.22)) embers.push({ x, y, h: h - 20 * u });
      },
    }),
  );
  for (const m of [tree, house, panel, crystal, jewel]) chunks.push(...m.build(size));

  // ---- the big things ----
  const put = (made: { g: Group; spin: World['turn'][number]['spin'] }, x: number, y: number, h: number, k: number) => {
    made.g.scale.setScalar(k * u);
    turn.push({ o: made.g, x, y, h, spin: made.spin });
  };
  for (const { p, f, first } of plants) {
    const k = (p.side > 0 ? 1.5 : 1.36) * big,
      made = plant(f);
    put(made, p.x, p.y, p.h * u + 2 * u, k);
    for (const s of made.stacks)
      stacks.push({
        x: p.x + s.x * k * u,
        h: (p.h + s.h * k) * u,
        y: p.y + s.z * k * u,
        r: s.r * k * u,
        dark: s.dark,
        tall: (s.dark > 0.5 ? 560 : 430) * big * u,
      });
    if (first)
      put(
        board(`${FUEL_NAME[f]} ${grid.now.mix[f] ?? 0}%`),
        p.x - p.side * (slim ? 34 : 60) * u,
        p.y + p.r * (slim ? 0.8 : 0.86),
        p.h * u + 6 * u,
        slim ? 0.72 : 1.35,
      );
  }
  // Between the stops the road was empty.
  for (const f of spots(zones, W, G)) {
    // On a phone it stands at its own stop, and otherwise before the next one.
    const z = zones[slim ? f.n : f.n + 1]!;
    put(form(f.n, STOPS.find((s) => s.id === z.id)!.ground === 'paper'), f.x, f.y, 0, f.k);
  }
  const named = new Set<Kind>();
  for (const p of places) {
    if (p.kind !== 'hot' && p.kind !== 'calm') continue;
    const hot = p.kind === 'hot',
      k = 1.42 * big;
    for (const [j, dy] of [-84, 76].entries()) {
      put(hall(hot, j), p.x, p.y + dy * k * u, p.h * u + 2 * u, k);
      if (hot) {
        lamps.push({ x: p.x, y: p.h * u + 40 * u, z: p.y + (dy + 50) * k * u, r: 260 * k * u, c: '#FF5C1A' });
        for (const x of [-78, 26])
          stacks.push({
            x: p.x + x * k * u,
            h: (p.h + 80 * k) * u,
            y: p.y + dy * k * u,
            r: 15 * k * u,
            dark: 0.8,
            tall: 420 * big * u,
          });
      }
    }
    if (!named.has(p.kind)) {
      named.add(p.kind);
      put(
        board(hot ? 'Before the fix' : 'After the fix'),
        // On the roof of the far hall. Beside the halls the window's edge cut the words off.
        p.x - p.side * (slim ? 24 : 40) * u,
        p.y - 84 * k * u,
        (p.h + 92 * k) * u,
        slim ? 0.72 : 1.35,
      );
    }
  }
  // Wind turbines stand on the ridges, further out.
  spread(cl.a - 0.1 * H, cl.b, slim ? 3 : 5, (y, k) => {
    put(plant('wind'), edge + (slim ? 190 : 560 + (k % 2) * 260) * u, y, 60 * u, slim ? 0.8 : 1.9);
    if (!slim) put(plant('wind'), -(edge + (760 + (k % 2) * 200) * u), y + 0.1 * H, 90 * u, 1.9);
  });
  void r;
  if (stacks.length) chunks.push({ o: plumes(stacks, slim ? 12 : 18, SUN), y0: -1e9, y1: 1e9 });
  if (embers.length) chunks.push({ o: sparks(embers, u), y0: -1e9, y1: 1e9 });
  if (lamps.length) chunks.push({ o: glow(lamps, true), y0: -1e9, y1: 1e9 });
  return { chunks, turn, air: molecules(W, G, coaster.x) };
}
