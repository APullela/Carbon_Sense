/** The shape of the road and the camera (SPEC 5.2). bend() lives twice, here and in the shader. They must match. */
import {
  Matrix4,
  MeshDepthMaterial,
  Quaternion,
  Vector3,
  Color,
  Vector2,
  type IUniform,
  type Material,
  type Texture,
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
  word: (68 * Math.PI) / 180,
  board: (50 * Math.PI) / 180,
  wheel: (78 * Math.PI) / 180,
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
  /** 1 once the gate has stopped the repeats, and the lit columns are out. */
  uGate: { value: 0 },
  /** How far the dark has run from the gate, 0 to 1, and where the gate stands. */
  uOut: { value: 0 },
  uGateAt: { value: 0 },
  /** 1 while only the skeleton shows. */
  uBones: { value: 0 },
  /** The haze far away takes this color from the sky. */
  uFog: { value: new Color('#0B24B5') },
  /** Half the width of the road, and the size of one step in the drawing. */
  uEdge: { value: 700 },
  uUnit: { value: 1 },
  /** Where the pointer is, from -1 to 1, how strongly the ground answers it, and the camera it is measured with. */
  uMouse: { value: new Vector2(9, 9) },
  uLift: { value: 0 },
  uCam: { value: new Matrix4() },
  uWide: { value: 1.6 },
  /** What stands on the road, seen from under it, and the camera that saw it. The road shows it back to you. */
  uMirror: { value: null as Texture | null },
  uUnder: { value: new Matrix4() },
  uWet: { value: 0 },
};
/** Where the road rolls up, everything beside it sinks into the ground, or it would tower over what you read. It rises as you come near. */
export const sunk = (a: number) => {
  const t = clamp((a - 0.06) / 0.64);
  return 1 - 0.86 * U.uBend.value * t * t * (3 - 2 * t);
};
/** Bends any point the way the road bends. For shaders of our own. */
export const ROAD = `uniform float uBend,uNear,uFlat,uR,uArc,uPop,uTime,uGlow,uLoad,uEdge,uUnit,uLift,uWide,uGate,uOut,uGateAt;uniform vec2 uMouse;uniform mat4 uCam;
float roadTip(float z){float R=mix(uR*40.,uR,uBend);return min(max(0.,uNear-z-uFlat)/R,uArc*uBend+1e-4);}
vec3 bendPos(vec3 p){float s=uNear-p.z;float R=mix(uR*40.,uR,uBend);float over=max(0.,s-uFlat);float a=min(over/R,uArc*uBend+1e-4);
float rest=max(0.,over-a*R);vec2 q=vec2(min(s,uFlat)+R*sin(a)+rest*cos(a),R*(1.-cos(a))+rest*sin(a));q+=vec2(-sin(a),cos(a))*p.y*(1.-.86*uBend*smoothstep(.06,.7,a));return vec3(p.x,q.y,-q.x);}
float riseAt(vec3 o){if(uPop>=1.)return 1.;float h=fract(sin(dot(floor(o.xz),vec2(12.9898,78.233)))*43758.5453);
float d=clamp((abs(o.x)-uEdge)/(1500.*uUnit)+(uNear-o.z)/uFlat*.16+h*.1,0.,1.);float t=clamp(uPop*2.1-d*1.1,0.,1.)-1.;return max(0.,1.+2.1*t*t*t+1.1*t*t);}
float outAt(vec3 o){return uOut*1.3-length(vec2(max(0.,abs(o.x)-uEdge),(o.z-uGateAt)*.7))/(2600.*uUnit);}
float gateAt(vec3 o){return uOut>=1.?1.:uOut<=0.?0.:smoothstep(0.,.07,outAt(o));}
float hopAt(vec3 o){if(uOut<=0.||uOut>=1.)return 0.;float f=(outAt(o)-.03)*11.;return exp(-f*f);}
float landUp(vec3 o){vec4 c=uCam*vec4(bendPos(o),1.);vec2 d=(c.xy/c.w-uMouse)*vec2(uWide,1.);return uLift*exp(-dot(d,d)*30.);}
#ifdef USE_INSTANCING
#define ROAD_AT (modelMatrix*instanceMatrix*vec4(position,1.))
#else
#define ROAD_AT (modelMatrix*vec4(position,1.))
#endif`;
/**
 * Makes a built-in material follow the road: every corner of every tree, house and rail is bent in the graphics chip, and so is its shadow.
 * `vert` may move the point `p` first. `frag` may change the finished color. `more` declares what those two need.
 */
