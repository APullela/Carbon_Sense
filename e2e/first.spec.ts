import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { IDS, listen, test, there } from './help';

test.describe.configure({ mode: 'parallel' });

/** All of it is in sight. Chrome often says 0.9999999 for a name that is whole, because it stands between two dots. */
const WHOLE = 0.999;

test('the menu takes you to each part, and shows where you are', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-bones', 'fill');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-mark', '');
  for (const [name, id] of [
    ['Problem', 'reveal'],
    ['Proof', 'proof'],
    ['Give back', 'give'],
  ] as const) {
    await page.locator('.nav-track').getByRole('link', { name, exact: true }).click();
    await expect.poll(() => there(page, id)).toBeLessThan(3);
    await expect(page.locator(`#${id} h2`)).toBeInViewport({ ratio: 0.999 });
    await expect(page.locator('.nav-track [aria-current]')).toHaveText(name);
  }
  await page.evaluate(() => scrollBy(0, -200));
  await page.locator('.brand').click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('Back returns to where you were before you used the menu, and the lights go on', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-bones', 'fill');
  await page.locator('.nav-track').getByRole('link', { name: 'Proof', exact: true }).click();
  await expect(page).toHaveURL(/#proof$/);
  await expect.poll(() => there(page, 'proof')).toBeLessThan(3);
  await page.goBack();
  await expect(page).toHaveURL(/3050\/$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(50);
  // One small step up from the edge of a section and back once stopped the lights for good.
  for (const id of ['projects', 'clean', 'proof'])
    for (const by of [-40, -15]) {
      await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView());
      await page.waitForTimeout(700);
      await page.mouse.move(700, 500);
      await page.mouse.wheel(0, by);
      await page.waitForTimeout(400);
      await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView());
      await page.waitForTimeout(200);
    }
  expect(bad).toEqual([]);
});

test('the picture is only drawn again when something in it changes', async ({ page }) => {
  await page.addInitScript(() => {
    const p = WebGL2RenderingContext.prototype,
      draw = p.drawArraysInstanced;
    (window as unknown as { drawn: number }).drawn = 0;
    p.drawArraysInstanced = function (...a) {
      (window as unknown as { drawn: number }).drawn++;
      return draw.apply(this, a);
    };
  });
  const drawn = async (ms: number) => {
    const n = () => page.evaluate(() => (window as unknown as { drawn: number }).drawn),
      was = await n();
    await page.waitForTimeout(ms);
    return (await n()) - was;
  };
  // On the first page most pictures turn as long as somebody is there, so this begins at one that stands still.
  // Not the finder: over its circles the lights stay together, because they are what you point at.
  for (const path of ['/#reads', '/scan']) {
    await page.goto(path);
    await expect.poll(() => drawn(500), { timeout: 20_000 }).toBe(0);
    await page.mouse.move(500, 300);
    await page.mouse.move(620, 420, { steps: 4 });
    expect(await drawn(300), path).toBeGreaterThan(3);
  }
  await expect.poll(() => drawn(500), { timeout: 20_000 }).toBe(0);
});

test('the pictures move by themselves, and rest when nobody has done anything for a while', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(3500);
  const look = async (id: string) => {
    await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    // The answers of the AI come one after another first.
    await page.waitForTimeout(id === 'reads' ? 5000 : 1500);
    const a = await page.screenshot();
    await page.waitForTimeout(900);
    return Buffer.compare(a, await page.screenshot()) !== 0;
  };
  // The colors of the main button move as long as somebody is there. The first half is about the pictures alone.
  const quiet = await page.addStyleTag({ content: '.main > canvas { visibility: hidden }' });
  expect(await look('projects'), 'the 44 projects').toBe(true);
  expect(await look('gate'), 'the rope').toBe(true);
  expect(await look('give'), 'the tree').toBe(true);
  expect(await look('reads'), 'the piles').toBe(false);
  await quiet.evaluate((e) => (e as Element).remove());
  // As if the last movement had been a minute earlier.
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() - 60_000;
  });
  for (const id of ['projects', 'gate', 'give']) {
    await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(5000);
    const a = await page.screenshot();
    await page.waitForTimeout(900);
    expect(Buffer.compare(a, await page.screenshot()), id).toBe(0);
  }
});

test('the lights are drawn, and every part of the page can be scrolled through', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/');
  const lit = () =>
    page.evaluate(
      () =>
        new Promise<number>((ok) => {
          // At rest nothing is drawn, and a picture can only be read in the moment it is drawn. Coming back to a tab draws it once more.
          document.dispatchEvent(new Event('visibilitychange'));
          requestAnimationFrame(() => {
            const from = document.querySelector<HTMLCanvasElement>('.lights')!,
              c = document.createElement('canvas');
            c.width = 200;
            c.height = 120;
            const x = c.getContext('2d')!;
            x.drawImage(from, 0, 0, 200, 120);
            ok(x.getImageData(0, 0, 200, 120).data.filter((v, i) => i % 4 === 3 && v > 12).length);
          });
        }),
    );
  for (const id of IDS) {
    await page.locator(`#${id}`).evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
    await expect.poll(lit, { message: id }).toBeGreaterThan(40);
  }
  expect(bad).toEqual([]);
});

test('the projects can be chosen by mouse and by keyboard, and open their own page', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/');
  const names = page.locator('.names a'),
    open = page.locator('.names-say .btn');
  await expect(names).toHaveCount(41);
  await page.locator('#projects').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  // The rings land together with the lights. Before they take off they look landed too, so they have to stay down for a moment.
  let down = 0;
  await expect
    .poll(
      async () => {
        const all = await names.evaluateAll((l: HTMLElement[]) =>
          l.every(({ style: s }: HTMLElement) => !s.transform && !s.translate && !s.scale),
        );
        if (!all) down = 0;
        else down ||= Date.now();
        return down > 0 && Date.now() - down > 600;
      },
      { timeout: 12_000, intervals: [100] },
    )
    .toBe(true);
  await expect(open).toHaveText('Open claw-code');
  await names.nth(2).hover();
  await expect(open).toHaveText('Open bootstrap');
  await names.nth(2).focus();
  await page.keyboard.press('ArrowRight');
  await expect(names.nth(3)).toBeFocused();
  await names.nth(2).click();
  await expect(page).toHaveURL(/\/repeats\?of=twbs\/bootstrap$/);
});

