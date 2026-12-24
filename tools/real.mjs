// Runs the scanner over folders of code that we didn't write, and prints every find. It only reads.
// node tools/real.mjs python=/path/to/python/library npm=/path/to/npm
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { langOf, minified, scan } from '../packages/scan/src/index.ts';
import { nodeTools } from '../packages/scan/src/node.ts';
const SKIP = /^(test|tests|idlelib|lib2to3|site-packages|__pycache__|\.git)$/,
  walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
      const p = join(dir, f.name);
      if (f.isDirectory()) return SKIP.test(f.name) ? [] : walk(p);
      return f.isFile() && langOf(f.name) && !/\.d\.[mc]?ts$|\.ya?ml$/.test(f.name) && statSync(p).size < 400_000
        ? [p]
        : [];
    }),
  tools = await nodeTools();
for (const [name, dir] of process.argv.slice(2).map((a) => a.split('='))) {
  // Our scanner leaves out node_modules, because in your project that's other people's code. Here other people's code is the point.
  const files = walk(dir)
      .map((p) => ({ path: relative(dir, p).replaceAll('node_modules', 'packages'), text: readFileSync(p, 'utf8') }))
      .filter((f) => !minified(f.text)),
    lines = files.reduce((n, f) => n + f.text.split('\n').length, 0),
    skipped = [],
    found = await scan(files, tools, { skip: (p, why) => skipped.push(`${p}: ${why}`) });
  console.log(`\n${name}: ${files.length} files, ${lines} lines, ${found.length} finds, ${skipped.length} skipped`);
  for (const s of skipped) console.log(`  skipped ${s}`);
  for (const f of found) console.log(`  ${f.rule}  ${f.file}:${f.line}  ${f.code.split('\n')[0].trim().slice(0, 90)}`);
}
