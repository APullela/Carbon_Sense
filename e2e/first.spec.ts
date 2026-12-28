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
    // All of it. In 3D its size is never quite a round number.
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
  await page.locator('#projects').evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
  // The rings land together with the lights. Before they take off they look landed too, so they have to stay down for a moment.
  let down = 0;
  await expect
    .poll(
      async () => {
        const all = await names.evaluateAll((l) => l.every((e) => !(e as HTMLElement).style.transform));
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

test('the rim of a button turns towards the mouse', async ({ page }) => {
  await page.goto('/about');
  const bell = page.getByRole('button', { name: 'Sound' }),
    turned = () => bell.evaluate((e) => (e as HTMLElement).style.getPropertyValue('--a'));
  await expect
    .poll(async () => {
      await page.mouse.move(200, 600);
      await page.mouse.move(210, 600);
      return turned();
    })
    .not.toBe('');
  const a = parseFloat(await turned());
  await page.mouse.move(1439, 40);
  await expect.poll(async () => Math.abs(parseFloat(await turned()) - a)).toBeGreaterThan(40);
});

test('the headline never blinks while the page turns into 3D', async ({ browser }) => {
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
      await expect(page.locator('[data-ride="on"]')).toHaveCount(1);
      await page.waitForTimeout(400);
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
      // Everything lies on one page, so what counts is where it lies there, and not how the window shows it.
      const ride = document.querySelector<HTMLElement>('.story')!.dataset.ride === 'on',
        lies = (e: Element) => {
          let x = 0,
            // In 3D every section is laid out from the top of the window.
            y = ride ? e.closest<HTMLElement>('.stop, .ending')!.offsetTop : 0;
          const h = e as HTMLElement;
          for (let k: HTMLElement | null = h; k; k = k.offsetParent as HTMLElement | null) {
            x += k.offsetLeft;
            y += k.offsetTop;
          }
          return { left: x, top: y, right: x + h.offsetWidth, bottom: y + h.offsetHeight, width: h.offsetWidth };
        },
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
  await expect(page.locator('main.story')).toHaveAttribute('data-ride', 'on');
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
  await expect(page.locator('main.story')).toHaveAttribute('data-ride', 'on');
  await expect.poll(y).toBeLessThan(5);
});

test('the scrolling is the camera: the same place shows the same picture, and nothing moves by itself', async ({
  page,
}) => {
  const bad = listen(page);
  await page.goto('/');
  await page.waitForTimeout(2600);
  const to = (part: number, far: number) =>
      page.evaluate(
        ([i, x]) => {
          const all = document.querySelectorAll<HTMLElement>('.stop'),
            a = all[i!]!,
            end = a.offsetTop + Math.max(0, (a.firstElementChild as HTMLElement).offsetHeight - innerHeight);
          scrollTo({ top: end + (all[i! + 1]!.offsetTop - end) * x!, behavior: 'instant' });
        },
        [part, far],
      ),
    look = async (part: number, far: number) => {
      await to(part, far);
      await page.waitForTimeout(2200);
      return (await page.screenshot()).toString('base64');
    },
    /** How much two pictures differ below the menu, from 0 to 255 for each dot on average, and how much light is in the first. */
    differ = (a: string, b: string) =>
      page.evaluate(
        async (both) => {
          const [p, q] = await Promise.all(
            both.map(async (x) => {
              const raw = Uint8Array.from(atob(x), (c) => c.charCodeAt(0)),
                img = await createImageBitmap(new Blob([raw], { type: 'image/png' })),
                pen = new OffscreenCanvas(360, 225).getContext('2d')!;
              pen.drawImage(img, 0, 0, 360, 225);
              return pen.getImageData(0, 25, 360, 200).data;
            }),
          );
          let sum = 0,
            light = 0;
          for (let i = 0; i < p!.length; i += 4) {
            sum += Math.abs(p![i]! - q![i]!);
            light += p![i]! - 13;
          }
          return { sum: sum / (p!.length / 4), light: light / (p!.length / 4) };
        },
        [a, b],
      );
  const down = await look(1, 0.4),
    further = await look(1, 0.6);
  await to(2, 0.2);
  await page.waitForTimeout(500);
  const up = await look(1, 0.4),
    y = await page.evaluate(() => scrollY);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => scrollY), 'the page never scrolls by itself').toBe(y);
  const later = (await page.screenshot()).toString('base64'),
    same = await differ(down, up),
    waited = await differ(up, later),
    moved = await differ(down, further);
  expect(same.light, 'halfway there is something to see').toBeGreaterThan(1.5);
  expect(moved.sum, 'scrolling on moves the camera').toBeGreaterThan(2);
  expect(same.sum, 'from above and from below').toBeLessThan(moved.sum / 4);
  expect(waited.sum, 'stopping halfway').toBeLessThan(moved.sum / 4);
  expect(bad).toEqual([]);
});

