import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { hold, listen } from './help';

test('finds the six problems, and a fix becomes a patch', async ({ page }) => {
  const bad = listen(page),
    sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') sent.push(r.url());
  });
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  await expect(page.locator('.finds li')).toHaveCount(6);
  await page.locator('.finds button', { hasText: 'Unpacks the same data' }).click();
  await page.getByRole('radio', { name: 'About every hour' }).check();
  await hold(page, 'Hold to accept', 200); // a quick press isn't a yes
  await expect(page.getByText('1 fix ready')).toHaveCount(0);
  await hold(page, 'Hold to accept');
  await expect(page.getByRole('heading', { name: '1 fix ready' })).toBeVisible();
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download the patch' }).click(),
  ]);
  const patch = readFileSync(await d.path(), 'utf8');
  expect(patch).toContain('+++ b/lemonade/orders.py');
  expect(patch).toContain('+    menu = json.loads(menu_text)');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('1 fix ready')).toHaveCount(0);
  expect(sent).toEqual([]); // code never leaves the computer
  expect(bad).toEqual([]);
});

test('a keyboard keeps its place when a button changes', async ({ page }) => {
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  await page.getByRole('button', { name: 'Hold to accept' }).focus();
  await page.keyboard.down('Enter');
  await expect(page.getByRole('button', { name: 'Accepted', exact: true })).toBeVisible();
  await page.keyboard.up('Enter');
  await expect(page.getByRole('button', { name: 'Accepted', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Undo' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Hold to accept' })).toBeFocused();
  // One after another, without going back to the list.
  await page.keyboard.down('Enter');
  const next = page.getByRole('button', { name: 'Next one' });
  await expect(next).toBeVisible();
  await page.keyboard.up('Enter');
  await expect(page.getByText('Accepted. 5 to go.')).toBeVisible();
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.finds button').nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.bench article h2')).toBeFocused();
  await expect(page.locator('.bench article h2')).toBeInViewport();
});

test('reads Java, and fetches only the language it needs', async ({ page }) => {
  const got: string[] = [];
  page.on('request', (r) => void (/\/ts\/(?!web)/.test(r.url()) && got.push(r.url().split('/').pop()!)));
  await page.goto('/scan');
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'Game.java',
      mimeType: 'text/plain',
      buffer: Buffer.from('class Game {\n  void ask() {\n    while (!clicked) { }\n  }\n}\n'),
    });
  await expect(page.locator('nav .finds li')).toHaveCount(1);
  await expect(page.locator('.bench article h2')).toHaveText('This loop never rests');
  await expect(page.getByText('Game.java, line 3').first()).toBeVisible();
  // Firefox doesn't tell us about what a worker fetches.
  expect(got.every((x) => x === 'java.wasm')).toBe(true);
});

test('remembers what you said is fine', async ({ page }) => {
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  await page.getByRole('button', { name: 'This is fine' }).click();
  await page
    .getByRole('radio', { name: 'It rarely runs' })
    .check({ force: true })
    .catch(() => {}); // it hides itself when pressed
  await expect(page.locator('nav .finds li')).toHaveCount(5);
  await page.reload();
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  await expect(page.locator('nav .finds li')).toHaveCount(5);
  await page.getByText('1 you said is fine').click();
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.locator('nav .finds li')).toHaveCount(6);
});

test('reads files you choose, and long names don’t break the page', async ({ page }) => {
  await page.goto('/scan');
  const long = 'a'.repeat(140) + '.py';
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles([
      {
        name: long,
        mimeType: 'text/plain',
        buffer: Buffer.from(
          'import json\ndef f(rows, text):\n    for r in rows:\n        d = json.loads(text)\n        print(r, d)\n',
        ),
      },
    ]);
  await expect(page.locator('.finds li')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 800 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test('says so when there is nothing to read', async ({ page }) => {
  await page.goto('/scan');
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles([{ name: 'photo.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]);
  await expect(page.locator('.askbox-bad[role=alert]')).toContainText('found none here');
});

test('a project where it finds nothing still has a next step', async ({ page }) => {
  await page.goto('/scan');
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles([{ name: 'sum.js', mimeType: 'text/plain', buffer: Buffer.from('export const a = 1 + 1;\n') }]);
  await expect(page.getByText('Nothing here wastes work')).toContainText('We read 1 file');
  await expect(page.getByRole('heading', { name: 'Did a check run twice?' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Find repeats' }).click();
  await expect(page).toHaveURL(/\/repeats$/);
});

test('says so when GitHub doesn’t answer', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/scan');
  await page.getByLabel('Or read a public GitHub repo').fill('someone/something');
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page.locator('.askbox-bad[role=alert]')).toBeVisible();
});

test('Cancel is final, even when the files arrive later', async ({ page }) => {
  let asked = 0;
  await page.route('https://api.github.com/**', async (r) => {
    asked++;
    await new Promise((ok) => setTimeout(ok, 1200));
    await r.fulfill({ status: 404, json: {} }).catch(() => {});
  });
  await page.goto('/scan');
  await page.getByLabel('Or read a public GitHub repo').fill('someone/something');
  await page.getByRole('button', { name: 'Read it' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Drop a folder.' })).toBeVisible();
  await page.waitForTimeout(1800);
  expect(asked).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: 'Drop a folder.' })).toBeVisible();
  await expect(page.locator('.askbox-bad[role=alert]')).toHaveCount(0);
});

test('the same file can be chosen again', async ({ page }) => {
  await page.goto('/scan');
  const input = page.locator('input[type=file]').last();
  await input.setInputFiles([{ name: 'photo.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]);
  await expect(page.locator('.askbox-bad[role=alert]')).toContainText('found none here');
  // A browser says nothing when the same file is chosen twice, unless the first choice was cleared.
  expect(await input.evaluate((i: HTMLInputElement) => i.value)).toBe('');
});
