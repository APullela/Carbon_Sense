import { expect, test } from 'vitest';
import others from '@data/others.json';
test('the words on the Repeats page fit what we found: one project has the tool, with skipping switched off', () => {
  expect(others.gone).toBe(0);
  expect(others.hits).toHaveLength(1);
  expect(others.hits[0]!.skips).toBe(false);
});