test('the gate takes the repeats out, by hand and by keyboard', async ({ page }) => {
  await page.goto('/');
  const gate = page.getByRole('slider', { name: 'The gate' });
  await page.locator('#gate').evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
  await expect(gate).toHaveAttribute('aria-valuetext', '1,076 repeats left');
  // The camera has to arrive first.
  await page.waitForTimeout(1200);
  const r = (await gate.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(720, r.y + r.height / 2, { steps: 5 });
  await page.mouse.up();
  const left = Number((await gate.getAttribute('aria-valuetext'))!.replace(/\D/g, ''));
  expect(left).toBeGreaterThan(400);
  expect(left).toBeLessThan(700);
  await gate.press('End');
  await expect(gate).toHaveAttribute('aria-valuetext', '0 repeats left');
  await expect(page.getByText('Done. Every check that was needed still runs.')).toBeVisible();
});

test('our own check stands there finished, plays at its real speed for whoever asks, and that can be skipped', async ({
  page,
}) => {
  await page.goto('/');
  const race = page.locator('.race');
  await page.locator('#proof').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  // The 39 is there before the code has arrived, so first the quick show has to begin and end.
  await expect(race).toContainText('Same files both times', { timeout: 12_000 });
  await expect(race.locator('b').nth(0)).toContainText('39', { timeout: 9_000 });
  await expect(race.locator('b').nth(1)).toContainText('6');
  await race.getByRole('button', { name: 'Watch it at the real speed' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const was = await page.evaluate(() => scrollY);
  await race.getByRole('button', { name: 'Watch it at the real speed' }).click();
  expect(Math.abs((await page.evaluate(() => scrollY)) - was), 'pressing it moves nothing').toBeLessThan(3);
  await expect(race).toContainText('This is the real speed');
  await expect.poll(async () => parseInt(await race.locator('b').first().innerText()), { timeout: 12_000 }).toBe(3);
  await race.getByRole('button', { name: 'Skip to the end' }).click();
  await expect(race.locator('b').nth(0)).toContainText('39');
  await expect(race.locator('b').nth(1)).toContainText('6');
  await expect(race.getByRole('button', { name: 'Watch it at the real speed' })).toBeVisible();
});

test('the ring of hours turns by hand and by keyboard', async ({ page }) => {
  await page.goto('/');
  const ring = page.getByRole('slider', { name: 'The next 24 hours' });
  await ring.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(1800);
  const now = async () => Number(await ring.getAttribute('aria-valuenow')),
    was = await now();
  await ring.press('ArrowRight');
  await expect.poll(now).toBe((was + 1) % 24);
  const r = (await ring.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + 20);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width - 20, r.y + r.height / 2, { steps: 8 });
  await page.mouse.up();
  // A quarter of the way round is six hours.
  await expect.poll(async () => Math.abs((((await now()) - was - 1 - 18 + 60) % 24) - 12)).toBeLessThan(2);
});

test('a name on the map opens its project without loading the site again', async ({ page }) => {
  await page.route('https://api.github.com/**', () => {
    /* never answers */
  });
  await page.goto('/');
  await page.evaluate(() => (document.documentElement.dataset.same = 'yes'));
  await page.getByRole('button', { name: 'Explore the lights' }).click();
  await page.locator('.explore li a:not([data-far])', { hasText: 'claw-code' }).click();
  await expect(page).toHaveURL(/\/repeats\?of=.*claw-code/);
  await expect(page.getByText('Reading the newest checks of')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-same', 'yes');
  await expect(page.locator('html')).not.toHaveAttribute('data-explore');
});

for (const [width, height] of [
  [360, 740],
  [390, 844],
  [667, 375],
])
  test(`the map of all the lights opens at the project with the most repeats, ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: width!, height: height! });
    await page.goto('/');
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: 'Explore the lights' }).click();
    const seen = page.locator('.explore li a:not([data-far])');
    // Until the lights have landed, no name has its place, and in the very first moment all of them count as near.
    await page.waitForTimeout(1500);
    await expect.poll(() => seen.count()).toBeGreaterThan(3);
    await expect(seen.filter({ hasText: 'claw-code' })).toBeInViewport({ ratio: WHOLE });
  });

test('the map of all the lights can be dragged from a name too, and only a press without moving opens it', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Explore the lights' }).click();
  await page.waitForTimeout(3500);
  const name = page.locator('.explore li a:not([data-far])').filter({ hasText: 'AutoGPT' }),
    was = (await name.boundingBox())!,
    x = was.x + was.width / 2,
    y = was.y + was.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 50, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await name.boundingBox())!.x - was.x).toBeGreaterThan(40);
  await expect(page.locator('dialog.explore')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
  await name.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/repeats\?of=.*AutoGPT/);
});

for (const id of ['projects', 'reveal', 'clean'])
  test(`a link to ${id} stops where its picture is complete, and lets you scroll on`, async ({ page }) => {
    await page.goto(`/#${id}`);
    await page.waitForTimeout(1500);
    expect(await there(page, id)).toBeLessThan(3);
    await page.mouse.move(700, 500);
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(600);
    // Something on the page gets another size later, and you stay where you went.
    const was = await page.evaluate(() => scrollY);
    await page.evaluate(() => dispatchEvent(new Event('resize')));
    await page.waitForTimeout(400);
    expect(Math.abs((await page.evaluate(() => scrollY)) - was)).toBeLessThan(3);
    expect(await there(page, id)).toBeGreaterThan(50);
  });

test('the names on the map of all the lights are easy to read', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Explore the lights' }).click();
  await expect(page.locator('.explore li a:not([data-far])').filter({ hasText: 'claw-code' })).toBeInViewport({
    ratio: WHOLE,
  });
  // Names fade in while the camera arrives. Once it stands still they have to be easy to read.
  await expect(async () => {
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  }).toPass({ timeout: 15_000 });
});

test('the Tab key goes to the first project at once, also while the lights are still coming', async ({
  page,
  browserName,
}) => {
  await page.goto('/');
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Explore the lights' }).click();
  await expect(page.locator('dialog.explore')).toBeVisible();
  await page.waitForTimeout(100);
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(page.locator('.explore li a').first()).toBeFocused();
  await expect(page.locator('.explore [role=status]')).toContainText('424 of 885 checks at claw-code were repeats');
});

test('the lights can be explored, and Escape brings you back', async ({ page, browserName }) => {
  const bad = listen(page);
  await page.goto('/');
  await page.waitForTimeout(1000);
  const b = page.getByRole('button', { name: 'Explore the lights' });
  await b.click();
  await expect(page.locator('dialog.explore')).toBeVisible();
  await expect(page.locator('.explore li a').first()).toBeAttached();
  // The project with the most repeats has its name in the first view, and every name in sight is whole.
  const seen = page.locator('.explore li a:not([data-far])');
  await expect(seen.filter({ hasText: 'claw-code' })).toBeInViewport({ ratio: WHOLE });
  const cut = await seen.evaluateAll(
    (all) =>
      all.filter((a) => {
        const q = a.getBoundingClientRect();
        return q.left < 0 || q.top < 0 || q.right > innerWidth || q.bottom > innerHeight;
      }).length,
  );
  expect(cut).toBe(0);
  // With the Tab key you stand in front of one project, with its name and its numbers.
  const says = page.locator('.explore [role=status]');
  await expect(says).toContainText('Drag to move');
  // Safari only goes to links with Option and Tab, unless you change a setting.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(says).toContainText('424 of 885 checks at claw-code were repeats');
  const name = (await says.locator('.whole').textContent())!;
  await expect(seen.filter({ has: page.getByText(name, { exact: true }) })).toBeInViewport({ ratio: WHOLE });
  await expect.poll(() => seen.count()).toBeLessThan(6);
  // Pressing beside the circle goes back out.
  await page.mouse.click(700, 40);
  await expect(says).toContainText('Drag to move');
  // Every circle is in sight, and nearly every one has room for its name. No two names touch.
  await expect.poll(() => seen.count()).toBeGreaterThan(30);
  const touch = await seen.evaluateAll((all) => {
    const q = all.map((a) => {
      const r = document.createRange();
      r.selectNodeContents(a);
      return r.getBoundingClientRect();
    });
    return q.filter((a, i) =>
      q.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
    ).length;
  });
  expect(touch).toBe(0);
  // The floor goes along with your hand.
  const one = seen.filter({ hasText: 'langflow' }),
    rests = async () => {
      let old = -1;
      await expect
        .poll(async () => {
          const x = (await one.boundingBox())!.x,
            same = Math.abs(x - old) < 0.2;
          old = x;
          return same;
        })
        .toBe(true);
    };
  await rests();
  const was = (await one.boundingBox())!;
  await page.mouse.move(700, 800);
  await page.mouse.down();
  await page.mouse.move(760, 740, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await one.boundingBox())!.x - was.x).toBeGreaterThan(30);
  await rests();
  const goal = (await seen.filter({ hasText: 'cc-switch' }).boundingBox())!;
  await page.mouse.move(goal.x + goal.width / 2, goal.y - 20);
  await page.mouse.wheel(0, -900);
  await page.mouse.wheel(0, -900);
  await expect(says).toContainText('were repeats');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.explore')).toBeHidden();
  await expect(b).toBeFocused();
  expect(bad).toEqual([]);
});

