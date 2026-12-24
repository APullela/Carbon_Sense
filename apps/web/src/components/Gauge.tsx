'use client';
import { useEffect } from 'react';
import { busy, joulesCell, leverCell, LONGEST, meter, pull, read } from '@/lib/meter';
import { useCell } from '@/lib/use';
import { Cite } from './Studies';
/** Counts the work this page gives your computer. The button wastes some on purpose. */
export function Gauge() {
  const lever = useCell(leverCell),
    j = useCell(joulesCell),
    on = lever === 'on';
  useEffect(() => {
    const t = setInterval(() => {
      if (document.hidden) return;
      const t0 = performance.now();
      read();
      busy(performance.now() - t0);
    }, 200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="gauge" data-on={on || undefined}>
      <p className="gauge-count num">
        <b>{j.toLocaleString('en-US')}</b> joules since you opened this page <span className="tag">Estimate</span>
      </p>
      <button
        type="button"
        className="btn"
        aria-pressed={on}
        onClick={() => pull()}
        title={`Runs a wasteful loop for up to ${LONGEST} seconds`}
      >
        {on ? 'Let it rest' : 'Pull the lever'}
      </button>
      <p>
        <span aria-live="polite">
          {on
            ? 'A loop is asking “ready yet?” as fast as your computer can.'
            : lever === 'done'
              ? `That loop asked ${meter.checks.toLocaleString('en-US')} times. The fixed one asks once.`
              : 'Pull the lever to waste some on purpose.'}
        </span>{' '}
        <Cite />
      </p>
    </div>
  );
}
