import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Language, Parser } from 'web-tree-sitter';
import type { Tools } from './index.ts';
const req = createRequire(import.meta.url),
  wasm = (p: string) => readFile(req.resolve(p));
/** The same parsers the browser uses, for tests and for the helper. */
export async function nodeTools(): Promise<Tools> {
  await Parser.init();
  const [python, javascript, typescript, tsx, java] = await Promise.all(
    [
      'tree-sitter-python/tree-sitter-python.wasm',
      'tree-sitter-javascript/tree-sitter-javascript.wasm',
      'tree-sitter-typescript/tree-sitter-typescript.wasm',
      'tree-sitter-typescript/tree-sitter-tsx.wasm',
      'tree-sitter-java/tree-sitter-java.wasm',
    ].map(async (p) => Language.load(await wasm(p))),
  );
  return {
    parser: new Parser(),
    langs: { python: python!, javascript: javascript!, typescript: typescript!, tsx: tsx!, java: java! },
  };
}
