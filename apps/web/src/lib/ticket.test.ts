import { expect, test } from 'vitest';
import { energy, kwhWords, pct, type Shown } from './ticket';
const proof = (how: Shown['how'], before: number, after: number) => {
  const flat = (v: number) => ({ low: v, middle: v, high: v, unit: 'joules' as const });
  return { how, before: flat(before), after: flat(after), percent: { ...flat(1), unit: 'percent' as const } } as Shown;
};
const both = (p: Shown) => [energy(p.before.middle, p), energy(p.after.middle, p)];
test('before and after share a unit people can read, and look the same only when they are', () => {
  expect(both(proof('measured', 1e-5, 7e-6))).toEqual(['10 microjoules', '7.0 microjoules']);
  expect(both(proof('measured', 0.004, 0.0028))).toEqual(['4.0 millijoules', '2.8 millijoules']);
  expect(both(proof('measured', 20000, 19880))).toEqual(['20,000 joules', '19,900 joules']);
  expect(both(proof('measured', 0.012, 0.0119))).toEqual(['12.0 millijoules', '11.9 millijoules']);
  expect(both(proof('measured', 3e5, 3e4))).toEqual(['0.083 kWh', '0.0083 kWh']);
  expect(both(proof('estimated', 0.004, 0.0004))).toEqual([
    '4.0 processor milliseconds',
    '0.40 processor milliseconds',
  ]);
  expect(both(proof('estimated', 3, 2.1))).toEqual(['3.0 processor seconds', '2.1 processor seconds']);
});
test('a tiny saving is never written like 1.3e-10', () => {
  expect(kwhWords(1e-13, 3e-13)).toBe('less than 0.01 Wh');
  expect(kwhWords(1e-5, 2e-5)).toBe('0.01 to 0.02 Wh');
  expect(kwhWords(0.2, 0.4)).toBe('0.2 to 0.4 kWh');
});
test('a fix that saves almost everything doesn’t say it saves everything', () => {
  expect(pct({ low: 99.71, high: 99.98 })).toBe('99.7% to 99.9%');
  expect(pct({ low: 99.2, high: 99.8 })).toBe('99% to 99.8%');
  expect(pct({ low: 74.2, high: 74.4 })).toBe('74%');
});
