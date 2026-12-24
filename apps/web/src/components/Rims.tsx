'use client';
import { useEffect } from 'react';
import { stillPlease } from '@/lib/env';
const BUTTONS = '.btn, .go, .explore-btn, .bell, .brand';
/** Turns the rim of every button in the window towards the mouse. A finger can't point, so a tap sends the light around once. */
export function Rims() {
  useEffect(() => {
    if (stillPlease()) return;
    const at = new WeakMap<Element, number>();
    let raf = 0,
      x = 0,
      y = 0;
    const turn = () => {
        raf = 0;
        for (const el of document.querySelectorAll<HTMLElement>(BUTTONS)) {
          const q = el.getBoundingClientRect();
          if (!q.width || q.bottom < 0 || q.top > innerHeight) continue;
          const want = (Math.atan2(x - q.left - q.width / 2, q.top + q.height / 2 - y) * 180) / Math.PI,
            was = at.get(el) ?? -45,
            // The short way round, also past the top.
            to = was + ((((want - was) % 360) + 540) % 360) - 180;
          if (Math.abs(to - was) < 1) continue;
          at.set(el, to);
          el.style.setProperty('--a', `${to.toFixed(1)}deg`);
        }
      },
      move = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        x = e.clientX;
        y = e.clientY;
        raf ||= requestAnimationFrame(turn);
      },
      tap = (e: PointerEvent) => {
        const el = e.pointerType === 'touch' && (e.target as Element).closest?.<HTMLElement>(BUTTONS);
        if (!el) return;
        el.animate([{ '--a': '-45deg' }, { '--a': '315deg' }] as Keyframe[], {
          duration: 750,
          easing: 'cubic-bezier(.3,.6,.2,1)',
        });
      };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', tap, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', tap);
    };
  }, []);
  return null;
}