export function onRoad<M extends Material>(
  m: M,
  vert = '',
  key = '',
  frag = '',
  tint = '',
  more: { v?: string; f?: string; u?: Record<string, IUniform>; haze?: number } = {},
): M {
  const haze = (more.haze ?? 1).toFixed(2);
  m.toneMapped = false;
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, g) => {
    old.call(m, s, g);
    Object.assign(s.uniforms, U, more.u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${ROAD}\nvarying vec3 vRoad;\n${more.v ?? ''}`)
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
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uBend,uTime,uGlow,uLoad,uNear,uFlat,uEdge,uUnit;uniform vec3 uFog;varying vec3 vRoad;\n${more.f ?? ''}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tint}`)
      .replace('#include <opaque_fragment>', `${frag}\n${HAZE(haze)}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `road${key}${haze}`;
  return m;
}
/** The air. Far things fade into the color of the sky, and mist lies in the low places beside the road. */
const HAZE = (k: string) =>
  `{float hs=(uNear-vRoad.z)/(uFlat*.5);float hf=smoothstep(1.,2.9,hs)*.9;float hm=(1.-smoothstep(-60.*uUnit,170.*uUnit,vRoad.y))*smoothstep(.35,2.2,hs)*step(uEdge+20.*uUnit,abs(vRoad.x))*.6;outgoingLight=mix(outgoingLight,uFog,uBend*${k}*(1.-(1.-hf)*(1.-hm)));}`;
/** Shadows are drawn by a second, simpler material, and it has to bend the same way. */
export const roadDepth = onRoad(new MeshDepthMaterial(), '', 'depth');
export function tip(y: number) {
  const s = U.uNear.value - y,
    b = U.uBend.value,
    R = lerp(U.uR.value * 40, U.uR.value, b);
  return Math.min(Math.max(0, s - U.uFlat.value) / R, RIDE.arc * b + 1e-4);
}
export function bend(x: number, high: number, y: number, out = new Vector3()) {
  const s = U.uNear.value - y,
    F = U.uFlat.value,
    b = U.uBend.value,
    R = lerp(U.uR.value * 40, U.uR.value, b),
    over = Math.max(0, s - F),
    a = tip(y),
    h = high * sunk(a),
    rest = Math.max(0, over - a * R);
  return out.set(
    x,
    R * (1 - Math.cos(a)) + rest * Math.sin(a) + Math.cos(a) * h,
    -(Math.min(s, F) + R * Math.sin(a) + rest * Math.cos(a) - Math.sin(a) * h),
  );
}
/** How far the land at this place has risen. It starts at the road and runs outward like a wave. The shader has the same line. */
export const riseAt = (x: number, y: number) => {
  const d = clamp(
    (Math.abs(x) - U.uEdge.value) / (1500 * U.uUnit.value) + ((U.uNear.value - y) / U.uFlat.value) * 0.16 + 0.05,
  );
  return U.uPop.value >= 1 ? 1 : Math.max(0, stand(clamp(U.uPop.value * 2.1 - d * 1.1)));
};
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
/**
 * The road is a sheet of graphene: carbon atoms joined in six-sided rings, one atom thick. When the page works hard, light runs along the
 * bonds. Everything here is gone when the page lies flat, because then the road has to be exactly the color of the page.
 */
/** What the road's material has to declare for GRAPHENE. */
export const GLASS = 'uniform sampler2D uMirror;uniform mat4 uUnder;uniform float uWet;';
export const GRAPHENE = `if(uBend>.01){vec2 gp=vRoad.xz/(58.*uUnit),gs=vec2(1.,1.7320508),gh=gs*.5;
vec2 g1=mod(gp,gs)-gh,g2=mod(gp-gh,gs)-gh,gv=dot(g1,g1)<dot(g2,g2)?g1:g2,gi=floor((gp-gv)*4.+.5),ga=abs(gv);
float gd=.5-max(dot(ga,vec2(.5,.8660254)),ga.x);float gw=fwidth(gd);float bond=(1.-smoothstep(.012,.03+gw,gd))*(1.-smoothstep(.04,.16,gw));
float atom=(1.-smoothstep(.055,.075+gw,length(ga-vec2(.5,.2886751))))+(1.-smoothstep(.055,.075+gw,length(vec2(ga.x,ga.y-.5773503))));
atom=clamp(atom,0.,1.)*(1.-smoothstep(.03,.12,gw));
float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));vec3 ink=lum>.3?outgoingLight*.74:outgoingLight*1.32+vec3(.012,.02,.036);
float cell=fract(sin(dot(gi,vec2(12.9898,78.233)))*43758.5453);
outgoingLight*=mix(1.,.965+.07*cell,uBend*(1.-smoothstep(.1,.4,gw)));
outgoingLight=mix(outgoingLight,ink,max(bond,atom)*uBend*.8);
float beat=smoothstep(.93,1.,sin(uTime*(1.2+cell*2.+uLoad*7.)+cell*50.))*step(.985-uLoad*.3,cell);
outgoingLight=mix(outgoingLight,vec3(.79,1.,.0)*1.9,bond*beat*uBend);
// Every ring is a tile of glass, set a hair differently from the next, so the lights of the studio break up over the road.
vec3 rv=normalize(vViewPosition),rn=normalize(vNormal+(vec3(cell,fract(cell*7.3),fract(cell*13.7))-.5)*.045*(1.-smoothstep(.1,.5,gw)));
float fr=.035+.6*pow(1.-clamp(dot(rn,rv),0.,1.),4.);vec3 mir=studio(transpose(mat3(viewMatrix))*reflect(-rv,rn));
outgoingLight+=min(mir,vec3(2.2))*fr*(1.-bond*.7)*uBend;
// The road is polished, so what stands on it stands in it too: sharp at its foot, soft further away.
float back=uNear-vRoad.z;if(uWet>.01&&back<uFlat){vec4 un=uUnder*vec4(vRoad.x,0.,-back,1.);vec2 uv=un.xy/un.w*.5+.5+(vec2(cell,fract(cell*7.3))-.5)*.006;
vec4 m=textureLod(uMirror,uv,1.2)*.5+textureLod(uMirror,uv+vec2(.002,-.004),2.6)*.5;
outgoingLight=mix(outgoingLight,m.rgb/max(m.a,.01),m.a*uWet*uBend*(.3+.3*fr)*(1.-bond*.55)*(1.-smoothstep(uFlat*.75,uFlat,back)));}}`;
/**
 * How far up something stands, from 0 to 1, when it is `f` windows behind the near edge of the picture.
 * A title and its cards lie down again when the next title stands up in front of them, or you'd read both at once. The meter is a landmark,
 * so it stays up longer.
 */
export function standing(f: number, word: boolean, meter: boolean, slim: boolean, out = 9) {
  const early = slim ? (meter ? 0.42 : 0.2) : 0,
    end = Math.min(meter ? 1.5 : 1.16, out + 0.24);
  return clamp((f + 0.12 + early - (word ? 0.05 : 0)) / 0.2) * clamp((end - f) / 0.24);
}
/**
 * How far from the top of the window, in dots, you see a point that is `s` behind the near edge of the picture and `h` above the road.
 * Only for the flat part of the road, which is where things stand.
 */
export function sightY(s: number, h: number, G: number, H: number) {
  const far = Math.hypot(RIDE.up, RIDE.back + RIDE.look),
    [down, on] = [RIDE.up / far, (RIDE.back + RIDE.look) / far],
    y = h - RIDE.up * G,
    z = s + RIDE.back * G;
  return (H / 2) * (1 - (y * on + z * down) / (z * on - y * down) / Math.tan((RIDE.fov * Math.PI) / 360));
}
/** How far behind the near edge something can go before its top, `back` behind its foot and `h` high, reaches `line` dots from the top. */
export function reaches(line: number, back: number, h: number, G: number, H: number) {
  let a = 0,
    b = RIDE.flat * G;
  for (let k = 0; k < 24; k++) {
    const m = (a + b) / 2;
    if (sightY(m + back, h, G, H) > line) a = m;
    else b = m;
  }
  return a;
}
