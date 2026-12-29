'use client';
import { useEffect, useRef, useState } from 'react';
import { FUELS, MIX, SEA } from '@/content/learn';
import { tick } from '@/lib/sound';
import { Shapes } from './Shapes';
const grams = Object.fromEntries(FUELS.map((f) => [f.id, f.grams])),
  /** The same facts as in the lessons above, so nothing here needs a source of its own. */
  ASKS = [
    {
      ask: 'Which one lets out the most CO₂ for the same power?',
      say: ['Gas', 'Coal', 'Nuclear'],
      right: 1,
      why: `Coal: ${grams.coal} grams for each kilowatt-hour. Gas is ${grams.gas}, nuclear ${grams.nuclear}.`,
    },
    {
      ask: 'How much of Virginia’s electricity came from the sun in 2024?',
      say: [`${MIX.solar} of 100 parts`, '25 of 100 parts', '45 of 100 parts'],
      right: 0,
      why: `Only ${MIX.solar}. Gas made ${MIX.gas}, and ${MIX.bought} came from other states.`,
    },
    {
      ask: 'How much can the sea at Hampton Roads rise in ten years?',
      say: ['Half an inch', '1 inch', `${SEA.inches} inches`],
      right: 2,
      why: `Up to ${SEA.inches} inches. That’s the fastest on the East Coast, and the land sinks there too.`,
    },
    {
      ask: 'In well-known projects, how many checks had already passed before?',
      say: ['1 in 1,000', '1 in 13', '1 in 2'],
      right: 1,
      why: '1 in 13. Nothing had changed, and the computer did it all again.',
    },
    {
      ask: 'We measured three clever fixes on our sample. How many really helped?',
      say: ['One', 'Two', 'All three'],
      right: 0,
      why: 'One. That’s why we measure, and don’t only guess.',
    },
  ];
/** Five questions about the five lessons. Nothing is saved or sent. */
export function Quiz() {
  const [at, setAt] = useState(0),
    [picks, setPicks] = useState<number[]>([]),
    top = useRef<HTMLHeadingElement>(null),
    moved = useRef(false),
    q = ASKS[at],
    pick = picks[at],
    good = picks.filter((p, i) => p === ASKS[i]!.right).length;
  // The next question is read out, and the Tab key goes on from there.
  useEffect(() => {
    if (moved.current) top.current?.focus({ preventScroll: true });
  }, [at]);
  const go = (to: number) => {
    moved.current = true;
    setAt(to);
    if (!to) setPicks([]);
  };
  return (
    <section className="quiz" id="quiz" aria-label="What do you still know?">
      <ol className="quiz-dots" aria-label={`${good} right so far`}>
        {ASKS.map((a, i) => (
          <li
            key={a.ask}
            data-is={picks[i] === undefined ? (i === at ? 'now' : undefined) : picks[i] === a.right ? 'yes' : 'no'}
          />
        ))}
      </ol>
      <div className="quiz-card" key={at}>
        {q ? (
          <>
            <h2 ref={top} tabIndex={-1}>
              {q.ask}
            </h2>
            <div className="quiz-says">
              {q.say.map((s, i) => (
                <button
                  key={s}
                  type="button"
                  aria-disabled={pick !== undefined}
                  data-is={pick === undefined ? undefined : i === q.right ? 'yes' : i === pick ? 'no' : 'off'}
                  onClick={() => {
                    if (pick !== undefined) return;
                    setPicks([...picks, i]);
                    tick();
                  }}
                >
                  {s}
                  {pick !== undefined && i === q.right && <b>Right</b>}
                  {pick === i && i !== q.right && <b>Not this one</b>}
                </button>
              ))}
            </div>
            <p className="quiz-why" aria-live="polite">
              {pick !== undefined && q.why}
            </p>
            <button type="button" className="btn small" hidden={pick === undefined} onClick={() => go(at + 1)}>
              {at + 1 < ASKS.length ? 'Next question' : 'How did I do?'}
            </button>
          </>
        ) : (
          <>
            <h2 ref={top} tabIndex={-1}>
              {good} of {ASKS.length} right.
            </h2>
            <p className="big">
              {good === ASKS.length
                ? 'You know it all. Now find some repeats.'
                : good > 2
                  ? 'Good. The lessons above have the rest.'
                  : 'The lessons above have the answers. Play with them and try again.'}
            </p>
            <button type="button" className="btn small" onClick={() => go(0)}>
              Again
            </button>
            {good > 0 && <Shapes count={good * 8} ground="#1a2329" />}
          </>
        )}
      </div>
    </section>
  );
}
