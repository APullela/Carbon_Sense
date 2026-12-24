'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { clamp, lerp, moved, Spring, stillPlease, store } from '@/lib/env';
import { setSound, soundCell } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { rideDo, stopCell } from '@/ride/state';
import { Magnet } from './Magnet';
const ITEMS = [
  { label: 'Right now', stop: 'now', href: '/#now' },
  { label: 'Scan', stop: 'wasted', href: '/scan' },
  { label: 'Clean hours', stop: 'clean', href: '/clean-hours' },
  { label: 'At home', stop: 'home', href: '/home' },
  { label: 'Give back', stop: 'give', href: '/#give' },
];
const WHERE: Record<string, number> = { start: 0, now: 1, wasted: 2, clean: 3, home: 4, proof: -1, made: -1, give: 5 };
export function Bell() {
  const on = useCell(soundCell);
  return (
    <button
      type="button"
      className="bell"
      aria-pressed={on}
      aria-label="Sound"
      title={on ? 'Sound is on' : 'Sound is off'}
      onClick={() => setSound(!on)}
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M5 20h18c-2-2-2.5-4-2.5-8a6.500 6.500 0 0 0-13 0c0 4-.5 6-2.500 8Z" />
        <path d="M12 24h4" />
        {!on && <path d="M4 3l20 22" />}
      </svg>
    </button>
  );
}
/** An outline with one solid pill. The pill's two ends sit on their own springs, so it stretches the way it is going. */
export function SiteNav() {
  const path = usePathname(),
    home = path === '/',
    stop = useCell(stopCell),
    track = useRef<HTMLDivElement>(null),
    pill = useRef<HTMLSpanElement>(null),
    copy = useRef<HTMLUListElement>(null),
    menu = useRef<HTMLDialogElement>(null),
    go = useRef<(i: number, jump?: boolean) => void>(() => {}),
    ready = useRef(false);
  const at = home ? (WHERE[stop] ?? 0) : ITEMS.findIndex((i) => i.href === path) + 1 || -1,
    rest = useRef(at);
  useEffect(() => {
    rest.current = at;
  }, [at]);
  useEffect(() => {
    const el = track.current!,
      a = new Spring(0),
      b = new Spring(0);
    let raf = 0,
      last = 0,
      off = false;
    const span = (i: number) => {
      const n = el.querySelectorAll<HTMLElement>(':scope > .nav-face:not(.nav-copy) > li')[i]!;
      return [n.offsetLeft, n.offsetLeft + n.offsetWidth] as const;
    };
    const draw = () => {
      const w = el.clientWidth;
      pill.current!.style.transform = `translateX(${a.x.toFixed(1)}px)`;
      pill.current!.style.width = `${Math.max(0, b.x - a.x).toFixed(1)}px`;
      copy.current!.style.clipPath = `inset(6px ${(w - b.x).toFixed(1)}px 6px ${a.x.toFixed(1)}px round 99px)`;
    };
    const run = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const p = a.step(dt),
        q = b.step(dt);
      draw();
      raf = p || q ? requestAnimationFrame(run) : 0;
    };
    go.current = (i, jump) => {
      if (!el.offsetWidth) return;
      const none = i < 0,
        was = pill.current!.style.opacity === '0';
      pill.current!.style.opacity = copy.current!.style.opacity = none ? '0' : '1';
      if (none) return;
      if (was) jump = true;
      const [l, r] = span(i),
        right = l + r > a.to + b.to;
      a.to = l;
      b.to = r;
      a.k = right ? 190 : 380;
      b.k = right ? 380 : 190;
      a.c = 2 * 0.86 * Math.sqrt(a.k);
      b.c = 2 * 0.86 * Math.sqrt(b.k);
      if (jump || stillPlease()) {
        a.x = l;
        b.x = r;
        a.v = b.v = 0;
        draw();
        return;
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(run);
      }
    };
    const done = () => {
      el.removeAttribute('data-bones');
      ready.current = true;
      go.current(rest.current);
    };
    void document.fonts.ready.then(() => {
      if (off || !el.offsetWidth || stillPlease()) {
        el.removeAttribute('data-bones');
        ready.current = true;
        go.current(rest.current, true);
        return;
      }
      const lis = [...el.querySelectorAll<HTMLElement>(':scope > .nav-face:not(.nav-copy) > li')],
        end = el.clientWidth,
        t0 = performance.now();
      const sweep = (now: number) => {
        if (off) return;
        const k = clamp((now - t0) / 800),
          e = k * k * (3 - 2 * k),
          x = lerp(-60, end - 70, e);
        a.x = a.to = Math.max(4, x);
        b.x = b.to = Math.min(end - 4, x + 90 + Math.sin(Math.PI * k) * 60);
        draw();
        lis.forEach((li) => {
          if (b.x > li.offsetLeft + li.offsetWidth * 0.6) li.dataset.in = '';
        });
        if (k < 1) requestAnimationFrame(sweep);
        else done();
      };
      requestAnimationFrame(sweep);
    });
    const re = () => {
      if (ready.current) go.current(rest.current, true);
    };
    addEventListener('resize', re);
    // The letters can arrive after the first measuring, and then every word sits a little further along.
    const wider = new ResizeObserver(re);
    el.querySelectorAll(':scope > .nav-face:not(.nav-copy) > li').forEach((li) => wider.observe(li));
    if (store.get('cs-sound')) {
      const f = () => {
        setSound(true);
      };
      addEventListener('pointerdown', f, { once: true });
    }
    return () => {
      off = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', re);
      wider.disconnect();
    };
  }, []);
  useEffect(() => {
    if (ready.current) go.current(at);
  }, [at]);
  useEffect(() => {
    menu.current?.close();
    const t = setTimeout(() => {
      moved.back = false;
    }, 200);
    return () => clearTimeout(t);
  }, [path]);
  useEffect(() => {
    const f = () => {
      moved.back = true;
    };
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);
  const follow = useCallback((e: React.MouseEvent, id: string) => {
    if (location.pathname !== '/' || !rideDo.go || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    menu.current?.close();
    rideDo.go(id);
    history.replaceState(null, '', id === 'start' ? '/' : `#${id}`);
  }, []);
  const on = (i: number) => ({
    onPointerEnter: () => ready.current && go.current(i),
    onPointerLeave: () => ready.current && go.current(rest.current),
    onFocus: () => ready.current && go.current(i),
    onBlur: () => ready.current && go.current(rest.current),
  });
  const hrefOf = (i: (typeof ITEMS)[number]) => i.href,
    jumps = (i: (typeof ITEMS)[number]) => i.href.startsWith('/#');
  return (
    <header className="nav">
      <div ref={track} className="nav-track" data-bones="">
        <ul className="nav-face">
          <li>
            <Link href="/" className="home" prefetch={false} {...on(0)} onClick={(e) => follow(e, 'start')}>
              CarbonSense
            </Link>
          </li>
          {ITEMS.map((i, n) => (
            <li key={i.label}>
              <Link
                href={hrefOf(i)}
                prefetch={false}
                aria-current={at === n + 1 ? 'true' : undefined}
                {...on(n + 1)}
                onClick={(e) => {
                  if (jumps(i) || (home && i.stop !== 'wasted')) follow(e, i.stop);
                }}
              >
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <span ref={pill} className="nav-pill" aria-hidden="true" style={{ width: 0 }} />
        <ul ref={copy} className="nav-face nav-copy" aria-hidden="true">
          <li>
            <span className="it home">CarbonSense</span>
          </li>
          {ITEMS.map((i) => (
            <li key={i.label}>
              <span className="it">{i.label}</span>
            </li>
          ))}
        </ul>
      </div>
      {!home && (
        <Link href="/" className="brand" prefetch={false}>
          CarbonSense
        </Link>
      )}
      <div className="nav-right">
        <Bell />
        <Magnet href="/scan" className="cta">
          Scan my code
        </Magnet>
        <button
          type="button"
          className="bell menu-btn"
          aria-label="Menu"
          onClick={(e) => {
            e.currentTarget.focus();
            menu.current?.showModal();
          }}
        >
          <svg
            width="26"
            height="20"
            viewBox="0 0 26 20"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 3h20M3 10h20M3 17h20" />
          </svg>
        </button>
      </div>
      <dialog ref={menu} className="menu" aria-label="Menu">
        <button type="button" className="btn small x" onClick={() => menu.current?.close()}>
          Close
        </button>
        <ul>
          <li>
            <Link href="/" onClick={(e) => follow(e, 'start')}>
              Start
            </Link>
          </li>
          {ITEMS.map((i) => (
            <li key={i.label}>
              <Link
                href={i.href}
                onClick={(e) => {
                  if (jumps(i)) follow(e, i.stop);
                }}
              >
                {i.label}
              </Link>
            </li>
          ))}
          {[
            ['Learn', '/learn'],
            ['How we know', '/how-we-know'],
            ['Demo', '/demo'],
          ].map(([a, b]) => (
            <li key={b} className="menu-small">
              <Link href={b!}>{a}</Link>
            </li>
          ))}
        </ul>
        <Link href="/scan" className="btn">
          Scan my code
        </Link>
      </dialog>
    </header>
  );
}
