'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Spring, stillPlease } from '@/lib/env';
/** Two choices in one pill. The dark part stretches like rubber on its way across. */
export function Segment({ items, at, label }: { items: { name: string; href: string }[]; at: number; label: string }) {
  const el = useRef<HTMLElement>(null),
    bar = useRef<HTMLSpanElement>(null),
    go = useRef<(i: number, jump?: boolean) => void>(() => {}),
    router = useRouter();
  useEffect(() => {
    // Held on to, because one more frame can come after the page has let go of them.
    const nav = el.current!,
      dark = bar.current!,
      a = new Spring(0),
      b = new Spring(0);
    let raf = 0,
      last = 0;
    const draw = () => {
        dark.style.transform = `translateX(${a.x}px)`;
        dark.style.width = `${Math.max(0, b.x - a.x)}px`;
      },
      run = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        const p = a.step(dt),
          q = b.step(dt);
        draw();
        raf = p || q ? requestAnimationFrame(run) : 0;
      };
    go.current = (i, jump) => {
      const t = nav.querySelectorAll('a')[i];
      if (!t) return;
      const right = t.offsetLeft > a.to;
      a.to = t.offsetLeft;
      b.to = t.offsetLeft + t.offsetWidth;
      a.k = right ? 150 : 420;
      b.k = right ? 420 : 150;
      a.c = 2 * Math.sqrt(a.k);
      b.c = 2 * Math.sqrt(b.k);
      if (jump || stillPlease()) {
        a.x = a.to;
        b.x = b.to;
        draw();
        return;
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(run);
      }
    };
    const set = () => go.current(at, true);
    set();
    void document.fonts.ready.then(set);
    // Also when the browser translates the page and the words get longer.
    const wider = new ResizeObserver(() => {
      if (!raf) set();
    });
    nav.querySelectorAll('a').forEach((x) => wider.observe(x));
    return () => {
      cancelAnimationFrame(raf);
      wider.disconnect();
    };
  }, [at]);
  return (
    <nav ref={el} className="segment" aria-label={label}>
      <span ref={bar} className="segment-bar" aria-hidden="true" />
      {items.map((x, i) => (
        <a
          key={x.href}
          href={x.href}
          aria-current={i === at ? 'page' : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            go.current(i);
            setTimeout(() => router.push(x.href), stillPlease() || i === at ? 0 : 230);
          }}
        >
          {x.name}
        </a>
      ))}
    </nav>
  );
}
