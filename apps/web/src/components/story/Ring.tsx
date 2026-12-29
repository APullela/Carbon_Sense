'use client';
import { bestWindow, clock } from '@cs/grid';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clamp, stillPlease } from '@/lib/env';
import { aheadLabel, gridCell, isFlat, noAdvice, WORTH } from '@/lib/grid';
import { cloth, ring } from '@/lib/lights/shapes';
import { stage, type Scene } from '@/lib/lights/stage';
import { tick } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { Away } from '../Away';
/** One job length for every "best hour" on the first page, and it's always said next to the hour. */
const JOB = 3,
  STEP = (Math.PI * 2) / 24;
const best = () => {
  const v = gridCell.get().grid.next24.map((h) => h.grams);
  return { v, b: bestWindow(v, JOB, 24)! };
};
/** How clean each hour is, and which are the best. */
const day = () => {
  const { v: g, b } = best(),
    middle = g.reduce((a, x) => a + x, 0) / g.length;
  return {
    // The same scale every day, from 15% dirtier than the day's middle to 15% cleaner. So a flat day looks flat.
    clean: Array.from({ length: 24 }, (_, i) => (g.length === 24 ? clamp(0.5 + (middle - g[i]!) / middle / 0.3) : 0.5)),
    best: b.start,
    // Until the answer is here, the best hours of an old day would only mislead.
    length: gridCell.get().asking || g.length !== 24 ? 0 : JOB,
  };
};
export const HOURS: Scene = {
  shape: (v) => {
    const { clean, best: from, length } = day();
    return best().v.length === 24 ? ring(v, clean, from, length) : cloth(v);
  },
  fly: 5,
  turns: true,
};
/** The next 24 hours as a ring of lights. Turn it, and the page goes from night to day with it. */
export function Ring({ title }: { title?: string }) {
  const s = useCell(gridCell),
    h = s.grid.next24,
    b = useMemo(
      () =>
        bestWindow(
          h.map((x) => x.grams),
          JOB,
          24,
        )!,
      [h],
    ),
    [turn, set] = useState(0),
    box = useRef<HTMLDivElement>(null),
    drag = useRef<{ a: number; from: number } | null>(null),
    goal = useRef(0),
    raf = useRef(0),
    none = noAdvice(s),
    now = b.cleanerBy < WORTH,
    flat = isFlat(h.map((x) => x.grams)),
    i = ((Math.round(turn) % 24) + 24) % 24,
    here = h[i]!;
  const spin = (to: number) => {
    goal.current = to;
    if (raf.current) return;
    let last = performance.now();
    const run = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000),
        now = stage.spin / STEP,
        d = goal.current - now,
        next = Math.abs(d) < 0.004 || stillPlease() ? goal.current : now + d * (1 - Math.exp(-dt * 11));
      last = t;
      stage.spin = next * STEP;
      set((x) => {
        if (Math.round(x) !== Math.round(next)) tick();
        return next;
      });
      raf.current = next === goal.current ? 0 : requestAnimationFrame(run);
    };
    raf.current = requestAnimationFrame(run);
  };
  // It starts at the answer.
  useEffect(() => {
    stage.forget?.(HOURS);
    spin(b.start);
  }, [b.start, h, s.asking]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      stage.spin = 0;
    },
    [],
  );
  // The hours come up as the lights of their part of the ring land, so they never stand alone in the dark.
  useEffect(() => {
    const el = box.current!.querySelector<HTMLElement>('.hourring')!,
      part = el.closest('section')!,
      was: number[] = [],
      ride = {
        scene: HOURS,
        top: () => part.offsetTop,
        go: (at: null | ((x: number, y: number, late: number) => [number, number, number, ...number[]])) => {
          // Another part has the lights, and the hours have left already.
          if (!at && was.length && was.every((k) => k === 0)) return;
          const marks = el.querySelectorAll<HTMLElement>(':scope > i, :scope > span > i'),
            q = el.getBoundingClientRect(),
            x = q.left + q.width / 2,
            y = q.top + q.height / 2;
          // On the road the hour in the middle goes with its ring, too.
          el.querySelector<HTMLElement>('.ring-in')!.style.opacity =
            stage.road && at ? clamp(at(x, y, 0.5)[2]).toFixed(2) : stage.road ? '0' : '';
          marks.forEach((m, i) => {
            // From left to right, the way the stream comes in.
            const a = i ? parseFloat(m.parentElement!.style.getPropertyValue('--a')) * (Math.PI / 180) : 0,
              late = (x + (Math.sin(a) * q.width) / 2) / innerWidth,
              to = at?.(x, y, (late + 0.15) / 1.3)[2] ?? 0,
              now = was[i] === undefined || Math.abs(to - was[i]!) < 0.01 ? to : was[i]! + (to - was[i]!) * 0.3;
            if (now === was[i]) return;
            was[i] = now;
            m.style.scale = now === 1 ? '' : now.toFixed(3);
          });
        },
      };
    stage.rides.add(ride);
    return () => void stage.rides.delete(ride);
  }, []);
  const angle = (e: React.PointerEvent) => {
    const r = box.current!.querySelector('.ring-mid')!.getBoundingClientRect();
    return Math.atan2(e.clientY - r.top, e.clientX - r.left);
  };
  return (
    <div ref={box} className="hours">
      <div className="hours-words">
        <h2 data-calm="">{title ?? 'Run the rest when power is cleaner.'}</h2>
        <p className="hours-answer" data-calm="">
          {none ? (
            none
          ) : b.start === 0 ? (
            <>
              Now is the cleanest start for a <span className="whole">{JOB}-hour</span> job. <b>Run it now.</b>
            </>
          ) : now ? (
            <>
              {flat ? 'Today is flat, so waiting changes almost nothing.' : 'Now is about as clean as it gets today.'}{' '}
              <b style={{ whiteSpace: 'nowrap' }}>Run it now.</b>
            </>
          ) : (
            <>
              Cleanest start for a <span className="whole">{JOB}-hour</span> job: <b>{clock(h[b.start]!.at)}</b>, about{' '}
              {Math.round(b.cleanerBy)}% cleaner than now.
            </>
          )}{' '}
          {!s.asking && <span className="tag">{aheadLabel(s)}</span>}
        </p>
        <p className="lightkey" data-calm="">
          Longer bars are cleaner hours in Virginia, on the same scale every day. <b>Green</b> is the cleanest {JOB} in
          a row. <Away />
        </p>
        <Link href="/clean-hours" className="btn">
          Plan a job
        </Link>
      </div>
      <div className="ring-board board">
        <div
          className="hourring"
          data-asking={s.asking ? '' : undefined}
          role="slider"
          tabIndex={0}
          aria-label="The next 24 hours"
          aria-valuemin={0}
          aria-valuemax={23}
          aria-valuenow={i}
          aria-valuetext={
            s.asking
              ? 'Reading the forecast'
              : `${clock(here.at)}, ${Math.round(here.grams)} grams per kilowatt-hour${!none && i === b.start ? `, the cleanest start for a ${JOB}-hour job` : ''}`
          }
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { a: angle(e), from: goal.current };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            let k = angle(e) - d.a;
            if (k > Math.PI) k -= Math.PI * 2;
            if (k < -Math.PI) k += Math.PI * 2;
            d.a += k;
            d.from -= k / STEP;
            spin(d.from);
          }}
          onPointerUp={() => {
            drag.current = null;
            spin(Math.round(goal.current));
          }}
          onPointerCancel={() => {
            drag.current = null;
            spin(Math.round(goal.current));
          }}
          onKeyDown={(e) => {
            const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (!d) return;
            e.preventDefault();
            spin(Math.round(goal.current) + d);
          }}
        >
          <i className="ring-mark" aria-hidden="true" />
          {h.map((x, k) =>
            k % 3 ? null : (
              <span
                key={k}
                aria-hidden="true"
                style={{ '--a': `${((k + 0.5 - turn) / 24) * 360}deg` } as React.CSSProperties}
              >
                <i data-row="">{clock(x.at)}</i>
              </span>
            ),
          )}
          <b className="ring-mid" aria-hidden="true" />
          <div className="ring-in" aria-hidden="true">
            <div data-calm="" data-row="">
              <b>{clock(here.at)}</b>
              <span className="num">{Math.round(here.grams)} g per kWh</span>
              <small>Turn the ring</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
