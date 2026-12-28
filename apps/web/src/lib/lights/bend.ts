import { clamp } from '../env';
/**
 * The first page as one long page that lies in front of you, like the ride of the first demo. Near you it is flat. Far away it bends up and rolls
 * out of sight. Scrolling moves the page under a camera that stands still: what is new comes in close at the bottom, what you have read goes away.
 * The browser places the words and the graphics chip places the lights, both with the sums in here.
 *
 * Everything is counted in window heights. `s`: how far something lies up the page from the lower edge of the window. `h`: how high it floats.
 */
export const RIDE = {
  fov: 42,
  /** How steeply the camera looks down, in degrees. The demo has 30. Ours is higher, so words are less flat and lean less. */ look: 45,
  /** So far the page is flat, then it bends with this radius, up to this angle. It happens just below the menu. */ flat: 1.7,
  radius: 0.6,
  arc: (88 * Math.PI) / 180,
  /** How high words and cards float, and how high what you point at, in pixels of a window that is 900 high. */ rest: 26,
  up: 44,
};
/**
 * Everything on the page is so much longer than it is wide, like the letters painted on a street. Seen from the camera they then have their usual
 * shape again. The browser lays out the words in ordinary pixels, and only on their way to the page they get longer.
 */
export const TALL = 1.24;
const P = (RIDE.look * Math.PI) / 180,
  HALF = ((RIDE.fov / 2) * Math.PI) / 180;
/** How far away the window is. */
export const DEEP = 0.5 / Math.tan(HALF);
/** The camera: its height, how far behind the edge of the page it stands, and which way it looks. The edge of the page lies on the lower edge of the window. */
export const EYE = {
  up: (DEEP / Math.cos(HALF)) * Math.sin(P + HALF),
  back: (DEEP / Math.cos(HALF)) * Math.cos(P + HALF),
  cos: Math.cos(P),
  sin: Math.sin(P),
};
export type Place = { y: number; z: number; /** How steep the page is there. */ a: number };
/** Where a place on the page is in the room. */
export function bend(s: number, h = 0): Place {
  const over = Math.max(0, s - RIDE.flat),
    a = Math.min(over / RIDE.radius, RIDE.arc),
    rest = Math.max(0, over - a * RIDE.radius),
    sin = Math.sin(a),
    cos = Math.cos(a);
  return {
    y: RIDE.radius * (1 - cos) + rest * sin + cos * h,
    z: -(Math.min(s, RIDE.flat) + RIDE.radius * sin + rest * cos - sin * h),
    a,
  };
}
/** Where the window shows it: across and down from the middle of the window, and how far away it is. */
export function see(x: number, { y, z }: { y: number; z: number }) {
  const v = (y - EYE.up) * EYE.cos - (z - EYE.back) * EYE.sin,
    far = -(y - EYE.up) * EYE.sin - (z - EYE.back) * EYE.cos;
  return { x: (DEEP * x) / far, y: (-DEEP * v) / far, far };
}
/** Which place of the flat part of the page is under a spot of the window. `h`: at that height. */
export function under(x: number, y: number, h = 0) {
  const down = (DEEP * EYE.sin + y * EYE.cos) / DEEP,
    on = (DEEP * EYE.cos - y * EYE.sin) / DEEP,
    t = (EYE.up - h) / Math.max(0.05, down);
  return { x: (x * t) / DEEP, s: t * on - EYE.back };
}
/**
 * What the browser has to do with a box of words, so it lies on the page. In pixels: `x`, `y` where the box stands in the window without this,
 * `tall` how high it is before it gets longer, `s` how far up the page its middle is, `h` how high it floats, and the window. Nothing: it is behind
 * the camera.
 */
export function css(x: number, y: number, tall: number, s: number, h: number, W: number, H: number): string | null {
  const at = bend(s / H, h / H),
    sin = Math.sin(at.a),
    cos = Math.cos(at.a),
    D = DEEP * H,
    // The upper edge of the box, and what changes with each pixel down.
    y0 = at.y * H + ((TALL * tall) / 2) * sin - EYE.up * H,
    z0 = at.z * H - ((TALL * tall) / 2) * cos - EYE.back * H,
    far = -y0 * EYE.sin - z0 * EYE.cos,
    dfar = TALL * (sin * EYE.sin - cos * EYE.cos),
    v = y0 * EYE.cos - z0 * EYE.sin,
    dv = -TALL * (sin * EYE.cos + cos * EYE.sin);
  if (far < 0.12 * H || far + dfar * tall < 0.12 * H) return null;
  const n = (q: number) => (q / far).toFixed(9),
    X = W / 2 - x,
    Y = H / 2 - y;
  return `matrix3d(${n(D)},0,0,0,${n(X * dfar)},${n(Y * dfar - D * dv)},0,${n(dfar)},0,0,1,0,${n(X * far - D * X)},${n(Y * far - D * v)},0,1)`;
}
/** The circles of the projects lie almost on the page: so high over it, in pixels of a window that is 900 high. */
export const LOW = 5;
/**
 * The same place for the opening before our code is there, as a style: its first window height lies at the lower edge of the window. `ride.css` has
 * these numbers written down, and a test compares them.
 */
export const opening = () => {
  const back = TALL / 2 + EYE.back,
    n = (x: number) => (x * 100).toFixed(3);
  return `perspective(${n(DEEP)}svh) translate3d(0, ${n(EYE.up * EYE.cos - back * EYE.sin)}svh, ${n(DEEP - EYE.up * EYE.sin - back * EYE.cos)}svh) rotateX(${90 - RIDE.look}deg) translateZ(${n(RIDE.rest / 900)}svh) scaleY(${TALL})`;
};
/** Between two pictures: where the first one starts to leave, and where the next one is complete. Counted as the place on the page at the lower edge of the window. */
export type Stay = { from: number; till: number };
/** Which picture the lights are in, and how far they are on the way to the next one. */
export function between(stays: Stay[], near: number): { i: number; way: number } {
  let i = 0;
  while (i < stays.length - 1 && near >= stays[i + 1]!.from) i++;
  const next = stays[i + 1];
  return { i, way: next ? clamp((near - stays[i]!.till) / Math.max(1, next.from - stays[i]!.till)) : 0 };
}
/** The same bend for the graphics chip. */
export const BEND = `
const float FLAT=${RIDE.flat.toFixed(2)}, RAD=${RIDE.radius.toFixed(3)}, ARC=${RIDE.arc.toFixed(6)}, DEEP=${DEEP.toFixed(6)};
const vec4 EYE=vec4(${EYE.up.toFixed(6)},${EYE.back.toFixed(6)},${EYE.cos.toFixed(6)},${EYE.sin.toFixed(6)});
float steep(float s){ return min(max(0.,s-FLAT)/RAD,ARC); }
vec3 lie(float x,float s,float h){
  float a=steep(s), rest=max(0.,max(0.,s-FLAT)-a*RAD), S=sin(a), C=cos(a);
  return vec3(x,RAD*(1.-C)+rest*S+C*h,-(min(s,FLAT)+RAD*S+rest*C-S*h));
}
/* Turned the way the camera looks: across, up, and how far away. */
vec3 turned(vec3 d){ return vec3(d.x,d.y*EYE.z-d.z*EYE.w,-d.y*EYE.w-d.z*EYE.z); }
vec3 look(vec3 p){ return turned(p-vec3(0.,EYE.x,EYE.y)); }
`;
