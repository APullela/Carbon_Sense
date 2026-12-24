import { expect, test } from '@playwright/test';
import { listen } from './help';

/** A stopwatch test. It runs by itself after all the others. */
test('the first page is there at once, and it stays light', async ({ page }) => {
  const bad = listen(page);
  let bytes = 0;
  page.on('response', async (r) => {
    bytes += Number((await r.allHeaders())['content-length'] ?? 0);
  });
  const t0 = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Stop testing the same code twice' })).toBeVisible();
  await page.getByLabel('A public project on GitHub').first().fill('a/b'); // the box works before the lights do
  const real = Date.now() - t0;
  // Then the lights: the canvas isn't empty any more.
  await page.waitForFunction(() => document.querySelector<HTMLCanvasElement>('.lights')!.width > 300);
  const lights = Date.now() - t0;
  await page.waitForLoadState('networkidle');
  console.log(`first page in ${real} ms, lights in ${lights} ms, ${Math.round(bytes / 1024)} KB`);
  expect(real).toBeLessThan(2000);
  expect(lights).toBeLessThan(2500);
  expect(bytes).toBeLessThan(2_000_000);
  expect(bad).toEqual([]);
});
