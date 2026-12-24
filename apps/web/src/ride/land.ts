/**
 * The land beside the road is carbon. The road is one flat sheet of graphene, and at its edge the same six-sided rings break up into
 * thousands of columns that climb into mountains. Diamonds, smoke, trees and the CO₂ in the air are carbon too, so they all live here.
 */
import {
  AddEquation,
  BufferGeometry,
  Color,
  CustomBlending,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  Object3D,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  ZeroFactor,
} from 'three';
import type { Ground } from '@/content/stops';
import type { Chunk } from './coaster';
import { STUDIO } from './look';
import { bumps, dice, lit, painted } from './paper';
import { bend, onRoad, tip, U } from './shape';

export const soft = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** A flat place in the mountains for something big to stand on. */
export type Pad = { x: number; y: number; r: number; h: number };
export type Cell = { x: number; y: number; h: number; pad: Pad | null; far: number; n: number };
export type Patch = { y0: number; y1: number; ground: Ground; bare?: boolean };

const PITCH = 58;
/** One column. Its origin is the middle of its top, and it goes down far enough that nobody sees its end. */
function column(u: number) {
  const R = (PITCH * u) / Math.sqrt(3),
    pos: number[] = [],
    nor: number[] = [],
    at = (i: number, r: number, h: number): [number, number, number] => {
      const a = (i / 6) * Math.PI * 2;
      return [Math.sin(a) * R * r, h * u, Math.cos(a) * R * r];
    },
    face = (a: number[], b: number[], c: number[]) => {
      const u1 = new Vector3(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!),
        v1 = new Vector3(c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!),
        n = u1.cross(v1).normalize();
      pos.push(...a, ...b, ...c);
      for (let k = 0; k < 3; k++) nor.push(n.x, n.y, n.z);
    };
  for (let i = 0; i < 6; i++) {
    const rings = [
      [0.86, 0],
      [0.955, -4.5],
      [0.965, -900],
    ] as const;
    face([0, 0, 0], at(i, 0.86, 0), at(i + 1, 0.86, 0));
    for (let k = 0; k < 2; k++) {
      const [r0, h0] = rings[k]!,
        [r1, h1] = rings[k + 1]!,
        a = at(i, r0, h0),
        b = at(i + 1, r0, h0),
        c = at(i, r1, h1),
        d = at(i + 1, r1, h1);
      face(a, c, d);
      face(a, d, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}
/** The ground answers the pointer, and when the page works hard it starts to pump. `cell` is heat, a number from the dice, and how loose it is. */
const MOVE =
    'vec3 org=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float up=landUp(org)*cell.z;p.y+=(up*52.+uLoad*cell.z*(8.+30.*cell.x)*(.5+.5*sin(uTime*11.+cell.y*40.))+sin(uTime*.55+org.x*.0031+org.z*.0043)*5.*cell.z)*uUnit;vCell=vec3(cell.x,cell.y,up);vDeep=(org.y-(modelMatrix*instanceMatrix*vec4(position,1.)).y)/uUnit;vHex=position.xz/uUnit;p.y-=(org.y+16.*uUnit)*(1.-riseAt(org));',
  HEAD = 'attribute vec3 cell;varying vec3 vCell;varying float vDeep;varying vec2 vHex;',
  depth = () =>
    onRoad(new MeshDepthMaterial(), MOVE, 'landDepth', '', '', {
      v: HEAD,
      f: 'varying vec3 vCell;varying float vDeep;varying vec2 vHex;',
    });
const NOISE = `float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`;
const stone = (key: string, wire = false) => {
  const m = onRoad(
    lit('#fff', { roughness: 0.4, metalness: 0.12, wireframe: wire }),
    MOVE,
    `land${key}`,
    `float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));float side=smoothstep(3.,16.,vDeep);
float ring=max(dot(abs(vHex),vec2(.5,.8660254)),abs(vHex.x));float cut=(1.-smoothstep(.5,1.3,abs(ring-18.5)))*(1.-side)*(1.-smoothstep(.6,1.6,fwidth(ring)));
outgoingLight*=mix(1.,lum>.3?.86:1.5,cut);
// Clouds drift over, and between the columns it gets dark.
float cl=nn(vRoad.xz/(620.*uUnit)+vec2(uTime*.018,uTime*.011))*.65+nn(vRoad.xz/(230.*uUnit)-uTime*.016)*.35;outgoingLight*=.74+.42*smoothstep(.32,.62,cl);
outgoingLight*=mix(1.,.1,smoothstep(6.,210.,vDeep)*(.55+.45*side));
// Carbon that burns glows from below. How strong depends on how dirty the power is in that hour.
float fl=.72+.28*sin(uTime*(1.4+vCell.y*3.)+vCell.y*50.)+.35*uLoad*sin(uTime*23.+vCell.y*90.);
float heat=clamp(vCell.x*(1.+uLoad*1.4)+uLoad*.25,0.,2.2);
outgoingLight+=vec3(1.,.105,.008)*heat*fl*(smoothstep(12.,150.,vDeep)*2.3+side*.12)*uBend;
outgoingLight+=vec3(1.,.13,.012)*smoothstep(.72,1.,vCell.x)*(1.-side)*.16*smoothstep(.35,.9,vCell.y)*uBend;
outgoingLight=mix(outgoingLight,vec3(1.,.115,.008)*1.5*(.55+.75*fl*nn(vRoad.xz/(46.*uUnit)+uTime*.12)+.35*fl),smoothstep(1.05,1.3,vCell.x)*(1.-side)*uBend);
// The columns under your pointer get a rim of ember light.
float rim=smoothstep(26.,28.6,ring)*(1.-smoothstep(5.,9.,vDeep));outgoingLight+=vec3(1.,.13,.012)*3.*rim*smoothstep(.12,.7,vCell.z);`,
    '',
    {
      v: HEAD,
      f: `varying vec3 vCell;varying float vDeep;varying vec2 vHex;${NOISE}`,
    },
  );
  if (wire) m.userData.bones = true;
  return m;
};

const TONES: Record<Ground, string[]> = {
  // Beside a dark road the carbon is pale, like ice or diamond dust, and beside a pale road it is graphite. So both colors are always in the picture.
  blue: ['#FFFFFF', '#F4F8FE', '#E3ECF8', '#D3E0F2', '#FFFFFF'],
  paper: ['#152F54', '#1B3D6C', '#0F2341', '#1F4477', '#0B1B33'],
  ember: ['#0B1B33', '#0A1629', '#10233F', '#0B1B33', '#152F54'],
};
export function buildLand(o: {
  W: number;
  H: number;
  G: number;
  start: number;
  end: number;
  coaster: number;
  pads: Pad[];
  patches: Patch[];
  /** How dirty the power is where the road is at `y`, 0 to 1. */
  heat: (y: number) => number;
  /** The same, for the rivers of ember. */
  veins: (y: number) => number;
  seat: (c: Cell) => void;
}): Chunk[] {
  const { W, H, G } = o,
    u = G / 900,
    S = PITCH * u,
    edge = W / 2,
    row = S * 0.8660254,
    size = H * 0.9,
    wide = (W < 600 ? 1.5 : 2.15) * H,
    r = dice(612),
    shape = column(u),
    mats = { solid: stone(''), bare: stone('bare', true) },
    deep = depth(),
    by = new Map<string, { m: number[]; c: number[]; k: number[] }>(),
    col = new Color();
  for (let j = Math.floor(o.start / row); j * row < o.end; j++)
    for (let i = Math.ceil((edge + S * 0.5) / S); i * S < edge + wide; i++)
      for (const s of [-1, 1]) {
        const x = s * i * S + (j & 1 ? S / 2 : 0),
          y = j * row,
          d = (Math.abs(x) - edge) / u;
        if (d < PITCH * 0.5) continue;
        const n = r(),
          near = o.pads.reduce<{ p: Pad | null; q: number }>(
            (a, p) => {
              const q = Math.hypot(x - p.x, y - p.y) / p.r;
              return q < a.q ? { p, q } : a;
            },
            { p: null, q: 1.6 },
          ),
          // Two sizes of mountains, sharp along the top, and small steps on them.
          a = 1 - Math.abs(2 * bumps(x / (430 * u) + 7, y / (560 * u), 3) - 1),
          b = 1 - Math.abs(2 * bumps(x / (170 * u) + 2, y / (190 * u), 8) - 1);
        let h =
          -30 +
          soft(30, 1000, d) * (90 + 520 * a * a * (0.45 + 0.55 * b)) +
          soft(40, 300, d) * 70 * b * b +
          (n - 0.5) * (12 + 34 * soft(40, 260, d));
        // The coaster runs through a valley.
        if (x > 0) h = -34 + (n - 0.5) * 14 + (h + 34) * soft(70, 330, Math.abs(x - o.coaster) / u);
        if (near.p) h = near.p.h + (n - 0.5) * 7 + (h - near.p.h) * soft(0.98, 1.6, near.q);
        const seen = y + (bumps(x / (90 * u), y / (90 * u), 4) - 0.5) * 420 * u,
          patch = o.patches.find((p) => seen < p.y1) ?? o.patches.at(-1)!,
          tones = TONES[patch.ground],
          k = `${Math.floor(y / size)}${patch.bare ? 'b' : ''}`,
          on = near.p && near.q < 1.04 ? near.p : null;
        let hot = o.heat(y) * soft(0.35, 0.75, bumps(x / (300 * u), y / (300 * u), 12));
        if (patch.ground === 'ember') hot = 0.35 + 0.75 * bumps(x / (170 * u), y / (170 * u), 21);
        // Rivers of burning carbon run between the mountains. The dirtier the hour, the wider they are.
        const vein = 1 - Math.abs(2 * bumps(x / (520 * u) + 31, y / (420 * u), 17) - 1),
          dirt = o.veins(y);
        if (!patch.bare && !on && d > 40 && vein > 0.925 - 0.1 * dirt) hot = 1.35 + 0.5 * n;
        const l = by.get(k) ?? { m: [], c: [], k: [] };
        by.set(k, l);
        l.m.push(x, h * u, y);
        col.set(tones[Math.floor(bumps(x / (150 * u), y / (150 * u), 6) * 3 + n * 1.99)]!);
        col.multiplyScalar(0.92 + 0.1 * r());
        l.c.push(col.r, col.g, col.b);
        l.k.push(hot, n, on ? 0 : 1);
        o.seat({ x, y, h: h * u, pad: on, far: d, n: r() });
      }
  const m4 = new Matrix4();
  return [...by].map(([k, l]) => {
    const n = l.m.length / 3,
      g = new BufferGeometry();
    g.setAttribute('position', shape.attributes.position!);
    g.setAttribute('normal', shape.attributes.normal!);
    g.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(l.k), 3));
    const m = new InstancedMesh(g, k.endsWith('b') ? mats.bare : mats.solid, n);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, m4.makeTranslation(l.m[i * 3]!, l.m[i * 3 + 1]!, l.m[i * 3 + 2]!));
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(l.c), 3);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = !k.endsWith('b');
    m.customDepthMaterial = deep;
    m.userData.rises = true;
    const z = parseInt(k);
    return { o: m, y0: z * size, y1: (z + 1) * size, casts: m.castShadow };
  });
}

