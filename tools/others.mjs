// Does anybody already skip repeats? Looks through every workflow file of the projects we counted.
// node tools/others.mjs   Reads the names in data/repeats.json and writes data/others.json. Asks GitHub's API once for each project.
import { readFileSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(`../data/${f}`, import.meta.url),
  repos = JSON.parse(readFileSync(at('repeats.json'), 'utf8')).list.map((r) => r.repo),
  // A free tool that compares files the way our gate does. We also looked for the two usual ways to write that yourself, tree_id and
  // ^{tree}. On December 24, 2026 only one project had them, and it used them for something else, so they don't count here.
  SIGN = /uses:\s*fkirc\/skip-duplicate-actions/,
  // It also does other jobs. This switches off the part that skips a repeat.
  OFF = /skip_after_successful_duplicate:\s*['"]?false/,
  headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {},
  get = (url, h = {}) => fetch(url, { headers: h, signal: AbortSignal.timeout(20_000) }).catch(() => null),
  hits = [];
let files = 0,
  projects = 0,
  gone = 0,
  i = 0;
await Promise.all(
  [1, 2, 3, 4, 5, 6].map(async () => {
    while (i < repos.length) {
      const repo = repos[i++],
        r = await get(`https://api.github.com/repos/${repo}/contents/.github/workflows`, headers);
      if (!r?.ok) {
        gone++;
        console.log(repo, r?.status ?? 'no answer');
        continue;
      }
      projects++;
      for (const f of await r.json()) {
        if (!/\.ya?ml$/.test(f.name)) continue;
        const t = await get(f.download_url);
        if (!t?.ok) continue;
        files++;
        const text = await t.text();
        if (SIGN.test(text)) hits.push({ repo, path: f.path, skips: !OFF.test(text) });
      }
    }
  }),
);
const out = { date: new Date().toISOString().slice(0, 10), projects, files, gone, hits };
writeFileSync(at('others.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(out);
