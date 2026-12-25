import { expect, test, type Page } from '@playwright/test';
/** Does what Google Translate does to a page: every text goes, and a <font> with other words comes in its place. */
const translate = (page: Page) =>
  page.evaluate(() => {
    const swap = (t: Node) => {
        if (!t.isConnected || !t.textContent!.trim()) return;
        if (t.parentElement!.closest('font, script, style, svg, [translate=no]')) return;
        const out = document.createElement('font'),
          into = document.createElement('font');
        into.textContent = `ü${t.textContent}`;
        out.append(into);
        t.parentNode!.insertBefore(out, t);
        t.parentNode!.removeChild(t);
      },
      all = (from: Node) => {
        const w = document.createTreeWalker(from, NodeFilter.SHOW_TEXT),
          list: Node[] = [];
        while (w.nextNode()) list.push(w.currentNode);
        list.forEach(swap);
      };
    all(document.body);
    new MutationObserver((l) => {
      for (const m of l)
        for (const n of m.addedNodes) {
          if (n.nodeType === Node.TEXT_NODE) swap(n);
          else if (n.nodeName !== 'FONT') all(n);
        }
    }).observe(document.body, { childList: true, subtree: true });
  });
const broke = 'This page didn’t load the way it should';

test('the finder works in a translated page', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) => r.fulfill({ status: 500, json: {} }));
  await page.goto('/repeats');
  await expect(page.getByRole('navigation', { name: 'The projects we read' })).toBeAttached();
  await translate(page);
  await expect(page.getByRole('button', { name: 'üFind repeats' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'bootstrap', exact: true }).last().click();
  await expect(page.getByText('checks were repeats').first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText(broke);
});
test('the scanner works in a translated page, and leaves code and names alone', async ({ page }) => {
  await page.goto('/scan');
  await translate(page);
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  const list = page.locator('nav .finds button');
  await expect(list).toHaveCount(6);
  for (const i of [1, 2, 0]) await list.nth(i).click();
  await expect(page.locator('main h2').first()).toContainText('ü');
  await expect(list.first().locator('bdi')).toHaveText('lemonade/stand.py');
  await expect(page.locator('.code').first()).not.toContainText('ü');
});
test('numbers stay up to date in a translated page', async ({ page }) => {
  await page.goto('/home');
  await translate(page);
  const says = page.locator('.home-big'),
    hand = page.locator('.home-hour input');
  await expect(says).toContainText('this hour');
  await hand.press('ArrowRight');
  await hand.press('ArrowRight');
  await expect(says).toContainText(/\d [AP]M/);
  await expect(says).not.toContainText('this hour');
  await page.goto('/clean-hours');
  await translate(page);
  const dial = page.getByRole('slider', { name: 'How long the job takes' });
  await dial.press('ArrowRight');
  await dial.press('ArrowRight');
  await page.getByRole('radio', { name: 'Three days' }).check({ force: true });
  await page.getByRole('radio', { name: 'One day' }).check({ force: true });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Clean hours');
  await expect(page.locator('body')).not.toContainText(broke);
});
