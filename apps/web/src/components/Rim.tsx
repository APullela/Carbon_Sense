'use client';
import { useEffect } from 'react';
import { stillPlease } from '@/lib/env';
const ALL = '.btn,.bell,.thing,.smallmeter,.tabs button,.cmd button,.pills span,.nav-track,.segment,.choice',
  REACH = 220;
/** Turns the light on every button's rim toward the pointer. The colors are in globals.css. One listener does it for the whole page. */
export function Rim() {
  useEffect(() => {
    if (matchMedia('(pointer: coarse)').matches || stillPlease()) return;
    const was = new WeakMap<Element, number>();
    let raf = 0,
      x = 0,
      y = 0,
      list: HTMLElement[] = [],
      listed = 0;
    const step = () => {
      raf = 0;
      const now = performance.now();
      if (now - listed > 400) {
        listed = now;
        list = [...document.querySelectorAll<HTMLElement>(ALL)];
      }
      // Read every place first and write after that, so the browser lays the page out once.
      const at = list.map((e) => e.getBoundingClientRect());
      list.forEach((e, i) => {
        const r = at[i]!,
          dx = x - (r.left + r.width / 2),
          dy = y - (r.top + r.height / 2),
          far = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2)),
          near = r.width ? Math.max(0, 1 - far / REACH) : 0,
          old = was.get(e);
        if (!near) {
          if (old !== undefined) {
            was.delete(e);
            e.style.removeProperty('--near');
          }
          return;
        }
        // The short way round, so the light never spins past the top.
        const to = (Math.atan2(dx / Math.max(1, r.width), -dy / Math.max(1, r.height)) * 180) / Math.PI,
          from = old ?? -52,
          a = from + (((to - from + 540) % 360) - 180);
        was.set(e, a);
        e.style.setProperty('--a', `${a.toFixed(1)}deg`);
        e.style.setProperty('--near', near.toFixed(2));
      });
    };
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      raf ||= requestAnimationFrame(step);
    };
    addEventListener('pointermove', move, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
