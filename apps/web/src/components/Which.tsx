import { useMemo } from 'react';
import { many } from '@/lib/count';
import { which } from '@/lib/which';
import { eventName, type Answer } from './RepeatFinder';

const ROWS = 5;
/** The same answer, taken apart: one row for each check of the project, one dot for each time it ran. */
export function Which({ a }: { a: Answer }) {
  const { all, most } = useMemo(() => which(a), [a]),
    rows = all.filter((x) => x.repeats).slice(0, ROWS),
    rest = all.length - rows.length,
    n = a.repeats.length;
  if (!rows.length) return null;
  return (
    <section className="after-which" id="which">
      <div>
        <h2>{all.length === 1 ? 'When did it repeat?' : 'Which check repeats most?'}</h2>
        <p>
          One dot is one run, the oldest first. The orange ones were repeats.
          {most && n > 1 && (
            <>
              {' '}
              {most.n === n ? (n === 2 ? 'Both' : `All ${n}`) : `${most.n} of the ${n}`} ran because of{' '}
              {eventName(most.event)}.
            </>
          )}
        </p>
      </div>
      <ol>
        {rows.map((x) => (
          <li key={x.path}>
            <h3 translate="no">{x.name}</h3>
            <p>
              <b className="num">{x.repeats}</b> of {many(x.runs.length, 'run')}
            </p>
            <div className="which-dots" aria-hidden="true">
              {x.runs.map((hot, i) => (
                <i key={i} data-hot={hot || undefined} />
              ))}
            </div>
          </li>
        ))}
      </ol>
      {rest > 0 && (
        <p className="which-rest">
          {many(rest, 'other check')}{' '}
          {all.length - all.filter((x) => x.repeats).length === rest ? 'never repeated' : 'repeated less, or never'}.
        </p>
      )}
    </section>
  );
}
