'use client';
import Link from 'next/link';
import { bestWindow, clock, hourOf, hoursUntil, type Fuel } from '@cs/grid';
import { miles, twoDigits } from '@cs/energy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { APPLIANCES } from '@/content/appliances';
import { RUN } from '@/content/helper';
import { GIVE, STOPS } from '@/content/stops';
import { clamp, moved, stillPlease, store } from '@/lib/env';
import {
  OLD,
  tooOld,
  WORTH,
  aheadLabel,
  giveCell,
  gridCell,
  nowOf,
  pickedCabin,
  pickedCell,
  refresh,
  speak,
} from '@/lib/grid';
import { rattle } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { rideDo, stopCell, viewCell, whyCell } from '@/ride/state';
import { Command } from './Copy';
import { Dial } from './Dial';
import { GridTable, GridWhy } from './GridWhy';
import { HowWeKnow } from './HowWeKnow';
import { ThingIcon } from './Icons';
import type { ClubTicket } from '@/lib/server/clubs';
import { energy, less, pct, ruleName, shown, type Ticket } from '@/lib/ticket';
import { FlatField } from './FlatField';
import { ONE_IN } from '@/content/repeats';
import study from '@data/repeats.json';
import proofs from '@data/sample-proofs.json';
import { ALL, CI } from '@/content/studies';
import { Gauge, LeverButton, LeverLine, SmallMeter } from './Gauge';
import { Lay } from './Lay';
import { Made } from './Made';
import { Magnet } from './Magnet';
import { Strip, STRIP } from './Strip';
import { Wasted } from './Wasted';
import { Wheel } from './Wheel';

const FUEL: Record<Fuel, [string, string]> = {
  gas: ['Gas', '#EEFF00'],
  nuclear: ['Nuclear', '#FFFFFF'],
  coal: ['Coal', '#AEC000'],
  solar: ['Solar', '#6AA8FF'],
  wind: ['Wind', '#B9DAFF'],
  hydro: ['Water', '#A9D2FF'],
  other: ['Other', '#BADAFF'],
  biomass: ['Biomass', '#EEFF00'],
  oil: ['Oil', '#AEC000'],
};

