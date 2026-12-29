import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { listen, PATHS, test } from './help';

for (const path of PATHS) {
  test(`${path} opens cleanly at every size`, async ({ page }) => {
    const bad = listen(page);
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    // 320 is a small phone, and also 1280 wide at 400% zoom. 720 is a laptop at 200%.
    for (const width of [320, 390, 720, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(120);
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(wide, `${path} is ${wide}px too wide at ${width}`).toBeLessThanOrEqual(0);
    }
    expect(bad).toEqual([]);
  });

  test(`${path} has no serious accessibility problems`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the rules read the page, so one browser is enough');
    await page.goto(path);
    await page.waitForTimeout(1200);
    // The first page draws the ground on its canvas, which the rules can't read. So each part gets the same color as a background here.
    if (path === '/')
      await page.addStyleTag({
        content: 'html[data-lit] .story .stop{background:var(--band)!important}html .story .board{background:#0c1113}',
      });
    // What waits below the window for you to scroll there is shown now, so the rules read it too.
    await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'paused')
        .forEach((a) => a.cancel()),
    );
    // What fades in has to be there in full, or its words are skipped, or judged halfway.
    await page.waitForFunction(() =>
      document
        .getAnimations()
        // What follows the scroll has no end of its own. Only rows of dots do, never words.
        .filter((a) => a.timeline instanceof DocumentTimeline)
        .every((a) => a.playState === 'finished' || a.effect?.getComputedTiming().endTime === Infinity),
    );
    const r = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      r.violations.map(
        (v) =>
          `${v.impact} ${v.id}: ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(' '))
            .join(', ')}`,
      ),
    ).toEqual([]);
  });

  test(`${path} labels every grid number`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'same text everywhere');
    await page.goto(path);
    await page.waitForTimeout(500);
    const bare = await page.evaluate(() => {
      const label = /^(As of .+|Estimate|Forecast|From [A-Z][a-z]{2} \d{1,2}|Sample)$/,
        out: string[] = [];
      const walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!/\b(g per kWh|g, clean|g, dirty)\b/.test(n.parentElement!.textContent ?? '')) continue;
        if (
          ![...(n.parentElement!.closest('section, article, header, details')?.querySelectorAll('.tag') ?? [])].some(
            (t) => label.test(t.textContent!.trim()),
          )
        )
          out.push(n.textContent!.trim());
      }
      return out;
    });
    expect(bare).toEqual([]);
  });
}

test.describe('after an update of the site', () => {
  // The background worker would fetch the parts out of this test's sight.
  test.use({ serviceWorkers: 'block' });
  test('a page that was still open opens the next page anyway', async ({ page }) => {
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    // The parts the open page knows are gone, until it asks for a new copy of the page.
    let old = true,
      missed = 0;
    await page.route('**/_next/static/chunks/**', (r) => {
      if (!old) return r.continue();
      missed++;
      return r.fulfill({ status: 404, body: '' });
    });
    page.on('request', (r) => {
      if (r.isNavigationRequest()) old = false;
    });
    await page.locator('header a[href="/repeats"]').first().click();
    await expect(page.getByRole('heading', { name: 'Which checks ran twice?' })).toBeVisible();
    await expect(page).toHaveURL(/repeats/);
    expect(missed).toBeGreaterThan(0);
  });
  test('when that does not help, it says so and does not reload forever', async ({ page }) => {
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    let opened = 0;
    await page.route('**/_next/static/chunks/**', (r) => r.fulfill({ status: 404, body: '' }));
    page.on('request', (r) => {
      if (r.isNavigationRequest()) opened++;
    });
    await page.locator('header a[href="/repeats"]').first().click();
    await page.waitForTimeout(3000);
    expect(opened).toBe(1);
  });
  test('a scanner that is gone asks for a reload', async ({ page }) => {
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    await page.route('**/*', (r) =>
      /worker/i.test(r.request().url()) ? r.fulfill({ status: 404, body: '' }) : r.continue(),
    );
    await page.goto('/scan');
    await page.getByRole('button', { name: 'Scan Lemonade' }).click();
    await expect(page.getByText('A part of this page didn’t load.')).toBeVisible();
  });
});
test('a wrong address says so, and still finds repeats', async ({ page }) => {
  const r = await page.goto('/nothing-here');
  expect(r!.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'This page isn’t here.' })).toBeVisible();
  await page.getByLabel('A public project on GitHub').fill('a/b');
  await page.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(page).toHaveURL(/\/repeats\?of=a\/b$/);
});

