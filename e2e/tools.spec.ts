import { expect, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { hold, listen, ticketCode, test } from './help';

test('Clean hours answers, and makes a calendar file and a cron line', async ({ page }) => {
  await page.goto('/clean-hours');
  const late = page.getByRole('slider', { name: 'Must be done by' });
  await late.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('PageDown');
  await expect(late).toHaveAttribute('aria-valuenow', '12');
  await page.keyboard.press('Home'); // can't go before the job could finish
  await expect(late).toHaveAttribute('aria-valuenow', '3');
  await expect(page.getByText('there’s nothing to wait for')).toBeVisible(); // it has to start now, so no reminder
  await page.keyboard.press('End');
  const early = page.getByRole('slider', { name: 'Not before' });
  await early.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Get the calendar file' }).click(),
  ]);
  const ics = readFileSync(await d.path(), 'utf8'),
    start = /DTSTART:(\d{4})(\d\d)(\d\d)T(\d\d)/.exec(ics)!;
  expect(ics).toContain('END:VCALENDAR');
  expect(Date.UTC(+start[1]!, +start[2]! - 1, +start[3]!, +start[4]!)).toBeGreaterThan(Date.now());
  await expect(page.getByText(/^\d\d \d{1,2} \d{1,2} \d{1,2} \* cd/)).toBeVisible();
});

test('on a flat day your job is white from now on, as long as the dial says', async ({ page }) => {
  const at = Math.floor(Date.now() / 3600e3) * 3600e3,
    next24 = Array.from({ length: 24 }, (_, i) => ({
      at: new Date(at + i * 3600e3).toISOString(),
      grams: 400 - (i % 3),
    }));
  await page.route('**/api/grid', async (r) => {
    const real = (await (await r.fetch()).json()) as { grid: object };
    await r.fulfill({ json: { fresh: true, grid: { ...real.grid, madeAt: new Date().toISOString(), next24 } } });
  });
  await page.goto('/clean-hours');
  await expect(page.getByText('Today is flat. Run it now.').first()).toBeAttached();
  const white = () =>
    page
      .locator('.columns .pile')
      .evaluateAll((all) => all.flatMap((e, i) => (Number((e as HTMLElement).dataset.mint) > 0 ? [i] : [])));
  await expect.poll(white).toEqual([0, 1, 2]);
  const dial = page.getByRole('slider', { name: 'How long the job takes' });
  await dial.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(white).toEqual([0, 1, 2, 3]);
});

test('a day that gets dirtier later isn’t called flat', async ({ page }) => {
  const at = Math.floor(Date.now() / 3600e3) * 3600e3,
    next24 = Array.from({ length: 24 }, (_, i) => ({
      at: new Date(at + i * 3600e3).toISOString(),
      grams: i < 5 ? 300 : 420,
    }));
  await page.route('**/api/grid', async (r) => {
    const real = (await (await r.fetch()).json()) as { grid: object };
    await r.fulfill({ json: { fresh: true, grid: { ...real.grid, madeAt: new Date().toISOString(), next24 } } });
  });
  await page.goto('/clean-hours');
  await expect(page.getByText('Now is about as clean as it gets. Run it now.').first()).toBeAttached();
  await expect(page.getByText('is flat')).toHaveCount(0);
});

