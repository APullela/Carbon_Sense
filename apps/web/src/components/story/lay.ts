import { clamp, Spring } from '@/lib/env';
import { bend, between, css, EYE, RIDE, see, TALL, under, type Stay } from '@/lib/lights/bend';
import { MOTION } from '@/lib/lights/motion';
import { boxIn } from '@/lib/lights/shapes';
import { landedCell, stage, type Lying, type Scene } from '@/lib/lights/stage';
import { BOXES } from '@/lib/lights/ride';
import { heights, tripOf } from '@/lib/lights/travel';
/**
 * Lays the words of the first page on the page in 3D. Every heading, line, button and card is one piece that lies at the page's angle, floats a
 * little above it and throws a soft shadow. What you point at comes up towards you. It stays ordinary HTML: links, typing, selecting and the
 * keyboard work as on any page.
 */
/** Everything that is one piece. A piece inside another one goes with it. */
const PIECES = '[data-lift], [data-calm], [data-up]',
  /** Something small in a piece that rises by itself. */
  LOOSE = '[data-p]',
  /** From here to there, in pixels below the menu, words go out before they come to it. */
  MENU = [10, 46] as const,
  /** So many windows further down words wait while nobody can see them. */
  WAIT = 1.5,
  /** How long a picture stays, in window heights, if its section doesn't say. */
  STAY = 0.55;
