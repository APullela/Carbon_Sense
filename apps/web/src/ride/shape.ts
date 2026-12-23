/** The shape of the road and the camera (SPEC 5.2). bend() lives twice, here and in the shader. They must match. */
import {
  Matrix4,
  MeshDepthMaterial,
  Quaternion,
  Vector3,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { clamp, lerp } from '@/lib/env';
export const RIDE = {
  fov: 45,
  up: 1.036,
  back: 0.795,
  look: 1,
  flat: 2,
  radius: 0.6,
  arc: (88 * Math.PI) / 180,
  word: (80 * Math.PI) / 180,
  board: (57 * Math.PI) / 180,
  wheel: (82 * Math.PI) / 180,
};
export const U = {
  uBend: { value: 0 },
  uNear: { value: 0 },
  uFlat: { value: 1 },
  uR: { value: 1 },
  uArc: { value: RIDE.arc },
  uPop: { value: 0 },
  uTime: { value: 0 },
  /** How bright the lamps are: 0 at noon, 1 at night. */
  uGlow: { value: 0 },
  /** How hard the page is making the computer work, 0 to 1. */
  uLoad: { value: 0 },
  /** 1 while only the skeleton shows. */
  uBones: { value: 0 },
};
const GLSL = `uniform float uBend,uNear,uFlat,uR,uArc,uPop,uTime,uGlow,uLoad;
float roadTip(float z){float R=mix(uR*40.,uR,uBend);return min(max(0.,uNear-z-uFlat)/R,uArc*uBend+1e-4);}
vec3 bendPos(vec3 p){float s=uNear-p.z;float R=mix(uR*40.,uR,uBend);float over=max(0.,s-uFlat);float a=min(over/R,uArc*uBend+1e-4);
float rest=max(0.,over-a*R);vec2 q=vec2(min(s,uFlat)+R*sin(a)+rest*cos(a),R*(1.-cos(a))+rest*sin(a));q+=vec2(-sin(a),cos(a))*p.y;return vec3(p.x,q.y,-q.x);}
#ifdef USE_INSTANCING
#define ROAD_AT (modelMatrix*instanceMatrix*vec4(position,1.))
#else
#define ROAD_AT (modelMatrix*vec4(position,1.))
#endif`;
/**
 * Makes a built-in material follow the road: every corner of every tree, house and rail is bent in the graphics chip, and so is its shadow.
 * `vert` may move the point `p` first. `frag` may change the finished color.
 */
export function onRoad<M extends Material>(m: M, vert = '', key = '', frag = '', tint = ''): M {
  m.toneMapped = false;
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, g) => {
    old.call(m, s, g);
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL}\nvarying vec3 vRoad;`)
      .replace(
        '#include <defaultnormal_vertex>',
        `vec3 wn=objectNormal;
#ifdef USE_INSTANCING
mat3 im=mat3(instanceMatrix);wn/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));wn=im*wn;
#endif
wn=normalize(mat3(modelMatrix)*wn);float ta=roadTip(ROAD_AT.z);
wn=vec3(wn.x,wn.y*cos(ta)-wn.z*sin(ta),wn.y*sin(ta)+wn.z*cos(ta));
vec3 transformedNormal=mat3(viewMatrix)*wn;`,
      )
      .replace('#include <begin_vertex>', `vec3 p=ROAD_AT.xyz;vRoad=p;${vert}\nvec3 transformed=bendPos(p);`)
      .replace(
        '#include <project_vertex>',
        'vec4 mvPosition=viewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;',
      )
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(transformed,1.);');
    if (frag || tint)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBend,uTime,uGlow,uLoad;varying vec3 vRoad;')
        .replace('#include <color_fragment>', `#include <color_fragment>\n${tint}`)
        .replace('#include <opaque_fragment>', `${frag}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `road${key}`;
  return m;
}
/** Shadows are drawn by a second, simpler material, and it has to bend the same way. */
export const roadDepth = onRoad(new MeshDepthMaterial(), '', 'depth');
export function tip(y: number) {
  const s = U.uNear.value - y,
    b = U.uBend.value,
    R = lerp(U.uR.value * 40, U.uR.value, b);
  return Math.min(Math.max(0, s - U.uFlat.value) / R, RIDE.arc * b + 1e-4);
}
export function bend(x: number, h: number, y: number, out = new Vector3()) {
  const s = U.uNear.value - y,
    F = U.uFlat.value,
    b = U.uBend.value,
    R = lerp(U.uR.value * 40, U.uR.value, b),
    over = Math.max(0, s - F),
    a = tip(y),
    rest = Math.max(0, over - a * R);
  return out.set(
    x,
    R * (1 - Math.cos(a)) + rest * Math.sin(a) + Math.cos(a) * h,
    -(Math.min(s, F) + R * Math.sin(a) + rest * Math.cos(a) - Math.sin(a) * h),
  );
}
export const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** Past the end a little, then back, like stiff paper. */
export const stand = (x: number) => {
  const t = clamp(x) - 1;
  return 1 + 2.1 * t ** 3 + 1.1 * t ** 2;
};
export type Pose = { p: Vector3; q: Quaternion };
const M = new Matrix4();
export const look = (p: Vector3, at: Vector3, up: Vector3): Pose => ({
  p,
  q: new Quaternion().setFromRotationMatrix(M.lookAt(p, at, up)),
});
export const flatDist = (H: number) => H / 2 / Math.tan((RIDE.fov * Math.PI) / 360);
export const poses = (H: number, G: number) => ({
  flat: look(new Vector3(0, flatDist(H), -H / 2), new Vector3(0, 0, -H / 2), new Vector3(0, 0, -1)),
  ride: look(new Vector3(0, G * RIDE.up, G * RIDE.back), new Vector3(0, 0, -G * RIDE.look), new Vector3(0, 1, 0)),
});
/** One screen height, except on tall narrow phones, where the camera comes closer so words stay big. */
export const unit = (W: number, H: number) =>
  W / H < 0.8 ? Math.min(H, Math.max(W * 1.5, H * 0.62)) : Math.min(H, W * 0.75);
/** How much road a standing thing hides behind it: its own lean, plus the sight line over its top (SPEC 5.6). */
export function hidden(h: number, lean: number, G: number, s = 0.22 * G) {
  const top = h * Math.sin(lean),
    c = h * Math.cos(lean);
  return c + (top * (RIDE.back * G + s + c)) / Math.max(0.2 * G, RIDE.up * G - top);
}
/** The road is made of planks. The lines fade far away, where they would only flicker, and are gone when the page lies flat. */
export const PLANKS =
  'float pz=vRoad.z/46.;float fw=clamp(fwidth(pz)*3.5,0.,1.);float pl=fract(pz);float ln=mix(smoothstep(0.,.03,pl)*(1.-smoothstep(.97,1.,pl)),1.,fw);float tone=fract(sin(floor(pz)*12.9898)*43758.5453);outgoingLight*=mix(1.,(.62+.38*ln)*(.93+.14*mix(tone,.5,fw)),uBend);';
