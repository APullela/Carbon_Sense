'use client';
import { apply, askClaude, JAVA, rank, RULES, toPatch, type Edit, type Finding } from '@cs/scan';
import { Main } from './Main';
import { Name, parts as pieces } from './Name';
import { RUNS, type Runs } from '@cs/energy';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import real from '@data/scan-real.json';
import score from '@data/scan-score.json';
import lemonade from '@/content/lemonade.json';
import { N } from '@/lib/lights/data';
import { store } from '@/lib/env';
import { guesses } from '@/lib/names';
import { projectOf, wordOf } from '@cs/repeats';
import { fromDrop, fromGitHub, fromInput, type Got } from '@/lib/gather';
import { branch, files as helperFiles, hello, type Hello } from '@/lib/local';
import type { Say } from '@/lib/scan.worker';
import { copyText } from '@/lib/copy';
import { GONE } from '@/lib/gone';
import { AskClaude } from './AskClaude';
import { Code, Diff } from './Diff';
import { Hold } from './Hold';
import { Pile, usePiles } from './Pile';
import { ProjectBox } from './ProjectBox';
import { HowToHelper, Prove, type Chosen } from './Prove';
import { Said } from './Said';
import { Veil } from './Veil';
type State =
  | { kind: 'empty' }
  | { kind: 'reading'; words: string }
  | { kind: 'scanning'; done: number; all: number; path: string }
  | { kind: 'done'; ms: number; skipped: { path: string; why: string }[] }
  /** What half a name could mean. */
  | { kind: 'which'; list: string[] }
  | { kind: 'error'; words: string };
const SAMPLE: Got = { name: 'Lemonade', files: lemonade, all: lemonade.length, from: 'sample' },
  WHYS = ['It rarely runs', 'The list is always short', 'It has to work this way'];
type Fine = Record<string, string>;
const memo = (name: string) => `cs-fine:${name}`,
  /** The lines of a find with two before them, and the line where its loop begins. If a function does the asking, a piece of that one too. */
  around = (f: Finding) => {
    const main: [number, number] = [Math.max(1, f.line - 2), f.line + f.code.split('\n').length - 1],
      at = f.inside && !f.inside.file ? f.inside.line : 0,
      all: [number, number][] = [main];
    if (at) all.push([Math.max(1, at - 2), at]);
    if (f.loop) all.push([f.loop, f.loop]);
    const parts: [number, number][] = [];
    for (const [a, b] of all.sort((x, y) => x[0] - y[0])) {
      const last = parts.at(-1);
      // Up to three lines between two pieces are shown too.
      if (last && a <= last[1] + 4) last[1] = Math.max(last[1], b);
      else parts.push([a, b]);
    }
    return { parts, hot: [f.line, ...(f.also ?? []), at] };
  },
  /** Every round of small projects the scanner was tried on. */
  TRIED = [real.students, real.fresh, real.java, real.newest],
  mark = (f: Finding) => `${f.rule}:${f.file}:${f.code.split('\n')[0]!.trim()}`;
