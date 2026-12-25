import { gramsPerYear, kwhPerYear, RUNS, twoDigits, type Runs } from '@cs/energy';
import { EPA_LB_PER_MWH, lbPerMwhToGrams } from '@cs/grid';
import type { RuleId } from '@cs/scan';
import { RULES } from '@cs/scan/rules';
import type { Proof } from './local';
/** What it takes to show a proof, without its 24 measurements. */
export type Shown = Pick<Proof, 'how' | 'percent' | 'before' | 'after'>;
/** A ticket from a club or the front page, in the shape the rest of the site uses. */
export function shown(t: {
  rule: RuleId;
  runs: Runs;
  how: Proof['how'];
  before: number;
  after: number;
  percent: { low: number; middle: number; high: number };
}) {
  const unit = t.how === 'measured' ? ('joules' as const) : ('cpu-seconds' as const),
    flat = (v: number) => ({ low: v, middle: v, high: v, unit });
  return {
    rule: t.rule,
    runs: t.runs,
    proof: {
      how: t.how,
      percent: { ...t.percent, unit: 'percent' as const },
      before: flat(t.before),
      after: flat(t.after),
    },
  };
}
/** One proved fix. No file names, no code, nothing about the person. */
export type Ticket = { rule: RuleId; runs: Runs; file?: string; proof: Proof };
export const YEAR_GRAMS = lbPerMwhToGrams(EPA_LB_PER_MWH);
/** Watts for one busy processor core, when energy can't be measured. A wide guess on purpose. */
export const CORE_WATTS = { low: 2, high: 10 };
const joules = (p: Shown, v: number) =>
  p.how === 'measured' ? { low: v, high: v } : { low: v * CORE_WATTS.low, high: v * CORE_WATTS.high };
/** What the fix saves in a year, as a range: the lowest and highest saving we're sure of, times how often it runs. */
export function yearly(t: { runs: Runs; proof: Shown }) {
  const p = t.proof,
    year = RUNS[t.runs].year,
    per = (pct: number) => (p.before.middle * pct) / 100,
    lo = joules(p, per(p.percent.low)).low,
    hi = joules(p, per(p.percent.high)).high,
    k = { low: kwhPerYear(lo, year), high: kwhPerYear(hi, year) };
  return {
    year,
    joules: { low: lo, high: hi },
    kwh: k,
    grams: { low: gramsPerYear(k.low, YEAR_GRAMS), high: gramsPerYear(k.high, YEAR_GRAMS) },
  };
}
const n2 = (v: number) => {
  const x = twoDigits(v);
  return Math.abs(x) >= 1000 ? x.toLocaleString('en-US') : String(x);
};
export const span = (lo: number, hi: number, unit: string) =>
  n2(lo) === n2(hi) ? `${n2(lo)} ${unit}` : `${n2(lo)} to ${n2(hi)} ${unit}`;
/** Before and after share one unit, so they can be compared at a glance. They only look the same when they are. */
export function energy(v: number, p: Shown) {
  const [unit, by] =
      p.how === 'estimated'
        ? p.before.middle < 0.1
          ? (['processor milliseconds', 1000] as const)
          : (['processor seconds', 1] as const)
        : p.before.middle < 1e-4
          ? (['microjoules', 1e6] as const)
          : p.before.middle < 0.1
            ? (['millijoules', 1000] as const)
            : p.before.middle < 1e5
              ? (['joules', 1] as const)
              : (['kWh', 1 / 3.6e6] as const),
    a = p.before.middle * by,
    b = p.after.middle * by,
    write = (x: number, d: number) =>
      x.toLocaleString('en-US', { minimumSignificantDigits: x < 1000 ? d : 1, maximumSignificantDigits: d });
  let d = 2;
  while (d < 4 && a !== b && write(a, d) === write(b, d)) d++;
  return `${write(v * by, d)} ${unit}`;
}
export const kwhWords = (lo: number, hi: number) =>
  hi < 1e-5 ? 'less than 0.01 Wh' : hi < 0.1 ? span(lo * 1000, hi * 1000, 'Wh') : span(lo, hi, 'kWh');
export const gramWords = (lo: number, hi: number) =>
  hi >= 1000 ? span(lo / 1000, hi / 1000, 'kg') : hi < 1 ? 'less than a gram' : span(lo, hi, 'g');