test('all buttons but the main one share one calm look, and the outline turns orange under the mouse', async ({
  page,
}) => {
  for (const path of ['/', '/scan', '/about']) {
    await page.goto(path);
    await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
    const calm = await page.locator(':is(.btn, .go, .explore-btn):not(.main)').evaluateAll((all) =>
      all.map((e) => ({
        paint: [getComputedStyle(e).backgroundImage, getComputedStyle(e, '::before').content],
        round: parseFloat(getComputedStyle(e).borderRadius) >= 20,
        moving: e.querySelectorAll('canvas').length,
      })),
    );
    expect(calm.length, path).toBeGreaterThan(0);
    for (const b of calm) expect(b, path).toEqual({ paint: ['none', 'none'], round: true, moving: 0 });
  }
  await page.goto('/scan');
  const b = page.getByRole('button', { name: 'Choose files' }),
    edge = () => b.evaluate((e) => getComputedStyle(e).boxShadow);
  expect(await edge()).not.toContain('255, 107, 43');
  await b.hover();
  await expect.poll(edge).toContain('255, 107, 43');
});

test('the headline never moves while the page loads', async ({ browser }) => {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ] as const)
    for (let i = 0; i < 3; i++) {
      const page = await browser.newPage({ viewport: { width, height } });
      // Looks right after each picture that is painted.
      await page.addInitScript(() => {
        const seen = ((window as unknown as { seen: number[] }).seen = []) as number[],
          after = new MessageChannel(),
          look = () => {
            after.port2.postMessage(0);
            requestAnimationFrame(look);
          };
        after.port1.onmessage = () => {
          const h = document.querySelector('main h1');
          if (h) seen.push(Math.round(h.getBoundingClientRect().top));
        };
        requestAnimationFrame(look);
      });
      await page.goto('/');
      await expect(page.locator('.names a')).toHaveCount(41);
      await page.waitForTimeout(1200);
      const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
      expect(Math.max(...seen) - Math.min(...seen), `${width}: ${[...new Set(seen)].join(' ')}`).toBeLessThan(6);
      await page.close();
    }
});
test('the menu opens as big words on a phone and gives focus back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const b = page.getByRole('button', { name: 'Menu' });
  await b.click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(b).toBeFocused();
  // Nothing covers the words on the way down, and one step up brings the button back.
  await b.blur();
  const main = page.locator('#main');
  for (const top of [900, 700, 1e6]) {
    await main.evaluate((_, top) => scrollTo({ top, behavior: 'instant' }), top);
    await page.waitForTimeout(400);
    await expect(b).toBeInViewport({ ratio: 1 });
  }
  await expect(b).toBeVisible();
});

test('the meter counts, and the lever wastes power on purpose and always stops', async ({ page }) => {
  await page.goto('/how-we-know');
  const box = page.locator('.gauge');
  await box.evaluate((e) => {
    for (let d = e.closest('details'); d; d = d.parentElement!.closest('details')) d.open = true;
  });
  const count = async () => Number((await box.locator('.gauge-count').innerText()).replace(/\D/g, '')),
    before = await count();
  // Its number stands above the button. It once lay over the words, in the color of the page.
  const number = (await page.locator('.gauge-count').boundingBox())!,
    lever = (await page.getByRole('button', { name: 'Pull the lever' }).boundingBox())!;
  expect(number.height).toBeGreaterThan(40);
  expect(number.y + number.height).toBeLessThanOrEqual(lever.y);
  await page.getByRole('button', { name: 'Pull the lever' }).click();
  await expect(page.getByRole('button', { name: 'Let it rest' })).toBeVisible();
  await expect.poll(count, { timeout: 6000 }).toBeGreaterThan(before + 5);
  await expect(page.getByRole('button', { name: 'Pull the lever' })).toBeVisible({ timeout: 9000 });
});

