'use client';
import { useEffect, useMemo, useState } from 'react';
import { stillPlease } from '@/lib/env';
import { marksOf, rowsOf } from '@/lib/quoted';
export const STAMP: Record<string, string> = {
  'only-checks': 'Safe to skip',
  'does-more': 'Must run',
  'not-sure': 'Not sure',
};
/** Counts up to `to`, one step after another. `on`: not before this is true. */
export function useSteps(to: number, on = true, ms = 480) {
  const [n, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    if (stillPlease()) return set(to);
    const t = Array.from({ length: to }, (_, k) => setTimeout(() => set(k + 1), (k + 1) * ms));
    return () => t.forEach(clearTimeout);
  }, [to, on, ms]);
  return n;
}
/** A check's own file. The words an answer rests on light up, and each job gets its stamp. `n`: how many are lit. */
export function FileRead({
  text,
  jobs,
  n,
  foot,
  children,
}: {
  text: string;
  jobs: { job: string; verdict: string; quote: string }[];
  n: number;
  foot: string;
  children: React.ReactNode;
}) {
  const { marks, rows } = useMemo(() => {
    // From the top of the file to the bottom, whatever order the answer came in.
    const marks = marksOf(text, jobs).sort((a, b) => a.line - b.line);
    return { marks, rows: rowsOf(text, marks) };
  }, [text, jobs]);
  /** Then it scrolls by itself, and a keyboard has to reach it. */
  const long = rows.length > 24;
  return (
    <figure className="file" data-calm="" data-up="">
      <figcaption>{children}</figcaption>
      <ol tabIndex={long ? 0 : undefined} aria-label={long ? 'The file' : undefined}>
        {rows.map((r, i) => {
          if ('gap' in r)
            return (
              <li key={i} className="file-gap">
                {r.gap} more {r.gap === 1 ? 'line' : 'lines'}
              </li>
            );
          const m = r.marks[0];
          return (
            <li key={i} data-j={m ? '' : undefined} data-lit={m && n > marks.indexOf(m) ? '' : undefined}>
              <code translate="no" style={{ '--in': `${r.text.search(/\S|$/) + 2}ch` } as React.CSSProperties}>
                {m ? (
                  <>
                    {r.text.slice(0, m.from)}
                    <mark>{r.text.slice(m.from, m.to)}</mark>
                    {r.text.slice(m.to)}
                  </>
                ) : (
                  r.text || ' '
                )}
              </code>
              {m && (
                <b className="stamp" data-v={m.verdict}>
                  {STAMP[m.verdict]}
                </b>
              )}
            </li>
          );
        })}
      </ol>
      <p className="file-foot" data-on={n > marks.length ? '' : undefined}>
        {foot}
      </p>
    </figure>
  );
}
