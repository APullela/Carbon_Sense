import { clamp } from '../env';
/**
 * The first page is one flat floor. Every section lies on it, the next one below the last, as on any page. Standing in front of a section you
 * look straight down on it, so its words are flat. On the way to the next the floor tilts back: what you have read moves up and away and
 * disappears above, and the next section comes from below.
 * The browser tilts the words and the graphics chip tilts the lights, both with the sums in here.
 */
export type Pose = {
  /** How far the floor tilts back, in radians. */ tilt: number;
  /** How high the camera is; 1 is right in front. */ high: number;
};
/**
 * How far the floor tilts in degrees, how high the camera goes, and how thick the tiles are in pixels: pictures and circles, cards, and what
 * you point at. We compared three flights: 54 degrees, this lower and wider one, and one that dives down the page the other way round.
 */
export type Look = {
  tilt: number;
  high: number;
  low: number;
  card: number;
  top: number;
  /** The part of the way in which the floor leans, at each end. */ ramp: number;
  /** Empty floor between two sections, in windows. */ gap: number;
  /** How much the camera slows down at both ends, from 0 to 1. */ soft: number;
  /** How far away things fade into the dark, counted in distances of the eye. */ fog: number;
  /** How high the lights fly, and how wide they spread. */ sky: number;
  wide: number;
};
export const LOOK: Look = {
  tilt: 59,
  high: 1.45,
  low: 20,
  card: 30,
  top: 48,
  ramp: 0.2,
  gap: 0.6,
  soft: 0.45,
  fog: 3.3,
  sky: 0.8,
  wide: 0.93,
};
/** One section: where the scrolling reaches it and where it has been read to its end, in pixels, and how long it stays after that. */
export type Stop<S> = { scene: S; top: number; end: number; stay: number };
/** The distance of the eye, and the size of one square of the floor, in pixels. */
export const eyeAt = (vh: number) => vh * 1.4,
  /** On a small window everything is thinner. */
  thick = (vw: number, vh: number) => Math.min(vh / 900, 0.42 + vw / 1800),
  square = (vw: number) => (vw < 700 ? vw / 4 : vw / 12);
const smooth = (x: number) => x * x * (3 - 2 * x);
/** How far up the floor each section lies: the first at 0, and every other one below it. They all stand on the lines of the same squares. */
export function lay(stops: Stop<unknown>[], vw: number, vh: number): number[] {
  const g = square(vw),
    up = [0];
  stops.slice(0, -1).forEach((s, k) => {
    const tall = vh + s.end - s.top;
    up.push(up[k]! - Math.ceil((tall + vh * LOOK.gap) / g) * g);
  });
  return up;
}
/** Where the camera is when the page is scrolled to `y`: over which place of the floor, and how it looks at it. */
export function stand(
  stops: Stop<unknown>[],
  up: number[],
  y: number,
): Pose & { at: number; from: number; way: number } {
  const from = Math.max(
      0,
      stops.findLastIndex((s) => s.top <= y),
    ),
    s = stops[from]!,
    next = stops[from + 1],
    here = up[from]!,
    end = here - (s.end - s.top);
  if (!next || y <= s.end + s.stay) {
    return { at: next ? here - Math.min(y, s.end) + s.top : here - y + s.top, tilt: 0, high: 1, from, way: 0 };
  }
  const land = (next.top - s.end - s.stay) * 0.06,
    way = clamp((y - s.end - s.stay) / (next.top - s.end - s.stay - land)),
    // It tilts while it starts to move, and is level again before it stops.
    lean = smooth(clamp(Math.min(way, 1 - way) / LOOK.ramp));
  return {
    at: end + (up[from + 1]! - end) * (way + (smooth(way) - way) * LOOK.soft),
    tilt: ((LOOK.tilt * Math.PI) / 180) * lean,
    high: 1 + (LOOK.high - 1) * lean,
    from,
    way,
  };
}
/** What the browser has to do with a section that lies `down` pixels nearer than the middle of the window. */
export const css = (p: Pose, down: number, vh: number) =>
  `perspective(${eyeAt(vh)}px) translateZ(${((1 - p.high) * eyeAt(vh)).toFixed(2)}px) rotateX(${p.tilt.toFixed(5)}rad) translateY(${down.toFixed(2)}px)`;
/** Where a place on the floor is seen. `x` and `y` are pixels from the middle of the window, up is more. */
export const sight = (p: Pose, x: number, y: number, z: number, vh: number) => {
  const far = p.high + (y * Math.sin(p.tilt) - z * Math.cos(p.tilt)) / eyeAt(vh);
  return { x: x / far, y: (y * Math.cos(p.tilt) + z * Math.sin(p.tilt)) / far, far };
};
/** Which place on the floor is under this spot of the window. */
export const under = (p: Pose, x: number, y: number, vh: number) => {
  const Y = (y * p.high) / Math.max(0.05, Math.cos(p.tilt) - (y * Math.sin(p.tilt)) / eyeAt(vh));
  return { x: x * (p.high + (Y * Math.sin(p.tilt)) / eyeAt(vh)), y: Y };
};
