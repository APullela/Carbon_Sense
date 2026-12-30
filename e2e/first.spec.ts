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
  // On the first page every picture moves as long as somebody is there, and rests after that (the test below).
  // Not the finder: over its circles the lights stay together, because they are what you point at.
  for (const path of ['/clean-hours', '/home']) {
    await page.goto(path);
    await expect.poll(() => drawn(500), { timeout: 20_000, message: path }).toBe(0);
    await page.mouse.move(500, 300);
    await page.mouse.move(620, 420, { steps: 4 });
    expect(await drawn(300), path).toBeGreaterThan(3);
  }
  await expect.poll(() => drawn(500), { timeout: 20_000 }).toBe(0);
});

test('the pictures move by themselves, and rest when nobody has done anything for a while', async ({ page }) => {
  // Its waits alone take 41 seconds.
  test.setTimeout(90_000);
  await page.goto('/');
  await page.waitForTimeout(3500);
  const look = async (id: string) => {
    await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    // The answers of the AI come one after another first, further up the road.
    await page.waitForTimeout(id === 'clean' ? 6000 : 1500);
    const a = await page.screenshot();
    await page.waitForTimeout(900);
    return Buffer.compare(a, await page.screenshot()) !== 0;
  };
  // The colors of the main button move as long as somebody is there. The first half is about the pictures alone.
  const quiet = await page.addStyleTag({ content: '.main > canvas { visibility: hidden }' });
  expect(await look('projects'), 'the 44 projects').toBe(true);
  expect(await look('gate'), 'the rope').toBe(true);
  expect(await look('give'), 'the tree').toBe(true);
  expect(await look('clean'), 'the hours').toBe(true);
  await quiet.evaluate((e) => (e as Element).remove());
  // As if the last movement had been a minute earlier.
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() - 60_000;
  });
  for (const id of ['projects', 'gate', 'clean', 'give']) {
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
  // Its handle is under the mouse, also where the road is narrower.
  await expect
    .poll(async () => {
      const at = (await gate.boundingBox())!;
      return Math.abs(at.x + at.width / 2 - 720);
    })
    .toBeLessThan(40);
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
  await expect(race.locator('li b').nth(0)).toContainText('39', { timeout: 9_000 });
  await expect(race.locator('li b').nth(1)).toContainText('6');
  await race.getByRole('button', { name: 'Watch it at the real speed' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const was = await page.evaluate(() => scrollY);
  // With a real mouse. The test's own "click" scrolls first, because it doesn't know that the button lies on the road.
  const at = (await race.getByRole('button', { name: 'Watch it at the real speed' }).boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  expect(Math.abs((await page.evaluate(() => scrollY)) - was), 'pressing it moves nothing').toBeLessThan(3);
  await expect(race).toContainText('This is the real speed');
  await expect.poll(async () => parseInt(await race.locator('li b').first().innerText()), { timeout: 12_000 }).toBe(3);
  await race.getByRole('button', { name: 'Skip to the end' }).click();
  await expect(race.locator('li b').nth(0)).toContainText('39');
  await expect(race.locator('li b').nth(1)).toContainText('6');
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
  for (const path of ['/', '/learn', '/about']) {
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
  await page.goto('/learn');
  const b = page.locator('main .btn:not(.main):visible').first(),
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
  // The answer opens like a drawer, so its things need a moment to get their full height.
  await expect.poll(async () => (await page.locator('.gauge-count').boundingBox())?.height ?? 0).toBeGreaterThan(40);
  await page.waitForTimeout(500);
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
    // The names of the three balls stand clear of the words.
    const clear = await page.evaluate(() => {
      const box = (q: string) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
      return !box('.tags li').some((x) =>
        box('.start-in :is(h1, .big, .askbox-form, .askbox-try)').some(
          (y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom,
        ),
      );
    });
    expect(clear, `${width} by ${height}`).toBe(true);
  }
});

for (const [width, height] of [
  [1440, 900],
  [1280, 620],
  [320, 640],
  [844, 390],
] as const)
  test(`each ball of the molecule brings you to its part of the first page, ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // On a phone held sideways the picture lies below the window, and its lights come when somebody scrolls there.
    const open = async () => {
      await page.goto('/');
      if (height < 400) await page.locator('.scene-start .board').evaluate((e) => e.scrollIntoView({ block: 'end' }));
    };
    for (const [i, part] of ['projects', 'reveal', 'gate'].entries()) {
      await open();
      const ball = page.locator('.tags a').nth(i);
      await expect(ball).toBeVisible();
      await ball.locator('i').click();
      await expect(page).toHaveURL(new RegExp(`#${part}$`));
      await expect.poll(() => there(page, part)).toBeLessThan(3);
    }
    // No two names touch, and each is large enough to read.
    await open();
    await expect(page.locator('.tags a').first()).toBeVisible();
    // They grow in with the lights.
    const names = () => page.locator('.tags b').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().toJSON()));
    await expect
      .poll(async () => Math.min(...(await names()).map((e) => e.width)), { message: `${width}` })
      .toBeGreaterThan(40);
    const b = await names();
    expect(b[0].right < b[1].left && b[1].right < b[2].left, `${width}`).toBe(true);
  });