test('the words we promised not to use are nowhere, and no bits of code either', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'same text everywhere');
  const never =
    /eco-friendly|green solution|save the planet|seamless|\bunlock|empower|\binsights?\b|\bjourney\b|\bleverag|\bsmart\b|AI-powered|!|→|\p{Extended_Pictographic}|&[a-z]+;|\bundefined\b|\bNaN\b|\[object/iu;
  for (const path of PATHS) {
    await page.goto(path);
    const text = await page.evaluate(() => {
      const m = document.querySelector('main')!.cloneNode(true) as HTMLElement;
      m.querySelectorAll('pre, code, .code').forEach((x) => x.remove());
      return m.innerText ?? m.textContent;
    });
    expect(never.exec(text.replace(/©|®/g, ''))?.[0], path).toBeUndefined();
  }
});

test('with much wider letter, word and line spacing no page gets wider than the window', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the rules are the same');
  test.slow();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of PATHS) {
      await page.goto(path);
      // The spacing that WCAG 1.4.12 names. A page has to stand it.
      await page.evaluate(() => {
        const s = new CSSStyleSheet();
        s.replaceSync(
          '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}',
        );
        document.adoptedStyleSheets = [s];
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        `${path} at ${width}`,
      ).toBeLessThan(2);
    }
  }
});

test('going back through a page with the keyboard, what you are on is never under the menu', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Safari only tabs to links when the person turns that on');
  test.slow();
  for (const [path, width, height] of [
    ['/repeats', 1440, 790],
    ['/how-we-know', 390, 844],
    ['/', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(path);
    await page.waitForTimeout(500);
    let met = 0;
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Shift+Tab');
      const under = await page.evaluate(async () => {
        // The page glides to what you're on. Look once it has stood still for four pictures.
        for (let y = -1, same = 0; same < 4;) {
          await new Promise(requestAnimationFrame);
          same = scrollY === y ? same + 1 : 0;
          y = scrollY;
        }
        const e = document.activeElement as HTMLElement;
        if (!e || e === document.body || e.closest('header, dialog')) return null;
        const r = e.getBoundingClientRect();
        // On the road of the first page it is where the camera sees it, and that is inside the window.
        if (r.bottom < 0 || r.top > innerHeight) return `outside: ${e.textContent!.trim().slice(0, 40)}`;
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(8, r.height / 2));
        return top?.closest('header') ? e.textContent!.trim().slice(0, 40) : '';
      });
      if (under !== null) met++;
      expect(under || '', path).toBe('');
    }
    expect(met).toBeGreaterThan(20);
  }
});

test('pressing something at the edge of the window with the mouse does not move the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 790 });
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  await page.waitForTimeout(500);
  const button = page.locator('fieldset label').nth(1);
  // Its lower edge a hair above the end of the window.
  await button.evaluate((e) =>
    scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + 4, behavior: 'instant' }),
  );
  const before = await page.evaluate(() => scrollY),
    at = (await button.boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await page.waitForTimeout(300);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(2);
});

test('nothing moves by itself when somebody asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const id of ['start', 'reveal', 'proof']) {
    await page.locator(`#${id}`).evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
    await page.waitForTimeout(1500);
    const a = await page.screenshot();
    await page.waitForTimeout(500);
    const b = await page.screenshot();
    // Chrome may round the edge of a button the other way in a second picture. Whatever moves differs by more.
    const moved = await page.evaluate(
      async (two) => {
        const [x, y] = await Promise.all(
          two.map(async (src) => {
            const img = new Image();
            img.src = `data:image/png;base64,${src}`;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext('2d')!;
            g.drawImage(img, 0, 0);
            return g.getImageData(0, 0, c.width, c.height).data;
          }),
        );
        return x!.reduce((n, v, i) => n + Number(Math.abs(v - y![i]!) > 40), 0);
      },
      [a.toString('base64'), b.toString('base64')],
    );
    expect(moved, id).toBe(0);
  }
  // Nobody has to wait for the end of the race.
  await expect(page.locator('.race b').first()).toContainText('39');
});

