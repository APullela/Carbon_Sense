import { stage } from './lights/stage';
/** How long the color takes to cover the window, and then to leave it, in milliseconds. */
const COVER = 400,
  LEAVE = 500,
  /** The second sheet starts this much later, in both directions. */
  LATER = 50,
  /** So long the name can be read once the window is covered. */
  READ = 140;
/** What the color says on the way to another page. */
const NAMES: Record<string, string> = {
  '/': 'Start',
  '/repeats': 'Repeats',
  '/scan': 'Scan code',
  '/clean-hours': 'Clean hours',
  '/home': 'At home',
  '/learn': 'Learn',
  '/how-we-know': 'How we know',
  '/demo': 'Demo',
  '/club': 'Clubs',
  '/about': 'About',
  '/privacy': 'Privacy',
};
/** The name of the page an address leads to. Empty: it has none, and the color says nothing. */
export const pageOf = (to: string) => NAMES[to.split(/[?#]/)[0]!] ?? '';
type Change = () => void | Promise<unknown>;
type Run = { el: HTMLElement; change: Change; done: boolean };
let now: Run | null = null;
const soon = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
/** Dark words on a light color, and light ones on a dark color. */
const paint = (el: HTMLElement, color: string, name: string) => {
  const rgb = parseInt(color.trim().slice(1), 16);
  el.style.setProperty('--wipe', color);
  el.toggleAttribute('data-light', ((rgb >> 8) & 255) > 150);
  el.querySelector('b')!.dataset.name = name;
};
/** One clean change: two sheets of color run over the window from the left, the change happens behind them, and they run on to the right. `name`: what they say, in one to three words. */
export async function wipe(color: string, change: Change, name = '') {
  if (now && !now.done) {
    // Somebody pressed again before the window was covered: only the last one counts.
    now.change = change;
    paint(now.el, color, name);
    return;
  }
  now?.el.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return void change();
  const el = document.createElement('div'),
    first = document.createElement('i'),
    second = document.createElement('i'),
    says = document.createElement('b'),
    mine: Run = { el, change, done: false };
  now = mine;
  el.className = 'wipe';
  el.ariaHidden = 'true';
  second.append(says);
  el.append(first, second);
  paint(el, color, name);
  document.body.append(el);
  const run = (what: HTMLElement, from: number, to: number, duration: number, delay: number, easing: string) =>
      what.animate([{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }], {
        duration,
        delay,
        easing,
        fill: 'both',
      }).finished,
    both = (from: number, to: number, duration: number, [a, b]: [number, number], easing: string) =>
      Promise.all([
        run(first, from, to, duration, a, easing),
        run(second, from, to, duration, b, easing),
        run(says, -from, -to, duration, b, easing),
      ]).catch(() => {});
  await both(-100, 0, COVER, [0, LATER], 'cubic-bezier(.6,0,.25,1)');
  mine.done = true;
  // What is behind it is simply there, and nothing flies in.
  stage.cut = true;
  try {
    await Promise.all([mine.change(), name && new Promise((f) => setTimeout(f, READ))]);
    await soon();
    // The sheet with the name goes first, and the light one uncovers the page.
    await both(0, 100, LEAVE, [LATER, 0], 'cubic-bezier(.7,0,.3,1)');
  } finally {
    el.remove();
    if (now === mine) {
      now = null;
      stage.cut = false;
    }
  }
}
/** To a part of the first page, behind a wipe in the color of that part. False: there is no such part here. `name`: the word somebody pressed. */
export function visit(id: string, name = '') {
  const to = document.getElementById(id);
  if (!to) return false;
  const now = id === 'start' ? location.pathname : `${location.pathname}#${id}`;
  // Before the jump, so the browser keeps the place you leave, and its Back button takes you there.
  if (location.pathname + location.hash !== now) history.pushState(null, '', now);
  const jump = () => to.scrollIntoView({ behavior: 'instant' }),
    is = getComputedStyle(to),
    // Whoever is there already needs no wipe.
    near = Math.abs(to.getBoundingClientRect().top - parseFloat(is.scrollMarginTop)) < 8;
  if (near) jump();
  else void wipe(is.getPropertyValue('--band') || '#33444c', jump, name);
  return true;
}
