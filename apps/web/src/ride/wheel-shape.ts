import { cabins, clock, type Grid } from '@cs/grid';
import { GIVE } from '@/content/stops';
import { toneOf } from '@/lib/tone';
/** One set of measurements for the flat drawing and the 3D wheel (SPEC 6.3). */
export type WheelKind = 'hours' | 'give';
export const WHEELS = {
  hours: {
    box: 560,
    h: 620,
    cx: 280,
    cy: 270,
    ring: 138,
    inner: 86,
    arm: 206,
    hub: 54,
    cabW: 116,
    cabH: 74,
    base: 600,
    foot: 124,
    top: 24,
    sub: 19,
    hubText: ['Next', '24 h'],
  },
  give: {
    box: 600,
    h: 660,
    cx: 300,
    cy: 290,
    ring: 140,
    inner: 88,
    arm: 218,
    hub: 58,
    cabW: 134,
    cabH: 76,
    base: 640,
    foot: 130,
    top: 21,
    sub: 21,
    hubText: ['Give', 'back'],
  },
} as const;
export type Cab = { i: number; top: string; sub: string; fill: string; best: boolean; tall: boolean; say: string };
const WORD = { clean: 'clean', middle: 'in the middle', dirty: 'dirty' },
  /** Every way to help is a paper cabin. The one you picked is ember. */
  SPOTS = ['#F2F8FF', '#A9D2FF'];
export function cabsOf(kind: WheelKind, grid: Grid): Cab[] {
  if (kind === 'give')
    return GIVE.map((g, i) => ({
      i,
      top: g.short[0]!,
      sub: g.short[1]!,
      fill: SPOTS[i % 2]!,
      best: false,
      tall: true,
      say: g.name,
    }));
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v);
  return cabins(grid.next24).map((c) => ({
    i: c.i,
    top: clock(c.at),
    sub: `${Math.round(c.grams)} g`,
    fill: toneOf(c.grams, lo, hi),
    best: c.best,
    tall: false,
    say: `${clock(c.at)} to ${clock(c.to)}, ${Math.round(c.grams)} grams, ${c.best ? 'cleanest' : WORD[c.tier]}`,
  }));
}
export const cabAt = (kind: WheelKind, i: number, a: number): [number, number] => {
  const t = a + (i * Math.PI) / 4,
    r = WHEELS[kind].arm;
  return [Math.sin(t) * r, -Math.cos(t) * r];
};
/** A cabin with a curved roof. 0,0 is where it hangs from its spoke. */
export const cabPath = (w: number, h: number) =>
  `M${-w / 2} 6Q0 -28 ${w / 2} 6V${h - 14}Q${w / 2} ${h} ${w / 2 - 14} ${h}H${-w / 2 + 14}Q${-w / 2} ${h} ${-w / 2} ${h - 14}Z`;
