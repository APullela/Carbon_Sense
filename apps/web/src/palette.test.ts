import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
/** The site has green, brick and yellow on paper and ink. No other color may slip in. */
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? files(join(dir, f.name))
      : /\.(tsx?|css|svg)$/.test(f.name) && !f.name.includes('.test.')
        ? [join(dir, f.name)]
        : [],
  );
function family(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number],
    hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    d = hi - lo;
  if (d < 20) return 'neutral';
  const h = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return h >= 140 && h <= 165
    ? 'green'
    : h >= 10 && h <= 21
      ? 'brick'
      : h >= 40 && h <= 50
        ? 'yellow'
        : `hue ${Math.round(h)}`;
}
test('every color is green, brick, yellow, paper or ink', () => {
  const odd: string[] = [];
  for (const f of files(import.meta.dirname))
    for (const [hex] of readFileSync(f, 'utf8').matchAll(/#[0-9a-f]{6}\b/gi)) {
      const k = family(hex);
      if (k.startsWith('hue')) odd.push(`${f.split('/src/').pop()} ${hex} ${k}`);
    }
  expect(odd).toEqual([]);
});
