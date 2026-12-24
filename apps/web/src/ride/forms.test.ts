import { expect, test } from 'vitest';
import { bonds, buckyball } from './forms';
test('the buckyball is the real one: 60 atoms, 90 bonds, three for each atom', () => {
  const a = buckyball(),
    b = bonds(a);
  expect(a).toHaveLength(60);
  expect(b).toHaveLength(90);
  for (const x of a) expect(b.filter((p) => p.includes(x))).toHaveLength(3);
});
