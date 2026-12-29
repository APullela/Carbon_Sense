import { store } from './env';
/** What one look at a project found, on one day: how many checks were read, how many of them repeated, and how many a gate had stopped. */
export type Look = { on: string; of: number; repeats: number; stopped: number };
const MOST = 8,
  key = (repo: string) => `cs-past:${repo.toLowerCase()}`,
  whole = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
/** The visitor's own day, like 2026-12-29. */
export const dayAt = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The earlier looks at a project, the oldest first. They are only in this browser, and what doesn't fit is left out. */
export function looksAt(repo: string): Look[] {
  try {
    const x = JSON.parse(store.get(key(repo)) || '[]') as Look[];
    return x
      .filter(
        (l) =>
          /^\d{4}-\d\d-\d\d$/.test(l.on) &&
          whole(l.of) &&
          whole(l.repeats) &&
          whole(l.stopped) &&
          l.of > 0 &&
          l.repeats <= l.of &&
          l.stopped <= l.repeats,
      )
      .slice(-MOST);
  } catch {
    return [];
  }
}
/** One look for each day. The last one of a day counts. */
export function keepLook(repo: string, look: Look): Look[] {
  const all = [...looksAt(repo).filter((l) => l.on < look.on), look].slice(-MOST);
  store.set(key(repo), JSON.stringify(all));
  return all;
}
export const forgetLooks = (repo: string) => store.set(key(repo), '');
/** What ran twice for nothing. A repeat that a gate stopped didn't run. */
export const ran = (l: Look) => l.repeats - l.stopped;
/** Whether the newest look is better than the first. Shares are compared, because each look reads another number of checks. */
export function turn(all: Look[]): 'less' | 'more' | 'same' {
  const a = all[0]!,
    b = all.at(-1)!,
    d = ran(b) / b.of - ran(a) / a.of;
  return Math.abs(d) < 0.01 ? 'same' : d < 0 ? 'less' : 'more';
}
