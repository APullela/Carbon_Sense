// How often do well-known projects run the same check again on files that already passed?
// node tools/repeats.mjs an-empty-folder   Reads GitHub with your own sign-in (gh), about 400 requests, and writes data/repeats.json.
// The rule was fixed before looking: the most-starred public projects, in order, that have 200 or more finished runs. The newest 1,000 of each.
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { repeats, toRun } from '../packages/repeats/src/index.ts';
const dir = process.argv[2],
  sh = promisify(execFile),
  api = async (u) => JSON.parse((await sh('gh', ['api', u], { maxBuffer: 1 << 28 })).stdout);
if (!dir || !existsSync(dir)) {
  console.log('Give an empty folder to keep the lists in.');
  process.exit(2);
}
if (!readdirSync(dir).length) {
  const names = [];
  for (let p = 1; p <= 3; p++)
    names.push(...(await api(`search/repositories?q=stars:>40000&sort=stars&order=desc&per_page=50&page=${p}`)).items);
  let done = 0;
  const work = async () => {
    while (names.length && done < 40) {
      const repo = names.shift().full_name,
        get = (p) => api(`repos/${repo}/actions/runs?status=completed&per_page=100&page=${p}`);
      try {
        const a = await get(1);
        if (a.total_count < 200) continue;
        const raw = [...a.workflow_runs];
        for (let p = 2; p <= Math.min(10, Math.ceil(a.total_count / 100)); p++)
          raw.push(...(await get(p)).workflow_runs);
        writeFileSync(
          join(dir, `${repo.replace('/', '__')}.json`),
          JSON.stringify({ repo, at: new Date().toISOString(), runs: raw.map(toRun) }),
        );
        done++;
      } catch (e) {
        console.log(`Left out ${repo}: ${String(e.message).slice(0, 80)}`);
      }
    }
  };
  await Promise.all([1, 2, 3, 4, 5].map(work));
}
const waits = [];
// One project in full, so the talk can show real checks with the internet off.
const SHOW = 'twbs/bootstrap';
const list = readdirSync(dir).map((f) => {
  const { repo, at, runs: all } = JSON.parse(readFileSync(join(dir, f), 'utf8')),
    // A run that ends while we read pushes the others down, so one can come on two pages.
    runs = [...new Map(all.map((r) => [r.id, r])).values()],
    x = repeats(runs);
  if (repo === SHOW) {
    const again = new Set(x.repeats.map((r) => r.run.id));
    writeFileSync(
      new URL('../data/demo-repeats.json', import.meta.url),
      `${JSON.stringify({ repo, at, repeats: again.size, other: x.repeats.filter((r) => r.run.end !== 'success').length, cells: x.checks.map((r) => (again.has(r.id) ? 1 : 0)).join('') })}\n`,
    );
  }
  const after = x.repeats.filter((r) => r.run.event === 'push' && r.first.event !== 'push'),
    merged = after.length;
  waits.push(...after.map((r) => (Date.parse(r.run.at) - Date.parse(r.first.at)) / 60_000));
  return {
    repo,
    at,
    merged,
    read: runs.length,
    checks: x.checks.length,
    repeats: x.repeats.length,
    other: x.repeats.filter((r) => r.run.end !== 'success').length,
    secs: x.repeats.reduce((s, r) => s + r.run.secs, 0),
  };
});
const sum = (k) => list.reduce((s, x) => s + x[k], 0),
  share = list
    .filter((x) => x.checks >= 50)
    .map((x) => x.repeats / x.checks)
    .sort((a, b) => a - b),
  out = {
    date: list
      .map((x) => x.at.slice(0, 10))
      .sort()
      .at(-1),
    projects: list.length,
    read: sum('read'),
    checks: sum('checks'),
    repeats: sum('repeats'),
    // Repeats that ended differently from the first time. Skipping those would have hidden something.
    other: sum('other'),
    // Repeats that came right after a merge: the change had passed, was merged without a change to it, and was checked again.
    merged: sum('merged'),
    // How long the repeats ran, from start to end, in hours. GitHub says when each one started and stopped.
    hours: Math.round(sum('secs') / 3600),
    // Minutes between the two, for the one in the middle.
    wait: Math.round(waits.sort((a, b) => a - b)[waits.length >> 1]),
    middle: +(share[share.length >> 1] * 100).toFixed(1),
    list: list
      .map(({ repo, checks, repeats }) => ({ repo, checks, repeats }))
      .sort((a, b) => b.repeats / (b.checks || 1) - a.repeats / (a.checks || 1)),
  };
writeFileSync(new URL('../data/repeats.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log({ ...out, list: out.list.length });
