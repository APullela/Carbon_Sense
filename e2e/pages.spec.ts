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

test('nothing moves by itself when somebody asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'flat');
  await page.waitForTimeout(700);
  const look = () =>
    page.evaluate(() => [...document.querySelectorAll('[data-cab]')].map((c) => c.getAttribute('transform')).join());
  const a = await look();
  await page.waitForTimeout(700);
  expect(await look()).toBe(a);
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
    expect((await title.textContent())!.replace(/\s+/g, ' ').trim(), label).toBe(label.slice(5));
  }
});

test('on a slow connection the first words are there before the ride is', async ({ page }) => {
  // The ride's code never arrives, so the page keeps waiting for it.
  await page.route(/\/_next\/static\/chunks\/.*\.js/, () => {});
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-view', 'wait');
  const seen = (s: string) => page.locator(s).evaluate((e) => getComputedStyle(e).opacity);
  await expect.poll(() => seen('#start .word')).toBe('1');
  await expect.poll(() => seen('#start .sign')).toBe('1');
  expect(await seen('#now')).toBe('0');
});

test('the big number and the gate’s lines stay inside their cards', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  for (const width of [360, 390, 820, 1024, 1180, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/?flat');
    const out = await page.evaluate(() => {
      const right = (el: Element) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect().right;
        },
        edge = (el: Element) => {
          const c = el.closest('.card')!;
          return c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight);
        },
        big = document.querySelector('.big')!,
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
    await expect(page.locator('.brand')).toBeVisible({ visible: small });
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: small });
    await expect(find).toBeVisible({ visible: !small });
    // On one line, and beside the pill.
    if (!small) {
      const a = (await page.locator('.nav-track').boundingBox())!,
        b = (await find.boundingBox())!;
      expect(b.height).toBeLessThan(60);
      expect(a.x + a.width).toBeLessThan(b.x - 60);
    }
  }
});

test('in high contrast mode nothing that floats is see-through', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'only this browser can imitate it');
  const page = await browser.newPage({ forcedColors: 'active' });
  await page.goto('/?flat');
  for (const s of ['.nav-track', '.nav-right .cta > *', '.bell', '.flatbtn'])
    expect(
      await page
        .locator(s)
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundColor),
      s,
    ).toMatch(/^rgb\(/);
  await page.close();
});