test('a job that runs every day shows its whole sum, and the parts multiply to it', async ({ page }) => {
  const at = Math.floor(Date.now() / 3600e3) * 3600e3,
    next24 = Array.from({ length: 24 }, (_, i) => ({
      at: new Date(at + i * 3600e3).toISOString(),
      grams: i >= 6 && i < 9 ? 300 : 400,
    }));
  await page.route('**/api/grid', async (r) => {
    const real = (await (await r.fetch()).json()) as { grid: object };
    await r.fulfill({ json: { fresh: true, grid: { ...real.grid, madeAt: new Date().toISOString(), next24 } } });
  });
  await page.goto('/clean-hours');
  const sum = page.locator('.yearly-sum');
  // White is your job, at the start we name: hours 6, 7 and 8.
  const white = () =>
    page
      .locator('.columns .pile')
      .evaluateAll((all) => all.flatMap((e, i) => (Number((e as HTMLElement).dataset.mint) > 0 ? [i] : [])));
  await expect.poll(white).toEqual([6, 7, 8]);
  await expect(sum).toContainText('100 g cleaner');
  await expect(sum.locator('output')).toContainText('37 kg'); // 1 kWh x 100 g x 365 days is 36.5 kg
  await sum.getByRole('spinbutton').fill('2');
  await expect(sum.locator('output')).toContainText('73 kg');
  await sum.getByRole('spinbutton').fill('');
  await expect(sum.locator('output')).toContainText('Type a number');
});

test('Clean hours can look three days ahead, and says so when the API is silent', async ({ page }) => {
  const first = Math.floor(Date.now() / 3600e3) * 3600e3,
    hours = Array.from({ length: 72 }, (_, i) => ({
      at: new Date(first + i * 3600e3).toISOString(),
      grams: i === 50 || i === 51 || i === 52 ? 250 : 400,
      kind: 'forecast',
    }));
  let answers = false;
  await page.route('**/api/grid/later', (r) =>
    answers ? r.fulfill({ json: { hours, label: 'estimate' } }) : r.fulfill({ status: 503, json: { error: 'no' } }),
  );
  await page.goto('/clean-hours');
  const late = page.getByRole('slider', { name: 'Must be done by' });
  await page.getByRole('radio', { name: 'Three days' }).check({ force: true });
  await expect(page.getByText('The three-day forecast didn’t answer')).toBeVisible();
  await expect(late).toHaveAttribute('aria-valuemax', '24');
  await page.getByRole('radio', { name: 'One day' }).check({ force: true });
  answers = true;
  await page.getByRole('radio', { name: 'Three days' }).check({ force: true });
  await expect(late).toHaveAttribute('aria-valuenow', '72');
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/New_York' });
  await expect(page.getByRole('heading', { name: /^Start at/ })).toContainText(name.format(first + 50 * 3600e3));
  await expect(page.getByText('This one looks one day ahead at most')).toBeVisible();
  // Going back to one day never leaves the ends outside it.
  await page.getByRole('radio', { name: 'One day' }).check({ force: true });
  await expect(late).toHaveAttribute('aria-valuenow', '24');
});

test('At home keeps your number, and refuses a silly one', async ({ page }) => {
  await page.goto('/home');
  await page.getByRole('button', { name: 'Dryer', exact: true }).click();
  await expect(page.getByText('Dryers can start fires')).toBeVisible();
  await page.getByLabel('kWh for one use').fill('3.3');
  await page.reload();
  await page.getByRole('button', { name: 'Dryer', exact: true }).click();
  await expect(page.getByLabel('kWh for one use')).toHaveValue('3.3');
  await page.getByLabel('kWh for one use').fill('-5');
  await expect(page.getByText('Type an energy use between')).toBeVisible();
});

for (const [how, on] of [
  ['with a database', true],
  ['when it turns out to be closed', false],
] as const)
  test(`the club page has its words at once, ${how}`, async ({ page }) => {
    let go = () => {};
    const wait = new Promise<void>((r) => (go = r));
    await page.route('**/api/club', async (r) => {
      await wait;
      await r.fulfill({ json: { on } });
    });
    await page.goto('/club');
    const make = page.getByRole('button', { name: /^Make a club/ });
    await expect(make).toBeVisible(); // nobody has answered yet
    const top = () => page.locator('h1').evaluate((h) => Math.round(h.getBoundingClientRect().top)),
      was = await top();
    go();
    if (on) {
      await page.waitForTimeout(500);
      expect(await top()).toBe(was);
    } else {
      await expect(page.getByText('Clubs aren’t open yet.')).toBeVisible();
      await expect(make).toHaveCount(0);
    }
  });