test('the balls of the molecule work with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.tags a').nth(1)).toBeVisible();
  await page.locator('.tags a').nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#reveal$/);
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

test('the page never scrolls by itself, begins flat, and then lies on one road, with nothing on top of anything', async ({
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
    let lying = 0;
    for (let k = 0; k <= 12; k++) {
      const y = Math.round((end * k) / 12),
        at = `place ${k} at ${width}`;
      await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await p.waitForTimeout(350);
      const seen = await p.evaluate(() => {
        const dock = document.querySelector('.nav')!.getBoundingClientRect().bottom,
          pieces = [...document.querySelectorAll<HTMLElement>('.story :is(h1, h2, p, form, pre, .btn, .picks li)')]
            .filter((e) => e.checkVisibility())
            .map((e) => {
              const q = e.getBoundingClientRect();
              let clear = 1;
              const all: DOMMatrix[] = [];
              for (let n: HTMLElement | null = e; n && n.id !== 'main'; n = n.parentElement) {
                const css = getComputedStyle(n);
                clear *= +css.opacity;
                if (n.style.transform) all.push(new DOMMatrix(css.transform));
              }
              return {
                name: `${e.closest('.stop')?.id} ${e.tagName} ${e.textContent!.trim().slice(0, 24)}`,
                part: e.closest('.stop')?.id,
                title: /H[12]/.test(e.tagName),
                left: q.left,
                right: q.right,
                top: q.top,
                bottom: q.bottom,
                clear,
                moved: all.length,
                // Never like in a mirror, and never behind the camera.
                // How much further to the right and down the next dot is, at the middle of the piece.
                good: all.every((m) => m.m44 > 0 && m.m11 * m.m44 > m.m41 * m.m14 && m.m22 * m.m44 > m.m42 * m.m24),
              };
            })
            .filter((q) => q.right - q.left > 1 && q.bottom > 0 && q.top < innerHeight);
        return { at: scrollY, dock, pieces };
      });
      expect(seen.pieces.length, `${at} has words`).toBeGreaterThan(0);
      expect(Math.abs(seen.at - y), at).toBeLessThan(2);
      const titles = seen.pieces.filter((q) => q.title && q.clear > 0.1);
      for (const q of seen.pieces) {
        const what = `${q.name}, ${at}`;
        expect(q.good, what).toBe(true);
        if (!road || !k) expect(q.moved, what).toBe(0);
        else if (q.moved) lying++;
        // Gone before it comes to the dock.
        if (road && k && q.bottom < seen.dock) expect(q.clear, what).toBeLessThan(0.12);
        if (q.clear > 0.1) {
          expect(q.left, what).toBeGreaterThan(-width * 0.12);
          expect(q.right, what).toBeLessThan(width * 1.12);
        }
        // The title of another part never lies on it.
        if (q.clear > 0.1)
          for (const t of titles)
            if (t.part !== q.part)
              expect(t.top < q.bottom - 2 && q.top < t.bottom - 2, `${t.name} on ${what}`).toBe(false);
      }
    }
    if (road) expect(lying, 'words lie on the road').toBeGreaterThan(20);
    await c.close();
  }
});

