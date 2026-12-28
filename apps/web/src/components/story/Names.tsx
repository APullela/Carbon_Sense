'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '@/lib/lights/data';
import { groups, hasNames, ORDER, view } from '@/lib/lights/shapes';
import { LOW } from '@/lib/lights/bend';
import { drawnCell, stage, type Scene } from '@/lib/lights/stage';
import { stillPlease } from '@/lib/env';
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
  row: number;
  /** How large the letters of the names are. */ letter?: number;
};
const MOST = Math.max(...PROJECTS.map((p) => p.checks));
/** On the long page: rows of circles, each row one strip that lies at the page's angle. `tall`: how much room there is for all of them. */
function rows(wide: number, tall: number, letter: number): Spot[] {
  const cols = wide < 1100 && innerHeight > wide ? 6 : 9,
    lines = Math.ceil(PROJECTS.length / cols),
    w = wide / cols,
    h = tall / lines,
    names = hasNames(),
    big = Math.min(w * 0.44, h * (names ? 0.33 : 0.44));
  return ORDER.map((project, k) => ({
    project,
    row: Math.floor(k / cols),
    x: ((k % cols) + 0.5) * w,
    y: 0,
    r: Math.max(12, big * Math.sqrt(Math.max(0.07, PROJECTS[project]!.checks / MOST))),
    w,
    h,
    up: names ? 0.42 : 0.5,
    // On a tablet held upright the names are a bit smaller than other small words, as in ride.css.
    letter: letter * (cols === 6 ? 0.86 : 1),
  }));
}
/** Every disc is a link with a ring and a name, so it looks like something you can press. The bar above says what the chosen one had. */
export function Names({ scene }: { scene: Scene }) {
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
      // On the long page the lights ask the circles where they are. On a flat one it's the other way round.
      if (!part.closest('.deck') && !stillPlease() && drawnCell.get() !== 'still')
        return setSpots(
          rows(
            box.current!.offsetWidth,
            box.current!.offsetHeight,
            parseFloat(getComputedStyle(part.querySelector('.names-say .btn')!).fontSize),
          ),
        );
      part.style.setProperty('--after', `${title.offsetTop + title.offsetHeight + 6}px`);
      const v = view(innerWidth, innerHeight),
        g = groups(v),
        px = innerHeight / 2 / v.h,
        // The first two stand side by side, so their distance is the width of a place.
        w = (g[1]!.x - g[0]!.x) * px,
        h = (g[0]!.y - g.find((q) => q.y < g[0]!.y)!.y) * px;
      setSpots(
        g.map((q) => ({
          project: q.project,
          x: innerWidth / 2 + q.x * px,
          y: innerHeight / 2 - q.y * px,
          r: Math.max(q.r * px + 5, 13),
          w,
          h,
          up: hasNames() ? 0.41 : 0.5,
          row: -1,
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
      go: (at: null | ((x: number, y: number, late: number) => [number, number, number])) => {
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
          links[i]!.style.transform =
            k === 1 && !x && !y ? '' : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`;
        });
      },
    };
    stage.rides.add(ride);
    return () => void stage.rides.delete(ride);
  }, [spots, scene]);
  /** One stop for the Tab key, and arrow keys from disc to disc. */
  const step = (e: React.KeyboardEvent) => {
    const k = spots.findIndex((s) => s.project === at),
      cols = spots.filter((s) => s.y === spots[0]!.y && s.row === spots[0]!.row).length,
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
            top: s.row < 0 ? s.y - s.h * s.up : 0,
            width: s.w,
            height: s.h,
            '--up': `${s.up * 100}%`,
          } as React.CSSProperties
        }
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') set(s.project);
        }}
        onPointerDown={(e) => {
          touch.current = e.pointerType !== 'mouse';
        }}
        onFocus={() => set(s.project)}
        onClick={(e) => {
          // On a flat page a finger can't point first. So a tap chooses, and the button above opens it.
          if (s.row >= 0 || !touch.current || e.detail === 0) return;
          e.preventDefault();
          set(s.project);
        }}
      >
        <i aria-hidden="true" style={{ width: s.r * 2, height: s.r * 2, top: `calc(var(--up) - ${s.r}px)` }} />
        {/* A long name is a little smaller, so more of them can be read to their end. */}
        <span
          aria-hidden="true"
          translate="no"
          data-long={long(short(q.repo)) * (s.letter ?? 0) > s.w - 8 || undefined}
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
        {[...new Set(spots.map((s) => s.row))].map((row) => {
          const mine = spots.filter((s) => s.row === row),
            all = mine.map(link);
          return row < 0 ? (
            all
          ) : (
            <div
              key={row}
              className="names-row"
              data-lift={LOW}
              data-free={hasNames() ? undefined : ''}
              style={{ top: row * mine[0]!.h, height: mine[0]!.h }}
            >
              {all}
              {hasNames() && <i data-row="" aria-hidden="true" />}
            </div>
          );
        })}
        {/* Where the rows of names stand, so lights on their way go out before them. */}
        {[...new Set(hasNames() && spots[0]?.row === -1 ? spots.map((s) => s.y) : [])].map((y) => {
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
        <Link href={`/repeats?of=${p.repo}`} prefetch={false} className="btn small" tabIndex={-1} data-lift="">
          Open <bdi translate="no">{short(p.repo)}</bdi>
        </Link>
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
