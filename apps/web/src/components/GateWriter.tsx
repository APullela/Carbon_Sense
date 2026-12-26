'use client';
import type { Edit, Judged } from '@cs/repeats/place';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LEMONADE } from '@/content/gate';
import { secretIn } from '@/lib/secrets';
import { copyText } from '@/lib/copy';
import { ENOUGH } from '@/lib/github';
import { gone, GONE } from '@/lib/gone';
import { Diff } from './Diff';
import { FileRead, useSteps } from './FileRead';
import { sentence } from '@/lib/quoted';
type Check = { name: string; path: string; repeats: number };
type Out = {
  who: 'ai' | 'rules';
  jobs: Judged[];
  left: { job: string; why: string }[];
  placed: string[];
  edits: Edit[];
  file: string;
  /** The file's page on GitHub, when it came from there. */
  at: string;
  /** What a short command such as `npm run css` stands for, for each job. */
  scripts: Record<string, { name: string; does: string }>;
  /** Jobs nobody was sure about, until the person said they know them. */
  mine: string[];
};
const LIMIT = 220;
const enc = (path: string) => path.split('/').map(encodeURIComponent).join('/');
const SAYS: Record<Judged['verdict'], string> = {
  'only-checks': 'Safe to skip',
  'does-more': 'Always runs',
  'not-sure': 'Not sure, so it always runs',
};
/** The file with the words the answer rests on, and below it what our code made of that answer. */
function Judge({ out }: { out: Out }) {
  const jobs = useMemo(
      () =>
        out.jobs.map((j) => ({
          ...j,
          verdict: out.left.some((l) => l.job === j.job)
            ? 'not-sure'
            : out.mine.includes(j.job)
              ? 'only-checks'
              : j.verdict,
        })),
      [out],
    ),
    no = out.jobs.filter((j) => j.was).length,
    n = useSteps(out.jobs.length + 1, true, Math.min(420, 2400 / (out.jobs.length + 1)));
  return (
    <FileRead
      text={out.file}
      jobs={jobs}
      n={n}
      foot={
        out.who !== 'ai'
          ? 'No AI was used for this answer.'
          : no
            ? `Then our code checked the answer, and changed ${no} of ${out.jobs.length}.`
            : 'Then our code checked the answer. Every quote is in the file.'
      }
    >
      <b>{out.who === 'ai' ? 'The AI read this.' : 'Our rules read this.'}</b> The marked words decided it.
    </FileRead>
  );
}
/** Reads one check, asks which of its jobs only look at the files, and puts the gate in front of those. */
export function GateWriter({ repo, checks }: { repo: string; checks: Check[] }) {
  const [on, setOn] = useState<boolean | null>(null),
    [pick, setPick] = useState(''),
    [own, setOwn] = useState(''),
    [state, set] = useState<'idle' | 'busy' | 'done' | 'error'>('idle'),
    [said, say] = useState(''),
    [out, setOut] = useState<Out | null>(null),
    [copied, setCopied] = useState('');
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_HELPER) {
      setOn(false);
      return;
    }
    fetch('/api/read-check', { signal: AbortSignal.timeout(6000) })
      .then((r) => (r.ok ? r.json() : { on: false }))
      .then((x: { on?: boolean }) => setOn(x.on === true))
      .catch(() => setOn(false));
  }, []);
  // The check with the most repeats comes first.
  const first = checks[0]?.path ?? '';
  /** Goes up with every new question, so a late answer about another check is dropped. */
  const turn = useRef(0);
  const choose = useCallback((path: string) => {
    turn.current++;
    setPick(path);
    setOut(null);
    set('idle');
    say('');
  }, []);
  useEffect(() => choose(first || 'sample'), [first, repo, choose]);
  const go = async () => {
    if (state === 'busy') return;
    const mine = ++turn.current,
      late = () => mine !== turn.current;
    set('busy');
    setOut(null);
    try {
      let file = pick === 'sample' ? LEMONADE : own;
      if (pick !== 'sample' && pick !== 'own') {
        say('Getting the file from GitHub');
        const r = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${enc(pick)}`, {
          signal: AbortSignal.timeout(20_000),
        }).catch(() => null);
        if (!r) throw new Error('GitHub didn’t answer. Check your internet and try again.');
        if (!r.ok)
          throw new Error(
            r.status === 404
              ? 'That file isn’t in the project any more. Pick another one.'
              : r.status === 429
                ? ENOUGH
                : `GitHub answered ${r.status}. Try again.`,
          );
        file = await r.text();
      }
      if (!file.trim()) throw new Error('Paste a check first.');
      if (late()) return;
      const { byRules, jobsOf, place, scriptOf, sends } = await import('@cs/repeats/place'),
        jobs = jobsOf(file);
      let judged = jobs.map(byRules),
        who: Out['who'] = 'rules',
        note = '';
      if (on && !secretIn(file)) {
        say('The AI is reading it');
        const r = await fetch('/api/read-check', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            signal: AbortSignal.timeout(45_000),
            body: JSON.stringify({ file, yes: true }),
          }).catch(() => null),
          v = (await r?.json().catch(() => null)) as { jobs?: Judged[]; error?: string } | null;
        if (late()) return;
        if (r?.ok && v?.jobs) {
          judged = v.jobs;
          who = 'ai';
        } else note = `${v?.error ?? 'The AI didn’t answer.'} This is what our own rules say.`;
      } else if (on)
        note = 'It holds something that looks like a password, so the AI didn’t see it. Our own rules read it.';
      const scripts: Out['scripts'] = {},
        short = judged.filter((j) => j.verdict === 'not-sure' && /^(npm|yarn|pnpm|bun)\s/.test(j.quote));
      if (short.length && pick !== 'sample' && pick !== 'own') {
        const pkg = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/package.json`, {
          signal: AbortSignal.timeout(8000),
        })
          .then((r) => (r.ok ? r.text() : ''))
          .catch(() => '');
        for (const j of short) {
          const s = scriptOf(j.quote, pkg);
          if (!s) continue;
          scripts[j.job] = s;
          // The short name may hide a command that sends something. Then nobody can tick it away.
          if (sends({ id: '', name: '', steps: [{ name: '', uses: '', run: s.does }] }))
            judged = judged.map((x) =>
              x === j ? { ...j, verdict: 'does-more', because: 'What it stands for sends something out.' } : x,
            );
        }
      }
      if (late()) return;
      const p = place(
        file,
        judged.filter((j) => j.verdict === 'only-checks').map((j) => j.job),
        pick !== 'own',
      );
      setOut({
        who,
        jobs: judged,
        ...p,
        file,
        scripts,
        mine: [],
        at: pick === 'sample' || pick === 'own' ? '' : `https://github.com/${repo}/blob/HEAD/${enc(pick)}`,
      });
      say(note);
      set('done');
    } catch (e) {
      if (late()) return;
      set('error');
      say(
        gone(e)
          ? GONE
          : e instanceof Error && !/abort|timeout/i.test(e.name)
            ? e.message
            : 'That took too long. Try again.',
      );
    }
  };
  /** A person may know what we don't. It only counts for jobs we aren't sure about, never for one that sends something. */
  const know = async (job: string, yes: boolean) => {
    const { place } = await import('@cs/repeats/place'),
      mine = yes ? [...out!.mine, job] : out!.mine.filter((x) => x !== job);
    setOut({
      ...out!,
      ...place(
        out!.file,
        out!.jobs.filter((j) => j.verdict === 'only-checks' || mine.includes(j.job)).map((j) => j.job),
        pick !== 'own',
      ),
      mine,
    });
  };
  const copy = async () => {
    const part = await import('@cs/scan').catch(() => null);
    if (!part) return say(GONE);
    await copyText(part.apply(out!.file, out!.edits)).then(
      () => setCopied('Copied'),
      () => setCopied('Your browser said no'),
    );
    setTimeout(() => setCopied(''), 1800);
  };
  return (
    <div className="writer stack">
      <form
        className="finder-ask"
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
      >
        <label className="field">
          Which check?
          <select value={pick} onChange={(e) => choose(e.target.value)}>
            {checks.map((c) => (
              <option key={c.path} value={c.path}>
                {c.name}
                {c.repeats ? `, ${c.repeats} ${c.repeats === 1 ? 'repeat' : 'repeats'}` : ''}
              </option>
            ))}
            <option value="sample">Sample: a lemonade stand</option>
            <option value="own">Paste my own</option>
          </select>
        </label>
        <button type="submit" className="btn" data-kind="ink">
          {state === 'busy' ? 'Reading' : 'Write its gate'}
        </button>
      </form>
      {pick === 'own' && (
        <label className="field">
          The file, from .github/workflows
          <textarea
            value={own}
            rows={9}
            spellCheck={false}
            onChange={(e) => setOwn(e.target.value)}
            maxLength={30_000}
          />
        </label>
      )}
      <p className="hint">
        {on === null
          ? 'Looking whether the AI is on.'
          : on
            ? 'Pressing the button sends this one file to Groq, whose computers run the AI. We look for passwords first.'
            : 'The AI isn’t switched on here, so our own plain rules read the file. They say “not sure” more often.'}
      </p>
      {pick === 'sample' && !out && (
        <pre translate="no" className="diff" aria-label="The sample check" tabIndex={0}>
          {LEMONADE.trim()}
        </pre>
      )}
      <div aria-live="polite">{said && <p className={state === 'error' ? 'warn' : ''}>{said}</p>}</div>
      {out && (
        <>
          <Judge key={turn.current} out={out} />
          <ul className="judged">
            {out.jobs.map((j) => {
              const l = out.left.find((x) => x.job === j.job),
                mine = out.mine.includes(j.job),
                s = out.scripts[j.job];
              return (
                <li key={j.job} data-v={l ? 'not-sure' : mine ? 'only-checks' : j.verdict}>
                  <b>{j.job}</b>
                  <span className="judged-v">
                    {l ? 'We can’t place a gate here' : mine ? 'You say it’s safe to skip' : SAYS[j.verdict]}
                  </span>
                  <p>
                    {l ? l.why : sentence(j.because)} {!l && j.quote && <code translate="no">{j.quote}</code>}
                  </p>
                  {!l && j.was && (
                    <p className="overruled">
                      The AI had said “{SAYS[j.was.verdict]}”
                      {j.was.quote ? (
                        <>
                          {' '}
                          and quoted <code translate="no">{j.was.quote}</code>
                        </>
                      ) : null}
                      . Our code didn’t accept that.
                    </p>
                  )}
                  {!l && s && (
                    <p>
                      In package.json, “{s.name}” is{' '}
                      <code translate="no">{s.does.length > LIMIT ? `${s.does.slice(0, LIMIT)}…` : s.does}</code>
                    </p>
                  )}
                  {j.verdict === 'not-sure' && !l && (
                    <label className="know">
                      <input type="checkbox" checked={mine} onChange={(e) => void know(j.job, e.target.checked)} />I
                      know this job. All it does is look at the files
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          <p>
            {out.placed.length
              ? 'Our code wrote these lines. Nothing changes until you put them in your project.'
              : out.jobs.some((j) => j.verdict === 'not-sure' && !out.left.some((x) => x.job === j.job))
                ? 'No job here is surely safe to skip, so we left the file as it is. If you know better about one we aren’t sure of, say so above.'
                : 'No job here is surely safe to skip, so we left the file as it is.'}
          </p>
          {out.placed.length > 0 && (
            <>
              <Diff text={out.file} edits={out.edits} around={1} />
              <p>
                <button type="button" className="btn" onClick={() => void copy()}>
                  <span aria-live="polite">{copied || 'Copy the new file'}</span>
                </button>
              </p>
              {out.at && (
                <p>
                  Then <a href={out.at}>open the file on GitHub</a>, press the pencil and paste it over the old one. In
                  a project that isn’t yours, GitHub turns that into a suggestion. Ask its people first.
                </p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
