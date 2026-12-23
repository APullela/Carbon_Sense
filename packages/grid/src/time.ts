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