test('without a graphics chip the tools work and the lights are a drawing', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...a: unknown[]) {
      return kind.startsWith('webgl') ? null : real.call(this, kind, ...a);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const bad = listen(page);
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.lights')!;
        return c
          .getContext('2d')!
          .getImageData(0, 0, c.width, c.height)
          .data.filter((v, i) => i % 4 === 3 && v > 12).length;
      }),
    )
    .toBeGreaterThan(2000);
  // The balls of the molecule are whole: as much light in their lower half as in their upper half.
  const [upper, lower] = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.lights')!,
      { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height),
      rows = Array.from({ length: c.height }, (_, y) => {
        let n = 0;
        for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3]! > 12) n++;
        return n;
      }),
      first = rows.findIndex((n) => n > 0),
      last = rows.findLastIndex((n) => n > 0),
      mid = (first + last) >> 1,
      sum = (a: number, b: number) => rows.slice(a, b).reduce((p, q) => p + q, 0);
    return [sum(first, mid), sum(mid, last)];
  });
  expect(lower! / upper!).toBeGreaterThan(0.8);
  expect(lower! / upper!).toBeLessThan(1.25);
  expect(bad).toEqual([]);
});

test('the pill in the dock lies exactly behind the word of this page, and glides to another one', async ({ page }) => {
  await page.goto('/scan');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-mark', 'on');
  /** How far the ends of the pill are from the ends of the word's place. */
  const off = (word: string) =>
    page.evaluate((word) => {
      const q = (x: string) => document.querySelector(`.nav-mark${x}`)!.getBoundingClientRect(),
        li = [...document.querySelectorAll('.nav-face li')]
          .find((e) => e.textContent === word)!
          .getBoundingClientRect(),
        dock = document.querySelector('.nav')!.getBoundingClientRect();
      return Math.max(
        Math.abs(q('').left - li.left),
        Math.abs(q(' i').right - li.right),
        // And it is as high as the word's place, with the same space above and below it in the dock, also on a big screen, where everything grows.
        Math.abs(q('').top - li.top),
        Math.abs(q('').bottom - li.bottom),
        Math.abs(q('').top - dock.top - (dock.bottom - q('').bottom)),
        // It stays inside the dock's round end.
        4 - (q('').top - dock.top),
      );
    }, word);
  for (const width of [1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => off('Repeats')).toBeLessThan(0.6);
    await page.locator('.nav-track').getByRole('link', { name: 'Proof', exact: true }).hover();
    await expect.poll(() => off('Proof')).toBeLessThan(0.6);
    await page.mouse.move(700, 600);
    await expect.poll(() => off('Repeats')).toBeLessThan(0.6);
  }
});

test('nothing jumps while a page loads', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chrome measures this');
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const w = window as unknown as { jumped: number };
    w.jumped = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) w.jumped += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  for (const path of PATHS) {
    await page.goto(path);
    await page.waitForTimeout(900);
    // Google calls less than 0.1 good.
    expect(await page.evaluate(() => (window as unknown as { jumped: number }).jumped), path).toBeLessThan(0.1);
  }
});

test('the lights follow the slides of the demo, and nothing ends below the bar', async ({ page }) => {
  await page.goto('/demo');
  const next = page.getByRole('button', { name: 'Next', exact: true }),
    first = page.locator('.names a').first();
  await expect(page.locator('.tags b').first()).toBeVisible();
  await next.click();
  // The names ride on the lights, so they only arrive if the lights do.
  await expect
    .poll(() => first.evaluate(({ style: s }: HTMLElement) => s.transform + s.translate + s.scale), { timeout: 12_000 })
    .toBe('');
  const bar = (await page.locator('.deck-bar').boundingBox())!.y;
  for (const id of ['projects', 'reveal', 'gate', 'reads', 'clean', 'yours']) {
    await expect(page.locator(`#${id}`)).toBeVisible();
    const low = await page.locator(`#${id}`).evaluate((s) =>
      Math.max(
        ...[...s.querySelectorAll('h2, p, button, figure, .names span')].map((e) => {
          const q = e.getBoundingClientRect();
          return q.width ? q.bottom : 0;
        }),
      ),
    );
    expect(low, id).toBeLessThanOrEqual(bar + 1);
    if (id !== 'yours') await next.click();
  }
});

