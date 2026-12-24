import { expect, test } from 'vitest';
import { gone } from './gone';

test('knows a missing part from any other mistake, in the words of each browser', () => {
  const chunk = new Error('Failed to load chunk /_next/static/chunks/x.js from module 1');
  chunk.name = 'ChunkLoadError';
  expect(gone(chunk)).toBe(true);
  expect(gone(new TypeError('Failed to fetch dynamically imported module: https://x'))).toBe(true);
  expect(gone(new TypeError('error loading dynamically imported module: https://x'))).toBe(true);
  expect(gone(new TypeError('Importing a module script failed.'))).toBe(true);
  expect(gone(new Error('That file isn’t in the project any more. Pick another one.'))).toBe(false);
  expect(gone('nothing')).toBe(false);
});
