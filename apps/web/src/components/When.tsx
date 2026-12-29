'use client';
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { many } from '@/lib/count';
import { clamp } from '@/lib/env';
import { hourWords, when } from '@/lib/when';
import type { Answer } from './RepeatFinder';

/** Fewer checks than this draw no picture worth looking at. */
const ENOUGH = 12;
/** The same answer on a clock: one row for each day, one circle for each hour that had a check. The orange part is its repeats. */
export function When({ a }: { a: Answer }) {
  const w = useMemo(() => when(a), [a]),
    [own, setOwn] = useState<{ of: Answer; at: [number, number] } | null>(null);
  if (!w || a.checks.length < ENOUGH) return null;
  // What somebody chose belongs to this answer only.
  const chosen = own?.of === a,
    [y, x] = chosen ? own.at : w.at,
    row = w.rows[y]!,
    one = row.hours[x]!,
    to = (y: number, x: number) => setOwn({ of: a, at: [clamp(y, 0, w.rows.length - 1), clamp(x, 0, 23)] }),
    key = (e: KeyboardEvent) => {
      const by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (!by) return;
      e.preventDefault();
      to(y + by[0]!, x + by[1]!);
    };
  return (
    <section className="after-when" id="when">
      <div>
        <h2>At what hours does it run?</h2>
        <p>
          A bigger circle means more checks, and its orange part is the repeats. The hours are on your clock.
          {!w.dates && ` These are ${w.days} days, put together by weekday.`}
        </p>
      </div>
      <p className="when-say" id="when-say" aria-live="polite">
        <b>
          {!chosen && 'Busiest: '}
          {row.long}, {hourWords(x)}
        </b>{' '}
        {one.runs
          ? `${many(one.runs, 'check')}, ${one.repeats ? many(one.repeats, 'repeat') : 'no repeats'}`
          : 'No checks'}
        .
      </p>
      <div
        className="when-grid"
        role="group"
        tabIndex={0}
        aria-label="The hours of each day. The arrow keys move."
        aria-describedby="when-say"
        onKeyDown={key}
      >
        {w.rows.map((r, i) => (
          <div key={r.name} className="when-row">
            <span className="num">{r.name}</span>
            <div aria-hidden="true">
              {r.hours.map((h, j) => (
                <i
                  key={j}
                  data-at={(i === y && j === x) || undefined}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && to(i, j)}
                  onClick={() => to(i, j)}
                >
                  {h.runs > 0 && (
                    <b
                      style={
                        {
                          // The area says how many, so four times the checks is twice as wide.
                          '--size': Math.max(0.24, Math.sqrt(h.runs / w.most)),
                          '--hot': Math.sqrt(h.repeats / h.runs),
                        } as CSSProperties
                      }
                    />
                  )}
                </i>
              ))}
            </div>
          </div>
        ))}
        <div className="when-row when-hours" aria-hidden="true">
          <span />
          <div>
            {['12 AM', '6 AM', '12 PM', '6 PM'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
