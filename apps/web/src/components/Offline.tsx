'use client';
import { useEffect } from 'react';

/** Keeps the pages you've opened, so they still open without internet. */
export function Offline() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV === 'production')
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* the site works without it */
      });
    // While building the site, an old saved copy would hide new changes.
    else void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => void r.unregister()));
  }, []);
  return null;
}
