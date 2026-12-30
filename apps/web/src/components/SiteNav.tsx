'use client';
import Link from 'next/link';
import { GONE } from '@/lib/gone';
import { usePathname, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { store } from '@/lib/env';
import { setSound, soundCell } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { stopCell } from '@/lib/page';
import { pageOf, visit, wipe } from '@/lib/wipe';
/** An update took the box away. Pressing again wouldn't bring it back, so it says what does. */
function Lost({ onClose }: { onGo: (to: string) => void; onClose: () => void }) {
  return (
    <dialog className="sheet find" ref={(e) => void (e && !e.open && e.showModal())} onClose={onClose}>
      <p role="status">{GONE}</p>
      <button type="button" className="btn" onClick={() => location.reload()}>
        Reload the page
      </button>
    </dialog>
  );
}
const Find = dynamic(
  () =>
    import('./Find').then(
      (m) => m.Find,
      () => Lost,
    ),
  { ssr: false },
);
/** `wide`: how wide the word is in our letters, in `em`. It holds the place until the letters are there, so nothing jumps. A test measures them. */
const ITEMS = [
  { label: 'Problem', stop: 'reveal', href: '/#reveal', wide: 4 },
  { label: 'Repeats', stop: 'gate', href: '/repeats', wide: 3.96 },
  { label: 'Clean hours', stop: 'clean', href: '/clean-hours', wide: 5.71 },
  { label: 'Proof', stop: 'proof', href: '/#proof', wide: 2.63 },
  { label: 'Give back', stop: 'give', href: '/#give', wide: 4.76 },
];
const place = (wide: number) => ({ '--wide': `${wide}em` }) as CSSProperties;
/** Every part of the first page belongs to a word, so the mark has a place to be. At the very top there is none. */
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
/** `word`: with its name beside it, in the menu of a phone. */
export function Bell({ word }: { word?: boolean }) {
  const on = useCell(soundCell);
  return (
    <button
      type="button"
      className="bell"
      aria-pressed={word ? undefined : on}
      aria-label={word ? undefined : 'Sound'}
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
      {word && <span>{on ? 'Sound on' : 'Sound off'}</span>}
    </button>
  );
}
/** `word`: with its name beside it, in the menu of a phone. */
function Finder({ word, onOpen }: { word?: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="bell"
      aria-label={word ? undefined : 'Find anything'}
      title="Find anything (press /)"
      onClick={onOpen}
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="12.500" cy="12.500" r="7.500" />
        <path d="M18.500 18.500 24 24" />
      </svg>
      {word && <span>Find</span>}
    </button>
  );
}
/**
 * A dock that floats near the top of every page, with space on every side. It stays while you scroll. No word comes near it, because everything
 * goes out before (`Veil.tsx`). A small pill behind the word says where you are, and glides there. The pill is two
 * windows inside each other: one keeps the left end, one keeps the right end. Only transforms move, so it never stutters. It answers the pointer
 * once the pointer has rested on a word, so crossing the menu doesn't make it jump about.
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
      const was = el.dataset.mark === 'on';
      el.dataset.mark = i < 0 ? '' : 'on';
      if (i < 0) return;
      // Whole pixels aren't exact enough: a word can end at two thirds of one.
      const all = el.getBoundingClientRect(),
        n = el.querySelectorAll('.nav-face > li')[i]!.getBoundingClientRect(),
        x = n.left - all.left,
        y = n.right - all.left;
      if (x === l && y === r) return;
      // The end that leads is quicker, so the mark stretches the way it's going.
      el.dataset.way = jump || !was ? 'jump' : x + y > l + r ? 'right' : 'left';
      l = x;
      r = y;
      el.style.setProperty('--l', `${x}px`);
      el.style.setProperty('--r', `${y - all.width}px`);
    };
    // The empty outlines fill with their words one after another.
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(el);
    // Safari sometimes says that all letters are there before it has asked for any, so this asks for them.
    const letters = document.fonts.load(`${fontWeight} ${fontSize} ${fontFamily}`).catch(() => []);
    void letters
      .then(() => document.fonts.ready)
      .then(() => {
        if (off) return;
        ready.current = true;
        go.current(rest.current, true);
        el.dataset.bones = 'fill';
        el.closest<HTMLElement>('.nav')!.dataset.bones = 'fill';
      });
    const re = () => {
      if (ready.current) go.current(rest.current, true);
    };
    addEventListener('resize', re);
    // The letters can arrive after the first measuring, and then every word sits a little further along.
    const wider = new ResizeObserver(re);
    el.querySelectorAll('.nav-face > li').forEach((li) => wider.observe(li));
    if (store.get('cs-sound')) {
      // The bell answers for itself. Turning the sound on just before its own click would turn it off again.
      const f = (e: PointerEvent) => {
        if (!(e.target as Element).closest?.('.bell:not(.menu-btn)')) setSound(true);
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
  const router = useRouter(),
    came = useRef<() => void>(() => {});
  useEffect(() => {
    menu.current?.close();
    came.current();
  }, [path]);
  // To another page. The color stays until that page is there, but never for long.
  const leave = useCallback(
    (to: string, name = pageOf(to)) =>
      void wipe(
        '#33444c',
        () => {
          const there = new Promise<void>((f) => {
            came.current = f;
            setTimeout(f, 1500);
          });
          router.push(to);
          return there;
        },
        name,
      ),
    [router],
  );
  const follow = useCallback(
    (e: React.MouseEvent, id: string) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
      if (location.pathname === '/' && document.getElementById(id)) {
        e.preventDefault();
        menu.current?.close();
        visit(id, e.currentTarget.textContent);
        return;
      }
      const to = e.currentTarget.getAttribute('href')!;
      if (to === location.pathname) return;
      e.preventDefault();
      menu.current?.close();
      leave(to, e.currentTarget.classList.contains('btn') ? undefined : e.currentTarget.textContent);
    },
    [leave],
  );
  // The other links go the same way, on every page but the talk. A project's name and the names under the box answer for themselves.
  useEffect(() => {
    if (path === '/demo') return;
    const f = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>(':is(main, .foot) a[href^="/"], a.meet-sign');
      if (!a || a.closest('.names, .names-say, .askbox, [data-whole]') || a.target || a.hasAttribute('download'))
        return;
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.pathname === location.pathname) return;
      e.preventDefault();
      leave(a.getAttribute('href')!);
    };
    document.addEventListener('click', f, true);
    return () => document.removeEventListener('click', f, true);
  }, [path, leave]);
  // Firefox leaves what the Tab key reaches under the dock when it is inside the window. The first page has a road and does this itself.
  useEffect(() => {
    if (path === '/') return;
    const f = (e: FocusEvent) => {
      const el = e.target as Element;
      if (el.closest('header, dialog') || !el.matches(':focus-visible')) return;
      requestAnimationFrame(() => {
        const top = el.getBoundingClientRect().top,
          bar = document.querySelector('.nav')!.getBoundingClientRect().bottom;
        if (top >= 0 && top < bar && document.activeElement === el) scrollBy({ top: top - bar - 24 });
      });
    };
    addEventListener('focusin', f);
    return () => removeEventListener('focusin', f);
  }, [path]);
  // One box that finds everything: the button, the key / or Command and K.
  const [finds, setFinds] = useState(false),
    seek = useCallback(() => {
      menu.current?.close();
      setFinds(true);
    }, []),
    goTo = useCallback(
      (to: string) => {
        const url = new URL(to, location.href);
        if (url.pathname !== location.pathname) return leave(to);
        if (url.search) {
          // Already on the page that answers. It listens to the address.
          history.pushState(null, '', to);
          dispatchEvent(new PopStateEvent('popstate'));
        }
        const part = url.hash && document.getElementById(url.hash.slice(1));
        if (part) part.scrollIntoView();
        else scrollTo({ top: 0, behavior: 'instant' });
      },
      [leave],
    );
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const k = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k',
        slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey;
      if ((!k && !slash) || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (slash && (e.target as Element).closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      seek();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [seek]);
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
  const jumps = (i: (typeof ITEMS)[number]) => i.href.startsWith('/#');
  return (
    <header className="nav" data-bones="">
      <a href="#main" className="btn small skip">
        Skip the menu
      </a>
      <Link
        href="/"
        className="brand"
        translate="no"
        prefetch={false}
        style={place(6.25)}
        onClick={(e) => follow(e, 'start')}
      >
        <img src="/logo-badge-small.webp" alt="" width={34} height={34} />
        <span>CarbonSense</span>
      </Link>
      <div ref={track} className="nav-track" data-bones="" onPointerLeave={() => soon(null, 140)}>
        <ul className="nav-face">
          {ITEMS.map((i, n) => (
            <li key={i.label} style={place(i.wide)}>
              <Link
                href={i.href}
                prefetch={false}
                aria-current={at === n ? 'true' : undefined}
                {...on(n)}
                onClick={(e) => follow(e, i.stop)}
              >
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="nav-mark" aria-hidden="true">
          <div>
            <i />
          </div>
        </div>
      </div>
      <div className="nav-right">
        <Bell />
        <Finder onOpen={seek} />
        <span className="cta">
          <Link href="/repeats" prefetch={false} className="btn" onClick={(e) => follow(e, '')}>
            <span>Find repeats</span>
          </Link>
        </span>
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
        <div className="menu-top">
          <Bell word />
          <Finder word onOpen={seek} />
          <button type="button" className="btn small x" {...asks('close')} onClick={() => menu.current?.close()}>
            Close
          </button>
        </div>
        <ul>
          <li>
            <Link href="/" onClick={(e) => follow(e, 'start')}>
              Start
            </Link>
          </li>
          {ITEMS.map((i) => (
            <li key={i.label}>
              <Link href={i.href} onClick={(e) => follow(e, jumps(i) ? i.stop : '')}>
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
              <Link href={b!} onClick={(e) => follow(e, '')}>
                {a}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/repeats" prefetch={false} className="btn" onClick={(e) => follow(e, '')}>
          Find repeats
        </Link>
      </dialog>
      {finds && <Find onGo={goTo} onClose={() => setFinds(false)} />}
    </header>
  );
}