/** Words are softened in so many steps. The filters are `far2` to `far7` in `Story.tsx`. */
export const SOFT = 7;
type Piece = {
  el: HTMLElement;
  /** The section it is in. */ i: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** How high it floats at rest, and how much higher it is now. */ rest: number;
  up: Spring;
  /** Where its words are: left, top, right, bottom. */ words: number[][];
  /** The card with the file. It is large and white, so it fades in its own way. */ card: boolean;
  /** A row of circles with their names. */ row: boolean;

  /** Small words, which get ragged far away. */ small: boolean;
  /** How much they are softened now. */ soft: number;
  /** It can move sideways by itself. */ live: boolean;
  shown: boolean;
  /** What was written last. */ done: string;
};
const clean = (el: HTMLElement) => {
  for (const k of ['transform', 'opacity', 'pointer-events', 'will-change', 'filter', '--h'])
    el.style.removeProperty(k);
};
export function layDown(box: HTMLElement, sections: HTMLElement[], scenes: Scene[], svh: HTMLElement) {
  const rooms = sections.map((s) => s.firstElementChild as HTMLElement),
    loose = new Map<HTMLElement, Spring>(),
    ends = new Float32Array(BOXES * 4),
    lows = new Float32Array(BOXES * 4);
  let pieces: Piece[] = [],
    stays: Stay[] = [],
    tops: number[] = [],
    H = 1,
    W = 1,
    /** How high the menu is. */
    bar = 64,
    // The page is longer to scroll than to travel. All places here are travelled, and only `scrollY` and `scrollTo` are scrolled.
    trip = tripOf(matchMedia('(pointer: coarse)').matches),
    // Where the camera is. It follows the real scrolling at once, only softer than the clicks of a wheel.
    went = trip.travel(scrollY),
    lag = went,
    clear = 1,
    away = false,
    last = -1,
    raf = 0,
    over: HTMLElement | null = null,
    kept: HTMLElement | null = null,
    letGo = 0,
    keyed = -1e9,
    lying: Lying | null = null,
    fresh = true,
    coarse = false;
  /** Where the pictures stood the last time. Only a picture whose place has changed is worked out again. */
  const stood: string[] = [],
    lit: string[] = [];
  /** The lines of words in a piece that has more than one. */
  const rowsOf = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[data-row]')].map((q) => boxIn(q, el));
  const tall = rooms.map((r) => r.offsetHeight),
    /** Makes the page as long as it is to scroll. */
    long = () => heights(tall, H, trip).forEach((h, i) => (sections[i]!.style.height = `${h.toFixed(2)}px`));
  const spring = (x: number) => new Spring(x, x, ...MOTION.spring),
    /** Sizes in the ride are for a window that is 900 high. */
    unit = () => clamp(H / 900, 0.6, 1.25),
    measure = () => {
      H = svh.offsetHeight || innerHeight;
      W = box.clientWidth;
      bar = document.querySelector<HTMLElement>('.nav')?.offsetHeight ?? 0;
      // Firefox would lose pictures over it: 12 of 598 came late when we measured.
      coarse = devicePixelRatio < 1.5 && !CSS.supports('-moz-appearance', 'none');
      const old = new Map(pieces.map((p) => [p.el, p]));
      box.dataset.ride = 'measure';
      // Names that are too long, as in another language, leave out what stands below them.
      const tags = box.querySelector<HTMLElement>('.tags'),
        first = box.querySelector<HTMLElement>('.start-in');
      if (tags && first) {
        const r = rooms[0]!,
          all = [...tags.children].map((e) => e as HTMLElement);
        r.style.width = `${W}px`;
        tags.removeAttribute('data-short');
        const end = boxIn(first, r)[1];
        tags.toggleAttribute(
          'data-short',
          all.some((e) => boxIn(e, r)[3] > end - 6),
        );
      }
      rooms.forEach((r, i) => {
        r.style.width = `${W}px`;
        tall[i] = r.offsetHeight;
      });
      trip = tripOf(matchMedia('(pointer: coarse)').matches);
      long();
      box.dataset.ride = 'on';
      let sum = 0;
      tops = tall.map((h) => (sum += h) - h);
      pieces = rooms.flatMap((r, i) =>
        [...r.querySelectorAll<HTMLElement>(PIECES)]
          .filter((el) => !el.parentElement!.closest(PIECES) && el.offsetWidth)
          .map((el) => {
            const [x, y, right, bottom] = boxIn(el, r),
              words = rowsOf(el),
              rest = Number(el.dataset.lift || RIDE.rest) * unit();
            return {
              el,
              i,
              x,
              y,
              w: right - x,
              h: bottom - y,
              rest,
              up: old.get(el)?.up ?? spring(0),
              words: el.dataset.free === undefined ? (words.length ? words : [[0, 0, right - x, bottom - y]]) : [],
              card: el.matches('.file'),
              row: el.matches('.names-row'),
              small: !el.querySelector('h1, h2') && !el.matches('h1, h2'),
              soft: old.get(el)?.soft ?? 0,
              live: el.dataset.live !== undefined,
              shown: old.get(el)?.shown ?? false,
              done: '',
            };
          }),
      );
      for (const [el] of old) if (!pieces.some((p) => p.el === el)) clean(el);
      // A picture is complete once it lies whole in the window, and leaves when you have had time to look at it.
      const at = rooms.slice(0, scenes.length).map((r, i) => {
        const all = [...r.querySelectorAll<HTMLElement>('.fig, .pile, [data-p] > i')]
            .filter((e) => e.offsetWidth)
            .map((e) => boxIn(e, r)[3]),
          end = tops[i]! + (all.length ? Math.max(...all) : r.offsetHeight / 2);
        // Where its main words are easy to read: a bit below the middle of the window.
        const head = r.querySelector('h1, h2')!.closest<HTMLElement>(PIECES)!,
          [, top, , low] = boxIn(head, r),
          // And the whole section, if the window has room for it.
          last = Math.max(...pieces.filter((p) => p.i === i).map((p) => p.y + p.h)),
          // Or at least a number that belongs to the picture.
          sum = r.querySelector<HTMLElement>('[data-see]'),
          whole = last - top < H * 1.05 ? last : sum ? boxIn(sum, r)[3] : 0,
          read = tops[i]! + Math.max(low + H * 0.36, whole + H * 0.05);
        // Any further and the headline is under the menu. Only in a very low window that comes before the picture is complete.
        const seen = tops[i]! + top + (Math.min(1.6, under(0, (bar + MENU[1] + 6) / H - 0.5).s) * H) / TALL;
        return { from: end + H * 0.08, stay: Number(sections[i]!.dataset.hold ?? STAY) * H, read, seen };
      });
      stays = at.map((s, i) => ({
        from: i ? s.from : -1e9,
        till: i < at.length - 1 ? Math.min(Math.max(s.from, H) + s.stay, at[i + 1]!.from - H * 0.4) : 1e9,
      }));
      // The menu, and a link to a section, stop where its picture is complete and its words are near you.
      sections.forEach((s, i) => {
        const q = at[i],
          y =
            i && q ? Math.min(q.seen, Math.max(q.from + H * 0.03, Math.min(q.read, stays[i]!.till - H * 0.06))) - H : 0;
        s.style.scrollMarginTop = `${s.offsetTop - trip.scroll(Math.max(0, y))}px`;
      });
      rooms.slice(0, scenes.length).forEach((r, i) => {
        const now =
          `${W} ${H} ` +
          [...r.querySelectorAll<HTMLElement>('.fig, .pile, [data-p] > i')]
            .map((e) => `${boxIn(e, r)} ${e.dataset.n} ${e.dataset.hot}`)
            .join();
        if (stood[i] !== undefined && stood[i] !== now) stage.forget?.(scenes[i]!);
        stood[i] = now;
      });
      grown.disconnect();
      for (const p of pieces) grown.observe(p.el);
      fresh = true;
      layNow();
    };
  let soon = 0;
  // Longer words make their section longer too.
  const grown = new ResizeObserver((all) => {
    if (
      all.some(
        (e) => Math.abs((pieces.find((p) => p.el === e.target)?.h ?? 0) - (e.target as HTMLElement).offsetHeight) > 1.5,
      )
    ) {
      cancelAnimationFrame(soon);
      soon = requestAnimationFrame(measure);
    }
  });
  /** Which piece is under the pointer, or has the keyboard. */
  const chosen = () => kept ?? over,
    raise = (dt: number) => {
      const el = chosen();
      let moving = false;
      for (const p of pieces) {
        p.up.to = el && (p.el === el || p.el.contains(el)) && !el.matches(LOOSE) ? (RIDE.up - RIDE.rest) * unit() : 0;
        if (p.up.step(dt)) moving = true;
      }
      if (el?.matches(LOOSE) && !loose.has(el)) loose.set(el, spring(0));
      for (const [q, s] of loose) {
        s.to = q === el ? (RIDE.up - RIDE.rest) * unit() : 0;
        if (s.step(dt)) moving = true;
        else if (!s.to) {
          q.style.transform = '';
          q.style.removeProperty('--h');
          loose.delete(q);
        }
      }
      return moving;
    },
    place = (near: number) => {
      let n = 0;
      for (const p of pieces) {
        if (p.live) p.x = p.el.offsetLeft;
        const s = TALL * (near - tops[p.i]! - p.y - p.h / 2),
          half = (TALL * p.h) / 2,
          // Nobody can see it. It waits below the window, so when the browser wants to show it, it scrolls the section, and `found` hears that.
          out = s + half < -0.3 * H || s - half > 2.75 * H,
          h = p.rest + p.up.x,
          m = out ? null : css(p.x, p.y, p.h, s, h, W, H);
        if (!m) {
          if (p.shown || !p.done) {
            p.shown = false;
            p.done = 'out';
            Object.assign(p.el.style, {
              opacity: '0',
              pointerEvents: 'none',
              transform: `translateY(${WAIT * H}px)`,
              willChange: '',
            });
          }
          continue;
        }
        const edge = (up: number) => {
            const at = bend(s / H, h / H),
              d = up * (half / H);
            return { y: at.y + d * Math.sin(at.a), z: at.z - d * Math.cos(at.a) };
          },
          far = edge(1),
          close = edge(-1),
          // The card with the file goes under the soft edge below the menu line by line. Fading as a whole it would only look gray.
          y = (see(0, p.card ? close : far).y + 0.5) * H,
          shows = clamp((y - bar - MENU[0]) / (MENU[1] - MENU[0])),
          // The circles' rings and names come and go with the lights, a whole row at once. One by one, each name would be painted again at every step.
          // Never quite gone, or the browser would paint all rows in the one moment in which they begin to show, and that picture came late.
          o = shows * clear * (p.row ? Math.max(0.01, Number(lit[p.i] ?? 1)) : 1);
        if (m !== p.done) {
          p.el.style.transform = m;
          p.done = m;
        }
        const now = o.toFixed(3);
        if (p.el.style.opacity !== now) {
          p.el.style.opacity = now;
          p.el.style.pointerEvents = o > 0.3 ? 'auto' : 'none';
        }
        if (!p.shown) {
          p.shown = true;
          p.el.style.willChange = 'transform';
        }
        p.el.style.setProperty('--h', h.toFixed(1));
        // On a screen with few dots the browser leaves out whole rows of a small word that lies far away. Softened a little, it stays readable.
        const flat = coarse && p.small ? p.h / ((see(0, close).y - see(0, far).y) * H) : 1;
        if (Math.abs(flat - p.soft) > 0.7) {
          p.soft = flat < 2 ? 1 : Math.min(SOFT, Math.round(flat));
          p.el.style.filter = p.soft > 1 ? `url(#far${p.soft})` : '';
        }
        if (shows * clear < 0.02) continue;
        // The lights stay away from these. As the words go out, the lights behind them come back little by little, not all at once.
        for (const [l, t, r, b] of p.words) {
          if (n === BOXES) break;
          const line = (v: number) => {
              const k = v / p.h;
              return { y: far.y + (close.y - far.y) * k, z: far.z + (close.z - far.z) * k };
            },
            a = line(t!),
            c = line(b!),
            x = (u: number) => (p.x + u - W / 2) / H,
            [A, B, C, D] = [see(x(l!), a), see(x(r!), a), see(x(l!), c), see(x(r!), c)];
          ends.set([-A!.y, A!.x, B!.x, Math.max(0.01, clamp(shows * 1.7))], n * 4);
          lows.set([-C!.y, C!.x, D!.x, 1], n * 4);
          n++;
        }
      }
      if (n < BOXES) ends[n * 4 + 3] = 0;
      // What lies in a row and comes up by itself stays in the plane of the row. Seen from the camera that is the same as coming nearer.
      for (const [el, s] of loose) {
        const p = pieces.find((q) => q.el.contains(el));
        if (!p?.shown || !s.x) continue;
        const e = EYE.up * H - p.rest,
          c = e / (e - s.x),
          x = p.x + el.offsetLeft + el.offsetWidth / 2 - W / 2,
          y = near - tops[p.i]! - p.y - el.offsetTop - el.offsetHeight / 2 + (EYE.back * H) / TALL;
        el.style.transform = `translate(${(x * (c - 1)).toFixed(2)}px,${(-y * (c - 1)).toFixed(2)}px) scale(${c.toFixed(4)})`;
        el.style.setProperty('--h', (p.rest + s.x).toFixed(1));
      }
    };
  /** Moves everything to where it belongs at this moment. Whoever asks first in a picture does it, and all others get the same answer. */
  const at = (t: number): Lying => {
      if (lying && t === last) return lying;
      const dt = last < 0 ? 0.016 : clamp((t - last) / 1000, 0.001, 0.05),
        y = trip.travel(clamp(scrollY, 0, Math.max(0, document.documentElement.scrollHeight - innerHeight))),
        was = went;
      last = t;
      // Somebody jumped with the menu. Rushing past every section would only be a blur, so it goes out and comes up just before the goal.
      if (Math.abs(y - went) > H * 2.4) away = true;
      const before = clear;
      clear = clamp(clear + (away ? -dt / MOTION.out : dt / MOTION.up));
      if (away && !clear) {
        went = y + clamp(went - y, -0.45 * H, 0.45 * H);
        lag = went;
        away = false;
      }
      if (!away) {
        went += (y - went) * (1 - Math.exp(-dt * MOTION.follow));
        if (Math.abs(y - went) < 0.4) went = y;
      }
      lag += (went - lag) * (1 - Math.exp(-dt * 16));
      if (Math.abs(went - lag) < 0.4 || Math.abs(went - lag) > H) lag = went;
      const lifting = raise(dt),
        near = went + H,
        { i, way } = between(stays, near),
        old = between(stays, lag + H);
      // What only holds a picture comes and goes with its lights: the rows of circles above, and the hours of the ring in the styles.
      rooms.forEach((r, k) => {
        const on = k === i ? 1 - way * 2.6 : k === i + 1 ? way * 2.6 - 1.6 : 0,
          now = Math.max(0, Math.min(1, on)).toFixed(2);
        if (lit[k] === now) return;
        lit[k] = now;
        if (r.matches('.scene-clean')) r.style.setProperty('--lit', now);
      });
      if (fresh || lifting || went !== was || clear !== before || pieces.some((p) => p.live)) place(near);
      fresh = false;
      landedCell.set(way > 0 && way < 1 ? '' : (sections[way ? i + 1 : i]?.id ?? ''));
      const el = [...loose].sort((a, b) => b[1].x - a[1].x)[0],
        ring = el && (el[0].firstElementChild as HTMLElement),
        p = ring && pieces.find((q) => q.el.contains(ring));
      if (lifting || went !== y || lag !== went || clear < 1) wake();
      return (lying = {
        near,
        before: lag + H,
        tops,
        i,
        way,
        then: old.i === i ? old.way : old.i < i ? 0 : 1,
        dim: clear,
        up: ends,
        low: lows,
        bar,
        lift: p
          ? [
              (boxIn(ring, rooms[p.i]!)[0] + ring.offsetWidth / 2 - W / 2) / H,
              (TALL * (boxIn(ring, rooms[p.i]!)[1] + ring.offsetHeight / 2)) / H,
              el[1].x / H,
            ]
          : [0, 0, 0],
      });
    },
    // Until the lights are there, and while they rest, the page moves by itself.
    step = (t: number) => {
      raf = 0;
      at(t);
    },
    wake = () => {
      if (!raf) raf = requestAnimationFrame(step);
    },
    /** Not at the next picture. The browser may paint once before that, and the headline would blink. */
    layNow = () => {
      lying = null;
      at(last < 0 ? performance.now() : last);
    };
  const find = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null;
      return el?.closest<HTMLElement>(LOOSE) ?? pieces.find((p) => el && p.el.contains(el))?.el ?? null;
    },
    point = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      over = find(e.target);
      wake();
    },
    // A finger lifts what it touches, and its tap still does what it always does.
    touch = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      over = find(e.target);
      clearTimeout(letGo);
      letGo = window.setTimeout(() => {
        over = null;
        wake();
      }, 1400);
      wake();
    },
    leave = (e: PointerEvent) => {
      // A finger that lets go has left too, but what it lifted takes its time.
      if (e.pointerType === 'touch') return;
      over = null;
      wake();
    },
    focus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches(':focus-visible')) return;
      kept = find(el);
      keyed = performance.now();
      wake();
      const p = pieces.find((q) => q.el.contains(el));
      if (!p) return;
      // The keyboard brings what it reaches near you.
      requestAnimationFrame(() => {
        const s = TALL * (trip.travel(scrollY) + H - tops[p.i]! - p.y - p.h / 2);
        if (s < Math.min(0.16 * H, (TALL * p.h) / 2 + 8) || s > 0.85 * H)
          scrollTo({ top: scrollY + trip.scroll((0.4 * H - s) / TALL), behavior: 'instant' });
      });
    },
    blur = () => {
      kept = null;
      wake();
    };
  /**
   * The browser moves a section to show something in it: a search in the page, a link to a word, a screen reader. The sections stand still in the
   * window, so the page scrolls there instead.
   */
  const found = (e: Event) => {
    const r = e.target as HTMLElement,
      i = rooms.indexOf(r),
      by = r.scrollTop;
    if (i < 0 || (!by && !r.scrollLeft)) return;
    r.scrollTop = r.scrollLeft = 0;
    // What has the keyboard comes near by itself.
    if (!by || performance.now() - keyed < 200) return;
    // What waits is far down, so a short way means something that is in the window already, but not quite.
    scrollTo({
      top: by < (WAIT - 1.1) * H ? scrollY + trip.scroll(by) : trip.scroll(tops[i]! + by - (WAIT - 0.14) * H),
      behavior: 'instant',
    });
  };
  box.addEventListener('scroll', found, true);
  document.addEventListener('pointerover', point, { passive: true });
  document.addEventListener('pointerdown', touch, { passive: true });
  document.documentElement.addEventListener('pointerleave', leave);
  box.addEventListener('focusin', focus);
  box.addEventListener('focusout', blur);
  addEventListener('scroll', wake, { passive: true });
  // The sections are as high as their words. That has to be so before the words leave them, or the browser would lose its place in the page.
  H = svh.offsetHeight || innerHeight;
  long();
  box.dataset.ride = 'on';
  // Something new on the page, like an answer or a button, is a new piece.
  const news = new MutationObserver((all) => {
    if (all.some((m) => [...m.addedNodes, ...m.removedNodes].some((x) => x.nodeType === 1))) {
      cancelAnimationFrame(soon);
      soon = requestAnimationFrame(measure);
    }
  });
  news.observe(box, { childList: true, subtree: true });
  // The hours go around with their ring, and the lights have to know where they are.
  const ring = box.querySelector<HTMLElement>('.hourring'),
    turned = new MutationObserver((all) => {
      const p = pieces.find((x) => x.el === ring);
      if (!p || !all.some((m) => (m.target as HTMLElement).tagName === 'SPAN')) return;
      p.words = rowsOf(p.el);
      fresh = true;
      wake();
    });
  if (ring) turned.observe(ring, { attributes: true, attributeFilter: ['style'], subtree: true });
  measure();
  stage.ride = {
    at,
    scenes,
    rooms,
    H: () => H,
    under: (x, y, high = 0) => {
      const q = under((x - W / 2) / H, y / H - 0.5, (high * unit()) / H);
      return { x: q.x * H + W / 2, y: went + H - (q.s * H) / TALL };
    },
  };
  return {
    measure,
    /** Which section somebody is reading. */
    reading: () =>
      Math.max(
        0,
        tops.findLastIndex((y) => y <= trip.travel(scrollY) + H - (H * 0.38) / TALL),
      ),
    stop() {
      news.disconnect();
      turned.disconnect();
      grown.disconnect();
      box.removeEventListener('scroll', found, true);
      cancelAnimationFrame(soon);
      cancelAnimationFrame(raf);
      clearTimeout(letGo);
      document.removeEventListener('pointerover', point);
      document.removeEventListener('pointerdown', touch);
      document.documentElement.removeEventListener('pointerleave', leave);
      box.removeEventListener('focusin', focus);
      box.removeEventListener('focusout', blur);
      removeEventListener('scroll', wake);
      stage.ride = null;
      delete box.dataset.ride;
      landedCell.set(null);
      for (const p of pieces) clean(p.el);
      rooms.forEach((r, i) => {
        r.style.width = '';
        r.style.removeProperty('--lit');
        sections[i]!.style.height = sections[i]!.style.scrollMarginTop = '';
      });
    },
  };
}
