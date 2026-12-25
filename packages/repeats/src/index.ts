/**
 * A repeat is a check that starts again on exactly the same files after it has already passed on them. The first one has to be over, because
 * before that nobody knew the answer.
 * Git gives every state of a project's files its own number, the tree. The same tree means that every file is the same, letter for letter.
 */
export type Run = {
  id: number;
  /** Which automatic check this is. */
  flow: number;
  name: string;
  path: string;
  event: string;
  /** How it ended. */
  end: string | null;
  tree: string;
  at: string;
  /** Seconds from start to end, or 0 when that isn't known. */
  secs: number;
  /** When it ended, or nothing when that isn't known. */
  done?: string;
  url: string;
};
/** What GitHub sends for one run. Only the parts we read. */
export type Raw = {
  id: number;
  workflow_id: number;
  name?: string | null;
  path?: string | null;
  event: string;
  conclusion: string | null;
  head_commit?: { tree_id?: string } | null;
  created_at: string;
  run_started_at?: string | null;
  updated_at?: string | null;
  html_url: string;
};
export const toRun = (r: Raw): Run => {
  const s = (Date.parse(r.updated_at ?? '') - Date.parse(r.run_started_at ?? '')) / 1000;
  return {
    id: r.id,
    flow: r.workflow_id,
    name: r.name || 'Check',
    path: r.path ?? '',
    event: r.event,
    end: r.conclusion,
    tree: r.head_commit?.tree_id ?? '',
    at: r.created_at,
    // GitHub changes the end time when somebody deletes a log later, so a time longer than six hours, its own limit for a job, means nothing.
    secs: s > 0 && s < 6 * 3600 ? Math.round(s) : 0,
    ...(s > 0 && s < 6 * 3600 ? { done: r.updated_at! } : {}),
    url: r.html_url,
  };
};
/** When a run was over. A run we don't know the end of was never over, so nothing counts as a repeat of it. */
const over = (r: Run) => (r.done ? Date.parse(r.done) : r.secs ? Date.parse(r.at) + r.secs * 1000 : Infinity);
/**
 * Doing these again can be the point, so they never count: checks that put something online or write to the project, security checks, whose
 * lists of dangers change every day, and tests that try random things.
 */
const SENDS =
  /deploy|release|publish|website|pages|label|copilot|freeze|docs|sync|nightly|autofix|codeql|scorecard|secur|audit|secret|vulnerab|fuzz/i;
/** Not `schedule`: a check on a timer often looks for something that changed outside the files. */
const CODE = new Set(['push', 'pull_request', 'merge_group']);
export type Found = {
  /** Every check of the code that ended with a yes or a no, oldest first. */
  checks: Run[];
  /** The repeats, each with the run that had already passed. */
  repeats: { run: Run; first: Run }[];
};
export function repeats(all: Run[]): Found {
  const runs = [...all].sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id),
    flows = new Set(runs.filter((r) => r.event === 'push' || r.event === 'pull_request').map((r) => r.flow)),
    checks = runs.filter(
      (r) =>
        r.tree &&
        flows.has(r.flow) &&
        CODE.has(r.event) &&
        (r.end === 'success' || r.end === 'failure') &&
        !SENDS.test(`${r.path} ${r.name}`),
    ),
    passed = new Map<string, Run>(),
    out: Found['repeats'] = [];
  for (const r of checks) {
    const k = `${r.flow} ${r.tree}`,
      first = passed.get(k);
    // A pull request is tested together with the newest main branch, and GitHub doesn't tell us that mix. So it never counts as a repeat.
    if (first && over(first) <= Date.parse(r.at) && r.event !== 'pull_request') out.push({ run: r, first });
    // The pass that was over first is the one that made the others pointless.
    if (r.end === 'success' && (!first || over(r) < over(first))) passed.set(k, r);
  }
  return { checks, repeats: out };
}
/** What people paste around a name: a command, quotes, or another address of the same project. */
const bare = (text: string) =>
  // Chinese and Japanese keyboards type a wide ／.
  text
    .normalize('NFKC')
    .trim()
    .replace(/^(?:git clone|gh repo clone)\s+/i, '')
    .replace(/^<(https?:[^<>]+)>$/i, '$1')
    .replace(/^["'`(@]+|["'`)]+$/g, '')
    .replace(/^([a-z\d-]+)\\([\w.-]+)$/i, '$1/$2')
    .replace(/^(?:https?:\/\/)?(?:(?:www|m|gist)\.)?github\.(?:com|dev)\//i, 'https://github.com/')
    .replace(/^https?:\/\/api\.github\.com\/repos\//i, 'https://github.com/')
    .replace(/^https?:\/\/raw\.githubusercontent\.com\//i, 'https://github.com/')
    // Most sites on GitHub Pages have the name of their project in their address.
    .replace(/^(?:https?:\/\/)?([a-z\d-]+)\.github\.io\/([\w.-]+)/i, 'https://github.com/$1/$2')
    .replace(/^([a-z\d-]+)\s*\/\s+([\w.-]+)$|^([a-z\d-]+)\s+\/\s*([\w.-]+)$/i, '$1$3/$2$4');
/** Pages of GitHub itself that look like a person with a project. */
const ITSELF = /^(?:orgs|users|search|topics|settings|marketplace|features|collections|sponsors|apps|login|explore)$/i;
/** "owner/name" from what somebody typed or pasted. */
export function projectOf(text: string): string | null {
  const m =
    /^(?:https:\/\/github\.com\/|(?:ssh:\/\/)?git@github\.com[:/])?([a-z\d](?:[a-z\d-]{0,38}))\/([\w.-]{1,100}?)(?:\.git)?(?:[/?#].*)?$/i.exec(
      bare(text),
    );
  return m && m[2] !== '.' && m[2] !== '..' && !ITSELF.test(m[1]!) ? `${m[1]}/${m[2]}` : null;
}
/** Only half a name: a project without its owner, or a person. `who`: it can only be a person or a group. */
export function wordOf(text: string): { word: string; who: boolean } | null {
  const t = bare(text),
    who = /^https:\/\/github\.com\/(?:(?:orgs|users)\/)?([a-z\d][a-z\d-]{0,38})(?:[/?#].*)?$/i.exec(t);
  if (projectOf(text)) return null;
  if (who) return ITSELF.test(who[1]!) ? null : { word: who[1]!, who: true };
  return /^[\w.-]{2,60}$/.test(t) && /[a-z\d]/i.test(t) ? { word: t, who: false } : null;
}
