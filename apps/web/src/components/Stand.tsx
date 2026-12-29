'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import study from '@data/repeats.json';
import { clamp } from '@/lib/env';
import { fit } from '@/lib/stand';
import type { Answer } from './RepeatFinder';

type One = { repo: string; checks: number; repeats: number };
const LIST: One[] = study.list.filter((p) => p.checks >= 100),
  part = (p: One) => p.repeats / p.checks,
  short = (p: One) => p.repo.split('/')[1]!,
  percent = (n: number) => `${n > 0 && n < 0.01 ? (n * 100).toFixed(1) : Math.round(n * 100)}%`,
  /** With fewer checks than this, one repeat more or less moves a dot too far. */
  ENOUGH = 12;
/** Every project we read as one dot, from few repeats to many. The project somebody just looked at lies among them. */
export function Stand({ a }: { a: Answer | null }) {
  const own = useMemo<One | null>(
      () =>
        a && a.checks.length >= ENOUGH ? { repo: a.repo, checks: a.checks.length, repeats: a.repeats.length } : null,
      [a],
    ),
    all = useMemo(
      () =>
        // The newest answer takes the place of the one we saved for the same project.
        [...LIST.filter((p) => p.repo.toLowerCase() !== own?.repo.toLowerCase()), ...(own ? [own] : [])].sort(
          (p, q) => part(p) - part(q) || q.checks - p.checks,
        ),
      [own],
    ),
    end = all.some((p) => part(p) > 0.5) ? 1 : 0.5,
    field = useRef<HTMLDivElement>(null),
    [size, setSize] = useState({ w: 1000, h: 320 }),
    [seen, setSeen] = useState(false),
    [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    const box = field.current!,
      see = new ResizeObserver(() => setSize({ w: box.clientWidth, h: box.clientHeight })),
      eye = new IntersectionObserver(
        ([e]) => {
          if (!e?.isIntersecting) return;
          setSeen(true);
          eye.disconnect();
        },
        { threshold: 0.3 },
      );
    see.observe(box);
    eye.observe(box);
    return () => {
      see.disconnect();
      eye.disconnect();
    };
  }, []);
  // What somebody chose before gives way to a new answer.
  useEffect(() => setChosen(null), [own]);
  const { r, spots } = useMemo(
      () =>
        fit(
          all.map((p) => part(p) / end),
          size.w,
          size.h,
          clamp(size.w / 84, 6, 12),
        ),
      [all, end, size],
    ),
    first = own ?? all.at(-1)!,
    now = Math.max(
      0,
      all.findIndex((p) => p.repo === (chosen ?? first.repo)),
    ),
    one = all[now]!,
    below = own ? all.filter((p) => part(p) < part(own)).length : 0,
    aim = (e: PointerEvent) => {
      const q = field.current!.getBoundingClientRect(),
        x = e.clientX - q.left,
        y = q.bottom - e.clientY,
        far = spots.map((s) => Math.hypot(s.x - x, s.y - y)),
        i = far.indexOf(Math.min(...far));
      if (far[i]! < 40) setChosen(all[i]!.repo);
    },
    key = (e: KeyboardEvent) => {
      const to = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: all.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      setChosen(all[clamp(to, 0, all.length - 1)]!.repo);
    };
  return (
    <section className="stand" id="stand">
      <div>
        <h2>{own ? <>Where does {short(own)} stand?</> : `${LIST.length} projects on one line`}</h2>
        <p>
          {own
            ? `${below || 'None'} of the ${all.length - 1} other projects we read ${below > 1 ? 'repeat' : 'repeats'} less often.`
            : 'One dot is one well-known project. Further right means more of its checks were repeats.'}
        </p>
      </div>
      <div className="stand-card">
        <p className="stand-say" id="stand-say" aria-live="polite">
          <b className="num">{percent(part(one))}</b>
          <span>
            <span translate="no">{short(one)}</span>, {one.repeats.toLocaleString('en-US')} of{' '}
            {one.checks.toLocaleString('en-US')} checks were repeats
          </span>
        </p>
        <div
          ref={field}
          className="stand-dots"
          data-seen={seen || undefined}
          role="group"
          tabIndex={0}
          aria-label="The projects, from few repeats to many. The arrow keys move."
          aria-describedby="stand-say"
          onKeyDown={key}
          onPointerMove={(e) => e.pointerType === 'mouse' && aim(e)}
          onPointerDown={aim}
          style={{ '--r': `${r}px` } as CSSProperties}
        >
          {all.map((p, i) => (
            <i
              key={p.repo}
              data-own={p === own || undefined}
              data-at={i === now || undefined}
              style={{ '--at': part(p) / end, '--y': `${-spots[i]!.y}px`, '--late': `${i * 22}ms` } as CSSProperties}
            />
          ))}
        </div>
        <div className="stand-line" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <span key={k}>{Math.round(k * end * 20)}%</span>
          ))}
        </div>
      </div>
      <p className="versus-when">
        We read these once, on December 23, 2026, where we could read at least 100 checks.
        {own && ` ${short(own)} was read just now, only its newest checks.`} It says nothing about how good a project
        is.
      </p>
    </section>
  );
}
