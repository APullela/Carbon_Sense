// Is it safe to let our code write into somebody's check? This puts the gate into every job of every workflow file of the projects we
// counted, on this computer only, and compares each file before and after.
// node tools/places.mjs   Reads the names in data/repeats.json and writes data/places.json. Asks GitHub's API once for each project.
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
import { parse, parseDocument } from 'yaml';
import { GATE_AT, jobsOf, place } from '../packages/repeats/src/place.ts';
import { apply } from '../packages/scan/src/index.ts';
const at = (f) => new URL(`../data/${f}`, import.meta.url),
  repos = JSON.parse(readFileSync(at('repeats.json'), 'utf8')).list.map((r) => r.repo),
  headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {},
  get = (url, h = {}) => fetch(url, { headers: h, signal: AbortSignal.timeout(20_000) }).catch(() => null),
  OPEN = "steps.gate.outputs.needed == 'true'",
  bare = (x) => /^\$\{\{([\s\S]*)\}\}$/.exec(String(x).trim())?.[1]?.trim() ?? String(x).trim();
/** What is wrong with the new file, or nothing. Takes the gate out again, and then both files have to say exactly the same. */
export function wrong(src, isPublic) {
  const { edits, placed } = place(
      src,
      jobsOf(src).map((j) => j.id),
      isPublic,
    ),
    doc = parseDocument(apply(src, edits));
  if (doc.errors.length) return { placed, why: 'it can’t be read any more' };
  const old = parse(src),
    now = doc.toJS();
  for (const id of placed) {
    const job = now.jobs[id],
      was = old.jobs[id],
      g = job.steps.findIndex((s) => s.id === 'gate' && s.uses === GATE_AT);
    if (g < 1 || !/^actions\/checkout@/i.test(job.steps[g - 1].uses))
      return { placed, why: `${id}: gate in the wrong place` };
    job.steps.splice(g, 1);
    if (!isPublic && !was.permissions) {
      if (!same(job.permissions, { contents: 'read', actions: 'read' })) return { placed, why: `${id}: permissions` };
      delete job.permissions;
    }
    for (let i = g; i < job.steps.length; i++) {
      const s = job.steps[i],
        o = was.steps[i];
      if (s.if !== (o.if === undefined ? OPEN : `${OPEN} && (${bare(o.if)})`))
        return { placed, why: `${id}: step ${i}` };
      if (o.if === undefined) delete s.if;
      else s.if = o.if;
    }
  }
  return { placed, why: same(old, now) ? '' : 'something else changed' };
}
let files = 0,
  jobs = 0,
  gates = 0,
  i = 0;
const bad = [];
await Promise.all(
  [1, 2, 3, 4, 5, 6].map(async () => {
    while (i < repos.length) {
      const repo = repos[i++],
        r = await get(`https://api.github.com/repos/${repo}/contents/.github/workflows`, headers);
      if (!r?.ok) {
        console.log(repo, r?.status ?? 'no answer');
        continue;
      }
      for (const f of await r.json()) {
        if (!/\.ya?ml$/.test(f.name)) continue;
        const t = await get(f.download_url);
        if (!t?.ok) continue;
        const src = await t.text();
        files++;
        try {
          jobs += jobsOf(src).length;
          // Public and private projects get slightly different lines.
          for (const open of [true, false]) {
            const { placed, why } = wrong(src, open);
            if (open) gates += placed.length;
            if (why) bad.push(`${repo} ${f.path}: ${why}`);
          }
        } catch (e) {
          bad.push(`${repo} ${f.path}: ${e.message}`);
        }
      }
    }
  }),
);
const out = {
  date: new Date().toISOString().slice(0, 10),
  projects: repos.length,
  files,
  jobs,
  gates,
  bad: bad.length,
};
writeFileSync(at('places.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(out, bad);
