import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Grid } from '@cs/grid';
const HOUR = 3600e3,
  START = new Date('2026-12-24T16:10:00Z').getTime();
let up = true,
  asked = 0;
/** What our server would say at this moment: 24 hours, and the first one is now. */
const now = (g: Grid): Grid => {
  const h = Math.floor(Date.now() / HOUR) * HOUR;
  return {
    ...g,
    madeAt: new Date().toISOString(),
    next24: g.next24.map((x, i) => ({ ...x, at: new Date(h + i * HOUR).toISOString() })),
  };
};
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: START });
  vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
  up = true;
  asked = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const open = async () => {
  const m = await import('./grid');
  vi.stubGlobal('fetch', async () => {
    asked++;
    if (!up) throw new Error('offline');
    return Response.json({ grid: now(m.LAST_GOOD), fresh: true });
  });
  m.refresh();
  await vi.advanceTimersByTimeAsync(1000);
  return { m, first: () => new Date(m.gridCell.get().grid.next24[0]!.at).getTime() };
};
test('a page that stays open asks again when a new hour begins, and not before', async () => {
  const { first } = await open();
  expect(asked).toBe(1);
  await vi.advanceTimersByTimeAsync(45 * 60e3);
  expect(asked).toBe(1);
  await vi.advanceTimersByTimeAsync(2 * HOUR);
  expect(asked).toBe(3);
  expect(Date.now() - first()).toBeLessThan(HOUR + 120e3);
});
test('without an answer it stops calling old numbers fresh, and recovers by itself', async () => {
  const { m } = await open();
  up = false;
  await vi.advanceTimersByTimeAsync(3 * HOUR);
  expect(m.gridCell.get().fresh).toBe(false);
  expect(m.aheadLabel(m.gridCell.get())).toBe('From Dec 24');
  expect(asked).toBeLessThan(80);
  up = true;
  await vi.advanceTimersByTimeAsync(11 * 60e3);
  expect(m.gridCell.get().fresh).toBe(true);
});
test('there is one number for this hour, the first hour of the forecast, until the API has a real reading', async () => {
  const { nowOf, LAST_GOOD: g } = await import('./grid'),
    s = { grid: { ...g, now: { ...g.now, grams: 320, label: 'estimate' as const } }, fresh: true };
  s.grid.next24 = g.next24.map((h, i) => (i ? h : { ...h, grams: 394 }));
  expect(nowOf(s)).toEqual({ grams: 394, label: 'Estimate', other: 320 });
  const real = { ...s, grid: { ...s.grid, now: { ...s.grid.now, label: 'as-of' as const } } };
  expect(nowOf(real)).toMatchObject({ grams: 320, other: null });
  expect(nowOf(real).label).toMatch(/^As of /);
});
