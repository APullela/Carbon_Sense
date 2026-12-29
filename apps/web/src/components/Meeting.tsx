'use client';
import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { FRESH, LENGTHS, MEETING, PLAN, readMeeting, STEPS, where, type Meeting as Plan } from '@/content/meeting';
import { store } from '@/lib/env';
import { Sheet } from './Sheet';

/** A first meeting in five steps, with a clock. It goes on while you are on another page, because the browser remembers when it began. */
export function Meeting() {
  const [plan, setPlan] = useState<Plan>(FRESH),
    [now, setNow] = useState(0),
    ms = plan.ran + (plan.from ? Math.max(0, now - plan.from) : 0),
    { step, done, left, ends } = where(plan.length, ms),
    begun = ms > 0 || plan.from > 0,
    over = step === STEPS.length,
    one = STEPS[Math.min(step, STEPS.length - 1)]!;
  useEffect(() => {
    const t = Date.now();
    setNow(t);
    setPlan(readMeeting(store.get(MEETING), t));
    // This part comes after the page has asked whether clubs are open, too late for the browser to go to it by itself.
    if (location.hash === '#meeting') document.getElementById('meeting')?.scrollIntoView();
  }, []);
  useEffect(() => {
    if (!plan.from || over) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [plan.from, over]);
  const to = (p: Plan) => {
    setNow(Date.now());
    setPlan(p);
    store.set(MEETING, JSON.stringify(p));
  };
  return (
    <section className="meet" id="meeting" aria-labelledby="meet-h">
      <div className="meet-head">
        <h2 id="meet-h">Run your first meeting</h2>
        <p>Five steps with a clock, to put on the big screen. The minutes are only our suggestion.</p>
      </div>
      <div className="meet-card">
        <div className="meet-now">
          <p className="meet-clock num" role="timer" aria-label={over ? 'Time is up' : 'Time left in this step'}>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </p>
          <div className="meet-say">
            <div aria-live="polite">
              <h3>{over ? 'That was the meeting' : one.name}</h3>
              <p>{over ? 'Keep the six letters of your club, and meet again.' : one.what}</p>
            </div>
            {!over && one.go && (
              <Link href={one.path} className="how" prefetch={false}>
                {one.go}
              </Link>
            )}
            {!over && 'also' in one && (
              <Link href={one.also.path} className="how" prefetch={false}>
                {one.also.go}
              </Link>
            )}
          </div>
        </div>
        <div className="meet-keys">
          {begun ? (
            <>
              {!over && (
                <>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      to(plan.from ? { ...plan, from: 0, ran: ms } : { ...plan, from: Date.now(), ran: plan.ran })
                    }
                  >
                    {plan.from ? 'Pause' : 'Go on'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    data-kind="line"
                    onClick={() => to({ ...plan, from: plan.from && Date.now(), ran: ends })}
                  >
                    Next step
                  </button>
                </>
              )}
              <button
                type="button"
                className={over ? 'btn' : 'how'}
                onClick={() => to({ ...FRESH, length: plan.length })}
              >
                Start over
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => to({ ...plan, from: Date.now(), ran: 0 })}>
                Start the clock
              </button>
              <fieldset className="pills">
                <legend className="vh">How long is the meeting?</legend>
                {LENGTHS.map((n) => (
                  <label key={n}>
                    <input
                      type="radio"
                      name="meet-long"
                      checked={plan.length === n}
                      onChange={() => to({ ...FRESH, length: n })}
                    />
                    <span>{n} minutes</span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </div>
        <ol className="meet-road">
          {STEPS.map((s, i) => (
            <li
              key={s.name}
              style={{ '--min': PLAN[plan.length][i], '--p': i < step ? 1 : i === step ? done : 0 } as CSSProperties}
              aria-current={begun && i === step ? 'step' : undefined}
            >
              <i aria-hidden="true" />
              <b>{s.name}</b>
              <span className="num">{PLAN[plan.length][i]} min</span>
            </li>
          ))}
        </ol>
      </div>
      <Sheet length={plan.length} />
    </section>
  );
}
