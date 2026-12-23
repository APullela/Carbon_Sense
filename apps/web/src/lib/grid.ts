import { bestWindow, cabins, clock, day, type Cabin, type Grid } from '@cs/grid';
import saved from '@data/last-good.json';
import { cell } from './env';
export type GridState = { grid: Grid; fresh: boolean };
export const LAST_GOOD = saved as unknown as Grid;
export const gridCell = cell<GridState>({ grid: LAST_GOOD, fresh: false });
/** The cabin people picked. -1 means nobody has, so the cleanest one speaks. */
export const pickedCell = cell(-1);
export const giveCell = cell(0);
/** The one label that goes beside every grid number (SPEC 10.4). */
export const labelOf = (s: GridState) =>
  !s.fresh
    ? `From ${day(s.grid.madeAt)}`
    : s.grid.now.label === 'as-of'
      ? `As of ${clock(s.grid.now.at)}`
      : s.grid.now.label === 'sample'
        ? 'Sample'
        : 'Estimate';
export const aheadLabel = (s: GridState) =>
  !s.fresh ? `From ${day(s.grid.madeAt)}` : s.grid.now.label === 'as-of' ? 'Forecast' : 'Estimate';
export const speak = (c: Cabin) =>
  `${clock(c.at)} to ${clock(c.to)}: ${Math.round(c.grams)} g per kWh${c.best ? ', the cleanest three hours' : c.tier === 'clean' ? ', one of the cleaner stretches' : c.tier === 'dirty' ? ', one of the dirtier stretches' : ''}.`;
export const pickedCabin = (g: Grid, i: number) => {
  const c = cabins(g.next24);
  return c[i] ?? c.find((x) => x.best)!;
};
/** One or two plain sentences about this hour. The team's number for now and its forecast come from two places, and often disagree. */
export function aboutNow(g: Grid) {
  const v = g.next24.map((h) => h.grams),
    first = v[0]!,
    lo = Math.min(...v),
    hi = Math.max(...v),
    at = (first - lo) / (hi - lo || 1),
    apart = Math.abs(first - g.now.grams) / g.now.grams > 0.03;
  const day =
    (hi - lo) / lo < 0.1
      ? `The 24 hours ahead are nearly level, from ${Math.round(lo)} to ${Math.round(hi)}.`
      : `That’s ${at < 0.34 ? 'low' : at < 0.67 ? 'in the middle' : 'high'} next to the 24 hours ahead, which go from ${Math.round(lo)} to ${Math.round(hi)}.`;
  return apart
    ? `Our forecast says ${Math.round(first)} for the same hour. Both are estimates, and they don’t agree yet. ${day}`
    : day;
}
/** 0 is as clean as the cleanest hour ahead, 1 as dirty as the dirtiest. */
export function skyLevel(g: Grid) {
  const v = g.next24.map((h) => h.grams),
    lo = Math.min(...v, g.now.grams),
    hi = Math.max(...v, g.now.grams);
  return hi > lo ? (g.now.grams - lo) / (hi - lo) : 0.5;
}
let asked = false;
export function refresh() {
  if (asked) return;
  asked = true;
  fetch('/api/grid', { signal: AbortSignal.timeout(75_000) })
    .then((r) => (r.ok ? r.json() : null))
    .then((r: { grid: Grid; fresh: boolean } | null) => {
      if (r?.grid?.next24?.length === 24 && r.fresh) gridCell.set({ grid: r.grid, fresh: true });
    })
    .catch(() => {
      /* the last good copy stays, with its date */
    });
}
export { bestWindow };
