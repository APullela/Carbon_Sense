'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { moved, store } from '@/lib/env';
import { setSound, soundCell } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { rideDo, stopCell } from '@/ride/state';
import { Magnet } from './Magnet';
const ITEMS = [
  { label: 'Problem', stop: 'now', href: '/#now' },
  { label: 'Repeats', stop: 'wasted', href: '/repeats' },
  { label: 'Clean hours', stop: 'clean', href: '/clean-hours' },
  { label: 'Proved', stop: 'proof', href: '/#proof' },
  { label: 'Give back', stop: 'give', href: '/#give' },
];
/** Every stop belongs to a word, so on the ride the pill always has a place to be. */
const WHERE: Record<string, number> = { start: 0, now: 1, wasted: 2, clean: 3, home: 3, proof: 4, made: 4, give: 5 },
  PAGES: Record<string, number> = { '/': 0, '/repeats': 2, '/scan': 2, '/clean-hours': 3, '/home': 3 };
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
/**
 * An outline with one solid pill. The pill is two windows inside each other: one keeps the left end, one keeps the right end, and the white
 * words behind them stand still. Only transforms move, so the graphics card does it alone and busy 3D can't make it stutter.
 * It answers the pointer once the pointer has rested on a word, so crossing the menu doesn't make it jump about.
 */
export function SiteNav() {
  const path = usePathname(),
    home = path === '/',
    stop = useCell(stopCell),
    track = useRef<HTMLDivElement>(null),
    menu = useRef<HTMLDialogElement>(null),
    go = useRef<(i: number, jump?: boolean) => void>(() => {}),
    ready = useRef(false),
    wait = useRef(0);
  const at = home ? (WHERE[stop] ?? 0) : (PAGES[path] ?? -1),
    rest = useRef(at);
  useEffect(() => {
    rest.current = at;
  }, [at]);
  useEffect(() => {
    const el = track.current!;
    let l = -1,
      r = -1,
      off = false;
    go.current = (i, jump) => {
      if (!el.offsetWidth) return;
      const was = el.dataset.pill === 'on';
      el.dataset.pill = i < 0 ? '' : 'on';
      if (i < 0) return;
      const n = el.querySelectorAll<HTMLElement>(':scope > .nav-face > li')[i]!,
        x = n.offsetLeft,
        y = x + n.offsetWidth;
      if (x === l && y === r) return;
      // The end that leads is quicker, so the pill stretches the way it's going.
      el.dataset.way = jump || !was ? 'jump' : x + y > l + r ? 'right' : 'left';
      l = x;
      r = y;
      el.style.setProperty('--l', `${x}px`);
      el.style.setProperty('--r', `${y - el.clientWidth}px`);
    };
    // The empty outlines fill with their words one after another. That runs in CSS, so the 3D that is being built can't make it stutter.
    void document.fonts.ready.then(() => {
      if (off) return;
      ready.current = true;
      go.current(rest.current, true);
      el.dataset.bones = 'fill';
    });
    const re = () => {
      if (ready.current) go.current(rest.current, true);
    };
    addEventListener('resize', re);
    // The letters can arrive after the first measuring, and then every word sits a little further along.
    const wider = new ResizeObserver(re);
    el.querySelectorAll(':scope > .nav-face > li').forEach((li) => wider.observe(li));
    if (store.get('cs-sound')) {
      // The bell answers for itself. Turning the sound on just before its own click would turn it off again.
      const f = (e: PointerEvent) => {
        if (!(e.target as Element).closest?.('.bell[aria-pressed]')) setSound(true);
      };
      addEventListener('pointerdown', f, { once: true });
    }
    return () => {
      off = true;
      removeEventListener('resize', re);
      wider.disconnect();
    };
  }, []);
  useEffect(() => {
    clearTimeout(wait.current);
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
  const soon = (i: number | null, ms: number) => {
      clearTimeout(wait.current);
      wait.current = window.setTimeout(() => {
        if (ready.current) go.current(i ?? rest.current);
      }, ms);
    },
    on = (i: number) => ({
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse') soon(i, 70);
      },
      onFocus: (e: React.FocusEvent) => {
        if (e.currentTarget.matches(':focus-visible')) soon(i, 0);
      },
      onBlur: () => soon(null, 60),
    });
  const hrefOf = (i: (typeof ITEMS)[number]) => i.href,
    jumps = (i: (typeof ITEMS)[number]) => i.href.startsWith('/#');
  return (
    <header className="nav">
      <div ref={track} className="nav-track" data-bones="" onPointerLeave={() => soon(null, 140)}>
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
                  if (jumps(i) || home) follow(e, i.stop);
                }}
              >
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="nav-pill" aria-hidden="true">
          <div>
            <div>
              <ul className="nav-face">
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
          </div>
        </div>
      </div>
      {!home && (
        <Link href="/" className="brand" prefetch={false}>
          CarbonSense
        </Link>
      )}
      <div className="nav-right">
        <Bell />
        <Magnet href="/repeats" className="cta">
          Find repeats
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
            ['Scan code', '/scan'],
            ['At home', '/home'],
            ['Learn', '/learn'],
            ['How we know', '/how-we-know'],
            ['Demo', '/demo'],
          ].map(([a, b]) => (
            <li key={b} className="menu-small">
              <Link href={b!}>{a}</Link>
            </li>
          ))}
        </ul>
        <Link href="/repeats" className="btn">
          Find repeats
        </Link>
      </dialog>
    </header>
  );
}
