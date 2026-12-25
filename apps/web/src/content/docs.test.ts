import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { expect, test } from 'vitest';
const root = join(__dirname, '../../../..'),
  guides = [
    'README.md',
    ...['docs', 'docs/explain'].flatMap((d) => readdirSync(join(root, d)).map((f) => `${d}/${f}`)),
  ].filter((f) => f.endsWith('.md'));
test('every file that a guide names still exists', () => {
  const names = new Set(
      execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
        .split('\n')
        .map((f) => basename(f)),
    ),
    gone: string[] = [];
  for (const g of guides) {
    const text = readFileSync(join(root, g), 'utf8');
    // This report names files of other people's projects.
    if (!g.endsWith('scanner-on-real-code.md'))
      for (const [, f] of text.matchAll(/`([\w./-]+\.(?:tsx?|mjs|json|py|md))`/g))
        if (!existsSync(join(root, f!)) && !names.has(basename(f!))) gone.push(`${g}: ${f}`);
    for (const [, f] of text.matchAll(/\]\((?!https?:|#)([^)#]+)/g))
      if (!existsSync(join(root, dirname(g), f!))) gone.push(`${g}: ${f}`);
  }
  expect(gone).toEqual([]);
});