test('going back puts you where you were', async ({ page }) => {
  await page.goto('/');
  const link = page.locator('#clean').getByRole('link', { name: 'Plan a job' });
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => scrollY);
  await link.click();
  await expect(page).toHaveURL(/\/clean-hours$/);
  await page.goBack();
  await expect.poll(() => page.evaluate((y) => Math.abs(scrollY - y), y)).toBeLessThan(40);
});

test('leaving while the lights fly breaks nothing', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/');
  await page.locator('#proof').evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
  await page.waitForTimeout(500);
  await page.locator('footer').getByRole('link', { name: 'At home' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.locator('.brand').click();
  await expect(page).toHaveURL(/\/$/);
  await page.locator('.nav .cta').click();
  await expect(page).toHaveURL(/\/repeats$/);
  await page.waitForTimeout(1600);
  expect(bad).toEqual([]);
});

test('on short phones and in small windows, nothing on the first page lies on top of words', async ({ page }) => {
  for (const [width, height] of [
    [390, 664],
    [360, 660],
    [320, 568],
    [844, 390],
    [667, 375],
    [900, 760],
    [760, 780],
    [1000, 900],
    [1000, 1200],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.names a')).toHaveCount(41);
    const hit = await page.evaluate(() => {
      const lies = (e: Element) => e.getBoundingClientRect(),
        box = (q: string) => [...document.querySelectorAll(q)].map(lies),
        over = (a: string, b: string) =>
          box(a).some((x) =>
            box(b).some((y) => x.left < y.right && y.left < x.right && x.top < y.bottom - 1 && y.top < x.bottom - 1),
          );
      return {
        projects: over('.names a > i', '.names-say p, .names-say .btn'),
        heading: over('.names-say', '.scene-projects h2'),
        ring: over('.hourring > span i', '.hours-words h2'),
        gate:
          over('.gate-count', '.gate-code, .gate-words p') || over('.gate-line span', '.gate-code pre, .gate-words'),
        opening: over('.start-key', '.askbox-try'),
        names: [...document.querySelectorAll('.names a')].some((a) => {
          const name = lies(a.querySelector('span')!);
          return name.width > 0 && lies(a.querySelector('i')!).bottom > name.top + 4;
        }),
        hint: [...document.querySelectorAll<HTMLInputElement>('.askbox-form input')].some((i) => {
          const css = getComputedStyle(i),
            pen = document.createElement('canvas').getContext('2d')!;
          pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
          return (
            pen.measureText(i.placeholder).width >
            i.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
          );
        }),
        edge: box('.hourring > span i').some((x) => x.width && (x.left + 8 < 0 || x.right - 8 > innerWidth)),
      };
    });
    expect(hit, `${width} by ${height}`).toEqual({
      projects: false,
      heading: false,
      ring: false,
      gate: false,
      opening: false,
      names: false,
      hint: false,
      edge: false,
    });
    // The three balls stand clear of the words, and all three are whole in the window.
    const clear = await page.evaluate(
      () =>
        document.querySelector('.start-in')!.getBoundingClientRect().top -
        document.querySelector('.tags')!.getBoundingClientRect().top,
    );
    expect(clear).toBeGreaterThan(0);
  }
});

test('the menu brings you exactly to a part of the first page', async ({ page }) => {
  await page.goto('/#clean');
  await expect.poll(() => there(page, 'clean')).toBeLessThan(3);
  await page.goto('/about');
  await page.locator('.nav').getByRole('link', { name: 'Proof' }).first().click();
  await expect(page).toHaveURL(/#proof$/);
  await expect.poll(() => there(page, 'proof')).toBeLessThan(3);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('.nav').getByRole('link', { name: 'Problem' }).first().click();
  await expect.poll(() => there(page, 'reveal')).toBeLessThan(3);
});

test('a reload, and coming back from another page, keeps your place on the first page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
  await page.waitForTimeout(500);
  const y = () => page.evaluate(() => scrollY),
    end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  // Also near the end, where the page is longer than it was before our code had arrived.
  for (const part of [0.3, 0.85]) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), end * part);
    await page.waitForTimeout(400);
    await page.reload();
    await expect.poll(async () => Math.abs((await y()) - end * part)).toBeLessThan(6);
    await page.waitForTimeout(700);
    expect(Math.abs((await y()) - end * part)).toBeLessThan(6);
    await page.locator('.nav .cta a').click();
    await expect(page).toHaveURL(/repeats/);
    await expect.poll(y).toBeLessThan(5);
    await page.goBack();
    await expect.poll(async () => Math.abs((await y()) - end * part)).toBeLessThan(6);
  }
  // A link to the page itself still begins at the top.
  await page.locator('.nav .cta a').click();
  await page.locator('.brand').click();
  await expect(page.locator('.nav')).toHaveAttribute('data-bones', 'fill');
  await expect.poll(y).toBeLessThan(5);
});

