'use client';
import { useEffect, useState } from 'react';
import { gone } from '@/lib/gone';

/** What you see when a page breaks. If it only asked for a part that an update took away, it opens again by itself, once. */
export default function Broken({ error }: { error: Error }) {
  const [tried, setTried] = useState(!gone(error));
  useEffect(() => {
    if (!gone(error)) return;
    try {
      const key = `cs-again:${location.pathname}`,
        last = Number(sessionStorage.getItem(key));
      if (Date.now() - last > 60_000) {
        sessionStorage.setItem(key, String(Date.now()));
        location.reload();
        return;
      }
    } catch {
      /* Without a place to remember it, reloading by itself could go on forever. */
    }
    setTried(true);
  }, [error]);
  return (
    <main id="main" className="sky lost" data-lights="" data-sky="dark">
      {tried && (
        <div>
          <h1>This page didn’t load the way it should.</h1>
          <p className="big">Check your internet and reload it.</p>
          <p>
            <button className="btn" onClick={() => location.reload()}>
              Reload the page
            </button>
          </p>
          <p>
            {/* A plain link on purpose: it fetches everything new. */}
            <a href="/" data-whole="">
              Back to the start
            </a>
          </p>
        </div>
      )}
    </main>
  );
}
