'use client';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { cell } from './env';
export function useCell<T>(c: ReturnType<typeof cell<T>>): T {
  return useSyncExternalStore(c.on, c.get, () => c.first);
}
/** A box that scrolls sideways can be reached with the Tab key, but only while there is something to scroll. */
export function useScrollStop<T extends HTMLElement>() {
  const box = useRef<T>(null);
  useEffect(() => {
    const e = box.current;
    if (!e) return;
    const look = () => {
      if (e.scrollWidth > e.clientWidth + 1) e.tabIndex = 0;
      else e.removeAttribute('tabindex');
    };
    look();
    addEventListener('resize', look);
    return () => removeEventListener('resize', look);
  }, []);
  return box;
}
