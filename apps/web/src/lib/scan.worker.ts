/// <reference lib="webworker" />
import { Language, Parser } from 'web-tree-sitter';
import { langOf, scan, type Finding, type Lang, type SourceFile, type Tools } from '@cs/scan';
export type Say =
  | { kind: 'progress'; done: number; all: number; path: string }
  | { kind: 'done'; found: Finding[]; ms: number; skipped: { path: string; why: string }[] }
  | { kind: 'error'; message: string };
type Code = Exclude<Lang, 'actions'>;
let started: Promise<Parser> | null = null;
const loaded = new Map<Code, Promise<Language>>();
/** The largest language is over a megabyte, so only those in this project are fetched. */
async function load(files: SourceFile[]): Promise<Tools> {
  const need = new Set(files.map((f) => langOf(f.path)));
  need.delete('actions');
  need.delete(null);
  const parser = (started ??= Parser.init({ locateFile: () => '/ts/web-tree-sitter.wasm' }).then(() => new Parser()));
  const ready = await parser;
  return {
    parser: ready,
    langs: Object.fromEntries(
      await Promise.all(
        [...(need as Set<Code>)].map(async (n) => {
          if (!loaded.has(n)) loaded.set(n, Language.load(`/ts/${n}.wasm`));
          return [n, await loaded.get(n)!] as const;
        }),
      ),
    ),
  };
}
const say = (m: Say) => postMessage(m);
addEventListener(
  'message',
  (e: MessageEvent<{ files: SourceFile[]; size: number; locks?: string[]; whole?: boolean }>) => {
    void (async () => {
      try {
        const skipped: { path: string; why: string }[] = [],
          t = performance.now(),
          ready = await load(e.data.files),
          found = await scan(e.data.files, ready, {
            size: e.data.size,
            locks: e.data.locks,
            whole: e.data.whole,
            skip: (path, why) => skipped.push({ path, why }),
            progress: (done, all, path) => say({ kind: 'progress', done, all, path }),
          });
        say({ kind: 'done', found, ms: performance.now() - t, skipped });
      } catch (x) {
        started = null;
        loaded.clear();
        say({ kind: 'error', message: x instanceof Error ? x.message : 'It stopped.' });
      }
    })();
  },
);
