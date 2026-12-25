// Do small projects repeat their checks? The same count as tools/repeats.mjs, for projects that hardly anybody knows.
// node tools/small.mjs   Reads GitHub with your own sign-in (gh), several thousand requests in about 13 minutes, and writes data/small.json,
// without any names.
// The rule: projects that were made on the 10th, 11th or 12th of a month, from February to October 2026, in three languages, with 1 to 20
// stars and under 20 MB, without copies of other projects. The first 100 that GitHub names for each. The newest 1,000 runs of each.
// It doesn't matter when they last changed: an earlier count took the ones that had changed last, and busy projects bent it to 1 in 7.
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { repeats, toRun } from '../packages/repeats/src/index.ts';
const sh = promisify(execFile),
  api = async (u) => JSON.parse((await sh('gh', ['api', u], { maxBuffer: 1 << 28 })).stdout),
  names = new Set();
for (const month of ['02', '03', '04', '05', '06', '07', '08', '09', '10'])
  for (const lang of ['Python', 'JavaScript', 'TypeScript'])
    for (const page of [1, 2]) {
      const q = encodeURIComponent(`language:${lang} stars:1..20 created:2026-${month}-10..2026-${month}-12`);
      for (const r of (await api(`search/repositories?per_page=50&page=${page}&q=${q}`)).items)
        if (r.size > 20 && r.size < 20_000 && !r.fork) names.add(r.full_name);
      // GitHub allows 30 searches a minute.
      await new Promise((r) => setTimeout(r, 2100));
    }
const list = [...names],
  out = {
    date: new Date().toISOString().slice(0, 10),
    projects: list.length,
    running: 0,
    checking: 0,
    checks: 0,
    repeats: 0,
    none: 0,
    gone: 0,
  },
  each = [];
await Promise.all(
  [1, 2, 3, 4, 5, 6, 7, 8].map(async () => {
    while (list.length) {
      const repo = list.shift(),
        get = (p) => api(`repos/${repo}/actions/runs?status=completed&per_page=100&page=${p}`);
      try {
        const a = await get(1),
          raw = [...a.workflow_runs];
        for (let p = 2; p <= Math.min(10, Math.ceil(a.total_count / 100)); p++)
          raw.push(...(await get(p)).workflow_runs);
        const x = repeats([...new Map(raw.map(toRun).map((r) => [r.id, r])).values()]);
        if (raw.length) out.running++;
        if (!x.checks.length) continue;
        out.checking++;
        out.checks += x.checks.length;
        out.repeats += x.repeats.length;
        if (!x.repeats.length) out.none++;
        each.push([x.checks.length, x.repeats.length]);
      } catch {
        out.gone++;
      }
    }
  }),
);
/** Checks and repeats of the five projects with the most repeats. */
out.five = each
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .reduce((s, e) => [s[0] + e[0], s[1] + e[1]], [0, 0]);
writeFileSync(new URL('../data/small.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(out);
