import { bestWindow, clock, day, type Grid, type Hour } from '@cs/grid';
import saved from '@data/last-good.json';
import { cell } from './env';
/** `asking`: the first answer isn't here yet, so nobody knows if our old copy is all we have. */
export type GridState = { grid: Grid; fresh: boolean; asking?: boolean };
export const LAST_GOOD = saved as unknown as Grid;
export const gridCell = cell<GridState>({ grid: LAST_GOOD, fresh: false, asking: true });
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
/**
 * The one number the site shows for this hour, with its label. The API has two: its forecast, and a second model for now, which was 74
 * grams away on December 24. Every choice here compares hours, so they all come from the forecast. A real reading would come first.
 */
export const nowOf = (s: GridState) => {
  const real = s.grid.now.label === 'as-of',
    grams = real ? s.grid.now.grams : s.grid.next24[0]!.grams;
  return {
    grams,
    label: real ? labelOf(s) : aheadLabel(s),
    /** The number we don't use, if it says something else. */
    other: !real && Math.round(s.grid.now.grams) !== Math.round(grams) ? s.grid.now.grams : null,
  };
};
const HOUR = 3600e3;
/** How long ago the hour began that the page calls "now". */
const age = (s: GridState) => Date.now() - new Date(s.grid.next24[0]!.at).getTime();
let asked = false,
  last = 0,
  watching = false;
/** A page can stay open all afternoon. When a new hour has begun it asks again, and after no answer it tries every ten minutes. */
function watch() {
  if (watching) return;
  watching = true;
  const look = () => {
    const s = gridCell.get();
    if (document.hidden || (s.fresh && age(s) < HOUR + 30_000) || Date.now() - last < 600_000) return;
    asked = false;
    tries = 0;
    refresh();
  };
  setInterval(look, 60_000);
  document.addEventListener('visibilitychange', look);
}
export function refresh() {
  watch();
  if (asked) return;
  if (gridCell.get().asking) setTimeout(settle, 8000);
  asked = true;
  last = Date.now();
  const w = globalThis as { early?: Promise<Response> },
    early = w.early;
  w.early = undefined;
  // On two pages the question left before this code was here. It has no end of its own, so it gets the same one.
  (early
    ? Promise.race([early, new Promise<never>((_, no) => setTimeout(() => no(new Error('No answer')), 75_000))])
    : fetch('/api/grid', { signal: AbortSignal.timeout(75_000) })
  )
    .then((r) => (r.ok ? r.json() : null))
    .then((r: { grid: Grid; fresh: boolean } | null) => {
      if (r?.grid?.next24?.length === 24 && r.fresh) {
        gridCell.set({ grid: r.grid, fresh: true });
        // Three days that are already on the page move along with it.
        if (laterCell.get().is === 'here') void later().catch(() => {});
      } else again();
    })
    .catch(again);
}
/** From here on, what's on the page is the best we have. */
function settle() {
  const s = gridCell.get();
  if (s.asking) gridCell.set({ ...s, asking: false });
}
/** The API sleeps when nobody asks. Until it answers, the last good copy stays, with its date. */
let tries = 0;
function again() {
  settle();
  // Numbers from a few hours ago aren't "now" any more, so they get their date.
  const s = gridCell.get();
  if (s.fresh && age(s) > 2 * HOUR) gridCell.set({ ...s, fresh: false });
  if (++tries > 3) return;
  setTimeout(() => {
    asked = false;
    refresh();
  }, 9000 * tries);
}
/** Numbers more than a day old say nothing about today, so then we give no advice. */
export const tooOld = (s: GridState) => !s.fresh && Date.now() - new Date(s.grid.madeAt).getTime() > 24 * HOUR;
export const OLD = 'We only have old grid numbers right now, so we can’t say when to start today.';
/** What stands in the place of the advice while there is none. */
export const noAdvice = (s: GridState) => (s.asking ? 'Reading the forecast.' : tooOld(s) ? OLD : null);
/** One rule for the whole site: under 5% cleaner isn't worth waiting for, because the forecast itself is less sure than that. */
export const WORTH = 5;
/** Every hour is within that of the first one. A day that gets dirtier later isn't flat, even when now is its best hour. */
export const isFlat = (grams: number[]) => grams.every((g) => Math.abs(g / grams[0]! - 1) * 100 < WORTH);
/** Three days ahead. Only asked for when somebody wants it. */
export type LaterState = { is: 'off' | 'asking' | 'gone' } | { is: 'here'; hours: Hour[]; label: string };
export const laterCell = cell<LaterState>({ is: 'off' });
const later = () =>
  fetch('/api/grid/later', { signal: AbortSignal.timeout(75_000) })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((r: { hours: Hour[]; label: string }) => {
      if (r.hours?.length !== 72) throw new Error('Not three days');
      laterCell.set({ is: 'here', hours: r.hours, label: r.label === 'sample' ? 'Sample' : 'Estimate' });
    });
export function askLater() {
  const { is } = laterCell.get();
  if (is === 'asking' || is === 'here') return;
  laterCell.set({ is: 'asking' });
  later().catch(() => laterCell.set({ is: 'gone' }));
}
/** The first day keeps the numbers the wheel shows. The longer forecast is asked at another moment, and differs a little. */
export function threeDays(s: GridState, later: Hour[]) {
  if (!s.fresh) return later;
  const same = new Map(s.grid.next24.map((h) => [h.at, h]));
  return later.map((h) => same.get(h.at) ?? h);
}
export { bestWindow };
