import { expect, it } from 'vitest';
import { LIGHTS, N, PROJECTS } from './data';
import { disc } from './shapes';
const kept = (few: boolean) => {
  const by = new Map<number, { x: number; y: number; hot: boolean }[]>();
  for (let i = 0; i < (few ? Math.ceil(N / 4) : N); i++) {
    const l = LIGHTS[i]!,
      [x, y] = disc(i, few, 1).at;
    by.set(l.project, [...(by.get(l.project) ?? []), { x, y, hot: l.hot }]);
  }
  return by;
};
for (const few of [false, true])
  it(`every check has its own place in the disc of its project, repeats in the middle, ${few ? 'on a phone' : 'on a wide window'}`, () => {
    for (const [project, all] of kept(few)) {
      const p = PROJECTS[project]!,
        far = all.map((q) => Math.hypot(q.x, q.y)),
        hot = far.filter((_, i) => all[i]!.hot),
        cold = far.filter((_, i) => !all[i]!.hot);
      if (!few) expect([all.length, hot.length]).toEqual([p.checks, p.repeats]);
      expect(Math.max(...far)).toBeLessThanOrEqual(1);
      if (hot.length && cold.length) expect(Math.max(...hot)).toBeLessThan(Math.min(...cold));
      // No two lie on each other.
      let near = 9;
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => (near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)))));
      expect(near, p.repo).toBeGreaterThan(0.45 * Math.sqrt(Math.PI / all.length));
      // The rings are clear: only a few different distances from the middle.
      expect(new Set(far.map((d) => d.toFixed(4))).size, p.repo).toBeLessThan(3 + Math.sqrt(all.length) * 0.6);
    }
  });