test('two people share a club from start to finish', async ({ browser }) => {
  const a = await (await browser.newContext({ baseURL: 'http://localhost:3050' })).newPage(),
    b = await (await browser.newContext({ baseURL: 'http://localhost:3050' })).newPage(),
    bad = listen(a);
  await a.goto('/club');
  await a.getByRole('radio', { name: 'Peach' }).first().check({ force: true });
  await a.getByRole('button', { name: /^Make a club/ }).dblclick(); // twice by mistake still makes one
  await expect(a.locator('.clubcode')).toBeVisible();
  const code = (await a.locator('.clubcode').textContent())!;
  await b.clock.install();
  await b.goto('/club');
  await b.getByLabel('The six letters').fill(code.toLowerCase());
  await b.getByRole('button', { name: 'Open it' }).click();
  await expect(b.locator('.clubcode')).toBeVisible(); // the page before has the same colors to choose from
  await b.getByRole('radio', { name: 'Mint' }).check({ force: true });
  await b.getByRole('button', { name: /^Join as the mint/ }).click();
  await b.getByLabel('Add a ticket').fill(ticketCode(Date.now()));
  await b.getByRole('button', { name: 'Add it' }).click();
  await expect(b.getByText('1 proved fix.')).toBeVisible();
  await expect(b.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
  await a.reload();
  await expect(a.getByText('1 proved fix.')).toBeVisible();
  await expect(a.getByRole('img', { name: /with 1 light lit/ })).toBeVisible();
  await expect(a.locator('.tickets li').first()).toContainText(/(\d k?g|a gram) of CO₂ a year\./);
  await a.locator('.tickets').getByRole('button', { name: 'Remove' }).click();
  await expect(a.getByText('No proved fixes yet.')).toBeVisible();
  await hold(a, 'Hold to delete this club');
  await expect(a.getByRole('button', { name: /^Make a club/ })).toBeVisible();
  // The other person still has the page open. It asks again every half a minute.
  await b.clock.fastForward(31_000);
  await expect(b.getByText('There’s no club with that code. This is the club as we last saw it.')).toBeVisible();
  await b.reload();
  await expect(b.getByText('There’s no club with that code.')).toBeVisible();
  expect(bad).toEqual([]);
});

test('the sheet for a club meeting is printed alone, on one page', async ({ page }) => {
  // The real print window would wait for a person.
  await page.addInitScript(() => {
    window.print = () => void document.documentElement.setAttribute('data-asked', '');
  });
  await page.goto('/club');
  await page.getByRole('radio', { name: '30 minutes' }).check({ force: true });
  await page.getByRole('button', { name: 'Print the sheet' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-asked', '');
  const paper = page.locator('.sheet[data-print]');
  await expect(paper).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  await expect(paper).toBeVisible();
  await expect(paper).toContainText('CarbonSense, 30 minutes');
  await expect(paper.locator('.sheet-min').last()).toHaveText('26 to 30 min');
  await expect(page.locator('main')).toBeHidden();
  for (const format of ['Letter', 'A4']) {
    // `null` lets the PDF choose paper by itself.
    await page.emulateMedia({ media: null });
    await page.getByRole('button', { name: 'Print the sheet' }).click();
    const pdf = (await page.pdf({ format })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    // Once it is printed, the page is a page again.
    await expect(paper).toHaveCount(0);
  }
});
test('the privacy page shows what this browser remembers, and forgets it', async ({ page }) => {
  await page.goto('/privacy');
  const box = page.locator('#kept');
  await expect(box.locator('.kept-n')).toHaveText('0');
  await page.evaluate(() => {
    localStorage.setItem('cs-last', 'a/b');
    localStorage.setItem('cs-home', '{"dryer":{"kwh":3,"hours":1}}');
    localStorage.setItem('cs-club:ABCDEF', '{"key":"hush"}');
    localStorage.setItem('not-ours', '1');
  });
  await page.reload();
  await expect(box.locator('.kept-n')).toHaveText('3');
  await expect(box).not.toContainText('hush');
  await box.getByRole('button', { name: 'Forget: The last project you looked up' }).click();
  await expect(box.locator('.kept-n')).toHaveText('2');
  // The key of a club can't come back, so it takes a second press.
  await box.getByRole('button', { name: 'Forget: Your place in the club ABCDEF' }).click();
  await expect(box.locator('.kept-n')).toHaveText('2');
  await box.getByRole('button', { name: 'Forget it for good' }).click();
  await expect(box.locator('.kept-n')).toHaveText('1');
  await box.getByRole('button', { name: 'Forget: Your machines at home' }).click();
  await expect(box).toContainText('Nothing.');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['not-ours']);
});
test('a club meeting has a clock that goes on while you look at another page', async ({ page }) => {
  const bad = listen(page),
    card = page.locator('.meet-card'),
    clock = card.getByRole('timer');
  await page.clock.install({ time: new Date('2026-12-29T10:00:00') });
  await page.goto('/club');
  await card.getByRole('radio', { name: '30 minutes' }).check({ force: true });
  await expect(clock).toHaveText('3:00');
  await expect(card.getByRole('link', { name: 'Play: be the gate' })).toHaveAttribute('href', '/learn#be-the-gate');
  await card.getByRole('button', { name: 'Start the clock' }).click();
  await page.clock.fastForward(60_000);
  await expect(clock).toHaveText('2:00');
  await card.getByRole('button', { name: 'Next step' }).click();
  await expect(card.getByRole('heading', { name: 'Look inside a project' })).toBeVisible();
  await expect(clock).toHaveText('6:00');
  await card.getByRole('link', { name: 'Open Repeats' }).click();
  await expect(page).toHaveURL(/\/repeats/);
  await page.clock.fastForward(120_000);
  // The clock goes along in a corner, and leads back.
  const sign = page.getByRole('link', { name: 'Your meeting: Look inside a project' });
  await expect(sign).toContainText(/(4:00|3:5\d)$/);
  await sign.click();
  await expect(page).toHaveURL(/\/club#meeting$/);
  await expect(sign).toHaveCount(0);
  await expect(clock).toHaveText(/^(4:00|3:5\d)$/);
  await expect(clock).toBeInViewport();
  await card.getByRole('button', { name: 'Pause' }).click();
  const was = await clock.textContent();
  await page.clock.fastForward(300_000);
  await expect(clock).toHaveText(was!);
  for (let i = 0; i < 4; i++) await card.getByRole('button', { name: 'Next step' }).click();
  await expect(card.getByRole('heading', { name: 'That was the meeting' })).toBeVisible();
  await card.getByRole('button', { name: 'Start over' }).click();
  await expect(clock).toHaveText('3:00');
  // A code that is too short says so beside its own field.
  await page.getByLabel('The six letters').fill('AB');
  await page.getByRole('button', { name: 'Open it' }).click();
  await expect(page.locator('.sheetpage').getByText('A club code has six letters.')).toBeVisible();
  expect(bad).toEqual([]);
});

test('48 stickers: the page picks one, and taking it puts it on the club you are about to make', async ({ page }) => {
  const bad = listen(page);
  await page.goto('/club');
  const crowd = page.locator('.crowd');
  await expect(crowd.getByRole('heading')).toHaveText('48 stickers. Which one is your club?');
  await crowd.getByRole('button', { name: 'Pick one for me' }).click();
  const first = await crowd.locator('.crowd-pick').innerText();
  await crowd.getByRole('button', { name: 'Pick another' }).click();
  await expect(crowd.locator('.crowd-pick')).not.toHaveText(first.trim());
  const name = (await crowd.locator('.crowd-pick').innerText()).trim();
  await crowd.getByRole('button', { name: 'Take this one' }).click();
  const make = page.getByRole('button', { name: `Make a club as the ${name.toLowerCase()}` });
  await expect(make).toBeFocused();
  await expect(make).toBeInViewport();
  expect(bad).toEqual([]);
});

test('a shared ticket shows to everybody only after the owner says yes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'all browsers share one small database here');
  const bad = listen(page),
    seen = page.getByText('Shared by visitors.');
  await page.goto('/club');
  await page.getByLabel('Show a ticket to everybody').fill(ticketCode(Date.now() + 5));
  await expect(page.locator('#front')).toHaveCSS('color', 'rgb(18, 24, 27)'); // it was once pale on white
  await page.getByRole('button', { name: 'Send it' }).click();
  await expect(page.getByText('Somebody checks it first, and then it shows on this page')).toBeVisible();
  await page.goto('/club');
  await expect(page.getByRole('heading', { name: 'Open a club' })).toBeVisible();
  await expect(seen).toHaveCount(0);
  await page.goto('/owner');
  const words = page.getByLabel('The words you put in OWNER_KEY');
  await words.fill('some words that are wrong');
  await page.getByRole('button', { name: 'Open the list' }).click();
  await expect(page.getByText('Those aren’t the owner’s words')).toBeVisible();
  await words.fill('only-for-tests-on-this-computer');
  await page.getByRole('button', { name: 'Open the list' }).click();
  await page.getByRole('button', { name: 'Show it' }).click();
  await expect(page.getByText('Everybody can see it now.')).toBeVisible();
  const owner = page.url();
  await page.goto('/club');
  await expect(seen).toBeVisible();
  await page.goto(owner);
  await words.fill('only-for-tests-on-this-computer');
  await page.getByRole('button', { name: 'Open the list' }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  await expect(page.getByText('It’s deleted.')).toBeVisible();
  await page.goto('/club');
  await expect(page.getByRole('heading', { name: 'Open a club' })).toBeVisible();
  expect(bad.filter((b) => !b.includes('403'))).toEqual([]); // the browser writes down the one refusal we asked for
});

test('the server turns away other sites, bad tickets and strangers', async ({ request }) => {
  const send = (url: string, data: object, origin = 'http://localhost:3050') =>
    request.post(url, { data, headers: { origin } }).then((r) => r.status());
  expect(await send('/api/club', { sticker: { color: 'yellow', animal: 'fox' } }, 'https://evil.example')).toBe(403);
  expect(await send('/api/club', { sticker: { color: '<script>', animal: 'fox' } })).toBe(400);
  expect(await send('/api/tickets', { ticket: 'CS1.' + 'a'.repeat(60) })).toBe(400);
  expect(await send('/api/tickets', { ticket: ticketCode(1, { m: 'my name is Sam' }) })).toBe(400);
  expect(await send('/api/club/AAAAAA', { do: 'remove-club', key: 'x'.repeat(32) })).toBe(404);
  expect(await send('/api/tickets/owner', { do: 'list', key: '' })).toBe(403);
  expect((await request.get('/api/cron')).status()).toBe(404);
  expect(await (await request.get('/api/fix')).json()).toEqual({ on: false });
  const h = (await request.get('/')).headers();
  expect(h['content-security-policy']).toContain("default-src 'self'");
  expect(h['x-powered-by']).toBeUndefined();
});

test('the whole demo works with the internet off', async ({ browser }) => {
  const c = await browser.newContext({
      baseURL: 'http://localhost:3050',
      viewport: { width: 1440, height: 900 },
      serviceWorkers: 'allow',
    }),
    page = await c.newPage();
  await page.goto('/demo');
  await expect(page.getByText('Saved. This page works with the internet off.')).toBeVisible({ timeout: 25_000 });
  await c.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Stop testing the same code twice' })).toBeVisible();
  for (const [i, what] of [
    'What we read',
    'What we found',
    'The gate',
    'The AI',
    'Cleaner hours',
    'Your project',
  ].entries()) {
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.deck-bar')).toContainText(what);
    // One more dash of the road is lit with every slide.
    await expect(page.locator('.deck-dashes [data-on]')).toHaveCount(i + 2);
  }
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.locator('.deck-bar')).toContainText('1 of 7');
  // The tools were kept too.
  await page.goto('/scan');
  await page.getByRole('button', { name: 'Scan Lemonade' }).click();
  await expect(page.locator('.finds li')).toHaveCount(6);
  await page.goto('/repeats');
  await page.getByRole('link', { name: /^react\/react,/ }).click();
  await expect(page.locator('.look-answer')).toContainText('checks were repeats');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Stop testing twice' })).toBeVisible();
  await c.close();
});

test('the first press on the bell does what it says, also when the sound was on last time', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cs-sound', '1'));
  await page.goto('/about');
  const bell = page.getByRole('button', { name: 'Sound' });
  await expect(bell).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.nav-track')).toHaveAttribute('data-bones', 'fill');
  await bell.click({ delay: 120 });
  await expect(bell).toHaveAttribute('aria-pressed', 'true');
});

test('the dial, the range and the switch all follow your hand', async ({ page }) => {
  const bad = listen(page),
    see = async (l: Locator) => {
      await l.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(150);
      return (await l.boundingBox())!;
    },
    drag = async (x: number, y: number, X: number, Y: number) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(X, Y, { steps: 6 });
      await page.mouse.up();
    };
  await page.goto('/clean-hours');
  const dial = page.getByRole('slider', { name: 'How long the job takes' });
  await expect(dial).toHaveAttribute('aria-valuetext', '3 hours');
  let r = await see(dial);
  await drag(r.x + r.width / 2, r.y + 20, r.x + r.width - 25, r.y + r.height / 2);
  await expect(dial).toHaveAttribute('aria-valuetext', '10 hours');
  const from = page.getByRole('slider', { name: 'Not before' }),
    to = page.getByRole('slider', { name: 'Must be done by' });
  r = await see(page.locator('.trim'));
  const y = r.y + r.height / 2;
  await drag(r.x + 2, y, r.x + r.width * 0.25, y);
  await expect(from).toHaveAttribute('aria-valuenow', '6');
  await drag(r.x + r.width - 2, y, r.x + r.width * 0.75, y);
  await expect(to).toHaveAttribute('aria-valuenow', '18');
  await drag(r.x + r.width * 0.25, y, r.x + r.width * 0.95, y); // too far: the job still has to fit
  await expect(from).toHaveAttribute('aria-valuenow', '8');
  // Ten hours only fit from 8 to 6 PM now, and every wish shows in the answer.
  const title = page.locator('.clock-say h2'),
    was = await title.textContent();
  r = await see(page.locator('.trim'));
  const Y = r.y + r.height / 2;
  await drag(r.x + r.width * 0.75, Y, r.x + r.width - 2, Y);
  await expect(to).toHaveAttribute('aria-valuenow', '24');
  await drag(r.x + r.width * (8 / 24), Y, r.x + r.width * 0.95, Y);
  await expect(from).toHaveAttribute('aria-valuenow', '14');
  await expect(title).not.toHaveText(was!);
  await page.locator('.segment a').nth(1).click();
  await expect(page).toHaveURL(/\/home$/);
  // At home an hour can be picked by hand too, and the orange lights say what it costs.
  await page.getByRole('button', { name: 'Dryer', exact: true }).click();
  const hour = page.locator('.home-hour input'),
    grams = page.locator('.home-big'),
    before = await grams.textContent();
  await hour.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await expect(grams).not.toHaveText(before!);
  expect(bad).toEqual([]);
});

test('until the forecast answers the page says it is reading, and after no answer it says the numbers are old', async ({
  page,
}) => {
  let answer = () => {};
  const wait = new Promise<void>((ok) => (answer = ok));
  await page.route('**/api/grid', async (r) => {
    await wait;
    await r.fulfill({ status: 503, body: '' });
  });
  // The ring on the first page shows no number of an old day either.
  await page.goto('/#clean');
  await expect(page.locator('.hours-answer')).toContainText('Reading the forecast.');
  await expect(page.locator('.ring-in b')).toBeHidden();
  await page.goto('/clean-hours');
  const say = page.locator('.clock-say h2');
  await expect(say).toContainText('Reading the forecast.');
  await expect(page.locator('.clock-say p').first()).toBeHidden();
  answer();
  await expect(say).not.toContainText('Reading');
  await expect(page.locator('.clock-say p').first()).toBeVisible();
  await expect(page.locator('.clock-say .tag').first()).toContainText('From ');
});

test('nobody is told to start a dryer while people sleep, however clean that hour is', async ({ page }) => {
  const from = Date.parse('2026-12-26T07:00:00Z'), // 2 AM in Virginia
    next24 = Array.from({ length: 24 }, (_, i) => ({
      at: new Date(from + i * 3600e3).toISOString(),
      grams: i < 5 ? 200 : 400,
      kind: 'forecast',
    }));
  await page.route('**/api/grid', (r) =>
    r.fulfill({
      json: {
        fresh: true,
        grid: {
          now: { at: next24[0]!.at, grams: 200, mix: null, source: 'team', label: 'estimate' },
          next24,
          madeAt: next24[0]!.at,
        },
      },
    }),
  );
  await page.goto('/home');
  await expect(page.getByText('Now is the best time.')).toBeVisible();
  await page.getByRole('button', { name: 'Dryer', exact: true }).click();
  await expect(
    page.getByText('Not at this hour. Start it at 8 AM, the cleanest time while you’re awake.'),
  ).toBeVisible();
  await expect(page.getByText('Most people sleep then')).toBeVisible();
  // The whole day: what may run alone starts now, what needs somebody awake waits for the morning.
  const day = page.locator('.day');
  await expect(day.getByRole('button', { name: 'Dishwasher 2 AM to 4 AM' })).toBeVisible();
  await expect(day.getByRole('button', { name: 'Dryer 8 AM to 9 AM' })).toHaveAttribute('aria-pressed', 'true');
  await expect(day).toContainText('there’s nothing to gain by waiting');
  await day.getByRole('button', { name: 'Electric car' }).click();
  await expect(page.getByLabel('kWh for one use')).toHaveValue('11');
  await expect(day.getByRole('button', { name: 'Electric car 2 AM to 5 AM' })).toHaveAttribute('aria-pressed', 'true');
});

test('if everyone did: more homes save more, and the picture follows', async ({ page }) => {
  const start = Math.floor(Date.now() / 3600e3) * 3600e3,
    next24 = Array.from({ length: 24 }, (_, i) => ({
      at: new Date(start + i * 3600e3).toISOString(),
      grams: i < 2 ? 400 : 300,
      kind: 'forecast',
    }));
  await page.route('**/api/grid', (r) =>
    r.fulfill({
      json: {
        fresh: true,
        grid: {
          now: { at: next24[0]!.at, grams: 400, mix: null, source: 'team', label: 'estimate' },
          next24,
          madeAt: next24[0]!.at,
        },
      },
    }),
  );
  await page.goto('/home');
  // 1.2 kWh, 100 grams cleaner: 120 grams for each home.
  const town = page.locator('#town'),
    homes = town.getByRole('slider', { name: 'How many homes join in' }),
    white = () =>
      town.locator('canvas').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 50 && d[i]! > 200) n++;
        return n / (d.length / 4);
      });
  await expect(town).toContainText('4.8 kg');
  await expect(town.getByRole('button', { name: 'A street' })).toHaveAttribute('aria-pressed', 'true');
  await homes.scrollIntoViewIfNeeded();
  await expect.poll(white).toBeGreaterThan(0.05);
  await town.getByRole('button', { name: 'A town' }).click();
  await expect(town).toContainText('1,800 kg');
  await expect(homes).toHaveAttribute('aria-valuetext', '15,000 homes');
  await expect.poll(white).toBeGreaterThan(0.2);
  await homes.press('Home');
  await expect(town).toContainText('120 g less CO₂ with 1 home.');
  await expect.poll(white).toBeLessThan(0.05);
});

