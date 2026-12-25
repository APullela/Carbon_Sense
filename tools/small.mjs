// Do small projects of today repeat their checks? The same count as tools/repeats.mjs, for projects that hardly anybody knows.
// node tools/small.mjs   Reads GitHub with your own sign-in (gh), up to about 2,000 requests, and writes data/small.json, without any names.
// The rule was fixed before counting: for eight subjects and three languages, the 30 projects changed last that have at most 20 stars and are
// under 20 MB, without copies of other projects. The newest 1,000 runs of each.
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { repeats, toRun } from '../packages/repeats/src/index.ts';
const sh = promisify(execFile),
  api = async (u) => JSON.parse((await sh('gh', ['api', u], { maxBuffer: 1 << 28 })).stdout),
  names = new Set(),
  OWN = 'APullela/Carbon_Sense';
for (const subject of [
  'expense tracker',
  'inventory management',
  'quiz app',
  'weather app',
  'flask',
  'fastapi',
  'express api',
  'chat app',
])
  for (const lang of ['Python', 'JavaScript', 'TypeScript']) {
    const q = encodeURIComponent(`${subject} language:${lang} stars:0..20 pushed:>2026-11-01`);
    for (const r of (await api(`search/repositories?per_page=30&sort=updated&q=${q}`)).items)
      if (r.size > 20 && r.size < 20_000 && !r.fork && r.full_name !== OWN) names.add(r.full_name);
    // GitHub allows 30 searches a minute.
    await new Promise((r) => setTimeout(r, 2200));
  }
const list = [...names],
  out = {
    date: new Date().toISOString().slice(0, 10),
    projects: list.length,
    running: 0,
    checking: 0,
    read: 0,
    checks: 0,
    repeats: 0,
    gone: 0,
  },
  each = [];
await Promise.all(
  [1, 2, 3, 4, 5].map(async () => {
    while (list.length) {
      const repo = list.shift(),
        get = (p) => api(`repos/${repo}/actions/runs?status=completed&per_page=100&page=${p}`);
      try {
        const a = await get(1),
          raw = [...a.workflow_runs];
        for (let p = 2; p <= Math.min(10, Math.ceil(a.total_count / 100)); p++)
          raw.push(...(await get(p)).workflow_runs);
        const runs = [...new Map(raw.map(toRun).map((r) => [r.id, r])).values()],
          x = repeats(runs);
        if (runs.length) out.running++;
        if (x.checks.length) {
          out.checking++;
          each.push([x.checks.length, x.repeats.length]);
          if (process.env.SHOW) console.log(repo, x.checks.length, x.repeats.length);
        }
        out.read += runs.length;
        out.checks += x.checks.length;
        out.repeats += x.repeats.length;
      } catch {
        out.gone++;
      }
    }
  }),
);
/** [checks, repeats] of each project that has checks, the most repeats first. */
out.each = each.sort((a, b) => b[1] - a[1] || b[0] - a[0]);
writeFileSync(new URL('../data/small.json', import.meta.url), `${JSON.stringify(out)}\n`);
console.log({ ...out, each: out.each.length });
