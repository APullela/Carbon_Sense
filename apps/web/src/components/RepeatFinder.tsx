'use client';
import { projectOf, repeats, type Found } from '@cs/repeats';
import study from '@data/repeats.json';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ONE_IN } from '@/content/repeats';
import { pace, roughly } from '@/lib/pace';
import { NoAnswer } from '@/lib/github';
import { readRuns, stoppedByGate } from '@/lib/runs';
import { saved } from '@/lib/saved';
import { RunField } from './RunField';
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
const TRY = ['twbs/bootstrap', 'freeCodeCamp/freeCodeCamp', 'microsoft/vscode'];
const FEW = Array.from({ length: ONE_IN }, (_, i) => i === ONE_IN - 4);
/** `stopped`: repeats that the project's own gate already ended after a few seconds. `from`: the day, if this is an answer we saved. */
export type Answer = Found & { repo: string; total: number; read: number; stopped: Set<number>; from?: string };
/** Looking twice at the same project in ten minutes asks GitHub once. It only allows 60 questions an hour. */
const seen = new Map<string, { at: number; a: Answer }>(),
  FRESH = 600_000;
/** Type a project, and see which of its automatic checks ran again on files that had already passed. */
export function RepeatFinder({
  pages = 5,
  onAnswer,
  gate,
  link,
  more,
}: {
  pages?: number;
  onAnswer?: (a: Answer | null) => void;
  gate?: boolean;
  /** Keeps the project in the page's address, so the answer can be sent to somebody. */
  link?: boolean;
  more?: ReactNode;
}) {
  const [typed, type] = useState(''),
    [state, set] = useState<'idle' | 'busy' | 'done' | 'error'>('idle'),
    [said, say] = useState(''),
    [a, answer] = useState<Answer | null>(null),
    stop = useRef<AbortController | null>(null),
    asking = useRef('');
  useEffect(
    () => () => {
      stop.current?.abort();
      asking.current = '';
    },
    [],
  );
  const look = async (text: string) => {
    const repo = projectOf(text);
    // Pressing twice must not ask twice. GitHub counts every question.
    if (repo && asking.current === repo) return;
    stop.current?.abort();
    asking.current = '';
    answer(null);
    onAnswer?.(null);
    if (!repo) {
      set('error');
      say('Type it like owner/name, or paste the address from GitHub.');
      return;
    }
    if (link) history.replaceState(history.state, '', `?of=${repo}`);
    const c = (stop.current = new AbortController());
    set('busy');
    say('Asking GitHub');
    asking.current = repo;
    const show = (out: Answer) => {
        answer(out);
        onAnswer?.(out);
        set('done');
      },
      key = `${pages} ${repo.toLowerCase()}`,
      had = seen.get(key);
    if (had && Date.now() - had.at < FRESH) {
      asking.current = '';
      show(had.a);
      return;
    }
    try {
      const got = await readRuns(repo, pages, c.signal, (n) => say(`${n} runs read`)),
        found = repeats(got.runs),
        stopped = await stoppedByGate(repo, found.repeats, c.signal),
        out = { ...found, repo, total: got.total, read: got.runs.length, stopped };
      if (c.signal.aborted) return;
      seen.set(key, { at: Date.now(), a: out });
      show(out);
    } catch (e) {
      if (c.signal.aborted) return;
      const old = e instanceof NoAnswer ? await saved(repo).catch(() => null) : null;
      if (c.signal.aborted) return;
      if (old) {
        show({
          ...repeats(old.runs),
          repo,
          total: old.total,
          read: old.runs.length,
          stopped: old.stopped,
          from: old.on,
        });
        return;
      }
      set('error');
      say(e instanceof Error ? e.message : 'That didn’t work. Try again.');
    } finally {
      if (stop.current === c) asking.current = '';
    }
  };
  const first = useRef(look);
  useEffect(() => {
    const of = link && projectOf(new URLSearchParams(location.search).get('of') ?? '');
    if (!of) return;
    type(of);
    void first.current(of);
  }, [link]);
  const hot = new Set(a?.repeats.map((r) => r.run.id)),
    n = a?.checks.length ?? 0,
    m = a?.repeats.length ?? 0,
    k = a?.stopped.size ?? 0,
    secs = a?.repeats.reduce((s, r) => s + r.run.secs, 0) ?? 0,
    month = link && a && !k ? pace(a) : null;
  return (
    <div className="finder">
      <form
        className="finder-ask"
        onSubmit={(e) => {
          e.preventDefault();
          void look(typed);
        }}
      >
        <label className="field">
          A public project on GitHub
          <input
            type="text"
            value={typed}
            placeholder="owner/name"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button type="submit" className="btn" data-kind="ink">
          {state === 'busy' ? 'Looking' : 'Look'}
        </button>
      </form>
      <p className="finder-try">
        Or try{' '}
        {(link ? [...TRY, 'APullela/Carbon_Sense'] : TRY).map((t) => (
          <button
            key={t}
            type="button"
            className="how"
            onClick={() => {
              type(t);
              void look(t);
            }}
          >
            {t.split('/')[1]}
          </button>
        ))}
      </p>
      <div className="finder-out" data-state={state}>
        {n ? (
          <RunField
            cells={a!.checks.map((r) => (a!.stopped.has(r.id) ? 'stopped' : hot.has(r.id)))}
            gate={gate}
            shape={link ? undefined : 4.4}
            say={`${n} checks, ${m} of them repeats`}
          />
        ) : (
          <RunField cells={FEW} gate={gate} say={`${ONE_IN} checks, one of them a repeat`} wide={link ? ONE_IN : 6} />
        )}
        <div aria-live="polite">
          {state === 'busy' || state === 'error' ? (
            <p className="finder-say">{said}</p>
          ) : !a ? (
            <p className="finder-say">
              <b>1 in {ONE_IN}</b> was a repeat at {study.projects} well-known projects.
            </p>
          ) : !a.read ? (
            <p className="finder-say">{a.repo} has no automatic checks on GitHub.</p>
          ) : !n ? (
            <p className="finder-say">We read {a.read} runs and none of them check the code.</p>
          ) : (
            <p className="finder-say num">
              <b>
                {m} of {n}
              </b>{' '}
              {k
                ? `had already passed on the same files. This project has the gate, and it stopped ${k === m ? (k === 1 ? 'it' : `all ${k}`) : `${k} of them`}.`
                : m
                  ? gate
                    ? `would have been skipped. That’s ${share(m, n)} of this project’s newest checks, and ${long(secs)} of running.`
                    : `ran again on files that had already passed. That’s ${share(m, n)}, and ${long(secs)} of running.`
                  : 'checks were repeats. This project is doing fine.'}
            </p>
          )}
          {a?.from && state === 'done' && (
            <p>
              GitHub didn’t answer just now, so this is what we read on{' '}
              {new Date(`${a.from}T12:00`).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              .
            </p>
          )}
          {month && state === 'done' && (
            <p className="num">
              We read {month.days} days. At that pace it’s about <b>{roughly(month.secs)} a month</b> that a gate could
              skip. <span className="tag">Estimate</span>
            </p>
          )}
        </div>
      </div>
      {more}
    </div>
  );
}