test('on small phones the menu covers no headline of the demo, and the code card stands free of the bar', async ({
  page,
}) => {
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/demo');
    const next = page.getByRole('button', { name: 'Next', exact: true }),
      size = `${width} by ${height}`;
    for (const id of ['projects', 'reveal', 'gate']) {
      await next.click();
      await expect(page.locator(`#${id}`)).toBeVisible();
      const nav = await page.locator('.nav').boundingBox(),
        head = (await page.locator(`#${id} h2`).first().boundingBox())!;
      // The bar keeps to its two rows, or it covers the last line.
      expect((await page.locator('.deck-bar').boundingBox())!.height, `${id}, ${size}`).toBeLessThanOrEqual(104);
      expect(head.y, `${id}, ${size}`).toBeGreaterThanOrEqual(nav ? nav.y + nav.height : 0);
    }
    const card = (await page.locator('.gate-code').boundingBox())!,
      bar = (await page.locator('.deck-bar').boundingBox())!;
    expect(bar.y - card.y - card.height, size).toBeGreaterThanOrEqual(8);
    // The lights need a strip of their own between the sentence and the number.
    const words = (await page.locator('.gate-words p').boundingBox())!,
      number = (await page.locator('.gate-count').boundingBox())!;
    expect(number.y - words.y - words.height, size).toBeGreaterThan(76);
    // Without the menu there has to be another way out.
    if (!(await page.locator('.nav').isVisible())) await expect(page.locator('.deck-out')).toBeInViewport({ ratio: 1 });
  }
});

test('every slide of the demo can be read by everybody', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the rules read the page, so one browser is enough');
  await page.goto('/demo');
  for (;;) {
    await page.waitForTimeout(900);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    const next = page.getByRole('button', { name: 'Next', exact: true });
    if (await next.isDisabled()) break;
    await next.click();
  }
});

test('a shared link has a picture and a title', async ({ page, request, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same page everywhere');
  await page.goto('/repeats');
  const of = (p: string) => page.locator(`meta[property="og:${p}"]`).first().getAttribute('content');
  expect(await of('title')).toContain('Repeats');
  expect(await of('image:alt')).toContain('Stop testing the same code twice');
  const r = await request.get(new URL((await of('image'))!).pathname);
  expect(r.status()).toBe(200);
  expect(r.headers()['content-type']).toBe('image/jpeg');
});

test('every page tells a shared link what it is, and no two say the same', async ({ request, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same pages everywhere');
  const all = [
      '',
      'repeats',
      'scan',
      'clean-hours',
      'home',
      'learn',
      'demo',
      'club',
      'how-we-know',
      'privacy',
      'about',
    ],
    said = await Promise.all(
      all.map(async (p) => {
        const html = await (await request.get(`/${p}`)).text();
        return /<meta property="og:description" content="([^"]+)"/.exec(html)?.[1] ?? '';
      }),
    );
  for (const [i, s] of said.entries()) expect(s.length, all[i]).toBeGreaterThan(30);
  expect(new Set(said).size).toBe(all.length);
});

test('on a phone, what you touch and its answer are on one screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/learn');
  await expect(page.locator('.lesson')).toHaveCount(5);
  const far = await page.locator('.lesson').evaluateAll((l) =>
    l.map((e) => {
      const touch = e.querySelector('fieldset, .guess, .slide')!.getBoundingClientRect(),
        says = e.querySelector('.lesson-n')!.getBoundingClientRect(),
        lights = e.querySelector('.pile')!.getBoundingClientRect();
      return Math.round(Math.max(says.bottom, lights.top + 60) - touch.top);
    }),
  );
  for (const px of far) expect(px).toBeLessThan(500);
  await page.goto('/home');
  const big = (await page.locator('.home-big').boundingBox())!,
    slider = (await page.locator('.home-hour input').boundingBox())!,
    lights = (await page.locator('.home-pile').boundingBox())!;
  expect(slider.y).toBeGreaterThan(big.y);
  expect(lights.y + 100 - big.y).toBeLessThan(500);
});

test('every lesson leads to a place that exists', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same words everywhere');
  await page.goto('/learn');
  const to = await page.locator('main a[href^="/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')!));
  expect(to.length).toBeGreaterThanOrEqual(5);
  for (const href of to) {
    expect((await page.goto(href))?.status() ?? 200, href).toBe(200);
    const id = href.split('#')[1];
    if (id) await expect(page.locator(`#${id}`), href).toBeAttached();
  }
});

test('without any code yet, the first page is already whole', async ({ page }) => {
  await page.route(/\/_next\/static\/chunks\/.*\.js/, () => {});
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Stop testing twice' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Give back' })).toBeVisible();
});

