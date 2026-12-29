'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PROJECTS } from '@/lib/lights/data';
import { groups, hasNames, view } from '@/lib/lights/shapes';
import { drawnCell, stage, type Scene } from '@/lib/lights/stage';
import { share } from '../RepeatFinder';
const FIRST = PROJECTS.reduce((a, x, i) => (x.repeats > PROJECTS[a]!.repeats ? i : a), 0),
  short = (repo: string) => repo.split('/').at(-1)!,
  /** About how wide a name is, counted in how high its letters are. */
  long = (name: string) =>
    [...name].reduce(
      (sum, x) => sum + (/[mwMW]/.test(x) ? 0.92 : /[A-Z]/.test(x) ? 0.72 : /[fijlrt.-]/.test(x) ? 0.42 : 0.61),
      0,
    );
type Spot = {
  project: number;
  x: number;
  y: number;
  r: number;
  w: number;
  h: number;
  up: number;
};
/** Every disc is a link with a ring and a name, so it looks like something you can press. The bar above says what the chosen one had. */
export function Names({ scene, lead }: { scene: Scene; lead?: ReactNode }) {
  const [at, set] = useState<number>(FIRST),
    [spots, setSpots] = useState<Spot[]>([]),
    box = useRef<HTMLElement>(null),
    touch = useRef(false),
    p = PROJECTS[at]!;
  useEffect(() => {
    const part = box.current!.closest('section')!,
      title = part.querySelector('h2')!;
    const size = () => {
      // The page is being left.
      if (!box.current) return;
      part.style.setProperty('--after', `${title.offsetTop + title.offsetHeight + 6}px`);
      const r = stage.road?.road,
        // On the road a section has less than the whole window.
        v = view(r?.w ?? innerWidth, r?.h ?? innerHeight, false, innerWidth < innerHeight * 0.95),
        g = groups(v),
        px = v.H / 2 / v.h,
        // The first two stand side by side, so their distance is the width of a place.
        w = (g[1]!.x - g[0]!.x) * px,
        // On paper the board has no room, and everything is in one row.
        below = g.find((q) => q.y < g[0]!.y),
        h = below ? (g[0]!.y - below.y) * px : w;
      setSpots(
        g.map((q) => ({
          project: q.project,
          x: v.W / 2 + q.x * px,
          y: v.H / 2 - q.y * px,
          r: Math.max(q.r * px + 5, 13),
          w,
          h,
          up: hasNames() ? 0.41 : 0.5,
        })),
      );
    };
    size();
    const drawn = drawnCell.on(size);
    addEventListener('resize', size);
    // A browser that translates the page changes the headline without a new window size.
    const longer = new ResizeObserver(() => {
      stage.forget?.(scene);
      size();
    });
    longer.observe(title);
    return () => {
      drawn();
      stage.stir = null;
      removeEventListener('resize', size);
      longer.disconnect();
    };
  }, [scene]);
  // The rings and names fly in with their lights, and leave with them.
  useEffect(() => {
    const el = box.current!,
      part = el.closest('section')!,
      now = spots.map(() => [0, 0, -1] as [number, number, number]);
    let rest = '',
      then = 0;
    const ride = {
      scene,
      top: () => part.offsetTop,
      go: (at: null | ((x: number, y: number, late: number) => [number, number, number, ...number[]])) => {
        const links = el.querySelectorAll('a');
        // By the clock, not by the picture, so a slow computer isn't left waiting.
        const t = performance.now(),
          near = 1 - Math.exp((then - t) / 33);
        then = t;
        let sum = '';
        spots.forEach((s, i) => {
          const to = at?.(s.x, s.y, (s.x / innerWidth + 0.15) / 1.3) ?? [0, 0, 0],
            q = now[i]!;
          for (let k = 0; k < 3; k++) q[k] = q[2] < 0 ? to[k]! : q[k]! + (to[k]! - q[k]!) * near;
          if (Math.abs(q[2] - to[2]!) < 0.004 && Math.abs(q[0] - to[0]!) + Math.abs(q[1] - to[1]!) < 0.4)
            now[i] = [to[0]!, to[1]!, to[2]!];
          // Not rounded: rounding hid the last step, and a name could stay a hair too small.
          sum += now[i]! + ' ';
        });
        if (sum === rest) return;
        rest = sum;
        now.forEach(([x, y, k], i) => {
          // `transform` is for the road, which lays every circle on itself.
          const is = links[i]!.style;
          is.translate = x || y ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : '';
          is.scale = k === 1 ? '' : k.toFixed(3);
        });
      },
    };
    stage.rides.add(ride);
    return () => void stage.rides.delete(ride);
  }, [spots, scene]);
  /** One stop for the Tab key, and arrow keys from disc to disc. */
  const step = (e: React.KeyboardEvent) => {
    const k = spots.findIndex((s) => s.project === at),
      cols = spots.filter((s) => s.y === spots[0]!.y).length,
      d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key],
      to = d ? spots[k + d] : undefined;
    if (!d) return;
    e.preventDefault();
    if (!to) return;
    set(to.project);
    box.current!.querySelector<HTMLElement>(`[data-p="${to.project}"]`)?.focus({ preventScroll: true });
  };
  const link = (s: Spot) => {
    const q = PROJECTS[s.project]!;
    return (
      <Link
        key={s.project}
        href={`/repeats?of=${q.repo}`}
        prefetch={false}
        data-p={s.project}
        data-on={s.project === at ? '' : undefined}
        tabIndex={s.project === at ? 0 : -1}
        aria-label={`${q.repo}, ${q.repeats} of ${q.checks} were repeats`}
        style={
          {
            left: s.x - s.w / 2,
            top: s.y - s.h * s.up,
            width: s.w,
            height: s.h,
            '--up': `${s.up * 100}%`,
          } as React.CSSProperties
        }
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return;
          set(s.project);
          const q = e.currentTarget.querySelector('i')!.getBoundingClientRect(),
            x = ((e.clientX - q.left) / q.width) * 2 - 1,
            y = 1 - ((e.clientY - q.top) / q.height) * 2,
            // Beside the disc, on its name, it swirls around the nearest place on it.
            far = Math.max(1, Math.hypot(x, y) / 0.72);
          stage.stir = { x: s.x, y: s.y, r: s.r - 5, at: [x / far, y / far] };
        }}
        onPointerLeave={() => (stage.stir = null)}
        onPointerDown={(e) => {
          touch.current = e.pointerType !== 'mouse';
        }}
        onFocus={() => set(s.project)}
        onClick={(e) => {
          // A finger can't point first. So a tap chooses, and the button above opens it.
          if (!touch.current || e.detail === 0) return;
          e.preventDefault();
          set(s.project);
        }}
      >
        <i aria-hidden="true" style={{ width: s.r * 2, height: s.r * 2, top: `calc(var(--up) - ${s.r}px)` }} />
        {/* A long name is a little smaller, so more of them can be read to their end. */}
        <span
          aria-hidden="true"
          translate="no"
          style={{ '--fits': `${((s.w - 8) / long(short(q.repo))).toFixed(1)}px` } as React.CSSProperties}
        >
          {short(q.repo)}
        </span>
      </Link>
    );
  };
  return (
    <>
      <nav ref={box} className="names" data-lean="" aria-label="The projects we read" onKeyDown={step}>
        {spots.map(link)}
        {/* Where the rows of names stand, so lights on their way go out before them. */}
        {[...new Set(hasNames() ? spots.map((s) => s.y) : [])].map((y) => {
          const row = spots.filter((s) => s.y === y),
            one = row[0]!;
          return (
            <i
              key={y}
              data-row=""
              aria-hidden="true"
              style={{
                left: one.x - one.w / 2,
                top: y + one.h * (1 - one.up) - 20,
                width: row.at(-1)!.x - one.x + one.w,
                height: 20,
              }}
            />
          );
        })}
      </nav>
      <div className="names-say">
        <Link href={`/repeats?of=${p.repo}`} prefetch={false} className="btn small" tabIndex={-1}>
          Open <bdi translate="no">{short(p.repo)}</bdi>
        </Link>
        {lead}
        <p data-calm="">
          {p.repeats ? (
            <>
              <b>
                {p.repeats} of {p.checks}
              </b>{' '}
              checks were repeats, {share(p.repeats, p.checks)}.
            </>
          ) : (
            <>
              <b>{p.checks} checks</b>, no repeats.
            </>
          )}{' '}
          <span>Press any circle to look inside.</span>
        </p>
      </div>
    </>
  );
}
