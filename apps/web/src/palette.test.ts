import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
/**
 * The site has cool grays, orange for repeats and green for what is saved or clean. No other color may slip in. The one exception is the main
 * button: the owner asked for all colors there (December 28, 2026). They come from the laboratory's folder, and from one line in `Main.tsx`.
 */
const LAB = join(import.meta.dirname, 'lab'),
  ASKED = 'components/Main.tsx #f09000 hue 36';
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? join(dir, f.name) === LAB
        ? []
        : files(join(dir, f.name))
      : /\.(tsx?|css|svg)$/.test(f.name) && !f.name.includes('.test.')
        ? [join(dir, f.name)]
        : [],
  );
function family(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number],
    hi = Math.max(r, g, b),
    d = hi - Math.min(r, g, b);
  if (d < 20) return 'gray';
  const h = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (h >= 10 && h <= 24) return 'orange';
  if (h >= 155 && h <= 172) return 'green';
  // Blue-gray, never a loud blue.
  if (h >= 185 && h <= 210 && d <= 50) return 'gray';
  return `hue ${Math.round(h)}`;
}
test('every color is gray, orange or green', () => {
  const odd: string[] = [];
  for (const f of files(import.meta.dirname))
    for (const [hex] of readFileSync(f, 'utf8').matchAll(/#[0-9a-f]{6}\b/gi)) {
      const k = family(hex);
      if (k.startsWith('hue')) odd.push(`${f.split('/src/').pop()} ${hex} ${k}`);
    }
  expect(odd).toEqual([ASKED]);
});