test('no words on the first page are cut off or lie on each other', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [360, 740],
    [390, 844],
    [820, 1180],
    [1024, 768],
    [1366, 625],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForTimeout(300);
    const wrong = await page.evaluate(() => {
      const out: string[] = [];
      for (const part of document.querySelectorAll('.scene')) {
        const p = part.getBoundingClientRect(),
          all = [
            ...part.querySelectorAll<HTMLElement>(
              'h1, h2, p, .note, .askbox-form, .btn, .explore-btn, .gate-count, .gate-code, .file, .race-bar, .hourring, .lightkey',
            ),
          ].filter(
            (e) =>
              e.getBoundingClientRect().width &&
              !e.closest('details:not([open]) > :not(summary)') &&
              // The note is stuck on a little askew, so the boxes around its lines cross. They are lines of one list.
              !e.closest('.slip'),
          );
        const say = (e: Element) =>
          `${part.className} ${e.className || e.tagName} "${e.textContent!.trim().slice(0, 24)}"`;
        all.forEach((e, i) => {
          const a = e.getBoundingClientRect();
          if (a.left < -1 || a.right > innerWidth + 1 || a.bottom > p.bottom + 1 || a.top < p.top - 1)
            out.push(`${say(e)} is cut off`);
          for (const f of all.slice(i + 1)) {
            if (e.contains(f) || f.contains(e)) continue;
            const b = f.getBoundingClientRect(),
              x = Math.min(a.right, b.right) - Math.max(a.left, b.left),
              y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (x > 3 && y > 3) out.push(`${say(e)} lies on ${say(f)}`);
          }
        });
      }
      return out;
    });
    expect(wrong, `${width} by ${height}`).toEqual([]);
  }
});

test('the dock has room for everything where it switches', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await page.goto('/clean-hours');
  for (const width of [939, 940]) {
    await page.setViewportSize({ width, height: 800 });
    const small = width < 940,
      find = page.locator('.nav-right .cta');
    await expect(page.locator('.brand')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: small });
    await expect(find).toBeVisible({ visible: !small });
    // On one line, and beside the words.
    if (!small) {
      const a = (await page.locator('.nav-track').boundingBox())!,
        b = (await find.boundingBox())!;
      expect(b.height).toBeLessThan(60);
      expect(a.x + a.width).toBeLessThan(b.x - 40);
    }
  }
});

test('in high contrast mode nothing that floats is see-through', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'only this browser can imitate it');
  const page = await browser.newPage({ forcedColors: 'active' });
  await page.goto('/');
  for (const s of ['.nav', '.nav-right .cta > *', '.bell'])
    expect(
      await page
        .locator(s)
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundColor),
      s,
    ).toMatch(/^rgb\(/);
  await page.evaluate(() => {
    const [a, b] = [...document.querySelectorAll<HTMLElement>('.stop')];
    scrollTo({ top: (a!.offsetTop + b!.offsetTop) / 2, behavior: 'instant' });
  });
  await page.waitForTimeout(400);
  // Nothing leans. The names of the picture are as large as the picture, so they only have to be upright.
  expect(
    await page.locator('.stop .scene, .stop .scene *').evaluateAll((e) =>
      e.flatMap((x) => {
        const m = new DOMMatrix(getComputedStyle(x).transform);
        return m.is2D && !m.b && Math.abs(m.a - m.d) < 1e-3 && (x.closest('.tags') || Math.abs(m.a - 1) < 1e-3)
          ? []
          : [`${x.tagName} ${x.className}`];
      }),
    ),
  ).toEqual([]);
  // The slider was drawn with backgrounds only, so it was gone.
  await page.goto('/home');
  const line = await page
    .getByRole('slider')
    .first()
    .evaluate((e) => getComputedStyle(e).backgroundImage);
  expect(line).toContain('gradient');
  await page.close();
});

