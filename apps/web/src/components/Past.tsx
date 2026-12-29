'use client';
import { useEffect, useState } from 'react';
import { dayAt, forgetLooks, keepLook, ran, turn, type Look } from '@/lib/past';
import { share, type Answer } from './RepeatFinder';

const day = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }),
  TITLE = { less: 'Fewer repeats than on', more: 'More repeats than on', same: 'About the same as on' };
const named = (on: string) => day.format(new Date(`${on}T12:00`));
/** Did it get better since the last look? Each day somebody looks at a project leaves one line, only in this browser. */
export function Past({ a }: { a: Answer }) {
  const [all, set] = useState<Look[]>([]);
  useEffect(() => {
    // An old answer isn't today's, and half an answer would look like a change.
    if (a.from || a.cut || !a.checks.length) return set([]);
    set(
      keepLook(a.repo, {
        on: dayAt(new Date()),
        of: a.checks.length,
        repeats: a.repeats.length,
        stopped: a.stopped.size,
      }),
    );
  }, [a]);
  if (!all.length) return null;
  if (all.length < 2)
    return (
      <p className="past-first">
        Your browser keeps today’s number. Look again in a week, and you’ll see here whether it changed.
      </p>
    );
  const top = Math.max(...all.map((l) => l.repeats / l.of), 0.01);
  return (
    <section className="after-which" id="past">
      <div>
        <h2>
          {TITLE[turn(all)]} {named(all[0]!.on)}
        </h2>
        <p>
          One line for each day you looked. We read the newest checks each time, so some can be in two lines. Only this
          browser has them.
        </p>
        <button
          type="button"
          className="how"
          onClick={() => {
            forgetLooks(a.repo);
            set([]);
          }}
        >
          Forget these
        </button>
      </div>
      <ol>
        {all.map((l) => (
          <li key={l.on}>
            <h3>{named(l.on)}</h3>
            <p>
              <b className="num">{share(ran(l), l.of)}</b> ran twice, {ran(l)} of {l.of}
              {l.stopped > 0 && `. The gate stopped ${l.stopped}`}
            </p>
            <div className="past-bar" aria-hidden="true">
              <i style={{ width: `${(ran(l) / l.of / top) * 100}%` }} />
              <i data-stopped="" style={{ width: `${(l.stopped / l.of / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
