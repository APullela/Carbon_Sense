import { expect, it } from 'vitest';
import { STOPS } from '@/content/stops';
import glyphs from './glyphs.json';
// One missing letter once shut the whole 3D view down.
it('has a 3D letter for every title', () => {
  const have = Object.keys(glyphs.glyphs);
  for (const s of STOPS) for (const c of s.word.replace(/\s/g, '')) expect(have, `${c} in ${s.word}`).toContain(c);
});
