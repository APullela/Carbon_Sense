import type { Found } from '@cs/repeats';
export type Hour = { runs: number; repeats: number };
export type Row = { name: string; long: string; runs: number; hours: Hour[] };
const DAY = 86_400_000,
  /** Up to this many days, each one gets its own row. */ DATES = 10,
  say = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', o),
  date = say({ month: 'short', day: 'numeric' }),
  wide = say({ weekday: 'long', month: 'long', day: 'numeric' }),
  week = say({ weekday: 'short' }),
  weekLong = say({ weekday: 'long' });
const row = (name: string, long: string): Row => ({
  name,
  long,
  runs: 0,
  hours: Array.from({ length: 24 }, () => ({ runs: 0, repeats: 0 })),
});
/**
 * At which hours a project's checks ran, on the clock of whoever looks. A few days stand there as themselves. A longer time is put together
 * by weekday, Monday first.
 */
export function when(f: Pick<Found, 'checks' | 'repeats'>) {
  const again = new Set(f.repeats.map((r) => r.run.id)),
    times = f.checks.map((r) => new Date(r.at)).filter((t) => !Number.isNaN(+t));
  if (!times.length) return null;
  const first = new Date(Math.min(...times.map(Number))),
    last = new Date(Math.max(...times.map(Number))),
    // Noon, so an hour more or less in spring and autumn changes nothing.
    noon = (t: Date) => +new Date(t.getFullYear(), t.getMonth(), t.getDate(), 12),
    days = Math.round((noon(last) - noon(first)) / DAY) + 1,
    dates = days <= DATES,
    rows = Array.from({ length: dates ? days : 7 }, (_, i) => {
      // January 1, 2024 was a Monday.
      const t = dates ? new Date(noon(first) + i * DAY) : new Date(2024, 0, 1 + i, 12);
      return dates ? row(date.format(t), wide.format(t)) : row(week.format(t), `${weekLong.format(t)}s`);
    });
  let most = 0,
    at = [0, 0] as [number, number];
  for (const r of f.checks) {
    const t = new Date(r.at);
    if (Number.isNaN(+t)) continue;
    const y = dates ? Math.round((noon(t) - noon(first)) / DAY) : (t.getDay() + 6) % 7,
      x = t.getHours(),
      one = rows[y]!.hours[x]!;
    rows[y]!.runs++;
    one.runs++;
    if (again.has(r.id)) one.repeats++;
    if (one.runs > most) [most, at] = [one.runs, [y, x]];
  }
  return { rows, dates, days, most, at };
}
const clock = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
/** "2 PM to 3 PM". */
export const hourWords = (h: number) => `${clock(h)} to ${clock(h + 1)}`;
