'use client';
import { bestWindow, clock, hourOf, hoursUntil, type Fuel } from '@cs/grid';
import { miles, twoDigits } from '@cs/energy';
import proofs from '@data/sample-proofs.json';
import study from '@data/repeats.json';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { APPLIANCES, PHOTO } from '@/content/appliances';
import { GATE } from '@/content/gate';
import { GIVE } from '@/content/give';
import { RUN } from '@/content/helper';
import { ONE_IN } from '@/content/repeats';
import { ALL, CI } from '@/content/studies';
import { clamp } from '@/lib/env';
import { OLD, tooOld, WORTH, aheadLabel, gridCell, nowOf, pickedCabin, pickedCell, refresh, speak } from '@/lib/grid';
import { gateCell, stopCell } from '@/lib/page';
import type { ClubTicket } from '@/lib/server/clubs';
import { bell, rattle } from '@/lib/sound';
import { energy, less, pct, ruleName, shown, type Ticket } from '@/lib/ticket';
import { useCell, useScrollStop } from '@/lib/use';
import { Command } from './Copy';
import { Dial } from './Dial';
import { Foot } from './Foot';
import { Gauge, LeverButton, LeverLine } from './Gauge';
import { GridWhy } from './GridWhy';
import { Lane } from './Lane';
import { Magnet } from './Magnet';
import { RepeatFinder } from './RepeatFinder';
import { Strip, STRIP } from './Strip';
import { Thing } from './Thing';
import { Wheel } from './Wheel';

