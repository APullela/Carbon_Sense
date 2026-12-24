import { expect, test, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { hold, listen, ticketCode } from './help';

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
  await page.getByRole('button', { name: 'Dryer' }).click();
  await expect(page.getByText('Dryers can start fires')).toBeVisible();
  await page.getByLabel('kWh for one use').fill('3.3');
  await page.reload();
  await page.getByRole('button', { name: 'Dryer' }).click();
  await expect(page.getByLabel('kWh for one use')).toHaveValue('3.3');
  await page.getByLabel('kWh for one use').fill('-5');
  await expect(page.getByText('Type an energy use between')).toBeVisible();
});

test('two people share a club from start to finish', async ({ browser }) => {
  const a = await (await browser.newContext({ baseURL: 'http://localhost:3050' })).newPage(),
    b = await (await browser.newContext({ baseURL: 'http://localhost:3050' })).newPage(),
    bad = listen(a);
  await a.goto('/club');
  await a.getByRole('radio', { name: 'Yellow' }).first().check({ force: true });
  await a.getByRole('button', { name: 'Make the club' }).dblclick(); // twice by mistake still makes one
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
  await expect(b.getByRole('heading', { name: '1 proved fix' })).toBeVisible();
  await expect(b.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
  await a.reload();
  await expect(a.getByRole('heading', { name: '1 proved fix' })).toBeVisible();
  await expect(a.getByRole('img', { name: /with 1 filled spot,/ })).toBeVisible();
  await expect(a.locator('.tickets li').first()).toContainText(/(\d k?g|a gram) of CO₂ a year\./);
  await a.locator('.tickets').getByRole('button', { name: 'Remove' }).click();
  await expect(a.getByRole('heading', { name: 'No proved fixes yet' })).toBeVisible();
  await hold(a, 'Hold to delete this club');
  await expect(a.getByRole('button', { name: 'Make the club' })).toBeVisible();
  // The other person still has the page open. It asks again every half a minute.
  await b.clock.fastForward(31_000);
  await expect(b.getByText('There’s no club with that code. This is the club as we last saw it.')).toBeVisible();
  await b.reload();
  await expect(b.getByText('There’s no club with that code.')).toBeVisible();
  expect(bad).toEqual([]);
});

test('a shared ticket shows on the front page only after the owner says yes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'all browsers share one small database here');
  const bad = listen(page),
    seen = page.getByText('Shared by a visitor.');
  await page.goto('/club');
  await page.getByLabel('Or show a ticket on the front page').fill(ticketCode(Date.now() + 5));
  await expect(page.locator('#front')).toHaveCSS('color', 'rgb(23, 27, 29)'); // it was once pale on white
  await page.getByRole('button', { name: 'Send it' }).click();
  await expect(page.getByText('The site’s owner looks at it first, and then it can show')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('We measured this one on Lemonade')).toBeVisible();
  await expect(seen).toHaveCount(0);
  await page.goto('/owner');
  const words = page.getByLabel('The words you put in OWNER_KEY');
  await words.fill('some words that are wrong');
  await page.getByRole('button', { name: 'Open the list' }).click();
  await expect(page.getByText('Those aren’t the owner’s words')).toBeVisible();
  await words.fill('only-for-tests-on-this-computer');
  await page.getByRole('button', { name: 'Open the list' }).click();
  await page.getByRole('button', { name: 'Show it' }).click();
  await expect(page.getByText('It’s on the front page now.')).toBeVisible();
  const owner = page.url();
  await page.goto('/');
  await expect(seen).toBeVisible();
  await page.goto(owner);
  await words.fill('only-for-tests-on-this-computer');
  await page.getByRole('button', { name: 'Open the list' }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  await expect(page.getByText('It’s deleted.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('We measured this one on Lemonade')).toBeVisible();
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
  await page.getByRole('button', { name: 'Find the repeats' }).click();
  await expect(page.getByText('70 of them had already passed on the same files.')).toBeVisible();
  await page.getByRole('button', { name: 'Put the gate in front' }).click();
  await expect(page.getByText('70 checks never start.')).toBeVisible();
  await page.getByRole('button', { name: 'Write its gate' }).click();
  await expect(page.getByText('Read by our own rules, without AI.')).toBeVisible();
  await expect(page.locator('.finds li')).toHaveCount(6);
  await hold(page, 'Hold to accept');
  await expect(page.getByRole('heading', { name: 'Proved', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Run the rest when power is cleaner' })).toBeVisible();
  await expect(page.getByText('Accept a fix above')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start over' }).click();
  // Back at the start, the measurement we made earlier is the one that shows, and it says so.
  await expect(page.getByText('Accept a fix above')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Stop doing it twice' })).toBeVisible();
  // The photos are kept too.
  expect(
    await page
      .locator('.lane-one img')
      .first()
      .evaluate((i: HTMLImageElement) => i.naturalWidth),
  ).toBeGreaterThan(0);
  await c.close();
});

test('a thing you pick up lands on the hour you drop it on, and a dryer never lands at night', async ({ page }) => {
  await page.goto('/');
  const says = page.locator('#home .home-says'),
    drop = async (name: string, part: number) => {
      const thing = page.locator('#home .thing', { hasText: name });
      await thing.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const a = (await thing.boundingBox())!;
      await page.mouse.move(a.x + 40, a.y + 40);
      await page.mouse.down();
      await page.mouse.move(a.x + 70, a.y + 60, { steps: 3 });
      const chart = page.locator('.droptray svg.strip');
      await expect(chart).toBeInViewport({ ratio: 0.99 }); // wherever you are, the chart comes to you
      await page.waitForTimeout(300);
      const r = (await chart.boundingBox())!;
      await page.mouse.move(r.x + r.width * part, r.y + r.height / 2, { steps: 3 });
      await page.mouse.up();
      await expect(chart).toHaveCount(0);
    };
  const picks = new Set<string>();
  for (const part of [0.2, 0.5, 0.8]) {
    await drop('Washing machine', part);
    picks.add((await says.textContent())!);
  }
  expect(picks.size).toBe(3);
  for (const part of [0.05, 0.3, 0.55, 0.8, 0.97]) {
    await drop('Dryer', part);
    const at = /(\d+) (AM|PM) is your pick/.exec((await says.textContent())!);
    if (!at) continue; // it landed on the best hour, and that one is always by day
    const hour = (Number(at[1]) % 12) + (at[2] === 'PM' ? 12 : 0);
    expect(hour).toBeGreaterThanOrEqual(8);
    expect(hour).toBeLessThanOrEqual(21);
  }
  await page.locator('#home .thing', { hasText: 'Dryer' }).click();
  await expect(says).not.toContainText('is your pick');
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

test('the dial, the range, the switch, the car and the ticket all follow your hand', async ({ page }) => {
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
  // Ten hours only fit from 8 to 6 PM now, so the car on the chart has to stand at 8. Later than that, it drives on.
  const car = page.locator('.strip g:has(> image)').first(),
    where = async () => Number(/translate\(([\d.]+)/.exec((await car.getAttribute('transform'))!)![1]);
  await page.waitForTimeout(1600);
  const was = await where();
  r = await see(page.locator('.trim'));
  const Y = r.y + r.height / 2;
  await drag(r.x + r.width * 0.75, Y, r.x + r.width - 2, Y);
  await expect(to).toHaveAttribute('aria-valuenow', '24');
  await drag(r.x + r.width * (8 / 24), Y, r.x + r.width * 0.95, Y);
  await expect(from).toHaveAttribute('aria-valuenow', '14');
  await expect.poll(where).toBeGreaterThan(was + 100);
  await page.locator('.segment a').nth(1).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/demo');
  await page.locator('.finds button', { hasText: 'Unpacks the same data' }).click();
  await hold(page, 'Hold to accept');
  const stub = page.locator('.tk-stub').first();
  r = await see(stub);
  await drag(r.x + 30, r.y + 20, r.x + 150, r.y + 60);
  await expect(stub).toHaveAttribute('data-torn', '');
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('1 fix ready')).toHaveCount(0);
  expect(bad).toEqual([]);
});
