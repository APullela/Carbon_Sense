'use client';
import { useEffect, useRef, useState } from 'react';
import { dots, maySkip, round, why, type Seen, type Turn } from '@/lib/begate';
import { many } from '@/lib/count';
import { tick } from '@/lib/sound';
/** The files of a check as a picture: the same dots mean the same files. */
function Files({ code }: { code: string }) {
  return (
    <svg className="bg-files" viewBox="0 0 50 50" aria-hidden="true">
      {dots(code).map((on, i) => (
        <circle key={i} cx={(i % 5) * 10 + 5} cy={Math.floor(i / 5) * 10 + 5} r="4" data-on={on ? '' : undefined} />
      ))}
    </svg>
  );
}
type Pick = { skip: boolean; right: boolean; why: string };
/** A round of twelve checks. You do what our gate does, and see that only a pass counts. Nothing is saved or sent. */
export function BeGate() {
  const [turns, setTurns] = useState<Turn[]>([]),
    [seen, setSeen] = useState<Seen[]>([]),
    [picks, setPicks] = useState<Pick[]>([]),
    end = useRef<HTMLHeadingElement>(null),
    now = turns[picks.length],
    last = picks.at(-1),
    good = picks.filter((p) => p.right).length,
    over = turns.length > 0 && !now;
  // The codes are made by chance, so the server can't know them.
  useEffect(() => setTurns(round()), []);
  useEffect(() => {
    if (over) end.current?.focus({ preventScroll: true });
  }, [over]);
  const choose = (skip: boolean) => {
      if (!now) return;
      setPicks([...picks, { skip, right: skip === maySkip(seen, now), why: why(seen, now) }]);
      if (!skip)
        setSeen(
          seen.some((s) => s.files === now.files) ? seen.map((s) => (s.files === now.files ? now : s)) : [...seen, now],
        );
      tick();
    },
    slipped = picks.filter((p) => p.skip && !p.right).length,
    again = picks.filter((p) => !p.skip && !p.right).length,
    stopped = picks.filter((p) => p.skip && p.right).length;
  return (
    <section className="bg" id="be-the-gate" aria-labelledby="bg-h">
      <div className="bg-top">
        <h2 id="bg-h">Be the gate</h2>
        <p>
          Twelve checks arrive. Skip one only if the same files have already passed. The same dots mean the same files.
        </p>
        <ol className="quiz-dots" aria-label={`${good} right so far`}>
          {Array.from({ length: 12 }, (_, i) => (
            <li key={i} data-is={picks[i] ? (picks[i].right ? 'yes' : 'no') : i === picks.length ? 'now' : undefined} />
          ))}
        </ol>
      </div>
      <div className="bg-now">
        {over ? (
          <div className="bg-end">
            <h3 ref={end} tabIndex={-1}>
              {good} of {turns.length} right.
            </h3>
            <p>
              You stopped {many(stopped, 'repeat')}
              {again > 0 && `, ran ${many(again, 'repeat')} again`}
              {slipped > 0 && `, and let ${many(slipped, 'change')} through that nobody had checked`}.
              {slipped > 0
                ? ' That’s the bad mistake. When our gate isn’t sure, it runs the check.'
                : again > 0
                  ? ' That’s the harmless mistake. It only costs power.'
                  : ' Our gate would do exactly the same.'}
            </p>
            <button
              type="button"
              className="btn small"
              onClick={() => {
                setTurns(round());
                setSeen([]);
                setPicks([]);
              }}
            >
              Play again
            </button>
          </div>
        ) : (
          <>
            <div className="bg-check" key={picks.length}>
              {now && <Files code={now.files} />}
              <p>
                Check {picks.length + 1} <code>{now?.files ?? '······'}</code>
              </p>
            </div>
            <div className="bg-do">
              <button type="button" className="btn" onClick={() => choose(false)}>
                Run it
              </button>
              <button type="button" className="btn" data-kind="line" onClick={() => choose(true)}>
                Skip it
              </button>
            </div>
          </>
        )}
        <p className="bg-why" aria-live="polite" data-is={last ? (last.right ? 'yes' : 'no') : undefined}>
          {last ? (
            <>
              <b>{last.right ? 'Right.' : last.skip ? 'That one had to run.' : 'That was a repeat.'}</b> {last.why}
            </>
          ) : (
            'This is the first one, so nothing has passed yet.'
          )}
        </p>
      </div>
      <div className="bg-seen">
        <h3>What ran so far</h3>
        {seen.length === 0 && <p className="vh">Nothing yet.</p>}
        <ul>
          {seen.map((s) => (
            <li key={s.files} data-is={s.passes ? 'yes' : 'no'}>
              <Files code={s.files} />
              <code>{s.files}</code> <b>{s.passes ? 'Passed' : 'Failed'}</b>
            </li>
          ))}
          {/* A round has five sets of files. Their empty places show that something will come here. */}
          {Array.from({ length: 5 - seen.length }, (_, i) => (
            <li key={i} data-is="free" aria-hidden="true">
              <Files code="000000" />
              <code>······</code> <b>Free</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
