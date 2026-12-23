import { z } from 'zod';
import { believable } from './factors.ts';
import type { Fuel, Grid, Hour, Label } from './types.ts';
const Point = z.object({
  timestamp: z.string(),
  carbon_intensity_g_per_kwh: z.number(),
  source: z.string().optional(),
  is_real_time: z.boolean().optional(),
});
export const GridStatus = z.object({
  region: z.string(),
  current_intensity: Point,
  forecast: z.array(Point).min(276),
  generation_mix: z.record(z.string(), z.number()),
});
export type GridStatus = z.infer<typeof GridStatus>;
export function labelFor(r: { source?: string; is_real_time?: boolean }): Label {
  if (!r.source || r.source === 'synthetic') return 'sample';
  if (r.source === 'forecast_model') return 'estimate';
  return r.is_real_time === true ? 'as-of' : 'estimate';
}
const FUEL: Record<string, Fuel> = {
  natural_gas: 'gas',
  nuclear: 'nuclear',
  coal: 'coal',
  solar: 'solar',
  wind: 'wind',
  hydro: 'hydro',
  other: 'other',
  biomass: 'biomass',
  oil: 'oil',
};
/** Five-minute readings, averaged into the clock hours they fall in, so "9 PM" really means 9 PM. */
export function toHours(points: { timestamp: string; carbon_intensity_g_per_kwh: number }[], count = 24): Hour[] {
  const by = new Map<number, number[]>();
  for (const p of points) {
    const t = Math.floor(new Date(p.timestamp).getTime() / 3600e3) * 3600e3;
    if (!Number.isFinite(t)) throw new Error('Bad time');
    (by.get(t) ?? by.set(t, []).get(t)!).push(p.carbon_intensity_g_per_kwh);
  }
  const hours = [...by]
    .sort((a, b) => a[0] - b[0])
    .slice(0, count)
    .map(([t, v]) => ({
      at: new Date(t).toISOString(),
      grams: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10,
      kind: 'forecast' as const,
    }));
  if (hours.length < count) throw new Error(`Less than ${count} hours of forecast`);
  return hours;
}
/** Three days ahead, from the API's longer forecast. */
export type Later = { hours: Hour[]; label: Label };
export function laterFromTeam(raw: unknown): Later {
  const points = z.array(Point).min(828).max(2000).parse(raw),
    hours = toHours(points, 72);
  if (hours.some((h) => !believable(h.grams))) throw new Error('A number is out of range');
  if (hours.some((h, i) => i > 0 && new Date(h.at).getTime() - new Date(hours[i - 1]!.at).getTime() !== 3600e3))
    throw new Error('An hour is missing');
  // One made-up point makes the whole answer a sample.
  return { hours, label: points.some((p) => labelFor(p) === 'sample') ? 'sample' : 'estimate' };
}
/** Checks an answer from the team's API and turns it into our own shape. Throws if anything looks wrong. */
export function fromTeam(raw: unknown): Grid {
  const s = GridStatus.parse(raw),
    c = s.current_intensity,
    mix: Partial<Record<Fuel, number>> = {};
  let all = 0;
  for (const [k, v] of Object.entries(s.generation_mix)) {
    const fuel = FUEL[k];
    if (!fuel) throw new Error(`Unknown fuel: ${k}`);
    mix[fuel] = (mix[fuel] ?? 0) + v;
    all += v;
  }
  if (all < 98 || all > 102) throw new Error('The mix does not add up');
  const next24 = toHours(s.forecast);
  if (!believable(c.carbon_intensity_g_per_kwh) || next24.some((h) => !believable(h.grams)))
    throw new Error('A number is out of range');
  return {
    now: {
      at: new Date(c.timestamp).toISOString(),
      grams: c.carbon_intensity_g_per_kwh,
      mix,
      source: 'team',
      label: labelFor(c),
    },
    next24,
    usualErrorPercent: null,
    madeAt: new Date(c.timestamp).toISOString(),
  };
}
