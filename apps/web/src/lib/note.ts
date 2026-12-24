import type { Found } from '@cs/repeats';
const day = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
/** A workflow can have any name. In code marks it can't call anybody, start a link or break the list. */
const plain = (s: string) =>
  `\`${s
    .replace(/[`\s]+/g, ' ')
    .trim()
    .slice(0, 80)}\``;
/** A message for the people who run a project, with links they can open and what could be wrong. The visitor reads it and sends it, or doesn't. */
export function note(f: Pick<Found, 'checks' | 'repeats'> & { repo: string }, percent: string, running: string) {
  const m = f.repeats.length,
    some = f.repeats.slice(-3).reverse();
  return `**Some checks here run again on the same files**

${m} of the newest ${f.checks.length} code checks of ${f.repo} ran on files that had already passed the same check. That's ${percent}, and ${running} of running.

${m > some.length ? 'The newest three' : 'Here they are'}:

${some
  .map(
    ({ run, first }) =>
      `- ${plain(run.name)} on ${day.format(new Date(run.at))}: [this run](${run.url}), after [this one](${first.url}) had passed`,
  )
  .join('\n')}

This often happens after a merge. The change has passed its checks, and then the main branch runs them again.

One way to stop it is to ask first whether the check already passed on exactly these files. This does that: https://github.com/APullela/Carbon_Sense/tree/main/gate. Jobs that send or publish something should always run.

What could be wrong: we only compare files. We can't see what else a run is for, and a few of the first runs may not have ended when the second one started. Please open the links before you change anything.
`;
}