test('in a low window the circles on the finder are still large enough to press', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/repeats');
  await expect(page.locator('.circles a').first()).toBeAttached();
  const wide = await page
    .locator('.circles i')
    .evaluateAll((l) => Math.max(...l.map((e) => (e as HTMLElement).offsetWidth)));
  expect(wide).toBeGreaterThan(30);
});

test('whoever is somewhere else reads that the hours are Virginia’s', async ({ browser }) => {
  for (const [timezoneId, says] of [
    ['Asia/Kolkata', /The hours are Virginia time, (9\.5|10\.5) hours behind yours\./],
    ['America/Los_Angeles', /The hours are Virginia time, 3 hours ahead of yours\./],
    ['America/New_York', null],
  ] as const) {
    const c = await browser.newContext({ timezoneId }),
      page = await c.newPage();
    for (const at of ['/clean-hours', '/home']) {
      await page.goto(at);
      await expect(page.locator('main')).toContainText('in Virginia');
      if (says) await expect(page.locator('main')).toContainText(says);
      else await expect(page.locator('main')).not.toContainText('Virginia time');
    }
    await c.close();
  }
});

test('the glass on the About page can be taken away and put back', async ({ page }) => {
  await page.goto('/about#glass');
  const pane = page.locator('.glass-pane');
  await expect(pane).toBeVisible();
  await page.getByRole('button', { name: 'Take the glass away' }).click();
  await expect(pane).toBeHidden();
  await expect(page.locator('.glass-look > img')).toBeVisible();
  await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(pane).toBeVisible();
});

