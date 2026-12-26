import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { hold, listen, test } from './help';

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

test('says what is really wrong: an empty project, or too many files asked for', async ({ page }) => {
  let status = 409,
    some = false;
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill(
      status === 409
        ? { status, json: { message: 'Git Repository is empty.' } }
        : { json: { tree: ['a.py', 'b.py'].map((path) => ({ path, type: 'blob', size: 9 })) } },
    ),
  );
  await page.route('https://raw.githubusercontent.com/**', (r) =>
    some && r.request().url().endsWith('a.py') ? r.fulfill({ body: 'x = 1\n' }) : r.fulfill({ status: 429, body: '' }),
  );
  await page.goto('/scan');
  const said = page.locator('.askbox-bad[role=alert]'),
    go = page.getByRole('button', { name: 'Read it' });
  await page.getByLabel('Or read a public GitHub repo').fill('someone/something');
  await go.click();
  await expect(said).toHaveText('This project is still empty.');
  status = 200;
  await go.click();
  await expect(said).toContainText('as many files as it wants to for now');
  // Half of the files is no reason to say that nothing is wrong with all of it.
  some = true;
  await go.click();
  await expect(page.getByText('Nothing in the part we read wastes work.')).toContainText('1 file didn’t arrive.');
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

test('half a name is enough here too, on a phone', async ({ browser }) => {
  const page = await (await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } })).newPage();
  await page.route('https://api.github.com/**', (r) => {
    const u = r.request().url();
    if (u.includes('/search/')) return r.fulfill({ json: { items: [{ full_name: 'someone/rockets' }] } });
    if (u.includes('/users/')) return r.fulfill({ json: [] });
    return r.fulfill({ json: { tree: [{ path: 'wait.py', type: 'blob', size: 60 }] } });
  });
  await page.route('https://raw.githubusercontent.com/**', (r) => {
    expect(r.request().url()).toContain('/someone/rockets/');
    return r.fulfill({ body: 'import time\nwhile not ready():\n    time.sleep(0.01)\n' });
  });
  await page.goto('/scan');
  // Only Chrome and Safari's engine can pretend to be a finger.
  const finger = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (finger) {
    await expect(page.getByRole('heading', { name: 'Name a project.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose a folder' })).toBeHidden();
    await page.getByLabel('A public project on GitHub').fill('rockets');
    await page.getByRole('button', { name: 'Scan it' }).click();
  } else {
    await page.getByLabel('Or read a public GitHub repo').fill('rockets');
    await page.getByRole('button', { name: 'Read it' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Which one is it?' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Which one is it?' })).toBeInViewport();
  await page.getByRole('link', { name: 'someone/rockets' }).click();
  await expect(page.locator('nav .finds li')).toHaveCount(1);
  await page.context().close();
});

test('the keyboard keeps its place when the scanner changes the page', async ({ page }) => {
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Scan Lemonade' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Lemonade' })).toBeFocused();
  await page.getByRole('button', { name: 'Scan something else' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('a browser from 2023 can read a project from GitHub too', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(AbortSignal, 'any'));
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({ json: { tree: [{ path: 'wait.py', type: 'blob', size: 60 }] } }),
  );
  await page.route('https://raw.githubusercontent.com/**', (r) =>
    r.fulfill({ body: 'import time\nwhile not ready():\n    time.sleep(0.01)\n' }),
  );
  await page.goto('/scan');
  await page.getByLabel('Or read a public GitHub repo').fill('someone/thing');
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page.locator('nav .finds li')).toHaveCount(1);
});

test('checks that GitHub never runs are left out, and the page says why', async ({ page }) => {
  const flow =
    'name: c\non: pull_request\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm test\n';
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({
      json: {
        tree: ['shop/.github/workflows/deep.yml', 'wait.py'].map((path) => ({ path, type: 'blob', size: 99 })),
      },
    }),
  );
  await page.route('https://raw.githubusercontent.com/**', (r) =>
    r.fulfill({
      body: r.request().url().endsWith('.yml') ? flow : 'import time\nwhile not ready():\n    time.sleep(0.01)\n',
    }),
  );
  await page.goto('/scan');
  await page.getByLabel('Or read a public GitHub repo').fill('someone/shops');
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page.locator('nav .finds li')).toHaveCount(1);
  // The page glides up to the answer first. A press while it moved once missed in Firefox.
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.getByText('We left out 1 file').click();
  await expect(page.getByText('GitHub only runs checks in the top folder')).toBeVisible();
});

test('a find without a fix shows the loop, the function that asks, and what to do', async ({ page }) => {
  await page.goto('/scan');
  await page.locator('input[type=file][multiple]:not([webkitdirectory])').setInputFiles({
    name: 'w.py',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      'import requests\ndef weather(city):\n    return requests.get(URL + city).json()\n\nfor city in open("c.txt"):\n    print(weather(city))\n',
    ),
  });
  await expect(page.getByText('The loop calls weather, and that does it on line 3.')).toBeVisible();
  const code = page.getByRole('group', { name: 'The code' });
  await expect(code).toContainText('for city in open');
  await expect(code.locator('[data-kind=here]')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'What you can do' })).toBeVisible();
});

test('a function in another file is found, and its lines are shown', async ({ page }) => {
  await page.goto('/scan');
  await page
    .locator('input[type=file][multiple]:not([webkitdirectory])')
    .first()
    .setInputFiles([
      {
        name: 'app.py',
        mimeType: 'text/plain',
        buffer: Buffer.from('from store import get_user\nfor i in ids:\n    show(get_user(i))\n'),
      },
      {
        name: 'store.py',
        mimeType: 'text/plain',
        buffer: Buffer.from(
          'def get_user(id):\n    return db.execute("SELECT * FROM users WHERE id = ?", (id,)).fetchone()\n',
        ),
      },
    ]);
  await expect(page.getByText('The loop calls get_user, and that does it on line 2 of store.py.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'In store.py' })).toBeVisible();
  await expect(page.locator('.code').nth(1)).toContainText('SELECT * FROM users');
});
