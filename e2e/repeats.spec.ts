import { existsSync, readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { test } from './help';
const flow = `name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm ci
      - run: npm test
  ship:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm publish
`;
const run = (id: number, event: string, tree: string, minute: number) => ({
  id,
  workflow_id: 7,
  name: 'CI',
  path: '.github/workflows/ci.yml',
  event,
  conclusion: 'success',
  head_commit: { tree_id: tree },
  created_at: `2026-12-01T10:${String(minute).padStart(2, '0')}:00Z`,
  run_started_at: `2026-12-01T10:${String(minute).padStart(2, '0')}:00Z`,
  updated_at: `2026-12-01T10:${String(minute + 1).padStart(2, '0')}:00Z`,
  html_url: `https://github.com/a/b/actions/runs/${id}`,
});
/** GitHub is played by the test, so it says the same thing every time and nobody's hourly questions get used up. */
async function github(page: Page, status = 200) {
  await page.route('https://api.github.com/**', (r) =>
    status === 200
      ? r.fulfill({
          json: {
            total_count: 4,
            workflow_runs: [
              run(4, 'push', 'y', 9),
              run(3, 'pull_request', 'y', 7),
              run(2, 'push', 'x', 5),
              run(1, 'pull_request', 'x', 1),
            ],
          },
        })
      : r.fulfill({ status, json: {} }),
  );
  await page.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ body: flow }));
}
test('a repeat that a real gate stopped is told apart from one that ran', async ({ page }) => {
  await github(page);
  await page.route('https://raw.githubusercontent.com/**', (r) =>
    r.fulfill({ body: `${flow}      - uses: APullela/Carbon_Sense/gate@main\n` }),
  );
  // Run 4 was stopped. The other one ran, and only its step for failures was skipped, as in every check that has one.
  await page.route('https://api.github.com/repos/a/b/actions/runs/*/jobs**', (r) => {
    const stopped = r.request().url().includes('/runs/4/');
    return r.fulfill({
      json: {
        jobs: [
          {
            steps: [
              { name: 'Run actions/checkout@v6', conclusion: 'success' },
              { name: 'Run APullela/Carbon_Sense/gate@main', conclusion: 'success' },
              { name: 'Run npm test', conclusion: stopped ? 'skipped' : 'success' },
              { name: 'Upload what failed', conclusion: 'skipped' },
              { name: 'Complete job', conclusion: 'success' },
            ],
          },
        ],
      },
    });
  });
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.look-answer')).toContainText('This project has the gate, and it stopped 1 of them.');
  await expect(page.locator('.replist')).toContainText('The gate stopped it.');
  await expect(page.getByRole('button', { name: 'Copy a note for the project' })).toHaveCount(0);
});
test('a link opens with its project already looked up', async ({ page, context, browserName }) => {
  await github(page);
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.look-answer')).toContainText('2 of 4 checks were repeats');
  await expect(page.locator('.look-answer')).toContainText('2 min');
  // The same answer, one row for each check and one dot for each run.
  const which = page.locator('#which');
  await expect(which.getByRole('listitem')).toHaveCount(1);
  await expect(which).toContainText('2 of 4 runs');
  await expect(which).toContainText('Both ran because of a push.');
  expect(await which.locator('.which-dots i').evaluateAll((l) => l.map((e) => e.hasAttribute('data-hot')))).toEqual([
    false,
    true,
    false,
    true,
  ]);
  // Copying needs a yes from the browser, and only this one can be told to give it.
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Copy a note for the project' }).click();
    const note = await page.evaluate(() => navigator.clipboard.readText());
    expect(note).toContain('2 of the newest 4 code checks of a/b');
    expect(note).toContain('https://github.com/a/b/actions/runs/4');
  }
  // Nonsense gets an answer, and it's only ever text.
  await page.goto('/repeats?of=<script>');
  await expect(page.locator('.look-answer')).toContainText('Type it like owner/project');
  await expect(page.locator('.askbox input')).toHaveValue('<script>');
});
test('finds repeats, and writes a gate only for the job that is safe', async ({ page }) => {
  await github(page);
  await page.goto('/repeats');
  await page.getByLabel('A public project on GitHub').fill('https://github.com/a/b/tree/main');
  await page.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(page.locator('.look-answer')).toContainText('2 of 4 checks were repeats');
  await expect(page.locator('.replist li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Write its gate' }).click();
  await expect(page.locator('.judged li').nth(0)).toContainText('Safe to skip');
  await expect(page.locator('.judged li').nth(1)).toContainText('Always runs');
  await expect(page.getByText('No AI was used for this answer.')).toBeVisible();
  const lines = page.locator('#gate .code');
  await expect(lines).toContainText('id: gate');
  await expect(page.getByRole('link', { name: 'open the file on GitHub' })).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/HEAD\/\.github\/workflows\//,
  );
  await expect(lines).not.toContainText('npm publish');
});
test('a check that GitHub doesn’t hand out right now isn’t called gone', async ({ page }) => {
  await github(page);
  let status = 429;
  await page.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ status, body: '' }));
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.replist li')).toHaveCount(2);
  const write = page.getByRole('button', { name: 'Write its gate' });
  await write.click();
  await expect(page.locator('#gate')).toContainText('as many files as it wants to for now');
  status = 404;
  await write.click();
  await expect(page.locator('#gate')).toContainText('isn’t in the project any more');
});
test('when our code overrules the AI, it says what the AI had said', async ({ page }) => {
  await github(page);
  // The AI is played by the test. No real one is asked.
  await page.route('**/api/read-check', (r) =>
    r.request().method() === 'GET'
      ? r.fulfill({ json: { on: true } })
      : r.fulfill({
          json: {
            jobs: [
              { job: 'test', verdict: 'only-checks', because: 'It only runs the tests.', quote: 'npm test' },
              {
                job: 'ship',
                verdict: 'does-more',
                because: 'It sends something out. Our own rule decided this.',
                quote: 'npm publish',
                was: { verdict: 'only-checks', quote: 'npm run nothing' },
              },
            ],
          },
        }),
  );
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.replist li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Write its gate' }).click();
  await expect(page.getByText('Then our code checked the answer, and changed 1 of 2.')).toBeVisible();
  await expect(page.locator('#gate .file li[data-lit]')).toHaveCount(2);
  await expect(page.locator('#gate .file mark').last()).toHaveText('npm publish');
  await expect(page.locator('#gate .stamp').last()).toHaveText('Must run');
  const told = page.locator('.judged .overruled');
  await expect(told).toHaveCount(1);
  await expect(told).toHaveText(
    'The AI had said “Safe to skip” and quoted npm run nothing. Our code didn’t accept that.',
  );
  await told.scrollIntoViewIfNeeded();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await expect(page.locator('#gate .code')).not.toContainText('npm publish');
});
test('says what went wrong', async ({ page }) => {
  await github(page, 403);
  await page.goto('/repeats');
  const say = page.locator('.look-answer'),
    look = page.getByRole('button', { name: 'Find repeats', exact: true });
  await look.click();
  await expect(say).toContainText('owner/project');
  await page.getByLabel('A public project on GitHub').fill('a/b');
  await look.click();
  await expect(say).toContainText('60 times an hour');
  // An event's Wi-Fi can answer everything with its own login page.
  await page.unroute('https://api.github.com/**');
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'text/html', body: '<p>Log in</p>' }),
  );
  await look.click();
  await expect(say).toContainText('Does your Wi-Fi want you to log in');
  await page.unroute('https://api.github.com/**');
  await github(page, 404);
  await look.click();
  await expect(say).toContainText('can’t find');
});
test('says when GitHub stopped answering halfway', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) =>
    /[&]page=1$/.test(r.request().url())
      ? r.fulfill({
          json: {
            total_count: 300,
            workflow_runs: Array.from({ length: 100 }, (_, i) => run(200 - i, 'push', `t${i >> 1}`, 58 - (i >> 1))),
          },
        })
      : r.fulfill({ status: 403, json: {} }),
  );
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.look-note')).toHaveText(
    'GitHub stopped answering after 100 runs, so we read less than usual. Try again later.',
  );
});
test('a slow answer says so, and a project without checks says what that means', async ({ page }) => {
  await page.route('https://api.github.com/**', async (r) => {
    await new Promise((f) => setTimeout(f, 6500));
    await r
      .fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { total_count: 0, workflow_runs: [] } })
      .catch(() => {});
  });
  await page.goto('/repeats?of=a/b');
  const say = page.locator('.look-answer');
  await expect(say).toContainText('Reading the newest checks of a/b');
  await expect(say).toContainText('GitHub is slow just now');
  await expect(say).toContainText('nothing runs twice there');
});
test('a project whose newest checks have no repeats can still show what we read earlier', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({
      json: { total_count: 2, workflow_runs: [run(2, 'pull_request', 'y', 5), run(1, 'pull_request', 'x', 1)] },
    }),
  );
  await page.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ body: flow }));
  await page.goto('/repeats?of=twbs/bootstrap');
  await expect(page.locator('.look-answer')).toContainText('Nothing repeated in what we read');
  await expect(page.locator('#which')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show what we read earlier' }).click();
  await expect(page.getByText(/^This is what we read on December \d+, 2026, not today\.$/)).toBeVisible();
  await expect(page.locator('.look-answer')).toContainText('checks were repeats');
  await expect(page.locator('#which')).toBeVisible();
  await expect(page.locator('.look-answer h1')).toBeInViewport();
});
test('a second look on another day says whether it got better, and can be forgotten', async ({ page }) => {
  await github(page);
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.past-first')).toBeVisible();
  await expect(page.locator('#past')).toHaveCount(0);
  // Three weeks ago, 3 of 4 checks had run twice. Today it is 2 of 4.
  await page.evaluate(() => {
    const today = JSON.parse(localStorage.getItem('cs-past:a/b')!);
    localStorage.setItem(
      'cs-past:a/b',
      JSON.stringify([{ on: '2020-12-08', of: 4, repeats: 3, stopped: 0 }, ...today]),
    );
  });
  await page.reload();
  const past = page.locator('#past');
  await expect(past.getByRole('heading', { level: 2 })).toHaveText('Fewer repeats than on December 8');
  await expect(past.getByRole('listitem')).toHaveCount(2);
  await expect(past.getByRole('listitem').first()).toContainText('75% ran twice, 3 of 4');
  await expect(past.getByRole('listitem').last()).toContainText('50% ran twice, 2 of 4');
  await past.getByRole('button', { name: 'Forget these' }).click();
  await expect(past).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('cs-past:a/b'))).toBe('');
});
test('the hours of a project: one circle for each hour, and the arrow keys tell what is in it', async ({ page }) => {
  // Two hours of one day: 9 checks and then 4, and the last 3 have the same files as the first.
  const at = (n: number, tree: string, hour: number) => {
    const t = (m: number) => new Date(2026, 11, 1, hour, n * 2 + m).toISOString();
    return { ...run(n, 'push', tree, 1), created_at: t(0), run_started_at: t(0), updated_at: t(1) };
  };
  await page.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ body: flow }));
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({
      json: {
        total_count: 13,
        workflow_runs: Array.from({ length: 13 }, (_, i) =>
          at(i + 1, i > 9 ? 't0' : `t${i}`, i < 9 ? 10 : 14),
        ).reverse(),
      },
    }),
  );
  await page.goto('/repeats?of=a/b');
  const box = page.locator('#when'),
    say = box.locator('.when-say');
  await expect(say).toHaveText('Busiest: Tuesday, December 1, 10 AM to 11 AM 9 checks, no repeats.');
  await expect(box.locator('.when-row b')).toHaveCount(2);
  await box.getByRole('group').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(say).toHaveText('Tuesday, December 1, 2 PM to 3 PM 4 checks, 3 repeats.');
  await page.keyboard.press('ArrowRight');
  await expect(say).toContainText('No checks.');
  await box.locator('.when-row i').nth(10).click();
  await expect(say).toContainText('9 checks');
});
test('a project lies among the others we read, and the arrow keys walk along the line', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({
      json: {
        total_count: 20,
        workflow_runs: Array.from({ length: 20 }, (_, i) => run(20 - i, 'push', i < 5 ? 'same' : `t${i}`, 20 - i)),
      },
    }),
  );
  await page.goto('/repeats');
  const stand = page.locator('#stand'),
    line = stand.getByRole('group');
  await expect(stand.getByRole('heading')).toHaveText(/^\d+ projects on one line$/);
  await expect(stand.locator('[data-own]')).toHaveCount(0);
  await line.press('Home');
  await expect(stand.locator('.stand-say')).toContainText('0%');
  await line.press('End');
  await expect(stand.locator('.stand-say')).toContainText('claw-code, 424 of 885');
  await page.goto('/repeats?of=a/b');
  await expect(stand.getByRole('heading')).toHaveText('Where does b stand?');
  // Five passes on the same files: the first is new, four are repeats.
  await expect(stand.locator('.stand-say')).toHaveText('20%b, 4 of 20 checks were repeats');
  await expect(stand.locator('[data-own][data-at]')).toHaveCount(1);
  await line.press('ArrowRight');
  await expect(stand.locator('.stand-say')).toContainText('claw-code');
  await line.press('ArrowLeft');
  await expect(stand.locator('.stand-say')).toContainText('4 of 20');
});
test('when GitHub is silent, the suggested projects show what we read earlier, with its date', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/repeats');
  await page.getByRole('link', { name: 'bootstrap', exact: true }).click();
  await expect(page.getByText('GitHub didn’t answer just now, so this is what we read on December')).toBeVisible();
  await expect(page.locator('.look-answer')).toContainText('checks were repeats');
  await expect(page.locator('.replist li')).toHaveCount(4);
  // The first page has another number for this project, so the page says why.
  await expect(page.getByText(/The first page says 70 of 445/)).toBeVisible();
  // A project we never read gets no made-up answer.
  await page.getByLabel('A public project on GitHub').fill('a/b');
  await page.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(page.locator('.look-answer')).toContainText('GitHub didn’t answer.');
  await expect(page.locator('.replist')).toHaveCount(0);
});
test('the sample works without asking anybody', async ({ page }) => {
  await page.goto('/repeats');
  await page.getByLabel('Which check?').selectOption('sample');
  await page.getByRole('button', { name: 'Write its gate' }).click();
  await expect(page.locator('.judged li')).toHaveCount(3);
  await expect(page.locator('.judged li').nth(2)).toContainText('Not sure');
  // Only the job nobody is sure about can be decided by a person, and the decision can be taken back.
  const know = page.getByLabel('I know this job.'),
    lines = page.locator('.writer .code');
  await expect(know).toHaveCount(1);
  await expect(lines).not.toContainText('taste.sh');
  await know.check();
  await expect(lines).toContainText('taste.sh');
  await expect(page.locator('.judged li').nth(2)).toContainText('You say it’s safe to skip');
  await expect(page.locator('.judged li').nth(1)).toContainText('Always runs');
  await know.uncheck();
  await expect(lines).not.toContainText('taste.sh');
  // Another check, so the old answer has to go.
  await page.getByLabel('Which check?').selectOption('own');
  await expect(page.locator('.judged')).toHaveCount(0);
});
test('the project you typed on the first page opens with its answer', async ({ page }) => {
  await github(page);
  await page.goto('/');
  const start = page.locator('#start');
  await start.getByLabel('A public project on GitHub').fill('not a project');
  await start.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(start.getByRole('alert')).toContainText('owner/project');
  await start.getByLabel('A public project on GitHub').fill('a/b');
  await start.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(page).toHaveURL(/\/repeats\?of=a\/b$/);
  await expect(page.locator('.look-answer')).toContainText('2 of 4 checks were repeats');
  await expect(page.locator('.replist li')).toHaveCount(2);
  // The gate closes over their own lights, and says what is left.
  await page.getByRole('button', { name: 'Stop these' }).click();
  await expect(page.locator('.look-answer')).toContainText('4 to 2 checks');
  await expect(page.getByRole('link', { name: 'Get the lines' })).toBeVisible();
});
test('pressing Look twice asks GitHub once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser is enough, the code is the same');
  await github(page);
  let asked = 0;
  await page.route('https://api.github.com/repos/a/b/actions/runs?**', async (r) => {
    asked++;
    await new Promise((ok) => setTimeout(ok, 700));
    await r.fallback();
  });
  await page.goto('/repeats');
  // The button comes up when the page opens, and a test only presses what stands still.
  await page.locator('.go').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  await page.getByLabel('A public project on GitHub').fill('a/b');
  await page.getByLabel('A public project on GitHub').press('Enter');
  await page.getByRole('button', { name: 'Looking' }).click();
  await page.getByRole('button', { name: 'Looking' }).click();
  await expect(page.locator('.look-answer')).toContainText('2 of 4 checks were repeats');
  expect(asked).toBe(1);
});
test('copying works where the browser hides the clipboard, as on a phone over Wi-Fi', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only this browser lets a test do it');
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.addEventListener('copy', () => {
      const box = document.activeElement as HTMLTextAreaElement;
      (window as unknown as { got: string }).got = box.value.slice(box.selectionStart, box.selectionEnd);
    });
  });
  await page.goto('/repeats');
  await page.getByLabel('Which check?').selectOption('sample');
  await page.getByRole('button', { name: 'Write its gate' }).click();
  await page.getByRole('button', { name: 'Copy the new file' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { got: string }).got)).toContain(
    'APullela/Carbon_Sense/gate@',
  );
});
test('on a phone held sideways, the lights and the button are in sight together', async ({ page }) => {
  await github(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/repeats');
  await page.evaluate(() => window.scrollTo(0, 160));
  await page.getByRole('textbox', { name: 'A public project on GitHub' }).fill('a/b');
  await page.keyboard.press('Enter');
  const stop = page.getByRole('button', { name: 'Stop these' });
  await expect(stop).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(25);
  await expect(stop).toBeInViewport({ ratio: 1 });
});

test('the Back button shows the search before, and then the empty page', async ({ page }) => {
  await github(page);
  await page.goto('/repeats');
  const box = page.getByLabel('A public project on GitHub').first(),
    said = page.locator('.look-answer');
  for (const name of ['a/b', 'c/d']) {
    await box.fill(name);
    await box.press('Enter');
    await expect(page).toHaveURL(new RegExp(`of=${name}$`));
    await expect(said).toContainText('2 of 4 checks were repeats');
  }
  await page.goBack();
  await expect(page).toHaveURL(/of=a\/b$/);
  await expect(box).toHaveValue('a/b');
  await expect(said).toContainText('2 of 4 checks were repeats');
  await page.goBack();
  await expect(page).toHaveURL(/\/repeats$/);
  await expect(page.getByRole('heading', { name: 'Which checks ran twice?' })).toBeVisible();
});

test('the box works before the code has arrived, and a wrong name gets an answer', async ({ browser }) => {
  const early = await browser.newContext({ javaScriptEnabled: false }),
    p = await early.newPage();
  await p.goto('/');
  await p.locator('.askbox input').first().fill('twbs/bootstrap');
  await p.getByRole('button', { name: 'Find repeats' }).first().click();
  await expect(p).toHaveURL(/\/repeats\?of=twbs%2Fbootstrap$/);
  await p.goto('/');
  await p.getByRole('link', { name: 'vscode', exact: true }).first().click();
  await expect(p).toHaveURL(/\/repeats\?of=microsoft\/vscode$/);
  await early.close();
  const later = await browser.newPage();
  await later.goto('/repeats?of=hello+you');
  await expect(later.locator('.look-answer')).toContainText('Type it like owner/project');
  await expect(later.locator('.askbox input')).toHaveValue('hello you');
  await later.close();
});

test('half a name is enough: the page asks which project it is', async ({ page }) => {
  await github(page);
  const asked: string[] = [];
  await page.route(/api\.github\.com\/(users|search)\//, (r) => {
    const u = new URL(r.request().url());
    asked.push(u.pathname + u.search);
    if (u.pathname.startsWith('/search'))
      return r.fulfill({
        json: { items: u.search.includes('nobody') ? [] : [{ full_name: 'z/boots' }, { full_name: 'a/b' }] },
      });
    return u.pathname.includes('/boots/')
      ? r.fulfill({ json: [{ full_name: 'boots/own' }, { full_name: 'boots/copy', fork: true }] })
      : r.fulfill({ status: 404, json: {} });
  });
  await page.goto('/');
  const start = page.locator('#start');
  await start.getByLabel('A public project on GitHub').fill('boots');
  await start.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(page).toHaveURL(/\/repeats\?of=boots$/);
  const box = page.locator('.look-answer');
  await expect(box).toContainText('Which one is it?');
  // The one we read ourselves, the person's own, then the best known. Copies of other projects are left out.
  await expect(box.getByRole('link')).toHaveText(['twbs/bootstrap', 'boots/own', 'z/boots', 'a/b']);
  await box.getByRole('link', { name: 'a/b' }).click();
  await expect(box).toContainText('2 of 4 checks were repeats');
  await page.goBack();
  await expect(box).toContainText('Which one is it?');
  // An address of a person or a group.
  asked.length = 0;
  await page.getByLabel('A public project on GitHub').fill('https://github.com/boots');
  await page.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(box.getByRole('link')).toHaveText(['boots/own']);
  expect(asked.filter((x) => x.startsWith('/search'))).toEqual([]);
  await page.getByLabel('A public project on GitHub').fill('nobody-here');
  await page.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(box).toContainText('We found no public project for nobody-here');
  // Something that looks like an email address never leaves the page.
  asked.length = 0;
  await page.getByLabel('A public project on GitHub').fill('me@example.com');
  await page.getByRole('button', { name: 'Find repeats', exact: true }).click();
  await expect(box).toContainText('Type it like owner/project');
  expect(asked).toEqual([]);
});

