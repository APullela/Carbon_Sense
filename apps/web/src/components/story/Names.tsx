'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '@/lib/lights/data';
import { groups, hasNames, view } from '@/lib/lights/shapes';
import { stage, type Scene } from '@/lib/lights/stage';
import { share } from '../RepeatFinder';
const FIRST = PROJECTS.reduce((a, x, i) => (x.repeats > PROJECTS[a]!.repeats ? i : a), 0),
  short = (repo: string) => repo.split('/').at(-1)!;
type Spot = { project: number; x: number; y: number; r: number; w: number; h: number; up: number };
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
        })),
      );
    };
    size();
    addEventListener('resize', size);
    // A browser that translates the page changes the headline without a new window size.
    const longer = new ResizeObserver(() => {
      stage.forget?.(scene);
      size();
    });
    longer.observe(title);
    return () => {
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
        const links = el.children as HTMLCollectionOf<HTMLElement>;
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
      cols = spots.filter((s) => s.y === spots[0]!.y).length,
      d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key],
      to = d ? spots[k + d] : undefined;
    if (!d) return;
    e.preventDefault();
    if (!to) return;
    set(to.project);
    box.current!.querySelector<HTMLElement>(`[data-p="${to.project}"]`)?.focus({ preventScroll: true });
  };
  return (
    <>
      <nav ref={box} className="names" data-lean="" aria-label="The projects we read" onKeyDown={step}>
        {spots.map((s) => {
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
                if (e.pointerType === 'mouse') set(s.project);
              }}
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
              <span aria-hidden="true" translate="no">
                {short(q.repo)}
              </span>
            </Link>
          );
        })}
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
      <div className="names-say" data-calm="">
        <Link href={`/repeats?of=${p.repo}`} prefetch={false} className="btn small" tabIndex={-1}>
          Open <bdi translate="no">{short(p.repo)}</bdi>
        </Link>
        <p>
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
