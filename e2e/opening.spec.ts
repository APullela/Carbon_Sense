import { expect, test } from '@playwright/test';
import { listen } from './help';

/** A stopwatch test. It runs by itself after all the others, because six browsers drawing 3D at once would only measure each other. */
test('opens in 3D with nothing flat or empty before it', async ({ page }) => {
  const bad = listen(page),
    t0 = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  // The drawn first frame is there as soon as there is a page at all.
  await page.waitForFunction(
    () => document.querySelector('#first svg, #first path') || document.documentElement.dataset.view === 'ride',
  );
  const first = Date.now() - t0;
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride');
  await page.waitForFunction(() =>
    (document.querySelector('#start .sign') as HTMLElement).style.transform.includes('matrix3d'),
  );
  const real = Date.now() - t0;
  console.log(`first picture ${first} ms, real 3D ${real} ms`);
  expect(first).toBeLessThan(1500);
  expect(real).toBeLessThan(3000);
  expect(bad).toEqual([]);
});

/** Low power mode and energy savers let a page draw 30 times a second. That isn't a slow computer, and the ride has to stay as it is. */
test('saving the battery doesn’t make the ride ugly or flat', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 34 - (performance.now() % 34));
    window.cancelAnimationFrame = (n) => window.clearTimeout(n);
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride');
  const dots = () => page.evaluate(() => document.querySelector<HTMLCanvasElement>('.ride-gl')!.width),
    before = await dots();
  await page.waitForTimeout(8000);
  expect(await dots()).toBe(before);
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride');
  await page.close();
});
