'use client';
import { projectOf, repeats, wordOf, type Found } from '@cs/repeats';
import { Circles } from './Circles';
import { Name } from './Name';
import { SMALL } from '@/content/repeats';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { clamp, stillPlease } from '@/lib/env';
import { NoAnswer } from '@/lib/github';
import { dayIn, many, wereRepeats } from '@/lib/count';
import { guesses } from '@/lib/names';
import { keepLast } from '@/lib/last';
import { PROJECTS } from '@/lib/lights/data';
import { clusters, NAMED, own, type Mine, type View } from '@/lib/lights/shapes';
import { drawnCell, show, stage, type Scene } from '@/lib/lights/stage';
import { pace, roughly } from '@/lib/pace';
import { copyLink, giveAway, picture } from '@/lib/picture';
import { readRuns, stoppedByGate } from '@/lib/runs';
import { saved } from '@/lib/saved';
import { low, tick } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { ProjectBox, TRY } from './ProjectBox';
import { RunField } from './RunField';
import { Veil } from './Veil';
export const share = (n: number, of: number) => {
  const p = (n / Math.max(1, of)) * 100;
  return p > 0 && p < 1 ? 'less than 1%' : `${Math.round(p)}%`;
};
/** "3 h 20 min", from seconds. */
export const long = (secs: number) => {
  const m = Math.round(secs / 60);
  return m < 1
    ? 'less than a minute'
    : m < 60
      ? `${m} min`
      : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim();
};
const EVENT: Record<string, string> = {
  push: 'a push',
  pull_request: 'a pull request',
  merge_group: 'a merge',
};
export const eventName = (e: string) => EVENT[e] ?? e;
/** `stopped`: repeats that the project's own gate already ended after a few seconds. `from`: the day, if this is an answer we saved. */
export type Answer = Found & {
  repo: string;
  total: number;
  read: number;
  stopped: Set<number>;
  from?: string;
  /** GitHub didn't answer, so nobody chose the earlier day. */
  silent?: boolean;
  cut?: boolean;
};
/** Looking twice at the same project in ten minutes asks GitHub once. It only allows 60 questions an hour. */
const seen = new Map<string, { at: number; a: Answer }>(),
  FRESH = 600_000,
  PAGES = 5;
const dayOf = (d: string) =>
  new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