test('titles are thick letters, whose sides grow while the camera leans back', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  const sides = () =>
      page.locator('#start h1').evaluate((e) => {
        const css = getComputedStyle(e);
        return css.textShadow.split('px').reduce((most, x) => Math.max(most, +(x.match(/[\d.]+$/)?.[0] ?? 0)), 0);
      }),
    flat = await sides();
  expect(flat).toBeGreaterThan(0);
  await page.evaluate(() => scrollTo({ top: innerHeight * 0.7, behavior: 'instant' }));
  await expect.poll(sides).toBeGreaterThan(flat * 1.5);
});

test('“Flat view” lays the page flat, keeps your place, and is remembered', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  await page.locator('#gate').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(500);
  const moved = () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>('.story *')].filter((e) =>
            e.style.transform.startsWith('matrix3d'),
          ).length,
      ),
    into = () => page.locator('#gate').evaluate((e) => Math.abs(e.getBoundingClientRect().top) / innerHeight);
  expect(await moved()).toBeGreaterThan(3);
  await page.getByRole('button', { name: 'Flat view' }).click();
  await expect.poll(moved).toBe(0);
  expect(await into()).toBeLessThan(0.3);
  await page.reload();
  await page.waitForTimeout(1200);
  expect(await moved()).toBe(0);
  await page.getByRole('button', { name: 'Fly through it' }).click();
  await expect.poll(moved).toBeGreaterThan(3);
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

test('the land beside the road is drawn by the road alone, and a flat page has none', async ({ page }) => {
  const land = () =>
    page.evaluate(() => ({
      old: getComputedStyle(document.body, '::before').content,
      signs: [...document.querySelectorAll('.land :is(.sign, .way-list, .tick)')].some((e) =>
        e.checkVisibility({ visibilityProperty: true }),
      ),
      hidden: !!document.querySelector('.land svg')?.closest('[aria-hidden="true"]'),
    }));
  await page.goto('/');
  await expect.poll(() => page.locator('.names a').count()).toBe(41);
  await page.locator('#gate').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await expect.poll(land).toEqual({ old: 'none', signs: true, hidden: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForTimeout(1000);
  expect(await land()).toMatchObject({ old: 'none', signs: false });
});

test('the road is drawn: as wide as the window at your feet, and narrower the further away it is', async ({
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
    await p.locator('#reveal').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
    await p.waitForTimeout(2000);
    // Only the picture, without words. From the window's edges inwards, the first bright dots are the edge of a band.
    await p.addStyleTag({ content: '.story, .nav, .land, .nav *, .land * {visibility: hidden !important}' });
    const src = (await p.screenshot()).toString('base64'),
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
          // The road's edge is dashed, so each place is measured in a few rows close together.
          const row = (y: number) => {
            const d = g.getImageData(0, Math.round(y * c.height), c.width, 1).data,
              // Four in a row, because the lines on the land are thin. They are darker, too.
              hot = (x: number, way: number) =>
                [0, 1, 2, 3].every((i) => Math.max(...d.slice((x + i * way) * 4, (x + i * way) * 4 + 3)) > 150);
            let a = 0,
              b = c.width - 1;
            while (a < c.width - 4 && !hot(a, 1)) a++;
            while (b > 3 && !hot(b, -1)) b--;
            return b - a;
          };
          return (rows as number[]).map((y) => Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => row(y - i * 0.006))));
        },
        [src, [0.96, 0.6, 0.3]] as const,
      );
    expect(wide[0], `at your feet, ${width}`).toBeGreaterThan(width * 0.9);
    expect(wide[1], `further up, ${width}`).toBeLessThan(wide[0]! * 0.95);
    expect(wide[2], `far away, ${width}`).toBeLessThan(wide[1]! * 0.95);
    expect(wide[2], `far away, ${width}`).toBeGreaterThan(width * 0.2);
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
  // Always further up and always smaller, slower every time, and gone before it comes to the menu.
  const gone = down.findIndex((q) => q.clear < 0.02),
    seen = gone < 0 ? down : down.slice(0, gone);
  expect(seen.length).toBeGreaterThan(6);
  seen.slice(1).forEach((q, k) => {
    const before = seen[k]!;
    expect(before.y - q.y, `step ${k}`).toBeGreaterThan(1);
    expect(q.width, `step ${k}`).toBeLessThan(before.width);
    // At the first steps the camera itself is still leaning back.
    if (k > 1) expect(before.y - q.y, `slower, step ${k}`).toBeLessThan(seen[k - 1]!.y - before.y + 1);
  });
  expect(seen.at(-1)!.width, 'far away it is small').toBeLessThan(down[0]!.width * 0.75);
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

test('the wheel moves the page smoothly, exactly as far as it would without us, and a click on a link still counts more', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html[data-lit]')).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(800);
  await page.mouse.move(700, 500);
  await page.evaluate(() => {
    const seen: number[] = ((window as unknown as { seen: number[] }).seen = []),
      look = () => {
        if (seen.at(-1) !== scrollY) seen.push(scrollY);
        requestAnimationFrame(look);
      };
    look();
  });
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(600, 0);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length, 'not in one jump').toBeGreaterThan(6);
  expect(seen, 'and never back').toEqual([...seen].sort((a, b) => a - b));
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => scrollY), 'then it stays').toBeCloseTo(600, 0);
  // Something else moves the page while it still glides.
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(60);
  await page.evaluate(() => document.getElementById('give')!.scrollIntoView({ behavior: 'instant' }));
  const there = await page.evaluate(() => scrollY);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBeCloseTo(there, 0);
});

