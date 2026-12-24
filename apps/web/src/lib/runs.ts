import { toRun, type Raw, type Run } from '@cs/repeats';
/** Reads the public list of automatic checks straight from GitHub to this browser. Our server never sees which project it was. */
export async function readRuns(repo: string, pages: number, signal: AbortSignal, say: (n: number) => void) {
  const runs: Run[] = [];
  let total = 0;
  for (let p = 1; p <= pages; p++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/runs?status=completed&per_page=100&page=${p}`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
      headers: { accept: 'application/vnd.github+json' },
    }).catch((e: unknown) => {
      if (signal.aborted) throw e;
      throw new Error('GitHub didn’t answer. Check your internet and try again.');
    });
    if (r.status === 404) throw new Error('GitHub can’t find a public project with that name.');
    if (r.status === 403 || r.status === 429) {
      // What we already have is still true, so show it.
      if (runs.length) break;
      throw new Error(
        'GitHub lets one internet connection ask 60 times an hour, and yours is used up. Try again later.',
      );
    }
    if (!r.ok) throw new Error(`GitHub answered ${r.status}. Try again.`);
    const x = (await r.json()) as { total_count: number; workflow_runs: Raw[] };
    total = x.total_count;
    runs.push(...x.workflow_runs.map(toRun));
    say(runs.length);
    if (x.workflow_runs.length < 100) break;
  }
  return { runs, total };
}