/** The one fix of our sample that really helped. */
const SAMPLE = (proofs as unknown as Ticket[]).find((p) => p.proof.answer === 'proved')!;
function Start() {
  return (
    <section id="start" className="stop" data-stop="" data-ground="blue">
      <h1 className="word" data-stand="word" data-row="0" data-grow="1.18">
        {'Stop doing\nit twice'}
      </h1>
      <div className="sign" data-stand="sign" data-row="1" data-grow="1.3">
        <p className="lead">
          When people change code, computers test it. Then they test the very same files again. We find those repeats,
          stop them, and run what’s left when Virginia’s power is cleaner.
        </p>
        <div className="row" style={{ marginTop: 20 }}>
          <Magnet href="/repeats">Find repeats</Magnet>
          <LeverButton />
        </div>
        <LeverLine />
      </div>
      <Gauge />
      <Lay>
        {'Same check.\n'}
        <em>Same check.</em>
      </Lay>
    </section>
  );
}
function Now() {
  const s = useCell(gridCell),
    mix = (Object.entries(s.grid.now.mix) as [Fuel, number][]).sort((a, b) => b[1] - a[1]);
  return (
    <section id="now" className="stop" data-stop="" data-ground="paper">
      <h2 className="word" data-stand="word">
        The problem
      </h2>
      <div className="card" data-stand="card" data-row="1">
        <h3>Passed. Merged. Checked again.</h3>
        <b className="big">
          1 in {ONE_IN} <small>checks</small>
        </b>
        <p style={{ marginTop: 12 }}>
          A change passes its checks. Somebody presses merge, and a computer checks the same files again. We read{' '}
          {study.checks.toLocaleString('en-US')} checks at {study.projects} well-known projects.{' '}
          {study.repeats.toLocaleString('en-US')} were repeats like that. They ran for {study.hours} hours.
        </p>
        <p style={{ marginTop: 12 }}>
          <Link href="/repeats#study">How we counted</Link>
        </p>
      </div>
      <div className="card" data-stand="card" data-row="1">
        <h3>One is small. All of them aren’t.</h3>
        <p>
          One run took about <b>10 Wh</b> at 396 projects (<a href={CI.url}>{CI.name}</a>). For all public projects on
          GitHub, researchers estimate <b>{ALL.tonnes} tonnes</b> of CO₂ in 2024 (<a href={ALL.url}>{ALL.name}</a>).
        </p>
        <h3 style={{ margin: '20px 0 6px' }}>What powers it in Virginia</h3>
        <div className="fuelbar">
          {mix.map(([f, v]) => (
            <span key={f} title={`${FUEL[f][0]} ${v}%`} style={{ background: FUEL[f][1], flex: v }}>
              {v >= 9 && (
                <>
                  <b>{FUEL[f][0]}</b> <i>{v}%</i>
                </>
              )}
            </span>
          ))}
        </div>
        <p style={{ marginTop: 10 }}>
          About <b className="num">{Math.round(nowOf(s).grams)}&nbsp;g</b> of CO₂ per kWh at{' '}
          {clock(s.grid.next24[0]!.at)}. <span className="tag">{nowOf(s).label}</span> <GridWhy />
        </p>
      </div>
      <Lay>{'Nobody\nchose to\nrun it again'}</Lay>
    </section>
  );
}
function Clean() {
  const s = useCell(gridCell),
    p = useCell(pickedCell),
    [len, setLen] = useState(3),
    [by, setBy] = useState(-1),
    h = s.grid.next24,
    v = h.map((x) => x.grams),
    limit = by < 0 ? 24 : Math.min(24, hoursUntil(h[0]!.at, by, 24)),
    best = bestWindow(v, len, limit),
    chosen = p >= 0 ? pickedCabin(s.grid, p) : null;
  const small = best && (best.start === 0 || best.cleanerBy < WORTH),
    old = tooOld(s),
    cmd = `${RUN}${by < 0 ? '' : ` --by ${by % 12 || 12}${by < 12 ? 'am' : 'pm'}`} --for ${len}h -- npm run build`;
  return (
    <section id="clean" className="stop" data-stop="" data-ground="blue">
      <h2 className="word" data-stand="word">
        Clean hours
      </h2>
      <Wheel kind="hours" />
      <div className="card dialcard" data-stand="card" data-row="1">
        <h3>I have a job that takes</h3>
        <div className="row" style={{ gap: 26, flexWrap: 'wrap' }}>
          <Dial value={len} onChange={setLen} label="How long the job takes" />
          <label className="field" style={{ flex: '1 1 150px' }}>
            and must be done by
            <select value={by} onChange={(e) => setBy(Number(e.target.value))}>
              {[6, 8, 10, 12, 15, 17, 20, 22].map((x) => (
                <option key={x} value={x}>
                  {x === 12 ? 'Noon' : `${x % 12 || 12} ${x < 12 ? 'AM' : 'PM'}`}
                </option>
              ))}
              <option value={-1}>24 hours from now</option>
            </select>
          </label>
        </div>
        <p className="num dialsays">
          {old ? (
            OLD
          ) : !best ? (
            'That doesn’t fit before your deadline.'
          ) : (
            <>
              <b>{small ? 'Now is about as good as any time.' : `Start at ${clock(h[best.start]!.at)}.`}</b>{' '}
              {!small
                ? `It averages ${Math.round(best.average)}\u00a0g, and now ${Math.round(best.now)}.`
                : Math.round(best.now) === Math.round(best.average)
                  ? `It averages ${Math.round(best.now)}\u00a0g, like the cleanest start.`
                  : `It averages ${Math.round(best.now)}\u00a0g, and the cleanest start ${Math.round(best.average)}.`}{' '}
              <span className="tag">{aheadLabel(s)}</span>
            </>
          )}
        </p>
      </div>
      <div className="card answer" data-stand="card" data-row="2">
        <h3 aria-live="polite" style={{ fontSize: 34 }}>
          {old
            ? OLD
            : !best
              ? 'That doesn’t fit before your deadline.'
              : small
                ? 'Now is about as good as any time. Go ahead.'
                : `Start at ${clock(h[best.start]!.at)}. That’s about ${Math.round(best.cleanerBy)}% cleaner than starting now.`}
        </h3>
        {best ? (
          <p className="num">
            Starting now averages {Math.round(best.now)}&nbsp;g per kWh. The cleanest start,{' '}
            {best.start ? clock(h[best.start]!.at) : 'now'}, averages {Math.round(best.average)}.{' '}
            <span className="tag">{aheadLabel(s)}</span>
          </p>
        ) : (
          <p>Turn the dial down, or choose a later deadline.</p>
        )}
        <p style={{ marginTop: 8 }}>
          {chosen
            ? `You picked ${clock(chosen.at)} to ${clock(chosen.to)} on the wheel, at ${Math.round(chosen.grams)}\u00a0g.`
            : speak(pickedCabin(s.grid, p))}
        </p>
        {best && !small && !old && <Command text={cmd} />}
        <p style={{ marginTop: 14 }}>
          <Link href="/clean-hours">Calendar file, cron line and more</Link>
        </p>
      </div>
      <Lay at="beside">{'The wheel\nis the next\n24 hours'}</Lay>
      <Lay>{'Dishes can\nwait too'}</Lay>
    </section>
  );
}
function Home() {
  const s = useCell(gridCell),
    g = s.grid,
    h = g.next24,
    v = h.map((x) => x.grams),
    [id, setId] = useState('dishwasher'),
    [drag, setDrag] = useState<{ x: number; y: number; top: boolean } | null>(null),
    [at, setAt] = useState(-1),
    a = APPLIANCES.find((x) => x.id === id)!,
    strip = useRef<HTMLDivElement>(null),
    tray = useRef<HTMLDivElement>(null),
    start = useRef<{ x: number; y: number; id: string } | null>(null),
    /** A browser sends a click after a drag too. That one must not undo the drop. */
    dropped = useRef(false);
  const ok = (i: number) => {
    if (!a.awake) return true;
    const t = hourOf(h[i]!.at);
    return t >= 8 && t + a.hours <= 22;
  };
  const best = useMemo(() => {
    let b = { start: -1, avg: 1e9 };
    for (let i = 0; i + a.hours <= 24; i++) {
      if (!ok(i)) continue;
      const m = v.slice(i, i + a.hours).reduce((x, y) => x + y, 0) / a.hours;
      if (m < b.avg) b = { start: i, avg: m };
    }
    return b;
  }, [id, g]); // eslint-disable-line react-hooks/exhaustive-deps
  const from = at >= 0 ? Math.min(at, 24 - a.hours) : best.start,
    mean = (i: number) => v.slice(i, i + a.hours).reduce((x, y) => x + y, 0) / a.hours,
    avg = mean(from),
    nowAvg = mean(0),
    save = a.kwh * (nowAvg - avg),
    old = tooOld(s),
    level = ((nowAvg - avg) / nowAvg) * 100 < WORTH,
    answer = old
      ? OLD
      : at >= 0 && at !== best.start
        ? `${clock(h[from]!.at)} is your pick. The best is ${clock(h[best.start]!.at)}.`
        : level
          ? `now is about as good as any time.${best.start ? ` ${clock(h[from]!.at)} is the cleanest.` : ''}`
          : `start at ${clock(h[from]!.at)}.`;
  /** The hour under the pointer, on the big chart or on the one that comes along. A thing that may only run by day goes to the nearest hour it may. */
  const under = (e: { x: number; y: number }) => {
    for (const el of [tray.current, strip.current]) {
      const r = el?.querySelector('svg')?.getBoundingClientRect();
      if (!r || e.x < r.left || e.x > r.right || e.y < r.top - 40 || e.y > r.bottom + 40) continue;
      const i = clamp(Math.round((((e.x - r.left) / r.width) * STRIP.w - 24) / 38 - a.hours / 2), 0, 24 - a.hours);
      let near = -1;
      for (let k = 0; k + a.hours <= 24; k++) if (ok(k) && (near < 0 || Math.abs(k - i) < Math.abs(near - i))) near = k;
      return near;
    }
    return -1;
  };
  const up = (e: React.PointerEvent) => {
    const o = start.current;
    start.current = null;
    setDrag(null);
    if (!o || Math.hypot(e.clientX - o.x, e.clientY - o.y) < 8) return;
    dropped.current = true;
    const i = under({ x: e.clientX, y: e.clientY });
    if (i >= 0) {
      setAt(i);
      rattle((v[i]! - Math.min(...v)) / Math.max(1, Math.max(...v) - Math.min(...v)));
    }
  };
  const over = drag ? under(drag) : -1;
  return (
    <section id="home" className="stop" data-stop="" data-ground="paper">
      <h2 className="word" data-stand="word">
        At home
      </h2>
      <div className="sign" data-stand="sign" data-row="1">
        <p className="lead" style={{ maxWidth: 'none' }}>
          Clean hours work for more than code. <span className="mouse">Pick something up and drop it on an hour.</span>
          <span className="finger">Tap something to see its best time.</span>
        </p>
        <div className="things">
          {APPLIANCES.map((x) => (
            <button
              key={x.id}
              type="button"
              className="thing"
              aria-pressed={x.id === id}
              style={drag && x.id === id ? { opacity: 0.35 } : undefined}
              onClick={(e) => {
                // A key press has no pointer, so it's never the end of a drag.
                if (dropped.current && e.detail) return;
                setId(x.id);
                setAt(-1);
              }}
              onPointerDown={(e) => {
                dropped.current = false;
                start.current = { x: e.clientX, y: e.clientY, id: x.id };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) {
                  if (id !== x.id) {
                    setId(x.id);
                    setAt(-1);
                  }
                  // The chart comes in on the side where the thing isn't.
                  setDrag({ x: e.clientX, y: e.clientY, top: start.current.y > innerHeight / 2 });
                }
              }}
              onPointerUp={up}
              onPointerCancel={() => {
                start.current = null;
                setDrag(null);
              }}
            >
              <ThingIcon id={x.id} />
              {x.name}
            </button>
          ))}
        </div>
        <p className="num homesays">
          <b>{a.name}:</b> {answer}
          {save > 0.5 && !level && !old && ` That saves about ${twoDigits(save)} g of CO₂.`}
        </p>
      </div>
      <Lay at="mid">{'Pick a thing,\nthen an hour'}</Lay>
      <div className="card" data-stand="card" data-row="2" data-grow="1.05">
        <div ref={strip}>
          <Strip grid={g} from={from} length={a.hours} />
        </div>
        <h3 aria-live="polite" style={{ marginTop: 12 }}>
          {a.name}: {answer}
        </h3>
        <p>
          {save > 0.5
            ? `${clock(h[from]!.at)} saves about ${twoDigits(save)} g of CO₂ next to starting now, like driving ${miles(save) < 0.1 ? 'less than a tenth of a mile' : `${twoDigits(miles(save))} miles`}. ${save < 100 ? 'It’s small. It adds up when a whole street does it.' : ''}`
            : save < -0.5
              ? `That’s about ${twoDigits(-save)} g more than starting now.`
              : 'That’s the same as starting now.'}{' '}
          <span className="tag">{aheadLabel(s)}</span> The hills are stretched so you can see them. {a.note}
        </p>
        <p style={{ marginTop: 10 }}>
          <Link href="/home">Change the numbers</Link>
        </p>
      </div>
      <Lay>{'Don’t guess,\nmeasure it'}</Lay>
      {drag &&
        createPortal(
          <>
            <div ref={tray} className="droptray" data-top={drag.top || undefined} aria-hidden="true">
              <Strip grid={g} from={over >= 0 ? over : best.start} length={a.hours} />
              <p className="num">
                <b>
                  {over >= 0 ? `Start at ${clock(h[over]!.at)}` : `The cleanest start is ${clock(h[best.start]!.at)}`}
                </b>
                , {Math.round(mean(over >= 0 ? over : best.start))}&nbsp;g per kWh. Now it’s {Math.round(nowAvg)}.{' '}
                <span className="tag">{aheadLabel(s)}</span>
              </p>
            </div>
            <div
              aria-hidden="true"
              style={{
                position: 'fixed',
                zIndex: 70,
                left: drag.x - 40,
                top: drag.y - 40,
                width: 80,
                height: 80,
                pointerEvents: 'none',
              }}
            >
              <ThingIcon id={id} />
            </div>
          </>,
          document.body,
        )}
    </section>
  );
}
/** Tickets people chose to show here. When there are none, or the server is off, it says so. */
function Proof() {
  const [list, set] = useState<ClubTicket[]>([]);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_HELPER) return;
    fetch('/api/tickets', { signal: AbortSignal.timeout(8000) })
      .then((r) => (r.ok ? (r.json() as Promise<{ tickets: ClubTicket[] }>) : { tickets: [] }))
      .then((x) => set(x.tickets.slice(0, 3)))
      .catch(() => {
        /* the empty ticket stays */
      });
  }, []);
  return (
    <section id="proof" className="stop" data-stop="" data-ground="blue">
      <h2 className="word" data-stand="word">
        Proved
      </h2>
      <div className="sign" data-stand="sign" data-row="1">
        <p className="lead">
          A fix only counts when it’s measured. We run your code before and after, 12 times each, and tell you if
          nothing changed.
        </p>
        <div className="row" style={{ marginTop: 18 }}>
          <Magnet href="/scan#prove">Prove a fix</Magnet>
        </div>
      </div>
      <div className="card ticket" data-stand="card" data-row="1">
        {list.length ? (
          <ul>
            {list.map((t) => {
              const s = shown(t);
              return (
                <li key={t.id}>
                  <h3>{ruleName(t.rule)}</h3>
                  <p className="num">
                    {energy(t.before, s.proof)} before, {energy(t.after, s.proof)} after. {pct(t.percent)} less, over{' '}
                    {t.count} runs each. Shared by a visitor. We looked it over, but we can’t check the measurement.
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          <>
            <h3>{ruleName(SAMPLE.rule)}</h3>
            <p className="num" style={{ fontSize: 26, fontWeight: 700 }}>
              {less(SAMPLE.proof)}
            </p>
            <p>
              <span className="tag">Sample</span> We measured this one on Lemonade, our sample project,{' '}
              {SAMPLE.proof.runs} times each way.
            </p>
            <p style={{ marginTop: 10 }}>
              Nobody has shared a proof of their own yet. When you prove one, sharing it is your choice.
            </p>
          </>
        )}
        <div className="stub" aria-hidden="true" />
      </div>
      <Lay>{'12 runs\nbefore,\n12 after'}</Lay>
    </section>
  );
}
function Give() {
  const i = useCell(giveCell),
    g = GIVE[i]!;
  return (
    <section id="give" className="stop" data-stop="" data-ground="blue">
      <Wheel kind="give" />
      <h2 className="word" data-stand="word" data-row="0">
        Give back
      </h2>
      <div className="card" data-stand="card" data-row="1">
        <div aria-live="polite">
          <h3>{g.name}</h3>
          <p>{g.does}</p>
          <p style={{ margin: '12px 0 18px' }}>
            <b>This week:</b> {g.week}
          </p>
        </div>
        <a className="btn" href={g.url} target="_blank" rel="noreferrer">
          Visit {g.name}
        </a>
        <label className="field" style={{ marginTop: 18 }}>
          All eight
          <select value={i} onChange={(e) => giveCell.set(Number(e.target.value))}>
            {GIVE.map((x, n) => (
              <option key={x.name} value={n}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <footer className="sign foot" data-stand="sign" data-row="2">
        <div className="lastword">
          <p className="lead">What does your project run twice?</p>
          <Magnet href="/repeats">Find out</Magnet>
        </div>
        <ul>
          {[
            ['Learn', '/learn'],
            ['How we know', '/how-we-know'],
            ['Demo', '/demo'],
            ['Clubs', '/club'],
            ['About', '/about'],
            ['Privacy', '/privacy'],
          ].map(([a, b]) => (
            <li key={b}>
              <Link href={b!}>{a}</Link>
            </li>
          ))}
        </ul>
        <p>Made for Technovation 2027.</p>
      </footer>
    </section>
  );
}

const show = (v: 'wait' | 'flat') => {
  document.documentElement.dataset.view = v;
  viewCell.set(v);
};
export function Landing() {
  const main = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    spacer = useRef<HTMLDivElement>(null),
    view = useCell(viewCell),
    stop = useCell(stopCell),
    why = useCell(whyCell),
    [can, setCan] = useState(true),
    [busy, setBusy] = useState(false),
    /** Goes up when the graphics chip took the ride away and it has to be built again. */
    [round, setRound] = useState(0),
    lostAt = useRef<{ y: number; flat: boolean } | null>(null);
  useEffect(() => {
    refresh();
    const root = document.documentElement;
    history.scrollRestoration = 'manual';
    let ride: import('@/ride/engine').Ride | null = null,
      off = false,
      waits: (() => void) | null = null;
    const again = lostAt.current;
    if ('no3d' in root.dataset) setCan(false);
    if (!root.dataset.view) {
      const f = store.get('cs-view');
      root.dataset.view =
        again?.flat || f === 'flat' || location.search.includes('flat') || (stillPlease() && f !== 'ride')
          ? 'flat'
          : 'wait';
    }
    if (root.dataset.view === 'flat') viewCell.set('flat');
    // The page gives up on waiting after nine seconds. The button has to know.
    const late = setTimeout(() => {
      if (root.dataset.view === 'flat') viewCell.set('flat');
    }, 9200);
    let y0 = scrollY;
    const note = () => {
      if (main.current) y0 = scrollY;
    };
    addEventListener('scroll', note, { passive: true }); // when a link is followed, the page is already gone by the time we could ask
    const save = () => {
        try {
          sessionStorage.setItem('cs-y', String(y0));
        } catch {
          /* private */
        }
      },
      was = (() => {
        if (again) return again.y;
        try {
          const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined,
            y = Number(sessionStorage.getItem('cs-y'));
          return moved.back || (nav && nav.type !== 'navigate' && performance.now() < 15_000) ? y : 0;
        } catch {
          return 0;
        }
      })();
    addEventListener('pagehide', save);
    const seen = new IntersectionObserver(
      (es) => {
        if (viewCell.get() === 'flat') for (const e of es) if (e.isIntersecting) stopCell.set(e.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    main.current!.querySelectorAll('[data-stop]').forEach((x) => seen.observe(x));
    void (async () => {
      try {
        const [{ Ride }] = await Promise.all([
          import('@/ride/engine'),
          document.fonts.load('800 21px "Atkinson Hyperlegible Next Variable"'),
          document.fonts.load('40px "Archivo Title"'),
          document.fonts.ready,
        ]);
        if (off) return;
        ride = new Ride(
          main.current!,
          canvas.current!,
          spacer.current!,
          (h) => {
            const v = gridCell.get().grid.next24.map((x) => x.grams),
              lo = Math.min(...v);
            rattle((v[h]! - lo) / Math.max(1, Math.max(...v) - lo));
          },
          () => {
            if (off || waits) return;
            lostAt.current = { y: scrollY, flat: viewCell.get() === 'flat' };
            if (round >= 3) {
              show('flat');
              setCan(false);
              whyCell.set('Your graphics chip stopped the ride, so this is the flat view.');
              ride?.destroy();
              ride = null;
              return;
            }
            // Nobody is looking at a hidden tab, so there it can wait.
            waits = () => {
              if (document.hidden || off) return;
              document.removeEventListener('visibilitychange', waits!);
              setRound(round + 1);
            };
            document.addEventListener('visibilitychange', waits);
            waits();
          },
        );
        if (process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_TEST)
          (window as unknown as { ride: unknown }).ride = ride;
        const hash = again ? '' : location.hash.slice(1);
        if (root.dataset.view === 'wait') {
          if (was && !hash) {
            root.dataset.view = 'ride';
            spacer.current!.style.height = `${was + innerHeight}px`;
            scrollTo(0, was);
          }
          await ride.enter(true, !!was && !hash);
          if (off) return;
          if (root.dataset.view === 'flat') viewCell.set('flat');
          if (hash) ride.go(hash);
        } else {
          viewCell.set('flat');
          if (hash) document.getElementById(hash)?.scrollIntoView();
          else if (was) scrollTo(0, was);
        }
      } catch (e) {
        console.warn('3D is not available here', e);
        root.dataset.view = 'flat';
        viewCell.set('flat');
        setCan(false);
      }
    })();
    return () => {
      off = true;
      if (waits) document.removeEventListener('visibilitychange', waits);
      clearTimeout(late);
      save();
      ride?.destroy();
      removeEventListener('pagehide', save);
      removeEventListener('scroll', note);
      seen.disconnect();
      delete root.dataset.view;
      viewCell.set('wait');
      stopCell.set('start');
      history.scrollRestoration = 'auto';
    };
  }, [round]);
  useEffect(() => {
    if (!why) return;
    const t = setTimeout(() => whyCell.set(''), 12_000);
    return () => clearTimeout(t);
  }, [why]);
  const press = async () => {
    whyCell.set('');
    // Nobody has to sit through the loading to get to the flat page.
    if (view === 'wait') {
      store.set('cs-view', 'flat');
      return show('flat');
    }
    if (!rideDo.toggle) {
      store.set('cs-view', 'ride');
      show('wait');
      setTimeout(() => document.documentElement.dataset.view === 'wait' && show('flat'), 9000);
      return;
    }
    const slow = setTimeout(() => setBusy(true), 80);
    try {
      await rideDo.toggle();
    } catch {
      setCan(false);
      show('flat');
    }
    clearTimeout(slow);
    setBusy(false);
  };
  return (
    <>
      <canvas key={round} ref={canvas} className="ride-gl" aria-hidden="true" />
      <FlatField />
      <main ref={main} className="ride-main" id="main">
        <Start />
        <Now />
        <Wasted />
        <Clean />
        <Home />
        <Proof />
        <Made />
        <Give />
      </main>
      <div ref={spacer} />
      <SmallMeter />
      <nav aria-label="Stops" data-flat="">
        <ol className="stops">
          {STOPS.map((x) => (
            <li key={x.id}>
              <button type="button" aria-current={stop === x.id ? 'true' : undefined} onClick={() => rideDo.go?.(x.id)}>
                <i aria-hidden="true" />
                <span>{x.name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <button
        type="button"
        data-flat=""
        className="btn flatbtn"
        data-kind="line"
        disabled={!can}
        aria-busy={busy || undefined}
        onClick={press}
      >
        {!can ? '3D isn’t available here' : busy ? 'Building the ride' : view === 'flat' ? 'Go 3D' : 'Flat view'}
      </button>
      <p className="flatwhy" role="status" data-flat="">
        {why}
      </p>
    </>
  );
}
export { GridTable, HowWeKnow };
