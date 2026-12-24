import { expect, test } from 'vitest';
import { standing } from './shape';

const along = Array.from({ length: 220 }, (_, i) => i / 100 - 0.4);
for (const slim of [false, true])
  for (const word of [false, true])
    test(`${word ? 'a title' : 'a card'} gets up once and lies down once${slim ? ', on a phone' : ''}`, () => {
      const v = along.map((f) => standing(f, word, false, slim)),
        top = v.indexOf(1);
      expect(top).toBeGreaterThan(0);
      expect(v[0]).toBe(0);
      expect(v.at(-1)).toBe(0);
      const last = v.lastIndexOf(1);
      for (let i = 1; i < v.length; i++) {
        if (i <= top) expect(v[i]!).toBeGreaterThanOrEqual(v[i - 1]!);
        if (i > last) expect(v[i]!).toBeLessThanOrEqual(v[i - 1]!);
        // No step is big enough to see as a jump.
        expect(Math.abs(v[i]! - v[i - 1]!)).toBeLessThan(0.08);
      }
    });
test('while you read a stop, everything in it stands', () => {
  for (const f of [0.2, 0.4, 0.6, 0.8])
    for (const word of [false, true]) expect(standing(f, word, false, false)).toBe(1);
});
test('a title is down before a card is, so two titles never stand together', () => {
  expect(standing(1.17, true, false, false)).toBe(0);
  expect(standing(1.22, false, false, false)).toBe(0);
  expect(standing(1.22, false, true, false)).toBe(1);
});
