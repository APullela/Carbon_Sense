import type { Fuel } from './types.ts';
/**
 * The only place in this project that may hold a carbon factor.
 * Grams of CO2e per kWh over a plant's whole life. Middle values from IPCC AR5 WG3, Annex III, table A.III.2 (2014).
 * `other` uses the biomass value, because PJM's small remainder is mostly waste and biomass.
 * Oil has no value in that table, so a mix with oil in it is refused instead of guessed.
 */
export const FACTORS: Record<Exclude<Fuel, 'oil'>, number> = {
  coal: 820,
  gas: 490,
  biomass: 230,
  other: 230,
  solar: 48,
  hydro: 24,
  nuclear: 12,
  wind: 11,
};
export const FACTOR_SOURCE = 'https://www.ipcc.ch/site/assets/uploads/2018/02/ipcc_wg3_ar5_annex-iii.pdf';
/** EPA eGRID, Virginia and Carolinas region: 596 pounds a megawatt-hour, counting only what leaves the smokestack. */
export const EPA_LB_PER_MWH = 596;
export const lbPerMwhToGrams = (lb: number) => (lb * 453.59237) / 1000;
export function gramsFromMix(mix: Partial<Record<Fuel, number>>): number {
  let grams = 0,
    all = 0;
  for (const [fuel, amount] of Object.entries(mix) as [Fuel, number][]) {
    if (!amount) continue;
    if (fuel === 'oil') throw new Error('No cited factor for oil yet');
    grams += amount * FACTORS[fuel];
    all += amount;
  }
  if (!all) throw new Error('Empty mix');
  return grams / all;
}
export const believable = (g: number) => Number.isFinite(g) && g >= 150 && g <= 700;