test('the page never scrolls by itself, what you read is flat, and what you have passed only gets smaller, never squashed or slanted', async ({
  browser,
}) => {
  test.slow();
  for (const [reducedMotion, width, height] of [
    ['reduce', 1440, 900],
    ['no-preference', 1440, 900],
    ['no-preference', 820, 1180],
    ['no-preference', 390, 844],
  ] as const) {
    const c = await browser.newContext({ reducedMotion, viewport: { width, height } }),
      p = await c.newPage(),
      road = reducedMotion !== 'reduce';
    await p.goto('/');
    await p.waitForTimeout(1500);
    const end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    let smaller = 0,
      stands = 0;
    for (let k = 0; k <= 12; k++) {
      const y = Math.round((end * k) / 12);
      await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await p.waitForTimeout(350);
      const seen = await p.evaluate(() => {
        const bend = parseFloat(getComputedStyle(document.querySelector('.story')!).paddingTop) || 0,
          dock = document.querySelector('.nav')!.getBoundingClientRect().bottom;
        return {
          at: scrollY,
          bend,
          words: [
            ...document.querySelectorAll<HTMLElement>('.story :is(h1, h2, p, a, button, pre, li, figure, .hourring)'),
          ].flatMap((e) => {
            // What lies in a closed "More" isn't drawn at all.
            if (!e.checkVisibility()) return [];
            // A circle can be taller than its link, or lower.
            const boxes = [e, ...e.querySelectorAll(':scope > i')].map((x) => x.getBoundingClientRect()),
              q = {
                width: boxes[0]!.width,
                height: boxes[0]!.height,
                top: Math.min(...boxes.map((b) => b.top)),
                bottom: Math.max(...boxes.map((b) => b.bottom)),
              };
            if (q.width < 0.5 || q.height < 0.5 || q.bottom < 0 || q.top > innerHeight) return [];
            let clear = 1,
              // How much of that the road did. An answer that is still being read isn't there yet, on any page.
              byRoad = 1;
            // A circle that is still flying in isn't where it belongs yet.
            if (e.closest<HTMLElement>('.names a')?.style.scale) return [];
            const all: DOMMatrix[] = [];
            // A card moves up the road as one piece, so it counts from its upper edge on.
            let plate = q.top;
            for (let n: HTMLElement | null = e; n && n.id !== 'main'; n = n.parentElement) {
              const css = getComputedStyle(n);
              clear *= +css.opacity;
              byRoad *= +(n.style.opacity || 1);
              if (css.transform === 'none') continue;
              all.push(new DOMMatrix(css.transform));
              // The large card goes away from its far edge on.
              const [gone, whole] = [...css.maskImage.matchAll(/([-\d.]+)px/g)].map((m) => +m[1]!);
              if (whole !== undefined) {
                let low = e.offsetHeight / 2;
                for (let o: HTMLElement | null = e; o && o !== n; o = o.offsetParent as HTMLElement) low += o.offsetTop;
                // Of the card itself, only what can be seen counts: from the place on where its mask lets 1 in 10 through.
                if (n === e) {
                  const m = all.at(-1)!,
                    zoom = (e as { currentCSSZoom?: number }).currentCSSZoom ?? 1,
                    place = (down: number) => {
                      const q = m.transformPoint({ x: 0, y: down - e.offsetHeight / 2 });
                      return (q.y / q.w) * zoom;
                    };
                  q.top += place(gone! + (whole - gone!) * 0.1) - place(0);
                } else clear *= Math.min(1, Math.max(0, (low - gone!) / (whole - gone!)));
              }
              plate = Math.min(plate, n.getBoundingClientRect().top);
            }
            return {
              name: `${e.closest('.stop')?.id} ${e.tagName} ${e.textContent!.trim().slice(0, 24)}`,
              ring: e.matches('.hourring, .hourring *'),
              // The names under the molecule, or the ring. Such a high thing gets smaller before its foot has left where you read.
              stood: e.matches('.tags *, .hourring, .hourring *'),
              top: q.top,
              bottom: q.bottom,
              plate,
              clear,
              byRoad,
              dock,
              // Just as the page wrote it: not smaller, not bigger.
              full: all.every((m) => Math.abs(m.a - 1) < 1e-4),
              // Parallel to the page: as much smaller in height as in width, not leaning, and never like in a mirror.
              shape: all.every((m) => m.is2D && !m.b && !m.c && Math.abs(m.a - m.d) < 1e-4 && m.a > 0),
              // Only smaller, never bigger.
              away: all.every((m) => m.a <= 1 + 1e-4),
            };
          }),
        };
      });
      const at = `place ${k} at ${width}`;
      expect(seen.words.length, `${at} has words`).toBeGreaterThan(0);
      expect(Math.abs(seen.at - y), at).toBeLessThan(2);
      if (road) expect(seen.bend, at).toBeGreaterThan(height * 0.15);
      else expect(seen.bend, at).toBe(0);
      for (const w of seen.words) {
        const what = `${w.name}, ${at}`;
        if (!road || (w.plate >= seen.bend && !w.stood)) expect(w.full, what).toBe(true);
        expect(w.shape && w.away, what).toBe(true);
        // Gone before it comes to the dock.
        if (road && w.top < w.dock + 2) expect(w.clear, what).toBeLessThan(0.12);
        if (road && w.plate >= seen.bend) expect(w.byRoad, what).toBeGreaterThan(0.99);
        if (!w.full) smaller++;
        if (w.ring && w.bottom < seen.bend) stands++;
      }
    }
    if (road) expect(smaller, 'something is further up the road').toBeGreaterThan(5);
    else expect(smaller + stands).toBe(0);
    await c.close();
  }
});

test('words hover over the road with a soft shadow, and rise a little under the mouse', async ({ browser }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const c = await browser.newContext({ reducedMotion, viewport: { width: 1440, height: 900 } }),
      p = await c.newPage(),
      road = reducedMotion !== 'reduce';
    await p.goto('/');
    await p.waitForTimeout(1500);
    for (const at of ['#start h1', '#start .askbox-form']) {
      const it = p.locator(at),
        look = () =>
          it.evaluate((e) => {
            const s = getComputedStyle(e);
            return { top: e.getBoundingClientRect().top, shadow: s.textShadow + s.boxShadow };
          }),
        box = (await it.boundingBox())!;
      await p.mouse.move(5, 5);
      await p.waitForTimeout(400);
      const still = await look();
      // Its lower edge, too: if it rose away from the mouse there, it would shake.
      for (const y of [box.y + box.height / 2, box.y + box.height - 1]) {
        await p.mouse.move(box.x + 40, y);
        await p.waitForTimeout(400);
        const up = await look();
        if (road) {
          expect(still.top - up.top, at).toBeGreaterThan(2);
          expect(still.top - up.top, at).toBeLessThan(9);
          expect(up.shadow, at).not.toBe(still.shadow);
        } else expect(up, at).toEqual(still);
      }
    }
    await c.close();
  }
});

