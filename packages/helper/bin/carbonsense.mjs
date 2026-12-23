#!/usr/bin/env node
// Uses the bundled copy when there is one. Inside this repo it runs the source, so a change shows up right away.
import { existsSync } from 'node:fs';
const src = new URL('../src/main.ts', import.meta.url),
  dist = new URL('../dist/main.mjs', import.meta.url);
const { main } = await import(existsSync(src) ? src : dist);
process.exitCode = await main(process.argv.slice(2));
