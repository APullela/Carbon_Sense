import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { hold, listen, PATHS } from './help';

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
    if (path === '/demo') await page.getByText('Worst first').waitFor();
    await page.waitForTimeout(1200);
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
          ![...(n.parentElement!.closest('section, article, header')?.querySelectorAll('.tag') ?? [])].some((t) =>
            label.test(t.textContent!.trim()),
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
    await expect(page.locator('#main .numbers')).toBeVisible();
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
    await page.goto('/demo');
    await expect(page.getByText('A part of this page didn’t load.')).toBeVisible();
  });
});
test('a wrong address shows the broken track and a way back', async ({ page }) => {
  const r = await page.goto('/nothing-here');
  expect(r!.status()).toBe(404);
  await page.getByRole('link', { name: 'Back to the start' }).click();
  await expect(page).toHaveURL(/\/$/);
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
    ['/demo', 390, 844],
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
        const r = e.getBoundingClientRect(),
          top = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(8, r.height / 2));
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
  await page.goto('/demo');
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
  await page.waitForTimeout(700);
  const look = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.wheel-arm, .lane-one')].map((c) => getComputedStyle(c).transform).join(),
    );
  const a = await look();
  await page.waitForTimeout(700);
  expect(await look()).toBe(a);
  // Standing still, the cabins still hang all round the wheel.
  expect(new Set(a.split('matrix')).size).toBeGreaterThan(8);
});

test('the white words in the bar sit exactly on the dark ones', async ({ page }) => {
  await page.goto('/scan');
  const off = await page.evaluate(() => {
    const [a, b] = ['> .nav-face li', '.nav-pill li'].map((q) =>
      [...document.querySelectorAll(`.nav-track ${q}`)].map((l) => l.getBoundingClientRect().left),
    );
    return Math.max(...a!.map((x, i) => Math.abs(x - b![i]!)));
  });
  expect(off).toBeLessThan(0.6);
});

test('a proof in the demo can be read too', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the rules read the page, so one browser is enough');
  await page.goto('/demo');
  await hold(page, 'Hold to accept');
  await page.locator('.tk-main').waitFor();
  await page.waitForTimeout(1200);
  const r = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

test('a shared link has a picture and a title', async ({ page, request, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same page everywhere');
  await page.goto('/repeats');
  const of = (p: string) => page.locator(`meta[property="og:${p}"]`).first().getAttribute('content');
  expect(await of('title')).toContain('Repeats');
  expect(await of('image:alt')).toContain('Stop doing it twice');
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

test('a lesson’s button leads to the place it names', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same words everywhere');
  await page.goto('/learn');
  const to = await page
    .locator('.lesson .btn')
    .evaluateAll((l) => l.map((a) => [a.textContent!.trim(), a.getAttribute('href')!] as const));
  expect(to).toHaveLength(5);
  for (const [label, href] of to.filter(([l]) => l.startsWith('Open '))) {
    await page.goto(href);
    const id = href.split('#')[1],
      title = page.locator(id ? `#${id} .word` : 'h1').first();
    // The big titles break over two lines.
    expect((await title.textContent())!.replace(/\s+/g, ' ').trim(), label).toContain(label.slice(5));
  }
});

test('without any code yet, the first page is already whole', async ({ page }) => {
  await page.route(/\/_next\/static\/chunks\/.*\.js/, () => {});
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Stop doing it twice' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'At home.' })).toBeVisible();
});

test('the big number and the gate’s lines stay inside their cards', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  for (const width of [360, 390, 820, 1024, 1180, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const out = await page.evaluate(() => {
      const right = (el: Element) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect().right;
        },
        edge = (el: Element) => {
          const c = el.closest('.card') ?? el.parentElement!;
          return c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight);
        },
        big = document.querySelector('#now .word')!,
        code = document.querySelector('#wasted .diff')!;
      return {
        big: Math.round(right(big) - edge(big)),
        rows: Math.round(big.getBoundingClientRect().height / parseFloat(getComputedStyle(big).fontSize)),
        box: Math.round(code.getBoundingClientRect().right - edge(code)),
      };
    });
    expect(out.big, `the number at ${width}`).toBeLessThanOrEqual(1);
    expect(out.rows, `lines of the number at ${width}`).toBe(1);
    expect(out.box, `the gate’s lines at ${width}`).toBeLessThanOrEqual(1);
  }
});

test('the menu bar has room for everything where it switches', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await page.goto('/clean-hours');
  for (const width of [939, 940]) {
    await page.setViewportSize({ width, height: 800 });
    const small = width < 940,
      find = page.locator('.nav-right .cta');
    await expect(page.locator('.brand')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: small });
    await expect(find).toBeVisible({ visible: !small });
    // On one line, and beside the pill.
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
  for (const s of ['.nav-track', '.nav-right .cta > *', '.bell', '.brand'])
    expect(
      await page
        .locator(s)
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundColor),
      s,
    ).toMatch(/^rgb\(/);
  await page.close();
});
