/**
 * Seven things carbon can be, standing on the road between the stops. Every ball is an atom and every rod is a bond, and they sit where
 * the atoms of the real thing sit. They turn with your scrolling, like the trains.
 */
import {
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { dice, lit, painted, type Piece } from './paper';
import { U } from './shape';
import { board } from './shapes';
import { diamond, gem } from './land';

type Atom = Vector3;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z),
  R3 = Math.sqrt(3);
/** Rows of a carbon sheet: how far along each row lies, and whether it is moved half a step sideways. Atoms next to each other are 1 apart. */
const ROWS = [
  [0, 0],
  [0.5, 0.5],
  [1.5, 0.5],
  [2, 0],
] as const;
/** One flat sheet of rings, cut out round. */
const sheet = (r: number, up: number, along: number) => {
  const out: Atom[] = [];
  for (let c = -2; c <= 2; c++)
    for (const [y, half] of ROWS)
      for (let i = -5; i <= 5; i++) {
        const p = v((i + half) * R3, up, y + c * 3 - 1 + along);
        if (Math.hypot(p.x, p.z) < r) out.push(p);
      }
  return out;
};
/** The same sheet rolled up. */
const tube = (n: number, long: number) => {
  const out: Atom[] = [],
    r = (n * R3) / (2 * Math.PI);
  for (let c = 0; c < long; c++)
    for (const [y, half] of ROWS)
      for (let i = 0; i < n; i++) {
        const a = ((i + half) / n) * Math.PI * 2;
        out.push(v(y + c * 3 - (long * 3 - 1) / 2, Math.cos(a) * r, Math.sin(a) * r));
      }
  return out;
};
/** 60 atoms in 12 pentagons and 20 hexagons, like a soccer ball. */
export const buckyball = () => {
  const f = (1 + Math.sqrt(5)) / 2,
    out: Atom[] = [];
  for (const [a, b, c] of [
    [0, 1, 3 * f],
    [1, 2 + f, 2 * f],
    [f, 2, 2 * f + 1],
  ] as const)
    for (const i of a ? [1, -1] : [1])
      for (const j of [1, -1])
        for (const k of [1, -1]) {
          const [x, y, z] = [a * i, b * j, c * k];
          out.push(v(x, y, z), v(y, z, x), v(z, x, y));
        }
  return out.map((p) => p.multiplyScalar(0.5));
};
/** Every atom holds four others. That's why nothing scratches a diamond but another diamond. */
const lattice = () => {
  const a = 4 / R3,
    out: Atom[] = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++)
        for (const [p, q, s] of [
          [0, 0, 0],
          [0.5, 0.5, 0],
          [0.5, 0, 0.5],
          [0, 0.5, 0.5],
        ] as const)
          for (const d of [0, 0.25]) {
            const w = v(x + p + d, y + q + d, z + s + d).multiplyScalar(a);
            if (w.length() < 3.3) out.push(w);
          }
  return out;
};
export const bonds = (atoms: Atom[], most = 1.12) => {
  const out: [Atom, Atom][] = [];
  atoms.forEach((a, i) => {
    for (let j = i + 1; j < atoms.length; j++) if (a.distanceTo(atoms[j]!) < most) out.push([a, atoms[j]!]);
  });
  return out;
};
function sticks(atoms: Atom[], ink: string, rod: string): Piece[] {
  const up = v(0, 1, 0),
    q = new Quaternion(),
    list: Piece[] = atoms.map((a) => [new SphereGeometry(0.27, 18, 12).translate(a.x, a.y, a.z), ink]);
  for (const [a, b] of bonds(atoms)) {
    const m = a.clone().add(b).multiplyScalar(0.5),
      g = new CylinderGeometry(0.1, 0.1, a.distanceTo(b), 8, 1, true);
    g.applyQuaternion(q.setFromUnitVectors(up, b.clone().sub(a).normalize())).translate(m.x, m.y, m.z);
    list.push([g, rod]);
  }
  return list;
}
const EMBER = '#EEFF00';
/** What stands before each stop, from the second one on. */
export const FORMS = [
  'Carbon dioxide',
  'Coal, mostly carbon',
  'Graphite, as in pencils',
  'Carbon nanotube',
  'Diamond, atom by atom',
  'Buckyball, 60 atoms',
  'Diamond, all carbon',
] as const;
export type Stretch = { side: number; y0: number; top: number; gap: { a: number; b: number } | null };
/**
 * Where each one stands. A phone's road is too narrow to put them before a stop: there they would stand behind the big words, so they
 * get the bare road between two cards.
 */