test('with more room between lines, words and letters, nothing on a phone runs into each other', async ({ page }) => {
  // The amounts that WCAG 1.4.12 asks for.
  const content =
    '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-bones', 'fill');
  await page.addStyleTag({ content });
  await expect
    .poll(async () => {
      const all = await page
        .locator(
          '.start-in > .eyebrow, .start-in > h1, .start-in > .big, .start-in > .askbox, .scene-start > .start-key',
        )
        .evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).map((q) => [q.top, q.bottom] as const));
      return all.length === 5 && all.slice(1).every((q, i) => q[0] >= all[i]![1] - 1);
    })
    .toBe(true);
  // GitHub's own answer changes every day. Without it the page shows the saved one.
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/repeats?of=twbs/bootstrap');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('checks were repeats');
  await page.addStyleTag({ content });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('when the browser translates a page, longer words still fit', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.tags span').first()).toBeVisible();
  await page.locator('.start-in h1').evaluate((h) => h.append(' und noch viel mehr'));
  await page.locator('.tags span').evaluateAll((all) => all.forEach((e) => e.append(' und noch viel mehr')));
  await page.waitForTimeout(400);
  // The names of the picture take more lines or leave some out, and stay off each other and off the headline.
  const over = await page.evaluate(() => {
    const all = [...document.querySelectorAll('.tags li, .start-in > *')].map((e) => {
      const q = e.getBoundingClientRect();
      return [q.left, q.top, q.right, q.bottom] as const;
    });
    return all.flatMap((a, i) =>
      all.slice(i + 1).filter((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]),
    ).length;
  });
  expect(over).toBe(0);
  await page.goto('/home');
  const chosen = page.locator('.segment [aria-current]');
  await chosen.evaluate((e) => e.append(' und unterwegs'));
  await expect
    .poll(async () =>
      Math.abs((await page.locator('.segment-bar').boundingBox())!.width - (await chosen.boundingBox())!.width),
    )
    .toBeLessThan(2);
});

for (const [width, height] of [
  [1920, 1080],
  [2560, 1440],
] as const)
  test(`on a big screen, ${width} by ${height}, everything grows and nothing falls off`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // The dock grows with the window, stays when somebody scrolls, and its words don't touch.
    await page.goto('/scan');
    await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
    for (const q of ['.brand', '.nav-track', '.bell', '.cta'])
      await expect(page.locator(`.nav ${q}`).first()).toBeInViewport({ ratio: 1 });
    expect((await page.locator('.nav').boundingBox())!.height).toBeGreaterThan(72);
    // The AI slide has to hold the whole file, down to its last line.
    await page.goto('/demo');
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Next', exact: true }).click();
    const foot = page.locator('.deck .file-foot'),
      next = (await page.getByRole('button', { name: 'Next', exact: true }).boundingBox())!;
    await expect(foot).toBeInViewport({ ratio: 0.95 });
    const q = (await foot.boundingBox())!;
    expect(q.y + q.height).toBeLessThanOrEqual(next.y);
  });

test('on every phone the circles begin below the words', async ({ page }) => {
  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [390, 664],
    [390, 844],
    [430, 932],
    [768, 1024],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.names a')).toHaveCount(41);
    const gap = await page.evaluate(() => {
      const down = (e: Element) => {
          let y = 0;
          for (let k = e as HTMLElement | null; k; k = k.offsetParent as HTMLElement | null) y += k.offsetTop;
          return y;
        },
        words = document.querySelector<HTMLElement>('.names-say')!;
      return Math.min(...[...document.querySelectorAll('.names a > i')].map(down)) - down(words) - words.offsetHeight;
    });
    expect(gap, `${width} by ${height}`).toBeGreaterThan(8);
    expect(gap, `${width} by ${height}`).toBeLessThan(height * 0.15);
  }
});

test('on paper the words are black and every answer is open', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await page.goto('/how-we-know');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('h1')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.locator('.lights')).toBeHidden();
  const closed = await page
    .locator('.fact')
    .evaluateAll((all) => all.filter((d) => d.querySelector('.fact-in')!.getBoundingClientRect().height < 20).length);
  expect(closed).toBe(0);
  await page.goto('/');
  for (const words of ['Stop testing twice', '44 projects', 'Three lines'])
    await expect(page.getByRole('heading', { name: words })).toBeVisible();
  await expect(page.locator('.race b').first()).toContainText('39');
  // Printing makes the window another size. No part may be missing or lie on another one, wherever the camera was.
  await page.emulateMedia({ media: null });
  await page.evaluate(() => scrollTo({ top: innerHeight * 1.1, behavior: 'instant' }));
  await page.waitForTimeout(800);
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 800, height: 1000 });
  await page.waitForTimeout(400);
  const parts = await page.locator('.story .scene').evaluateAll((all) =>
    all.map((e) => {
      const r = e.getBoundingClientRect(),
        c = getComputedStyle(e);
      return { top: r.top, bottom: r.bottom, seen: c.opacity, how: c.position, turned: c.transform };
    }),
  );
  // On the screen, words that are far away or not there yet can't be seen. On paper they all can.
  const pale = await page
    .locator('.story [data-calm]')
    .evaluateAll((all) =>
      all
        .filter((e) => (e as HTMLElement).offsetHeight && getComputedStyle(e).opacity !== '1')
        .map((e) => e.textContent!.slice(0, 30)),
    );
  expect(pale).toEqual([]);
  parts.slice(0, -1).forEach((p, i) => {
    expect([p.seen, p.how, p.turned], `part ${i}`).toEqual(['1', 'static', 'none']);
    if (i) expect(p.top, `part ${i}`).toBeGreaterThanOrEqual(parts[i - 1]!.bottom - 1);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the menu can be read, and the page says what does not work', async ({ page }) => {
    await page.goto('/how-we-know');
    await expect(page.locator('.no-code')).toBeVisible();
    await expect(page.locator('.nav-track > .nav-face a').first()).toHaveCSS('opacity', '1');
    await page.locator('#count summary').first().click();
    await expect(page.getByText('A repeat is a check that starts after')).toBeVisible();
  });
});

