// Is it safe to let our code write into somebody's check? This puts the gate into every job of every workflow file of the projects we
// counted, on this computer only, and compares each file before and after.
// node tools/places.mjs   Reads the names in data/repeats.json and writes data/places.json. Asks GitHub's API once for each project.
// With ACTIONLINT=path/to/actionlint (github.com/rhysd/actionlint, which knows GitHub's own rules) it also asks that tool about every file
// before and after, and counts what it only complains about after.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { parse, parseDocument } from 'yaml';
import { GATE_AT, jobsOf, place } from '../packages/repeats/src/place.ts';
import { apply } from '../packages/repeats/src/patch.ts';
const at = (f) => new URL(`../data/${f}`, import.meta.url),
  repos = JSON.parse(readFileSync(at('repeats.json'), 'utf8')).list.map((r) => r.repo),
  headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {},
  get = async (url, h = {}) => {
    for (let n = 0; n < 4; n++) {
      const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(20_000) }).catch(() => null);
      if (r?.ok || r?.status === 404) return r;
      await new Promise((ok) => setTimeout(ok, 1500 * (n + 1)));
    }
    return null;
  },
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
const LINT = process.env.ACTIONLINT,
  room = LINT && mkdtempSync(join(tmpdir(), 'places-')),
  kept = [];
const keep = (src) => {
  const n = `${kept.length}.yml`,
    ids = jobsOf(src).map((j) => j.id);
  for (const [dir, open] of [
    ['open', true],
    ['closed', false],
  ])
    writeFileSync(join(room, dir, n), apply(src, place(src, ids, open).edits));
  writeFileSync(join(room, 'old', n), src);
  kept.push(n);
};
if (room) for (const d of ['old', 'open', 'closed']) mkdirSync(join(room, d));
/** What actionlint says about a folder: each complaint, without its line number, and how often. */
const complaints = (dir) => {
  const out = new Map();
  for (let k = 0; k < kept.length; k += 200) {
    const r = spawnSync(LINT, ['-shellcheck=', '-pyflakes=', '-format', '{{json .}}', ...kept.slice(k, k + 200)], {
      cwd: join(room, dir),
      encoding: 'utf8',
      maxBuffer: 1e9,
    });
    // 0: fine, 1: complaints. Anything else means that it didn't do its work.
    if (r.status !== 0 && r.status !== 1) throw new Error(`actionlint: ${r.error?.message ?? r.stderr}`);
    for (const e of JSON.parse(r.stdout || '[]')) {
      const key = `${e.filepath} ${e.kind} ${e.message.replace(/\d+/g, '#')}`;
      out.set(key, (out.get(key) ?? 0) + 1);
    }
  }
  return out;
};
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
        if (!t?.ok) {
          console.log(repo, f.path, 'didn’t arrive');
          continue;
        }
        const src = await t.text();
        files++;
        try {
          jobs += jobsOf(src).length;
          // Public and private projects get slightly different lines.
          for (const open of [true, false]) {
            const { placed, why } = wrong(src, open);
            if (open) gates += placed.length;
            if (why) bad.push(`${repo} ${f.path}: ${why}`);
            if (open && room && placed.length) keep(src);
          }
        } catch (e) {
          bad.push(`${repo} ${f.path}: ${e.message}`);
        }
      }
    }
  }),
);
let lint;
if (room) {
  const before = complaints('old'),
    news = ['open', 'closed'].flatMap((d) => [...complaints(d)].filter(([k, n]) => n > (before.get(k) ?? 0)));
  lint = { files: kept.length, news: news.length };
  console.log(news.slice(0, 10));
  rmSync(room, { recursive: true });
}
const out = {
  date: new Date().toISOString().slice(0, 10),
  projects: repos.length,
  files,
  jobs,
  gates,
  bad: bad.length,
  ...(lint && { lint }),
};
writeFileSync(at('places.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(out, bad);
