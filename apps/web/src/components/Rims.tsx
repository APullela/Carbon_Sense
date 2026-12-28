'use client';
import { useEffect } from 'react';
import { stillPlease } from '@/lib/env';
import { REST, restCell } from '@/lib/page';
const BUTTONS = '.btn, .go, .explore-btn, .bell, .brand';
/** Turns the rim of every button in the window towards the mouse. A finger can't point, so a tap sends the light around once. */
export function Rims() {
  // The colors of the main buttons stand still when nobody has done anything for a while, like the lights.
  useEffect(() => {
    let touched = performance.now(),
      t = 0;
    const EVENTS = ['pointermove', 'pointerdown', 'keydown', 'scroll'] as const,
      // The clock of the pictures, as the lights use it.
      look = () => {
        if (Number(document.timeline.currentTime) - touched < REST) return;
        clearInterval(t);
        t = 0;
        restCell.set(true);
      },
      here = () => {
        touched = performance.now();
        restCell.set(false);
        t ||= window.setInterval(look, 1000);
      };
    here();
    for (const e of EVENTS) addEventListener(e, here, { passive: true });
    return () => {
      clearInterval(t);
      for (const e of EVENTS) removeEventListener(e, here);
    };
  }, []);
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
