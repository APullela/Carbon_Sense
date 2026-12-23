export type Fuel = 'gas' | 'nuclear' | 'coal' | 'solar' | 'wind' | 'hydro' | 'biomass' | 'oil' | 'other';
export type Label = 'as-of' | 'estimate' | 'forecast' | 'last-good' | 'sample';
export type Reading = {
  at: string;
  grams: number;
  mix: Partial<Record<Fuel, number>>;
  source: 'team' | 'pjm' | 'eia';
  label: Label;
};
/** One clock hour. `at` is when it starts, in UTC. */
export type Hour = { at: string; grams: number; kind: 'reading' | 'forecast' };
export type Grid = {
  now: Reading;
  next24: Hour[];
  /** Unknown until somebody checks a forecast against what happened. */ usualErrorPercent: number | null;
  madeAt: string;
};
