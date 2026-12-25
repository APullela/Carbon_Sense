// Do small projects repeat their checks as well? The same count as tools/repeats.mjs, for school, student and hackathon projects.
// node tools/students.mjs   Reads GitHub with your own sign-in (gh), about 170 requests, and writes data/students.json, without any names.
// The rule was fixed before looking: the most-starred projects for each topic and language below, up to 30 MB. The newest 1,000 runs of each.
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { repeats, toRun } from '../packages/repeats/src/index.ts';
const sh = promisify(execFile),
  api = async (u) => JSON.parse((await sh('gh', ['api', u], { maxBuffer: 1 << 28 })).stdout),
  names = new Set();
for (const [topic, most] of [
  ['school-project', 12],
  ['student-project', 12],
  ['hackathon-project', 20],
])
  for (const lang of ['python', 'javascript', 'typescript'])
    for (const r of (await api(`search/repositories?q=topic:${topic}+language:${lang}&sort=stars&per_page=${most}`))
      .items)
      if (r.size < 30_000) names.add(r.full_name);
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
  };
await Promise.all(
  [1, 2, 3, 4, 5].map(async () => {
    while (list.length) {
      const get = (p) => api(`repos/${repo}/actions/runs?status=completed&per_page=100&page=${p}`),
        repo = list.shift();
      try {
        const a = await get(1),
          raw = [...a.workflow_runs];
        for (let p = 2; p <= Math.min(10, Math.ceil(a.total_count / 100)); p++)
          raw.push(...(await get(p)).workflow_runs);
        // A run that ends while we read pushes the others down, so one can come on two pages.
        const runs = [...new Map(raw.map(toRun).map((r) => [r.id, r])).values()],
          x = repeats(runs);
        if (runs.length) out.running++;
        if (x.checks.length) out.checking++;
        out.read += runs.length;
        out.checks += x.checks.length;
        out.repeats += x.repeats.length;
      } catch {
        out.gone++;
      }
    }
  }),
);
writeFileSync(new URL('../data/students.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(out);
