'use client';
import { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '@/lib/lights/data';
import { groups, NAMED, view, type Room, type View } from '@/lib/lights/shapes';
/** The projects we read, waiting above the box: every circle of lights is a link that looks its project up. */
export function Circles({ room, go }: { room: (v: View) => Room; go: (repo: string) => void }) {
  const [spots, set] = useState<{ project: number; x: number; y: number; r: number; w: number; h: number }[]>([]),
    [at, point] = useState(-1),
    box = useRef<HTMLElement>(null),
    where = useRef(room);
  useEffect(() => {
    const size = () => {
      const v = view(innerWidth, innerHeight),
        g = groups(v, where.current(v), NAMED),
        px = innerHeight / 2 / v.h,
        // The first two stand side by side, so their distance is the width of a place.
        w = (g[1]!.x - g[0]!.x) * px,
        h = (g[0]!.y - g.find((q) => q.y < g[0]!.y)!.y) * px;
      set(
        g.map((q) => ({
          project: q.project,
          x: innerWidth / 2 + q.x * px,
          y: innerHeight / 2 - q.y * px,
          r: q.r * px + 5,
          w,
          h,
        })),
      );
    };
    size();
    addEventListener('resize', size);
    return () => removeEventListener('resize', size);
  }, []);
  /** One stop for the Tab key, and arrow keys from circle to circle. */
  const step = (e: React.KeyboardEvent) => {
    const k = Math.max(0, at),
      cols = spots.filter((s) => s.y === spots[0]!.y).length,
      d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!d) return;
    e.preventDefault();
    if (spots[k + d]) (box.current!.children[k + d] as HTMLElement).focus({ preventScroll: true });
  };
  return (
    <nav ref={box} className="circles" aria-label="The projects we read" onKeyDown={step}>
      {spots.map((s, k) => {
        const p = PROJECTS[s.project]!,
          half = innerWidth / 2;
        return (
          <a
            key={s.project}
            href={`/repeats?of=${p.repo}`}
            data-on={k === at ? '' : undefined}
            tabIndex={k === Math.max(0, at) ? 0 : -1}
            aria-label={`${p.repo}, ${p.repeats} of ${p.checks} were repeats`}
            style={{ left: s.x - s.w / 2, top: s.y - s.h / 2, width: s.w, height: s.h }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && point(k)}
            onPointerLeave={() => point(-1)}
            onFocus={() => point(k)}
            onBlur={() => point(-1)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              go(p.repo);
            }}
          >
            <i aria-hidden="true" style={{ width: s.r * 2, height: s.r * 2 }} />
            {/* A circle stands a little above the middle of its place, so its name has room. */}
            {s.h >= NAMED && (
              <em aria-hidden="true" translate="no" style={{ top: s.h * 1.09 - 17 }}>
                {p.repo.split('/')[1]}
              </em>
            )}
            {/* Opens toward the middle, so it never leaves the window. */}
            <span aria-hidden="true" style={{ top: s.h / 2 + s.r + 6, [s.x < half ? 'left' : 'right']: s.w / 2 - s.r }}>
              <b translate="no">{p.repo.split('/')[1]}</b> {p.repeats} of {p.checks} were repeats
            </span>
          </a>
        );
      })}
    </nav>
  );
}
