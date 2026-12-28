import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MOTION } from './motion';
it('the styles take their times from the same small set', () => {
  const read = (f: string) => readFileSync(new URL(`../../app/${f}.css`, import.meta.url), 'utf8'),
    all = ['globals', 'buttons', 'lights'].map(read).join('\n');
  for (const [name, s] of Object.entries(MOTION.css)) expect(all).toContain(`--${name}: ${s}s;`);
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
