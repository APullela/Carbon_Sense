import { expect, type Page } from '@playwright/test';
import { listen, test } from './help';
/** The dock at the top: a floating pill with space on every side, and no word near it. */
const PAGES = [
  '/',
  '/repeats',
  '/scan',
  '/clean-hours',
  '/home',
  '/learn',
  '/how-we-know',
  '/club',
  '/about',
  '/privacy',
];
const box = (page: Page, s: string) => page.locator(s).first().boundingBox();

test('the dock floats with space on every side, and stays the same while you scroll, on every page', async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [820, 1180],
    [390, 844],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
      const first = (await box(page, '.nav'))!;
      expect(first.y, path).toBeGreaterThanOrEqual(10);
      expect(first.x, path).toBeGreaterThanOrEqual(10);
      expect(Math.abs(first.x * 2 + first.width - width), `${path}: in the middle`).toBeLessThan(2);
      // A pill, never a bar and never a round button.
      expect(first.width).toBeGreaterThan(first.height * 2.5);
      expect(await page.locator('.nav').evaluate((e) => parseFloat(getComputedStyle(e).borderRadius))).toBeGreaterThan(
        first.height / 2,
      );
      for (const top of [0, 500, 260, 1e6]) {
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top);
        await page.waitForTimeout(60);
        expect(await box(page, '.nav'), `${path} at ${top}`).toEqual(first);
        for (const q of width > 900 ? ['.brand', '.nav-track', '.nav-right > .bell', '.cta'] : ['.brand', '.menu-btn'])
          await expect(page.locator(`.nav ${q}`).first()).toBeInViewport({ ratio: 1 });
      }
    }
  }
});

/** How much the dots in one line of a picture differ, at most, from `from` to `to` of its width. */
const uneven = (page: Page, png: string, from: number, to: number) =>
  page.evaluate(
    async ([s, from, to]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${s}`;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height),
        g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let most = 0;
      for (let y = 0; y < c.height; y++) {
        let low = 255,
          high = 0;
        for (let x = Math.round(c.width * from); x < c.width * to; x++) {
          const v = d[(y * c.width + x) * 4 + 1]!;
          low = Math.min(low, v);
          high = Math.max(high, v);
        }
        most = Math.max(most, high - low);
      }
      return most;
    },
    [png, from, to] as const,
  );

test('nothing of a page is behind the dock or beside it, wherever you stop', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'it compares dots, and one browser is enough for that');
  test.slow();
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
      await page.waitForTimeout(400);
      const down = (await box(page, '.nav'))!,
        end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      // The dashed edge of the dark top is a line of the picture, not something to read. It may pass behind the dock.
      await page.addStyleTag({
        content: '.nav{visibility:hidden!important} main > .sky::after{display:none!important}',
      });
      // The first page is long, and has the most different things on it.
      const stops = path === '/' ? 24 : 9;
      for (let i = 1; i <= stops; i++) {
        await page.evaluate(
          (top) => scrollTo({ top, behavior: 'instant' }),
          Math.round((end * i) / stops - 13 * (i % 3)),
        );
        await page.waitForTimeout(120);
        const shot = (
          await page.screenshot({ clip: { x: 0, y: 0, width, height: Math.ceil(down.y + down.height) } })
        ).toString('base64');
        // The first page is a road, and the road itself goes on behind the menu, as the owner wants it. But no words do, so its words
        // have to pass the same check as everywhere.
        if (path === '/') {
          const tag = await page.addStyleTag({ content: 'canvas, .land, .land * {visibility:hidden!important}' });
          await page.waitForTimeout(60);
          const png = (
            await page.screenshot({ clip: { x: 0, y: 0, width, height: Math.ceil(down.y + down.height) } })
          ).toString('base64');
          await tag.evaluate((e) => (e as Element).remove());
          expect(await uneven(page, png, 0, 1), `words on ${path}, ${width} wide, stop ${i}`).toBeLessThanOrEqual(6);
          continue;
        }
        // On every other page each line of dots has one color from the left to the right edge of the window.
        const most = await uneven(page, shot, 0, 1);
        expect(most, `${path}, ${width} wide, stop ${i}`).toBeLessThanOrEqual(6);
      }
    }
  }
});

test('while the page loads, empty pills hold the places, in exactly the final size', async ({ page }) => {
  for (const width of [1440, 1000, 390]) {
    await page.setViewportSize({ width, height: 800 });
    let letters = () => {};
    const wait = new Promise<void>((ok) => (letters = ok));
    // Our letters come late, as on a slow phone.
    await page.route('**/*.woff2', async (r) => {
      await wait;
      await r.continue().catch(() => {});
    });
    await page.goto('/about', { waitUntil: 'domcontentloaded' });
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.nav, .nav .brand, .nav-face li, .nav-right > *')].map((e) => {
          const q = e.getBoundingClientRect();
          return [q.x, q.y, q.width, q.height].map((v) => Math.round(v * 2) / 2);
        }),
      );
    await expect(page.locator('.nav')).toHaveAttribute('data-bones', '');
    const empty = await places();
    // They look like pills, as large as what comes.
    const pill = await page.locator('.nav .brand').evaluate((e) => {
      const s = getComputedStyle(e, '::after');
      return [parseFloat(s.width) - (e as HTMLElement).offsetWidth, s.backgroundColor];
    });
    expect(Math.abs(pill[0] as number)).toBeLessThan(1);
    expect(pill[1]).not.toBe('rgba(0, 0, 0, 0)');
    letters();
    await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
    await page.waitForTimeout(500);
    expect(await places(), `${width} wide`).toEqual(empty);
    await page.unroute('**/*.woff2');
  }
});

test('on a phone the dock has the name and the menu, and sound is in the menu', async ({ page }) => {
  const bad = listen(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about');
  await expect(page.locator('.nav').getByRole('button')).toHaveCount(1);
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' }),
    sound = menu.getByRole('button', { name: /^Sound/ });
  await expect(sound).toHaveText('Sound off');
  await sound.click();
  await expect(sound).toHaveText('Sound on');
  // Everything in the menu can be reached, down to its button.
  await menu.getByRole('link', { name: 'Find repeats' }).click();
  await expect(page).toHaveURL(/repeats$/);
  expect(bad).toEqual([]);
});

test('the logo stands out: dark on a white pill in the dock, and a badge with a white name at the end', async ({
  page,
}) => {
  for (const path of ['/', '/about']) {
    await page.goto(path);
    const brand = page.locator('.nav .brand');
    await expect(brand).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(brand).toHaveCSS('color', 'rgb(18, 24, 27)');
    expect(await brand.locator('img').evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(
      120,
    );
  }
  const name = page.locator('.wordmark');
  await name.scrollIntoViewIfNeeded();
  await expect(name).toHaveText('CarbonSense');
  await expect(name.locator('.wordmark-in')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect.poll(() => name.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(560);
});
