// Measures the sample project's fixes on this computer, one after another, and saves what really happened. Run it with nothing heavy open.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { apply, scan } from '../packages/scan/src/index.ts';
import { nodeTools } from '../packages/scan/src/node.ts';
import { prove } from '../packages/helper/src/prove.ts';
const root = fileURLToPath(new URL('..', import.meta.url)),
  files = JSON.parse(readFileSync(root + 'apps/web/src/content/lemonade.json', 'utf8')),
  found = await scan(files, await nodeTools()),
  out = [];
void apply;
for (const f of found.filter((x) => x.fix && x.file.endsWith('.py') && !x.file.endsWith('stand.py')))
  for await (const s of prove(root + 'sample/lemonade', 'npm run busy', [{ file: f.file, edits: f.fix.edits }]))
    if (s.kind === 'done') {
      out.push({ id: f.id, rule: f.rule, file: f.file, command: 'npm run busy', proof: s.proof });
      console.log(f.rule, s.proof.answer, s.proof.how, s.proof.percent, s.proof.before.middle, s.proof.after.middle);
    } else if (s.kind === 'broken' || s.kind === 'error') console.log(f.rule, s);
writeFileSync(root + 'data/sample-proofs.json', JSON.stringify(out, null, 1) + '\n');
