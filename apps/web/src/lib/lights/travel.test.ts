import { expect, it } from 'vitest';
import { TALL } from './bend';
import { heights, PACE, tripOf } from './travel';
for (const finger of [false, true])
  it(`scrolling and travelling are each other's opposite, with a ${finger ? 'finger' : 'mouse'}`, () => {
    const trip = tripOf(finger);
    for (const y of [0, 1, 733.4, 9210]) {
      expect(trip.scroll(trip.travel(y))).toBeCloseTo(y, 6);
      expect(trip.travel(trip.scroll(y))).toBeCloseTo(y, 6);
    }
    // A step on the page is a longer way, because the page is longer than it is laid out.
    expect(trip.travel(100) * TALL).toBeCloseTo(100 * (finger ? PACE.finger : PACE.mouse), 6);
  });
it('it is about a third slower with a mouse, and a bit slower with a finger', () => {
  expect(PACE.mouse).toBeCloseTo(0.65, 2);
  expect(PACE.finger).toBeCloseTo(0.85, 2);
});
it('every section begins where the travel gets to it, and the page ends where the trip ends', () => {
  for (const [H, finger] of [
    [900, false],
    [390, true],
  ] as const) {
    const trip = tripOf(finger),
      rooms = [1010, 844.5, 1300, 700, 90],
      all = heights(rooms, H, trip),
      sum = (a: number[]) => a.reduce((p, q) => p + q, 0);
    expect(trip.travel(sum(all) - H)).toBeCloseTo(sum(rooms) - H, 6);
    for (let i = 0; i < rooms.length; i++) {
      expect(all[i]).toBeGreaterThan(0);
      const at = trip.scroll(sum(rooms.slice(0, i)));
      if (at < sum(all) - rooms.length) expect(sum(all.slice(0, i))).toBeCloseTo(at, 6);
    }
  }
});