/** Things that stand on one column move with it. */
export const RIDES_ALONG = {
  v: '',
  move: 'vec3 org=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;p.y+=(landUp(org)*52.+sin(uTime*.55+org.x*.0031+org.z*.0043)*5.)*uUnit;float ri=riseAt(org);p=org+(p-org)*min(1.,ri);p.y-=(org.y+16.*uUnit)*(1.-ri);',
};

/** A diamond, cut the way jewelers cut them: a flat table, a crown and a deep point. Also carbon. */
export function gem(long = 1) {
  const N = 8,
    rings: [number, number, number][] = [
      [0.52, 0.42, 0],
      [0.86, 0.26, 0.5],
      [1, 0, 0],
      [0.62, -0.42 * long, 0.5],
      [0, -0.98 * long, 0],
    ],
    pos: number[] = [],
    at = (k: number, i: number): [number, number, number] => {
      const [r, h, o] = rings[k]!,
        a = ((i + o) / N) * Math.PI * 2;
      return [Math.cos(a) * r, h, Math.sin(a) * r];
    };
  for (let i = 0; i < N; i++) {
    pos.push(0, 0.42, 0, ...at(0, i + 1), ...at(0, i));
    for (let k = 0; k < 4; k++) {
      const half = rings[k + 1]![2] > rings[k]![2];
      if (half)
        pos.push(...at(k, i), ...at(k, i + 1), ...at(k + 1, i), ...at(k, i + 1), ...at(k + 1, i + 1), ...at(k + 1, i));
      else
        pos.push(...at(k, i), ...at(k + 1, i + 1), ...at(k + 1, i), ...at(k, i), ...at(k, i + 1), ...at(k + 1, i + 1));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
/** A tall natural crystal, six-sided with a slanted point. Its foot is at 0 and it is 1 high. */
export function shard() {
  const pos: number[] = [],
    p = (i: number, r: number, h: number, dx = 0): [number, number, number] => {
      const a = (i / 6) * Math.PI * 2;
      return [Math.cos(a) * r + dx, h, Math.sin(a) * r];
    };
  for (let i = 0; i < 6; i++) {
    const a = p(i, 0.15, -0.1),
      b = p(i + 1, 0.15, -0.1),
      c = p(i, 0.19, 0.7),
      d = p(i + 1, 0.19, 0.7),
      e = p(i, 0.06, 0.94, 0.03),
      f = p(i + 1, 0.06, 0.94, 0.03);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d, ...c, ...e, ...d, ...d, ...e, ...f, ...e, 0.05, 1, 0, ...f);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
/** Light goes into a diamond, bounces off the back and comes out somewhere else, split into its colors. This follows three rays through it. */
export const diamond = (road: boolean) => {
  const frag = `{vec3 N=normalize(normal),I=-normalize(vViewPosition);mat3 iv=transpose(mat3(viewMatrix));
float ndi=clamp(-dot(I,N),0.,1.);float fr=.06+.94*pow(1.-ndi,4.);vec3 Q=refract(I,N,.42),P=vViewPosition/(uUnit*(105.+.05*length(vViewPosition)/uUnit));vec3 c;float a,b,d;
for(int i=0;i<3;i++){float w=float(i)*.05;vec3 q=P*(1.+w*.35)+Q*(1.5+w);
a=abs(fract(dot(q,vec3(.62,.31,.72))+N.x*.7)-.5);b=abs(fract(dot(q,vec3(-.44,.83,.35))+N.y*1.3)-.5);d=abs(fract(dot(q,vec3(.27,-.56,.78))-N.z)-.5);
float f=step(a,b)*.55+step(b,d)*.3+step(d,a*.7)*.35;c[i]=f;}
float v=(c.r+c.g+c.b)/2.6*.72+.42*pow(clamp(N.z*.55+N.y*.55,0.,1.),2.);vec3 body=mix(mix(vec3(.01,.028,.08),vec3(.085,.22,.5),smoothstep(0.,.42,v)),vec3(.95,.98,1.),smoothstep(.42,.95,v));
float fire=step(.52,c.r-c.b)*step(.4,fract(a*7.+b*5.));body=mix(body,vec3(1.,.16,.02)*1.3,fire*.85);
vec3 rf=studio(iv*reflect(I,N));outgoingLight=body*(.45+.55*clamp(dot(outgoingLight,vec3(.4))*1.6,0.,1.4))+rf*fr*.8;
outgoingLight+=vec3(1.,.98,.94)*3.*pow(clamp(dot(N,normalize(vec3(-.25,.62,.74))),0.,1.),90.);
// Thin lines have no surface to bend light, so in the skeleton view they get a plain color. Without this they came out black.
if(uBones>.5)outgoingLight=diffuseColor.rgb;}`;
  const m = lit('#E3ECF8', { roughness: 0.05, metalness: 0, flatShading: true });
  if (road) return onRoad(m, RIDES_ALONG.move, 'gem', frag, '', { f: STUDIO, haze: 0.8 });
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, g) => {
    old.call(m, s, g);
    s.uniforms.uUnit = U.uUnit;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uUnit;\n${STUDIO}`)
      .replace('#include <opaque_fragment>', `${frag}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gemloose';
  return m;
};

/** Smoke: soft round clouds that turn to you, lit from one side, growing as they rise. All plumes together are one drawing. */
export type Stack = { x: number; h: number; y: number; r: number; dark: number; tall: number };
export function plumes(list: Stack[], each: number, sun: { value: Vector3 }) {
  const g = new InstancedBufferGeometry(),
    q = new PlaneGeometry(1, 1),
    a: number[] = [],
    b: number[] = [];
  // The far ones first, so near smoke lies over far smoke.
  for (const s of [...list].sort((p, t) => p.y - t.y))
    for (let i = 0; i < each; i++) {
      a.push(s.x, s.h, s.y, (i + 0.5) / each);
      b.push(s.r, s.dark, s.tall, (i * 0.618 + s.x * 0.013) % 1);
    }
  g.index = q.index;
  g.setAttribute('position', q.attributes.position!);
  g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(a), 4));
  g.setAttribute('of', new InstancedBufferAttribute(new Float32Array(b), 4));
  g.instanceCount = a.length / 4;
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { ...U, uSun: sun, uOn: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      vertexShader: `uniform float uBend,uNear,uFlat,uR,uArc,uTime,uLoad,uUnit,uOn;attribute vec4 at,of;varying vec2 v;varying vec4 k;varying float far;
vec3 bendPos(vec3 p){float s=uNear-p.z;float R=mix(uR*40.,uR,uBend);float over=max(0.,s-uFlat);float a=min(over/R,uArc*uBend+1e-4);
float rest=max(0.,over-a*R);vec2 q=vec2(min(s,uFlat)+R*sin(a)+rest*cos(a),R*(1.-cos(a))+rest*sin(a));q+=vec2(-sin(a),cos(a))*p.y;return vec3(p.x,q.y,-q.x);}
void main(){v=position.xy*2.;float t=fract(at.w+uTime*(.028+uLoad*.05)),s=of.w*6.28;
vec3 p=at.xyz;p.y+=pow(t,.82)*of.z;p.x+=sin(s+t*4.)*of.x*(.2+t*1.3)+t*t*of.z*.34;p.z+=cos(s*2.+t*3.)*of.x*(.2+t);
float size=of.x*(1.5+t*7.5);vec4 m=viewMatrix*vec4(bendPos(p),1.);float c=cos(s+t*1.2),n=sin(s+t*1.2);vec2 o=position.xy*size;
m.xy+=vec2(o.x*c-o.y*n,o.x*n+o.y*c);gl_Position=projectionMatrix*m;
k=vec4(smoothstep(0.,.07,t)*(1.-smoothstep(.42,1.,t))*uOn*uBend,of.y,t,s);far=smoothstep(1.1,3.5,(uNear-at.z)/(uFlat*.5))*.55;
v=vec2(v.x*c-v.y*n,v.x*n+v.y*c);}`,
      fragmentShader: `uniform float uTime,uGlow;uniform vec3 uSun,uFog;varying vec2 v;varying vec4 k;varying float far;${NOISE}
float f(vec2 p){return nn(p)*.55+nn(p*2.1+5.)*.28+nn(p*4.3+9.)*.17;}
void main(){float d=length(v);if(d>1.||k.x<.004)discard;vec2 q=v*1.7+k.w*3.+vec2(uTime*.03,-k.z*2.);float n=f(q);
float body=smoothstep(1.,.12,d+(n-.5)*1.15);float a=body*k.x*.62;
vec3 N=normalize(vec3(v*1.1+vec2(f(q+vec2(.16,0.))-n,f(q+vec2(0.,.16))-n)*-7.,1.15-d));
float l=clamp(dot(N,uSun)*.6+.42,0.,1.);
vec3 lo=mix(vec3(.2,.3,.46),vec3(.018,.036,.07),k.y),hi=mix(vec3(.95,.975,1.),vec3(.2,.27,.38),k.y);
vec3 c=mix(lo,hi,l)*mix(1.,.62,uGlow);c+=vec3(1.,.14,.015)*(.35+.65*uGlow)*exp(-k.z*15.)*(.6+k.y);
gl_FragColor=vec4(mix(c,uFog,far)*a,a);}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 12;
  return m;
}
/** Sparks from burning coal. They rise, sway and go out. */
export function sparks(list: { x: number; y: number; h: number }[], u: number) {
  const g = new BufferGeometry(),
    r = dice(77);
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      list.flatMap((s) => [s.x, s.h, s.y]),
      3,
    ),
  );
  g.setAttribute(
    'of',
    new Float32BufferAttribute(
      list.flatMap(() => [r(), r(0.5, 1.4), r(150, 460) * u]),
      3,
    ),
  );
  const m = new Points(
    g,
    new ShaderMaterial({
      uniforms: { ...U, uSize: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      vertexShader: `uniform float uBend,uNear,uFlat,uR,uArc,uTime,uLoad,uUnit,uSize;attribute vec3 of;varying float k;
vec3 bendPos(vec3 p){float s=uNear-p.z;float R=mix(uR*40.,uR,uBend);float over=max(0.,s-uFlat);float a=min(over/R,uArc*uBend+1e-4);
float rest=max(0.,over-a*R);vec2 q=vec2(min(s,uFlat)+R*sin(a)+rest*cos(a),R*(1.-cos(a))+rest*sin(a));q+=vec2(-sin(a),cos(a))*p.y;return vec3(p.x,q.y,-q.x);}
void main(){float t=fract(of.x+uTime*(.09+uLoad*.25)*of.y);vec3 p=position;p.y+=t*of.z;p.x+=sin(t*9.+of.x*40.)*18.*uUnit*t+t*t*40.*uUnit;p.z+=cos(t*7.+of.x*70.)*16.*uUnit*t;
vec4 m=viewMatrix*vec4(bendPos(p),1.);gl_Position=projectionMatrix*m;gl_PointSize=min(26.,uUnit*7.5*of.y*uSize*2.4/max(1.,-m.z));
k=(1.-t)*(1.-t)*uBend*(.6+.4*sin(uTime*20.+of.x*90.));}`,
      fragmentShader:
        'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(vec3(1.,.2,.03)*k*(pow(g,5.)*7.+g*g*.5),0.);}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 14;
  return m;
}

/** How many grams per kilowatt-hour one molecule in the air stands for. */
export const GRAMS = 4;
/**
 * CO₂: one carbon atom between two oxygen atoms. The number in the air follows the hour you are riding through, one for every
 * four grams per kilowatt-hour. They drift beside the road, never in front of the words.
 */
export function molecules(W: number, G: number, coaster: number) {
  const MOST = 170,
    u = G / 900,
    slim = W < 600,
    r = dice(44),
    ball = (x: number, s: number) => new SphereGeometry(s, 16, 10).translate(x, 0, 0),
    m = new InstancedMesh(
      painted(
        [
          [ball(0, 0.62), '#0F2341'],
          [ball(-0.92, 0.5), '#FF5C1A'],
          [ball(0.92, 0.5), '#FF5C1A'],
        ],
        true,
      ),
      lit('#fff', { vertexColors: true, roughness: 0.16, metalness: 0.05 }),
      MOST,
    ),
    L = 3.7 * G,
    all = Array.from({ length: MOST }, (_, i) => {
      const s = i % 2 ? 1 : -1;
      return {
        x: s * (W / 2 + (s > 0 ? Math.max(0, coaster - W / 2) * 0.2 : 0) + r(slim ? 20 : 40, slim ? 260 : 1050) * u),
        z: ((i * 0.6180339) % 1) * L,
        h: r(90, 420) * u,
        s: r(9, 19) * u * (slim ? 0.8 : 1),
        a: r(0, 6.28),
        b: r(0, 6.28),
        v: r(0.12, 0.4) * (r() < 0.5 ? -1 : 1),
        k: 0,
      };
    }),
    o = new Object3D();
  m.frustumCulled = false;
  m.castShadow = true;
  return {
    mesh: m,
    step(near: number, grams: number, pop: number, now: number, dt: number) {
      const n = Math.min(MOST, Math.round(grams / GRAMS));
      all.forEach((q, i) => {
        q.k += ((i < n ? 1 : 0) - q.k) * Math.min(1, dt * 2.5);
        // They stay where they are in the world, and one that falls behind you comes back at the far end.
        const s = ((((near - q.z) % L) + L) % L) - 0.25 * G,
          ends = soft(-0.25 * G, 0.05 * G, s) * (1 - soft(3 * G, 3.4 * G, s)),
          y = near - s;
        bend(q.x + Math.sin(now * 0.21 + q.a) * 26 * u, q.h + Math.sin(now * 0.33 + q.b) * 22 * u, y, o.position);
        o.rotation.set(tip(y) + q.b + now * q.v * 0.6, q.a + now * q.v, q.a * 2);
        o.scale.setScalar(Math.max(0.0001, q.s * q.k * ends * pop));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
