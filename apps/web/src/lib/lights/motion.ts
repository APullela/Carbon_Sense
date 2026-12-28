import { DEEP } from './bend';
/**
 * How things on the first page move. All times, springs and paths are here, so they stay few and belong together.
 */
export const MOTION = {
  /** How quickly the page follows the scrolling. It only rounds off the clicks of a wheel. */ follow: 14,
  /** What you point at rises and sinks with this spring: how strong, and how much it is held back. */ spring: [
    210, 21,
  ] as const,
  /** After a jump with the menu the page goes out and comes up again, in seconds. */ out: 0.13,
  up: 0.3,
  /** Of the way to the next picture: the last light leaves after this part, and the first one arrives after that part. */ leave: 0.4,
  arrive: 0.6,
  /** Of its own trip, each light needs this part to join its stream, and as much to leave it again. */ join: 0.34,
  /** How long everything small takes, in seconds: a button or a color, something that comes up, and something that travels. `globals.css` has them too. */
  css: { quick: 0.2, calm: 0.3, slow: 0.45 },
};
/**
 * The way the lights take from one picture to the next. It is a curve through two places in the window, and all lights follow it in neat lanes.
 * Across: from -1 at the left edge of the window to 1 at the right one. Up: from -0.5 to 0.5. Far: 1.3 is as far as the lower edge of the page.
 */
export type Way = {
  one: [across: number, up: number, far: number];
  two: [across: number, up: number, far: number];
  /** Half as wide as the stream is. */ wide: number;
  /** Two streams that wind around each other this far apart, or 0 for a single one. */ apart: number;
  /** How often it winds on its way. */ turns: number;
};
const arc = (side: 1 | -1): Way => ({
    one: [side * 0.98, 0.3, 1.75],
    two: [side * 1.0, -0.22, 1.15],
    wide: 0.1,
    apart: 0,
    turns: 0.5,
  }),
  spiral = (side: 1 | -1): Way => ({
    one: [side * 0.92, 0.3, 1.8],
    two: [side * 0.96, -0.16, 1.35],
    wide: 0.045,
    apart: 0.1,
    turns: 1.5,
  }),
  /** Two thin strands, for the 568 jobs. So few lights would look lost in anything wider. */
  thread = (side: 1 | -1): Way => ({ ...spiral(side), wide: 0.012, apart: 0.045, turns: 2 }),
  over = (side: 1 | -1): Way => ({
    one: [side * -0.55, 0.36, 1.9],
    two: [side * 0.98, 0.24, 1.35],
    wide: 0.085,
    apart: 0,
    turns: 0.35,
  }),
  low = (side: 1 | -1): Way => ({
    one: [side * 1.05, 0.16, 1.5],
    two: [side * 0.8, -0.44, 1.0],
    wide: 0.1,
    apart: 0,
    turns: 0.3,
  });
/** One for each trip, from the molecule to the name. The seconds of our check are few, so their arc is slim. No two in a row are alike, and each stays away from the words that are coming. */
export const WAYS: Way[] = [
  arc(1),
  spiral(1),
  low(1),
  thread(-1),
  { ...arc(1), wide: 0.045 },
  over(1),
  spiral(1),
  arc(-1),
];
/** The numbers of a way for the graphics chip, as places in the room in front of the camera. `half`: half the window's width in window heights. */
export function numbers(w: Way, half: number): [one: number[], two: number[], more: number[]] {
  const at = ([x, y, z]: Way['one']) => [(x * half * z) / DEEP, (y * z) / DEEP, z],
    // In a narrow window the streams are narrower too.
    small = Math.min(1, 0.35 + half * 0.8);
  return [at(w.one), at(w.two), [w.wide * small, w.apart * small, w.turns * Math.PI * 2]];
}
