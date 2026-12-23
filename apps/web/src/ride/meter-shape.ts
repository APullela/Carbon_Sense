/** One set of measurements for the flat drawing and the 3D meter. 0,0 is the middle of its foot, and up is up. */
export const METER = {
  w: 460,
  h: 612,
  body: { w: 300, h: 194, d: 120, y: 34 },
  foot: { w: 356, h: 34 },
  head: { y: 398, r: 178 },
  dials: { y: 471, r: 30.5, gap: 70 },
  disc: { y: 330, r: 118 },
  count: { y: 184, w: 226, h: 58 },
  lever: { x: 163, y: 128, long: 118, ball: 21, up: 0.62, down: -0.62 },
} as const;
/** Where each little hand points, in turns. Every second dial runs backwards, like in a real meter. */
export const hands = (j: number) => [1000, 100, 10, 1].map((k, i) => ((j / k / 10) % 1) * (i % 2 ? 1 : -1));
/** Which way the lever points in the flat drawing, in degrees from straight up. `on` goes from 0 to 1. */
export const LEVER_FLAT = (on: number) => 150 - 132 * on;
