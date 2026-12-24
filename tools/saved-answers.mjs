/**
 * Saves the newest checks of the projects that /repeats suggests, so the finder still has something true to show when GitHub doesn't answer.
 * Run it with: node tools/saved-answers.mjs
 * It asks GitHub about 20 questions. Without signing in, GitHub allows 60 an hour.
 */
import { writeFileSync } from 'node:fs';
import { repeats } from '../packages/repeats/src/index.ts';
import { readRuns, stoppedByGate } from '../apps/web/src/lib/runs.ts';
import { pack } from '../apps/web/src/lib/saved.ts';

const PROJECTS = ['twbs/bootstrap', 'freeCodeCamp/freeCodeCamp', 'microsoft/vscode', 'APullela/Carbon_Sense'],
  never = new AbortController().signal,
  out = { on: new Date().toISOString().slice(0, 10), projects: {} };
for (const repo of PROJECTS) {
  const { runs, total } = await readRuns(repo, 5, never, () => {}),
    found = repeats(runs),
    stopped = await stoppedByGate(repo, found.repeats, never);
  out.projects[repo] = pack(runs, total, [...stopped]);
  console.log(
    `${repo}: ${runs.length} runs, ${found.checks.length} checks, ${found.repeats.length} repeats, ${stopped.size} stopped by a gate`,
  );
}
writeFileSync(new URL('../data/saved-runs.json', import.meta.url), JSON.stringify(out) + '\n');