test('a project without checks can be scanned with one press', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({
      json: r.request().url().includes('/git/trees/')
        ? { tree: [{ path: 'wait.py', type: 'blob', size: 60 }] }
        : { total_count: 0, workflow_runs: [] },
    }),
  );
  await page.route('https://raw.githubusercontent.com/**', (r) =>
    r.fulfill({ body: 'import os\nwhile not os.path.exists("done"):\n    pass\n' }),
  );
  await page.goto('/repeats?of=a/b');
  await expect(page.locator('.look-answer')).toContainText('a/b has no automatic checks on GitHub.');
  await page.getByRole('link', { name: 'Scan its code' }).click();
  await expect(page).toHaveURL(/\/scan\?of=a\/b$/);
  await expect(page.getByRole('heading', { name: 'This loop never rests' }).first()).toBeVisible();
  await expect(page.getByText('wait.py, line 2').first()).toBeVisible();
});

test('every project in the picture has an answer when GitHub has none', async ({ page }) => {
  // A whole class on one Wi-Fi uses up what GitHub allows in a few minutes.
  await page.route('https://api.github.com/**', (r) => r.fulfill({ status: 403, json: {} }));
  await page.goto('/repeats');
  await page.getByRole('link', { name: /^langgenius\/dify/ }).click();
  await expect(page.locator('.look-note').first()).toContainText(
    'GitHub didn’t answer just now, so this is what we read on',
  );
  await expect(page.locator('.look-answer')).toContainText('checks were repeats');
  const { list } = JSON.parse(readFileSync('data/repeats.json', 'utf8')) as {
    list: { repo: string; checks: number }[];
  };
  for (const p of list.filter((x) => x.checks))
    expect(existsSync(`data/saved/${p.repo.toLowerCase().replace('/', '__')}.json`), p.repo).toBe(true);
});