test('a longer headline, as in a translated page, takes more lines and stays off the words beside it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.names a')).toHaveCount(41);
  const title = page.locator('#projects h2'),
    gap = () =>
      page.evaluate(() => {
        const h = document.querySelector('#projects h2')!.getBoundingClientRect(),
          say = document.querySelector('.names-say')!.getBoundingClientRect(),
          board = document.querySelector('#projects .board')!.getBoundingClientRect();
        // Beside the words, and above the board.
        return Math.min(say.left - h.right, board.top - Math.max(h.bottom, say.bottom));
      });
  expect(await gap()).toBeGreaterThanOrEqual(5);
  await title.evaluate((h) => (h.textContent = `${h.textContent} ${h.textContent}`));
  await expect.poll(gap).toBeGreaterThanOrEqual(5);
});

test('the Tab key can skip the menu, and the logo comes before it', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari only stops at links when the person turns that on');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/about');
  const skip = page.getByRole('link', { name: 'Skip the menu' }),
    logo = page.locator('.brand');
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(logo).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true);
});

test('turning a phone keeps you at the same part of the first page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const inMiddle = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('.stop')].findLast((e) => e.getBoundingClientRect().top <= innerHeight / 4)?.id,
    );
  for (const id of ['projects', 'clean', 'yours']) {
    await page.evaluate((id) => {
      scrollTo({ top: document.getElementById(id)!.offsetTop, behavior: 'instant' });
    }, id);
    await expect.poll(inMiddle).toBe(id);
    // The page hears about its own scrolling with the next picture.
    await page.waitForTimeout(100);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300);
    await expect.poll(inMiddle).toBe(id);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await expect.poll(inMiddle).toBe(id);
  }
});

test('the menu opens before the code has arrived', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'the engines this test comes with may be older than the attribute');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  // The page may run code, but none has come yet.
  await page.route(/\.js(\?|$)/, (r) => r.abort());
  await page.goto('/learn');
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Close' }).click();
  await expect(menu).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).click();
  await menu.getByRole('link', { name: 'Scan code' }).click();
  await expect(page).toHaveURL(/\/scan$/);
  await page.close();
});

test('zoomed in to 400%, no words of the first page lie on others', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto('/');
  await expect(page.locator('.lights')).toBeHidden();
  const seen = await page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('.story :is(h1, h2, p, input, .btn, .go, pre, figcaption)')]
      .filter((e) => e.checkVisibility() && !e.closest('.vh'))
      .map((e) => ({ e, r: e.getBoundingClientRect() }));
    return {
      wide: document.documentElement.scrollWidth - innerWidth,
      over: all.flatMap((a, i) =>
        all
          .slice(i + 1)
          .filter(
            (b) =>
              !a.e.contains(b.e) &&
              !b.e.contains(a.e) &&
              Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 3 &&
              Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 3,
          )
          .map((b) => `${a.e.innerText.slice(0, 25)} / ${b.e.innerText.slice(0, 25)}`),
      ),
    };
  });
  expect(seen).toEqual({ wide: 0, over: [] });
});

