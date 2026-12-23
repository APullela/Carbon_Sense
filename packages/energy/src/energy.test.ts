import { describe, expect, it } from 'vitest';
import { compare, trim, kwhPerYear, ledHours, miles, twoDigits } from './index.ts';
let s = 1;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
  noise = (k: number) => 1 + (rnd() + rnd() + rnd() - 1.5) * k;
describe('comparisons', () => {
  it('LED hours for 219 kWh', () => expect(Math.round(ledHours(219))).toBe(24333));
  it('a dishwasher load is a quarter mile', () => expect(miles(95)).toBeCloseTo(0.24, 2));
  it('two digits', () => expect(twoDigits(1.2374)).toBe(1.2));
  it('a joule an hour for a year', () => expect(kwhPerYear(3600, 1000)).toBeCloseTo(1));
});
describe('proof', () => {
  it('keeps the 3rd to the 10th of 12', () => expect(trim(12)).toBe(3));
  it('same code: no real difference at least 95 times in 100', () => {
    let ok = 0;
    for (let t = 0; t < 2000; t++) {
      const a = Array.from({ length: 12 }, () => 10 * noise(0.2)),
        b = Array.from({ length: 12 }, () => 10 * noise(0.2));
      if (compare(a, b).answer === 'no-difference') ok++;
    }
    expect(ok / 2000).toBeGreaterThanOrEqual(0.95);
  });
  it('finds a real saving', () => {
    const a = Array.from({ length: 12 }, () => 10 * noise(0.1)),
      b = a.map((v) => v * 0.6 * noise(0.1));
    expect(compare(a, b).answer).toBe('proved');
    expect(compare(b, a).answer).toBe('worse');
  });
  it('a tiny real saving is not proved', () => {
    const a = Array.from({ length: 12 }, () => 10),
      b = a.map((v) => v * 0.98);
    expect(compare(a, b).answer).toBe('no-difference');
  });
});
