/**
 * A flat floor that can tilt back. Explore lays its map on it, and every other page looks straight down on it.
 * The first page has a bend of its own, in `bend.ts`.
 */
export type Pose = {
  /** How far the floor tilts back, in radians. */ tilt: number;
  /** How high the camera is; 1 is right in front. */ high: number;
};
/** How thick the tiles are in pixels, and how high what you point at. `fog`: how far away things fade into the dark, counted in distances of the eye. */
export const LOOK = { low: 20, top: 48, fog: 3.3 };
/** The distance of the eye, and the size of one square of the floor, in pixels. */
export const eyeAt = (vh: number) => vh * 1.4,
  /** On a small window everything is thinner. */
  thick = (vw: number, vh: number) => Math.min(vh / 900, 0.42 + vw / 1800),
  square = (vw: number) => (vw < 700 ? vw / 4 : vw / 12);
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