/** The day of the oldest check we read, so a number never stands there without its stretch of time. */
const since = (at: string) => dayIn(at);
/** On a small window somebody has scrolled down to the box or the button, and what happens next is above it. */
const toTop = () => {
  const lights = document.querySelector('.look-field');
  if (lights && lights.getBoundingClientRect().top < -24)
    window.scrollTo({ top: 0, behavior: stillPlease() ? 'instant' : 'smooth' });
};
/** The part of the window that belongs to the visitor's lights: from the menu down to the words. */
const field = () => {
  const end = (document.querySelector<HTMLElement>('.look-field')?.offsetHeight ?? innerHeight * 0.48) - 26,
    top = 92;
  const side = document.querySelector('.look-answer')?.getBoundingClientRect().left ?? innerWidth * 0.05;
  return { x: 0, y: 1 - (top + end) / innerHeight, w: 1 - (2 * side) / innerWidth, h: (end - top) / innerHeight };
};
const theirs = (mine: Mine[], lit: boolean, gate = false): Scene => ({
  shape: (v) => own(v, mine, field(), lit),
  open: true,
  once: true,
  gate,
});
/** The project in the address bar. */
const asked = () => new URLSearchParams(location.search).get('of');
/** Before anybody has asked: all the projects we read, waiting above the box. */
const roomy = (v: View) => {
  const f = field();
  return { x: 0, y: f.y * v.h, w: v.w * 0.93, h: f.h * v.h };
};
const IDLE: Scene = {
  shape: (v) => clusters(v, roomy(v), NAMED),
  open: true,
  fly: 4,
};
/** Type a project, and see which of its automatic checks ran again on files that had already passed. Every light is one of them. */
export function RepeatFinder({ onAnswer }: { onAnswer: (a: Answer | null) => void }) {
  const [typed, type] = useState(''),
    [state, set] = useState<'idle' | 'busy' | 'which' | 'done' | 'error'>('idle'),
    [said, say] = useState(''),
    [came, setCame] = useState(0),
    /** What a half name could mean. */
    [could, mean] = useState<string[]>([]),
    [a, answer] = useState<Answer | null>(null),
    /** What the big number shows while it counts up. */
    [up, setUp] = useState(0),
    /** 0: nothing, 1: the gate is on its way, 2: it's through. */
    [gate, setGate] = useState<0 | 1 | 2>(0),
    [gave, give] = useState(''),
    drawn = useCell(drawnCell),
    stop = useRef<AbortController | null>(null),
    asking = useRef(''),
    /** The project on the page now. */
    shown = useRef<string | null>(null),
    raf = useRef(0);
  useEffect(() => {
    stage.gate = 0;
    if (!asked()) show(IDLE);
    return () => {
      stop.current?.abort();
      asking.current = '';
      cancelAnimationFrame(raf.current);
    };
  }, []);
  const over = (secs: number, each: (k: number) => void) => {
    cancelAnimationFrame(raf.current);
    if (stillPlease()) return each(1);
    const t0 = performance.now(),
      run = (t: number) => {
        const k = clamp((t - t0) / 1000 / secs);
        each(k);
        if (k < 1) raf.current = requestAnimationFrame(run);
      };
    raf.current = requestAnimationFrame(run);
  };
  const result = (out: Answer) => {
    const hot = new Set(out.repeats.map((r) => r.run.id)),
      m = hot.size,
      zero = !m && out.checks.length > 0,
      mine = out.checks.map((r) => ({
        hot: hot.has(r.id) && !out.stopped.has(r.id),
        mint: zero || out.stopped.has(r.id),
      }));
    keepLast(out.repo);
    answer(out);
    onAnswer(out);
    set('done');
    // First they are all there, and then the repeats catch fire one after another while the number runs up.
    // Without any, the window would stay empty.
    show(mine.length ? theirs(mine, true) : IDLE, mine.length ? 2.3 : undefined);
    let last = 0;
    over(2.1, (k) => {
      const x = Math.round(m * k);
      if (x !== last) tick(k);
      last = x;
      setUp(x);
    });
  };
  /** What we read of a project on an earlier day. */
  const before = async (repo: string, silent: boolean): Promise<Answer | null> => {
    const old = await saved(repo).catch(() => null);
    return (
      old && {
        ...repeats(old.runs),
        repo,
        total: old.total,
        read: old.runs.length,
        stopped: old.stopped,
        from: old.on,
        silent,
      }
    );
  };
  const look = async (text: string) => {
    const repo = projectOf(text);
    // Pressing twice must not ask twice. GitHub counts every question.
    if (repo && asking.current === repo) return;
    stop.current?.abort();
    cancelAnimationFrame(raf.current);
    asking.current = '';
    answer(null);
    onAnswer(null);
    setGate(0);
    setUp(0);
    setCame(0);
    stage.gate = 0;
    toTop();
    const half = repo ? null : wordOf(text);
    if (half) {
      const word = text.trim(),
        c = (stop.current = new AbortController());
      type(word);
      if (asked() !== word) history.pushState(null, '', `?of=${encodeURIComponent(word)}`);
      shown.current = word;
      show(IDLE);
      set('busy');
      say(`Looking for ${half.word} on GitHub`);
      try {
        const list = await guesses(half, c.signal);
        if (c.signal.aborted) return;
        mean(list);
        set(list.length ? 'which' : 'error');
        say(
          list.length
            ? half.word
            : `We found no public project for ${half.word}. Type it like owner/project, or paste the address from GitHub.`,
        );
      } catch (e) {
        if (c.signal.aborted) return;
        set('error');
        say(
          `${e instanceof Error ? e.message : 'GitHub didn’t answer.'} With the whole name, like owner/project, it may work.`,
        );
      }
      return;
    }
    if (!repo) {
      type(text);
      show(IDLE);
      set('error');
      say('Type it like owner/project, or paste the address from GitHub.');
      return;
    }
    type(repo);
    // Every project gets its own step, so the browser's Back button shows the one before.
    if (projectOf(asked() ?? '') !== repo) history.pushState(null, '', `?of=${repo}`);
    shown.current = repo;
    const c = (stop.current = new AbortController());
    set('busy');
    say(`Reading the newest checks of ${repo}`);
    asking.current = repo;
    const key = repo.toLowerCase(),
      had = seen.get(key);
    if (had && Date.now() - had.at < FRESH) {
      asking.current = '';
      result(had.a);
      return;
    }
    // The projects we read wait there until the first checks arrive, so the window is never empty.
    if (stage.scene !== IDLE) show(IDLE, 0.9);
    // Nobody should wonder whether the page is stuck.
    const slow = setTimeout(() => say(`GitHub is slow just now. Still reading ${repo}`), 5000);
    try {
      const got = await readRuns(repo, PAGES, c.signal, (n, runs) => {
          setCame(n);
          const { checks } = repeats(runs);
          show(
            theirs(
              checks.map(() => ({ hot: false })),
              false,
            ),
            0.9,
          );
        }),
        found = repeats(got.runs),
        stopped = await stoppedByGate(repo, found.repeats, c.signal),
        out = { ...found, repo, total: got.total, read: got.runs.length, stopped, cut: got.cut };
      if (c.signal.aborted) return;
      if (!got.cut) seen.set(key, { at: Date.now(), a: out });
      result(out);
    } catch (e) {
      if (c.signal.aborted) return;
      const old = e instanceof NoAnswer ? await before(repo, true) : null;
      if (c.signal.aborted) return;
      if (old) {
        result(old);
        return;
      }
      show(IDLE);
      set('error');
      say(e instanceof Error ? e.message : 'That didn’t work. Try again.');
    } finally {
      clearTimeout(slow);
      if (stop.current === c) asking.current = '';
    }
  };
  const first = useRef(look);
  useEffect(() => {
    // If it isn't a project, the page says so.
    const of = asked();
    if (of) void first.current(projectOf(of) ?? of);
    const back = () => {
      const of = asked() ?? '',
        to = projectOf(of) ?? (wordOf(of) ? of : null);
      if (location.pathname !== '/repeats' || to === shown.current) return;
      if (to) return void first.current(to);
      stop.current?.abort();
      cancelAnimationFrame(raf.current);
      asking.current = '';
      shown.current = null;
      answer(null);
      onAnswer(null);
      type('');
      setGate(0);
      stage.gate = 0;
      set('idle');
      show(IDLE);
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, [onAnswer]);
  const n = a?.checks.length ?? 0,
    m = a?.repeats.length ?? 0,
    k = a?.stopped.size ?? 0,
    left = m - k,
    secs = a?.repeats.reduce((s, r) => s + (a.stopped.has(r.run.id) ? 0 : r.run.secs), 0) ?? 0,
    month = a && !k ? pace(a) : null,
    hot = new Set(a?.repeats.map((r) => r.run.id)),
    /** The first page has another number for the projects we counted ourselves. Whoever comes from there should know why. */
    count = PROJECTS.find((p) => p.repo.toLowerCase() === a?.repo.toLowerCase()),
    zero = state === 'done' && n > 0 && !m,
    pulls = zero && a!.checks.every((r) => r.event === 'pull_request');
  const close = () => {
    if (!a || gate) return;
    setGate(1);
    toTop();
    show(
      theirs(
        a.checks.map((r) => ({ hot: hot.has(r.id) && !a.stopped.has(r.id), mint: a.stopped.has(r.id) })),
        true,
        true,
      ),
      0.05,
    );
    over(2.2, (k) => {
      stage.gate = k * 1.04;
      if (k === 1) {
        low();
        setGate(2);
      }
    });
  };
  const wait = (what: Promise<string>) =>
    void what.then(give, () => give('That didn’t work')).then(() => setTimeout(() => give(''), 1800));
  return (
    <section className="look" data-state={state} data-sky="dark" data-lights="" aria-label="Find repeats">
      <div className="look-field">
        {drawn !== '' && (state === 'idle' || state === 'error') && (
          <Circles room={roomy} go={(repo) => void look(repo)} />
        )}
        {gate === 1 && <i className="look-gate" aria-hidden="true" />}
        {/* Without the lights, the same picture is drawn as dots. */}
        {drawn === '' && a && n > 0 && (
          <RunField
            cells={a.checks.map((r) => (a.stopped.has(r.id) ? 'stopped' : hot.has(r.id)))}
            gate={gate === 2}
            say=""
          />
        )}
        {a && n > 0 && (
          <span className="vh">
            {many(n, 'light')}, one for each check. {m} of them {m === 1 ? 'is a repeat' : 'are repeats'}.
          </span>
        )}
      </div>
      <div className="look-words">
        <div className="look-answer" aria-live="polite" data-calm="8">
          {state === 'idle' ? (
            <>
              <h1>Which checks ran twice?</h1>
              <p>Each circle is a project we read. The orange part is its repeats. Press one to look inside.</p>
            </>
          ) : state === 'busy' ? (
            <>
              <h1>
                {came || projectOf(typed) ? (
                  <>
                    <b className="num">{came}</b> runs read
                  </>
                ) : (
                  'Looking.'
                )}
              </h1>
              <p>{said}</p>
            </>
          ) : state === 'which' ? (
            <>
              <h1>Which one is it?</h1>
              <ul className="look-which">
                {could.map((r) => (
                  <li key={r}>
                    <a
                      href={`/repeats?of=${r}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                        e.preventDefault();
                        void look(r);
                      }}
                    >
                      {r.split('/')[0]}/<wbr />
                      <b>{r.split('/')[1]}</b>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : state === 'error' ? (
            <>
              <h1>That didn’t work.</h1>
              <p>
                {said}{' '}
                <button type="button" className="how" onClick={() => void look(TRY[0]!)}>
                  Try freeCodeCamp
                </button>
                {drawn === ''
                  ? ', it works without GitHub too.'
                  : ' or press a circle. They all work without GitHub too.'}
              </p>
            </>
          ) : !a!.read ? (
            <>
              <h1>
                <Name of={a!.repo} /> has no automatic checks on GitHub.
              </h1>
              <p>So nothing runs twice there. Its code can still do work for nothing.</p>
            </>
          ) : !n ? (
            <>
              <h1>
                We read {many(a!.read, 'run')}, and {a!.read === 1 ? 'it doesn’t' : 'none of them'} check the code.
              </h1>
              <p>
                {a!.read === 1 ? 'It does' : 'They do'} other work, like sending out a website or running on a timer.
              </p>
            </>
          ) : zero ? (
            <>
              <h1>Nothing repeated in what we read.</h1>
              <p>
                {many(n, 'check')} of {a!.repo} since {since(a!.checks[0]!.at)},{' '}
                {pulls ? 'all for pull requests.' : `and ${n === 1 ? 'it' : 'every one'} had something new to look at.`}
              </p>
              <p>
                {pulls
                  ? 'GitHub tests those mixed with the newest main branch, so we never call them repeats.'
                  : a!.total > PAGES * 100
                    ? `Bigger projects can do without repeats too. We found none in ${PROJECTS.filter((p) => !p.repeats).length} of the ${PROJECTS.length} well-known ones we counted.`
                    : `That happens a lot. We found none in ${SMALL.none} of the ${SMALL.checking} small projects we counted.`}
              </p>
            </>
          ) : gate === 2 ? (
            <>
              <h1>
                <b className="num">
                  {n} to {n - left}
                </b>{' '}
                checks
              </h1>
              <p>
                That’s what a gate could skip: {left} {left === 1 ? 'check' : 'checks'} and {long(secs)} of running.
              </p>
            </>
          ) : (
            <>
              <h1>
                <span aria-hidden="true">
                  <b className="num">
                    {up} of {n}
                  </b>{' '}
                  {wereRepeats(m)}
                </span>
                <span className="vh">
                  {m} of {n} {wereRepeats(m)}
                </span>
              </h1>
              <p>
                {k
                  ? `This project has the gate, and it stopped ${k === m ? (k === 1 ? 'it' : `all ${k}`) : `${k} of them`}.`
                  : `Since ${since(a!.checks[0]!.at)} ${m === 1 ? 'it' : 'they'} ran for ${long(secs)} on files that had already passed.`}
              </p>
            </>
          )}
        </div>
        {/* Most small projects end here. Their code can still waste work. */}
        {state === 'done' && !m && !a?.from && (
          <div className="look-do">
            <Link href={`/scan?of=${a!.repo}`} prefetch={false} className="btn large">
              Scan its code
            </Link>
          </div>
        )}
        {state === 'done' && n > 0 && (
          <div className="look-do">
            {left > 0 && gate < 2 && (
              <button type="button" className="btn large" onClick={close} aria-disabled={gate === 1 || undefined}>
                Stop these
              </button>
            )}
            {gate === 2 && (
              <a href="#gate" className="btn large">
                Get the lines
              </a>
            )}
            <button
              type="button"
              className="btn"
              data-kind="line"
              onClick={() =>
                wait(
                  picture({
                    repo: a!.repo,
                    hot: a!.checks.map((r) => hot.has(r.id)),
                    day: a!.from
                      ? dayOf(a!.from)
                      : new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
                  }).then((b) => giveAway(b, a!.repo)),
                )
              }
            >
              Save a picture
            </button>
            <button
              type="button"
              className="btn"
              data-kind="line"
              onClick={() => wait(copyLink(a!.repo).then(() => 'Copied'))}
            >
              Copy the link
            </button>
            <span role="status">{gave}</span>
          </div>
        )}
        {state === 'done' && a?.from && (
          <p className="look-note">
            {a.silent
              ? `GitHub didn’t answer just now, so this is what we read on ${dayOf(a.from)}.`
              : `This is what we read on ${dayOf(a.from)}, not today.`}
          </p>
        )}
        {state === 'done' && a?.cut && (
          <p className="look-note">
            GitHub stopped answering after {a.read} runs, so we read less than usual. Try again later.
          </p>
        )}
        {state === 'done' && !a?.cut && count && count.checks > n && (
          <p className="look-note num">
            The first page says {count.repeats} of {count.checks}. That was December 23, and we read further back.
            {!m && count.repeats > 0 && !a?.from && (
              <>
                {' '}
                <button
                  type="button"
                  className="how"
                  onClick={() => {
                    const repo = a!.repo;
                    void before(repo, false).then((old) => {
                      // Somebody may have asked for another project in between.
                      if (!old || shown.current !== repo || asking.current) return;
                      toTop();
                      result(old);
                    });
                  }}
                >
                  Show what we read earlier
                </button>
              </>
            )}
          </p>
        )}
        {state === 'done' && month && (
          <p className="look-note num">
            We read {month.days} days. At that pace it’s <b>{roughly(month.secs)} a month</b>.{' '}
            <span className="tag">Estimate</span>
          </p>
        )}
        <ProjectBox onLook={(t) => void look(t)} busy={state === 'busy'} value={typed} />
      </div>
      <Veil />
    </section>
  );
}
