import { expect } from '@playwright/test';
import { listen, test } from './help';
/** The box that finds everything, and two projects next to each other. */
test('the finder opens with a key or a press, finds pages and projects, and takes you there', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
  const box = page.getByRole('combobox', { name: 'Find a page, a lesson or a project' }),
    found = page.getByRole('option');
  await page.keyboard.press('/');
  await expect(box).toBeFocused();
  expect(await found.count()).toBeGreaterThan(8);
  // Escape closes it, and the button opens it again.
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await page.getByRole('button', { name: 'Find anything' }).click();
  await box.fill('zzzz');
  await expect(found).toHaveCount(0);
  await expect(page.locator('.find [role=status]')).toContainText('Nothing here is called that');
  await box.fill('side by');
  await expect(found).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/repeats#versus$/);
  await expect(page.getByRole('heading', { name: 'Two projects, side by side' })).toBeInViewport();
});

test('the arrows go through what was found, and a slash inside a field stays a slash', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
  await page.keyboard.press('/');
  const found = page.getByRole('option');
  await expect(found.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(found.nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(found.last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await page.goto('/repeats');
  const field = page.locator('input[name=of]').first();
  await field.click();
  await page.keyboard.type('a/b');
  await expect(field).toHaveValue('a/b');
  await expect(page.locator('.find')).toHaveCount(0);
});

test('on a phone the finder is in the menu, and fits', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/about');
  await page.locator('.menu-btn').click();
  await page.locator('#menu').getByRole('button', { name: 'Find' }).click();
  const at = (await page.locator('.find').boundingBox())!;
  expect(at.x).toBeGreaterThanOrEqual(0);
  expect(at.x + at.width).toBeLessThanOrEqual(320);
  expect(at.y + at.height).toBeLessThanOrEqual(568);
});

test('two projects side by side: the numbers and the sentence follow what you choose', async ({ page }) => {
  await page.goto('/repeats#versus');
  const part = page.locator('.versus');
  await expect(part).toContainText('70 of 445 checks were repeats');
  await expect(part).toContainText('9 of 304 checks were repeats');
  await part.getByRole('combobox', { name: 'Second project' }).selectOption('ollama/ollama');
  await expect(part).toContainText('ollama ran nothing twice. bootstrap did.');
  await part.getByRole('combobox', { name: 'First project' }).selectOption('ollama/ollama');
  await expect(part).toContainText('A repeat of our own');
  // An address with two projects in it opens on those two, and nonsense changes nothing.
  await page.goto('/repeats?two=ollama/ollama,twbs/bootstrap#versus');
  await expect(part.getByRole('combobox', { name: 'First project' })).toHaveValue('ollama/ollama');
  await expect(part.getByRole('combobox', { name: 'Second project' })).toHaveValue('twbs/bootstrap');
  await expect(part.getByRole('button', { name: 'Copy a link to these two' })).toBeVisible();
  await page.goto('/repeats?two=no/such,twbs/bootstrap#versus');
  await expect(part.getByRole('combobox', { name: 'First project' })).toHaveValue('twbs/bootstrap');
  await expect(part.getByRole('combobox', { name: 'Second project' })).toHaveValue('react/react');
});

test('pieces that are only there for their looks may be missing, and the page still works', async ({ page }) => {
  await page.goto('/about');
  await page.waitForLoadState('load');
  let missed = 0;
  await page.route('**/_next/static/chunks/**', (r) => {
    missed++;
    return r.fulfill({ status: 404, body: '' });
  });
  await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
  await expect.poll(() => missed).toBeGreaterThan(0);
  await page.waitForTimeout(1200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Computers/);
  // The box that finds everything says what helps.
  await page.locator('.nav').getByRole('button', { name: 'Find anything' }).click();
  await expect(page.locator('.find')).toContainText('Reload the page');
});

test('be the gate: only a pass is a reason to skip, and the end says which mistakes were made', async ({ page }) => {
  await page.goto('/learn#be-the-gate');
  const game = page.locator('#be-the-gate'),
    run = game.getByRole('button', { name: 'Run it' }),
    skip = game.getByRole('button', { name: 'Skip it' }),
    /** What somebody sees who looks at what ran so far. */
    passed = async () => {
      const code = await game.locator('.bg-check code').innerText();
      return (await game.locator('.bg-seen li', { hasText: code }).filter({ hasText: 'Passed' }).count()) > 0;
    };
  await expect(game.locator('.bg-check code')).toHaveText(/^[0-9a-f]{6}$/);
  for (let i = 1; i <= 12; i++) {
    await expect(game.locator('.bg-check')).toContainText(`Check ${i} `);
    await ((await passed()) ? skip : run).click();
    await expect(game.locator('.bg-why')).toContainText('Right.');
  }
  await expect(game.getByRole('heading', { name: '12 of 12 right.' })).toBeFocused();
  await expect(game).toContainText('You stopped 4 repeats. Our gate would do exactly the same.');
  // Skipping everything lets every change through.
  await game.getByRole('button', { name: 'Play again' }).click();
  await expect(game.locator('.bg-seen')).toContainText('Nothing yet.');
  await skip.click();
  await expect(game.locator('.bg-why')).toContainText('That one had to run. Nobody had checked these files yet.');
  for (let i = 2; i <= 12; i++) await skip.click();
  await expect(game).toContainText('let 12 changes through that nobody had checked');
});

test('the quiz on Learn counts what is right, says why, and starts again', async ({ page }) => {
  await page.goto('/learn#quiz');
  const quiz = page.locator('.quiz'),
    next = quiz.getByRole('button', { name: /Next question|How did I do/ });
  await expect(next).toBeHidden();
  await quiz.getByRole('button', { name: 'Gas' }).click();
  await expect(quiz.getByRole('button', { name: 'Gas Not this one' })).toBeVisible();
  await expect(quiz.getByRole('button', { name: 'Coal Right' })).toBeVisible();
  // A second press changes nothing.
  await quiz.getByRole('button', { name: 'Coal' }).click({ force: true });
  await expect(quiz.locator('.quiz-why')).toContainText('820 grams');
  await expect(quiz.locator('[data-is=no]')).toHaveCount(2);
  for (const right of ['5 of 100 parts', '5 inches', '1 in 13', 'One']) {
    await next.click();
    await expect(quiz.getByRole('heading')).toBeFocused();
    await quiz.getByRole('button', { name: right, exact: true }).click();
  }
  await next.click();
  await expect(quiz.getByRole('heading')).toHaveText('4 of 5 right.');
  await quiz.getByRole('button', { name: 'Again' }).click();
  await expect(quiz.getByRole('button', { name: 'Gas' })).toBeVisible();
});

test('a year of repeats: the sliders change the number and the dots', async ({ page }) => {
  await page.goto('/repeats#wait');
  const part = page.locator('.wait'),
    hot = part.locator('circle.hot');
  await expect(part.locator('.wait-n')).toHaveText(/^12 days of computer time a year Estimate$/);
  await expect(hot).toHaveCount(12);
  await part.getByRole('slider', { name: /Checks a day/ }).fill('1000');
  await part.getByRole('slider', { name: /Minutes/ }).fill('60');
  await expect(hot).toHaveCount(365);
  await expect(part).toContainText('more than a whole year');
  await part.getByRole('slider', { name: /Checks a day/ }).fill('10');
  await part.getByRole('slider', { name: /Minutes/ }).fill('1');
  await expect(part.locator('.wait-n')).toContainText('5 hours');
});

test('every pattern the scanner knows has an example, and the scanner can read it', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/scan');
  const one = page.locator('.looks-one'),
    wide = await page.locator('.looks-list').isVisible();
  if (wide) await page.getByRole('button', { name: 'Does the same work twice' }).click();
  else await page.getByLabel('Pattern').selectOption('uncached-recompute');
  await expect(one.getByRole('heading', { name: 'Does the same work twice' })).toBeVisible();
  await expect(one.getByText('out.append(p / sum(prices))')).toBeVisible();
  await expect(one.getByText('total = sum(prices)')).toBeHidden();
  await one.getByRole('radio', { name: 'Better' }).check();
  await expect(one.getByText('total = sum(prices)')).toBeVisible();
  await one.getByRole('button', { name: 'Have the scanner read this one' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'share.py' })).toBeVisible();
  await expect(page.getByText('1 place looks wasteful.')).toBeVisible();
  await expect(page.getByText('Sample', { exact: true }).first()).toBeVisible();
  await expect(page.locator('.finds li')).toHaveCount(1);
  expect(bad).toEqual([]);
});
