import { expect, test } from '@playwright/test';
import { IDS, listen } from './help';

test.describe.configure({ mode: 'parallel' });

test('the menu takes you to each part, and shows where you are', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-bones', 'fill');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-pill', '');
  for (const [name, id] of [
    ['Problem', 'now'],
    ['Repeats', 'wasted'],
    ['Clean hours', 'clean'],
    ['Proved', 'proof'],
    ['Give back', 'give'],
  ] as const) {
    await page.locator('.nav-track').getByRole('link', { name, exact: true }).click();
    await expect
      .poll(() => page.locator(`#${id}`).evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top))))
      .toBeLessThan(200); // the last part can't reach the very top
    await expect(page.locator('.nav-track [aria-current]')).toHaveText(name);
  }
  await page.locator('.brand').click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('every photo on the page is really there', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/');
  for (const id of IDS) await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page.evaluate(() => [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.src)),
    )
    .toEqual([]);
  expect(await page.evaluate(() => document.images.length)).toBeGreaterThan(60);
  expect(bad).toEqual([]);
});

test('an object comes up off its shadow when you point at it', async ({ page }) => {
  await page.goto('/');
  const one = page.locator('.dozen .obj').first(),
    where = (q: string) =>
      one.locator(q).evaluate((e) => {
        const r = e.getBoundingClientRect();
        return r.y + r.height / 2;
      });
  await one.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const top = await where('.obj-top'),
    dark = await where('.obj-shadow');
  await one.hover();
  await expect.poll(() => where('.obj-top')).toBeLessThan(top - 1);
  await expect.poll(() => where('.obj-shadow')).toBeGreaterThan(dark + 1);
});

test('the gate takes out repeats, and can be paused or taken away', async ({ page }) => {
  await page.goto('/');
  const lane = page.locator('.lane-box'),
    arm = page.locator('.lane-arm'),
    where = () => page.locator('.lane-one').first().getAttribute('style');
  // It comes down for a repeat, and goes up again for the next check.
  await expect(arm).toHaveAttribute('data-down', '', { timeout: 15_000 });
  await expect(arm).not.toHaveAttribute('data-down', '', { timeout: 15_000 });
  await lane.getByRole('button', { name: 'Pause' }).click();
  await page.waitForTimeout(100);
  const a = await where();
  await page.waitForTimeout(400);
  expect(await where()).toBe(a);
  await lane.getByRole('button', { name: 'Pause' }).click();
  await expect.poll(where).not.toBe(a);
  await lane.getByRole('button', { name: 'Take it away' }).click();
  await expect(lane.getByText('No gate. Every check runs again.')).toBeVisible();
});

test('a cabin of the wheel can be picked by mouse and by keyboard', async ({ page }) => {
  await page.goto('/');
  const says = page.locator('.wheel-says'),
    cabs = page.locator('.cab');
  await page.locator('.wheel').scrollIntoViewIfNeeded();
  await expect(cabs).toHaveCount(8);
  await cabs.nth(3).click({ force: true });
  await expect(cabs.nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(says).toContainText('You picked');
  await cabs.nth(3).focus();
  await page.keyboard.press('ArrowRight');
  await expect(cabs.nth(4)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cabs.nth(4)).toHaveAttribute('aria-pressed', 'true');
});

test('the gate on the Repeats part can be tried', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the gate' }).click();
  await expect(page.getByText('The repeats are out.')).toBeVisible();
  await expect(page.locator('#wasted .runs')).toHaveAttribute('data-gate', '');
});

test('the menu opens as big words on a phone and gives focus back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const b = page.getByRole('button', { name: 'Menu' });
  await b.click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(b).toBeFocused();
});

test('the meter counts, the lever wastes power on purpose, and the loop always stops', async ({ page }) => {
  await page.goto('/');
  const count = async () => Number((await page.locator('.leverline .num').innerText()).replace(/\D/g, '')),
    before = await count();
  await page.getByRole('button', { name: 'Pull the lever' }).click();
  await expect(page.getByRole('button', { name: 'Let it rest' })).toBeVisible();
  await expect.poll(count, { timeout: 6000 }).toBeGreaterThan(before + 5);
  await expect(page.getByText(/That loop asked [\d,]+ times\. The fixed one asks once\./)).toBeVisible({
    timeout: 9000,
  });
  await expect(page.getByRole('button', { name: 'Pull the lever' })).toBeVisible();
});

test('going back puts you where you were', async ({ page }) => {
  await page.goto('/');
  const link = page.locator('#home').getByRole('link', { name: 'Change the numbers' });
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => scrollY);
  await link.click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goBack();
  await expect.poll(() => page.evaluate((y) => Math.abs(scrollY - y), y)).toBeLessThan(40);
});

test('leaving while the lever is down and the wheel turns breaks nothing', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Pull the lever' }).click();
  await expect(page.getByRole('button', { name: 'Let it rest' })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'At home' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.locator('.thing', { hasText: 'Dryer' }).click();
  await page.locator('header a[href="/repeats"]').first().click();
  await expect(page).toHaveURL(/\/repeats$/);
  await page.waitForTimeout(1600);
  expect(bad).toEqual([]);
});
