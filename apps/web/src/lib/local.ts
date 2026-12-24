import type { Edit, SourceFile } from '@cs/scan';
import type { Range } from '@cs/energy';
export type Hello = { folder: string; name: string; scripts: string[]; git: boolean; machine: string; runs: number };
export type Proof = {
  answer: 'proved' | 'no-difference' | 'worse';
  runs: number;
  before: Range;
  after: Range;
  percent: Range;
  how: 'measured' | 'estimated';
  machine: string;
  at: string;
  pairs: [number, number][];
  wall: { before: number; after: number };
  fix: string;
};
export type Step =
  | { kind: 'copy' }
  | { kind: 'check'; which: 'before' | 'after' }
  | { kind: 'run'; done: number; all: number; left: number }
  | { kind: 'broken'; which: 'before' | 'after'; tail: string; late: boolean }
  | { kind: 'done'; proof: Proof }
  | { kind: 'error'; message: string };
type Change = { file: string; edits: Edit[] };
/** The helper opens this page with today's token after the #. We keep it for this tab only and clean the address. */
export function token() {
  if (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return '';
  const m = /#t=([\w-]{20,})/.exec(location.hash);
  try {
    if (m) {
      sessionStorage.setItem('cs-token', m[1]!);
      history.replaceState(null, '', location.pathname);
    }
    return m?.[1] ?? sessionStorage.getItem('cs-token') ?? '';
  } catch {
    return m?.[1] ?? '';
  }
}
const ask = (what: string, body?: object, signal?: AbortSignal) =>
  fetch(`/api/local/${what}`, {
    method: body ? 'POST' : 'GET',
    signal,
    headers: { 'x-carbonsense-token': token(), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
async function good<T>(r: Response): Promise<T> {
  const v = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(v.error ?? 'The helper didn’t answer.');
  return v;
}
export const hello = async (): Promise<Hello | null> => {
  if (!token()) return null;
  try {
    return await good<Hello>(await ask('hello', undefined, AbortSignal.timeout(4000)));
  } catch {
    return null;
  }
};
export const files = async () =>
  good<{ files: SourceFile[]; all: number; locks?: string[] }>(
    await ask('files', undefined, AbortSignal.timeout(60_000)),
  );
export const branch = async (changes: Change[], message: string) =>
  good<{ branch: string; commit: string }>(await ask('branch', { yes: true, changes, message }));
export async function* prove(
  folder: string,
  command: string,
  changes: Change[],
  signal: AbortSignal,
): AsyncGenerator<Step> {
  const r = await ask('prove', { yes: true, folder, command, changes }, signal);
  if (!r.ok || !r.body) {
    await good(r);
    return;
  }
  const rd = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let left = '',
    last = '';
  for (;;) {
    const { done, value } = await rd.read();
    left += value ?? '';
    const lines = left.split('\n');
    left = lines.pop()!;
    for (const l of lines)
      if (l) {
        const s = JSON.parse(l) as Step;
        last = s.kind;
        yield s;
      }
    if (!done) continue;
    // The answer ended in the middle. Without this the page would show the last run forever.
    if (!['done', 'broken', 'error'].includes(last))
      throw new Error('The helper stopped. Start it again in the Terminal, then try once more.');
    return;
  }
}
