import { expect, test } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { hold, listen } from './help';

let helper: ChildProcess,
  address = '';
test.beforeAll(async () => {
  helper = spawn('node', ['tools/helper.mjs', '--no-open', 'sample/lemonade']);
  let out = '';
  helper.stdout!.on('data', (d) => {
    out += d;
  });
  await expect
    .poll(() => (address = /http:\/\/127\.0\.0\.1:\d+\/scan#t=\S+/.exec(out)?.[0] ?? ''), { timeout: 30_000 })
    .not.toBe('');
});
test.afterAll(() => {
  helper.kill('SIGINT');
});

test('scan, fix and prove the sample for real', async ({ page }) => {
  test.setTimeout(120_000);
  const bad = listen(page);
  await page.goto(address);
  await expect(page).toHaveURL(/\/scan$/); // the token doesn't stay in the address
  await page.getByRole('button', { name: 'Scan this folder' }).click();
  await page.locator('.finds button', { hasText: 'Unpacks the same data' }).click();
  await page.getByRole('radio', { name: 'About every hour' }).check();
  await hold(page, 'Hold to accept');
  await expect(page.getByLabel('The command', { exact: true })).toHaveValue('npm run busy');
  await page.getByRole('button', { name: 'Prove it' }).click();
  await expect(page.getByText('Run this on your computer?')).toBeVisible(); // nothing runs before a yes
  await expect(page.getByText('Run this on your computer?')).toBeFocused();
  await page.getByRole('button', { name: 'Yes, run it' }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Proved', exact: true })).toBeVisible({ timeout: 100_000 });
  await page.getByRole('button', { name: 'Tear it off' }).click();
  await expect(page.getByRole('button', { name: 'Save the picture' })).toBeVisible();
  expect(bad).toEqual([]);
});

test('refuses sudo, and anyone without the token', async ({ page, request }) => {
  const base = new URL(address).origin;
  expect((await request.get(`${base}/api/local/hello`)).status()).toBeGreaterThanOrEqual(400);
  await page.goto(address);
  await page.getByRole('button', { name: 'Scan this folder' }).click();
  await hold(page, 'Hold to accept');
  await page.getByLabel('The command', { exact: true }).fill('sudo rm -rf x');
  await page.getByRole('button', { name: 'Prove it' }).click();
  await page.getByRole('button', { name: 'Yes, run it' }).click();
  await expect(page.locator('.warn', { hasText: /sudo/i })).toBeVisible();
});
