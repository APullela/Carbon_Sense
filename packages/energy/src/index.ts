export type Range = { low: number; middle: number; high: number; unit: 'joules' | 'cpu-seconds' | 'percent' };
export type Answer = 'proved' | 'no-difference' | 'worse';
/** How often something runs, in plain words, and what that means in a year. */
export const RUNS = {
  rarely: { words: 'Once in a while', year: 12 },
  daily: { words: 'About once a day', year: 365 },
  hourly: { words: 'About every hour', year: 8760 },
  constantly: { words: 'All day', year: 105120 },
} as const;
export type Runs = keyof typeof RUNS;
export const kwh = (joules: number) => joules / 3.6e6;
export const kwhPerYear = (joulesPerRun: number, runsPerYear: number) => kwh(joulesPerRun) * runsPerYear;
export const gramsPerYear = (kwhYear: number, averageGrams: number) => kwhYear * averageGrams;
export const twoDigits = (n: number) => (n === 0 ? 0 : Number(n.toPrecision(2)));
/** A 9-watt bulb. */
export const ledHours = (k: number) => k / 0.009;
/** EPA: 400 grams of CO2 a mile for a typical passenger car. */
export const GRAMS_PER_MILE = 400,
  MILE_SOURCE = 'https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle';
export const miles = (grams: number) => grams / GRAMS_PER_MILE;

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b),
    m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
export type Verdict = { answer: Answer; percent: Range; before: number; after: number; runs: number };
/** How many of the lowest and highest results to leave off, so the true middle is between the rest at least 95 times in 100. */
export function trim(n: number) {
  let c = 1,
    sum = 0,
    k = 0;
  const all = 2 ** n;
  for (let i = 0; i < n / 2; i++) {
    sum += c;
    if ((2 * sum) / all > 0.05) break;
    k = i + 1;
    c = (c * (n - i)) / (i + 1);
  }
  return k;
}
/**
 * Before and after ran in turns, so run k of each happened side by side. We look at each pair's saving, put them in order, and
 * leave off the most extreme on both ends (the sign test). With 12 pairs that keeps the 3rd to the 10th, a 96% range.
 * It assumes nothing about the shape of the noise. "Proved" needs the whole range on one side and a middle of at least 5%.
 */
export function compare(before: number[], after: number[]): Verdict {
  if (before.length !== after.length || before.length < 6) throw new Error('Need the same number of runs, at least 6');
  const pct = before.map((b, i) => (b > 0 ? ((b - after[i]!) / b) * 100 : 0)),
    s = [...pct].sort((a, b) => a - b),
    n = s.length,
    k = Math.max(1, trim(n));
  const low = s[k - 1]!,
    high = s[n - k]!,
    middle = median(pct);
  const answer: Answer = low > 0 && middle >= 5 ? 'proved' : high < 0 && middle <= -5 ? 'worse' : 'no-difference';
  return {
    answer,
    percent: { low, middle, high, unit: 'percent' },
    before: median(before),
    after: median(after),
    runs: n,
  };
}
