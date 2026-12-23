/** Everything that stands on the islands or moves on the sea: houses, a city, the power plants, boats, gulls. Made of simple shapes, no pictures. */
import {
  AdditiveBlending,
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
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three';
import type { Fuel } from '@cs/grid';
import { glow } from './glow';
import { dice, lit, painted } from './paper';
import { onRoad, U } from './shape';

export const LIT_WINDOWS =
  'float yel=smoothstep(.55,.8,vColor.r)*smoothstep(.45,.7,vColor.g)*(1.-smoothstep(.12,.3,vColor.b));outgoingLight=mix(outgoingLight,vec3(1.,.7,.3)*1.15,yel*uGlow*(1.-.5*uLoad*step(.5,fract(sin(floor(uTime*13.)+floor(vRoad.x*.02)*7.)*91.))));';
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
export const homeShape = () =>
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
export const barnShape = () =>
  painted([
    [new BoxGeometry(1, 0.6, 1.25).translate(0, 0.3, 0), '#B23A2A'],
    [gable(1, 0.6, 1.25, 0.46, 0.05), '#D8DDE0'],
    [new BoxGeometry(0.42, 0.44, 0.03).translate(0, 0.22, 0.635), '#F6EBDD'],
    [new BoxGeometry(0.34, 0.36, 0.04).translate(0, 0.2, 0.64), '#7C261C'],
    [pane(0, 0.78, 0.66, 0.16, 0.15), WINDOW],
    [new CylinderGeometry(0.23, 0.23, 1.15, 10).translate(0.82, 0.57, -0.2), '#C3CCD2'],
    [new SphereGeometry(0.235, 10, 6, 0, 6.3, 0, 1.57).translate(0.82, 1.14, -0.2), '#8FA0AE'],
  ]);
export const churchShape = () =>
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
export function tentShape() {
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
export function poleShape() {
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
export function wire(p: number[], w: number) {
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
export function cityMat() {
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
export const solid = (list: [BufferGeometry, string | Color][], smooth = false) => {
  const m = new Mesh(painted(list, smooth), lit('#fff', { vertexColors: true, flatShading: !smooth }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** Puffs that rise from a chimney and fade by shrinking. */
export function smoke(x: number, h: number, r: number, c = '#F3F1EA') {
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
export function plant(f: Fuel) {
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
export function merryGoRound() {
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
export function balloon(i: number) {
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

/** A white tower with red bands. Its lamp turns, and after dark you can see the beam. */
export function lighthouse() {
  const g = new Group(),
    beam = new Group(),
    ray = new MeshBasicMaterial({
      color: '#FFE2A0',
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
  g.add(
    solid(
      [
        [new CylinderGeometry(13, 21, 124, 16).translate(0, 62, 0), '#FBF6EA'],
        [new CylinderGeometry(17.4, 18.9, 22, 16).translate(0, 38, 0), '#C8402A'],
        [new CylinderGeometry(14.4, 15.9, 22, 16).translate(0, 84, 0), '#C8402A'],
        [new CylinderGeometry(19, 19, 4, 16).translate(0, 126, 0), '#22335C'],
        [new CylinderGeometry(9, 9, 17, 12).translate(0, 136, 0), '#FFE2A0'],
        [new ConeGeometry(14, 14, 14).translate(0, 151, 0), '#C8402A'],
        [new BoxGeometry(40, 24, 30).translate(34, 12, 4), '#FBF6EA'],
        [new ConeGeometry(28, 17, 4).rotateY(Math.PI / 4).translate(34, 32, 4), '#B5341F'],
      ],
      true,
    ),
  );
  for (const s of [-1, 1]) {
    // Bright at the lamp, gone at the far end.
    const cone = new ConeGeometry(40, 340, 14, 1, true),
      at = cone.attributes.position!,
      fade = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) fade.fill(at.getY(i) > 0 ? 1 : 0, i * 3, i * 3 + 3);
    cone.setAttribute('color', new Float32BufferAttribute(fade, 3));
    beam.add(new Mesh(cone.rotateZ((s * Math.PI) / 2).translate(s * 176, 0, 0), ray));
  }
  beam.position.y = 136;
  g.add(beam, glow([{ x: 0, y: 136, z: 0, r: 80, c: '#FFD98A' }]));
  return {
    g,
    spin: (_: Group, now: number) => {
      beam.rotation.y = now * 0.9;
      ray.opacity = 0.36 * U.uGlow.value;
    },
  };
}
/** A small sailing boat, and the white water behind it. */
export function sailboat(i: number) {
  const g = new Group(),
    b = new Group(),
    sail = (p: number[]) => {
      const f = new BufferGeometry();
      f.setAttribute(
        'position',
        new Float32BufferAttribute([...p, ...p.slice(0, 3), ...p.slice(6), ...p.slice(3, 6)], 3),
      );
      f.computeVertexNormals();
      return f;
    },
    hull = new CylinderGeometry(12, 5, 13, 10).scale(0.62, 1, 2.5).translate(0, 3, 0);
  b.add(
    solid([
      [hull, ['#FBF6EA', '#C8402A', '#22335C', '#FFC24A'][i % 4]!],
      [new BoxGeometry(12, 3, 40).translate(0, 10, 0), '#B98A55'],
      [new CylinderGeometry(1, 1.3, 78, 6).translate(0, 48, 2), '#8A5B3A'],
      [sail([0, 86, 1, 0, 16, 0, 9, 16, -34]), ['#FFF8E8', '#FFE1A6', '#F7C9BD', '#CFE6F2'][i % 4]!],
      [sail([0, 80, 4, 0, 14, 5, 7, 15, 30]), '#FFFFFF'],
    ]),
  );
  const wake = new Mesh(
    sail([0, 0, 24, -20, 0, -86, 20, 0, -86]),
    new MeshBasicMaterial({ color: '#E8F6F6', transparent: true, opacity: 0.34, depthWrite: false, side: DoubleSide }),
  );
  wake.position.y = 5;
  wake.renderOrder = -4;
  g.add(b, wake);
  return {
    g,
    spin: (_: Group, now: number) => {
      b.rotation.z = Math.sin(now * 0.9 + i) * 0.09;
      b.rotation.x = Math.sin(now * 1.25 + i * 2) * 0.05;
      b.position.y = Math.sin(now * 1.1 + i) * 2.5;
    },
  };
}
/** A container ship, like the ones that call at Norfolk. */
export function ship(seed: number) {
  const r = dice(seed),
    list: [BufferGeometry, string][] = [
      [new BoxGeometry(56, 30, 250).translate(0, 6, 0), '#2B3E66'],
      [new CylinderGeometry(28, 28, 30, 3).scale(1, 1, 1.5).translate(0, 6, 138), '#2B3E66'],
      [new BoxGeometry(57, 7, 251).translate(0, -7, 0), '#B5341F'],
      [new BoxGeometry(48, 58, 26).translate(0, 50, -104), '#FBF6EA'],
      [new BoxGeometry(50, 7, 27).translate(0, 68, -103), '#22335C'],
      [new CylinderGeometry(7, 8, 28, 10).translate(0, 90, -108), '#C8402A'],
    ];
  for (let z = -72; z < 112; z += 30)
    for (let x = -1; x < 3; x++)
      for (let h = 0; h < 1 + Math.round(r(0.4, 2.6)); h++)
        list.push([
          new BoxGeometry(12, 12.5, 28).translate(x * 13 - 6.5, 28 + h * 13, z),
          ['#C8402A', '#2F7FA8', '#E0A33E', '#4DAF84', '#D9D2C2', '#8A4A6B'][Math.floor(r(0, 5.99))]!,
        ]);
  const g = new Group(),
    b = new Group();
  b.add(solid(list));
  g.add(b);
  return {
    g,
    spin: (_: Group, now: number) => {
      b.position.y = Math.sin(now * 0.5 + seed) * 2;
      b.rotation.z = Math.sin(now * 0.4 + seed) * 0.012;
    },
  };
}
/** Gulls, going round in their own circles. */
export function gulls(seed: number) {
  const g = new Group(),
    r = dice(seed),
    wing = new BufferGeometry();
  wing.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        0, 0, 5, 0, 0, -4, 13, 6, 0, 13, 6, 0, 0, 0, -4, 27, 1, -5, 0, 0, 5, -13, 6, 0, 0, 0, -4, -13, 6, 0, -27, 1, -5,
        0, 0, -4,
      ],
      3,
    ),
  );
  wing.computeVertexNormals();
  const mat = lit('#FFFFFF', { side: DoubleSide, flatShading: true }),
    birds = Array.from({ length: 5 }, () => {
      const m = new Mesh(wing, mat);
      g.add(m);
      return { m, rad: r(50, 130), h: r(-24, 40), at: r(0, 6.3), v: r(0.34, 0.55), f: r(6, 9) };
    });
  return {
    g,
    spin: (_: Group, now: number) => {
      for (const b of birds) {
        const a = b.at + now * b.v,
          // A few beats, then a long glide.
          beat = Math.max(0, Math.sin(now * 0.7 + b.at * 3));
        b.m.position.set(Math.cos(a) * b.rad, b.h + Math.sin(now * 0.8 + b.at) * 8, Math.sin(a) * b.rad * 0.7);
        b.m.rotation.y = -a;
        b.m.scale.y = 1 + Math.sin(now * b.f) * 1.7 * beat;
      }
    },
  };
}
/** Three dolphins that jump one after the other, then stay under for a while. */
export function dolphins(seed: number) {
  const g = new Group(),
    body = () =>
      solid(
        [
          [new SphereGeometry(8, 12, 9).scale(0.8, 0.86, 2.5), '#6F8FA8'],
          [new SphereGeometry(6.6, 10, 7).scale(0.76, 0.6, 2.5).translate(0, -3, 1), '#DCE7EC'],
          [new ConeGeometry(3.4, 13, 7).rotateX(Math.PI / 2).translate(0, -1, 22), '#6F8FA8'],
          [new ConeGeometry(4, 11, 4).scale(0.35, 1, 1).rotateX(-0.6).translate(0, 9, -3), '#5C7C95'],
          [
            new ConeGeometry(10, 9, 3)
              .scale(1, 1, 0.3)
              .rotateX(-Math.PI / 2)
              .translate(0, 0, -23),
            '#5C7C95',
          ],
        ],
        true,
      ),
    all = [0, 1, 2].map((i) => {
      const m = body();
      g.add(m);
      return { m, late: i * 0.42, x: (i - 1) * 27 };
    });
  return {
    g,
    spin: (_: Group, now: number) => {
      for (const d of all) {
        const t = ((now + seed * 1.7 - d.late) % 6.5) / 1.5;
        d.m.visible = t > 0 && t < 1;
        if (!d.m.visible) continue;
        d.m.position.set(d.x, Math.sin(t * Math.PI) * 62 - 16, (t - 0.5) * 150);
        d.m.rotation.x = -Math.cos(t * Math.PI) * 0.95;
      }
    },
  };
}