test('titles and cards arrive once as you scroll to them, and nothing stays hidden', async ({ page }) => {
  /** The movements of what we let arrive. Other things on the page move by themselves. */
  const moving = () =>
      page.evaluate(
        () =>
          document.getAnimations().filter((a) => {
            const e = (a.effect as KeyframeEffect).target;
            return (
              a.playState === 'running' &&
              !(a instanceof CSSAnimation || a instanceof CSSTransition) &&
              e?.matches('h2, .wait-card, .versus-two > div')
            );
          }).length,
      ),
    title = page.locator('#wait h2');
  await page.goto('/repeats');
  await page.waitForTimeout(1200);
  expect(await moving()).toBe(0);
  // Slowly, as with a wheel: the title comes in from below.
  const from = await title.evaluate((e) => e.getBoundingClientRect().top + scrollY - innerHeight);
  await page.evaluate((y) => scrollTo({ top: y - 30, behavior: 'instant' }), from);
  await page.waitForTimeout(300);
  await page.evaluate((y) => scrollTo({ top: y + 60, behavior: 'instant' }), from);
  await expect.poll(moving).toBeGreaterThan(0);
  await expect.poll(moving).toBe(0);
  expect(await title.evaluate((e) => [getComputedStyle(e).clipPath, getComputedStyle(e).transform])).toEqual([
    'none',
    'none',
  ]);
  // Whoever jumps finds everything standing there.
  await page.locator('#versus h2').evaluate((e) => e.scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.querySelector('#versus h2')!.getAnimations().length)).toBe(0);
  // And with less motion nothing moves.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForTimeout(800);
  await page.evaluate((y) => scrollTo({ top: y + 60, behavior: 'instant' }), from);
  await page.waitForTimeout(150);
  expect(await moving()).toBe(0);
});
