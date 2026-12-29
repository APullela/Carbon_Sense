import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { plain } from './kept';

test('a saved line is told in plain words', () => {
  expect(plain('cs-past:a/b', '[{"on":"2026-12-28"},{"on":"2026-12-29"}]')).toMatchObject({
    what: 'Your looks at a/b',
    more: '2 days',
  });
  expect(plain('cs-club:ABCDEF', '{"key":"x"}')?.once).toBe(true);
  // The key of a club never stands on the page.
  expect(JSON.stringify(plain('cs-club:ABCDEF', '{"key":"hush"}'))).not.toContain('hush');
  expect(plain('cs-club', 'ABCDEF')?.more).toBe('ABCDEF');
});
test('what is empty or not ours isn’t listed', () => {
  expect(plain('cs-last', '')).toBeNull();
  expect(plain('cs-home', '{}')).toBeNull();
  expect(plain('theme', 'dark')).toBeNull();
});
test('everything our code saves has words of its own', () => {
  const src = join(__dirname, '..'),
    code = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !/(^|\/)(lab|server)\/|\.test\./.test(f) && !f.endsWith('lib/kept.ts'))
      .map((f) => readFileSync(join(src, f), 'utf8'))
      .filter((t) => t.includes('store.'))
      .join('\n'),
    keys = new Set([...code.matchAll(/['`](cs-[a-z]+)(?=['`:])/g)].map((m) => m[1]!));
  keys.delete('cs-token');
  expect(keys.size).toBeGreaterThan(8);
  for (const k of keys) expect(plain(k, 'x')?.what, k).not.toMatch(/older version/);
});
