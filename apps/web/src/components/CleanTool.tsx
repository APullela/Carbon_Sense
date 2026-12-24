'use client';
import { bestWindow, clock, day, tierOf, weekday } from '@cs/grid';
import { useEffect, useMemo, useState } from 'react';
import { PUBLISHED, RUN } from '@/content/helper';
import { store } from '@/lib/env';
import { toneOf } from '@/lib/tone';
import { OLD, tooOld, WORTH, aheadLabel, askLater, gridCell, laterCell, threeDays } from '@/lib/grid';
import { useCell } from '@/lib/use';
import { Command } from './Copy';
import { Dial } from './Dial';
import { Flap } from './Flap';
import { GridTable, GridWhy } from './GridWhy';
import { Strip, Stretched } from './Strip';
import { TrimRange } from './TrimRange';
import { Versus } from './Versus';
const pad = (n: number) => String(n).padStart(2, '0'),
  stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
/** The next time the clock says this hour. Our copy of the grid can be from yesterday, and nobody can use a reminder in the past. */
const next = (d: Date) => {
  const t = new Date(d);
  while (t.getTime() < Date.now()) t.setDate(t.getDate() + 1);
  return t;
};
/** Lines in a calendar file may be at most 75 bytes, and commas need a slash. */
const ics = (start: Date, end: Date, what: string) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CarbonSense//Clean hours//EN',
    'BEGIN:VEVENT',
    `UID:${stamp(start)}-clean@carbonsense`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${what.replace(/[\\;,]/g, '\\$&')}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Clean hours start now',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
