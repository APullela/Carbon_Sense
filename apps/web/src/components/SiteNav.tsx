'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { store } from '@/lib/env';
import { setSound, soundCell } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { stopCell } from '@/lib/page';
import { Magnet } from './Magnet';
const ITEMS = [
  { label: 'Problem', stop: 'reveal', href: '/#reveal' },
  { label: 'Repeats', stop: 'gate', href: '/repeats' },
  { label: 'Clean hours', stop: 'clean', href: '/clean-hours' },
  { label: 'Proof', stop: 'proof', href: '/#proof' },
  { label: 'Give back', stop: 'give', href: '/#give' },
];
/** Every part of the first page belongs to a word, so the pill has a place to be. At the very top there is none. */
const WHERE: Record<string, number> = {
    projects: 0,
    reveal: 0,
    gate: 1,
    reads: 1,
    clean: 2,
    proof: 3,
    give: 4,
    yours: 4,
  },
  PAGES: Record<string, number> = { '/repeats': 1, '/scan': 1, '/clean-hours': 2, '/home': 2 };
/** The browser itself opens and closes the menu, so on a slow phone it works before our code is there. Older ones wait for `onClick`. */
const asks = (command: 'show-modal' | 'close') => ({ command, commandfor: 'menu' });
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
 * words behind them stand still. Only transforms move, so it never stutters.
 * It answers the pointer once the pointer has rested on a word, so crossing the menu doesn't make it jump about.
 */
export function SiteNav() {
  const path = usePathname(),
    home = path === '/',
    stop = useCell(stopCell),
    track = useRef<HTMLDivElement>(null),
    menu = useRef<HTMLDialogElement>(null),
    head = useRef<HTMLElement>(null),
    go = useRef<(i: number, jump?: boolean) => void>(() => {}),
    ready = useRef(false),
    wait = useRef(0);
  const at = home ? (WHERE[stop] ?? -1) : (PAGES[path] ?? -1),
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
    // The empty outlines fill with their words one after another.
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
  }, [path]);
  // On the way down the menu gets out of the way, and one step back up brings it back.
  useEffect(() => {
    let y = scrollY,
      small = false;
    const see = () => {
      const d = scrollY - y;
      if (Math.abs(d) < 8) return;
      y = scrollY;
      // At the very end of a page there's nothing left to read, only somewhere else to go. So there a phone shows its button again.
      head.current!.toggleAttribute('data-end', y + innerHeight > document.documentElement.scrollHeight - 80);
      const now = d > 0 && y > 120;
      if (now !== small) head.current!.toggleAttribute('data-small', (small = now));
    };
    addEventListener('scroll', see, { passive: true });
    return () => removeEventListener('scroll', see);
  }, []);
  const follow = useCallback((e: React.MouseEvent, id: string) => {
    const to = location.pathname === '/' && !e.metaKey && !e.ctrlKey && document.getElementById(id);
    if (!to) return;
    e.preventDefault();
    menu.current?.close();
    const now = id === 'start' ? '/' : `/#${id}`;
    // Before the jump, so the browser keeps the place you leave, and its Back button takes you there.
    if (location.pathname + location.hash !== now) history.pushState(null, '', now);
    to.scrollIntoView();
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
    <header ref={head} className="nav">
      <a href="#main" className="btn small skip">
        Skip the menu
      </a>
      <Link href="/" className="brand" translate="no" prefetch={false} onClick={(e) => follow(e, 'start')}>
        CarbonSense
      </Link>
      <div ref={track} className="nav-track" data-bones="" onPointerLeave={() => soon(null, 140)}>
        <ul className="nav-face">
          {ITEMS.map((i, n) => (
            <li key={i.label}>
              <Link
                href={hrefOf(i)}
                prefetch={false}
                aria-current={at === n ? 'true' : undefined}
                {...on(n)}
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
      <div className="nav-right">
        <Bell />
        <Magnet href="/repeats" className="cta">
          Find repeats
        </Magnet>
        <button
          type="button"
          className="bell menu-btn"
          aria-label="Menu"
          {...asks('show-modal')}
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
      <dialog ref={menu} id="menu" className="menu" aria-label="Menu">
        <button type="button" className="btn small x" {...asks('close')} onClick={() => menu.current?.close()}>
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
