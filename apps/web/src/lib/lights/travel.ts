import { TALL } from './bend';
/**
 * How far somebody travels along the first page when they scroll. The page is longer to scroll than it is to travel, so the trip is calm and nobody's
 * wheel is held back. Everything that asks where the page is goes through these two. Both count in pixels, and both start at 0.
 */
/** One pixel of scrolling moves the page so much of a pixel, with a mouse or trackpad and with a finger. */
export const PACE = { mouse: 0.65, finger: 0.85 };
export type Trip = {
  /** How far the page has moved when somebody has scrolled this far. */ travel: (scroll: number) => number;
  /** How far somebody has to scroll until the page has moved this far. */ scroll: (travel: number) => number;
};
/** The words on the page are longer than they are wide (`TALL`), so the same step along the page is a longer way. */
export function tripOf(finger: boolean): Trip {
  const pace = (finger ? PACE.finger : PACE.mouse) / TALL;
  return { travel: (y) => y * pace, scroll: (y) => y / pace };
}
/**
 * How high each section has to be in the browser, so that its beginning is scrolled to when the travel gets there, and the last pixel of scrolling is
 * the last pixel of the page. `rooms`: how high the sections really are, `H` the window.
 */
export function heights(rooms: number[], H: number, trip: Trip): number[] {
  const all = rooms.reduce((a, b) => a + b, 0),
    end = trip.scroll(Math.max(0, all - H)) + H;
  let top = 0;
  const from = rooms.map((h, i) => {
    const at = Math.min(trip.scroll(top), end - (rooms.length - i));
    top += h;
    return at;
  });
  return from.map((y, i) => (from[i + 1] ?? end) - y);
}
