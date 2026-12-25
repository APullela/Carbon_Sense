import { PROJECTS } from './lights/data';
import { askGitHub } from './github';
type Repo = { full_name: string; fork?: boolean };
/**
 * Somebody typed half a name. Which projects could it be? First the ones we know, then the person's own newest ones, then the best known on
 * GitHub with that word in their name. Whatever doesn't answer is left out.
 */
export async function guesses({ word, who }: { word: string; who: boolean }, signal: AbortSignal): Promise<string[]> {
  const w = word.toLowerCase(),
    known = who ? [] : PROJECTS.map((p) => p.repo).filter((r) => r.toLowerCase().includes(w)),
    ask = <T>(path: string, is: (x: Partial<T> | null) => unknown) => askGitHub<T>(path, signal, is, '');
  const [theirs, named] = await Promise.allSettled([
    // Only letters, numbers and dashes can be a person's name there.
    /^[a-z\d-]{1,39}$/i.test(word)
      ? ask<Repo[]>(`/users/${word}/repos?sort=pushed&per_page=12`, Array.isArray)
      : Promise.resolve([]),
    who
      ? Promise.resolve({ items: [] })
      : ask<{ items: Repo[] }>(`/search/repositories?q=${encodeURIComponent(`${word} in:name`)}&per_page=4`, (x) =>
          Array.isArray(x?.items),
        ),
  ]);
  signal.throwIfAborted();
  const own = theirs.status === 'fulfilled' ? theirs.value.filter((r) => !r.fork).map((r) => r.full_name) : [],
    found = named.status === 'fulfilled' ? named.value.items.map((r) => r.full_name) : [],
    all = [...known.slice(0, 2), ...own.slice(0, who ? 8 : 3), ...found];
  // Nobody has such a name, and nobody could tell us, are two different answers.
  if (!all.length)
    for (const r of [theirs, named])
      if (r.status === 'rejected' && !/can’t find/.test(String(r.reason))) throw r.reason;
  return [...new Map(all.map((r) => [r.toLowerCase(), r])).values()].slice(0, 8);
}
