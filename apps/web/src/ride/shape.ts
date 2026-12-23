/** The shape of the road and the camera (SPEC 5.2). bend() lives twice, here and in the shader. They must match. */
import { Matrix4, Quaternion, Vector3, type Material, type WebGLProgramParametersWithUniforms } from 'three';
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
};
const GLSL = `uniform float uBend,uNear,uFlat,uR,uArc,uPop;
vec3 bendPos(vec3 p){float s=uNear-p.z;float R=mix(uR*40.,uR,uBend);float over=max(0.,s-uFlat);float a=min(over/R,uArc*uBend+1e-4);
float rest=max(0.,over-a*R);vec2 q=vec2(min(s,uFlat)+R*sin(a)+rest*cos(a),R*(1.-cos(a))+rest*sin(a));q+=vec2(-sin(a),cos(a))*p.y;return vec3(p.x,q.y,-q.x);}`;
/** Makes a built-in material follow the road. */
export function onRoad<M extends Material>(m: M, vert = '', key = ''): M {
  m.toneMapped = false;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 p=(modelMatrix*vec4(position,1.)).xyz;${vert}\nvec3 transformed=bendPos(p);`,
      )
      .replace(
        '#include <project_vertex>',
        'vec4 mvPosition=viewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;',
      );
  };
  m.customProgramCacheKey = () => `road${key}`;
  return m;
}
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
