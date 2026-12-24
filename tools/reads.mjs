// How far do plain rules get on real checks? This is why the gate has an AI step.
// node tools/reads.mjs the-folder-of-tools/repeats.mjs   Gets the check files of the same projects from GitHub and writes data/reads.json.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { byRules, jobsOf } from '../packages/repeats/src/place.ts';
import { repeats } from '../packages/repeats/src/index.ts';
const dir = process.argv[2];
if (!dir) {
  console.log('Give the folder that tools/repeats.mjs filled.');
  process.exit(2);
}
const want = readdirSync(dir).flatMap((f) => {
    const { repo, runs } = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    return [...new Set(repeats(runs).checks.map((r) => r.path.split('@')[0]))]
      .filter((p) => p.startsWith('.github/workflows/'))
      .map((path) => ({ repo, path }));
  }),
  sum = { 'only-checks': 0, 'does-more': 0, 'not-sure': 0 },
  projects = new Set();
let files = 0,
  gone = 0,
  i = 0;
await Promise.all(
  [1, 2, 3, 4, 5, 6].map(async () => {
    while (i < want.length) {
      const { repo, path } = want[i++],
        r = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${path}`, {
          signal: AbortSignal.timeout(20_000),
        }).catch(() => null);
      if (!r?.ok) {
        gone++;
        continue;
      }
      try {
        for (const j of jobsOf(await r.text())) sum[byRules(j).verdict]++;
        files++;
        projects.add(repo);
      } catch {
        gone++;
      }
    }
  }),
);
const out = {
  date: new Date().toISOString().slice(0, 10),
  projects: projects.size,
  files,
  gone,
  jobs: Object.values(sum).reduce((a, b) => a + b, 0),
  safe: sum['only-checks'],
  more: sum['does-more'],
  unsure: sum['not-sure'],
};
writeFileSync(new URL('../data/reads.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(out);