test('a new picture is wiped in on its own board, and none of its lights lies on words', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2600);
  await page.evaluate(() => {
    document.getElementById('reveal')!.scrollIntoView({ behavior: 'instant' });
  });
  for (const wait of [250, 300, 2000]) {
    await page.waitForTimeout(wait);
    const odd = await page.evaluate(
      () =>
        new Promise<number>((ok) => {
          document.dispatchEvent(new Event('visibilitychange'));
          requestAnimationFrame(() => {
            const c = document.createElement('canvas');
            c.width = innerWidth;
            c.height = innerHeight;
            const x = c.getContext('2d', { willReadFrequently: true })!;
            x.drawImage(document.querySelector<HTMLCanvasElement>('.lights')!, 0, 0, innerWidth, innerHeight);
            const w = document.querySelector('#reveal h2')!.getBoundingClientRect(),
              // The title leans, so the corner of its box is over the dashed edge of the road.
              d = x.getImageData(w.left + 16, w.top + 4, w.width - 32, Math.max(1, w.height - 8)).data;
            let odd = 0;
            for (let i = 0; i < d.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(d[i + k]! - d[k]!) > 24)) odd++;
            ok(odd);
          });
        }),
    );
    expect(odd, 'behind the words lies only the color of the road').toBe(0);
  }
});

test('the menu wipes the window with one color and brings you to the part, without movement if you ask for less', async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as unknown as { wipes: number }).wipes = 0;
    new MutationObserver((list) => {
      for (const m of list)
        for (const e of m.addedNodes)
          if ((e as Element).classList?.contains('wipe')) {
            (window as unknown as { wipes: number }).wipes++;
            (window as unknown as { says?: string }).says = (e as Element).querySelector('b')!.dataset.name;
          }
    }).observe(document, { childList: true, subtree: true });
  });
  const wipes = () => page.evaluate(() => (window as unknown as { wipes: number }).wipes),
    go = async (name: string, id: string) => {
      await page.locator('.nav').getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id} h2`)).toBeInViewport();
      await expect(page.locator('.wipe')).toHaveCount(0);
    };
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-lit', /.*/);
  await go('Clean hours', 'clean');
  expect(await wipes()).toBe(1);
  // While it covers the window, it says where you are going.
  expect(await page.evaluate(() => (window as unknown as { says?: string }).says)).toBe('Clean hours');
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await go('Proof', 'proof');
  expect(await wipes()).toBe(0);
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
          // The title leans, so the corner of its box is over the dashed edge of the road.
          ok([lit(words.left + 16, words.top, words.width - 32, words.height), lit(0, 0, innerWidth, words.top)]);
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