export function CleanTool() {
  const s = useCell(gridCell),
    later = useCell(laterCell),
    [wide, setWide] = useState(false),
    long = wide && later.is === 'here',
    h = useMemo(() => (long ? threeDays(s, later.hours) : s.grid.next24), [s, long, later]),
    max = h.length,
    tag = long ? later.label : aheadLabel(s),
    v = h.map((x) => x.grams),
    [len, setLen] = useState(3),
    [from, setFrom] = useState(0),
    [to, setTo] = useState(24),
    [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const o = JSON.parse(store.get('cs-job') ?? '{}') as {
        len?: number;
        from?: number;
        to?: number;
      };
      if (o.len && o.len >= 0.5 && o.len <= 12) setLen(o.len);
      if (
        Number.isInteger(o.from) &&
        Number.isInteger(o.to) &&
        o.from! >= 0 &&
        o.to! <= 24 &&
        o.to! - o.from! >= (o.len ?? 3)
      ) {
        setFrom(o.from!);
        setTo(o.to!);
      }
    } catch {
      /* start fresh */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready)
      store.set('cs-job', JSON.stringify({ len, from: Math.min(from, 24 - Math.ceil(len)), to: Math.min(to, 24) }));
  }, [ready, len, from, to]);
  const turn = (n: number) => {
      setLen(n);
      const need = Math.ceil(n);
      if (to - from < need) {
        if (from + need <= max) setTo(from + need);
        else {
          setTo(max);
          setFrom(max - need);
        }
      }
    },
    /** More days open the whole stretch. One day keeps what still fits. */
    stretch = (on: boolean) => {
      if (on === wide) return;
      setWide(on);
      if (on) {
        askLater();
        if (later.is === 'here') setTo(72);
        return;
      }
      setTo(Math.max(Math.min(to, 24), Math.ceil(len)));
      setFrom(Math.min(from, 24 - Math.ceil(len)));
    },
    best = useMemo(() => bestWindow(v.slice(from, to), len, to - from), [h, from, to, len]); // eslint-disable-line react-hooks/exhaustive-deps
  // The three days arrive a moment after they were asked for.
  useEffect(() => {
    if (long) setTo(72);
  }, [long]);
  const start = from + (best?.start ?? 0),
    nowAvg = bestWindow(v, len, len)?.now ?? 0,
    cleaner = best ? ((nowAvg - best.average) / nowAvg) * 100 : 0,
    easy = !best || cleaner < WORTH,
    rest = start === 0 || (easy && from === 0),
    at = ready && start > 0 ? next(new Date(h[start]!.at)) : new Date(h[start]!.at),
    end = new Date(at.getTime() + len * 3600e3),
    edge = (i: number) =>
      i === 0
        ? 'Now'
        : long || i >= max
          ? `${clock(new Date(new Date(h[0]!.at).getTime() + i * 3600e3))} ${day(new Date(new Date(h[0]!.at).getTime() + i * 3600e3))}`
          : clock(h[i]!.at),
    when = long && start > 0 ? `${clock(at)} on ${weekday(at)}` : clock(at),
    local = new Date(at),
    lo = Math.min(...v),
    hi = Math.max(...v);
  const by = to >= 24 ? '' : ` --by ${clock(h[to]!.at).replace(' ', '').toLowerCase()}`,
    // The helper only looks one day ahead.
    far = to > 24,
    file = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([ics(at, end, 'Clean hours: start the heavy job')], { type: 'text/calendar' }),
      );
      a.download = 'clean-hours.ics';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
  // When nothing beats now, the other column is the worst start of the day.
  const worst = v.reduce(
      (w, _, i) => {
        if (i + Math.ceil(len) > v.length) return w;
        const g = bestWindow(v.slice(i), len, len)?.now ?? 0;
        return g > w.g ? { g, i } : w;
      },
      { g: 0, i: 0 },
    ),
    other =
      best && start > 0 ? { grams: best.average, name: clock(at) } : { grams: worst.g, name: clock(h[worst.i]!.at) };
  return (
    <>
      <section className="two wide" aria-label="Your job">
        <div className="stack">
          <h2>I have a job that takes</h2>
          <Dial value={len} onChange={turn} label="How long the job takes" />
        </div>
        <div className="stack">
          <h2>It can run between</h2>
          <fieldset className="choice">
            <legend className="vh">How far ahead to look</legend>
            {(
              [
                [false, 'One day'],
                [true, 'Three days'],
              ] as const
            ).map(([on, name]) => (
              <label key={name}>
                <input type="radio" name="ahead" checked={wide === on} onChange={() => stretch(on)} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          <TrimRange
            from={from}
            to={to}
            max={max}
            gap={Math.ceil(len)}
            name={edge}
            onChange={(a, b) => {
              setFrom(a);
              setTo(b);
            }}
          />
          <p className="hint" role="status">
            {wide && later.is === 'asking'
              ? 'Asking for the three-day forecast. If the API was asleep, this can take a minute.'
              : wide && later.is === 'gone'
                ? 'The three-day forecast didn’t answer, so this is still one day. Pick One day and then Three days to try again.'
                : 'Drag the two ends, or use the arrow keys.'}
          </p>
        </div>
      </section>
      <section className="night verdict" aria-live="polite">
        <div className="stack">
          <div className="line" style={{ alignItems: 'center', gap: 26 }}>
            <Flap text={rest ? 'NOW' : clock(at)} size={92} />
            <Flap text={`${Math.round(rest ? nowAvg : (best?.average ?? 0))} G`} size={58} />
          </div>
          <h2 style={{ fontSize: 46 }}>
            {tooOld(s) && !long
              ? OLD
              : start > 0 && !easy
                ? `Start at ${when}. That’s about ${Math.round(cleaner)}% cleaner than starting now.`
                : from > 0
                  ? cleaner < -5
                    ? `Start at ${when}. It’s the cleanest time you allowed, but now is cleaner.`
                    : `Start at ${when}. It’s about as good as now.`
                  : 'Now is about as good as any time. Go ahead.'}
          </h2>
          <p className="num">
            Starting now averages {Math.round(nowAvg)}&nbsp;g per kWh.{' '}
            {best && start > 0
              ? `The cleanest start you allowed, ${when}, averages ${Math.round(best.average)}.`
              : 'Nothing you allowed beats it.'}{' '}
            <span className="tag">{tag}</span> <GridWhy />
          </p>
        </div>
        <Versus a={{ grams: nowAvg, name: 'Now' }} b={other} />
      </section>
      <section className="stack" aria-label={long ? 'The next three days' : 'The next 24 hours'}>
        <Strip grid={s.grid} hours={h} from={start} length={len} />
        <Stretched grid={s.grid} hours={h} />
        <p className="line" aria-hidden="true" style={{ gap: 22 }}>
          {(
            [
              ['clean', toneOf(lo, lo, hi), 'low and clean'],
              ['middle', toneOf((lo + hi) / 2, lo, hi), 'middle'],
              ['dirty', toneOf(hi, lo, hi), 'high and dirty'],
            ] as const
          ).map(([k, c, w]) => (
            <span key={k}>
              <i
                style={{
                  display: 'inline-block',
                  width: 18,
                  height: 18,
                  background: c,
                  border: '3px solid #171B1D',
                  verticalAlign: -3,
                  marginRight: 8,
                }}
              />
              {w}, {v.filter((g) => tierOf(g, lo, hi) === k).length} hours
            </span>
          ))}
        </p>
        <p>
          <span className="tag">{tag}</span>
        </p>
        <details>
          <summary style={{ fontWeight: 700 }}>Show it as a table</summary>
          <div style={{ maxWidth: 640, marginTop: 12 }}>
            <GridTable hours={h} label={tag} />
          </div>
        </details>
      </section>
      <section className="stack">
        <h2>Take it with you</h2>
        <div className="two">
          <div>
            <h3>Let your computer wait</h3>
            <p>
              It waits for the cleanest hours, keeps your Mac awake, runs the job, and tells you what it used. If now is
              about as good, it starts right away.
            </p>
            <Command text={`${RUN}${by} --for ${len}h -- npm run build`} />
            {far && (
              <p style={{ marginTop: 10 }}>
                This one looks one day ahead at most. For a day further on, use the calendar file or the cron line.
              </p>
            )}
            <p className="hint" style={{ marginTop: 10 }}>
              {!PUBLISHED && 'Change ~/my-project to your project’s folder. '}Change what comes after the last two
              dashes to your own command.{' '}
              {!PUBLISHED && 'The helper isn’t in the npm store yet, so for now type this inside our repo’s folder.'}
            </p>
          </div>
          <div className="stack" style={{ gap: 26 }}>
            <div>
              <h3>Put it in your calendar</h3>
              {start > 0 ? (
                <>
                  <p style={{ marginBottom: 12 }}>
                    {day(at)}, {clock(at)} to {clock(end)}, with a reminder.
                  </p>
                  <button type="button" className="btn small" onClick={file}>
                    Get the calendar file
                  </button>
                </>
              ) : (
                <p>The cleanest time you allowed starts now, so there’s nothing to wait for.</p>
              )}
            </div>
            <div hidden={start === 0}>
              <h3>A line for cron</h3>
              <p>
                Cron starts jobs on a Mac or Linux computer. This one is for {day(at)} only, in your computer’s own
                time.
              </p>
              <Command
                text={
                  ready
                    ? `${pad(local.getMinutes())} ${local.getHours()} ${local.getDate()} ${local.getMonth() + 1} * cd ~/my-project && npm run build`
                    : 'One moment'
                }
              />
            </div>
          </div>
        </div>
      </section>
      <section className="two night burn">
        <div className="good">
          <h3>When this helps</h3>
          <p>
            Training, backups, big builds, video exports, and anything else that’s heavy and can wait. It works for
            computers on this grid, in Virginia and its neighbors.
          </p>
        </div>
        <div className="warn">
          <h3>When it doesn’t</h3>
          <p>
            Work you need now, and work that’s tiny. GitHub’s own machines may be somewhere else, with another grid.
          </p>
        </div>
      </section>
    </>
  );
}