/** One part of the page: one flat color, one big word, one thing to do. */
function Part({
  id,
  tone,
  children,
}: {
  id: string;
  tone: 'green' | 'paper' | 'brick' | 'yellow';
  children: ReactNode;
}) {
  return (
    <section id={id} className="part" data-tone={tone} data-stop="">
      <div className="wrap">{children}</div>
    </section>
  );
}
function Start() {
  return (
    <section id="start" className="part first" data-tone="green" data-stop="">
      <div className="wrap">
        <p className="before">Your code already passed.</p>
        <h1 className="word">
          Stop doing <br />
          it twice
        </h1>
        <div className="first-row">
          <p className="lead">
            When people change code, computers test it. Then they test the very same files again. We find those repeats,
            stop them, and run what’s left when Virginia’s power is cleaner.
          </p>
          <div className="row">
            <Magnet href="/repeats">Find repeats</Magnet>
            <a href="#clean" className="plain-link">
              See clean hours
            </a>
          </div>
        </div>
      </div>
      <Lane />
    </section>
  );
}
const FUEL: Record<Fuel, [string, string]> = {
  gas: ['Gas', '#B5431E'],
  nuclear: ['Nuclear', '#F7C843'],
  coal: ['Coal', '#171B1D'],
  solar: ['Solar', '#CFE0D5'],
  wind: ['Wind', '#7FB39C'],
  hydro: ['Water', '#2E7F5E'],
  other: ['Other', '#E6EAE3'],
  biomass: ['Biomass', '#1F6B50'],
  oil: ['Oil', '#C4491F'],
};
const DARK = new Set(['coal', 'hydro', 'biomass', 'oil', 'gas']);
function Now() {
  const s = useCell(gridCell),
    mix = (Object.entries(s.grid.now.mix) as [Fuel, number][]).sort((a, b) => b[1] - a[1]);
  return (
    <Part id="now" tone="paper">
      <div className="half">
        <div>
          <h2 className="word">1 in {ONE_IN}.</h2>
          <p className="lead">
            That’s how many checks had already passed on the same files. Somebody presses merge, and a computer checks
            them again.
          </p>
          <p>
            We read {study.checks.toLocaleString('en-US')} checks at {study.projects} well-known projects.{' '}
            {study.repeats.toLocaleString('en-US')} were repeats like that. They ran for {study.hours} hours.{' '}
            <Link href="/repeats#study">How we counted</Link>
          </p>
        </div>
        <div className="dozen" role="img" aria-label={`${ONE_IN} checks. One of them is a repeat.`}>
          {Array.from({ length: ONE_IN }, (_, i) => (
            <Thing key={i} name={i === ONE_IN - 4 ? 'again' : 'token'} />
          ))}
        </div>
      </div>
      <div className="thirds">
        <div>
          <h3>One is small</h3>
          <p>
            One run took about <b>10 Wh</b> at 396 projects. <a href={CI.url}>{CI.name}</a>
          </p>
        </div>
        <div>
          <h3>All of them aren’t</h3>
          <p>
            For all public projects on GitHub, researchers estimate <b>{ALL.tonnes} tonnes</b> of CO₂ in 2024.{' '}
            <a href={ALL.url}>{ALL.name}</a>
          </p>
        </div>
        <div>
          <h3>What powers it in Virginia</h3>
          <div className="fuelbar">
            {mix.map(([f, v]) => (
              <span
                key={f}
                title={`${FUEL[f][0]} ${v}%`}
                data-dark={DARK.has(f) || undefined}
                style={{ background: FUEL[f][1], flex: v }}
              >
                {v >= 9 && (
                  <>
                    <b>{FUEL[f][0]}</b> <i>{v}%</i>
                  </>
                )}
              </span>
            ))}
          </div>
          <p>
            About <b className="num">{Math.round(nowOf(s).grams)}&nbsp;g</b> of CO₂ per kWh at{' '}
            {clock(s.grid.next24[0]!.at)}. <span className="tag">{nowOf(s).label}</span> <GridWhy />
          </p>
        </div>
      </div>
    </Part>
  );
}
function Repeats() {
  const [of, setOf] = useState(''),
    gate = useCell(gateCell),
    code = useScrollStop<HTMLPreElement>();
  return (
    <Part id="wasted" tone="brick">
      <div className="top">
        <h2 className="word">Repeats.</h2>
        <p className="lead">Pick a project. See which of its checks ran again for nothing.</p>
        <Thing name="again" />
      </div>
      <div className="cards">
        <div className="card">
          <h3>Find them in a real project</h3>
          <RepeatFinder pages={3} gate={gate} onAnswer={(a) => setOf(a?.repo ?? '')} />
        </div>
        <div className="card dark">
          <h3>Stop them with a gate</h3>
          <p>Put this in front of a check. If every file is the same as when it last passed, the check is skipped.</p>
          <pre ref={code} className="diff" aria-label="What you add to a check">
            <ins>{GATE}</ins>
          </pre>
          <p aria-live="polite">
            {gate
              ? `The repeats are out. In the projects we read, that’s ${study.repeats.toLocaleString('en-US')} checks and ${study.hours} hours of running.`
              : 'Try it on the checks beside this.'}
          </p>
          <div className="row">
            <Magnet
              onClick={() => {
                gateCell.set(!gate);
                if (!gate) bell();
              }}
              pressed={gate}
            >
              {gate ? 'Gate is on' : 'Try the gate'}
            </Magnet>
            {/* Whoever just looked at a project goes on with that one. */}
            <Link href={of ? `/repeats?of=${of}` : '/repeats'}>See every repeat</Link>
          </div>
        </div>
      </div>
    </Part>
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
    <Part id="clean" tone="yellow">
      <div className="half wide-right">
        <div>
          <h2 className="word">Clean hours.</h2>
          <p className="lead">Some hours have more nuclear, sun and wind in the wires. Work that can wait should.</p>
          <div className="card">
            <div className="ask">
              <Dial value={len} onChange={setLen} label="How long the job takes" />
              <div>
                <p>
                  My job takes <b className="num">{len === 1 ? '1 hour' : `${len} hours`}</b>. Turn the knob to change
                  it.
                </p>
                <label className="field">
                  It must be done by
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
            </div>
            <div className="answer">
              <h3 aria-live="polite">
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
                <p>Turn the knob down, or choose a later deadline.</p>
              )}
              {best && !small && !old && <Command text={cmd} />}
              <p>
                <Link href="/clean-hours">Calendar file, cron line and more</Link>
              </p>
            </div>
          </div>
        </div>
        <div className="wheel-side">
          <Wheel />
          <p className="wheel-says num" aria-live="polite">
            {chosen
              ? `You picked ${clock(chosen.at)} to ${clock(chosen.to)}, at ${Math.round(chosen.grams)}\u00a0g per kWh.`
              : speak(pickedCabin(s.grid, p))}{' '}
            <span className="tag">{aheadLabel(s)}</span>
          </p>
        </div>
      </div>
    </Part>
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
    <Part id="home" tone="paper">
      <div className="top">
        <h2 className="word">At home.</h2>
        <p className="lead">
          Clean hours work for more than code. <span className="mouse">Pick something up and drop it on an hour.</span>
          <span className="finger">Tap something to see its best time.</span>
        </p>
      </div>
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
            <Thing name={PHOTO[x.id]!} />
            {x.name}
          </button>
        ))}
      </div>
      <h3 className="home-says" aria-live="polite">
        {a.name}: {answer}
      </h3>
      <div ref={strip}>
        <Strip grid={g} from={from} length={a.hours} />
      </div>
      <p className="home-note">
        {save > 0.5
          ? `${clock(h[from]!.at)} saves about ${twoDigits(save)} g of CO₂ next to starting now, like driving ${miles(save) < 0.1 ? 'less than a tenth of a mile' : `${twoDigits(miles(save))} miles`}. ${save < 100 ? 'It’s small. It adds up when a whole street does it.' : ''}`
          : save < -0.5
            ? `That’s about ${twoDigits(-save)} g more than starting now.`
            : 'That’s the same as starting now.'}{' '}
        <span className="tag">{aheadLabel(s)}</span> The hills are stretched so you can see them. {a.note}{' '}
        <Link href="/home">Change the numbers</Link>
      </p>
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
                left: drag.x - 65,
                top: drag.y - 65,
                width: 130,
                height: 130,
                pointerEvents: 'none',
              }}
            >
              <Thing name={PHOTO[id]!} />
            </div>
          </>,
          document.body,
        )}
    </Part>
  );
}
/** The one fix of our sample that really helped. */
const SAMPLE = (proofs as unknown as Ticket[]).find((p) => p.proof.answer === 'proved')!;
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
    <Part id="proof" tone="green">
      <div className="half">
        <div>
          <h2 className="word">Proved.</h2>
          <p className="lead">
            A fix only counts when it’s measured. We run your code before and after, 12 times each, and tell you if
            nothing changed.
          </p>
          <div className="card">
            {list.length ? (
              <ul>
                {list.map((t) => {
                  const s = shown(t);
                  return (
                    <li key={t.id}>
                      <h3>{ruleName(t.rule)}</h3>
                      <p className="num">
                        {energy(t.before, s.proof)} before, {energy(t.after, s.proof)} after. {pct(t.percent)} less,
                        over {t.count} runs each. Shared by a visitor. We looked it over, but we can’t check the
                        measurement.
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
          </div>
          <div className="row">
            <Magnet href="/scan#prove">Prove a fix</Magnet>
            <LeverButton />
          </div>
        </div>
        <div className="meter-side">
          <Gauge />
          <LeverLine />
        </div>
      </div>
    </Part>
  );
}
function Give() {
  return (
    <Part id="give" tone="paper">
      <div className="top">
        <h2 className="word">Give back.</h2>
        <p className="lead">Eight places that need help this week. None of them asks for money here.</p>
      </div>
      <ul className="give">
        {GIVE.map((g) => (
          <li key={g.name}>
            <h3>
              <a href={g.url} target="_blank" rel="noreferrer">
                {g.name}
              </a>
            </h3>
            <p>
              {g.does} <b>This week:</b> {g.week}
            </p>
          </li>
        ))}
      </ul>
    </Part>
  );
}
export function Landing() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    refresh();
    // The menu shows which part you are in.
    const seen = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) stopCell.set(e.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    main.current!.querySelectorAll('[data-stop]').forEach((x) => seen.observe(x));
    return () => {
      seen.disconnect();
      stopCell.set('start');
    };
  }, []);
  return (
    <>
      <main ref={main} id="main">
        <Start />
        <Now />
        <Repeats />
        <Clean />
        <Home />
        <Proof />
        <Give />
      </main>
      <Foot ask />
    </>
  );
}
