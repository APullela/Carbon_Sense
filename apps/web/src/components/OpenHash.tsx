'use client';
import { useEffect } from 'react';
/** A link to a folded answer opens it. */
export function OpenHash() {
  useEffect(() => {
    const open = () => {
      const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (!(el instanceof HTMLDetailsElement)) return;
      el.open = true;
      el.scrollIntoView();
    };
    open();
    addEventListener('hashchange', open);
    return () => removeEventListener('hashchange', open);
  }, []);
  return null;
}
