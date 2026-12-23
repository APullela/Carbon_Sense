import { expect, test } from 'vitest';
import { sunHeight } from './sun';
const top = (day: string) =>
  Math.max(...Array.from({ length: 288 }, (_, i) => sunHeight(Date.parse(`${day}T00:00:00Z`) + i * 300e3)));
test('at noon the sun stands as high as geometry says', () => {
  // 90 degrees, less how far north Richmond is, plus or minus the tilt of the Earth.
  expect(top('2026-12-21')).toBeCloseTo(90 - 37.54 - 23.44, 0);
  expect(top('2026-06-21')).toBeCloseTo(90 - 37.54 + 23.44, 0);
});
test('day and night are about equal in March', () => {
  const up = Array.from({ length: 288 }, (_, i) => sunHeight(Date.parse('2027-03-20T00:00:00Z') + i * 300e3)).filter(
    (x) => x > 0,
  );
  expect(up.length / 12).toBeCloseTo(12, 0);
});
test('it is dark in Virginia at 9 PM and light at noon, in winter', () => {
  expect(sunHeight(Date.parse('2026-12-23T21:00:00-05:00'))).toBeLessThan(-10);
  expect(sunHeight(Date.parse('2026-12-23T12:00:00-05:00'))).toBeGreaterThan(20);
});
