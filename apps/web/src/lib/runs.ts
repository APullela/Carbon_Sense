import { toRun, type Found, type Raw, type Run } from '@cs/repeats';
import { askGitHub } from './github.ts';
import { within } from './within.ts';
/** Reads the public list of automatic checks straight from GitHub to this browser. Our server gets none of it, only the project's name when somebody opens a shared link. */
export async function readRuns(
  repo: string,
  pages: number,
  signal: AbortSignal,
  say: (n: number, runs: Run[]) => void,
) {
  const runs: Run[] = [],
    seen = new Set<number>();
  const page = (p: number) =>
      askGitHub<{ total_count: number; workflow_runs: Raw[] }>(
        `${repo}/actions/runs?status=completed&per_page=100&page=${p}`,
        signal,
        (v) => Array.isArray(v?.workflow_runs),
        '',
      ),
    keep = (list: Raw[]) => {
      // A run that ends while we read pushes the others down, so the last one of a page can come again on the next. It isn't its own repeat.
      for (const r of list)
        if (!seen.has(r.id)) {
          seen.add(r.id);
          runs.push(toRun(r));
        }
      say(runs.length, runs);
    },
    first = await page(1),
    total = first.total_count;
  keep(first.workflow_runs);
  // The first page says how many there are, so the others can be asked for all at once. None is asked for in vain.
  const last = first.workflow_runs.length < 100 ? 1 : Math.min(pages, Math.ceil(total / 100)),
    rest = Array.from({ length: last - 1 }, (_, i) => page(i + 2).catch(() => null));
  let cut = false;
  for (const one of rest) {
    const x = await one;
    if (signal.aborted) throw signal.reason;
    // What we already have is still true, so show it, and say that it's less than usual.
    if (!x) {
      cut = true;
      break;
    }
    keep(x.workflow_runs);
  }
  return { runs, total, cut };
}

const USES = /uses:\s*['"]?(?:\.\/gate|APullela\/Carbon_Sense\/gate@)/i;
type Step = { name?: string; conclusion: string | null };
/**
 * Did the gate stop this job? Only if everything after it was skipped. One skipped step says nothing, because many checks have a step that
 * only runs when something fails. GitHub adds the last lines itself, to tidy up.
 */
export function gateStopped(steps: Step[] = []) {
  const g = steps.findIndex((s) => /\bgate\b/i.test(s.name ?? '') && s.conclusion === 'success'),
    after = g < 0 ? [] : steps.slice(g + 1).filter((s) => !/^(Post |Complete job$)/.test(s.name ?? ''));
  return after.length > 0 && after.every((s) => s.conclusion === 'skipped');
}
/**
 * A run that the gate stopped still shows up on GitHub, and it ends well after a few seconds. So where a project has the gate, look inside
 * its newest repeats. Gives the numbers of the runs it stopped. If GitHub says no, they stay repeats.
 */
export async function stoppedByGate(repo: string, again: Found['repeats'], signal: AbortSignal): Promise<Set<number>> {
  const out = new Set<number>(),
    get = (url: string) =>
      fetch(url, { signal: within(10_000, signal) }).then((r) => {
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
        .catch(() => null)) as { jobs?: { steps?: Step[] }[] } | null;
      if (x?.jobs?.some((j) => gateStopped(j.steps))) out.add(run.id);
    }),
  );
  return out;
}
