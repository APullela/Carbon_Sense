// Pictures of every stop. node tools/shoot.mjs [width height] [stop ids] [--flat] [--browser=webkit]
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const a = process.argv.slice(2),
  n = a.filter((x) => /^\d+$/.test(x)).map(Number),
  W = n[0] ?? 1440,
  H = n[1] ?? 900,
  flat = a.includes('--flat'),
  name = a.find((x) => x.startsWith('--browser='))?.slice(10) ?? 'chrome',
  ids = a.filter((x) => /^[a-z]+$/.test(x));
const b =
  name === 'webkit'
    ? await webkit.launch()
    : name === 'firefox'
      ? await firefox.launch()
      : await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: W < 500 ? 2 : 1, hasTouch: W < 500 });
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300));
});
mkdirSync('shots', { recursive: true });
await p.goto(`http://localhost:${process.env.PORT ?? 3040}/${flat ? '?flat' : ''}`);
await p.waitForTimeout(4200);
console.log('view', await p.evaluate(() => document.documentElement.dataset.view));
for (const id of ids.length ? ids : ['start', 'now', 'wasted', 'clean', 'home', 'proof', 'made', 'give']) {
  await p.evaluate(
    ([i, f]) => {
      const s = window.ride?.debug().stops.find((x) => x.id === i);
      window.scrollTo({ top: f ? document.getElementById(i).offsetTop : s.at, behavior: 'instant' });
    },
    [id, flat],
  );
  await p.waitForTimeout(750);
  await p.screenshot({ path: `shots/${name}-${W}-${flat ? 'flat-' : ''}${id}.png` });
}
console.log(
  JSON.stringify(
    await p.evaluate(() => {
      const d = window.ride?.debug();
      return (
        d && {
          fps: d.fps,
          ms: d.ms,
          calls: d.calls,
          triangles: d.triangles,
          dpr: d.dpr,
          total: d.total,
          stops: d.stops.map((s) => [s.id, Math.round(s.at)]),
        }
      );
    }),
  ),
);
await b.close();
