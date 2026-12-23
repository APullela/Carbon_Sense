// Steps through the first two seconds, and a trip to flat and back. Pictures go to shots/open-*.png
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }),
  p = await b.newPage({ viewport: { width: 1440, height: 900 } }),
  errs = [];
p.on('pageerror', (e) => errs.push(e.message));
const c = await p.context().newCDPSession(p);
const shots = [];
c.on('Page.screencastFrame', (f) => {
  shots.push([f.metadata.timestamp, f.data]);
  c.send('Page.screencastFrameAck', { sessionId: f.sessionId });
});
await c.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: 720 });
await p.goto(`http://localhost:${process.env.PORT ?? 3040}/`);
await p.waitForTimeout(2600);
await c.send('Page.stopScreencast');
const { writeFileSync } = await import('node:fs');
const t0 = shots[0][0];
let last = -1,
  k = 0;
for (const [t, d] of shots) {
  const s = t - t0;
  if (s - last > 0.13 && k < 16) {
    writeFileSync(`shots/open-${String(k).padStart(2, '0')}.png`, Buffer.from(d, 'base64'));
    last = s;
    k++;
  }
}
console.log('frames', shots.length, 'kept', k);
await p.click('.flatbtn');
await p.waitForTimeout(600);
await p.screenshot({ path: 'shots/fold.png' });
await p.waitForTimeout(1000);
console.log(
  'view',
  await p.evaluate(() => [
    document.documentElement.dataset.view,
    scrollY,
    document.querySelector('main').getAttribute('style'),
  ]),
);
await p.screenshot({ path: 'shots/flat-start.png' });
console.log('errors', errs);
await b.close();
