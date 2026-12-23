// Saves a fresh copy of the grid for the site to open with. Run: node packages/grid/make-last-good.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fromTeam } from './src/team.ts';
const file = process.argv[2],
  base = process.env.GRID_API_BASE ?? 'https://eight04hacks-api.onrender.com/api/v1';
const raw = file
  ? JSON.parse(readFileSync(file, 'utf8'))
  : await (await fetch(`${base}/grid/status`, { signal: AbortSignal.timeout(70_000) })).json();
writeFileSync(new URL('../../data/last-good.json', import.meta.url), JSON.stringify(fromTeam(raw), null, 1) + '\n');
console.log('Saved data/last-good.json');
