import { within } from './within.ts';
/** GitHub is out of reach or has had enough of us. It says nothing about the project. */
export class NoAnswer extends Error {}
/** The part of GitHub that hands out single files counts too, and doesn't say when it starts over. */
export const ENOUGH =
  'GitHub gave your internet connection as many files as it wants to for now. Try again in a few minutes.';
const time = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** Asks GitHub from this browser, and puts everything that can go wrong into words. `is` tells a real answer from any other. */
export async function askGitHub<T>(
  path: string,
  signal: AbortSignal,
  is: (x: Partial<T> | null) => unknown,
  or: string,
): Promise<T> {
  const both = within(20_000, signal),
    quiet = (e: unknown): never => {
      if (signal.aborted) throw e;
      throw new NoAnswer(`GitHub didn’t answer. Check your internet and try again.`);
    },
    // A path that begins with a slash isn't inside a project.
    r = await fetch(`https://api.github.com${path[0] === '/' ? path : `/repos/${path}`}`, {
      signal: both,
      headers: { accept: 'application/vnd.github+json' },
    }).catch(quiet);
  // There is a project, and nobody has put a file in it.
  if (r.status === 409) throw new Error('This project is still empty.');
  if (r.status === 404) throw new Error('GitHub can’t find a public project with that name.');
  if (r.status === 403 || r.status === 429) {
    const back = Number(r.headers.get('x-ratelimit-reset'));
    throw new NoAnswer(
      `GitHub lets one internet connection ask 60 times an hour, and yours is used up. ${
        back * 1000 > Date.now() ? `You can ask again at ${time(back)}.` : 'Try again later.'
      } ${or}`.trim(),
    );
  }
  if (!r.ok) throw new NoAnswer(`GitHub answered ${r.status}. Try again.`);
  const x = (await r.json().catch((e: unknown) => (both.aborted ? quiet(e) : null))) as T | null;
  // The Wi-Fi of a school or an event sometimes answers with its own login page.
  if (!is(x)) throw new NoAnswer('Something other than GitHub answered. Does your Wi-Fi want you to log in first?');
  return x as T;
}
