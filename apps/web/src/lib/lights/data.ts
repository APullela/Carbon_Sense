import study from '@data/repeats.json';
/** One light for each check we read, grouped by project. The file only has totals, so a light knows its project and if it's a repeat, nothing else. */
export const PROJECTS = study.list.filter((p) => p.checks > 0);
export const N = study.checks;
/** How many lights one stands for when we draw fewer: every 4th one is a fair sample of every project. */
export const FEW = 4;
export type Light = { project: number; hot: boolean; /** Its place inside its project. */ nth: number };
/** The same mix every time, so nothing jumps between two visits. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function make(): Light[] {
  const all: Light[] = [];
  PROJECTS.forEach((p, project) => {
    for (let i = 0; i < p.checks; i++) all.push({ project, hot: i < p.repeats, nth: i });
  });
  // Every 4th light first, then the others. Drawing only the first quarter still shows every project in its right size.
  const out: Light[] = [];
  for (let s = 0; s < FEW; s++) for (let i = s; i < all.length; i += FEW) out.push(all[i]!);
  return out;
}
export const LIGHTS = make();
export const HOT = LIGHTS.flatMap((l, i) => (l.hot ? [i] : []));
