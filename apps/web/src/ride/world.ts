/**
 * What you see beside the road. The road is a long pier, and round it lies the sea off Virginia: islands with villages, a city,
 * a fair, a lighthouse, boats, and the power plants that feed it all.
 * How many plants there are of each kind follows the grid's real mix. The wind turbines stand in the water, like the real ones off Virginia Beach.
 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  type Group,
  type Material,
} from 'three';
import type { Fuel, Grid } from '@cs/grid';
import { clamp, lerp } from '@/lib/env';
import type { Chunk } from './coaster';
import { glow, type Lamp } from './glow';
import type { Light } from './light';
import { bumps, dice, lit, painted } from './paper';
import { onRoad, roadDepth } from './shape';
import {
  balloon,
  barnShape,
  churchShape,
  cityMat,
  dolphins,
  gulls,
  homeShape,
  lighthouse,
  LIT_WINDOWS,
  merryGoRound,
  plant,
  poleShape,
  sailboat,
  ship,
  tentShape,
  wire,
} from './shapes';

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
type Isle = { x: number; y: number; rx: number; ry: number; peak: number; seed: number };

const SEA = {
  uSky: { value: new Color() },
  uSunny: { value: new Color() },
  uEdge: { value: 700 },
  uSize: { value: 1 },
};
/** The water takes the color of the sky above it, hour by hour. */
export const tint = (l: Light) => {
  SEA.uSky.value.copy(l.low).lerp(l.top, 0.42);
  SEA.uSunny.value.copy(l.sun.color).multiplyScalar(Math.min(1.6, l.sun.intensity));
};
/** Every face of the water is a small mirror. Some catch the sky, a few catch the sun. Far out, the sea fades into mist. */
const water = () => {
  const m = onRoad(
      lit('#fff', { vertexColors: true, flatShading: true, transparent: true }),
      `float far=smoothstep(0.,160.,abs(p.x)-uEdge);
p.y+=uSize*(.35+.65*far)*(6.*sin(p.x*.011/uSize+uTime*.8)+5.*sin(p.z*.016/uSize-uTime*.95+p.x*.006/uSize)+3.*sin((p.x-p.z)*.023/uSize+uTime*1.3));`,
      'sea',
      `float off=abs(vRoad.x)-uEdge;float mist=smoothstep(1500.*uSize,2300.*uSize,off);
if(uBones<.5){vec3 N=normalize(normal),V=normalize(vViewPosition);
float fr=pow(1.-clamp(dot(N,V),0.,1.),2.2);outgoingLight=mix(outgoingLight,uSky*.95,.07+.5*fr);
#if NUM_DIR_LIGHTS>0
float sp=pow(max(dot(N,normalize(directionalLights[0].direction+V)),0.),70.);outgoingLight+=uSunny*sp*.36;
#endif
// Short white lines that come and go, the way far waves do.
vec2 w=vec2(vRoad.x/(74.*uSize),vRoad.z/(25.*uSize));w.x+=.5*mod(floor(w.y),2.);vec2 id=floor(w),f=fract(w)-.5;
float h=fract(sin(dot(mod(id,97.),vec2(12.99,78.23)))*43758.55),life=sin(uTime*(.5+h)+h*40.);
float ln=(1.-smoothstep(.05,.11,abs(f.y+.12*sin(f.x*5.+h*6.))))*(1.-smoothstep(.14+.2*h,.2+.2*h,abs(f.x)))*step(.62,h)*smoothstep(.1,.8,life)*(1.-smoothstep(.12,.5,fwidth(w.y)));
outgoingLight=mix(outgoingLight,mix(uSky,vec3(1.),.6)*(.55+.45*(1.-uGlow)),ln*.8);
// After dark every lamp on the pier lies on the water as a long soft streak, broken up by the waves.
float zz=vRoad.z/(190.*uSize)+.05*sin(off/(13.*uSize)-uTime*2.);
float lamp=pow(.5+.5*cos(zz*6.2832),7.)*exp(-max(off,0.)/(120.*uSize));
outgoingLight+=vec3(1.,.5,.15)*uGlow*lamp*(.35+.65*smoothstep(-.06,.1,N.x+.05*sin(uTime*1.7+vRoad.x*.03)));}
diffuseColor.a=(1.-mist)*.93;`,
    ),
    old = m.onBeforeCompile;
  m.onBeforeCompile = (s, g) => {
    old.call(m, s, g);
    Object.assign(s.uniforms, SEA);
    s.vertexShader = `uniform float uEdge,uSize;\n${s.vertexShader}`;
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nuniform vec3 uSky,uSunny;uniform float uEdge,uSize;',
    );
  };
  return m;
};

