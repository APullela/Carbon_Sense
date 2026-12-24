import { expect, test } from '@playwright/test';
import { IDS, listen, openRide, ride } from './help';

test.describe.configure({ mode: 'parallel' });

for (const width of [2560, 1440, 1024, 390]) {
  test(`every word, sign and card stands where you can reach it at ${width}`, async ({ page, browserName }) => {
    test.skip(width > 2000 && browserName !== 'chromium', 'so many dots are slow in the test browsers');
    test.slow();
    await page.setViewportSize({ width, height: width < 500 ? 844 : width > 2000 ? 1440 : 900 });
    await openRide(page);
    for (let i = 0; i < IDS.length; i++) {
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

for (const [width, height] of [
  [1440, 790],
  [1280, 640],
  [390, 844],
] as const)
  test(`nothing you read gets into the top of the window while you scroll, at ${width} by ${height}`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'the test Safari measures tilted things without their depth');
    test.slow();
    await page.setViewportSize({ width, height });
    await openRide(page);
    // A busy test computer may get the flat page back. This test is about height, not speed.
    await page.evaluate(() => localStorage.setItem('cs-view', 'ride'));
    const high = await page.evaluate(async () => {
      const total = document.documentElement.scrollHeight - innerHeight,
        out: string[] = [];
      for (let k = 0; k <= 70; k++) {
        scrollTo({ top: (total * k) / 70, behavior: 'instant' });
        for (let i = 0; i < 9; i++) await new Promise(requestAnimationFrame);
        for (const e of document.querySelectorAll<HTMLElement>('[data-stand="card"], [data-stand="sign"]')) {
          const r = e.getBoundingClientRect();
          if (!e.dataset.away && r.height > 40 && r.top < Math.max(74, innerHeight * 0.17))
            out.push(`${e.className} at ${k}: ${Math.round(r.top)}`);
        }
      }
      return out;
    });
    expect(high).toEqual([]);
  });

test('flat view, then 3D again, ten times, leaves the page as it was', async ({ page }) => {
  test.slow();
  const bad = listen(page);
  await openRide(page);
  const print = () =>
    page.evaluate(() => {
      const m = document.querySelector('main')!.cloneNode(true) as HTMLElement;
      m.querySelectorAll('[style]').forEach((e) => e.removeAttribute('style'));
      m.querySelectorAll('.wheel, .gauge, .leverline, #made .num').forEach((e) => e.remove()); // these keep counting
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

test('somebody who starts on the flat page gets to 3D with one press', async ({ page }) => {
  await page.goto('/?flat');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Go 3D' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Flat view' })).toBeVisible();
});

test('the flat page can be chosen while 3D is still loading', async ({ page }) => {
  // The ride's own code never arrives here, like on a very slow connection.
  await page.route('**/*.js', async (r) => {
    const f = await r.fetch();
    if ((await f.text()).includes('compileAsync')) return;
    await r.fulfill({ response: f });
  });
  await page.goto('/?keep');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'wait');
  const view = page.getByRole('button', { name: 'Flat view' });
  await view.click();
  await expect(page.locator('html')).toHaveAttribute('data-view', 'flat');
  await expect(page.getByRole('button', { name: 'Go 3D' })).toBeVisible();
});

test('every cabin can be picked, flat and in 3D, with a mouse and with keys', async ({ page }) => {
  await openRide(page);
  await ride(page, 3);
  await page.waitForTimeout(700);
  // In 3D the cabins are drawn, so click all the way round the wheel and see which ones answer.
  const cabs = page.locator('#clean .cab'),
    picked = new Set<string>();
  // A click also turns the wheel a little. Going round in equal steps, a cabin could turn away in time with the clicks and be missed every
  // round, which happened once. Steps of 137.5 degrees never fall into a rhythm.
  for (let k = 0; k < 144 && picked.size < 8; k++) {
    // Two circles, one inside the other, so a wheel that is a little bigger or smaller still gets hit.
    const a = k * 2.39996,
      r = k % 2 ? 195 : 165;
    await page.mouse.click(418 + Math.sin(a) * r, 570 - Math.cos(a) * r * 0.9);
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
  // The whole wheel in the window, as a person would have it. Otherwise a cabin can be under the menu, and the click lands on a link.
  await page.locator('#clean .wheel').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  for (let i = 0; i < 8; i++) {
    await cabs.nth(i).click({ force: true });
    await expect(cabs.nth(i)).toHaveAttribute('aria-pressed', 'true');
  }
});

test('coming back to the flat page, the wheel is where it was in 3D, and does not jump', async ({ page }) => {
  await openRide(page);
  await ride(page, 3);
  // Long enough for the wheel to turn a good bit in 3D.
  await page.waitForTimeout(4000);
  await page.getByRole('button', { name: 'Flat view' }).click();
  const jump = await page.evaluate(async () => {
    const root = document.documentElement,
      cab = document.querySelector<HTMLElement>('#clean .cab')!;
    while (root.dataset.view !== 'flat') await new Promise(requestAnimationFrame);
    // In percent of the wheel's width. In one picture it turns by far less than one.
    let last = parseFloat(cab.style.left),
      most = 0;
    for (let i = 0; i < 40; i++) {
      await new Promise(requestAnimationFrame);
      const now = parseFloat(cab.style.left);
      most = Math.max(most, Math.abs(now - last));
      last = now;
    }
    return most;
  });
  expect(jump).toBeLessThan(1);
});

test('the gate cools the word down', async ({ page }) => {
  await openRide(page);
  await ride(page, 2);
  await page.getByRole('button', { name: 'Try the gate' }).click();
  await expect(page.getByRole('button', { name: 'Gate is on' })).toBeVisible();
  await expect(page.getByText('They’re out.')).toBeVisible();
  await expect(page.getByText('Put them out.')).toBeHidden();
  await expect
    .poll(() => page.locator('#wasted .word').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--heat')))
    .toBe('0');
  // The flat view has the same two arms, and they're down there too.
  await page.getByRole('button', { name: 'Flat view' }).click();
  await expect(page.locator('.boom')).toHaveAttribute('data-on', 'true');
});

test('the Tab key reaches every button and link in 3D, and the cart goes there', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari only tabs to links when the person turns that on');
  await openRide(page);
  const all = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        'main button:not(.cab), main a, main select, main input, main [role=slider]',
      ),
    ]
      .filter((e) => getComputedStyle(e).visibility === 'visible') // links in tabs that aren't open can't be reached, and shouldn't be
      .map((e) => e.innerText.slice(0, 40)),
  );
  const seen: string[] = [];
  for (let i = 0; i < 130 && seen.length < all.length; i++) {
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

test('the meter counts, the lever wastes power on purpose, and the loop always stops', async ({ page }) => {
  await openRide(page);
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

test('the page can be taken apart and put back together', async ({ page }) => {
  const bad = listen(page);
  await openRide(page);
  await ride(page, IDS.indexOf('made'));
  await expect(page.getByText(/Counted just now: [\d,]+ triangles/)).toBeVisible();
  await page.getByRole('button', { name: 'Show the skeleton' }).click();
  await page.getByRole('button', { name: 'Put the skin back' }).click();
  await page.getByRole('button', { name: 'Unroll the road' }).click();
  // For a moment in the middle everything lies exactly flat, and then it rolls up again.
  const lean = () =>
    page
      .locator('#made .card')
      .first()
      .evaluate((e) => {
        const m = new DOMMatrix(getComputedStyle(e).transform);
        return Math.abs(m.m14) + Math.abs(m.m24);
      });
  await expect.poll(lean, { timeout: 12_000, intervals: [60] }).toBeLessThan(1e-5);
  await expect.poll(lean, { timeout: 12_000 }).toBeGreaterThan(1e-5);
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride');
  for (const t of ['The holes', 'The letters', 'The track']) await page.getByRole('button', { name: t }).click();
  expect(bad).toEqual([]);
});

test('only scrolling moves the small train, and scrolling back brings it back', async ({ page }) => {
  await page.goto('/how-we-know');
  const car = page.locator('.track g g').first(),
    where = () => car.getAttribute('transform'),
    to = async (y: number) => {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      // It eases into place.
      await page.waitForTimeout(900);
      return where();
    };
  const a = await to(0);
  await page.waitForTimeout(700);
  expect(await where()).toBe(a);
  const b = await to(140);
  expect(b).not.toBe(a);
  expect(await to(0)).toBe(a);
});

test('a tiny link on a card that is leaving brings the card closer, and does not leave the page', async ({ page }) => {
  test.slow();
  await openRide(page);
  // A card is that small for a third of a second, while it leaves the road. A test's mouse is too slow for that, so the page itself clicks
  // in the very picture where it finds one. What the browser finds at a spot is what a finger would hit.
  const hit = await page.evaluate(async () => {
    const total = document.documentElement.scrollHeight - innerHeight;
    for (let top = total * 0.12; top < total; top += 60) {
      scrollTo({ top, behavior: 'instant' });
      for (let i = 0; i < 9; i++) {
        await new Promise(requestAnimationFrame);
        for (const a of document.querySelectorAll('[data-stand="card"] a')) {
          const card = a.closest<HTMLElement>('[data-stand="card"]')!,
            r = a.getBoundingClientRect(),
            clientX = r.x + r.width / 2,
            clientY = r.y + r.height / 2;
          if (card.dataset.away || card.getBoundingClientRect().width > card.offsetWidth * 0.3 || clientY < 90)
            continue;
          if (document.elementFromPoint(clientX, clientY) !== a) continue;
          a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX, clientY }));
          return true;
        }
      }
    }
    return false;
  });
  expect(hit).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-card', '');
  expect(new URL(page.url()).pathname).toBe('/');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-card', '');
  // Any card comes closer when you press it, and going on to something outside puts it back.
  await ride(page, 1);
  await page.waitForTimeout(900);
  await page.getByRole('heading', { name: 'Passed. Merged. Checked again.' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-card', '');
  await page.locator('#clean .cab').first().focus();
  await expect(page.locator('html')).not.toHaveAttribute('data-card', '');
});

test('the ride comes back by itself when the graphics chip takes it away', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  const root = page.locator('html');
  await page.goto('/');
  await expect(root).toHaveAttribute('data-view', 'ride', { timeout: 20_000 });
  await page.evaluate(() => scrollTo({ top: innerHeight * 4, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => scrollY),
    lose = () =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('.ride-gl')!;
        c.dataset.old = '';
        c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
      });
  for (let i = 0; i < 3; i++) {
    await lose();
    await expect(page.locator('.ride-gl:not([data-old])')).toHaveCount(1);
    await expect(root).toHaveAttribute('data-view', 'ride', { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Flat view' })).toBeEnabled();
    await page.waitForTimeout(1200);
    expect(Math.abs((await page.evaluate(() => scrollY)) - at)).toBeLessThan(4);
  }
  // A chip that keeps failing gets the flat page.
  await lose();
  await expect(root).toHaveAttribute('data-view', 'flat');
  await expect(page.getByRole('button', { name: '3D isn’t available here' })).toBeDisabled();
  await expect(page.getByText('Your graphics chip stopped the ride')).toBeVisible();
});

test('somebody reading the flat page stays there when the graphics chip gives up', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  const root = page.locator('html');
  await page.goto('/');
  await expect(root).toHaveAttribute('data-view', 'ride', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Flat view' }).click();
  await expect(root).toHaveAttribute('data-view', 'flat');
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    // As if the choice couldn't be kept, which is so in a private window.
    localStorage.removeItem('cs-view');
    scrollTo({ top: 1500, behavior: 'instant' });
    const c = document.querySelector<HTMLCanvasElement>('.ride-gl')!;
    c.dataset.old = '';
    c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('.ride-gl:not([data-old])')).toHaveCount(1);
  await page.waitForTimeout(1500);
  await expect(root).toHaveAttribute('data-view', 'flat');
  expect(await page.evaluate(() => scrollY)).toBe(1500);
  await page.getByRole('button', { name: 'Go 3D' }).click();
  await expect(root).toHaveAttribute('data-view', 'ride', { timeout: 20_000 });
});

test('it stops drawing when nobody touches it, and wakes at once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await page.addInitScript(() => {
    const w = window as unknown as { asked: number },
      ask = window.requestAnimationFrame.bind(window);
    w.asked = 0;
    window.requestAnimationFrame = (f) => {
      w.asked++;
      return ask(f);
    };
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride', { timeout: 20_000 });
  await page.waitForTimeout(1500);
  // 50 seconds pass at once.
  await page.evaluate(() => {
    const now = performance.now.bind(performance),
      ask = window.requestAnimationFrame;
    performance.now = () => now() + 50_000;
    window.requestAnimationFrame = (f) => ask((t) => f(t + 50_000));
  });
  const rest = page.getByText('Resting until you move'),
    asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  await expect(rest).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(500);
  const before = await asked();
  await page.waitForTimeout(1000);
  expect(await asked()).toBe(before);
  await page.mouse.move(400, 500);
  await expect(rest).toBeHidden();
  await expect.poll(asked).toBeGreaterThan(before + 3);
});
