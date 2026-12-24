import { expect, test } from 'vitest';
import others from '@data/others.json';
import places from '@data/places.json';
test('the words on the Repeats page fit what we found: one project has the tool, with skipping switched off', () => {
  expect(others.gone).toBe(0);
  expect(others.hits).toHaveLength(1);
  expect(others.hits[0]!.skips).toBe(false);
});
test('the gate was put into real files without breaking one, or the Repeats page may not say so', () => {
  expect(places.bad).toBe(0);
  expect(places.gates).toBeGreaterThan(500);
  expect(places.lint.news).toBe(0);
});
