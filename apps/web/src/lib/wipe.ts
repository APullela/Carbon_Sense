import { stage } from './lights/stage';
/** How long the color takes to cover the window, and then to leave it, in milliseconds. */
const COVER = 380,
  LEAVE = 460;
type Change = () => void | Promise<unknown>;
type Run = { el: HTMLElement; change: Change; done: boolean };
let now: Run | null = null;
const soon = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
/** One clean change: a color runs over the window from the left, the change happens behind it, and it runs on to the right. */
export async function wipe(color: string, change: Change) {
  if (now && !now.done) {
    // Somebody pressed again before the window was covered: only the last one counts.
    now.change = change;
    now.el.style.setProperty('--wipe', color);
    return;
  }
  now?.el.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return void change();
  const el = document.createElement('div'),
    mine: Run = { el, change, done: false };
  now = mine;
  el.className = 'wipe';
  el.ariaHidden = 'true';
  el.style.setProperty('--wipe', color);
  document.body.append(el);
  const run = (from: string, to: string, duration: number, easing: string) =>
    el
      .animate([{ transform: `translateX(${from})` }, { transform: `translateX(${to})` }], {
        duration,
        easing,
        fill: 'forwards',
      })
      .finished.catch(() => {});
  await run('-100%', '0', COVER, 'cubic-bezier(.6,0,.25,1)');
  mine.done = true;
  // What is behind it is simply there, and nothing flies in.
  stage.cut = true;
  try {
    await mine.change();
    await soon();
    await run('0', '100%', LEAVE, 'cubic-bezier(.7,0,.3,1)');
  } finally {
    el.remove();
    if (now === mine) {
      now = null;
      stage.cut = false;
    }
  }
}
/** To a part of the first page, behind a wipe in the color of that part. False: there is no such part here. */
export function visit(id: string) {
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
  else void wipe(is.getPropertyValue('--band') || '#33444c', jump);
  return true;
}
