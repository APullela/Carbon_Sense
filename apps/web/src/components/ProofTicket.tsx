'use client';
import { RUNS } from '@cs/energy';
import { useEffect, useRef, useState } from 'react';
import { stillPlease } from '@/lib/env';
import { bell, rattle } from '@/lib/sound';
import {
  CORE_WATTS,
  energy,
  gramWords,
  kwhWords,
  change,
  less,
  picture,
  ruleName,
  toCode,
  yearly,
  YEAR_GRAMS,
  type Ticket,
} from '@/lib/ticket';
import { copyText } from '@/lib/copy';
import { HowWeKnow } from './HowWeKnow';
const WORD = { proved: 'Proved', 'no-difference': 'No real difference', worse: 'Worse' };
/** A ride ticket. Pull the stub off to share it. */
export function ProofTicket({
  t,
  file,
  onUndo,
  share: may = true,
  date,
  many = 1,
  said: told = true,
  quiet,
}: {
  t: Ticket;
  file?: string;
  onUndo?: () => void;
  share?: boolean;
  date?: string;
  /** How many fixes were measured together. */
  many?: number;
  /** Did somebody say how often it runs? */
  said?: boolean;
  /** It was there from the start, so nothing just happened and no bell rings. */
  quiet?: boolean;
}) {
  const p = t.proof,
    y = yearly(t),
    stub = useRef<HTMLDivElement>(null),
    from = useRef<{ x: number; y: number } | null>(null),
    [torn, tear] = useState(false),
    [name, setName] = useState(false),
    [said, say] = useState(''),
    good = p.answer === 'proved',
    // A shared ticket names one fix, so it has to be about one fix.
    share = may && many === 1;
  useEffect(() => {
    if (good && !quiet) bell();
  }, [good, quiet, p.at]);
  const pull = (dx: number, dy: number) => {
      const d = Math.hypot(dx, dy);
      stub.current!.style.transform = d
        ? `translate(${dx * 0.5}px,${dy * 0.5}px) rotate(${Math.min(14, d / 9)}deg)`
        : '';
    },
    off = () => {
      if (torn) return;
      tear(true);
      rattle(0.6);
      stub.current!.style.transition = stillPlease() ? 'none' : 'transform .4s cubic-bezier(.2,.9,.3,1.2)';
      stub.current!.style.transform = 'translate(16px,0) rotate(4deg)';
    };
  const save = () => {
    picture(t, name && file ? file : null).toBlob((b) => {
      if (!b) {
        say('Your browser couldn’t make the picture.');
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'carbonsense-ticket.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      say('Saved to your downloads.');
    });
  };
  return (
    <div className="stack">
      <div className="ticket-wrap">
        <section
          className="tk tk-main"
          data-answer={p.answer}
          data-torn={torn || !good ? '' : undefined}
          aria-label="Ticket"
        >
          <h3>{WORD[p.answer]}</h3>
          <p style={{ fontSize: 24, fontWeight: 700, marginTop: 12 }}>
            {good
              ? `${less(p)}.`
              : p.answer === 'worse'
                ? 'The fix made it use more.'
                : 'We couldn’t measure a difference.'}
          </p>
          <p>
            {many > 1 ? `${many} fixes, measured together` : ruleName(t.rule)}
            {file && (
              <>
                {' '}
                in <span style={{ overflowWrap: 'anywhere' }}>{file}</span>
              </>
            )}
          </p>
          <dl className="num">
            <dt>Before</dt>
            <dd>{energy(p.before.middle, p)} a run</dd>
            <dt>After</dt>
            <dd>{energy(p.after.middle, p)} a run</dd>
            <dt>The range</dt>
            <dd>{change(p.percent)}</dd>
            <dt>Runs</dt>
            <dd>{p.runs} each way, taking turns</dd>
            <dt>Where</dt>
            <dd>
              {p.machine}, {date ?? new Date(p.at).toLocaleDateString('en-US', { dateStyle: 'medium' })}
            </dd>
          </dl>
          <p style={{ marginTop: 12 }}>
            <span className="tag">{p.how === 'measured' ? 'Measured' : 'Estimated'}</span>
          </p>
        </section>
        {good && (
          <div
            ref={stub}
            className="tk tk-stub"
            data-torn={torn ? '' : undefined}
            onPointerDown={(e) => {
              if (torn || (e.target as HTMLElement).closest('button')) return;
              from.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (from.current) pull(e.clientX - from.current.x, e.clientY - from.current.y);
            }}
            onPointerUp={(e) => {
              const f = from.current;
              from.current = null;
              if (!f || torn) return;
              if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > 60) off();
              else pull(0, 0);
            }}
            onPointerCancel={() => {
              from.current = null;
              if (!torn) pull(0, 0);
            }}
          >
            <p className="num">
              <b>{gramWords(y.grams.low, y.grams.high)}</b>
              <br />
              of CO₂ a year
              <br />
              <span className="tag">Estimate</span>
            </p>
            {share && !torn && (
              <button type="button" className="btn small" data-kind="line" onClick={off}>
                Tear it off
              </button>
            )}
          </div>
        )}
      </div>
      {good && (
        <p className="num">
          {told ? 'If it runs' : 'You didn’t say how often it runs. If it’s'} {RUNS[t.runs].words.toLowerCase()}, that’s{' '}
          {kwhWords(y.kwh.low, y.kwh.high)} a year.{' '}
          {y.grams.high < 50 ? 'It’s tiny. The habit matters more than this one. ' : ''}
          <HowWeKnow title="The formula on the back">
            <dl>
              <dt>Energy saved in one run</dt>
              <dd>
                {energy(p.before.middle, p)} × {p.percent.low.toFixed(1)}% to {p.percent.high.toFixed(1)}%
                {p.how === 'estimated' &&
                  `, times ${CORE_WATTS.low} to ${CORE_WATTS.high} watts for a busy processor core, which is our guess`}
              </dd>
              <dt>Runs in a year</dt>
              <dd>
                {y.year.toLocaleString('en-US')},{' '}
                {told
                  ? `from your answer “${RUNS[t.runs].words}”`
                  : 'our guess of once a day, because you didn’t say how often it runs'}
              </dd>
              <dt>Grams for each kWh</dt>
              <dd>
                {Math.round(YEAR_GRAMS)}, EPA’s yearly average for Virginia and the Carolinas in its 2023 data (596
                pounds a megawatt-hour, <a href="https://www.epa.gov/egrid/summary-data">eGRID</a>). It counts what
                leaves the smokestack.
              </dd>
              <dt>How the range works</dt>
              <dd>
                We ran it {p.runs} times each way, in turns. We put the {p.runs} savings in order and left off the two
                lowest and two highest. The true middle is inside what’s left about 96 times in 100.
              </dd>
              <dt>What could be wrong</dt>
              <dd>
                It counts the processor’s energy, not the screen or the disk. Another computer would give another
                number. How often it runs isn’t measured.
              </dd>
            </dl>
          </HowWeKnow>
        </p>
      )}
      {good && may && many > 1 && (
        <p>To get a ticket you can share, prove one fix at a time. Then it says which fix did it.</p>
      )}
      {p.answer === 'worse' && onUndo && (
        <p>
          <button type="button" className="btn small" onClick={onUndo}>
            Undo this fix
          </button>
        </p>
      )}
      {share && torn && (
        <div className="box stack" style={{ gap: 14 }}>
          <h3>Share it, or don’t</h3>
          <p>The picture shows the numbers above. {file ? 'The file’s name is left out unless you turn it on.' : ''}</p>
          {file && (
            <label className="line" style={{ alignItems: 'center' }}>
              <input
                type="checkbox"
                checked={name}
                onChange={(e) => setName(e.target.checked)}
                style={{ width: 24, height: 24 }}
              />
              Show the file’s name
            </label>
          )}
          <div className="line">
            <button type="button" className="btn small" onClick={save}>
              Save the picture
            </button>
            <button
              type="button"
              className="btn small"
              data-kind="line"
              onClick={() =>
                copyText(toCode(t)).then(
                  () => say('Copied. Paste it on the Clubs page.'),
                  () => say('Your browser didn’t let us copy.'),
                )
              }
            >
              Copy the ticket code
            </button>
          </div>
          <p aria-live="polite">
            {said ||
              'With the ticket code you can add this proof to a club, or show it to everybody on the Clubs page.'}
          </p>
        </div>
      )}
    </div>
  );
}
