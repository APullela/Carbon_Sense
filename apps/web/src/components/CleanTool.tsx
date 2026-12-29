'use client';
import { bestWindow, clock, day, weekday } from '@cs/grid';
import { useEffect, useMemo, useState } from 'react';
import { PUBLISHED, RUN } from '@/content/helper';
import { store } from '@/lib/env';
import { isFlat, noAdvice, WORTH, aheadLabel, askLater, gridCell, laterCell, threeDays } from '@/lib/grid';
import { jobOf } from '@/lib/count';
import { gramWords } from '@/lib/ticket';
import { useCell } from '@/lib/use';
import { Command } from './Copy';
import { Dial } from './Dial';
import { Away } from './Away';
import { GridTable, GridWhy } from './GridWhy';
import { Each, Pile, usePiles } from './Pile';
import { Main } from './Main';
import { Segment } from './Segment';
import { TrimRange } from './TrimRange';
import { Said } from './Said';
import { Veil } from './Veil';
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
    /** What the job uses each time, for the sum over a year. */
    [kwh, setKwh] = useState(1),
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
    /** Where your job is white: at the start we name. Our old copy can't name one. */
    none = long ? null : noAdvice(s),
    job = none ? -1 : easy && from === 0 ? 0 : start,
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
  const each = long ? 3 : 1;
  usePiles(`${max} ${job} ${len} ${v.join()}`, 0.8);
  return (
    <>
      <header className="sky sky-clock" data-asking={s.asking ? '' : undefined} data-lights="" data-sky="dark">
        <div className="clock-top">
          <div className="clock-set">
            <h1>Clean hours</h1>
            <Segment
              items={[
                { name: 'Code', href: '/clean-hours' },
                { name: 'At home', href: '/home' },
              ]}
              at={0}
              label="What are you timing?"
            />
            <div className="clock-long">
              <Dial value={len} onChange={turn} label="How long the job takes" />
              <p>
                <b>My job takes</b> Drag the dial<span className="mouse">, or use the arrow keys</span>.
              </p>
            </div>
          </div>
          <div className="clock-say" aria-live="polite">
            <h2 data-old={none && !s.asking ? '' : undefined}>
              <Said>
                {none
                  ? none
                  : start > 0 && !easy
                    ? `Start at ${when}. That’s about ${Math.round(cleaner)}% cleaner than now.`
                    : from > 0
                      ? cleaner < -5
                        ? `Start at ${when}. It’s the cleanest time you allowed, but now is cleaner.`
                        : `Start at ${when}. It’s about as good as now.`
                      : isFlat(v.slice(0, to))
                        ? `${long ? 'These days are' : 'Today is'} flat. Run it now.`
                        : 'Now is about as clean as it gets. Run it now.'}
              </Said>
            </h2>
            <p className="num">
              Starting now averages {Math.round(nowAvg)}&nbsp;g per kWh in Virginia.{' '}
              {best && start > 0
                ? `The cleanest start for ${jobOf(len)}, ${when.replace(' ', '\u00a0')}, averages ${Math.round(best.average)}.`
                : 'Nothing you allowed beats it.'}{' '}
              <Away />
              <span className="tag">{tag}</span> <GridWhy />
            </p>
          </div>
        </div>
        <div
          className="columns"
          data-long={long ? '' : undefined}
          role="img"
          aria-label={`Grams of CO₂ for one kWh in each hour. The lowest is ${Math.round(lo)} and the highest ${Math.round(hi)}. The table below has every hour.`}
        >
          {h.map((x, i) => (
            <div key={i} data-off={i < from || i >= to ? '' : undefined}>
              <Pile
                n={Math.round(x.grams / each)}
                mint={job >= 0 && i >= job && i < job + len ? Math.round(x.grams / each) : 0}
                dim={i < from || i >= to}
              />
              {i % (long ? 12 : 3) === 0 && <span>{i ? clock(x.at) : 'Now'}</span>}
            </div>
          ))}
        </div>
        <div className="clock-range">
          <p>
            It can run between <b>{edge(from) === 'Now' ? 'now' : edge(from)}</b> and <b>{edge(to)}</b>
          </p>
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
        </div>
        <div className="clock-foot">
          <p className="quiet">
            <Each what="gram of CO₂ for one kWh" many="grams of CO₂ for one kWh" of={each} />. The columns start at
            zero, so you see how large the difference really is.
            {job >= 0 && ' White is your job, at the start we’d pick.'}
          </p>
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
          <p role="status">
            {wide && later.is === 'asking'
              ? 'Asking for the three-day forecast. If the API was asleep, this can take a minute.'
              : wide && later.is === 'gone'
                ? 'The three-day forecast didn’t answer, so this is still one day. Pick One day and then Three days to try again.'
                : ''}
          </p>
        </div>
        <Veil />
      </header>
      <div className="sheetpage">
        {start > 0 && !easy && !none && (
          <section className="stack yearly">
            <h2>Best for a job that runs every day</h2>
            <p className="yearly-sum">
              <label>
                <input
                  type="number"
                  min="0.1"
                  max="500"
                  step="0.1"
                  value={Number.isFinite(kwh) ? kwh : ''}
                  onChange={(e) => setKwh(e.target.valueAsNumber)}
                />{' '}
                kWh each time
              </label>
              <span>× {Math.round(nowAvg - best!.average)} g cleaner</span>
              <span>× 365 days</span>
              <output>
                {kwh > 0 && kwh <= 500 ? (
                  <>
                    ={' '}
                    <b className="num">
                      {gramWords(
                        kwh * Math.round(nowAvg - best!.average) * 365,
                        kwh * Math.round(nowAvg - best!.average) * 365,
                      )}
                    </b>{' '}
                    of CO₂ a year
                  </>
                ) : (
                  'Type a number from 0.1 to 500.'
                )}
              </output>
            </p>
            <p>
              <span className="tag">Estimate</span> Only if every day were like today. Some days are flatter, and then
              it saves nothing.
            </p>
          </section>
        )}
        <section>
          <details>
            <summary>Every hour as a table</summary>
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
                It waits for the cleanest hours and runs the job. If now is about as good, it starts right away. A Mac
                stays awake for it, and tells you what the job used. On another computer, turn sleep off first.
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
                      The cleanest hours, {day(at)}, {clock(at)} to {clock(end)}, with a reminder.
                    </p>
                    <Main onClick={file}>Get the calendar file</Main>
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
        <section className="two">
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
        <Veil />
      </div>
    </>
  );
}
