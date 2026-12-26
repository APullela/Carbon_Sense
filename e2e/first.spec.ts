import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { IDS, listen, test } from './help';

test.describe.configure({ mode: 'parallel' });

test('the menu takes you to each part, and shows where you are', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-bones', 'fill');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-pill', '');
  for (const [name, id] of [
    ['Problem', 'reveal'],
    ['Proof', 'proof'],
    ['Give back', 'give'],
  ] as const) {
    // Scrolling down puts the bar away, and pointing at its place brings it back.
    await page.mouse.move(720, 40);
    await page.evaluate(() => scrollBy(0, -30));
    await page.locator('.nav-track').getByRole('link', { name, exact: true }).click();
    await expect
      .poll(() => page.locator(`#${id}`).evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top))))
      .toBeLessThan(200);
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
  const top = () => page.locator('#proof').evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top)));
  await expect.poll(top).toBeLessThan(200);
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
  // On the first page the discs turn as long as somebody is there, so this begins at a part without any.
  // Not the finder: over its circles the lights stay together, because they are what you point at.
  for (const path of ['/#give', '/scan']) {
    await page.goto(path);
    await expect.poll(() => drawn(500), { timeout: 20_000 }).toBe(0);
    await page.mouse.move(500, 300);
    await page.mouse.move(620, 420, { steps: 4 });
    expect(await drawn(300), path).toBeGreaterThan(3);
  }
  await expect.poll(() => drawn(500), { timeout: 20_000 }).toBe(0);
});

test('the discs and the rope move by themselves, and rest when nobody has done anything for a while', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(3500);
  const look = async (id: string) => {
    await page.locator(`#${id}`).evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
    await page.waitForTimeout(1500);
    const a = await page.screenshot();
    await page.waitForTimeout(900);
    return Buffer.compare(a, await page.screenshot()) !== 0;
  };
  expect(await look('projects'), 'the 44 projects').toBe(true);
  expect(await look('gate'), 'the rope').toBe(true);
  expect(await look('give'), 'the tree').toBe(false);
  // As if the last movement had been a minute earlier.
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() - 60_000;
  });
  for (const id of ['projects', 'gate']) {
    await page.locator(`#${id}`).evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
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

test('our own check is shown quickly, then at its real speed for whoever asks, and that can be skipped', async ({
  page,
}) => {
  await page.goto('/');
  const race = page.locator('.race');
  await race.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  // The 39 is there before the code has arrived, so first the quick show has to begin and end.
  await expect(race).toContainText('This is ten times the real speed', { timeout: 15_000 });
  await expect(race).toContainText('Same files both times', { timeout: 12_000 });
  await expect(race.locator('b').nth(0)).toContainText('39', { timeout: 9_000 });
  await expect(race.locator('b').nth(1)).toContainText('6');
  await race.getByRole('button', { name: 'Watch it at the real speed' }).click();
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

test('the names on the map of all the lights are easy to read', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Explore the lights' }).click();
  await expect(page.locator('.explore li a:not([data-far])').filter({ hasText: 'claw-code' })).toBeInViewport({
    ratio: 1,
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
  await expect(seen.filter({ hasText: 'claw-code' })).toBeInViewport({ ratio: 1 });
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
  await expect(seen.filter({ has: page.getByText(name, { exact: true }) })).toBeInViewport({ ratio: 1 });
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
  await main.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
  await expect(b).toBeHidden();
  await main.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }));
  await expect(b).toBeVisible();
  await main.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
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
      const box = (q: string) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()),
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
          const name = a.querySelector('span')!.getBoundingClientRect();
          return name.height > 0 && a.querySelector('i')!.getBoundingClientRect().bottom > name.top + 4;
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
    if (width > height) continue;
    // The molecule has room between the words.
    const free = await page.evaluate(
      () =>
        document.querySelector('.start-key')!.getBoundingClientRect().top -
        document.querySelector('.scene-start .askbox-try')!.getBoundingClientRect().bottom,
    );
    expect(free).toBeGreaterThan(190);
  }
});

