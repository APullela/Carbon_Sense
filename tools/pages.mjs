// Pictures of the app pages: node tools/pages.mjs 1440,390 /repeats /learn     Files go to shots/page-<name>-<width>.png
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const [ws = '1440', ...paths] = process.argv.slice(2),
  b = await chromium.launch({ channel: 'chrome' }),
  base = `http://localhost:${process.env.PORT ?? 3040}`;
await Promise.all(
  ws.split(',').map(async (w) => {
    const p = await b.newPage({ viewport: { width: +w, height: +w < 700 ? 844 : 900 } }),
      bad = [];
    p.on('pageerror', (e) => bad.push(e.message));
    p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 300)));
    for (const path of paths) {
      await p.goto(base + path);
      await p.waitForTimeout(700);
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await p.screenshot({
        path: `shots/page-${(path.slice(1) || 'start').replace(/\W/g, '-')}-${w}.png`,
        fullPage: true,
      });
      console.log(w, path, wide > 0 ? `TOO WIDE by ${wide}` : 'ok', bad.splice(0).join(' | '));
    }
  }),
);
await b.close();
