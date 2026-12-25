// How far do plain rules get on real checks? This is why the gate has an AI step.
// node tools/reads.mjs   Takes the projects in data/saved, gets their check files from GitHub and writes data/reads.json.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { byRules, jobsOf } from '../packages/repeats/src/place.ts';
import { repeats } from '../packages/repeats/src/index.ts';
import { unpack } from '../apps/web/src/lib/saved.ts';
const dir = new URL('../data/saved/', import.meta.url),
  want = readdirSync(dir).flatMap((f) => {
    const p = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    // Our own project isn't one of those we counted.
    if (p.repo === 'APullela/Carbon_Sense') return [];
    return [...new Set(repeats(unpack(p.repo, p)).checks.map((r) => r.path.split('@')[0]))]
      .filter((path) => path.startsWith('.github/workflows/'))
      .map((path) => ({ repo: p.repo, path }));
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