test('on phones and in a nearly square window the hours of the ring stay on their board, off the words', async ({
  page,
}) => {
  // The same places as on the road, but flat, so they can be measured.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [800, 900],
    [700, 760],
    [610, 700],
    [900, 960],
    [390, 844],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/#clean');
    await expect(page.locator('.hourring > span i').first()).toBeVisible();
    await page.waitForTimeout(1000);
    // While you turn it, every hour comes past the lowest place once.
    const room = await page.evaluate(() => {
      const q = document.querySelector('.ring-mid')!.getBoundingClientRect(),
        board = document.querySelector('.ring-board')!.getBoundingClientRect(),
        words = [...document.querySelectorAll('.hours-words > *')].map((e) => e.getBoundingClientRect().bottom),
        far = Math.max(
          ...[...document.querySelectorAll<HTMLElement>('.hourring > span i')].map((e) => {
            const h = e.getBoundingClientRect();
            return Math.hypot(h.left + h.width / 2 - q.left, h.top + h.height / 2 - q.top);
          }),
        );
      return Math.min(
        board.top - Math.max(...words),
        q.top - far - board.top,
        board.bottom - q.top - far,
        q.left - far - board.left,
        board.right - q.left - far,
      );
    });
    expect(room, `${width} by ${height}`).toBeGreaterThan(0);
  }
});
test('on a big screen the lights fill their whole place', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Other browsers draw without a graphics chip in a test.');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/how-we-know');
  const box = (await page.locator('.wall .pile').boundingBox())!;
  // The parts of a big screen are drawn larger. The lights once missed that, and left the right and the lower side empty.
  await expect
    .poll(
      async () => {
        const at = (
          await page.screenshot({ clip: { x: box.x + box.width - 80, y: box.y + 60, width: 70, height: 70 } })
        ).toString('base64');
        return page.evaluate(async (b64) => {
          const raw = Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)),
            img = await createImageBitmap(new Blob([raw], { type: 'image/png' })),
            c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
          c.drawImage(img, 0, 0);
          const px = c.getImageData(0, 0, img.width, img.height).data;
          let lit = 0;
          for (let i = 0; i < px.length; i += 4) if (px[i]! > 110) lit++;
          return lit / (px.length / 4);
        }, at);
      },
      { timeout: 15_000 },
    )
    .toBeGreaterThan(0.1);
});

test('a scrollbar that takes up room, as on Windows, doesn’t push the lights away from their names', async ({
  playwright,
  baseURL,
}, { project }) => {
  test.skip(project.name !== 'chrome', 'Only Chrome can be asked to show its scrollbar here.');
  const b = await playwright.chromium.launch({
      ...project.use.launchOptions,
      channel: project.use.channel,
      ignoreDefaultArgs: ['--hide-scrollbars'],
    }),
    page = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = '::-webkit-scrollbar { width: 17px; background: #ddd }';
      document.head.append(s);
    }),
  );
  await page.goto(`${baseURL}/repeats`);
  const [bar, off] = await page.evaluate(() => [
    innerWidth - document.documentElement.clientWidth,
    document.querySelector('.lights')!.getBoundingClientRect().width - innerWidth,
  ]);
  expect(bar).toBe(17);
  expect(off).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(
    0,
  );
  await b.close();
});

test('larger letters, set in the browser itself, reach every page, and nothing runs out of the window', async ({
  browserName,
}, info) => {
  test.skip(browserName !== 'chromium', 'only Chrome reads this setting from a file');
  const { chromium } = await import('@playwright/test'),
    { mkdirSync, writeFileSync } = await import('node:fs'),
    home = info.outputPath('larger');
  mkdirSync(`${home}/Default`, { recursive: true });
  writeFileSync(
    `${home}/Default/Preferences`,
    JSON.stringify({ webkit: { webprefs: { default_font_size: 24 } } }), // "Very large"
  );
  const c = await chromium.launchPersistentContext(home, {
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    baseURL: 'http://localhost:3050',
  });
  const page = await c.newPage();
  for (const path of ['/', '/repeats', '/scan', '/clean-hours', '/home', '/learn', '/how-we-know', '/about', '/club']) {
    await page.goto(path);
    await page.waitForTimeout(300);
    const [size, wide, box] = await page.evaluate(() => [
      parseFloat(getComputedStyle(document.body).fontSize),
      document.documentElement.scrollWidth - innerWidth,
      Math.min(
        999,
        ...[...document.querySelectorAll<HTMLElement>('.askbox-form input')].flatMap((e) => e.offsetWidth || []),
      ),
    ]);
    expect(size, path).toBe(27);
    expect(wide, path).toBeLessThanOrEqual(0);
    expect(box, `${path}: room for a name`).toBeGreaterThan(200);
  }
  await c.close();
});
