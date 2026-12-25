import { test as plain, type Page } from '@playwright/test';
/**
 * GitHub answers one internet connection 60 times an hour. The tests must not use those up, or nobody here could look up a project after
 * `npm run check`. So GitHub is out of reach, unless a test gives an answer of its own.
 */
export const test = plain.extend({
  context: async ({ context }, use) => {
    await context.route(/^https:\/\/(api\.github|raw\.githubusercontent)\.com\//, (r) => r.abort());
    await use(context);
  },
});

export const PATHS = [
  '/',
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
export const IDS = ['start', 'projects', 'reveal', 'gate', 'reads', 'proof', 'clean', 'give', 'yours'];

/** Collects every error a page reports. A missing answer from our own optional servers isn't a page error. */
export function listen(page: Page) {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (503|404)|net::ERR_INTERNET/.test(m.text())) bad.push(m.text());
  });
  return bad;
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
