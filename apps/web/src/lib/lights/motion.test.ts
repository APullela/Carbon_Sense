import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DEEP } from './bend';
import { MOTION, numbers, WAYS } from './motion';
it('no two trips in a row look alike, and none comes so near that a light fills the window', () => {
  // The molecule, the circles, 13 balls, the gate, two piles, the bars, the ring, the tree and the name: eight trips.
  expect(WAYS).toHaveLength(8);
  WAYS.forEach((w, i) => {
    if (i) expect(w).not.toEqual(WAYS[i - 1]);
    expect(Math.min(w.one[2], w.two[2])).toBeGreaterThanOrEqual(0.9);
  });
});
it('a way goes through the places in the window that its numbers name', () => {
  for (const half of [0.8, 0.23])
    for (const w of WAYS) {
      const [one] = numbers(w, half);
      expect((one![0]! * DEEP) / one![2]!).toBeCloseTo(w.one[0] * half, 6);
      expect((one![1]! * DEEP) / one![2]!).toBeCloseTo(w.one[1], 6);
    }
});
it('the last light leaves before the first one arrives', () => {
  expect(MOTION.leave).toBeLessThan(MOTION.arrive);
  expect(MOTION.join * 2).toBeLessThan(1);
});
it('the styles take their times from the same small set', () => {
  const read = (f: string) => readFileSync(new URL(`../../app/${f}.css`, import.meta.url), 'utf8'),
    all = ['globals', 'buttons', 'lights', 'ride'].map(read).join('\n');
  for (const [name, s] of Object.entries(MOTION.css)) expect(all).toContain(`--${name}: ${s}s;`);
  expect(MOTION.up).toBe(MOTION.css.calm);
  // Two are no movements of the page: holding a button down for so long, and a slow streak of light.
  const own = [...all.matchAll(/(?:transition|animation):([^;]*);/g)]
    // What comes after the time is a wait, and each one waits for something else.
    .flatMap(([, x]) => x!.split(/,(?![^(]*\))/))
    .filter((x) => !/var\(--(quick|calm|slow|tl|tr)\)/.test(x))
    .map((x) => x.match(/(?<![\w.-])[\d.]+m?s\b/)?.[0])
    .filter((x) => x && !['0s', '0.75s', '2.2s'].includes(x));
  expect(own).toEqual([]);
  expect(all.match(/cubic-bezier/g)).toHaveLength(1);
});
