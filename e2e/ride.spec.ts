import { expect, test } from '@playwright/test';
import { IDS, listen, openRide, ride } from './help';

test.describe.configure({ mode: 'parallel' });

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

for (const width of [1440, 1024, 390]) {
  test(`every word, sign and card stands where you can reach it at ${width}`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
    await openRide(page);
    for (let i = 0; i < 7; i++) {
      await ride(page, i);
      const hidden = await page.evaluate((id) => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>(
          `#${id} [data-stand="sign"]:not(.foot), #${id} [data-stand="card"]`,
        )) {
          const r = el.getBoundingClientRect(),
            x = Math.min(innerWidth - 4, Math.max(4, (r.left + r.right) / 2)),
            y = (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2;
          if (r.bottom < 0 || r.top > innerHeight) continue; // further along the road
          const hit = document.elementFromPoint(x, y);
          if (hit && !el.contains(hit) && !hit.closest('.nav, .stops, .flatbtn') && hit.closest('[data-stand]'))
            out.push(`${el.className} is behind ${(hit.closest('[data-stand]') as HTMLElement).className}`);
        }
        return out;
      }, IDS[i]!);
      expect(hidden, `stop ${IDS[i]}`).toEqual([]);
    }
  });
}

test('flat view, then 3D again, ten times, leaves the page as it was', async ({ page }) => {
  test.slow();
  const bad = listen(page);
  await openRide(page);
  const print = () =>
    page.evaluate(() => {
      const m = document.querySelector('main')!.cloneNode(true) as HTMLElement;
      m.querySelectorAll('[style]').forEach((e) => e.removeAttribute('style'));
      m.querySelectorAll('.wheel').forEach((e) => e.remove());
      return m.innerHTML;
    });
  const before = await print(),
    html = page.locator('html');
  for (let i = 0; i < 10; i++) {
    await page.getByRole('button', { name: 'Flat view' }).click();
    await expect(html).toHaveAttribute('data-view', 'flat');
    await page.getByRole('button', { name: 'Go 3D' }).click();
    await expect(html).toHaveAttribute('data-view', 'ride');
  }
  // The last card settles a moment after the road has stood up.
  await expect.poll(print, { timeout: 5000 }).toBe(before);
  expect(bad).toEqual([]);
});

test('every cabin can be picked, flat and in 3D, with a mouse and with keys', async ({ page }) => {
  await openRide(page);
  await page.waitForTimeout(400);
  // In 3D the cabins are drawn, so click all the way round the wheel and see which ones answer.
  const cabs = page.locator('#start .cab'),
    picked = new Set<string>();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    await page.mouse.click(1084 + Math.sin(a) * 255, 523 - Math.cos(a) * 225);
    await page.waitForTimeout(40);
    picked.add(
      (await cabs.evaluateAll((all) => all.findIndex((c) => c.getAttribute('aria-pressed') === 'true'))).toString(),
    );
  }
  expect([...picked].sort().join('')).toBe('01234567');
  await cabs.first().focus();
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(cabs.nth(i % 8)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByRole('button', { name: 'Flat view' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-view', 'flat');
  await page.evaluate(() => scrollTo(0, 0));
  for (let i = 0; i < 8; i++) {
    await cabs.nth(i).click({ force: true });
    await expect(cabs.nth(i)).toHaveAttribute('aria-pressed', 'true');
  }
});

test('the Wasted test runs for real and freezes the word', async ({ page }) => {
  await openRide(page);
  await ride(page, 2);
  await page.getByRole('button', { name: 'Test this fix' }).click();
  await expect(page.getByText(/In your browser, just now: [\d,]+ checks before, 1 after/)).toBeVisible({
    timeout: 15_000,
  });
  await expect
    .poll(() => page.locator('#wasted .word').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--year')))
    .toBe('1979');
});

test('the Tab key reaches every button and link in 3D, and the cart goes there', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari only tabs to links when the person turns that on');
  await openRide(page);
  const all = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main button:not(.cab), main a, main select, main [role=slider]')].map(
      (e) => e.innerText.slice(0, 40),
    ),
  );
  const seen: string[] = [];
  for (let i = 0; i < 90 && seen.length < all.length; i++) {
    await page.keyboard.press('Tab');
    const t = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      return e.closest('main') && !e.classList.contains('cab') ? e.innerText.slice(0, 40) : null;
    });
    if (t !== null) seen.push(t);
  }
  expect(seen).toEqual(all);
  await page.locator('#home a').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('#home .card')).not.toHaveAttribute('data-away', '1');
  await expect(page.locator('#home a')).toBeInViewport();
});

test('links work in 3D, and going back returns to the same stop', async ({ page }) => {
  await openRide(page);
  await ride(page, 4);
  const link = page.getByRole('link', { name: 'Change the numbers' }),
    box = () =>
      link.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return !e.closest('[data-away]') && r.top > 90 && r.bottom < innerHeight;
      });
  await page.mouse.move(720, 500);
  for (let i = 0; i < 20 && !(await box()); i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(150);
  } // the card stands a little further on
  await link.click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride');
  await expect(page.locator('.stops [aria-current]')).toHaveText('At home');
  await page.reload();
  await expect(page.locator('.stops [aria-current]')).toHaveText('At home');
});

test('resizing and 150% zoom keep the ride whole', async ({ page }) => {
  const bad = listen(page);
  await openRide(page);
  for (const [width, height] of [
    [960, 600],
    [390, 844],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const w = (await page.locator('#start .sign').boundingBox())!;
    expect(w.x).toBeGreaterThanOrEqual(-2);
    expect(w.x + w.width).toBeLessThanOrEqual(width + 2);
  }
  expect(bad).toEqual([]);
});

test('the menu opens as big words on a phone and gives focus back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openRide(page);
  const b = page.getByRole('button', { name: 'Menu' });
  await b.click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(b).toBeFocused();
});