test('with less movement asked for, the page is flat, and otherwise it lies in 3D from the first screen to the last', async ({
  browser,
}) => {
  const look = async (reducedMotion: 'reduce' | 'no-preference') => {
    const c = await browser.newContext({ reducedMotion, viewport: { width: 1440, height: 900 } }),
      p = await c.newPage(),
      seen: string[][] = [];
    await p.goto('/');
    await p.waitForTimeout(1500);
    const end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let k = 0; k <= 16; k++) {
      await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), (end * k) / 16);
      await p.waitForTimeout(350);
      seen.push(
        await p.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.story :is([data-lift], [data-calm])')]
            .filter((e) => {
              // Something small in a piece goes along with it.
              if (e.parentElement!.closest('[data-lift], [data-calm]')) return false;
              const q = e.getBoundingClientRect();
              return +getComputedStyle(e).opacity > 0.5 && q.height && q.bottom > 90 && q.top < innerHeight;
            })
            .map((e) => getComputedStyle(e).transform),
        ),
      );
    }
    await c.close();
    return seen;
  };
  const [flat, ride] = await Promise.all([look('reduce'), look('no-preference')]);
  for (const all of flat) for (const t of all) expect(t).not.toContain('matrix3d');
  ride.forEach((all, k) => {
    expect(all.length, `place ${k} has words`).toBeGreaterThan(0);
    for (const t of all) expect(t, `place ${k}`).toContain('matrix3d');
    // Everything near you lies at the same angle. What rolls over the far edge is steeper.
    const steep = all.map((t) => {
      const m = t.slice(9, -1).split(',').map(Number);
      return m[7]! / m[0]!;
    });
    const near = Math.min(...steep);
    expect(steep.filter((x) => Math.abs(x - near) < 1e-5).length, `place ${k}`).toBeGreaterThan(0);
    for (const x of steep) expect(x, `place ${k}`).toBeGreaterThan(near - 1e-5);
  });
});