export const less = (p: Shown) => {
  const x = p.before.middle / Math.max(1e-12, p.after.middle);
  return x >= 2 ? `${n2(x)} times less work` : `${Math.round(p.percent.middle)}% less work`;
};
/** Something that still ran didn't save everything, so 99.7 isn't 100. */
const whole = (v: number) => (v > 99.5 && v < 100 ? Math.min(99.9, Math.round(v * 10) / 10) : Math.round(v));
/** "74% to 76%", or just "72%" when both ends round to the same. */
export const pct = (p: { low: number; high: number }) =>
  whole(p.low) === whole(p.high) ? `${whole(p.low)}%` : `${whole(p.low)}% to ${whole(p.high)}%`;
/** The same as a saving, or "1% more to 1% less" when the range crosses zero. */
export const change = (p: { low: number; high: number }) =>
  Math.round(p.low) < 0 && p.high >= 0
    ? `${Math.round(-p.low)}% more to ${Math.round(p.high)}% less`
    : p.high < 0
      ? `${pct({ low: -p.high, high: -p.low })} more`
      : `${pct(p)} less`;
export const ruleName = (r: RuleId) => RULES[r].name;
const b64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
/** A ticket as text, to carry it from the helper to a club. It holds numbers only. */
export const toCode = (t: Ticket) =>
  `CS1.${b64(JSON.stringify({ r: t.rule, u: t.runs, h: t.proof.how, m: t.proof.machine, a: t.proof.at, f: t.proof.fix, p: t.proof.pairs.map((x) => x.map((v) => Number(v.toPrecision(5)))) }))}`;
/** 1200 by 630, ready to send to a friend. */
export function picture(t: Ticket, file: string | null) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const g = c.getContext('2d')!,
    p = t.proof,
    ink = '#12181B',
    body = '"Geist Variable", Arial, sans-serif',
    y = yearly(t);
  g.fillStyle = '#0D1418';
  g.fillRect(0, 0, 1200, 630);
  g.fillStyle = '#F3F5F5';
  g.strokeStyle = ink;
  g.lineWidth = 7;
  g.fillRect(50, 60, 820, 510);
  g.strokeRect(50, 60, 820, 510);
  g.fillStyle = '#FF8F5C';
  g.fillRect(870, 60, 280, 510);
  g.strokeRect(870, 60, 280, 510);
  g.fillStyle = ink;
  g.font = '92px "Geist Variable", "Arial Black", sans-serif';
  g.fillText('Proved', 88, 176);
  const line = (s: string, at: number, size: number, w = 600) => {
    let f = size;
    do g.font = `${w} ${f}px ${body}`;
    while (g.measureText(s).width > 745 && f-- > 18);
    g.fillText(s, 90, at);
  };
  line(less(p), 252, 46, 780);
  line(ruleName(t.rule), 306, 34);
  line(`${energy(p.before.middle, p)} before, ${energy(p.after.middle, p)} after`, 372, 30);
  line(`Saves ${pct(p.percent)} a run, over ${p.runs} runs each way`, 418, 30);
  line(
    `${p.how === 'measured' ? 'Measured' : 'Estimated'} on ${p.machine}, ${new Date(p.at).toLocaleDateString('en-US', { dateStyle: 'medium' })}`,
    464,
    30,
  );
  if (file) line(file, 510, 26, 500);
  g.textAlign = 'center';
  g.font = `800 58px ${body}`;
  g.fillText(
    gramWords(y.grams.low, y.grams.high)
      .split(' to ')[0]!
      .replace(/less than a gram/, 'Under 1 g')
      .replace(/^([\d.,]+)$/, `$1`),
    1010,
    260,
    240,
  );
  if (/ to /.test(gramWords(y.grams.low, y.grams.high))) {
    g.font = `700 32px ${body}`;
    g.fillText(`to ${gramWords(y.grams.low, y.grams.high).split(' to ')[1]}`, 1010, 306, 240);
  }
  g.font = `650 28px ${body}`;
  g.fillText('of CO₂ a year', 1010, 350, 240);
  g.fillText('Estimate', 1010, 390, 240);
  g.font = '30px "Geist Variable", "Arial Black", sans-serif';
  g.fillText('CarbonSense', 1010, 520, 240);
  return c;
}
