// Clicks every cabin where it really is in 3D. Needs `npm run dev`, because the finished site has no testing tools in it.
import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }),
  p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(`http://localhost:${process.env.PORT ?? 3040}/`);
await p.waitForFunction(() => window.ride?.debug().on);
await p.waitForTimeout(3000);
let ok = 0,
  all = 0;
for (const [kind, id] of [
  ['hours', 'start'],
  ['give', 'give'],
]) {
  await p.evaluate(
    (i) => window.scrollTo({ top: window.ride.debug().stops.find((s) => s.id === i).at, behavior: 'instant' }),
    id,
  );
  await p.waitForTimeout(1200);
  for (let i = 0; i < 8; i++) {
    await p.mouse.move(700, 880);
    const at = await p.evaluate(([k, n]) => window.ride.cabin(k, n), [kind, i]);
    all++;
    if (at.y < 80 || at.y > 895) {
      console.log(kind, i, 'is off the screen', Math.round(at.y));
      continue;
    }
    await p.mouse.move(at.x, at.y);
    await p.waitForTimeout(60);
    const now = await p.evaluate(([k, n]) => window.ride.cabin(k, n), [kind, i]);
    await p.mouse.click(now.x, now.y);
    await p.waitForTimeout(80);
    const on = await p.locator(`#${id} .cab`).nth(i).getAttribute('aria-pressed');
    if (on === 'true') ok++;
    else console.log(kind, i, 'did not answer at', Math.round(now.x), Math.round(now.y));
  }
}
console.log(`${ok} of ${all} cabins picked with the mouse in 3D`);
await b.close();
