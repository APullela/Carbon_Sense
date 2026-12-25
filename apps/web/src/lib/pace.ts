import type { Found } from '@cs/repeats';
const DAY = 864e5;
/**
 * How long a project's repeats would run in a month, if the next weeks look like the ones we read. Less than a week or too few repeats say nothing
 * about a month, so then there's no answer.
 */
export function pace(f: Pick<Found, 'checks' | 'repeats'>) {
  const at = f.checks.map((r) => Date.parse(r.at)),
    days = at.length ? (Math.max(...at) - Math.min(...at)) / DAY : 0,
    secs = f.repeats.reduce((s, r) => s + r.run.secs, 0);
  if (days < 7 || f.repeats.length < 5 || !secs) return null;
  return { days: Math.round(days), runs: Math.round((f.repeats.length / days) * 30), secs: (secs / days) * 30 };
}
/** A guess about a month shouldn't look exact to the minute. */
export const roughly = (secs: number) => {
  const h = Math.round(secs / 3600),
    m = Math.round(secs / 600) * 10;
  if (!m) return 'less than 5 minutes';
  return `about ${h > 1 ? `${h.toLocaleString('en-US')} hours` : m > 55 ? 'an hour' : `${m} minutes`}`;
};