test('a link to a part shows its headline below the bar, also on a phone held sideways', async ({ page }) => {
  for (const [width, height] of [
    [844, 390],
    [1366, 625],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#main')).toHaveAttribute('data-ride', 'on');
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

test('with less movement asked for, still lines lie beside the page, and with high contrast there are none', async ({
  page,
}) => {
  const lines = () => page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const file = page.waitForResponse('**/land.svg');
  await page.goto('/');
  expect((await file).status()).toBe(200);
  expect(await lines()).toContain('land.svg');
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  await expect.poll(lines).toBe('none');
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
      return (await h2.boundingBox())!;
    },
    from = await page.locator('#projects').evaluate((e) => (e as HTMLElement).offsetTop - innerHeight * 0.45),
    down = [];
  for (let k = 0; k < 6; k++) down.push(await at(from + k * 170));
  down.slice(1).forEach((q, k) => {
    expect(q.width, `step ${k}`).toBeLessThan(down[k]!.width);
    expect(q.y, `step ${k}`).toBeLessThan(down[k]!.y);
    // It never stands still or slows down for a section.
    if (k) expect(down[k]!.y - q.y, `step ${k}`).toBeGreaterThan((down[k - 1]!.y - down[k]!.y) * 0.55);
  });
  for (let k = 4; k >= 0; k--) {
    const q = await at(from + k * 170);
    expect(Math.abs(q.y - down[k]!.y), `back at ${k}`).toBeLessThan(1);
    expect(Math.abs(q.width - down[k]!.width), `back at ${k}`).toBeLessThan(1);
  }
  // Over half a window of scrolling every circle can be pressed.
  await page.evaluate(() => document.getElementById('projects')!.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(900);
  const rest = await page.evaluate(() => scrollY);
  for (const by of [0, 250, 480]) {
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

test('what you point at comes up towards you and settles again, and the keyboard and the browser find words far away', async ({
  page,
  browserName,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2200);
  const high = (q: string) =>
      page
        .locator(q)
        .first()
        .evaluate((e) => parseFloat(e.style.getPropertyValue('--h'))),
    // The matrix says how steep something lies, and that must not change when it comes up.
    steep = (q: string) =>
      page
        .locator(q)
        .first()
        .evaluate((e) => {
          const m = e.style.transform.slice(9, -1).split(',').map(Number);
          return m[7]! / m[0]!;
        });
  for (const q of ['.start-in h1', '.start-in .big', '.askbox-form', '.explore-btn']) {
    await page.mouse.move(1430, 300);
    await expect.poll(() => high(q)).toBeLessThan(27);
    const rest = await high(q),
      lies = await steep(q),
      low = (await page.locator(q).first().boundingBox())!;
    await page.locator(q).first().hover();
    await expect.poll(() => high(q), { message: q }).toBeGreaterThan(rest + 15);
    // One degree would be 1e-5.
    expect(Math.abs((await steep(q)) - lies), q).toBeLessThan(3e-6);
    expect((await page.locator(q).first().boundingBox())!.width, q).toBeGreaterThan(low.width);
  }
  // Tab reaches a link in another section, and the page goes there.
  await page.locator('#proof a').first().focus();
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await page.waitForTimeout(1200);
  const seen = page.locator('#proof :focus');
  await expect(seen).toBeInViewport({ ratio: WHOLE });
  await expect.poll(() => high('#proof .race-name:has(:focus)')).toBeGreaterThan(35);
  // So does whatever the browser itself wants to show, like a word somebody searches for.
  for (const q of ['#give .picks ol li:last-child', '#gate .gate-code', '#start h1']) {
    await page.locator(q).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(900);
    await expect(page.locator(q), q).toBeInViewport({ ratio: 0.9 });
  }
});

test('on a phone a tap lifts words, and a link or button works at the first tap', async ({ browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Firefox can’t play a phone here.');
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
    page = await c.newPage(),
    high = (q: string) => page.locator(q).evaluate((e) => parseFloat(e.style.getPropertyValue('--h')));
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/');
  await page.waitForTimeout(2200);
  const rest = await high('.start-in h1');
  await page.locator('.start-in h1').tap();
  await expect.poll(() => high('.start-in h1')).toBeGreaterThan(rest + 10);
  await expect.poll(() => high('.start-in h1')).toBeLessThan(rest + 1);
  await page.locator('.start-in input').tap();
  await expect(page.locator('.start-in input')).toBeFocused();
  await page.locator('#projects').evaluate((e) => e.scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(1500);
  await page.locator('.names a').nth(2).tap();
  await expect(page).toHaveURL(/\/repeats\?of=twbs\/bootstrap$/);
  await c.close();
});

test('on the way the lights fly in 3D: near ones are large, far ones are small, and none lies on words', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2600);
  await page.evaluate(() => {
    scrollTo({ top: innerHeight * 1.8, behavior: 'instant' });
  });
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(
    () =>
      new Promise<{ small: number; large: number; near: number }>((ok) => {
        document.dispatchEvent(new Event('visibilitychange'));
        requestAnimationFrame(() => {
          const c = document.createElement('canvas');
          c.width = innerWidth;
          c.height = innerHeight;
          const x = c.getContext('2d', { willReadFrequently: true })!;
          x.drawImage(document.querySelector<HTMLCanvasElement>('.lights')!, 0, 0, innerWidth, innerHeight);
          const d = x.getImageData(0, 0, innerWidth, innerHeight).data,
            lit = (i: number) => d[i * 4]! > 95,
            done = new Uint8Array(innerWidth * innerHeight),
            // How many dots each light has.
            sizes: number[] = [];
          for (let i = 0; i < done.length; i++) {
            if (done[i] || !lit(i)) continue;
            const go = [i];
            let n = 0;
            done[i] = 1;
            for (let k; (k = go.pop()) !== undefined; n++)
              for (const j of [k - 1, k + 1, k - innerWidth, k + innerWidth])
                if (j >= 0 && j < done.length && !done[j] && lit(j)) {
                  done[j] = 1;
                  go.push(j);
                }
            sizes.push(n);
          }
          const w = document.querySelector('#projects h2')!.getBoundingClientRect(),
            // Further away the lines are shorter, so the corners of this box have no words.
            behind = x.getImageData(w.left + w.width * 0.05, w.top, w.width * 0.9, Math.max(1, w.height)).data;
          ok({
            small: sizes.filter((n) => n < 12).length,
            large: sizes.filter((n) => n > 60 && n < 900).length,
            near: behind.filter((v, i) => i % 4 === 0 && v > 95).length,
          });
        });
      }),
  );
  expect(seen.small, 'far away').toBeGreaterThan(200);
  expect(seen.large, 'close by').toBeGreaterThan(20);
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
    await expect(page.locator('main[data-ride="on"]')).toBeAttached();
    return page.evaluate(() => {
      const wide = (s: string) => document.querySelector<HTMLElement>(s)!.offsetWidth,
        type = (s: string) => parseFloat(getComputedStyle(document.querySelector(s)!).fontSize);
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
    [...document.querySelectorAll('.names-row')].map((r) =>
      [...r.querySelectorAll('a > span')].map((e) => {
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