test('lights swirl around the mouse in the circle it points at, and stay inside it', async ({ browser }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const c = await browser.newContext({ reducedMotion, viewport: { width: 1440, height: 900 } }),
      p = await c.newPage();
    await p.goto('/');
    await p.waitForTimeout(1500);
    await p.locator('#projects').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    await p.waitForTimeout(4500);
    const ring = (await p.locator('.names a').nth(3).locator('i').boundingBox())!,
      r = ring.width / 2,
      [x, y] = [ring.x + r, ring.y + ring.height / 2],
      clip = { x: Math.round(x - r * 2), y: Math.round(y - r), width: Math.round(r * 4), height: Math.round(r * 2) },
      /** The middle of the orange lights in this circle, from the middle of the circle, and how many orange lights are beside it. */
      orange = async () => {
        const png = (await p.screenshot({ clip })).toString('base64');
        return p.evaluate(
          async ([png, r]) => {
            const img = new Image();
            img.src = `data:image/png;base64,${png}`;
            await img.decode();
            const g = Object.assign(document.createElement('canvas'), {
              width: img.width,
              height: img.height,
            }).getContext('2d')!;
            g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, img.width, img.height).data;
            let [n, sx, sy, out] = [0, 0, 0, 0];
            for (let i = 0; i < d.length; i += 4) {
              if (d[i]! < 130 || d[i]! < d[i + 2]! * 1.6) continue;
              const u = ((i / 4) % img.width) - img.width / 2,
                v = Math.floor(i / 4 / img.width) - img.height / 2;
              if (Math.hypot(u, v) > (r as number)) out++;
              else ((n += 1), (sx += u), (sy += v));
            }
            return { n, x: sx / n, y: sy / n, out };
          },
          [png, r] as const,
        );
      };
    const before = await orange();
    expect(before.n).toBeGreaterThan(20);
    await p.mouse.move(x, y);
    await p.mouse.move(x + r * 0.4, y - r * 0.2, { steps: 5 });
    await p.waitForTimeout(1200);
    const on = await orange();
    if (reducedMotion === 'reduce') {
      expect(Math.abs(on.x - before.x)).toBeLessThan(1);
      expect(Math.abs(on.y - before.y)).toBeLessThan(1);
    } else {
      // Its heart, the repeats, has come to the mouse, and nothing left the circle.
      expect(on.x - before.x).toBeGreaterThan(r * 0.2);
      expect(on.y - before.y).toBeLessThan(-r * 0.08);
      expect(on.out).toBeLessThanOrEqual(before.out + 4);
      await p.mouse.move(x, 700);
      await p.waitForTimeout(2500);
      const after = await orange();
      expect(Math.abs(after.x - before.x), 'it goes back').toBeLessThan(2);
      expect(Math.abs(after.y - before.y), 'it goes back').toBeLessThan(2);
    }
    await c.close();
  }
});

test('a link to a part shows its headline below the dock, also on a phone held sideways', async ({ page }) => {
  for (const [width, height] of [
    [844, 390],
    [1366, 625],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.names a')).toHaveCount(41);
    for (const id of ['projects', 'reveal', 'gate', 'reads', 'proof', 'clean', 'give', 'yours']) {
      await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
      const at = `${id} at ${width}`;
      await expect
        .poll(
          () =>
            page
              .locator(`#${id} h2`)
              .first()
              .evaluate((e) => {
                const q = e.getBoundingClientRect(),
                  bar = document.querySelector('.nav')!.getBoundingClientRect().bottom;
                return q.top > bar && q.bottom < innerHeight && +getComputedStyle(e).opacity > 0.9;
              }),
          { message: at },
        )
        .toBe(true);
    }
  }
});

test('lines lie beside the page and never under its words: with the road, on the flat page, and none with high contrast', async ({
  page,
}) => {
  const lines = () =>
    page.evaluate(() => {
      const css = getComputedStyle(document.body, '::before');
      return css.display === 'none' ? 'none' : css.backgroundImage;
    });
  // The road draws its own.
  await page.goto('/');
  await expect.poll(() => page.locator('.names a').count()).toBe(41);
  expect(await lines()).toBe('none');
  // The flat page has a still picture of them.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const file = page.waitForResponse('**/land.svg');
  await page.reload();
  expect((await file).status()).toBe(200);
  expect(await lines()).toContain('land.svg');
  // They end where the words begin, and below the dock.
  const free = await page.evaluate(() => {
    const css = getComputedStyle(document.body, '::before');
    return {
      side: document.querySelector('h1')!.getBoundingClientRect().left - parseFloat(css.width) * 0.85,
      top: parseFloat(css.top) - document.querySelector('.nav')!.getBoundingClientRect().bottom,
    };
  });
  expect(free.side).toBeGreaterThan(-45);
  expect(free.top).toBeGreaterThan(20);
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  await expect.poll(lines).toBe('none');
});

test('the road is drawn: wide at the bottom, narrow far away, with an orange edge on both sides', async ({
  browser,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [820, 1180],
    [390, 844],
  ] as const) {
    const c = await browser.newContext({ viewport: { width, height } }),
      p = await c.newPage();
    await p.goto('/');
    await expect.poll(() => p.locator('.names a').count()).toBe(41);
    await p.waitForTimeout(1500);
    // Where the outermost orange pixel near the road's edge is, in rows at the bend, further up, and over the dock.
    const src = (await p.screenshot()).toString('base64'),
      bend = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.story')!).paddingTop)),
      wide = await p.evaluate(
        async ([src, rows]) => {
          const img = new Image();
          img.src = `data:image/png;base64,${src}`;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const g = c.getContext('2d')!;
          g.drawImage(img, 0, 0);
          return (rows as number[]).map((y) => {
            const d = g.getImageData(0, Math.round(y), c.width, 1).data,
              hot = (x: number) => d[x * 4]! > 50 && d[x * 4]! > d[x * 4 + 2]! * 1.8;
            // From the middle outwards: the first orange pixel is the edge of the road.
            let a = c.width >> 1,
              b = a;
            while (a > 0 && !hot(a)) a--;
            while (b < c.width - 1 && !hot(b)) b++;
            return b - a;
          });
        },
        [src, [bend - 4, bend * 0.7, 5]] as const,
      );
    expect(wide[0], `at the bend, ${width}`).toBeGreaterThan(width * 0.7);
    expect(wide[1], `further up, ${width}`).toBeLessThan(wide[0]!);
    expect(wide[2], `far away, ${width}`).toBeLessThan(wide[1]!);
    expect(wide[2], `far away, ${width}`).toBeLessThan(wide[0]! * 0.8);
    await c.close();
  }
});

