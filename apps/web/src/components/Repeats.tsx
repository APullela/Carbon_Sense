'use client';
import { useMemo, useState } from 'react';
import { Command } from './Copy';
import { GateWriter } from './GateWriter';
import { WhoDoes } from './WhoDoes';
import { eventName, long, RepeatFinder, share, type Answer } from './RepeatFinder';
import places from '@data/places.json';
import { OWN } from '@/content/gate';
import { REPO, SETUP } from '@/content/helper';
import { note } from '@/lib/note';
import { copyText } from '@/lib/copy';
import { Past } from './Past';
import { Said } from './Said';
import { Veil } from './Veil';
import { Stand } from './Stand';
import { Versus } from './Versus';
import { Wait } from './Wait';
import { When } from './When';
import { Which } from './Which';
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
/** The whole prototype on one page: find the repeats, let a gate be written, and stop them on your own computer too. */
export function Repeats() {
  const [a, set] = useState<Answer | null>(null),
    [all, setAll] = useState(false),
    [said, say] = useState(''),
    checks = useMemo(() => {
      const m = new Map<string, { name: string; path: string; repeats: number; runs: number }>();
      for (const r of a?.checks ?? []) {
        // GitHub writes "file@branch" for some runs.
        const path = r.path.split('@')[0]!;
        if (!path.startsWith('.github/workflows/')) continue;
        const x = m.get(path) ?? { name: r.name, path, repeats: 0, runs: 0 };
        x.runs++;
        m.set(path, x);
      }
      for (const { run } of a?.repeats ?? []) {
        const x = m.get(run.path.split('@')[0]!);
        if (x) x.repeats++;
      }
      return [...m.values()].sort((p, q) => q.repeats - p.repeats || q.runs - p.runs);
    }, [a]),
    list = a ? [...a.repeats].reverse() : [];
  const copy = async () => {
    if (!a) return;
    const secs = a.repeats.reduce((s, r) => s + r.run.secs, 0);
    await copyText(note(a, share(a.repeats.length, a.checks.length), long(secs))).then(
      () => say('Copied'),
      () => say('Your browser said no'),
    );
    setTimeout(() => say(''), 1800);
  };
  return (
    <>
      <RepeatFinder onAnswer={set} />
      <div className="after">
        {a && <Which a={a} />}
        {a && <When a={a} />}
        {a && <Past a={a} />}
        {list.length > 0 && (
          <section className="after-list" id="list">
            <h2>The newest repeats</h2>
            <ul className="replist">
              {list.slice(0, all ? 60 : 4).map(({ run, first }) => (
                <li key={run.id}>
                  <a href={run.url}>{run.name}</a> ran on {day.format(new Date(run.at))} because of{' '}
                  {eventName(run.event)}. It had <a href={first.url}>passed on the same files</a> on{' '}
                  {day.format(new Date(first.at))}.{a?.stopped.has(run.id) && ' The gate stopped it.'}
                </li>
              ))}
            </ul>
            <div className="row">
              {list.length > 4 && (
                <button type="button" className="how" onClick={() => setAll(!all)}>
                  {all ? 'Show fewer' : `Show ${Math.min(60, list.length)}`}
                </button>
              )}
              {a && a.stopped.size === 0 && (
                <button type="button" className="how" onClick={() => void copy()}>
                  <span aria-live="polite">{said || 'Copy a note for the project'}</span>
                </button>
              )}
            </div>
          </section>
        )}
        <section className="after-gate" id="gate">
          <div>
            <h2>
              <Said>Is it safe to skip? Let the AI read the job.</Said>
            </h2>
            <p>
              The gate asks one thing before a check starts: did this already pass on exactly these files? If anything
              is unclear, the check runs.
            </p>
            <details>
              <summary>Who does what, and how we tested it</summary>
              <WhoDoes />
              <p>
                <b>It runs in front of our own check.</b> On December 24, 2026 the check took {OWN.full} seconds. We
                pushed again without changing a file, and it stopped after {OWN.skipped}.{' '}
                <a href={OWN.first}>The first run</a>, <a href={OWN.second}>the second run</a>
              </p>
              <p>
                <b>It writes carefully.</b> On our own computer, we let it put a gate into every job it could:{' '}
                {places.gates.toLocaleString('en-US')} jobs in {places.files.toLocaleString('en-US')} real workflow
                files. Take the gates out again, and every file says exactly what it said before.{' '}
                <a href="https://github.com/rhysd/actionlint">actionlint</a>, a free tool that knows GitHub’s rules,
                found no new mistake in them. We didn’t run them.{' '}
                <a href={`${REPO}/blob/main/tools/places.mjs`}>See the test</a>
              </p>
            </details>
          </div>
          <div className="box">
            <GateWriter repo={a?.repo ?? ''} checks={checks} />
          </div>
        </section>
        <Wait />
        <Stand a={a} />
        <Versus />
        <section className="after-once" id="once">
          <h2>On your own computer too</h2>
          <p>
            Put <code translate="no">once</code> in front of a slow command. After it has passed, it only runs again
            when a file, the command or your computer has changed. Passes count for seven days, and nothing is sent.
          </p>
          <details>
            <summary>Set it up</summary>
            {SETUP.map((s) => (
              <Command key={s.cmd} text={s.cmd} />
            ))}
            <Command text="npm run helper -- once --in ../my-project -- npm test" />
          </details>
        </section>
        <Veil />
      </div>
    </>
  );
}
