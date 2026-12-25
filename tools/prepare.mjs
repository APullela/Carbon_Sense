// Copies the code readers next to the site, and turns the sample project into one file the site can load.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url),
  root = fileURLToPath(new URL('..', import.meta.url)),
  to = join(root, 'apps/web/public/ts');
mkdirSync(to, { recursive: true });
for (const [from, name] of [
  ['web-tree-sitter/web-tree-sitter.wasm', 'web-tree-sitter.wasm'],
  ['tree-sitter-python/tree-sitter-python.wasm', 'python.wasm'],
  ['tree-sitter-javascript/tree-sitter-javascript.wasm', 'javascript.wasm'],
  ['tree-sitter-typescript/tree-sitter-typescript.wasm', 'typescript.wasm'],
  ['tree-sitter-typescript/tree-sitter-tsx.wasm', 'tsx.wasm'],
  ['tree-sitter-java/tree-sitter-java.wasm', 'java.wasm'],
])
  copyFileSync(req.resolve(from), join(to, name));
const base = join(root, 'sample/lemonade'),
  walk = (d) =>
    readdirSync(d)
      .sort()
      .flatMap((n) => {
        const p = join(d, n);
        return n === '__pycache__' ? [] : statSync(p).isDirectory() ? walk(p) : [p];
      }),
  out = join(root, 'apps/web/src/content/lemonade.json'),
  next =
    JSON.stringify(
      walk(base).map((p) => ({ path: relative(base, p).split(sep).join('/'), text: readFileSync(p, 'utf8') })),
      null,
      1,
    ) + '\n';
let was = '';
try {
  was = readFileSync(out, 'utf8');
} catch {
  /* first time */
}
if (was !== next) writeFileSync(out, next);
