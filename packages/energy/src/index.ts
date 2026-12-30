/** How often something runs, in plain words, and what that means in a year. */
export const RUNS = {
  rarely: { words: 'Once in a while', year: 12 },
  daily: { words: 'About once a day', year: 365 },
  hourly: { words: 'About every hour', year: 8760 },
  constantly: { words: 'All day', year: 105120 },
} as const;
export type Runs = keyof typeof RUNS;
export const twoDigits = (n: number) => (n === 0 ? 0 : Number(n.toPrecision(2)));
/** A 9-watt bulb. */
export const ledHours = (k: number) => k / 0.009;
/** EPA: 400 grams of CO2 a mile for a typical passenger car. */
export const GRAMS_PER_MILE = 400,
  MILE_SOURCE = 'https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle';
export const miles = (grams: number) => grams / GRAMS_PER_MILE;
