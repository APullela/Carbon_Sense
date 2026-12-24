/** The colors and the materials everything in the ride is made of. */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Texture,
} from 'three';
import { U } from './shape';
export const C = {
  ink: '#0B1B33',
  pale: '#F4F8FE',
  paper: '#FFFFFF',
  cool: '#B5CFEE',
  sky: '#7CA6DB',
  cobalt: '#2C62A8',
  wood: '#496E9D',
  steel: '#99B0CD',
  /** Ember, the jarring one. It always means burning carbon, electricity, or a thing you can press. */
  sun: '#FF5C1A',
  hot: '#D94300',
};
/** Not touched by light: labels, holes and lamps. */
export const flat = (c: string | Color, o = {}) => new MeshBasicMaterial({ color: c, toneMapped: false, ...o });
/** A printed face: lit like everything else by day, and from inside after dark, so it can always be read. */
export function printed(map: Texture, night = 0.34, o = {}) {
  const m = matte('#fff', { map, emissive: '#fff', emissiveMap: map, ...o });
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, g) => {
    old.call(m, s, g);
    s.uniforms.uGlow = U.uGlow;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.05+${night.toFixed(3)}*uGlow;`,
      );
  };
  m.customProgramCacheKey = () => `printed${night}`;
  return m;
}
const bare = (m: MeshLambertMaterial | MeshStandardMaterial, key: string) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBones = U.uBones;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBones;')
      .replace(
        '#include <opaque_fragment>',
        'if(uBones>.5)outgoingLight=diffuseColor.rgb*.8+.2;\n#include <opaque_fragment>',
      );
  };
  m.customProgramCacheKey = () => key;
};
/** Paper: touched by the sun, the sky and the shadows, but without any shine. The road and the letters need it to match the flat page. */
export const matte = (c: string | Color, o = {}) => {
  const m = new MeshLambertMaterial({ color: c, toneMapped: false, ...o });
  bare(m, 'matte');
  return m;
};
/** Everything else also reflects the studio (look.ts). When the skeleton is showing, the thin lines keep their plain color. */
export const lit = (c: string | Color, o = {}) => {
  const m = new MeshStandardMaterial({ color: c, toneMapped: false, roughness: 0.46, metalness: 0.06, ...o });
  bare(m, 'lit');
  return m;
};
export const shade = (c: string | Color, k: number) => new Color(c).multiplyScalar(k);
type Tint = string | Color;
/** A shape and its color. A box or a pushed-out outline can have a color for each group of its sides. */
export type Piece = [BufferGeometry, Tint | Tint[]];
/** Many shapes in one mesh, each with its own color, so the graphics chip draws them all at once. */
export function painted(list: Piece[], normals = false) {
  let n = 0;
  for (const [g] of list) n += g.index ? g.index.count : g.attributes.position!.count;
  const pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    nor = normals ? new Float32Array(n * 3) : null,
    k = new Color();
  let at = 0;
  for (const [g, c] of list) {
    const p = g.attributes.position!.array,
      q = g.attributes.normal?.array,
      ix = g.index?.array,
      m = ix ? ix.length : p.length / 3,
      from = at;
    if (!Array.isArray(c)) k.set(c);
    for (let i = 0; i < m; i++, at += 3) {
      const a = (ix ? ix[i]! : i) * 3;
      pos[at] = p[a]!;
      pos[at + 1] = p[a + 1]!;
      pos[at + 2] = p[a + 2]!;
      if (nor && q) {
        nor[at] = q[a]!;
        nor[at + 1] = q[a + 1]!;
        nor[at + 2] = q[a + 2]!;
      }
      col[at] = k.r;
      col[at + 1] = k.g;
      col[at + 2] = k.b;
    }
    if (Array.isArray(c))
      for (const r of g.groups) {
        k.set(c[r.materialIndex ?? 0] ?? c[0]!);
        for (let i = r.start * 3; i < (r.start + r.count) * 3; i += 3) k.toArray(col, from + i);
      }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('color', new BufferAttribute(col, 3));
  if (nor) out.setAttribute('normal', new BufferAttribute(nor, 3));
  return out;
}
/** Cuts a long shape into pieces along the road, so the ones nobody can see aren't drawn. */
export function slices(g: BufferGeometry, size: number) {
  const z = g.attributes.position!.array,
    by = new Map<number, number[]>();
  for (let i = 0; i < z.length; i += 9) {
    const k = Math.floor((z[i + 2]! + z[i + 5]! + z[i + 8]!) / 3 / size),
      l = by.get(k);
    if (l) l.push(i);
    else by.set(k, [i]);
  }
  return [...by].map(([k, tris]) => {
    const out = new BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const to = new Float32Array(tris.length * 9),
        from = a!.array as Float32Array;
      tris.forEach((t, i) => to.set(from.subarray(t, t + 9), i * 9));
      out.setAttribute(name, new BufferAttribute(to, 3));
    }
    return { g: out, y0: k * size, y1: (k + 1) * size };
  });
}
/** The same numbers in the same order every time, so the world looks the same on every visit. */
export function dice(seed: number) {
  let r = seed;
  return (a = 0, b = 1) => {
    r = (r * 16807) % 2147483647;
    return a + ((b - a) * (r - 1)) / 2147483646;
  };
}
/** Smooth hills out of dice: 0 to 1. */
export function bumps(x: number, y: number, seed = 0) {
  const h = (a: number, b: number) => {
      const s = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
      return s - Math.floor(s);
    },
    i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
