import { twoDigits } from '@cs/energy';
const n2 = (v: number) => {
  const x = twoDigits(v);
  return Math.abs(x) >= 1000 ? x.toLocaleString('en-US') : String(x);
};
const span = (lo: number, hi: number, unit: string) =>
  n2(lo) === n2(hi) ? `${n2(lo)} ${unit}` : `${n2(lo)} to ${n2(hi)} ${unit}`;
export const gramWords = (lo: number, hi: number) =>
  hi >= 1000 ? span(lo / 1000, hi / 1000, 'kg') : hi < 1 ? 'less than a gram' : span(lo, hi, 'g');