test('with less movement asked for, a jump to another section also changes the still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForTimeout(1500);
  const look = async (id: string, by: number) => {
    await page.locator(`#${id}`).evaluate((e, by) => scrollTo(0, (e as HTMLElement).offsetTop + by), by);
    await page.waitForTimeout(900);
    return (await page.screenshot({ clip: { x: 0, y: 100, width: 1200, height: 560 } })).toString('base64');
  };
  // All of these start at the very top of the window, so only the section itself is different.
  for (const id of ['projects', 'reveal', 'gate', 'reads', 'proof', 'clean', 'give']) {
    const jumped = await look(id, 0);
    await look(id, 4);
    const other = await page.evaluate(
      async (two) => {
        const [x, y] = await Promise.all(
          two.map(async (src) => {
            const img = new Image();
            img.src = `data:image/png;base64,${src}`;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext('2d')!;
            g.drawImage(img, 0, 0);
            return g.getImageData(0, 0, c.width, c.height).data;
          }),
        );
        return x!.reduce((n, v, i) => n + Number(Math.abs(v - y![i]!) > 40), 0) / x!.length;
      },
      [jumped, await look(id, 0)],
    );
    expect(other, id).toBeLessThan(0.002);
  }
});

test('what you have read moves away evenly, comes back the same way, and the 44 projects can be pressed for long', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2000);
  const h2 = page.locator('#projects h2'),
    at = async (y: number) => {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await page.waitForTimeout(600);
      return { ...(await h2.boundingBox())!, clear: await h2.evaluate((e) => +getComputedStyle(e).opacity) };
    },
    from = await page.locator('#projects').evaluate((e) => (e as HTMLElement).offsetTop - innerHeight * 0.45),
    down = [];
  for (let k = 0; k <= 12; k++) down.push(await at(from + k * 60));
  const bend = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.story')!).paddingTop));
  expect(bend).toBeGreaterThan(100);
  let last = 60;
  // Once it can't be seen any more, it has gone.
  const far = down.findIndex((q) => q.clear < 0.02);
  expect(far, 'far away it goes').toBeGreaterThan(5);
  expect(down[far - 1]!.y, 'it has gone a long way by then').toBeLessThan(bend * 0.75);
  down.slice(1, far).forEach((q, k) => {
    const before = down[k]!,
      gone = before.y - q.y;
    if (q.y >= bend) {
      // While you read it, it goes exactly as far as you scroll and keeps its size.
      expect(Math.abs(q.width - before.width), `step ${k}`).toBeLessThan(1);
      expect(Math.abs(gone - 60), `step ${k}`).toBeLessThan(2);
    } else {
      // On the road it goes on up, slower every time, and gets smaller. Only far away, where the road turns up, it gains a little again.
      expect(gone, `step ${k}`).toBeGreaterThan(3);
      expect(gone, `step ${k}`).toBeLessThan(last + (q.y > bend * 0.7 ? 2 : 6));
      expect(gone, `never faster than you scroll, step ${k}`).toBeLessThan(60);
      expect(q.width, `step ${k}`).toBeLessThan(before.width + 0.5);
      last = gone;
    }
  });
  expect(down[far - 1]!.width, 'far away it is small').toBeLessThan(down[0]!.width * 0.9);
  for (let k = 11; k >= 0; k--) {
    const q = await at(from + k * 60);
    expect(Math.abs(q.y - down[k]!.y), `back at ${k}`).toBeLessThan(1);
    expect(Math.abs(q.width - down[k]!.width), `back at ${k}`).toBeLessThan(1);
  }
  // While its circles are in the window, every one of them can be pressed.
  await page.evaluate(() => document.getElementById('projects')!.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(900);
  const rest = await page.evaluate(() => scrollY);
  for (const by of [0, 60, 110]) {
    await at(rest + by);
    // With a real mouse. The test's own "click" scrolls the page when a circle is just rising towards the mouse.
    for (const k of [0, 8, 20, 40]) {
      const a = page.locator('.names a').nth(k),
        q = (await a.boundingBox())!,
        [x, y] = [q.x + q.width / 2, q.y + q.height / 2];
      await page.mouse.move(x, y);
      await page.waitForTimeout(250);
      expect(
        await a.evaluate((e, [x, y]) => document.elementFromPoint(x!, y!)?.closest('a') === e, [x, y]),
        `circle ${k} after ${by}`,
      ).toBe(true);
    }
    expect(await page.evaluate(() => scrollY), 'pressing moved nothing').toBe(rest + by);
  }
});

test('the keyboard and the browser find words far away', async ({ page, browserName }) => {
  await page.goto('/');
  await page.waitForTimeout(2200);
  // Tab reaches a link in another section, and the page goes there.
  await page.locator('#proof a').first().focus();
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await page.waitForTimeout(1200);
  await expect(page.locator('#proof :focus')).toBeInViewport({ ratio: WHOLE });
  // So does whatever the browser itself wants to show, like a word somebody searches for.
  for (const q of ['#give .picks ol li:last-child', '#gate .gate-code', '#start h1']) {
    await page.locator(q).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(900);
    await expect(page.locator(q), q).toBeInViewport({ ratio: 0.9 });
  }
});

test('on a phone the text box works at the first tap, and a tap on a circle chooses it for the button', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Firefox can’t play a phone here.');
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
    page = await c.newPage();
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/');
  await page.waitForTimeout(2200);
  await page.locator('.start-in input').tap();
  await expect(page.locator('.start-in input')).toBeFocused();
  await page.locator('#projects').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(1500);
  await page.locator('.names a').nth(2).tap();
  await expect(page.locator('.names-say')).toContainText('bootstrap');
  await page.locator('.names-say a').tap();
  await expect(page).toHaveURL(/\/repeats\?of=twbs\/bootstrap$/);
  await c.close();
});

test('on the way the lights fly in one stream, and none lies on words', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2600);
  await page.evaluate(() => {
    document.getElementById('reveal')!.scrollIntoView({ behavior: 'instant' });
  });
  await page.waitForTimeout(450);
  const seen = await page.evaluate(
    () =>
      new Promise<{ all: number; near: number }>((ok) => {
        document.dispatchEvent(new Event('visibilitychange'));
        requestAnimationFrame(() => {
          const c = document.createElement('canvas');
          c.width = innerWidth;
          c.height = innerHeight;
          const x = c.getContext('2d', { willReadFrequently: true })!;
          x.drawImage(document.querySelector<HTMLCanvasElement>('.lights')!, 0, 0, innerWidth, innerHeight);
          const d = x.getImageData(0, 0, innerWidth, innerHeight).data,
            w = document.querySelector('#reveal h2')!.getBoundingClientRect(),
            behind = x.getImageData(w.left, w.top, w.width, Math.max(1, w.height)).data,
            lit = (v: Uint8ClampedArray) => v.filter((v, i) => i % 4 === 0 && v > 95).length;
          ok({ all: lit(d), near: lit(behind) });
        });
      }),
  );
  expect(seen.all, 'on their way').toBeGreaterThan(2000);
  expect(seen.near, 'behind the words').toBe(0);
});

