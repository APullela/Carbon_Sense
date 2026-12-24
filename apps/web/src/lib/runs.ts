import { toRun, type Found, type Raw, type Run } from '@cs/repeats';
/** GitHub is out of reach or has had enough of us. It says nothing about the project. */
export class NoAnswer extends Error {}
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
      throw new NoAnswer('GitHub didn’t answer. Check your internet and try again.');
    });
    if (r.status === 404) throw new Error('GitHub can’t find a public project with that name.');
    if (r.status === 403 || r.status === 429) {
      // What we already have is still true, so show it.
      if (runs.length) break;
      throw new NoAnswer(
        'GitHub lets one internet connection ask 60 times an hour, and yours is used up. Try again later.',
      );
    }
    if (!r.ok) throw new NoAnswer(`GitHub answered ${r.status}. Try again.`);
    const x = (await r.json()) as { total_count: number; workflow_runs: Raw[] };
    total = x.total_count;
    runs.push(...x.workflow_runs.map(toRun));
    say(runs.length);
    if (x.workflow_runs.length < 100) break;
  }
  return { runs, total };
}

const USES = /uses:\s*['"]?(?:\.\/gate|APullela\/Carbon_Sense\/gate@)/i;
/**
 * A run that the gate stopped still shows up on GitHub, and it ends well after a few seconds. So where a project has the gate, look inside
 * its newest repeats: if a step was skipped, the gate did its work. Gives the numbers of those runs. If GitHub says no, they stay repeats.
 */
export async function stoppedByGate(repo: string, again: Found['repeats'], signal: AbortSignal): Promise<Set<number>> {
  const out = new Set<number>(),
    get = (url: string) =>
      fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) }).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r;
      }),
    paths = [...new Set(again.map((r) => r.run.path.split('@')[0]!))]
      .filter((p) => p.startsWith('.github/'))
      .slice(0, 12),
    gated = new Set<string>();
  await Promise.all(
    paths.map(async (p) => {
      const text = await get(
        `https://raw.githubusercontent.com/${repo}/HEAD/${p.split('/').map(encodeURIComponent).join('/')}`,
      )
        .then((r) => r.text())
        .catch(() => '');
      if (USES.test(text)) gated.add(p);
    }),
  );
  const look = again.filter((r) => gated.has(r.run.path.split('@')[0]!)).slice(-20);
  await Promise.all(
    look.map(async ({ run }) => {
      const x = (await get(`https://api.github.com/repos/${repo}/actions/runs/${run.id}/jobs?per_page=50`)
        .then((r) => r.json())
        .catch(() => null)) as { jobs?: { steps?: { conclusion: string | null }[] }[] } | null;
      if (x?.jobs?.some((j) => j.steps?.some((t) => t.conclusion === 'skipped'))) out.add(run.id);
    }),
  );
  return out;
}
