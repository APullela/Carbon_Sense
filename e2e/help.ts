import { expect, type Page } from '@playwright/test';

export const PATHS = [
  '/?flat',
  '/repeats',
  '/scan',
  '/clean-hours',
  '/home',
  '/learn',
  '/how-we-know',
  '/club',
  '/about',
  '/privacy',
  '/demo',
  '/owner',
];
export const STOPS = [
  'Start',
  'The problem',
  'Repeats',
  'Clean hours',
  'At home',
  'Proved',
  'How it works',
  'Give back',
];
export const IDS = ['start', 'now', 'wasted', 'clean', 'home', 'proof', 'made', 'give'];

/** Collects every error a page reports. A missing answer from our own optional servers isn't a page error. */
export function listen(page: Page) {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (503|404)|net::ERR_INTERNET/.test(m.text())) bad.push(m.text());
  });
  return bad;
}
export async function openRide(page: Page) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'ride');
  await page.waitForFunction(() =>
    (document.querySelector('#start .sign') as HTMLElement).style.transform.includes('matrix3d'),
  );
}
/** Goes to a stop with the same small buttons a visitor has, and waits until the cart stands still. */
export async function ride(page: Page, i: number) {
  await page
    .locator('.stops button')
    .nth(i)
    .evaluate((b) => (b as HTMLElement).click()); // on a phone these are hidden, and people scroll
  await expect(page.locator('.stops button').nth(i)).toHaveAttribute('aria-current', 'true');
  let last = '';
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(
            (id) =>
              scrollY + (document.querySelector<HTMLElement>(`#${id} [data-stand="sign"]`)?.style.transform ?? ''),
            IDS[i]!,
          ),
          same = now === last;
        last = now;
        return same;
      },
      { intervals: [120] },
    )
    .toBe(true);
}
/** One finger or mouse button, held down like a person would. */
export async function hold(page: Page, name: string, ms = 950) {
  const b = page.getByRole('button', { name });
  await b.scrollIntoViewIfNeeded();
  await b.hover();
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
/** A ticket code with real-looking runs, for trying clubs. */
export const ticketCode = (n: number, o: object = {}) =>
  'CS1.' +
  Buffer.from(
    JSON.stringify({
      r: 'parse-in-loop',
      u: 'hourly',
      h: 'measured',
      m: 'Apple M5',
      a: new Date().toISOString(),
      f: n.toString(16).padStart(32, '0'),
      p: Array.from({ length: 12 }, (_, i) => [1 + i / 1000, 0.25 + i / 1000]),
      ...o,
    }),
  ).toString('base64url');
