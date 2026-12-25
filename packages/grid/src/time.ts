export const ZONE = 'America/New_York';
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: ZONE, ...o });
const HOUR = f({ hour: 'numeric' }),
  FULL = f({ hour: 'numeric', minute: '2-digit' }),
  DAY = f({ month: 'short', day: 'numeric' }),
  H24 = f({ hour: 'numeric', hourCycle: 'h23' }),
  WEEK = f({ weekday: 'long' });
const clean = (s: string) => s.replace(/\u202f/g, ' ');
/** "9 PM", or "9:30 PM" when it isn't on the hour. */
export function clock(at: string | Date) {
  const d = new Date(at);
  return clean(d.getUTCMinutes() ? FULL.format(d) : HOUR.format(d));
}
export const day = (at: string | Date) => DAY.format(new Date(at));
export const weekday = (at: string | Date) => WEEK.format(new Date(at));
export const hourOf = (at: string | Date) => Number(H24.format(new Date(at)));
/** How many hours from `from` until the clock in Virginia next says `hour`. Right on days with 23 or 25 hours, because it walks real hours. */
export function hoursUntil(from: string | Date, hour: number, max = 72): number {
  const t0 = new Date(from).getTime();
  for (let i = 1; i <= max; i++) if (hourOf(new Date(t0 + i * 3600e3)) === hour) return i;
  return max;
}
const PARTS = f({
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});
/** How many minutes the clock in Virginia is ahead of a clock that is `offset` minutes behind UTC, as `getTimezoneOffset` gives it. */
export function virginiaAhead(at: Date, offset: number) {
  const p = Object.fromEntries(PARTS.formatToParts(at).map((x) => [x.type, Number(x.value)])),
    there = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!);
  return Math.round((there - Math.floor(at.getTime() / 60e3) * 60e3) / 60e3) + offset;
}
