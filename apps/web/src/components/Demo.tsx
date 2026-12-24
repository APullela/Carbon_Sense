'use client';
import { bestWindow, clock } from '@cs/grid';
import proofs from '@data/sample-proofs.json';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { aheadLabel, gridCell, WORTH } from '@/lib/grid';
import type { Ticket } from '@/lib/ticket';
import { useCell } from '@/lib/use';
import { Flap } from './Flap';
import { GridWhy } from './GridWhy';
import { ProofTicket } from './ProofTicket';
import { Scanner } from './Scanner';
import { Strip, Stretched } from './Strip';

const SAVED = proofs as unknown as (Ticket & { id: string; command: string })[];

/** Everything a talk needs on one page: the sample is loaded, the text is big, and it works with the internet off. */
export function Demo() {
  const [turn, setTurn] = useState(0),
    [fixed, setFixed] = useState<string[]>([]),
    [kept, setKept] = useState<'' | 'saving' | 'yes' | 'no'>('');
  const again = () => {
    try {
      localStorage.removeItem('cs-fine:Lemonade');
      localStorage.removeItem('cs-runs:Lemonade');
    } catch {
      /* private window */
    }
    setFixed([]);
    setTurn((t) => t + 1);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator) || process.env.NEXT_PUBLIC_HELPER)
      return;
    const heard = (e: MessageEvent<{ kept?: boolean }>) => {
      if (typeof e.data?.kept === 'boolean') setKept(e.data.kept ? 'yes' : 'no');
    };
    navigator.serviceWorker.addEventListener('message', heard);
    setKept('saving');
    void navigator.serviceWorker.ready.then((r) => r.active?.postMessage('keep'));
    const late = setTimeout(() => setKept((k) => (k === 'saving' ? 'no' : k)), 40_000);
    return () => {
      clearTimeout(late);
      navigator.serviceWorker.removeEventListener('message', heard);
    };
  }, []);
  const onFixes = useCallback((ids: string[]) => setFixed(ids), []);
  const s = useCell(gridCell),
    best = bestWindow(
      s.grid.next24.map((h) => h.grams),
      3,
      24,
    )!,
    at = s.grid.next24[best.start]!.at;
  const shownProofs = SAVED.filter((p) => fixed.includes(p.id));
  return (
    <div className="demo">
      <div className="line" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <p aria-live="polite">
          {kept === 'yes'
            ? 'Saved. This page works with the internet off.'
            : kept === 'saving'
              ? 'Saving this page for when the internet is off.'
              : kept === 'no'
                ? 'Some parts didn’t save, so keep the internet on.'
                : 'Everything here is our sample project.'}
        </p>
        <button type="button" className="btn" onClick={again}>
          Start over
        </button>
      </div>
      <section className="stack" aria-label="Find and fix">
        <Scanner key={turn} demo onFixes={onFixes} />
      </section>
      <section className="stack night burn">
        <h2>Prove it</h2>
        {!fixed.length && <p>Accept a fix above, and its measurement shows here.</p>}
        {fixed.length > 0 && !shownProofs.length && (
          <p>We haven’t measured this fix by itself. Try “Unpacks the same data in a loop”.</p>
        )}
        {shownProofs.map((p) => (
          <ProofTicket key={`${turn}${p.id}`} t={{ ...p, runs: 'hourly' }} file={p.file} share={false} />
        ))}
        {shownProofs.length > 0 && (
          <p>
            We measured {shownProofs.length === 1 ? 'this' : 'these'} earlier with <code>npm run busy</code>. A website
            can’t run code on your computer. The helper can, and it measures in front of you.{' '}
            <Link href="/scan">How to get the helper</Link>
          </p>
        )}
      </section>
      <section className="stack">
        <h2>Run the rest when power is cleaner</h2>
        <div className="line" style={{ alignItems: 'center', gap: 24 }}>
          <Flap text={best.start === 0 || best.cleanerBy < WORTH ? 'NOW' : clock(at)} size={92} />
          <p>
            {best.start > 0 &&
              best.cleanerBy < WORTH &&
              `Now is about as good as any time. ${clock(at)} is the cleanest. `}
            The cleanest three hours of the next day average {Math.round(best.average)} g per kWh. Starting now averages{' '}
            {Math.round(best.now)}. <span className="tag">{aheadLabel(s)}</span> <GridWhy />
          </p>
        </div>
        <Strip grid={s.grid} from={best.start} length={3} />
        <Stretched grid={s.grid} />
      </section>
    </div>
  );
}
