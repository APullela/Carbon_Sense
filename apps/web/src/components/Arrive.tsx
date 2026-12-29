'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { stillPlease } from '@/lib/env';
import { stage } from '@/lib/lights/stage';
/** What is uncovered from left to right, like a board of the road. */
const WIPED = 'h2, .wait-card svg, .day-in ul, .kept-n',
  /** What leans up from the page until you can read it, like a card of the road. */
  LEANS =
    '.box, .wait-card, .stand-card, .versus-two > div, .after-gate > div, .looks-one, .day-in, .town-in, .crowd, .meet-card, .onpaper-look, .fact, .qa > div, .about > section, .good, .warn, .quiz-card, .bg, .kept, .sheetpage > .two > *',
  /** What follows the color in, when a page opens behind a wipe. */
  FIRST = 'h1, header p.big, .look-words p, .askbox, header .btn, header .segment',
  EASE = 'cubic-bezier(.22,1,.36,1)';
/**
 * Things below the window arrive as you scroll to them. Each moves once, for less than a second.
 * Only what is just below the window waits hidden. What you have seen, or jump past, simply stands there. A page works the same without this.
 */
export function Arrive() {
  const path = usePathname();
  useEffect(() => {
    if (path === '/' || path === '/demo' || stillPlease() || !document.body.animate) return;
    const main = document.querySelector('#main');
    if (!main) return;
    if (stage.cut)
      [...main.querySelectorAll(FIRST)].slice(0, 9).forEach((e, i) =>
        e.animate([{ transform: `translateX(${-9 - i}vw)` }, { transform: 'none' }], {
          duration: 780,
          // The color takes this long before it uncovers the left side.
          delay: 160 + i * 50,
          easing: EASE,
          fill: 'backwards',
        }),
      );
    const known = new Set<Element>(),
      /** Waits on its first picture, below the window, until you get there. */
      ready = new Map<Element, Animation>(),
      near = new IntersectionObserver(
        (list) => {
          for (const { target: e, isIntersecting, boundingClientRect: at } of list) {
            // What has been seen, even for a moment, stays as it is. Taking it away again would look like a fault.
            if (at.top < innerHeight) near.unobserve(e);
            else if (isIntersecting) {
              near.unobserve(e);
              // A card lies back, its far side smaller. Leaning forward it would be wider than a phone.
              const move = e.matches(WIPED)
                ? e.animate(
                    [
                      { clipPath: 'inset(-20% 100% -30% 0)', transform: 'translateX(-28px)' },
                      { clipPath: 'inset(-20% -4% -30% 0)', transform: 'none' },
                    ],
                    { duration: 720, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'backwards' },
                  )
                : e.animate(
                    [
                      {
                        transform: 'perspective(1100px) translateY(56px) rotateX(24deg)',
                        transformOrigin: '50% 100%',
                      },
                      {
                        transform: 'perspective(1100px) translateY(0) rotateX(0)',
                        transformOrigin: '50% 100%',
                      },
                    ],
                    { duration: 760, easing: EASE, fill: 'backwards' },
                  );
              move.pause();
              ready.set(e, move);
              eyes.observe(e);
            }
          }
        },
        // Half a window further down.
        { rootMargin: '0px 0px 50% 0px' },
      ),
      eyes = new IntersectionObserver((list) => {
        let turn = 0;
        for (const { target: e, isIntersecting, boundingClientRect: at } of list) {
          const move = ready.get(e);
          if (!move || (!isIntersecting && at.top >= innerHeight)) continue;
          eyes.unobserve(e);
          ready.delete(e);
          // Whoever jumps into the middle of it, or past it, finds it there.
          if (at.top < innerHeight * 0.55) move.cancel();
          else {
            move.effect!.updateTiming({ delay: (e.matches(WIPED) ? 120 : 0) + Math.min(turn++, 5) * 70 });
            move.play();
          }
        }
      }),
      /** On paper everything is there. */
      all = () => {
        ready.forEach((move) => move.cancel());
        ready.clear();
      },
      look = () => {
        for (const e of main.querySelectorAll(`${WIPED}, ${LEANS}`)) {
          // The lights measure where their pile lies, so nothing around a pile may move. And a card moves as one piece.
          if (known.has(e) || e.closest('.fan, .glass, dialog') || e.querySelector('.pile')) continue;
          if (!e.matches(WIPED) && e.parentElement?.closest(LEANS)) continue;
          known.add(e);
          near.observe(e);
        }
      };
    look();
    addEventListener('beforeprint', all);
    // Answers come later than the page.
    let t = 0;
    const more = new MutationObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(look, 200);
    });
    more.observe(main, { childList: true, subtree: true });
    return () => {
      clearTimeout(t);
      more.disconnect();
      near.disconnect();
      eyes.disconnect();
      removeEventListener('beforeprint', all);
      all();
    };
  }, [path]);
  return null;
}
