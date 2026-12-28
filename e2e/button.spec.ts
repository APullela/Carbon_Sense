import { expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { listen, test } from './help';
/** The laboratory's button isn't in the public repo. A fresh copy gets a still one of our own, and there is nothing that moves to test. */
const LAB = existsSync(new URL('../apps/web/src/lab/chromatic-button.tsx', import.meta.url));

test('the main button of each page is a real button or link, and there is only one kind of it', async ({ page }) => {
  const bad = listen(page);
  for (const [path, name] of [
    ['/', 'Find repeats'],
    ['/repeats', 'Find repeats'],
    ['/scan', 'Choose a folder'],
    ['/club', 'Make a club as the peach fox'],
    ['/owner', 'Open the list'],
    ['/nope', 'Find repeats'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('main').getByRole('button', { name, exact: true }).first(), path).toHaveClass(/\bmain\b/);
    const link = page.locator('.nav .cta').getByRole('link', { name: 'Find repeats', exact: true });
    await expect(link).toHaveAttribute('href', '/repeats');
    // The dock is on every page, so its button is a calm one and never competes with the main one.
    await expect(link).not.toHaveClass(/\bmain\b/);
    // The picture behind the words says nothing to a screen reader.
    for (const e of await page.locator('.main > :not(span)').all())
      await expect(e).toHaveAttribute('aria-hidden', 'true');
  }
  expect(bad).toEqual([]);
});

test('Enter and Space press the main button, and the keyboard sees where it is', async ({ page }) => {
  await page.goto('/repeats');
  const go = page.locator('.go').first();
  await page.getByLabel('A public project on GitHub').focus();
  await page.keyboard.press('Tab');
  await expect(go).toBeFocused();
  expect(await go.evaluate((e) => parseFloat(getComputedStyle(e).outlineWidth))).toBeGreaterThanOrEqual(2);
  await page.keyboard.press('Space');
  await expect(page.locator('.askbox-bad, [role=alert]').first()).toBeVisible();
});

test('the words on the main button are easy to read wherever its light is', async ({ page }) => {
  await page.goto('/repeats');
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: '.main > span{color:transparent!important}' });
  const box = (await page.locator('.go > span').first().boundingBox())!;
  for (let i = 0; i < (LAB ? 14 : 1); i++) {
    const shot = (await page.screenshot({ clip: box })).toString('base64');
    const light = await page.evaluate(async (s) => {
      const img = new Image();
      img.src = `data:image/png;base64,${s}`;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height),
        g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data,
        f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      let least = 1;
      for (let k = 0; k < d.length; k += 4)
        least = Math.min(least, 0.2126 * f(d[k]!) + 0.7152 * f(d[k + 1]!) + 0.0722 * f(d[k + 2]!));
      return least;
    }, shot);
    // The letters are our ink, #12181b.
    expect((light + 0.05) / 0.0589, `picture ${i}`).toBeGreaterThan(4.5);
    if (LAB) await page.waitForTimeout(1350);
  }
});

/** Counts what the small canvases of the buttons draw. The lights of the page use another way to draw. */
const count = () => {
  const w = window as unknown as { drawn: number },
    p = WebGLRenderingContext.prototype,
    draw = p.drawArrays;
  w.drawn = 0;
  p.drawArrays = function (...a) {
    w.drawn++;
    return draw.apply(this, a);
  };
};
test('its light moves, but rests when it is out of sight or less movement is asked for', async ({ page }) => {
  test.skip(!LAB, 'without the laboratory nothing moves');
  await page.addInitScript(count);
  const drawn = async () => {
    await page.waitForTimeout(500);
    const n = () => page.evaluate(() => (window as unknown as { drawn: number }).drawn),
      a = await n();
    await page.waitForTimeout(600);
    return (await n()) - a;
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/repeats');
  await expect(page.locator('.go canvas')).toHaveAttribute('data-renderer', 'webgl');
  expect(await drawn()).toBeGreaterThan(5);
  await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
  expect(await drawn()).toBe(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  expect(await drawn()).toBeGreaterThan(5);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await drawn()).toBe(0);
  await expect(page.locator('.go')).toHaveCSS('animation-name', 'none');
});

test('without a graphics chip the main button still looks like one', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...a: unknown[]) {
      return /webgl/.test(kind) ? null : (get as (...x: unknown[]) => unknown).call(this, kind, ...a);
    } as typeof get;
  });
  await page.goto('/repeats');
  const go = page.locator('.go').first();
  await expect(go).toBeVisible();
  const drawn = await go.evaluate((e) => getComputedStyle(e, '::before').backgroundColor);
  expect(drawn).toBe('rgb(255, 122, 64)');
});
