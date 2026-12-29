'use client';
import { bestWindow, clock, hourOf } from '@cs/grid';
import { miles, MILE_SOURCE, twoDigits } from '@cs/energy';
import { useEffect, useState } from 'react';
import { APPLIANCES } from '@/content/appliances';
import { store } from '@/lib/env';
import { noAdvice, WORTH, aheadLabel, gridCell } from '@/lib/grid';
import { tick } from '@/lib/sound';
import { gramWords } from '@/lib/ticket';
import { useCell } from '@/lib/use';
import { Away } from './Away';
import { HowWeKnow } from './HowWeKnow';
import { HomeDay } from './HomeDay';
import { Each, Pile, usePiles } from './Pile';
import { Segment } from './Segment';
import { Said } from './Said';
import { Veil } from './Veil';
const CROWD = [
  ['A street', 40],
  ['A school’s families', 900],
  ['A town', 15000],
] as const;
/** Would it run while people sleep? */
const atNight = (at: string, hours: number) => hourOf(at) < 8 || hourOf(at) + hours > 22;
/** “5 AM” never breaks between the number and its AM. */
const tied = (t: string | Date) => clock(t).replace(' ', '\u00a0');
/** The cleanest start that keeps people safe: things that shouldn't run while you sleep only get daytime hours. */
export function bestStart(h: readonly { at: string; grams: number }[], hours: number, awake: boolean) {
  const v = h.map((x) => x.grams);
  let best = { start: -1, average: Infinity };
  for (let i = 0; i + hours <= h.length; i++) {
    if (awake && atNight(h[i]!.at, hours)) continue;
    const a = bestWindow(v.slice(i), hours, hours)!.now;
    if (a < best.average - 1e-9) best = { start: i, average: a };
  }
  return best;
}
export function HomeTool() {
  const s = useCell(gridCell),
    [id, setId] = useState('dishwasher'),
    [hour, setHour] = useState(0),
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
    at = best.start >= 0 ? h[best.start]!.at : h[0]!.at,
    /** The hour can be clean and still be the wrong one for a dryer. */
    asleep = a.awake && atNight(h[0]!.at, use.hours);
  // The hour you're looking at. It starts now, and you can drag it anywhere.
  const cost = ok
      ? Array.from({ length: h.length - Math.ceil(use.hours) + 1 }, (_, i) =>
          Math.round(
            use.kwh *
              bestWindow(
                h.slice(i).map((x) => x.grams),
                use.hours,
                use.hours,
              )!.now,
          ),
        )
      : [],
    pick = Math.min(hour, Math.max(0, cost.length - 1)),
    here = cost[pick] ?? 0,
    low = best.start >= 0 ? cost[best.start]! : here,
    most = Math.max(1, ...cost),
    each = [1, 2, 5, 10, 20, 50, 100].find((x) => most / x < 6000) ?? 200;
  const none = noAdvice(s);
  usePiles(`${here} ${low} ${each}`, 0.7);
  return (
    <>
      <header className="sky sky-home" data-asking={s.asking ? '' : undefined} data-lights="" data-sky="dark">
        <div className="home-pick">
          <h1>At home</h1>
          <Segment
            items={[
              { name: 'Code', href: '/clean-hours' },
              { name: 'At home', href: '/home' },
            ]}
            at={1}
            label="What are you timing?"
          />
          <h2 id="what">What are you running?</h2>
          <div className="things">
            {APPLIANCES.map((x) => (
              <button key={x.id} type="button" className="thing" aria-pressed={x.id === id} onClick={() => setId(x.id)}>
                {x.name}
              </button>
            ))}
          </div>
        </div>
        <div className="home-pile" style={{ '--full': here / most } as React.CSSProperties}>
          <Pile n={Math.round(here / each)} hot={s.asking ? 0 : Math.round(Math.max(0, here - low) / each)} />
        </div>
        <div className="home-say">
          <p className="home-big">
            <b className="num">{here.toLocaleString('en-US')}</b> grams of CO₂ in Virginia if you start at{' '}
            {pick ? clock(h[pick]!.at) : 'this hour'}
          </p>
          <div aria-live="polite">
            {!ok ? (
              <p className="warn">
                Type an energy use between 0.1 and 200 kWh, and a time between half an hour and 24 hours.
              </p>
            ) : best.start < 0 ? (
              <p className="warn">
                That takes too long to fit between 8 AM and 10 PM, and it shouldn’t run while you’re asleep.
              </p>
            ) : (
              <h2>
                <Said>
                  {none
                    ? none
                    : asleep
                      ? `Not at this hour. Start it at ${tied(at)}${level ? ', the cleanest time while you’re awake' : `. That saves about ${twoDigits(save)} g`}.`
                      : best.start === 0 || save <= 0
                        ? 'Now is the best time.'
                        : level
                          ? `Now is about as good as any time. The cleanest start is ${tied(at)}, and it saves about ${twoDigits(save)}\u00a0g.`
                          : `Start it at ${tied(at)}. That saves about ${twoDigits(save)}\u00a0g.`}
                </Said>
              </h2>
            )}
          </div>
          <p>
            {save > 0.5 && (
              <>
                That’s like driving{' '}
                {miles(save) < 0.1 ? 'less than a tenth of a mile' : `${twoDigits(miles(save))} miles`}.{' '}
              </>
            )}
            <Away />
            <span className="tag">{aheadLabel(s)}</span>{' '}
            {ok && best.start >= 0 && (
              <HowWeKnow title="The saving, step by step">
                <dl>
                  <dt>Starting now</dt>
                  <dd>
                    {twoDigits(use.kwh)} kWh × {Math.round(now)}&nbsp;g = {twoDigits(use.kwh * now)} g
                  </dd>
                  <dt>Starting at {clock(at)}</dt>
                  <dd>
                    {twoDigits(use.kwh)} kWh × {Math.round(best.average)}&nbsp;g = {twoDigits(use.kwh * best.average)} g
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
            )}
          </p>
          {a.note && <p>{a.note}</p>}
        </div>
        {cost.length > 1 && (
          <label className="home-hour">
            <span>
              Drag the {a.name.toLowerCase()} to another hour. <b>{pick ? clock(h[pick]!.at) : 'Now'}</b>
            </span>
            <input
              type="range"
              min={0}
              max={cost.length - 1}
              value={pick}
              aria-valuetext={`${pick ? clock(h[pick]!.at) : 'Now'}, ${here} grams`}
              style={
                { '--at': pick / (cost.length - 1), '--best': best.start / (cost.length - 1) } as React.CSSProperties
              }
              onChange={(e) => {
                setHour(e.target.valueAsNumber);
                tick();
              }}
            />
            <small className="quiet">
              <Each what="gram" many="grams" of={each} />.{' '}
              {a.awake && atNight(h[pick]!.at, use.hours)
                ? 'Most people sleep then, so don’t start it at this hour.'
                : here > low
                  ? 'The orange ones go away at the cleanest hour.'
                  : 'This is the cleanest hour you can pick.'}
            </small>
          </label>
        )}
        <Veil />
      </header>
      <div className="sheetpage">
        <section className="two" aria-label="Your own machine">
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
        {!none && <HomeDay hours={h} mine={mine} at={id} label={aheadLabel(s)} onPick={setId} />}
        {ok && save > 0.5 && (
          <section className="stack">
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
        <Veil />
      </div>
    </>
  );
}
