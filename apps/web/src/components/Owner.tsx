'use client';
import { useRef, useState } from 'react';
import { ask } from '@/lib/ask';
import type { ClubTicket } from '@/lib/server/clubs';
import { energy, pct, ruleName, shown } from '@/lib/ticket';
type Lists = { waiting: ClubTicket[]; front: ClubTicket[] };
/** The words stay in this tab's memory. They are never saved, so closing the tab signs the owner out. */
export function Owner() {
  const [key, setKey] = useState(''),
    [lists, set] = useState<Lists | null>(null),
    [said, say] = useState(''),
    busy = useRef(false),
    head = useRef<HTMLHeadingElement>(null);
  const go = async (what: { do: 'list' } | { do: 'show' | 'remove'; id: string }, done: string) => {
    if (busy.current) return;
    busy.current = true;
    const r = await ask<Lists>('/api/tickets/owner', { ...what, key: key.trim() });
    busy.current = false;
    if (!r.ok) {
      say(r.words);
      return;
    }
    set(r.value);
    say(done);
    if (what.do !== 'list') head.current?.focus();
  };
  const row = (t: ClubTicket, waits: boolean) => {
    const s = shown(t);
    return (
      <li key={t.id} className="box stack" style={{ gap: 12 }}>
        <h3>{ruleName(t.rule)}</h3>
        <p className="num">
          {energy(t.before, s.proof)} before, {energy(t.after, s.proof)} after. {pct(t.percent)} less, over {t.count}{' '}
          runs each. {t.how === 'measured' ? 'Measured' : 'Estimated'} on: {t.machine}.
        </p>
        <p className="line">
          {waits && (
            <button
              type="button"
              className="btn small"
              onClick={() => void go({ do: 'show', id: t.id }, 'It’s on the front page now.')}
            >
              Show it
            </button>
          )}
          <button
            type="button"
            className="btn small"
            data-kind="line"
            onClick={() => void go({ do: 'remove', id: t.id }, 'It’s deleted.')}
          >
            Delete it
          </button>
        </p>
      </li>
    );
  };
  return (
    <>
      {!lists && (
        <form
          className="stack"
          style={{ gap: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (key.trim()) void go({ do: 'list' }, '');
          }}
        >
          <label className="field">
            The words you put in OWNER_KEY
            <input
              type="password"
              className="text"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <p>
            <button type="submit" className="btn">
              Open the list
            </button>
          </p>
        </form>
      )}
      {lists && (
        <>
          <section className="stack">
            <h2 ref={head} tabIndex={-1}>
              Waiting for you
            </h2>
            {lists.waiting.length ? (
              <ul className="shared">{lists.waiting.map((t) => row(t, true))}</ul>
            ) : (
              <p>Nothing is waiting.</p>
            )}
          </section>
          <section className="stack night">
            <h2>On the front page</h2>
            <p>The newest four show there.</p>
            {lists.front.length ? (
              <ul className="shared">{lists.front.map((t) => row(t, false))}</ul>
            ) : (
              <p>Nothing is there yet.</p>
            )}
          </section>
        </>
      )}
      <p aria-live="polite">{said}</p>
    </>
  );
}
