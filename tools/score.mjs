// Runs the scanner on its test set and saves the real score for the How we know page.
import { readFileSync, writeFileSync } from 'node:fs';
import { scan } from '../packages/scan/src/index.ts';
import { nodeTools } from '../packages/scan/src/node.ts';
import { CASES } from '../packages/scan/src/testset.ts';
const tools = await nodeTools(),
  missed = [],
  fooled = [];
for (const c of CASES) {
  const f = await scan([{ path: c.path, text: c.code }], tools, { size: c.size ?? 1 });
  if (c.waste && !f.some((x) => x.rule === c.rule)) missed.push(c.name);
  if (!c.waste && f.length) fooled.push(c.name);
}
const waste = CASES.filter((c) => c.waste).length,
  out = new URL('../data/scan-score.json', import.meta.url),
  next =
    JSON.stringify(
      {
        waste,
        found: waste - missed.length,
        traps: CASES.length - waste,
        fooled: fooled.length,
        missed,
        fooledBy: fooled,
      },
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
console.log(
  `Scanner: found ${waste - missed.length} of ${waste}, fooled by ${fooled.length} of ${CASES.length - waste} traps`,
);
