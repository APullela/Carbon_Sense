import { clamp } from './env';
const mix = (a: string, b: string, t: number) =>
    `#${[1, 3, 5]
      .map((i) => {
        const x = parseInt(a.slice(i, i + 2), 16),
          y = parseInt(b.slice(i, i + 2), 16);
        return Math.round(x + (y - x) * t)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')}`.toUpperCase(),
  CLEAN = '#7DB5FF',
  LEVEL = '#F2F8FF',
  DIRTY = '#EEFF00';
/**
 * The color of an hour: blue is clean, ember is dirty, paper is in between. The same grams always get the same color.
 * On a day when all hours are nearly alike, their colors are nearly alike too, so a small difference never looks like a big one.
 */
export function toneOf(g: number, lo: number, hi: number) {
  const far = clamp((hi - lo) / Math.max(1, lo) / 0.25, 0.6, 1),
    t = 0.5 + ((g - lo) / Math.max(1, hi - lo) - 0.5) * far;
  return t < 0.5 ? mix(CLEAN, LEVEL, t * 2) : mix(LEVEL, DIRTY, t * 2 - 1);
}
