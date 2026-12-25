'use client';
import type { Edit } from '@cs/scan';
import type { Runs } from '@cs/energy';
import type { RuleId } from '@cs/scan';
import { useEffect, useRef, useState } from 'react';
import { OPEN, OPEN_DOES, PUBLISHED, SETUP } from '@/content/helper';
import { many as count } from '@/lib/count';
import { prove, type Hello, type Step } from '@/lib/local';
import { Command } from './Copy';
import { ProofTicket } from './ProofTicket';
export type Chosen = {
  file: string;
  edits: Edit[];
  /** How many accepted fixes are in this file. */ fixes: number;
  rule: RuleId;
  /** null when nobody has said how often it runs. */ runs: Runs | null;
};
export function HowToHelper() {
  return (
    <div className="stack">
      <p>
        Measuring has to happen on your own computer, so there’s a small helper. It opens this same page from your
        computer and can run your code there. Only your computer can reach it. It needs Node 22.18 or newer. You scan
        the folder again there and accept the fix once more, because it can’t see what you did here.
      </p>
      {!PUBLISHED && (
        <p className="hint">
          The helper isn’t in the npm store yet, so for now you get it from our repo. Type these one at a time in the
          Terminal app.
        </p>
      )}
      <ol className="steps">
        {[...(PUBLISHED ? [] : SETUP), { cmd: OPEN, does: OPEN_DOES }].map((s) => (
          <li key={s.cmd}>
            <div>
              <p>{s.does}</p>
              <Command text={s.cmd} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
/** Puts the keyboard on something the moment it appears, because the button before it is gone. */
const here = (el: HTMLElement | null) => el?.focus();
const left = (s: number) => (s < 60 ? 'less than a minute left' : `about ${count(Math.round(s / 60), 'minute')} left`);
/** Shows the exact command and folder, waits for a yes, then runs it 12 times each way. */
export function Prove({ helper, chosen, onUndo }: { helper: Hello; chosen: Chosen[]; onUndo: () => void }) {
  const [cmd, setCmd] = useState(
      helper.scripts.includes('busy') ? 'npm run busy' : helper.scripts.includes('test') ? 'npm test' : '',
    ),
    [ask, setAsk] = useState(false),
    [step, setStep] = useState<Step | null>(null),
    stop = useRef<AbortController | null>(null),
    head = useRef<HTMLHeadingElement>(null),
    ran = useRef(false),
    busy = step !== null && ['copy', 'check', 'run'].includes(step.kind),
    key = JSON.stringify(chosen.map((c) => [c.file, c.edits]));
  useEffect(() => {
    // Other fixes than the ones being measured: that measurement isn't about these any more.
    stop.current?.abort();
    setStep(null);
    setAsk(false);
  }, [key]);
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => {
    // The Stop button had the keyboard, and it's gone now.
    if (ran.current && !busy && document.activeElement === document.body) head.current?.focus({ preventScroll: true });
    ran.current = busy;
  }, [busy]);
  const go = async () => {
    if (stop.current) return;
    const c = (stop.current = new AbortController());
    setAsk(false);
    setStep({ kind: 'copy' });
    try {
      for await (const s of prove(
        helper.folder,
        cmd,
        chosen.map(({ file, edits }) => ({ file, edits })),
        c.signal,
      ))
        setStep(s);
    } catch (e) {
      setStep(
        c.signal.aborted
          ? null
          : {
              kind: 'error',
              message:
                e instanceof TypeError
                  ? 'The helper stopped. Start it again in the Terminal, then try once more.'
                  : e instanceof Error
                    ? e.message
                    : 'It stopped.',
            },
      );
    }
    stop.current = null;
  };
  const worst = chosen[0]!,
    all = chosen.reduce((n, c) => n + c.fixes, 0);
  return (
    <section className="stack" aria-labelledby="prove">
      <h2 id="prove" ref={head} tabIndex={-1}>
        Prove it
      </h2>
      <p>
        Which command shows this code working? It has to end by itself, so a web server won’t do. We run it 12 times as
        it is and 12 times with your {all === 1 ? 'fix' : `${all} fixes together`}, on copies. Your project isn’t
        changed.
      </p>
      <label className="field">
        The command
        <input
          className="text"
          type="text"
          value={cmd}
          disabled={busy}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(e) => {
            setCmd(e.target.value);
            setAsk(false);
          }}
        />
      </label>
      {helper.scripts.length > 0 && (
        <fieldset className="pills">
          <legend style={{ fontWeight: 650, marginBottom: 6 }}>Or pick one from package.json</legend>
          {helper.scripts.map((s) => {
            const v = s === 'test' ? 'npm test' : `npm run ${s}`;
            return (
              <label key={s}>
                <input
                  type="radio"
                  name="script"
                  checked={cmd === v}
                  disabled={busy}
                  onChange={() => {
                    setCmd(v);
                    setAsk(false);
                  }}
                />
                <span>{v}</span>
              </label>
            );
          })}
        </fieldset>
      )}
      {!busy && !ask && (
        <p>
          <button type="button" className="btn" disabled={!cmd.trim()} onClick={() => setAsk(true)}>
            Prove it
          </button>
        </p>
      )}
      {ask && (
        <div className="box stack" style={{ gap: 14 }}>
          <h3 ref={here} tabIndex={-1}>
            Run this on your computer?
          </h3>
          <p>
            The command:{' '}
            <b style={{ overflowWrap: 'anywhere' }}>
              <code translate="no">{cmd}</code>
            </b>
            <br />
            The folder it copies:{' '}
            <b style={{ overflowWrap: 'anywhere' }}>
              <code translate="no">{helper.folder}</code>
            </b>
          </p>
          <p className="warn">
            This really runs the code in that folder. If you downloaded this project from somebody else, read it first.
            Code you don’t know can do anything your account can.
          </p>
          <div className="line">
            <button type="button" className="btn small" onClick={go}>
              Yes, run it
            </button>
            <button
              type="button"
              className="btn small"
              data-kind="line"
              onClick={() => {
                setAsk(false);
                head.current?.focus({ preventScroll: true });
              }}
            >
              No
            </button>
          </div>
        </div>
      )}
      <div aria-live="polite" className="stack">
        {step?.kind === 'copy' && <p>Making two copies.</p>}
        {step?.kind === 'check' && (
          <p>Checking that it still works {step.which === 'before' ? 'without' : 'with'} the fix.</p>
        )}
        {step?.kind === 'run' && (
          <>
            <p className="num">
              Run {step.done + 1} of {step.all}, {left(step.left)}. Try not to start anything heavy.
            </p>
          </>
        )}
        {step?.kind === 'broken' && (
          <div className="warn">
            <p>
              <b>
                {step.late
                  ? 'It took more than 10 minutes, so we stopped.'
                  : step.which === 'after'
                    ? 'The command fails with the fix, so we stopped. Don’t use this fix.'
                    : 'The command already fails without the fix, so there is nothing to compare.'}
              </b>
            </p>
            {step.tail && (
              <pre translate="no" className="code" style={{ padding: 14, whiteSpace: 'pre-wrap', fontSize: 16 }}>
                {step.tail}
              </pre>
            )}
            {step.which === 'after' && !step.late && (
              <p>
                <button type="button" className="btn small" onClick={onUndo}>
                  Undo the fix
                </button>
              </p>
            )}
          </div>
        )}
        {step?.kind === 'error' && <p className="warn">{step.message}</p>}
      </div>
      {step?.kind === 'run' && (
        <div
          className="meter"
          role="progressbar"
          aria-label="Runs"
          aria-valuemin={0}
          aria-valuemax={step.all}
          aria-valuenow={step.done}
        >
          <i style={{ width: `${(step.done / step.all) * 100}%` }} />
        </div>
      )}
      {busy && (
        <p>
          <button ref={here} type="button" className="btn small" data-kind="line" onClick={() => stop.current?.abort()}>
            Stop
          </button>
        </p>
      )}
      {step?.kind === 'done' && (
        <ProofTicket
          t={{ rule: worst.rule, runs: worst.runs ?? 'daily', proof: step.proof }}
          many={all}
          said={worst.runs !== null}
          file={all === 1 ? worst.file : undefined}
          onUndo={onUndo}
        />
      )}
    </section>
  );
}
