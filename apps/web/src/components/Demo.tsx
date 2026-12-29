'use client';
import study from '@data/repeats.json';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ONE_IN } from '@/content/repeats';
import { refresh } from '@/lib/grid';
import { show, stage } from '@/lib/lights/stage';
import { AiReads } from './story/AiReads';
import { Gate } from './story/Gate';
import { Names } from './story/Names';
import { Ring } from './story/Ring';
import { Each, Molecule, Part, SCENES } from './story/Story';
import { Yours } from './story/Yours';
import { Said } from './Said';
const n = (x: number) => x.toLocaleString('en-US'),
  LIMIT = 90;
/** The first page for a talk: seven pictures, one at a time, big enough for the back row. */
const SLIDES: { id: string; name: string; body: ReactNode }[] = [
  {
    id: 'start',
    name: 'The problem',
    body: (
      <>
        <Molecule />
        <div className="start-in">
          <h1 data-calm="">
            Stop testing the <br />
            same code twice.
          </h1>
          <p className="big" data-calm="">
            Computers check code after each change. Repeats waste power. CarbonSense finds them on GitHub and helps you
            stop them.
          </p>
        </div>
      </>
    ),
  },
  {
    id: 'projects',
    name: 'What we read',
    body: (
      <>
        <Names scene={SCENES.projects!} />
        <h2 data-calm="">
          <Said>{`We read ${n(study.checks)} checks at ${study.projects} projects. Orange means repeat.`}</Said>
        </h2>
      </>
    ),
  },
  {
    id: 'reveal',
    name: 'What we found',
    body: (
      <div className="reveal-in" data-calm="">
        <h2>
          <span className="reveal-n">1 in {ONE_IN}</span> had already passed on the same files.
        </h2>
        <p>
          {n(study.repeats)} of {n(study.checks)} checks were repeats, and only {study.other} of those ended
          differently. <Each />.
        </p>
      </div>
    ),
  },
  { id: 'gate', name: 'The gate', body: <Gate /> },
  { id: 'reads', name: 'The AI', body: <AiReads /> },
  { id: 'clean', name: 'Cleaner hours', body: <Ring /> },
  { id: 'yours', name: 'Your project', body: <Yours /> },
];
export function Demo() {
  const [at, set] = useState(0),
    [kept, setKept] = useState<'' | 'saving' | 'yes' | 'no'>(''),
    [secs, setSecs] = useState(0),
    [way, setWay] = useState<'' | 'on' | 'back'>(''),
    began = useRef(0),
    before = useRef(-1),
    slide = SLIDES[at]!;
  const go = useCallback(
    (to: number) => {
      if (to < 0 || to >= SLIDES.length) return;
      if (!began.current) began.current = Date.now();
      setWay(to < at ? 'back' : 'on');
      set(to);
      scrollTo(0, 0);
    },
    [at],
  );
  useEffect(() => {
    refresh();
    stage.soon = Object.values(SCENES);
    const t = setInterval(() => {
      if (began.current) setSecs(Math.floor((Date.now() - began.current) / 1000));
    }, 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const to = SCENES[SLIDES[at]!.id];
    // The words of this slide stand somewhere else than those of the last one.
    if (to && at !== before.current) stage.forget?.(to);
    if (to) show(to, 2.6, at < before.current ? -1 : 1);
    before.current = at;
  }, [at]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // The gate and the ring use the arrow keys themselves while they have the focus.
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, dialog, [role=slider]')) return;
      const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      go(at + d);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [at, go]);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator) || process.env.NEXT_PUBLIC_HELPER)
      return;
    const heard = (e: MessageEvent<{ kept?: boolean }>) => {
      if (typeof e.data?.kept === 'boolean') setKept(e.data.kept ? 'yes' : 'no');
    };
    navigator.serviceWorker.addEventListener('message', heard);
    setKept('saving');
    void navigator.serviceWorker.ready.then((r) => r.active?.postMessage('keep'));
    const late = setTimeout(() => setKept((k) => (k === 'saving' ? 'no' : k)), 40_000);
    return () => {
      clearTimeout(late);
      navigator.serviceWorker.removeEventListener('message', heard);
    };
  }, []);
  return (
    <main id="main" className="story deck" data-way={way || undefined}>
      <Part key={slide.id} id={slide.id}>
        {slide.body}
      </Part>
      {/* The line that uncovers a slide, like the edge of a band on the first page. */}
      {way && <i key={at} className="deck-edge" aria-hidden="true" />}
      <nav className="deck-bar" aria-label="The talk">
        <span className="deck-dashes" aria-hidden="true">
          {SLIDES.map((x, i) => (
            <i key={x.id} data-on={i <= at || undefined} />
          ))}
        </span>
        <button type="button" className="btn small" disabled={at === 0} onClick={() => go(at - 1)}>
          Back
        </button>
        <button type="button" className="btn small" disabled={at === SLIDES.length - 1} onClick={() => go(at + 1)}>
          Next
        </button>
        <p>
          <span aria-live="polite">
            <b>{slide.name}</b>, {at + 1} of {SLIDES.length}.
          </span>{' '}
          <span className="num" data-late={secs > LIMIT ? '' : undefined}>
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
            <span className="goal"> of 1:30</span>
          </span>
        </p>
        <button
          type="button"
          className="how"
          onClick={() => {
            began.current = 0;
            setSecs(0);
            setWay('back');
            set(0);
            stage.gate = 0.06;
          }}
        >
          Start over
        </button>
        {/* Only on a phone held sideways and on the smallest ones, where the menu would cover the slide. */}
        <Link href="/" className="how deck-out" prefetch={false}>
          Leave
        </Link>
        <small>
          {kept === 'yes'
            ? 'Saved. This page works with the internet off.'
            : kept === 'saving'
              ? 'Saving this page for when the internet is off.'
              : kept === 'no'
                ? 'Some parts didn’t save, so keep the internet on.'
                : 'The arrow keys work too.'}
        </small>
      </nav>
    </main>
  );
}