export function spots(zones: Stretch[], W: number, G: number) {
  const u = G / 900,
    k = W < 600 ? Math.min(1, (0.56 * W) / (262 * u)) : 0.92 * Math.min(1, W / (1500 * u));
  if (W >= 600)
    return zones
      .slice(1, FORMS.length + 1)
      .map((z, n) => ({ n, k, x: -z.side * W * 0.27, y: Math.min(z.y0 + 0.35 * G, z.top - 130 * u) }));
  return zones
    .slice(0, FORMS.length)
    .flatMap(({ gap: g }, n) => (g && g.b - g.a > 300 * k * u ? [{ n, k, x: 0, y: g.a + 0.55 * (g.b - g.a) }] : []));
}
/** About 200 dots wide. `dark` is true on a pale road. */
export function form(n: number, dark: boolean) {
  const g = new Group(),
    turning = new Group(),
    ink = dark ? '#0A1C9C' : '#DCEBFF',
    r = dice(70 + n);
  let shape: BufferGeometry,
    size = 24,
    tilt = 0.35,
    rough = 0.16;
  if (n === 0) {
    const ball = (x: number, s: number) => new SphereGeometry(s, 48, 32).translate(x, 0, 0);
    shape = painted(
      [
        [ball(0, 1.7), dark ? '#0A1C9C' : '#6AA8FF'],
        [ball(-2.4, 1.4), '#DCEBFF'],
        [ball(2.4, 1.4), '#DCEBFF'],
      ],
      true,
    );
  } else if (n === 1) {
    rough = 0.42;
    shape = painted(
      Array.from({ length: 13 }, (_, i): Piece => {
        const a = i * 2.4,
          far = Math.sqrt(i) * 0.78,
          s = 1.9 - i * 0.07;
        return [
          new IcosahedronGeometry(s, 0)
            .scale(r(0.8, 1.2), r(0.6, 0.95), r(0.8, 1.2))
            .rotateY(r(0, 6))
            .translate(Math.cos(a) * far, 1.2 - far * 0.62, Math.sin(a) * far),
          i % 5 === 3 ? EMBER : i % 2 ? '#070B2B' : '#0A1C9C',
        ];
      }),
    );
    size = 28;
    tilt = 0;
  } else if (n === 6) {
    const m = new Mesh(gem(), diamond(false));
    m.scale.setScalar(118);
    m.castShadow = true;
    turning.add(m);
    shape = painted([]);
    tilt = 0.12;
  } else {
    const atoms =
      n === 2
        ? [...sheet(3.7, -2.36, 0), ...sheet(3.7, 0, 1), ...sheet(3.7, 2.36, 0)]
        : n === 3
          ? tube(9, 3)
          : n === 4
            ? lattice()
            : buckyball();
    shape = painted(sticks(atoms, ink, EMBER), true);
    size = n === 5 ? 40 : n === 3 ? 27 : 28;
  }
  if (n !== 6) {
    const m = new Mesh(
      shape,
      lit('#fff', { vertexColors: true, roughness: rough, metalness: n === 1 ? 0.35 : 0.1, flatShading: n === 1 }),
    );
    m.scale.setScalar(size);
    m.castShadow = m.receiveShadow = true;
    turning.add(m);
  }
  turning.position.y = n === 1 ? 32 : 116;
  turning.rotation.z = tilt;
  // A six-sided ring of ember on the road, so it has a place of its own.
  const ring = new Mesh(
    new RingGeometry(122, 131, 6).rotateX(-Math.PI / 2),
    lit(EMBER, { emissive: EMBER, emissiveIntensity: 0.5 }),
  );
  ring.position.y = 2;
  const name = board(FORMS[n]!).g;
  name.position.set(0, 2, 138);
  name.scale.setScalar(0.92);
  g.add(ring, turning, name);
  g.userData.name = name;
  return {
    g,
    spin: () => {
      turning.rotation.y = U.uNear.value / (U.uUnit.value * 260) + n;
    },
  };
}