test('the menu brings you exactly to a part of the first page', async ({ page }) => {
  const top = (id: string) => page.locator(id).evaluate((e) => Math.abs(Math.round(e.getBoundingClientRect().top)));
  await page.goto('/#clean');
  await expect.poll(() => top('#clean')).toBeLessThan(3);
  await page.goto('/about');
  await page.locator('.nav').getByRole('link', { name: 'Proof' }).first().click();
  await expect(page).toHaveURL(/#proof$/);
  await expect.poll(() => top('#proof')).toBeLessThan(3);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('.nav').getByRole('link', { name: 'Problem' }).first().click();
  await expect.poll(() => top('#reveal')).toBeLessThan(3);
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

test('with less movement asked for, there is no flight and no empty room for one', async ({ browser }) => {
  const gaps = async (reducedMotion: 'reduce' | 'no-preference') => {
    const c = await browser.newContext({ reducedMotion, viewport: { width: 1440, height: 900 } }),
      p = await c.newPage();
    await p.goto('/');
    await p.waitForTimeout(900);
    const gap = await p.evaluate(() => {
      const [a, b] = document.querySelectorAll<HTMLElement>('.stop');
      return b!.offsetTop - a!.offsetTop - (a!.firstElementChild as HTMLElement).offsetHeight;
    });
    await c.close();
    return gap;
  };
  expect(await gaps('reduce')).toBe(0);
  expect(await gaps('no-preference')).toBeGreaterThan(300);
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

test('a section keeps facing you while you look around, and the 44 projects longest', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2000);
  const at = (id: string, windows: number) =>
    page.evaluate(
      ([id, x]) => {
        const s = document.getElementById(id as string)!;
        scrollTo({ top: s.offsetTop + innerHeight * (x as number), behavior: 'instant' });
      },
      [id, windows],
    );
  const h2 = page.locator('#projects h2');
  await at('projects', 0);
  await page.waitForTimeout(1200);
  const there = (await h2.boundingBox())!;
  for (const far of [0.4, 0.8, 1.15]) {
    await at('projects', far);
    await page.waitForTimeout(500);
    expect(await h2.boundingBox(), `${far} windows further`).toEqual(there);
  }
  // The last circle can still be pressed there.
  await page.locator('.names a').nth(40).click({ trial: true });
  // What you have read moves up and away, smaller and smaller, while the next part comes from below.
  let last = there;
  for (const far of [1.7, 2.2, 2.7]) {
    await at('projects', far);
    await page.waitForTimeout(900);
    const now = (await h2.boundingBox())!;
    expect(now.width, `${far} windows further`).toBeLessThan(last.width);
    if (far > 1.7) expect(now.y, `${far} windows further`).toBeLessThan(last.y);
    last = now;
  }
  expect((await page.locator('#reveal h2').boundingBox())!.y).toBeGreaterThan(last.y + 200);
  // In front of the next part it is gone.
  await page.locator('#reveal').evaluate((e) => scrollTo({ top: (e as HTMLElement).offsetTop, behavior: 'instant' }));
  await expect.poll(async () => (await h2.boundingBox())!.y).toBeLessThan(0);
});

test('on the way the page is one tilted floor: words and lights share it, and it is level again at the next section', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2000);
  const tilts = () =>
    page
      .locator('.story .scene')
      .evaluateAll((all) => all.map((e) => (e as HTMLElement).style.transform).filter(Boolean));
  await page.evaluate(() => scrollTo({ top: innerHeight, behavior: 'instant' }));
  const angles = async () => (await tilts()).map((t) => Number(t.match(/rotateX\(([\d.]+)rad/)![1]));
  await expect.poll(async () => Math.min(9, ...(await angles()))).toBeGreaterThan(0.4);
  await page.waitForTimeout(800);
  const there = await angles();
  expect(there.length, 'two sections are in the picture').toBeGreaterThan(1);
  expect(new Set(there).size, 'everything lies at the same angle').toBe(1);
  // Tab reaches a link in another section, and the camera goes there.
  await page.locator('#proof a').first().focus();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(1500);
  expect(await tilts()).toEqual([]);
  await page.locator('#gate').evaluate((e) => scrollTo({ top: (e as HTMLElement).offsetTop, behavior: 'instant' }));
  await expect.poll(async () => (await tilts()).length).toBe(0);
  expect(await page.locator('#gate h2').evaluate((e) => Math.round(e.getBoundingClientRect().left))).toBeGreaterThan(
    20,
  );
});

test('on the way the lights fly in 3D: near ones are large, far ones are small, and none lies on words', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2600);
  await page.evaluate(() => {
    const [a, b] = document.querySelectorAll<HTMLElement>('.stop');
    scrollTo({ top: a!.offsetTop + (b!.offsetTop - a!.offsetTop) * 0.55, behavior: 'instant' });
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
            behind = x.getImageData(w.left, w.top, w.width, Math.max(1, w.height)).data;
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
  await page.locator('#yours').evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop));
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
          const lit = (top: number, high: number) =>
            x.getImageData(0, top, innerWidth, high).data.filter((v, i) => i % 4 === 0 && v > 110).length;
          ok([lit(words.top - 24, 20), lit(0, words.top)]);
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
