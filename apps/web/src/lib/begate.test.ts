import { expect, test } from 'vitest';
import { dots, maySkip, round, why, type Seen } from './begate';
test('a round has four repeats, and they are only what had passed on the same files', () => {
  for (let k = 0; k < 50; k++) {
    const seen: Seen[] = [],
      skip: boolean[] = [];
    for (const t of round()) {
      skip.push(maySkip(seen, t));
      if (!skip.at(-1)) seen.push(t);
    }
    expect(skip.map(Number).join('')).toBe('001000100011');
    expect(new Set(seen.map((s) => s.files)).size).toBe(5);
  }
});
test('a fail is no reason to skip, and it says so', () => {
  const t = { files: 'abc123', passes: true };
  expect(why([], t)).toContain('Nobody');
  expect(why([{ files: 'abc123', passes: false }], t)).toContain('Only a pass counts');
  expect(why([{ files: 'abc123', passes: true }], t)).toContain('already passed');
});
test('the picture of a code looks the same from both sides, and no two in a round are alike', () => {
  for (let k = 0; k < 200; k++) {
    const all = round(),
      looks = new Set(all.map((t) => dots(t.files).join()));
    expect(looks.size).toBe(5);
    for (const t of all) {
      const d = dots(t.files);
      expect(d.filter(Boolean).length).toBeGreaterThan(7);
      for (let y = 0; y < 5; y++) expect(d[y * 5]).toBe(d[y * 5 + 4]);
    }
  }
});
