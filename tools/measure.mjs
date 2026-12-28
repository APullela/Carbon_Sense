// Measures the finished site: how fast it shows, what jumps, how smooth it is, and whether every word can be read.
// Start the site first (npm run build -w apps/web, then npm start -w apps/web), and then: node tools/measure.mjs 3000
// One part only: node tools/measure.mjs 3000 smooth, or speed, words or pages. Never measure smooth while something else is running.
import { chromium } from '@playwright/test';
const port = process.argv[2] ?? 3000,
  site = `http://localhost:${port}`,
  PAGES = '/ /repeats /scan /clean-hours /home /learn /demo /club /how-we-know /about /privacy'.split(' '),
  SCENES = 'start projects reveal gate reads proof clean give yours'.split(' '),
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** A phone on a slow connection: 1.6 Mbit a second, 150 ms away, four times slower than this computer. */
async function slowPhone(path) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
    p = await c.newPage(),
    dev = await c.newCDPSession(p);
  let bytes = 0;
  await dev.send('Network.enable');
  await dev.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: 1.6e6 / 8,
    uploadThroughput: 750e3 / 8,
  });
  await dev.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  dev.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
  await p.addInitScript(() => {
    window.shown = 0;
    window.jumped = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.shown = e.startTime))).observe({
      type: 'largest-contentful-paint',
      buffered: true,
    });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => e.hadRecentInput || (window.jumped += e.value)),
    ).observe({ type: 'layout-shift', buffered: true });
  });
  await p.goto(site + path, { waitUntil: 'load' });
  await wait(2500);
  const [shown, jumped] = await p.evaluate(() => [window.shown, window.jumped]);
  await c.close();
  return `${path.padEnd(14)} main words after ${Math.round(shown)} ms, jumps ${jumped.toFixed(3)}, ${Math.round(bytes / 1024)} KB`;
}
/** How long every picture took while the first page scrolls down, and while the mouse moves. */
async function smooth() {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto(site);
  await wait(3500);
  const dev = await p.context().newCDPSession(p);
  await p.evaluate(() => {
    window.took = [];
    let last = performance.now();
    const see = (t) => {
      window.took.push(t - last);
      last = t;
      requestAnimationFrame(see);
    };
    requestAnimationFrame(see);
  });
  for (let i = 0; i < 12; i++) {
    await dev.send('Input.synthesizeScrollGesture', {
      x: 700,
      y: 450,
      yDistance: -900,
      speed: 1100,
      gestureSourceType: 'mouse',
      preventFling: true,
    });
    await wait(700);
  }
  const t = (await p.evaluate(() => window.took.slice(2))).sort((a, b) => a - b),
    at = (x) => t[Math.floor(t.length * x)].toFixed(1);
  await p.close();
  return `${t.length} pictures: middle ${at(0.5)} ms, 99 of 100 under ${at(0.99)} ms, ${t.filter((x) => x > 25).length} took longer than 25 ms`;
}
/** Each line of words against the pixels really behind it. The words are made invisible, and the page is pictured without them. */
async function lines(width, height, path, scenes) {
  const c = await browser.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600 }),
    p = await c.newPage(),
    reader = await c.newPage(),
    found = [];
  await p.bringToFront();
  await p.goto(site + path);
  await wait(path === '/' ? 3500 : 2200);
  const look = async (tag) => {
    const lines = await p.evaluate(() => {
      const out = [],
        // Nothing shows through the bar at the top, so words behind it aren't read there.
        bar = document.querySelector('.nav')?.getBoundingClientRect().bottom ?? 0,
        walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) {
        const e = n.parentElement,
          s = getComputedStyle(e);
        if (!n.data.trim() || e.closest('.vh, .btn, .file, details:not([open]) > :not(summary)')) continue;
        let see = s.visibility === 'hidden' ? 0 : 1;
        for (let x = e; x; x = x.parentElement) see *= +getComputedStyle(x).opacity;
        if (see < 0.95) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const q of r.getClientRects())
          if (
            q.width > 4 &&
            q.top >= bar &&
            q.bottom < innerHeight &&
            q.left >= 0 &&
            q.right <= innerWidth &&
            // Words under the menu, or outside a box that scrolls, can't be seen.
            [0.1, 0.5, 0.9].every((k) => e.contains(document.elementFromPoint(q.x + q.width * k, q.y + q.height / 2)))
          )
            out.push([q.x, q.y, q.width, q.height, s.color, n.data.trim().slice(0, 34)]);
      }
      return out;
    });
    const bare = await p.addStyleTag({
        content:
          'main * { color: transparent !important; -webkit-text-fill-color: transparent !important; transition: none !important }',
      }),
      png = (await p.screenshot()).toString('base64');
    await bare.evaluate((e) => e.remove());
    found.push(
      ...(await reader.evaluate(
        async ([png, lines, tag]) => {
          const i = new Image();
          i.src = `data:image/png;base64,${png}`;
          await i.decode();
          const g = new OffscreenCanvas(i.width, i.height).getContext('2d'),
            one = (x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
            light = (r, g, b) => 0.2126 * one(r) + 0.7152 * one(g) + 0.0722 * one(b);
          g.drawImage(i, 0, 0);
          return lines.map(([x, y, w, h, color, words]) => {
            const text = light(...color.match(/[\d.]+/g).map(Number)),
              d = g.getImageData(x, y, w, h).data;
            let bad = 0;
            for (let k = 0; k < d.length; k += 4) {
              const back = light(d[k], d[k + 1], d[k + 2]);
              if ((Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05) < 4.5) bad++;
            }
            return { tag, words, bad: (400 * bad) / d.length };
          });
        },
        [png, lines, tag],
      )),
    );
  };
  if (path !== '/') {
    // Every other page from top to bottom, one window at a time.
    await p.evaluate(() =>
      document.querySelectorAll('main details').forEach((d) => (d.removeAttribute('name'), (d.open = true))),
    );
    await wait(600);
    for (let y = 0; ; y += height * 0.8) {
      const end = await p.evaluate((y) => {
        scrollTo({ top: y, behavior: 'instant' });
        return y + innerHeight >= document.documentElement.scrollHeight;
      }, y);
      await wait(700);
      await look(path);
      if (end) break;
    }
    await c.close();
    const bad = found.filter((x) => x.bad > 0);
    return `${path} at ${width}: ${found.length} lines of words, ${bad.length} with a pixel under 4.5 to 1${bad
      .slice(0, 8)
      .map((x) => `\n    "${x.words}", ${x.bad.toFixed(1)}% of its box`)
      .join('')}`;
  }
  for (const id of scenes) {
    await p.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: 'instant' }), id);
    await wait(2600);
    await look(id);
    // Eight places on the way to the next part. The camera arrives first, or the words and what is behind them would be from two moments.
    for (const far of [0.05, 0.1, 0.17, 0.26, 0.38, 0.52, 0.68, 0.85]) {
      const there = await p.evaluate(
        ([id, far]) => {
          const a = document.getElementById(id),
            all = [...document.querySelectorAll('.stop')],
            next = all[all.indexOf(a) + 1],
            // Where the menu stops for a part.
            stop = (e) => Math.max(0, e.offsetTop - parseFloat(getComputedStyle(e).scrollMarginTop));
          if (next) scrollTo({ top: stop(a) + (stop(next) - stop(a)) * far, behavior: 'instant' });
          return !!next;
        },
        [id, far],
      );
      if (!there) break;
      await wait(650);
      await look(`${id}, flying ${far}`);
    }
  }
  await c.close();
  return found;
}
async function contrast(width, height, path = '/') {
  if (path !== '/') return lines(width, height, path);
  // The first page takes longest, so three windows share its parts.
  const found = (await Promise.all([0, 3, 6].map((i) => lines(width, height, path, SCENES.slice(i, i + 3))))).flat();
  const say = (still) => {
    const all = found.filter((x) => x.tag.includes('flying') !== still),
      bad = all.filter((x) => x.bad > 0);
    return `${all.length} lines of words, ${bad.length} with a pixel under 4.5 to 1 behind them${bad.map((x) => `\n    ${x.tag}: "${x.words}", ${x.bad.toFixed(1)}% of its box`).join('')}`;
  };
  return `${width} wide\n  at rest: ${say(true)}\n  while lights fly: ${say(false)}`;
}
// Smoothness goes first and alone, so nothing else slows it down.
const only = process.argv[3];
if (!only || only === 'smooth') console.log(await smooth());
if (!only || only === 'speed')
  for (let i = 0; i < PAGES.length; i += 2)
    console.log((await Promise.all(PAGES.slice(i, i + 2).map(slowPhone))).join('\n'));
if (!only || only === 'words') console.log((await Promise.all([contrast(1440, 900), contrast(390, 844)])).join('\n'));
if (!only || only === 'pages')
  for (let i = 1; i < PAGES.length; i += 3)
    console.log(
      (await Promise.all(PAGES.slice(i, i + 3).flatMap((x) => [contrast(1440, 900, x), contrast(390, 844, x)]))).join(
        '\n',
      ),
    );
await browser.close();
