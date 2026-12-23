import { bestWindow, clock, hourOf, ZONE, type Grid } from '@cs/grid';
/** "8am", "8:30 pm", "20:00", "noon". Gives minutes after midnight. */
export function parseTime(s: string): number | null {
  const t = s.trim().toLowerCase();
  if (t === 'noon') return 720;
  if (t === 'midnight') return 0;
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (min > 59) return null;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3] === 'pm' ? 12 : 0);
  } else if (h > 23 || m[2] === undefined) return null;
  return h * 60 + min;
}
/** "3h", "90m", "1h30m", "2.5h". Gives hours. */
export function parseLength(s: string): number | null {
  const m = /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m(?:in)?)?$/.exec(s.trim().toLowerCase().replace(/\s/g, ''));
  if (!m || (!m[1] && !m[2])) return null;
  const h = Number(m[1] ?? 0) + Number(m[2] ?? 0) / 60;
  return h > 0 ? h : null;
}
const MIN = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, minute: '2-digit' });
/** The next moment the clock in Virginia shows this time. It walks real minutes, so it's right on days with 23 or 25 hours. */
export function nextTime(now: Date, minutes: number) {
  let t = Math.floor(now.getTime() / 60e3) * 60e3 + 60e3;
  for (let i = 0; i < 26 * 60; i++, t += 60e3) {
    const d = new Date(t);
    if (Number(MIN.format(d)) === minutes % 60 && hourOf(d) === Math.floor(minutes / 60)) return d;
  }
  return new Date(t);
}
export type Plan = {
  start: Date;
  end: Date;
  now: number;
  then: number;
  percent: number;
  why: 'wait' | 'now-is-fine' | 'too-tight' | 'no-forecast';
};
/** When to start. The first hour of the forecast is the one we're in, so choosing it means starting right away. */
export function plan(grid: Grid | null, now: Date, length: number, by: Date | null): Plan {
  const go = (why: Plan['why'], a = 0, b = 0): Plan => ({
      start: now,
      end: new Date(now.getTime() + length * 3600e3),
      now: a,
      then: b || a,
      percent: 0,
      why,
    }),
    h = (grid?.next24 ?? []).filter((x) => new Date(x.at).getTime() + 3600e3 > now.getTime());
  if (h.length < 2 || length > h.length) return go('no-forecast');
  const first = new Date(h[0]!.at).getTime(),
    left = by ? (by.getTime() - first) / 3600e3 : h.length;
  if (by && now.getTime() + length * 3600e3 > by.getTime()) return go('too-tight');
  const b = bestWindow(
    h.map((x) => x.grams),
    length,
    left,
  );
  if (!b) return go('too-tight');
  if (b.start === 0 || b.cleanerBy < 5) return go('now-is-fine', b.now, b.now);
  const start = new Date(h[b.start]!.at);
  return {
    start,
    end: new Date(start.getTime() + length * 3600e3),
    now: b.now,
    then: b.average,
    percent: b.cleanerBy,
    why: 'wait',
  };
}
export function say(p: Plan, by: Date | null) {
  if (p.why === 'wait')
    return `Start at ${clock(p.start)}. That’s about ${Math.round(p.percent)}% cleaner than starting now: ${Math.round(p.then)} g per kWh instead of ${Math.round(p.now)} (Estimate).`;
  return {
    'now-is-fine': 'Now is about as good as any time. Starting.',
    'too-tight': `There is no time to wait${by ? ` before ${clock(by)}` : ''}. Starting now.`,
    'no-forecast': 'We couldn’t get a forecast for that long, so we’re not guessing. Starting now.',
  }[p.why];
}
