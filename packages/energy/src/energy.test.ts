import { describe, expect, it } from 'vitest';
import { ledHours, miles, twoDigits } from './index.ts';
describe('comparisons', () => {
  it('LED hours for 219 kWh', () => expect(Math.round(ledHours(219))).toBe(24333));
  it('a dishwasher load is a quarter mile', () => expect(miles(95)).toBeCloseTo(0.24, 2));
  it('two digits', () => expect(twoDigits(1.2374)).toBe(1.2));
});
