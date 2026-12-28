'use client';
import { useEffect } from 'react';
import { REST, restCell } from '@/lib/page';
/** Notices when nobody has done anything for a while. */
export function Rest() {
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
  return null;
}
