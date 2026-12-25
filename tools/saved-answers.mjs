/**
 * Saves the newest checks of every project this site shows, so the finder still has something true to say when GitHub doesn't answer. A whole
 * class on one Wi-Fi shares 60 questions an hour, and one project takes up to 5.
 * Run it with: node tools/saved-answers.mjs
 * It asks GitHub about 250 questions with your own sign-in (gh), which allows 5,000 an hour.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { repeats } from '../packages/repeats/src/index.ts';
import { readRuns, stoppedByGate } from '../apps/web/src/lib/runs.ts';
import { fileOf, pack } from '../apps/web/src/lib/saved.ts';

const sh = promisify(execFile),
  web = globalThis.fetch,
  api = 'https://api.github.com/';
// The same code as on the site, but its questions go through gh, which knows who you are. We never see its key.
globalThis.fetch = async (u, o) =>
  String(u).startsWith(api)
    ? new Response((await sh('gh', ['api', String(u).slice(api.length)], { maxBuffer: 1 << 28 })).stdout)
    : web(u, o);
const study = JSON.parse(readFileSync(new URL('../data/repeats.json', import.meta.url), 'utf8')),
  list = [...new Set([...study.list.filter((p) => p.checks).map((p) => p.repo), 'APullela/Carbon_Sense'])],
  to = new URL('../data/saved/', import.meta.url),
  on = new Date().toISOString().slice(0, 10),
  never = new AbortController().signal,
  done = [];
await Promise.all(
  [1, 2, 3, 4].map(async () => {
    for (let repo = list.shift(); repo; repo = list.shift()) {
      const { runs, total, cut } = await readRuns(repo, 5, never, () => {});
      if (cut) throw new Error(`Only a part of ${repo} arrived. Nothing was saved.`);
      const found = repeats(runs),
        stopped = await stoppedByGate(repo, found.repeats, never);
      done.push([repo, { on, repo, ...pack(runs, total, [...stopped]) }]);
      console.log(`${repo}: ${runs.length} runs, ${found.checks.length} checks, ${found.repeats.length} repeats`);
    }
  }),
);
rmSync(to, { recursive: true, force: true });
mkdirSync(to);
for (const [repo, x] of done) writeFileSync(new URL(`${fileOf(repo)}.json`, to), JSON.stringify(x) + '\n');