test('the circles above the box open their project, with the arrow keys too', async ({ page }) => {
  await page.route('https://api.github.com/**', (r) => r.abort());
  await page.goto('/repeats');
  const all = page.locator('.circles a');
  await expect(all).toHaveCount(41);
  await all.first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(all.nth(2)).toBeFocused();
  await expect(all.nth(2).locator('span')).toHaveText('bootstrap 70 of 445 were repeats');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/repeats\?of=twbs\/bootstrap$/);
  await expect(page.locator('.look-answer')).toContainText('checks were repeats');
  await expect(all).toHaveCount(0);
});

test('one is one, and a project that only checks pull requests hears why it has no repeats', async ({ page }) => {
  const run = (id: number, event: string, tree: string, name = 'Tests') => ({
    id,
    workflow_id: name === 'Tests' ? 1 : 2,
    name,
    path: `.github/workflows/${name}.yml`,
    event,
    conclusion: 'success',
    head_commit: { tree_id: tree },
    created_at: `2026-12-01T10:0${id}:00Z`,
    run_started_at: `2026-12-01T10:0${id}:00Z`,
    updated_at: `2026-12-01T10:0${id}:30Z`,
    html_url: `https://github.com/a/b/actions/runs/${id}`,
  });
  let runs: unknown[] = [];
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { total_count: runs.length, workflow_runs: runs },
    }),
  );
  const say = page.locator('.look-answer');
  runs = [run(2, 'pull_request', 'b'), run(1, 'pull_request', 'a')];
  await page.goto('/repeats?of=a/pulls');
  await expect(say).toContainText('all for pull requests');
  runs = [run(3, 'push', 'a'), run(2, 'push', 'b'), run(1, 'push', 'a')];
  await page.goto('/repeats?of=a/one');
  await expect(say).toContainText('1 of 3 checks was a repeat');
  await expect(say).toContainText('it ran for 1 min');
  runs = [run(1, 'push', 'a', 'Deploy')];
  await page.goto('/repeats?of=a/deploy');
  await expect(say).toContainText('We read 1 run, and it doesn’t check the code.');
});
