// The gate stands in front of a check and asks one question: did this check already pass on exactly these files?
// If it isn't sure, the check runs. It never stops a check because of its own mistake.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CODE = new Set(['push', 'pull_request', 'merge_group', 'schedule', 'workflow_dispatch']),
  DAY = 864e5;

/**
 * Did this one job do all of its work in that run? A run the gate has skipped ends well too, and its steps show up as skipped. So one
 * skipped step is enough to not count on it.
 */
export function jobRan(jobs, id, name = '') {
  const mine = jobs.filter((j) =>
    name
      ? j.name === name
      : j.name === id || j.name.startsWith(`${id} (`) || j.name.endsWith(` / ${id}`) || j.name.includes(` / ${id} (`),
  );
  return (
    mine.length > 0 &&
    mine.every((j) => j.conclusion === 'success' && !(j.steps ?? []).some((s) => s.conclusion === 'skipped'))
  );
}

/** `get` asks GitHub. Gives { needed, why, url }. */
export async function decide({ get, tree, env, freshDays, job, now }) {
  const yes = (why) => ({ needed: true, why, url: '' });
  if (!tree) return yes('This folder isn’t a git project yet. Put the gate after the checkout step.');
  if (Number(env.GITHUB_RUN_ATTEMPT) > 1) return yes('Somebody asked for this run again.');
  if (env.GITHUB_EVENT_NAME === 'workflow_dispatch') return yes('Somebody started this by hand.');
  // A timer is often there to notice what changed outside the files, such as a new list of security holes.
  if (env.GITHUB_EVENT_NAME === 'schedule') return yes('A timer started this, so it always runs.');
  if (!(freshDays > 0)) return yes('fresh-days has to be a number above 0.');
  const repo = `repos/${env.GITHUB_REPOSITORY}/actions`,
    me = await get(`${repo}/runs/${env.GITHUB_RUN_ID}`),
    { workflow_runs: runs } = await get(`${repo}/workflows/${me.workflow_id}/runs?status=success&per_page=100`),
    at = (r) => Date.parse(r.run_started_at ?? r.created_at),
    same = runs
      .filter((r) => r.id !== me.id && CODE.has(r.event) && r.head_commit?.tree_id === tree)
      .sort((a, b) => at(b) - at(a)),
    recent = same.filter((r) => now - at(r) <= freshDays * DAY);
  if (!same.length) return yes('It hasn’t passed on these files before.');
  if (!recent.length) return yes(`It passed on these files, but more than ${freshDays} days ago.`);
  for (const r of recent.slice(0, 30)) {
    const { jobs } = await get(`${repo}/runs/${r.id}/jobs?per_page=100`);
    if (!jobRan(jobs, env.GITHUB_JOB, job)) continue;
    const t = new Date(at(r)).toISOString();
    return {
      needed: false,
      why: `It already passed on exactly these files, on ${t.slice(0, 10)} at ${t.slice(11, 16)} UTC.`,
      url: r.html_url,
    };
  }
  return yes('We found no earlier run in which every step of this job ran.');
}

async function main() {
  const env = process.env,
    // GitHub keeps the dash in the names of settings.
    set = (k) => (env[`INPUT_${k.toUpperCase()}`] ?? '').trim(),
    get = async (path) => {
      const r = await fetch(`${env.GITHUB_API_URL}/${path}`, {
        headers: {
          authorization: `Bearer ${set('token')}`,
          accept: 'application/vnd.github+json',
          'user-agent': 'carbonsense-gate',
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
      return r.json();
    };
  let tree = '',
    out;
  try {
    tree = execFileSync('git', ['rev-parse', '--verify', 'HEAD^{tree}'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // No project here. decide() says so.
  }
  try {
    out = await decide({ get, tree, env, freshDays: Number(set('fresh-days')), job: set('job'), now: Date.now() });
  } catch (e) {
    const hint = /403|404/.test(e.message) ? ' Add “permissions: actions: read” to the job.' : '';
    out = { needed: true, why: `The gate couldn’t look it up (${e.message}).${hint}`, url: '' };
  }
  const say = `${out.needed ? 'Running the check.' : 'Skipping the check.'} ${out.why}`;
  console.log(say);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `needed=${out.needed}\nwhy=${out.why}\n`);
  if (env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      `**CarbonSense gate:** ${say}${out.url ? ` [See that run](${out.url})` : ''}\n`,
    );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