export function buildWorld(grid: Grid, W: number, H: number, G: number, total: number, coaster: { x: number }): World {
  const u = G / 900,
    slim = W < 600,
    start = -2.6 * H,
    end = total + 0.5 * H,
    edge = W / 2 + 17,
    size = H * 0.9,
    WATER = -46 * u,
    r = dice(20261223),
    chunks: Chunk[] = [],
    turn: World['turn'] = [],
    isles: Isle[] = [],
    lamps: Lamp[] = [],
    pick = <T>(a: T[]) => a[Math.floor(r() * 0.9999 * a.length)]!;
  SEA.uEdge.value = edge;
  SEA.uSize.value = u;

  // ---- where everything goes ----
  const isle = (d: number, y: number, s: number, rx: number, ry: number, peak = 0) => {
    const i: Isle = { x: s * (edge + d * u), y, rx: rx * u, ry: ry * u, peak: peak * u, seed: r(0, 90) };
    isles.push(i);
    return i;
  };
  /** 0 in the middle of an island, 1 where it meets the water. The shore goes in and out. */
  const out = (i: Isle, x: number, y: number) => {
    const a = (x - i.x) / i.rx,
      b = (y - i.y) / i.ry,
      q = Math.hypot(a, b);
    return q / (0.8 + 0.4 * bumps((a / (q + 1e-6)) * 1.6 + i.seed, (b / (q + 1e-6)) * 1.6 + i.seed, 3));
  };
  const height = (i: Isle, x: number, y: number) => {
    const q = out(i, x, y),
      hill = soft(0.72, 0.05, q) * i.peak * (0.55 + 0.75 * bumps(x / (74 * u), y / (74 * u), 5));
    return WATER + (q > 1 ? -70 * u * (q - 1) * 2 : 20 * u * soft(1, 0.8, q) + hill);
  };
  /** The height of the ground, or nothing where there is water. */
  const ground = (x: number, y: number) => {
    let h = -1e9;
    for (const i of isles) if (Math.abs(i.y - y) < i.ry * 1.3 && out(i, x, y) < 0.86) h = Math.max(h, height(i, x, y));
    return h;
  };
  const taken: { x: number; y: number; r: number }[] = [],
    free = (x: number, y: number, q: number) => taken.every((t) => (t.x - x) ** 2 + (t.y - y) ** 2 > (t.r + q) ** 2),
    clear = (x: number, y: number, k: number) =>
      isles.every((i) => Math.hypot((x - i.x) / (i.rx + k), (y - i.y) / (i.ry + k)) > 1.12);

  // Power plants, on the left where the coaster isn't. Each has an island, except the wind turbines.
  const mix = Object.entries(grid.now.mix) as [Fuel, number][],
    n = Math.max(9, Math.round(total / (H * 0.72))),
    have = new Map<Fuel, number>(),
    plants: { x: number; y: number; f: Fuel; i: Isle | null }[] = [];
  for (let i = 0; i < n; i++) {
    // Whoever is furthest behind their share goes next, so the row keeps the same proportions as the mix.
    const f = mix
      .map(([k, v]) => [k, v * (i + 1) - (have.get(k) ?? 0) * 100] as const)
      .sort((a, b) => b[1] - a[1])[0]![0];
    have.set(f, (have.get(f) ?? 0) + 1);
    const y = H * 0.12 + (i * (total + H * 0.1)) / n,
      d = slim ? 84 : 205;
    plants.push({
      x: -(edge + d * u),
      y,
      f,
      i: f === 'wind' ? null : isle(d, y, -1, slim ? 100 : 178, slim ? 130 : 172),
    });
  }
  // A fair at the start and at the end, a city about as far along as "Right now", and villages, farms and woods between them.
  const fairs = slim
      ? []
      : [
          {
            i: isle(470, 0, 1, 260, 270),
            tents: [
              [-120, 30, 1.25],
              [30, 110, 0.9],
              [-20, -130, 1],
              [130, -30, 0.8],
            ],
            round: false,
          },
          {
            i: isle(350, -0.42 * H, -1, 290, 330),
            tents: [
              [-60, -190, 1.1],
              [90, -90, 0.85],
              [130, 60, 1.05],
            ],
            round: true,
          },
          {
            i: isle(500, total - 1.0 * H, 1, 250, 250),
            tents: [
              [-70, 10, 1.2],
              [60, 110, 0.9],
              [80, -90, 1.05],
            ],
            round: false,
          },
          {
            i: isle(560, total - 0.42 * H, -1, 240, 280),
            tents: [
              [60, 90, 1.1],
              [70, -120, 0.9],
            ],
            round: true,
          },
        ],
    cities = slim ? [] : [isle(640, total * 0.185, 1, 300, 400), isle(720, total * 0.72, -1, 280, 360)],
    towns: { i: Isle; kind: 'village' | 'farm' | 'wood' | 'light' }[] = [];
  const alone = (x: number, y: number, k: number) =>
    isles.every((i) => Math.hypot((x - i.x) / (i.rx + k * u), (y - i.y) / (i.ry + k * u)) > 0.86);
  for (let y = -1.5 * H, k = 0; y < end; y += (slim ? 0.62 : 0.36) * H, k++) {
    const s = k % 2 ? 1 : -1,
      d = slim ? r(120, 210) : s > 0 ? r(500, 760) : r(520, 860),
      kind = (['village', 'wood', 'farm', 'light', 'wood', 'village', 'wood', 'farm'] as const)[k % 8]!,
      big = kind === 'wood' ? r(110, 190) : kind === 'light' ? r(90, 120) : r(170, 220),
      k2 = slim ? 0.5 : 1;
    if (!alone(s * (edge + d * u), y, big * k2)) continue;
    towns.push({
      i: isle(
        d,
        y,
        s,
        big * k2,
        big * k2 * r(0.9, 1.25),
        kind === 'wood' ? r(70, 250) * k2 : kind === 'light' ? 26 : 12,
      ),
      kind,
    });
  }

  // ---- the islands ----
  const byRow = new Map<number, Isle[]>();
  for (const i of isles) {
    const k = Math.floor(i.y / size);
    byRow.set(k, [...(byRow.get(k) ?? []), i]);
  }
  const SAND = ['#EBD6A2', '#E2C98F'],
    GRASS = ['#8DB65A', '#7DAA52', '#99BE63', '#70A04E'],
    ROCK = ['#8E9AA0', '#7F8D96', '#A3A79F'];
  for (const [, list] of byRow) {
    const pos: number[] = [],
      col: number[] = [],
      c = new Color();
    for (const i of list) {
      const N = Math.max(16, Math.round((i.rx + i.ry) / (17 * u))),
        rings = [0, 0.2, 0.4, 0.57, 0.72, 0.84, 0.94, 1, 1.05, 1.3],
        at = (k: number, a: number): [number, number, number] => {
          const jig = k > 0 && k < 6 ? 0.06 * (bumps(k * 3.3, a * 1.7, i.seed) - 0.5) : 0,
            t = ((a + (k % 2) * 0.5) / N) * Math.PI * 2,
            ca = Math.cos(t),
            sa = Math.sin(t),
            edge0 = 0.8 + 0.4 * bumps(ca * 1.6 + i.seed, sa * 1.6 + i.seed, 3),
            q = (rings[k]! + jig) * edge0,
            x = i.x + ca * q * i.rx,
            y = i.y + sa * q * i.ry;
          return [x, height(i, x, y), y];
        };
      for (let k = 0; k < rings.length - 1; k++)
        for (let a = 0; a < N; a++) {
          const o = k % 2,
            q = [at(k, a), at(k, a + 1), at(k + 1, a), at(k + 1, a + 1)] as const;
          for (const f of (o
            ? [
                [q[0], q[1], q[3]],
                [q[0], q[3], q[2]],
              ]
            : [
                [q[0], q[1], q[2]],
                [q[1], q[3], q[2]],
              ]) as [number, number, number][][]) {
            const h = (f[0]![1] + f[1]![1] + f[2]![1]) / 3 - WATER,
              mx = (f[0]![0] + f[1]![0] + f[2]![0]) / 3,
              my = (f[0]![2] + f[1]![2] + f[2]![2]) / 3,
              tone = bumps(mx / (30 * u), my / (30 * u), 9),
              steep = Math.max(f[0]![1], f[1]![1], f[2]![1]) - Math.min(f[0]![1], f[1]![1], f[2]![1]);
            if (k >= 7) c.set(k === 7 ? '#F6FBF8' : '#D9CB97');
            else if (k >= 5) c.set(SAND[tone > 0.5 ? 1 : 0]!);
            else if (steep > 44 * u && h > 60 * u) c.set(ROCK[Math.floor(tone * 2.99)]!);
            else c.set(GRASS[Math.floor(tone * 3.99)]!);
            c.multiplyScalar(0.93 + 0.12 * tone);
            // Seen from above, so the side that faces up comes first.
            pos.push(...f[0]!, ...f[2]!, ...f[1]!);
            for (let z = 0; z < 3; z++) col.push(c.r, c.g, c.b);
          }
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new Mesh(g, onRoad(lit('#fff', { vertexColors: true, flatShading: true, side: DoubleSide }), '', 'low'));
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = roadDepth;
    chunks.push({
      o: m,
      y0: Math.min(...list.map((i) => i.y - i.ry * 1.3)),
      y1: Math.max(...list.map((i) => i.y + i.ry * 1.3)),
    });
  }

  // ---- the sea ----
  const cell = 0.064 * H,
    rows = Math.ceil(size / cell),
    cols = Math.ceil((2.6 * H) / cell),
    sea = water(),
    NEAR = new Color('#2FA3B4'),
    DEEP = new Color('#1C5F98');
  for (let k = Math.floor(start / size); k * size < end; k++) {
    const pos: number[] = [],
      col: number[] = [],
      c = new Color();
    for (const s of [-1, 1]) {
      const at = (i: number, j: number): [number, number, number] => {
        const J = k * rows + j,
          jx = i ? (bumps(i * 7.3, J * 3.1, s + 2) - 0.5) * 0.66 : 0,
          jy = (bumps(i * 2.9, J * 5.7, s + 9) - 0.5) * 0.66;
        return [s * (edge - 30 + (i + jx) * cell * (1 + i * 0.02)), WATER, ((J + jy) * size) / rows];
      };
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)] as const;
          for (const f of [
            [q[0], q[1], q[2]],
            [q[1], q[3], q[2]],
          ] as const) {
            const x = (f[0][0] + f[1][0] + f[2][0]) / 3,
              y = (f[0][2] + f[1][2] + f[2][2]) / 3;
            let near = 0.5 * soft(230 * u, 0, Math.abs(x) - edge);
            for (const w of isles)
              if (Math.abs(w.y - y) < w.ry * 2)
                near = Math.max(near, soft(1.75, 1, Math.hypot((x - w.x) / w.rx, (y - w.y) / w.ry)));
            c.lerpColors(DEEP, NEAR, near).multiplyScalar(0.93 + 0.14 * bumps(x * 0.9, y * 0.9, 9));
            pos.push(...(s > 0 ? [...f[0], ...f[2], ...f[1]] : [...f[0], ...f[1], ...f[2]]));
            for (let z = 0; z < 3; z++) col.push(c.r, c.g, c.b);
          }
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new Mesh(g, sea);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.renderOrder = -5;
    chunks.push({ o: m, y0: k * size, y1: (k + 1) * size });
  }

  // ---- things on the islands ----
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
    leafy = new Many(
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
    block = new Many(painted([[new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), '#FFFFFF']]), paint()),
    pile = new Many(
      painted([
        [new CylinderGeometry(6, 7, 78, 7).translate(0, -30, 0), '#8A5B3A'],
        [new CylinderGeometry(7, 7, 5, 7).translate(0, 11, 0), '#FFF3DC'],
      ]),
      paint(),
    ),
    bale = new Many(
      painted([[new CylinderGeometry(0.5, 0.5, 0.8, 10).rotateZ(Math.PI / 2).translate(0, 0.5, 0), '#FFFFFF']]),
      paint(),
    );
  const GREENS = ['#4E8A4A', '#5D9A4E', '#3F7A4C', '#6CA653', '#478058'],
    LEAVES = ['#E0A93F', '#D9823B', ...GREENS, ...GREENS, ...GREENS],
    PINES = ['#2F6B4B', '#3A7750', '#275C46', '#467F52'];

  for (const p of plants) {
    const made = plant(p.f);
    taken.push({ x: p.x, y: p.y, r: 116 * u });
    turn.push({ o: made.g, x: p.x, y: p.y, h: p.i ? WATER + 19 * u : WATER - 6 * u, spin: made.spin });
    made.g.scale.setScalar((slim ? 0.62 : 0.95) * u);
  }
  // Power lines run from the plants, along the whole pier, to everything that needs them. Their feet stand on blocks in the water.
  const wires: number[] = [],
    lineX = slim ? 165 * u : 400 * u;
  let was: { x: number; h: number; y: number } | null = null;
  for (let y = start; y < end; y += 0.56 * H) {
    const x = -(edge + lineX),
      on = ground(x, y),
      h = Math.max(WATER + 9 * u, on),
      k = (slim ? 0.62 : 1) * u;
    pole.add(x, h, y, k);
    if (on < WATER) block.add(x, WATER - 26 * u, y, [70 * k, 36 * u, 56 * k], 0, '#D9D6CC');
    taken.push({ x, y, r: 34 * u });
    const now = { x, h, y };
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
              lerp(was.h, now.h, q) + dh * k - Math.sin(Math.PI * q) * 40 * k,
              lerp(was.y, now.y, q),
            );
    was = now;
  }
  chunks.push({ o: wire(wires, 1.5 * u), y0: -1e9, y1: 1e9 });

  for (const f of fairs) {
    for (const [i, [dx, dy, k]] of f.tents.entries()) {
      const x = f.i.x + dx! * u,
        y = f.i.y + dy! * u;
      tent.add(
        x,
        Math.max(WATER + 14 * u, ground(x, y)) - 2 * u,
        y,
        130 * k! * u,
        r() * 3,
        ['#F4F0E4', '#FFE7B8', '#FFD9CC'][i % 3]!,
      );
      taken.push({ x, y, r: 86 * k! * u });
      lamps.push({ x, y: WATER + 80 * k! * u, z: y, r: 120 * k! * u, c: '#FF9A4A' });
    }
    if (!f.round) continue;
    const g = merryGoRound(),
      x = f.i.x + (f.i.x < 0 ? 95 : -95) * u,
      y = f.i.y + 110 * u;
    g.scale.setScalar(1.15 * u);
    taken.push({ x, y, r: 110 * u });
    turn.push({
      o: g,
      x,
      y,
      h: WATER + 19 * u,
      spin: (o, now) => {
        const top = o.children[0]!;
        top.rotation.y = now * 0.5;
        top.children.forEach((c, i) => {
          if (c.userData.horse) c.position.y = 24 + Math.sin(now * 2.4 + i * 1.7) * 7;
        });
      },
    });
    lamps.push({ x, y: WATER + 90 * u, z: y, r: 190 * u, c: '#FFB45A' });
  }
  for (const c of cities)
    for (let i = 0; i < 46; i++) {
      const x = c.x + r(-0.72, 0.72) * c.rx,
        y = c.y + r(-0.76, 0.76) * c.ry,
        q = out(c, x, y);
      if (q > 0.8 || !free(x, y, 26 * u)) continue;
      const w = r(34, 58) * u,
        h = (40 + 190 * (1 - q) * r(0.45, 1)) * u;
      tower.add(
        x,
        height(c, x, y) - 6 * u,
        y,
        [w, h, w * r(0.8, 1.2)],
        r(-0.1, 0.1),
        pick(['#C9D3DA', '#D8C9B4', '#B7C4CF', '#C7B2A2', '#A9BAC9']),
      );
      taken.push({ x, y, r: w * 0.7 });
      if (i % 3 === 0) lamps.push({ x, y: WATER + 40 * u, z: y, r: 70 * u, p: i });
    }
  for (const { i: t, kind } of towns) {
    const k = slim ? 0.6 : 1;
    if (kind === 'light') {
      const made = lighthouse();
      made.g.scale.setScalar(1.05 * k * u);
      turn.push({ o: made.g, x: t.x, y: t.y, h: height(t, t.x, t.y) - 3 * u, spin: made.spin });
      taken.push({ x: t.x, y: t.y, r: 40 * k * u });
    } else if (kind === 'village') {
      church.add(t.x, height(t, t.x, t.y) - 3 * u, t.y, 58 * k * u, r(-0.4, 0.4));
      taken.push({ x: t.x, y: t.y, r: 46 * k * u });
      lamps.push({ x: t.x, y: WATER + 50 * u, z: t.y, r: 70 * k * u });
      for (let i = 0; i < 26; i++) {
        const a = r(0, 6.283),
          q = r(0.3, 0.74),
          x = t.x + Math.cos(a) * q * t.rx,
          y = t.y + Math.sin(a) * q * t.ry;
        if (out(t, x, y) > 0.78 || !free(x, y, 33 * k * u)) continue;
        // Houses stand round the church and look at it.
        home.add(
          x,
          height(t, x, y) - 3 * u,
          y,
          r(34, 44) * k * u,
          -a + Math.PI / 2 + r(-0.15, 0.15),
          pick(['#FFFFFF', '#FFE9C9', '#F6CFC0', '#D9E8F2', '#E7EBCB', '#F4D58C']),
        );
        taken.push({ x, y, r: 29 * k * u });
        lamps.push({ x, y: WATER + 32 * u, z: y, r: 46 * k * u, p: i });
      }
    } else if (kind === 'farm') {
      barn.add(t.x, height(t, t.x, t.y) - 3 * u, t.y, r(52, 64) * k * u, r(-0.5, 0.5));
      taken.push({ x: t.x, y: t.y, r: 54 * k * u });
      for (let i = 0; i < 9; i++) {
        const x = t.x + r(-0.6, 0.6) * t.rx,
          y = t.y + r(-0.6, 0.6) * t.ry;
        if (out(t, x, y) > 0.78 || !free(x, y, 16 * u)) continue;
        bale.add(x, height(t, x, y), y, 15 * u, r(0, 3), '#E3BE62');
        taken.push({ x, y, r: 13 * u });
      }
    }
  }
  for (const i of isles) {
    const wood = i.peak > 50 * u,
      count = Math.round(((i.rx * i.ry) / (u * u)) * (wood ? 0.0052 : 0.0016) * (slim ? 1.6 : 1));
    for (let k = 0; k < count; k++) {
      const a = r(0, 6.283),
        q = Math.sqrt(r(0.02, 0.8)),
        x = i.x + Math.cos(a) * q * i.rx,
        y = i.y + Math.sin(a) * q * i.ry,
        w = r(36, 62) * u * (slim ? 0.8 : 1);
      if (
        out(i, x, y) > 0.83 ||
        Math.abs(x) < edge + 26 * u ||
        (x > 0 && Math.abs(x - coaster.x) < 76 * u) ||
        !free(x, y, w * 0.34)
      )
        continue;
      const h = height(i, x, y) - 3 * u;
      if (wood ? r() < 0.86 : r() < 0.3) pine.add(x, h, y, [w, w * r(1, 1.35), w], r(0, 6), pick(PINES));
      else leafy.add(x, h, y, w, r(0, 6), pick(LEAVES));
    }
  }
  // Wooden posts stand in the water along both sides of the pier.
  for (let y = Math.floor(start / (95 * u)) * 95 * u, k = 0; y < end; y += 95 * u, k++)
    for (const s of [-1, 1]) pile.add(s * (edge + 15 * u), 0, y + r(-6, 6) * u, u * (k % 2 ? 1 : 0.86), r(0, 3));
  for (const m of [pine, leafy, home, barn, church, tower, tent, pole, block, pile, bale])
    chunks.push(...m.build(size));

  // ---- things that sail, swim and fly ----
  const go = (
    made: { g: Group; spin: World['turn'][number]['spin'] },
    x: number,
    y: number,
    h: number,
    k: number,
    face = 0,
  ) => {
    made.g.scale.setScalar(k * u);
    made.g.children.forEach((c) => (c.rotation.y = face));
    turn.push({ o: made.g, x, y, h, spin: made.spin });
  };
  for (let y = -0.7 * H, k = 0; y < total; y += (slim ? 0.5 : 0.27) * H, k++) {
    const s = k % 2 ? 1 : -1;
    for (let tries = 0; tries < 8; tries++) {
      const x = s * (edge + (slim ? r(60, 200) : s > 0 ? r(330, 900) : r(60, 900)) * u),
        yy = y + r(-0.12, 0.12) * H;
      if (!clear(x, yy, 46 * u) || !free(x, yy, 80 * u)) continue;
      go(sailboat(k), x, yy, WATER + 2 * u, slim ? 0.72 : r(0.95, 1.3), r(0, 6.28));
      taken.push({ x, y: yy, r: 80 * u });
      break;
    }
  }
  if (!slim) {
    for (const [f, s] of [
      [0.1, -1],
      [0.36, 1],
      [0.56, -1],
      [0.83, 1],
    ] as const)
      for (let tries = 0; tries < 30; tries++) {
        const x = s * (edge + r(620, 1050) * u),
          y = total * f + r(-0.6, 0.6) * H;
        if (!clear(x, y, 170 * u)) continue;
        go(ship(Math.round(f * 100)), x, y, WATER + 4 * u, 1.1, r(-0.5, 0.5));
        break;
      }
    for (let y = -0.2 * H, k = 0; y < total; y += 0.95 * H, k++) {
      const s = k % 2 ? -1 : 1;
      go(gulls(k + 3), s * (edge + r(140, 420) * u), y, r(130, 230) * u, 0.9);
      for (let tries = 0; tries < 12; tries++) {
        const x = -s * (edge + r(60, 480) * u),
          yy = y + r(-0.3, 0.3) * H;
        if (!clear(x, yy, 90 * u) || !free(x, yy, 70 * u)) continue;
        go(dolphins(k), x, yy, WATER, 1);
        break;
      }
    }
    // Balloons drift over the water.
    for (let i = 0, y = -0.5 * H; y < total; y += 1.5 * H, i++) {
      const s = i % 2 ? -1 : 1,
        g = balloon(i),
        seed = r(0, 6);
      g.scale.setScalar(r(0.8, 1.15) * u);
      turn.push({
        o: g,
        x: s * (edge + r(250, 560) * u),
        y,
        h: r(210, 330) * u,
        spin: (o, now) => {
          o.children[0]!.position.set(Math.sin(now * 0.21 + seed) * 26, Math.sin(now * 0.37 + seed) * 18, 0);
          o.children[0]!.rotation.y = now * 0.12 + seed;
        },
      });
    }
  }
  chunks.push({ o: glow(lamps, true), y0: -1e9, y1: 1e9 });
  return { chunks, turn };
}
