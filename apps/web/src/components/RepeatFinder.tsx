'use client';
import { projectOf, repeats, type Found } from '@cs/repeats';
import study from '@data/repeats.json';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ONE_IN } from '@/content/repeats';
import { readRuns } from '@/lib/runs';
import { RunField } from './RunField';
export const share = (n: number, of: number) => {
  const p = (n / Math.max(1, of)) * 100;
  return p > 0 && p < 1 ? 'less than 1%' : `${Math.round(p)}%`;
};
const EVENT: Record<string, string> = {
  push: 'a push',
  pull_request: 'a pull request',
  merge_group: 'a merge',
};
export const eventName = (e: string) => EVENT[e] ?? e;
const TRY = ['twbs/bootstrap', 'freeCodeCamp/freeCodeCamp', 'TheAlgorithms/Python'];
const FEW = Array.from({ length: ONE_IN }, (_, i) => i === ONE_IN - 4);
export type Answer = Found & { repo: string; total: number; read: number };
/** Type a project, and see which of its automatic checks ran again on files that had already passed. */
export function RepeatFinder({
  pages = 5,
  onAnswer,
  gate,
  more,
}: {
  pages?: number;
  onAnswer?: (a: Answer | null) => void;
  gate?: boolean;
  more?: ReactNode;
}) {
  const [typed, type] = useState(''),
    [state, set] = useState<'idle' | 'busy' | 'done' | 'error'>('idle'),
    [said, say] = useState(''),
    [a, answer] = useState<Answer | null>(null),
    stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const look = async (text: string) => {
    const repo = projectOf(text);
    stop.current?.abort();
    answer(null);
    onAnswer?.(null);
    if (!repo) {
      set('error');
      say('Type it like owner/name, or paste the address from GitHub.');
      return;
    }
    const c = (stop.current = new AbortController());
    set('busy');
    say('Asking GitHub');
    try {
      const got = await readRuns(repo, pages, c.signal, (n) => say(`${n} runs read`)),
        out = { ...repeats(got.runs), repo, total: got.total, read: got.runs.length };
      if (c.signal.aborted) return;
      answer(out);
      onAnswer?.(out);
      set('done');
    } catch (e) {
      if (c.signal.aborted) return;
      set('error');
      say(e instanceof Error ? e.message : 'That didn’t work. Try again.');
    }
  };
  const hot = new Set(a?.repeats.map((r) => r.run.id)),
    n = a?.checks.length ?? 0,
    m = a?.repeats.length ?? 0;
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
        {TRY.map((t) => (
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
          <RunField cells={a!.checks.map((r) => hot.has(r.id))} gate={gate} say={`${n} checks, ${m} of them repeats`} />
        ) : (
          <RunField cells={FEW} gate={gate} say={`${ONE_IN} checks, one of them a repeat`} wide={ONE_IN} />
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
              {m
                ? gate
                  ? `would have been skipped. That’s ${share(m, n)} of this project’s newest checks.`
                  : `ran again on files that had already passed. That’s ${share(m, n)}.`
                : 'checks were repeats. This project is doing fine.'}
            </p>
          )}
        </div>
      </div>
      {more}
    </div>
  );
}