/** Everything the scanner knows, in its own words, so nobody has to guess what it looks for. */
function Looks() {
  const all = Object.entries(RULES),
    list = (ci: boolean) => all.filter(([id]) => id.startsWith('ci-') === ci).map(([, r]) => r);
  return (
    <section className="stack" aria-labelledby="looks" style={{ gap: 36 }}>
      <h2 id="looks">What it looks for</h2>
      {[false, true].map((ci) => (
        <div key={String(ci)} className="stack" style={{ gap: 18 }}>
          <h3>{ci ? 'In GitHub Actions' : 'In your code'}</h3>
          <ul className="looks">
            {list(ci).map((r) => (
              <li key={r.name}>
                <b>{r.name}</b>
                <p>{r.why}</p>
                <p className="hint">
                  <b>Fine when:</b> {r.fineWhen.charAt(0).toLowerCase() + r.fineWhen.slice(1)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
/** Two fixes can both need the same import. One copy is enough. */
export function together(list: Edit[]): Edit[] {
  const seen = new Set<string>();
  return list.filter((e) => {
    if (e.remove || e.line > 40) return true;
    const k = `${e.line}:${e.add.join('\n')}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
const clash = (a: Edit[], b: Edit[]) =>
  a.some(
    (x) => x.remove > 0 && b.some((y) => y.remove > 0 && x.line < y.line + y.remove && y.line < x.line + x.remove),
  );
export function Scanner() {
  const [state, set] = useState<State>({ kind: 'empty' }),
    [got, setGot] = useState<Got | null>(null),
    [found, setFound] = useState<Finding[]>([]),
    [runs, setRuns] = useState<Record<string, Runs>>({}),
    [fine, setFine] = useState<Fine>({}),
    [ok, setOk] = useState<Record<string, Edit[]>>({}),
    [own, setOwn] = useState<Record<string, Edit[]>>({}),
    [at, setAt] = useState(''),
    [all, setAll] = useState(false),
    [repo, setRepo] = useState(''),
    [over, setOver] = useState(false),
    [helper, setHelper] = useState<Hello | null>(null),
    [[told, said], hear] = useState<['one' | 'fixes', string]>(['one', '']),
    say = useCallback((s: string, where: 'one' | 'fixes' = 'one') => hear([where, s]), []),
    [asking, setAsking] = useState(false);
  const worker = useRef<Worker | null>(null),
    stop = useRef<AbortController | null>(null),
    /** Goes up with every new thing to read, and with Cancel, so a late folder can't come back by itself. */
    turn = useRef(0),
    detail = useRef<HTMLElement>(null),
    folder = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null),
    top = useRef<HTMLDivElement>(null),
    before = useRef('empty');
  useEffect(() => {
    void hello().then(setHelper);
    return () => {
      worker.current?.terminate();
      stop.current?.abort();
    };
  }, []);
  // On a wide window the box for a project's name is further down, and the answer to it comes up here.
  useEffect(() => {
    const h = top.current?.querySelector('h1'),
      was = before.current;
    before.current = state.kind;
    if (!h) return;
    // The button that was pressed is gone, and the keyboard would start again at the top of the page.
    const lost = was !== state.kind && document.activeElement === document.body;
    if (state.kind === 'which' || (lost && (state.kind === 'done' || state.kind === 'empty')))
      h.focus({ preventScroll: true });
    if (state.kind === 'empty') return;
    // Up there, the menu needs its room too.
    if (h.getBoundingClientRect().top < 70)
      scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [state.kind]);
  const cancel = useCallback(() => {
    turn.current++;
    worker.current?.terminate();
    worker.current = null;
    stop.current?.abort();
    set({ kind: 'empty' });
  }, []);
  const scan = useCallback(
    (g: Got) => {
      if (!g.files.length) {
        set({
          kind: 'error',
          words: `${g.mostly ? `This is in ${g.mostly}, and we can’t read that yet. ` : ''}We read Python, JavaScript, TypeScript, Java and GitHub Actions files, and found none here.`,
        });
        return;
      }
      worker.current?.terminate();
      const w = (worker.current = new Worker(new URL('../lib/scan.worker.ts', import.meta.url), { type: 'module' }));
      setGot(g);
      set({ kind: 'scanning', done: 0, all: g.files.length, path: '' });
      let kept: Fine = {},
        often: Record<string, Runs> = {};
      try {
        kept = JSON.parse(store.get(memo(g.name)) ?? '{}') as Fine;
        often = JSON.parse(store.get(`cs-runs:${g.name}`) ?? '{}') as Record<string, Runs>;
      } catch {
        /* start fresh */
      }
      setFine(kept);
      setRuns(often);
      setOk({});
      setOwn({});
      setAll(false);
      say('');
      let heard = false;
      w.onmessage = (e: MessageEvent<Say>) => {
        heard = true;
        const m = e.data;
        if (m.kind === 'progress') set({ kind: 'scanning', done: m.done, all: m.all, path: m.path });
        else {
          w.terminate();
          if (worker.current === w) worker.current = null;
          if (m.kind === 'error')
            set({
              kind: 'error',
              words: 'The scanner couldn’t start in this browser. Try the newest Chrome, Safari or Firefox.',
            });
          else {
            const l = rank(m.found.map((f) => ({ ...f, runs: often[f.file] ?? null })));
            setFound(l);
            setAt(l.find((f) => !kept[mark(f)])?.id ?? '');
            set({ kind: 'done', ms: m.ms, skipped: m.skipped });
          }
        }
      };
      w.onerror = () => {
        set({
          kind: 'error',
          words: heard ? 'The scanner stopped. Try again, or scan a smaller folder.' : GONE,
        });
      };
      w.postMessage({ files: g.files, size: g.all, locks: g.locks, whole: g.from === 'github' });
    },
    [say],
  );
  const from = async (get: (tell: (words: string) => void) => Promise<Got>, words: string) => {
    const mine = ++turn.current;
    set({ kind: 'reading', words });
    try {
      const g = await get((w) => mine === turn.current && set({ kind: 'reading', words: w }));
      if (mine === turn.current) scan(g);
    } catch (e) {
      if (mine !== turn.current) return;
      set({ kind: 'error', words: e instanceof Error ? e.message : 'We couldn’t read that.' });
    }
  };
  const github = (typed: string) => {
    setRepo(typed);
    stop.current?.abort();
    const c = (stop.current = new AbortController()),
      half = projectOf(typed) ? null : wordOf(typed);
    if (half) {
      const mine = ++turn.current,
        to = (s: State) => void (mine === turn.current && set(s));
      set({ kind: 'reading', words: `Looking for ${half.word} on GitHub` });
      guesses(half, c.signal).then(
        (list) =>
          to(
            list.length
              ? { kind: 'which', list }
              : {
                  kind: 'error',
                  words: `We found no public project for ${half.word}. Type it like owner/project, or paste the address from GitHub.`,
                },
          ),
        (e: unknown) =>
          to({
            kind: 'error',
            words: `${e instanceof Error ? e.message : 'GitHub didn’t answer.'} With the whole name, like owner/project, it may work.`,
          }),
      );
      return;
    }
    void from((tell) => fromGitHub(typed, c.signal, tell), 'Asking GitHub');
  };
  /** The finder sends people here with the name of their project in the address. */
  const first = useRef(github);
  useEffect(() => {
    const of = new URLSearchParams(location.search).get('of');
    if (of) first.current(of);
  }, []);
  const list = useMemo(() => rank(found.map((f) => ({ ...f, runs: runs[f.file] ?? null }))), [found, runs]),
    live = list.filter((f) => !fine[mark(f)]),
    hidden = list.filter((f) => fine[mark(f)]),
    show = all ? live : live.slice(0, 10),
    now = live.find((f) => f.id === at) ?? null,
    text = now ? (got?.files.find((f) => f.path === now.file)?.text ?? '') : '',
    fix = now ? (own[now.id] ? { edits: own[now.id]!, changed: '', careful: '' } : now.fix) : null;
  const chosen: Chosen[] = useMemo(() => {
      const by = new Map<string, Chosen>();
      for (const f of list)
        if (ok[f.id]) {
          const c = by.get(f.file);
          if (c) {
            c.edits = together([...c.edits, ...ok[f.id]!]);
            c.fixes++;
          } else by.set(f.file, { file: f.file, fixes: 1, edits: [...ok[f.id]!], rule: f.rule, runs: f.runs });
        }
      return [...by.values()];
    }, [list, ok]),
    count = Object.keys(ok).length,
    open = live.filter((f) => !ok[f.id]).length;
  const pick = (id: string) => {
    setAt(id);
    say('');
    if (innerWidth < 940) requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'start' }));
  };
  /** The next one on the list that still waits, and from the end back to the start. */
  const after = now
    ? [...live.slice(live.indexOf(now) + 1), ...live.slice(0, live.indexOf(now))].find((f) => !ok[f.id])
    : undefined;
  const further = () => {
    pick(after!.id);
    // The button is gone with its article, so the keyboard goes to the new headline.
    requestAnimationFrame(() => {
      const h = detail.current?.querySelector('h2');
      h?.focus({ preventScroll: true });
      if (h && h.getBoundingClientRect().top < 70) detail.current!.scrollIntoView({ block: 'start' });
    });
  };
  const next = after && (
    <button type="button" className="btn small" onClick={further}>
      Next one
    </button>
  );
  const accept = (f: Finding, e: Edit[]) => {
    if (ok[f.id]) return;
    const same = chosen.find((c) => c.file === f.file);
    if (same && clash(same.edits, e)) {
      say('This fix changes the same lines as one you accepted. Undo that one first.');
      return;
    }
    setOk((o) => ({ ...o, [f.id]: e }));
    say(open > 1 ? `Accepted. ${open - 1} to go.` : 'Accepted. That was the last one.');
  };
  const undo = (id: string) => {
    setOk((o) => {
      const n = { ...o };
      delete n[id];
      return n;
    });
    say('Undone.');
  };
  const often = (p: string, r: Runs) => {
      const n = { ...runs, [p]: r };
      setRuns(n);
      store.set(`cs-runs:${got!.name}`, JSON.stringify(n));
    },
    markFine = (f: Finding, why: string) => {
      const n = { ...fine, [mark(f)]: why };
      setFine(n);
      store.set(memo(got!.name), JSON.stringify(n));
      if (ok[f.id]) undo(f.id);
      setAt(live.find((x) => x.id !== f.id)?.id ?? '');
    },
    back = (f: Finding) => {
      const n = { ...fine };
      delete n[mark(f)];
      setFine(n);
      store.set(memo(got!.name), JSON.stringify(n));
      setAt(f.id);
    };
  const patch = () => {
    const t = toPatch(
        chosen.map((c) => ({ path: c.file, text: got!.files.find((f) => f.path === c.file)!.text, edits: c.edits })),
      ),
      a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/x-patch' }));
    a.download = `${got!.name.replace(/[^\w-]+/g, '-').toLowerCase()}-carbonsense.patch`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    say('Saved to your downloads. In your project’s folder, type git apply and then the file’s name.', 'fixes');
  };
  const busy = state.kind === 'reading' || state.kind === 'scanning',
    lines = got?.files.map((f) => f.text.split('\n').length) ?? [],
    total = lines.reduce((a, b) => a + b, 0),
    /** Small projects get a light for each line of code, and big ones a light for each file. */
    byLine = total <= N,
    wide = (l: Finding[]) =>
      byLine
        ? new Set(
            l.flatMap((f) =>
              f.code
                .trimEnd()
                .split('\n')
                .map((_, k) => `${f.file}:${f.line + k}`),
            ),
          ).size
        : new Set(l.map((f) => f.file)).size,
    pile =
      state.kind === 'done' && got
        ? {
            n: byLine ? total : Math.min(N, got.files.length - state.skipped.length),
            hot: wide(live.filter((f) => !ok[f.id])),
            mint: wide(live.filter((f) => ok[f.id])),
          }
        : null;
  usePiles(`${state.kind} ${JSON.stringify(pile)}`, 1);
  if (state.kind !== 'done' || !got)
    return (
      <>
        <header className="sky sky-scan" data-lights="" data-sky="dark" ref={top}>
          <div
            className="drop"
            data-over={over ? '' : undefined}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              const d = e.dataTransfer;
              void from(() => fromDrop(d), 'Opening the folder');
            }}
          >
            <h1 tabIndex={-1}>
              <Said>
                {busy
                  ? state.kind === 'reading'
                    ? state.words
                    : 'Reading your code'
                  : state.kind === 'which'
                    ? 'Which one is it?'
                    : ''}
              </Said>
              {!busy && state.kind !== 'which' && (
                <>
                  <span className="mouse">
                    <Said>Drop a folder. Its waste lights up.</Said>
                  </span>
                  {/* A phone has no folder of code to drop. */}
                  <span className="finger">
                    <Said>Name a project. Its waste lights up.</Said>
                  </span>
                </>
              )}
            </h1>
            {busy ? (
              <>
                {state.kind === 'scanning' && (
                  <>
                    <div
                      className="meter"
                      style={{ width: '100%' }}
                      role="progressbar"
                      aria-label="Files read"
                      aria-valuemin={0}
                      aria-valuemax={state.all}
                      aria-valuenow={state.done}
                    >
                      <i style={{ width: `${(state.done / Math.max(1, state.all)) * 100}%` }} />
                    </div>
                    <p className="num">
                      {state.done} of {state.all}. {state.path}
                    </p>
                  </>
                )}
                <button type="button" className="btn small" data-kind="line" onClick={cancel}>
                  Cancel
                </button>
              </>
            ) : state.kind === 'which' ? (
              <>
                <ul className="look-which">
                  {state.list.map((r) => (
                    <li key={r}>
                      <a
                        href={`/scan?of=${r}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                          e.preventDefault();
                          github(r);
                        }}
                      >
                        {r.split('/')[0]}/<wbr />
                        <b>{r.split('/')[1]}</b>
                      </a>
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn small" data-kind="line" onClick={cancel}>
                  Something else
                </button>
              </>
            ) : (
              <>
                <p className="big mouse">Your files stay on this computer. The scanner runs here, in your browser.</p>
                <div className="finger drop-name">
                  <ProjectBox onLook={github} value={repo} go="Scan it" />
                  <p>Your browser reads the code straight from GitHub, and the scanner runs right here.</p>
                </div>
                {state.kind === 'error' && (
                  <p className="askbox-bad" role="alert">
                    {state.words}
                  </p>
                )}
                <div className="line">
                  <Main className="btn mouse" onClick={() => folder.current?.click()}>
                    Choose a folder
                  </Main>
                  <button type="button" className="btn" data-kind="line" onClick={() => file.current?.click()}>
                    Choose files
                  </button>
                  <button type="button" className="btn" data-kind="line" onClick={() => scan(SAMPLE)}>
                    Scan Lemonade
                  </button>
                </div>
                <p className="quiet">
                  Python, JavaScript, TypeScript, Java and GitHub Actions. Lemonade is a small made-up app.{' '}
                  <span className="tag">Sample</span>
                </p>
              </>
            )}
            <input
              ref={folder}
              type="file"
              hidden
              multiple
              {...{ webkitdirectory: '' }}
              onChange={(e) => {
                const l = e.target.files;
                if (l?.length) void from(() => fromInput(l), 'Opening the folder');
                // Or choosing the same folder again, after changing something in it, would do nothing.
                e.target.value = '';
              }}
            />
            <input
              ref={file}
              type="file"
              hidden
              multiple
              onChange={(e) => {
                const l = e.target.files;
                if (l?.length) void from(() => fromInput(l), 'Opening the files');
                e.target.value = '';
              }}
            />
          </div>
          <figure className="scan-test">
            <div>
              <Pile n={score.waste} hot={score.found} />
            </div>
            <div>
              <Pile n={score.traps} hot={score.fooled} />
            </div>
            <figcaption>
              <span>
                <b className="num">
                  {score.found} of {score.waste}
                </b>{' '}
                wasteful pieces of our own test found
              </span>
              <span>
                <b className="num">{score.fooled}</b> of {score.traps} harmless ones mistaken for waste
              </span>
            </figcaption>
            <p className="quiet">
              We wrote that test ourselves. On new projects, {real.newest.wrong} of {real.newest.found} finds were
              wrong. Since then we fixed most of the causes. <a href="/how-we-know#scanner">How we know</a>
            </p>
          </figure>
          <Veil />
        </header>
        <div className="sheetpage">
          <div className="two">
            <div className="stack">
              {helper && (
                <div className="box fillc">
                  <h3>The helper is on</h3>
                  <p>
                    It can read <b style={{ overflowWrap: 'anywhere' }}>{helper.folder}</b>
                  </p>
                  <p>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() =>
                        void from(async () => {
                          const r = await helperFiles();
                          return { name: helper.name, files: r.files, all: r.all, locks: r.locks, from: 'helper' };
                        }, 'Reading the folder')
                      }
                    >
                      Scan this folder
                    </button>
                  </p>
                </div>
              )}
              {!helper && (
                <form
                  className="stack mouse"
                  style={{ gap: 12 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const typed = String(new FormData(e.currentTarget).get('repo') ?? '');
                    if (!typed.trim()) return;
                    github(typed);
                  }}
                >
                  <h3>
                    <label htmlFor="repo">Or read a public GitHub repo</label>
                  </h3>
                  <div className="line">
                    <input
                      id="repo"
                      name="repo"
                      className="text"
                      placeholder="owner/project"
                      value={repo}
                      onChange={(e) => setRepo(e.target.value)}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoComplete="off"
                    />
                    <button type="submit" className="btn small">
                      Read it
                    </button>
                  </div>
                  <p className="hint">Your browser asks GitHub for the files. They don’t go through us.</p>
                </form>
              )}
            </div>
            <div id="prove">
              <h3>Want to prove a fix?</h3>
              <p>
                Scan your project here and accept a fix. Then our helper measures it on your computer, which needs Node
                22.18 or newer. This page shows you how once you’ve accepted one.
              </p>
              <p>
                On Lemonade, one fix made the job do 4 times less work. <span className="tag">Sample</span>{' '}
                <a href="/how-we-know#sample">How we measured it</a>
              </p>
            </div>
          </div>
          <Looks />
          <Veil />
        </div>
      </>
    );
  const seen = got.files.length - state.skipped.length;
  const title = (
    <>
      <div style={{ minWidth: 0 }}>
        {/* A long name breaks after a line or a dot, and only then in the middle of a word. */}
        <h1 className="repo" tabIndex={-1}>
          <span
            style={{ '--fit': Math.min(1, 11.5 / Math.max(...pieces(got.name).map((x) => x.length))) } as CSSProperties}
          >
            <Name of={got.name} />
          </span>
        </h1>
        <p className="num" style={{ marginTop: 12 }} aria-live="polite">
          {live.length === 0
            ? got.mostly || got.part
              ? `Nothing in the part we ${got.part ? '' : 'can '}read wastes work.`
              : 'Nothing here wastes work, as far as we can tell.'
            : open === 0
              ? 'Every fix is in, and nothing is orange any more.'
              : `${open} ${open === 1 ? 'place looks' : 'places look'} wasteful.`}{' '}
          We read {seen.toLocaleString('en-US')} {seen === 1 ? 'file' : 'files'} in{' '}
          {state.ms < 100 ? 'less than a tenth of a second' : `${(state.ms / 1000).toFixed(1)} seconds`}.{' '}
          {got.from === 'sample' && <span className="tag">Sample</span>} {got.note}
          {got.mostly &&
            ` Most of this project is in ${got.mostly}, and we can’t read ${got.mostly === 'notebooks' ? 'those' : 'that'} yet.`}
        </p>
        {pile && (
          <p className="quiet">
            Each light is one {byLine ? 'line of code' : 'file'}. Orange looks wasteful, and green is fixed.
          </p>
        )}
        {state.skipped.length > 0 && (
          <details style={{ marginTop: 10 }}>
            <summary>
              We left out {state.skipped.length} {state.skipped.length === 1 ? 'file' : 'files'}
            </summary>
            <ul>
              {state.skipped.slice(0, 40).map((x) => (
                <li key={x.path} style={{ overflowWrap: 'anywhere' }}>
                  {x.path}, because {x.why}
                </li>
              ))}
              {state.skipped.length > 40 && <li>and {state.skipped.length - 40} more</li>}
            </ul>
          </details>
        )}
      </div>
      <button
        type="button"
        className="btn small"
        data-kind="line"
        onClick={() => {
          set({ kind: 'empty' });
          setFound([]);
        }}
      >
        Scan something else
      </button>
    </>
  );
  const rest = (
    <>
      {found.length === 0 && (
        <div className="two">
          <section className="stack">
            <h2>Did a check run twice?</h2>
            <p>
              Code can’t show that. If this project has automatic checks on GitHub, the finder looks at the latest runs
              and counts those that checked the same files again.
            </p>
            <p>
              <Link className="btn" prefetch={false} href={got.repo ? `/repeats?of=${got.repo}` : '/repeats'}>
                {got.repo ? 'Find its repeats' : 'Find repeats'}
              </Link>
            </p>
          </section>
          <section className="stack">
            <h2>Is nothing normal?</h2>
            <p>
              Yes. We tried the scanner on {TRIED.reduce((n, x) => n + x.projects, 0)} small projects, such as school
              and hackathon ones, and in {TRIED.reduce((n, x) => n + x.none, 0)} it finds nothing. It only knows{' '}
              {Object.keys(RULES).length} patterns, and only {JAVA.length} of them in Java, so it can miss things. It
              doesn’t read code that stands inside a web page or a notebook.
            </p>
            <p>
              <Link href="/how-we-know#scanner" prefetch={false}>
                How often it’s wrong
              </Link>
            </p>
          </section>
        </div>
      )}
      {list.length > 0 && (
        <div className="bench">
          <nav aria-label="Findings">
            <h3>Look at these first</h3>
            <ul className="finds">
              {show.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    aria-current={f.id === at ? 'true' : undefined}
                    data-done={ok[f.id] ? '' : undefined}
                    onClick={() => pick(f.id)}
                  >
                    <i aria-hidden="true" />
                    <b>{RULES[f.rule].name}</b>
                    <small>
                      <bdi translate="no">{f.file}</bdi>, line {f.line}
                      {f.also ? ` and ${f.also.length} more` : ''}
                      {ok[f.id] ? ', accepted' : ''}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
            {live.length > 10 && (
              <p style={{ marginTop: 14 }}>
                <button type="button" className="how" onClick={() => setAll(!all)}>
                  {all ? 'Show only the first ten' : `${live.length - 10} more`}
                </button>
              </p>
            )}
            {hidden.length > 0 && (
              <details style={{ marginTop: 14 }}>
                <summary>
                  {hidden.length} you said {hidden.length === 1 ? 'is' : 'are'} fine
                </summary>
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {hidden.map((f) => (
                    <li key={f.id} style={{ marginTop: 10 }}>
                      {RULES[f.rule].name}, {f.file} line {f.line}. {fine[mark(f)]}.{' '}
                      <button type="button" className="how" onClick={() => back(f)}>
                        Bring it back
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </nav>
          {now ? (
            <article ref={detail} className="stack" style={{ scrollMarginTop: 90 }} key={now.id}>
              <header>
                <h2 tabIndex={-1}>{RULES[now.rule].name}</h2>
                <p style={{ overflowWrap: 'anywhere' }}>
                  <bdi translate="no">{now.file}</bdi>, line {now.line}.{' '}
                  {now.also &&
                    `${now.also.length === 1 ? 'Line' : 'Lines'} ${now.also.join(', ')} ${now.also.length === 1 ? 'does' : 'do'} the same in this loop. `}
                  {now.inside &&
                    `The loop calls ${now.inside.name}, and that does it on line ${now.inside.line}${now.inside.file ? ` of ${now.inside.file}` : ''}. `}
                  {now.sure === 'high'
                    ? 'We’re sure about the pattern.'
                    : 'We’re fairly sure. You know this code better than we do.'}
                </p>
              </header>
              <p style={{ fontSize: 21 }}>
                {now.why} <b>It’s fine when:</b> {now.fineWhen.charAt(0).toLowerCase() + now.fineWhen.slice(1)}
              </p>
              {!fix && <Code text={text} {...around(now)} />}
              {!fix && now.inside?.file && (
                <div>
                  <h3 style={{ overflowWrap: 'anywhere' }}>
                    In <bdi translate="no">{now.inside.file}</bdi>
                  </h3>
                  <Code
                    text={got?.files.find((f) => f.path === now.inside?.file)?.text ?? ''}
                    parts={[[Math.max(1, now.inside.line - 3), now.inside.line + 1]]}
                    hot={[now.inside.line]}
                  />
                </div>
              )}
              <fieldset className="pills">
                <legend>
                  <h3>
                    How often does <span style={{ overflowWrap: 'anywhere' }}>{now.file.split('/').at(-1)}</span> run?
                  </h3>
                </legend>
                {(Object.keys(RUNS) as Runs[]).map((r) => (
                  <label key={r}>
                    <input
                      type="radio"
                      name={`runs-${now.id}`}
                      checked={now.runs === r}
                      onChange={() => often(now.file, r)}
                    />
                    <span>{RUNS[r].words}</span>
                  </label>
                ))}
              </fieldset>
              {fix ? (
                <>
                  <div>
                    <h3>The fix</h3>
                    {fix.changed && <p>{fix.changed}</p>}
                  </div>
                  <Diff text={text} edits={fix.edits} />
                  {fix.careful && (
                    <p>
                      <b>Careful:</b> {fix.careful}
                    </p>
                  )}
                  <div className="line">
                    {/* One button that changes its words, so somebody on a keyboard keeps their place. */}
                    <Hold onDone={() => accept(now, fix.edits)} done={!!ok[now.id]}>
                      {ok[now.id] ? 'Accepted' : 'Hold to accept'}
                    </Hold>
                    {ok[now.id] && (
                      <button
                        type="button"
                        className="btn small"
                        data-kind="line"
                        onClick={(e) => {
                          e.currentTarget.parentElement?.querySelector<HTMLElement>('.hold')?.focus();
                          undo(now.id);
                        }}
                      >
                        Undo
                      </button>
                    )}
                    {ok[now.id] && next}
                  </div>
                </>
              ) : (
                <div className="good">
                  <h3>What you can do</h3>
                  <p>
                    {now.todo.split('`').map((x, i) =>
                      i % 2 ? (
                        <code translate="no" key={i}>
                          {x}
                        </code>
                      ) : (
                        x
                      ),
                    )}
                  </p>
                  <p>We can’t write this one for you, because it depends on the code around it.</p>
                </div>
              )}
              <div className="line">
                <button
                  type="button"
                  className="btn small"
                  data-kind="line"
                  onClick={() =>
                    copyText(askClaude(now, RULES[now.rule].name)).then(
                      () => say('Copied. Paste it into Claude Code, inside your project.'),
                      () => say('Your browser didn’t let us copy.'),
                    )
                  }
                >
                  Copy for Claude Code
                </button>
                <AskClaude
                  finding={now}
                  text={text}
                  onFix={(e) => {
                    setOwn((o) => ({ ...o, [now.id]: e }));
                  }}
                />
                <button
                  type="button"
                  className="btn small"
                  data-kind="line"
                  aria-expanded={asking}
                  onClick={() => setAsking(!asking)}
                >
                  This is fine
                </button>
                {!fix && next}
              </div>
              {asking && (
                <fieldset className="pills">
                  <legend>Why is it fine? We’ll hide it and remember.</legend>
                  {WHYS.map((w) => (
                    <label key={w}>
                      <input
                        type="radio"
                        name="why"
                        checked={false}
                        onChange={() => {
                          setAsking(false);
                          markFine(now, w);
                        }}
                      />
                      <span>{w}</span>
                    </label>
                  ))}
                </fieldset>
              )}
              <p aria-live="polite">{told === 'one' ? said : ''}</p>
            </article>
          ) : (
            <p>Nothing is left on the list.</p>
          )}
        </div>
      )}
      {count > 0 && (
        <>
          <section className="box stack ready" aria-label="Your fixes" style={{ gap: 14 }}>
            <h2>
              {count} {count === 1 ? 'fix' : 'fixes'} ready
            </h2>
            <div className="line">
              <button type="button" className="btn small" onClick={patch}>
                Download the patch
              </button>
              {helper?.git && got.from === 'helper' && (
                <button
                  type="button"
                  className="btn small"
                  data-kind="line"
                  onClick={() => {
                    say('Working', 'fixes');
                    void branch(
                      chosen.map(({ file: f, edits }) => ({ file: f, edits })),
                      count === 1
                        ? `Waste less work: ${RULES[chosen[0]!.rule].name}`
                        : `Waste less work: ${count} fixes`,
                    ).then(
                      (r) =>
                        say(
                          `It’s on a new branch called ${r.branch}. Your own branch and files didn’t change. To look at it, type: git switch ${r.branch}`,
                          'fixes',
                        ),
                      (e: Error) => say(e.message, 'fixes'),
                    );
                  }}
                >
                  Put it on a new git branch
                </button>
              )}
            </div>
            <p>
              {helper?.git && got.from === 'helper'
                ? 'A new branch never touches your main branch or the files you have open.'
                : 'A patch is a small text file with only the lines that change.'}
            </p>
            <p aria-live="polite">{told === 'fixes' ? said : ''}</p>
          </section>
          {helper && got.from === 'helper' ? (
            <Prove
              helper={helper}
              chosen={chosen}
              onUndo={() => {
                setOk({});
                say('Undone.');
              }}
            />
          ) : (
            <section className="stack" aria-labelledby="proveit">
              <h2 id="proveit">Prove it</h2>
              <HowToHelper />
            </section>
          )}
        </>
      )}
    </>
  );
  return (
    <>
      <header className="sky sky-scanned" data-lights="" data-sky="dark" ref={top}>
        <div className="scanned-words">{title}</div>
        <div className="scanned-pile" data-few={pile && pile.n <= 150 ? '' : undefined}>
          {pile && <Pile {...pile} />}
        </div>
        <Veil />
      </header>
      <div className="sheetpage">
        {rest}
        <Veil />
      </div>
    </>
  );
}
export { apply };
