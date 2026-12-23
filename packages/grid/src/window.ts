/** Average grams while a job runs, if it starts at the beginning of hour `start` and lasts `length` hours (parts of an hour count). */
export function averageFrom(hours: readonly number[], start: number, length: number): number {
  let left = length,
    sum = 0,
    i = start;
  while (left > 1e-9) {
    const v = hours[i];
    if (v === undefined) throw new RangeError('The job runs past the end of the forecast');
    const part = Math.min(1, left);
    sum += v * part;
    left -= part;
    i++;
  }
  return sum / length;
}
export type Best = { start: number; length: number; average: number; now: number; cleanerBy: number; tight: boolean };
/** Tries every start. `by` is how many hours from now the job must be finished. The earliest of equal answers wins. */
export function bestWindow(hours: readonly number[], length: number, by = hours.length): Best | null {
  if (!(length > 0) || length > hours.length) return null;
  const last = Math.min(by, hours.length) - length;
  if (last < -1e-9) return null;
  const now = averageFrom(hours, 0, length);
  let start = 0,
    average = now;
  for (let s = 1; s <= last + 1e-9; s++) {
    const a = averageFrom(hours, s, length);
    if (a < average - 1e-9) {
      average = a;
      start = s;
    }
  }
  return { start, length, average, now, cleanerBy: ((now - average) / now) * 100, tight: last < 1 };
}
export type Tier = 'clean' | 'middle' | 'dirty';
export type Cabin = { i: number; at: string; to: string; grams: number; tier: Tier; best: boolean };
/** Eight cabins of three hours each: the three cleanest, two in the middle, the three dirtiest. */
export function cabins(hours: readonly { at: string; grams: number }[]): Cabin[] {
  const list = Array.from({ length: 8 }, (_, i) => {
    const part = hours.slice(i * 3, i * 3 + 3),
      end = new Date(new Date(part[2]!.at).getTime() + 3600e3).toISOString();
    return {
      i,
      at: part[0]!.at,
      to: end,
      grams: part.reduce((s, h) => s + h.grams, 0) / 3,
      tier: 'middle' as Tier,
      best: false,
    };
  });
  [...list]
    .sort((a, b) => a.grams - b.grams || a.i - b.i)
    .forEach((c, k) => {
      c.tier = k < 3 ? 'clean' : k < 5 ? 'middle' : 'dirty';
      c.best = k === 0;
    });
  return list;
}
/** Which third of the day's range an hour falls in. */
export function tierOf(g: number, low: number, high: number): Tier {
  const k = high > low ? (g - low) / (high - low) : 0.5;
  return k < 1 / 3 ? 'clean' : k < 2 / 3 ? 'middle' : 'dirty';
}
