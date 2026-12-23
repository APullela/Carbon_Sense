import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bestWindow, cabins, clock, gramsFromMix, hoursUntil, lbPerMwhToGrams, EPA_LB_PER_MWH } from './index.ts';
import { fromTeam, labelFor, toHours } from './team.ts';
const H = [
  312, 326, 341, 352, 349, 338, 322, 301, 276, 251, 243, 246, 258, 269, 281, 296, 318, 336, 330, 309, 291, 280, 284,
  298,
];
describe('best window', () => {
  it.each([
    [1, 10, 243.0, 312.0, 22.1],
    [2.5, 9, 246.8, 323.4, 23.7],
    [3, 9, 246.7, 326.3, 24.4],
    [8, 8, 265.0, 330.1, 19.7],
    [24, 0, 300.3, 300.3, 0],
  ])('%s hours', (len, start, avg, now, by) => {
    const b = bestWindow(H, len)!;
    expect(b.start).toBe(start);
    expect(b.average).toBeCloseTo(avg, 1);
    expect(b.now).toBeCloseTo(now, 1);
    expect(b.cleanerBy).toBeCloseTo(by, 1);
  });
  it('keeps to a deadline', () => {
    const b = bestWindow(H, 3, 8)!;
    expect(b.start + 3).toBeLessThanOrEqual(8);
    expect(b.start).toBe(5);
  });
  it('says so when it cannot fit', () => {
    expect(bestWindow(H, 5, 4)).toBeNull();
    expect(bestWindow(H, 25)).toBeNull();
    expect(bestWindow(H, 0)).toBeNull();
  });
  it('walks both clock-change days', () => {
    expect(hoursUntil('2027-03-14T05:00:00Z', 8)).toBe(7); // midnight to 8 AM, one hour short
    expect(hoursUntil('2027-11-07T04:00:00Z', 8)).toBe(9); // midnight to 8 AM, one hour long
    expect(hoursUntil('2026-12-23T17:00:00Z', 8)).toBe(20);
  });
});
describe('fuel to grams', () => {
  it('gives 316 for the known mix', () =>
    expect(Math.round(gramsFromMix({ gas: 42, nuclear: 33, coal: 12, solar: 6, wind: 3, hydro: 2, other: 2 }))).toBe(
      316,
    ));
  it('agrees with EPA on units', () => expect(Math.round(lbPerMwhToGrams(EPA_LB_PER_MWH))).toBe(270));
});
describe('team API', () => {
  const raw = JSON.parse(readFileSync(new URL('./status.fixture.json', import.meta.url), 'utf8'));
  it('reads a real answer', () => {
    const g = fromTeam(raw);
    expect(g.next24).toHaveLength(24);
    expect(g.now.label).toBe('estimate');
    expect(cabins(g.next24).filter((c) => c.tier === 'clean')).toHaveLength(3);
  });
  it('refuses silly numbers', () => {
    const bad = structuredClone(raw);
    bad.current_intensity.carbon_intensity_g_per_kwh = 740;
    expect(() => fromTeam(bad)).toThrow();
    const mix = structuredClone(raw);
    mix.generation_mix.coal = 60;
    expect(() => fromTeam(mix)).toThrow();
  });
  it('never calls an estimate a reading', () => {
    expect(labelFor({ source: 'x', is_real_time: false })).toBe('estimate');
    expect(labelFor({ source: 'synthetic', is_real_time: true })).toBe('sample');
    expect(labelFor({})).toBe('sample');
    expect(labelFor({ source: 'pjm', is_real_time: true })).toBe('as-of');
  });
  it('puts readings in clock hours', () =>
    expect(toHours(raw.forecast).every((h) => h.at.endsWith(':00:00.000Z'))).toBe(true));
  it('writes times plainly', () => expect(clock('2026-12-24T02:00:00Z')).toBe('9 PM'));
});
