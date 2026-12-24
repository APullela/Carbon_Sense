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
  await expect(page.getByRole('heading', { name: 'Stop doing it twice' })).toBeVisible();
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('.lane-one img')?.naturalWidth);
  const real = Date.now() - t0;
  await page.waitForLoadState('networkidle');
  console.log(`first page in ${real} ms, ${Math.round(bytes / 1024)} KB`);
  expect(real).toBeLessThan(2000);
  expect(bytes).toBeLessThan(2_000_000);
  expect(bad).toEqual([]);
});
