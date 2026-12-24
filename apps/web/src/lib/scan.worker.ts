/// <reference lib="webworker" />
import { Language, Parser } from 'web-tree-sitter';
import { scan, type Finding, type SourceFile, type Tools } from '@cs/scan';
export type Say =
  | { kind: 'progress'; done: number; all: number; path: string }
  | { kind: 'done'; found: Finding[]; ms: number; skipped: { path: string; why: string }[] }
  | { kind: 'error'; message: string };
let tools: Promise<Tools> | null = null;
async function load(): Promise<Tools> {
  await Parser.init({ locateFile: () => '/ts/web-tree-sitter.wasm' });
  const [python, javascript, typescript, tsx] = await Promise.all(
    ['python', 'javascript', 'typescript', 'tsx'].map((n) => Language.load(`/ts/${n}.wasm`)),
  );
  return {
    parser: new Parser(),
    langs: { python: python!, javascript: javascript!, typescript: typescript!, tsx: tsx! },
  };
}
const say = (m: Say) => postMessage(m);
addEventListener('message', (e: MessageEvent<{ files: SourceFile[]; size: number; locks?: string[] }>) => {
  void (async () => {
    try {
      const skipped: { path: string; why: string }[] = [],
        t = performance.now(),
        ready = await (tools ??= load()),
        found = await scan(e.data.files, ready, {
          size: e.data.size,
          locks: e.data.locks,
          skip: (path, why) => skipped.push({ path, why }),
          progress: (done, all, path) => say({ kind: 'progress', done, all, path }),
        });
      say({ kind: 'done', found, ms: performance.now() - t, skipped });
    } catch (x) {
      tools = null;
      say({ kind: 'error', message: x instanceof Error ? x.message : 'It stopped.' });
    }
  })();
});
