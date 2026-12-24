'use client';
import { useEffect, useRef, useState } from 'react';
import { busy } from '@/lib/meter';
import { bell } from '@/lib/sound';
import { rideDo } from '@/ride/state';
import { HowWeKnow } from './HowWeKnow';
import { Magnet } from './Magnet';
type Out = { kind: 'before' | 'after'; checks: number; busy: number; total: number };
const WAIT = 700,
  ms = (v: number) => (v < 0.1 ? 'under 0.1' : v < 10 ? v.toFixed(1) : String(Math.round(v)));
export function Wasted() {
  const [out, set] = useState<{ before?: Out; after?: Out }>({}),
    [state, go] = useState<'idle' | 'before' | 'after' | 'done' | 'error'>('idle'),
    running = useRef(false),
    word = useRef<HTMLHeadingElement>(null),
    worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  /** The word is hot while the wasteful loop is the one on show, and cools down once the fix has run. */
  const heat = (v: number) => {
    word.current?.style.setProperty('--heat', String(v));
    rideDo.heat?.(v);
  };
  const test = async () => {
    if (running.current) return;
    running.current = true;
    set({});
    heat(1);
    const w = (worker.current = new Worker(new URL('../lib/race.worker.ts', import.meta.url), { type: 'module' })),
      run = (kind: Out['kind']) =>
        new Promise<Out>((ok, no) => {
          const stop = setTimeout(() => no(new Error('slow')), 8000);
          w.onmessage = (e: MessageEvent<Out>) => {
            clearTimeout(stop);
            busy(Math.min(999, e.data.busy)); // the meter on the first page counts this work too
            ok(e.data);
          };
          w.onerror = () => {
            clearTimeout(stop);
            no(new Error('worker'));
          };
          w.postMessage(kind);
          setTimeout(() => w.postMessage('signal'), WAIT);
        });
    try {
      go('before');
      const before = await run('before');
      set({ before });
      go('after');
      const after = await run('after');
      set({ before, after });
      go('done');
      heat(0);
      setTimeout(bell, 560);
    } catch {
      go('error');
    }
    w.terminate();
    running.current = false;
  };
  const { before: b, after: a } = out,
    top = Math.max(b?.busy ?? 0, a?.busy ?? 0, 1);
  return (
    <section id="wasted" className="stop" data-stop="" data-ground="ember">
      <h2 ref={word} className="word" data-stand="word" style={{ '--heat': 1 } as React.CSSProperties}>
        Wasted
      </h2>
      <div className="card result" data-stand="card" data-row="1">
        <h3>Same job, two ways</h3>
        <p aria-live="polite">
          {state === 'idle'
            ? 'Press the button. Both run here, in your browser, and we count the work.'
            : state === 'error'
              ? 'Your browser stopped the test. Nothing was measured, so there is no number to show.'
              : state === 'done'
                ? `In your browser, just now: ${b!.checks.toLocaleString('en-US')} checks before, ${a!.checks} after.`
                : state === 'before'
                  ? 'Running the loop that never rests'
                  : 'Running the one that waits'}
        </p>
        <div className="bars">
          <div>
            <p className="num">Before: {b ? `${ms(b.busy)} ms of work` : 'not run yet'}</p>
            <div className="bar" style={{ width: b ? `${Math.max(1, (b.busy / top) * 100)}%` : 5 }} />
          </div>
          <div>
            <p className="num">After: {a ? `${ms(a.busy)} ms of work` : 'not run yet'}</p>
            <div className="bar good" style={{ width: a ? `${Math.max(1, (a.busy / top) * 100)}%` : 5 }} />
          </div>
        </div>
        <Magnet onClick={test}>
          {state === 'before' || state === 'after' ? 'Testing' : state === 'done' ? 'Test it again' : 'Test this fix'}
        </Magnet>
      </div>
      <div className="card code" data-stand="card" data-row="1">
        <h3>This loop never rests</h3>
        <p>It asks “ready yet?” as fast as the computer can. The fix sleeps until somebody says so.</p>
        <pre className="diff" aria-label="The change">
          <del>{'while (!box.ready) {\n  checks++\n}'}</del>
          <ins>{'await signal\nchecks++'}</ins>
        </pre>
        <p>
          <HowWeKnow title="How this test works">
            <p>
              Two small functions wait for the same signal, which comes after {WAIT / 1000} seconds. The first checks a
              value over and over. The second waits to be told. A worker in your browser counts every check and times
              how long each one kept a processor core busy.
            </p>
            <p style={{ marginTop: 12 }}>
              What could be wrong: browsers round their clocks, so very short times are only roughly right. This is a
              small example, not a measurement of your own code.
            </p>
          </HowWeKnow>
        </p>
      </div>
    </section>
  );
}