test('the lights of the gate are there, on a phone too', async ({ page }) => {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/#gate');
    await page.waitForTimeout(3000);
    const line = (await page.locator('.gate-line').boundingBox())!;
    const picture = await page.screenshot({
      clip: { x: width / 2, y: line.y + line.height * 0.2, width: width / 3, height: line.height * 0.6 },
    });
    const orange = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = `data:image/png;base64,${src}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i]! > 180 && d[i + 2]! < 120) n++;
      return n;
    }, picture.toString('base64'));
    expect(orange, `${width} wide`).toBeGreaterThan(100);
  }
});

test('in a low window the last lights stay clear of the words below them', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/');
  await page.waitForTimeout(2500);
  await page.locator('#yours').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(2500);
  const [near, all] = await page.evaluate(
    () =>
      new Promise<[number, number]>((ok) => {
        document.dispatchEvent(new Event('visibilitychange'));
        requestAnimationFrame(() => {
          const from = document.querySelector<HTMLCanvasElement>('.lights')!,
            box = from.getBoundingClientRect(),
            words = document.querySelector('.yours h2')!.getBoundingClientRect(),
            c = document.createElement('canvas');
          c.width = innerWidth;
          c.height = innerHeight;
          const x = c.getContext('2d')!;
          x.drawImage(from, box.left, box.top, box.width, box.height);
          const lit = (left: number, top: number, wide: number, high: number) =>
            x.getImageData(left, top, wide, high).data.filter((v, i) => i % 4 === 0 && v > 110).length;
          ok([lit(words.left, words.top, words.width, words.height), lit(0, 0, innerWidth, words.top)]);
        });
      }),
  );
  expect(all).toBeGreaterThan(2000);
  expect(near).toBe(0);
});

test('with less movement asked for, no section lies on the one before it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1280, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForTimeout(1200);
    const over = await page.locator('.stop').evaluateAll((l) =>
      l.flatMap((s) => {
        const by = s.getBoundingClientRect().top - s.querySelector('.scene')!.getBoundingClientRect().top;
        return Math.abs(by) > 1 ? [`${s.id} ${Math.round(by)}`] : [];
      }),
    );
    expect(over, `${width} × ${height}`).toEqual([]);
  }
});

test('on a large screen everything grows with it, and nothing runs into its neighbor', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the sizes are the same');
  const sizes = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.names a')).toHaveCount(41);
    return page.evaluate(() => {
      const wide = (s: string) => document.querySelector<HTMLElement>(s)!.offsetWidth,
        // How large the letters really are, also where the whole piece is made larger.
        type = (s: string) => {
          const e = document.querySelector<HTMLElement & { currentCSSZoom?: number }>(s)!;
          return parseFloat(getComputedStyle(e).fontSize) * (e.currentCSSZoom ?? 1);
        };
      return {
        bar: wide('.gate-line i'),
        over: document.querySelector('.hours-words .lightkey')!.scrollWidth - wide('.hours-words .lightkey'),
        words: [
          '.big',
          '.go',
          '.btn.small',
          '.reads-piles figcaption',
          '.gate-count b',
          '.picks a',
          '.picks summary',
        ].map((s) => type(`.story ${s}`)),
      };
    });
  };
  const small = await sizes(1440, 900);
  for (const [w, h] of [
    [1920, 1080],
    [2560, 1440],
    [3440, 1440],
  ] as const) {
    const now = await sizes(w, h);
    expect(now.bar, `the gate at ${w}`).toBeGreaterThan(5);
    expect(now.over, `the hours at ${w}`).toBeLessThan(2);
    now.words.forEach((x, i) =>
      expect(x / small.words[i]!, `words ${i} at ${w}`).toBeGreaterThan(Math.min(w / 1440, h / 900) * 0.92),
    );
  }
});

test('the card with the file ends well above the next headline, in every window size', async ({ page }) => {
  for (const [width, height] of [
    [1366, 625],
    [1920, 1080],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForTimeout(2500);
    await page.locator('#proof').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(1500);
    const gap = await page.evaluate(() => {
      const words = document.createRange();
      words.selectNodeContents(document.querySelector('#proof h2')!);
      const top = Math.min(...[...words.getClientRects()].map((r) => r.top));
      return top - document.querySelector('.reads .file')!.getBoundingClientRect().bottom;
    });
    expect(gap, `${width} by ${height}`).toBeGreaterThan(12);
  }
});

test('on a tablet the 44 projects have names, six in a row, and nothing lies on them', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/');
  await page.waitForTimeout(2500);
  await page.locator('#projects').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(1500);
  const rows = await page.evaluate(() =>
    [...new Set([...document.querySelectorAll<HTMLElement>('.names a')].map((a) => a.offsetTop))].map((top) =>
      [...document.querySelectorAll<HTMLElement>('.names a')]
        .filter((a) => a.offsetTop === top)
        .map((a) => {
          const e = a.querySelector('span')!;
          const words = document.createRange();
          words.selectNodeContents(e);
          const q = words.getBoundingClientRect(),
            box = e.getBoundingClientRect();
          return { left: Math.max(q.left, box.left), right: Math.min(q.right, box.right), high: q.height };
        }),
    ),
  );
  expect(rows.map((r) => r.length)).toEqual([6, 6, 6, 6, 6, 6, 5]);
  for (const row of rows)
    row.forEach((q, i) => {
      expect(q.high).toBeGreaterThan(5);
      if (i) expect(q.left).toBeGreaterThan(row[i - 1]!.right);
    });
  // A phone has no room for them.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.names a > span').first()).toBeHidden();
});

test('on the finder the circles use the room there is, where they have no names', async ({ page }) => {
  for (const [width, height, places] of [
    [844, 390, 30],
    [768, 1024, 70],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/repeats');
    await expect(page.locator('.circles a')).toHaveCount(41);
    const small = await page
      .locator('.circles a')
      .evaluateAll((all) =>
        Math.min(...all.map((a) => Math.min(a.getBoundingClientRect().width, a.getBoundingClientRect().height))),
      );
    expect(small, `${width} by ${height}`).toBeGreaterThan(places);
  }
});
