'use client';
import { bestWindow, clock } from '@cs/grid';
import saved from '@data/demo-repeats.json';
import proofs from '@data/sample-proofs.json';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { aheadLabel, gridCell, WORTH } from '@/lib/grid';
import type { Ticket } from '@/lib/ticket';
import { useCell } from '@/lib/use';
import { Flap } from './Flap';
import { GateWriter } from './GateWriter';
import { GridWhy } from './GridWhy';
import { Magnet } from './Magnet';
import { ProofTicket } from './ProofTicket';
import { share } from './RepeatFinder';
import { RunField } from './RunField';
import { Scanner } from './Scanner';
import { Strip, Stretched } from './Strip';
import { WhoDoes } from './WhoDoes';

const CELLS = [...saved.cells].map((c) => c === '1'),
  NONE = CELLS.map(() => false),
  STEPS = [
    ['', 'Find the repeats'],
    [
      `${saved.repeats} of them had already passed on the same files. Merging a change ran them all again.`,
      'Put the gate in front',
    ],
    [
      `${saved.repeats} checks never start. That’s ${share(saved.repeats, CELLS.length)} of these checks. ${saved.other} of them did end differently the second time, so a gate isn’t perfect.`,
      'Take the gate away',
    ],
  ] as const;
const SAVED = proofs as unknown as (Ticket & { id: string; command: string })[],
  FIRST = SAVED.find((p) => p.proof.answer === 'proved')!;

/** Everything a talk needs on one page: the sample is loaded, the text is big, and it works with the internet off. */
export function Demo() {
  const [turn, setTurn] = useState(0),
    [fixed, setFixed] = useState<string[]>([]),
    [step, setStep] = useState<0 | 1 | 2>(0),
    [kept, setKept] = useState<'' | 'saving' | 'yes' | 'no'>('');
  const again = () => {
    try {
      localStorage.removeItem('cs-fine:Lemonade');
      localStorage.removeItem('cs-runs:Lemonade');
    } catch {
      /* private window */
    }
    setFixed([]);
    setStep(0);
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
                : 'Five steps, from top to bottom.'}
        </p>
        <button type="button" className="btn" onClick={again}>
          Start over
        </button>
      </div>
      <section className="stack">
        <h2>Find the repeats</h2>
        <p>
          The newest {CELLS.length} code checks of <a href={`https://github.com/${saved.repo}/actions`}>{saved.repo}</a>
          . Each cell is one real run. We read them on December 23, 2026.
        </p>
        <div className="finderbox demo-field">
          <RunField
            cells={step ? CELLS : NONE}
            gate={step === 2}
            say={step ? `${CELLS.length} checks, ${saved.repeats} of them repeats` : `${CELLS.length} checks`}
            wide={60}
          />
        </div>
        <div className="line" style={{ alignItems: 'center', gap: 24 }}>
          <Magnet onClick={() => setStep(step === 1 ? 2 : 1)} pressed={step === 2}>
            {STEPS[step][1]}
          </Magnet>
          <p aria-live="polite" className="demo-say">
            {STEPS[step][0]}
          </p>
        </div>
      </section>
      <section className="two wide night">
        <div className="stack">
          <h2>Is it safe to skip?</h2>
          <p>Some jobs only look at files. Others send a message or publish something, and those must always run.</p>
          <WhoDoes />
          <p>If the AI isn’t there, plain rules decide, and they skip less.</p>
        </div>
        <div className="box">
          <GateWriter key={turn} repo="" checks={[]} />
        </div>
      </section>
      <section className="stack" aria-label="Find and fix">
        <h2>Make what’s left lighter</h2>
        <Scanner key={turn} demo onFixes={onFixes} />
      </section>
      <section className="stack night burn">
        <h2>Prove it</h2>
        {!fixed.length && (
          <>
            <p>
              Accept a fix above, and its measurement shows here. Until then, this is what we measured for “Unpacks the
              same data in a loop” in Lemonade, our sample project.
            </p>
            <ProofTicket t={{ ...FIRST, runs: 'hourly' }} file={FIRST.file} share={false} quiet />
          </>
        )}
        {fixed.length > 0 && !shownProofs.length && (
          <p>We haven’t measured this fix by itself. Try “Unpacks the same data in a loop”.</p>
        )}
        {shownProofs.map((p) => (
          <ProofTicket key={`${turn}${p.id}`} t={{ ...p, runs: 'hourly' }} file={p.file} share={false} />
        ))}
        {(shownProofs.length > 0 || !fixed.length) && (
          <p>
            We measured {shownProofs.length > 1 ? 'these' : 'this'} earlier with <code>npm run busy</code>. A website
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
            The cleanest three hours of the next day average {Math.round(best.average)}&nbsp;g per kWh. Starting now
            averages {Math.round(best.now)}. <span className="tag">{aheadLabel(s)}</span> <GridWhy />
          </p>
        </div>
        <Strip grid={s.grid} from={best.start} length={3} />
        <Stretched grid={s.grid} />
      </section>
    </div>
  );
}
