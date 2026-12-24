'use client';
import { bestWindow, clock, hourOf } from '@cs/grid';
import { miles, MILE_SOURCE, twoDigits } from '@cs/energy';
import { useEffect, useState } from 'react';
import { APPLIANCES, PHOTO } from '@/content/appliances';
import { store } from '@/lib/env';
import { OLD, tooOld, WORTH, aheadLabel, gridCell } from '@/lib/grid';
import { gramWords } from '@/lib/ticket';
import { useCell } from '@/lib/use';
import { Flap } from './Flap';
import { HowWeKnow } from './HowWeKnow';
import { Thing } from './Thing';
import { Strip, Stretched } from './Strip';
import { Versus } from './Versus';
const CROWD = [
  ['A street', 40],
  ['A school’s families', 900],
  ['A town', 15000],
] as const;
/** The cleanest start that keeps people safe: things that shouldn't run while you sleep only get daytime hours. */
export function bestStart(h: readonly { at: string; grams: number }[], hours: number, awake: boolean) {
  const v = h.map((x) => x.grams);
  let best = { start: -1, average: Infinity };
  for (let i = 0; i + hours <= h.length; i++) {
    const t = hourOf(h[i]!.at);
    if (awake && (t < 8 || t + hours > 22)) continue;
    const a = bestWindow(v.slice(i), hours, hours)!.now;
    if (a < best.average - 1e-9) best = { start: i, average: a };
  }
  return best;
}
export function HomeTool() {
  const s = useCell(gridCell),
    [id, setId] = useState('dishwasher'),
    [mine, setMine] = useState<Record<string, { kwh: number; hours: number }>>({}),
    a = APPLIANCES.find((x) => x.id === id)!,
    use = mine[id] ?? { kwh: a.kwh, hours: a.hours },
    h = s.grid.next24;
  useEffect(() => {
    try {
      setMine((JSON.parse(store.get('cs-home') ?? '{}') as typeof mine | null) ?? {});
    } catch {
      /* start fresh */
    }
  }, []);
  const change = (o: Partial<typeof use>) => {
      const n = { ...mine, [id]: { ...use, ...o } };
      setMine(n);
      store.set('cs-home', JSON.stringify(n));
    },
    ok = use.kwh > 0 && use.kwh <= 200 && use.hours > 0 && use.hours <= 24,
    best = ok ? bestStart(h, use.hours, a.awake) : { start: -1, average: 0 },
    now = ok
      ? bestWindow(
          h.map((x) => x.grams),
          use.hours,
          use.hours,
        )!.now
      : 0,
    save = best.start < 0 ? 0 : use.kwh * (now - best.average),
    level = ((now - best.average) / now) * 100 < WORTH,
    at = best.start >= 0 ? h[best.start]!.at : h[0]!.at;
  return (
    <>
      <section className="stack" aria-labelledby="what">
        <h2 id="what">What are you running?</h2>
        <div className="things">
          {APPLIANCES.map((x) => (
            <button key={x.id} type="button" className="thing" aria-pressed={x.id === id} onClick={() => setId(x.id)}>
              <Thing name={PHOTO[x.id]!} />
              {x.name}
            </button>
          ))}
        </div>
        <div className="line" style={{ alignItems: 'end' }}>
          <label className="field" style={{ width: 190 }}>
            kWh for one use
            <input
              type="number"
              min="0.1"
              max="200"
              step="0.1"
              value={Number.isFinite(use.kwh) ? use.kwh : ''}
              onChange={(e) => change({ kwh: e.target.valueAsNumber })}
            />
          </label>
          <label className="field" style={{ width: 190 }}>
            Hours it takes
            <input
              type="number"
              min="0.5"
              max="24"
              step="0.5"
              value={Number.isFinite(use.hours) ? use.hours : ''}
              onChange={(e) => change({ hours: e.target.valueAsNumber })}
            />
          </label>
          {mine[id] && (
            <button
              type="button"
              className="btn small"
              data-kind="line"
              onClick={() => {
                const n = { ...mine };
                delete n[id];
                setMine(n);
                store.set('cs-home', JSON.stringify(n));
              }}
            >
              Use our number
            </button>
          )}
        </div>
        <p>
          {a.source}{' '}
          <a href={a.url} target="_blank" rel="noreferrer">
            Where it’s from
          </a>
        </p>
      </section>
      <section className="night verdict" aria-live="polite">
        {!ok ? (
          <p className="warn">
            Type an energy use between 0.1 and 200 kWh, and a time between half an hour and 24 hours.
          </p>
        ) : best.start < 0 ? (
          <p className="warn">
            That takes too long to fit between 8 AM and 10 PM, and it shouldn’t run while you’re asleep.
          </p>
        ) : (
          <>
            <div className="stack">
              <Flap text={best.start === 0 || level ? 'NOW' : clock(at)} size={92} />
              <h2 style={{ fontSize: 42 }}>
                {tooOld(s)
                  ? OLD
                  : best.start === 0 || save <= 0
                    ? 'Now is the best time.'
                    : level
                      ? `Now is about as good as any time. The cleanest start is ${clock(at)}, and it saves about ${twoDigits(save)} g of CO₂.`
                      : `Start it at ${clock(at)}. That saves about ${twoDigits(save)} g of CO₂.`}
              </h2>
              <p style={{ fontSize: 21 }}>
                {save > 0.5 && (
                  <>
                    That’s like driving{' '}
                    {miles(save) < 0.1 ? 'less than a tenth of a mile' : `${twoDigits(miles(save))} miles`}.{' '}
                  </>
                )}
                {save < 200 && 'One use is small, and we’d rather tell you than pretend.'}{' '}
                <span className="tag">{aheadLabel(s)}</span>{' '}
                <HowWeKnow title="The saving, step by step">
                  <dl>
                    <dt>Starting now</dt>
                    <dd>
                      {twoDigits(use.kwh)} kWh × {Math.round(now)}&nbsp;g = {twoDigits(use.kwh * now)} g
                    </dd>
                    <dt>Starting at {clock(at)}</dt>
                    <dd>
                      {twoDigits(use.kwh)} kWh × {Math.round(best.average)}&nbsp;g = {twoDigits(use.kwh * best.average)}{' '}
                      g
                    </dd>
                    <dt>Miles</dt>
                    <dd>
                      Grams ÷ 400. <a href={MILE_SOURCE}>EPA</a> says a typical car puts out about 400 grams a mile from
                      its tailpipe.
                    </dd>
                    <dt>What could be wrong</dt>
                    <dd>
                      The grid numbers are an estimate, and your machine may use more or less. Moving a load lowers its
                      share of the average. What it really changes depends on which power plant turns down.
                    </dd>
                  </dl>
                </HowWeKnow>
              </p>
              {a.note && <p className="warn">{a.note}</p>}
            </div>
            {best.start > 0 && save > 0 && (
              <Versus
                a={{ grams: use.kwh * now, name: 'Now' }}
                b={{ grams: use.kwh * best.average, name: clock(at) }}
              />
            )}
          </>
        )}
      </section>
      {ok && best.start >= 0 && (
        <section className="stack" aria-label="The next 24 hours">
          <Strip grid={s.grid} from={best.start} length={use.hours} />
          <Stretched grid={s.grid} />
          <p>
            <span className="tag">{aheadLabel(s)}</span>
          </p>
        </section>
      )}
      {ok && save > 0.5 && (
        <section className="stack night burn">
          <h2>If everyone did</h2>
          <p>The same change, once each, on the same day.</p>
          <table className="plain" style={{ maxWidth: 760, fontSize: 21 }}>
            <thead>
              <tr>
                <th scope="col">Who</th>
                <th scope="col">Homes</th>
                <th scope="col">Saved</th>
              </tr>
            </thead>
            <tbody>
              {CROWD.map(([w, n]) => (
                <tr key={w}>
                  <th scope="row" style={{ fontWeight: 650 }}>
                    {w}
                  </th>
                  <td className="num">{n.toLocaleString('en-US')}</td>
                  <td className="num">{gramWords(save * n, save * n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <span className="tag">Estimate</span> The numbers of homes are round examples, not counts of a real place.
          </p>
        </section>
      )}
    </>
  );
}
