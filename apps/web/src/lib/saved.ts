import type { Run } from '@cs/repeats';
/** One project's newest runs, written short: names, files and trees are said once, and each run points at them. */
export type Packed = {
  total: number;
  /** The runs a gate had stopped. */
  stopped: number[];
  flows: [number, string, string][];
  words: string[];
  /** id, flow, event, end, tree, seconds since 1970, how long it ran. The first four after `id` are places in the lists. */
  runs: number[][];
};
export function pack(runs: Run[], total: number, stopped: number[]): Packed {
  const flows: Packed['flows'] = [],
    words: string[] = [],
    word = (w: string) => (words.includes(w) ? words.indexOf(w) : words.push(w) - 1),
    flow = (r: Run) => {
      const i = flows.findIndex(([f, n, p]) => f === r.flow && n === r.name && p === r.path);
      return i < 0 ? flows.push([r.flow, r.name, r.path]) - 1 : i;
    };
  return {
    total,
    stopped,
    runs: runs.map((r) => [
      r.id,
      flow(r),
      word(r.event),
      word(r.end ?? ''),
      // Eight signs tell a few hundred trees apart.
      word(r.tree.slice(0, 8)),
      Date.parse(r.at) / 1000,
      r.secs,
    ]),
    flows,
    words,
  };
}
export const unpack = (repo: string, p: Packed): Run[] =>
  p.runs.map(([id, f, event, end, tree, at, secs]) => ({
    id: id!,
    flow: p.flows[f!]![0],
    name: p.flows[f!]![1],
    path: p.flows[f!]![2],
    event: p.words[event!]!,
    end: p.words[end!]! || null,
    tree: p.words[tree!]!,
    at: new Date(at! * 1000).toISOString(),
    secs: secs!,
    url: `https://github.com/${repo}/actions/runs/${id}`,
  }));
/** The name of a project's file in data/saved. */
export const fileOf = (repo: string) => repo.toLowerCase().replace('/', '__');
/** Names that many people still type. GitHub sends each of them on to the new one, checked on December 25, 2026. */
const MOVED: Record<string, string> = {
  'facebook/react': 'react/react',
  'sst/opencode': 'anomalyco/opencode',
  'mendableai/firecrawl': 'firecrawl/firecrawl',
  'robbyrussell/oh-my-zsh': 'ohmyzsh/ohmyzsh',
  'ohmyzsh/oh-my-zsh': 'ohmyzsh/ohmyzsh',
  'significant-gravitas/auto-gpt': 'significant-gravitas/autogpt',
  'torantulino/auto-gpt': 'significant-gravitas/autogpt',
  'logspace-ai/langflow': 'langflow-ai/langflow',
  'jmorganca/ollama': 'ollama/ollama',
};
/** What we read earlier, for the projects this site itself shows. One small file each, fetched only when GitHub doesn't answer. */
export async function saved(repo: string) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return null;
  const x = (await import(`@data/saved/${fileOf(MOVED[repo.toLowerCase()] ?? repo)}.json`).catch(() => null)) as {
    default: { on: string; repo: string } & Packed;
  } | null;
  if (!x) return null;
  const p = x.default;
  return { runs: unpack(p.repo, p), total: p.total, stopped: new Set(p.stopped), on: p.on };
}
