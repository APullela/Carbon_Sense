import type { Found } from '@cs/repeats';
export type One = {
  path: string;
  name: string;
  /** One for each run, oldest first. True is a repeat. */ runs: boolean[];
  repeats: number;
};
/** Which check repeats the most, and what the repeats began with. */
export function which(f: Found) {
  const again = new Set(f.repeats.map((r) => r.run.id)),
    flows = new Map<number, One>(),
    why = new Map<string, number>();
  for (const r of f.checks) {
    const x = flows.get(r.flow) ?? { path: '', name: '', runs: [], repeats: 0 },
      hot = again.has(r.id);
    // The newest run has the name that people see today.
    x.name = r.name;
    x.path = r.path.split('@')[0]!;
    x.runs.push(hot);
    if (hot) {
      x.repeats++;
      why.set(r.event, (why.get(r.event) ?? 0) + 1);
    }
    flows.set(r.flow, x);
  }
  const all = [...flows.values()].sort((a, b) => b.repeats - a.repeats || b.runs.length - a.runs.length),
    most = [...why].sort((a, b) => b[1] - a[1])[0];
  return { all, most: most && { event: most[0], n: most[1] } };
}
