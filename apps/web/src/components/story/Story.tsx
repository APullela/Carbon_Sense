'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, type ReactNode } from 'react';
import { ONE_IN, SMALL } from '@/content/repeats';
import { clamp } from '@/lib/env';
import { refresh } from '@/lib/grid';
import { readLast } from '@/lib/last';
import { eyeAt, past } from '@/lib/lights/floor';
import { perCell, stage, type Scene } from '@/lib/lights/stage';
import { clusters, molecule, pilesOf, rope, thirteen, tree } from '@/lib/lights/shapes';
import { stopCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Foot } from '../Foot';
import { ProjectBox } from '../ProjectBox';
import { AiReads } from './AiReads';
import { Explore } from './Explore';
import { Gate } from './Gate';
import { Names } from './Names';
import { Picks } from './Picks';
import { Race } from './Race';
import { HOURS, Ring } from './Ring';
import { Tags } from './Tags';
import { NAME, Yours } from './Yours';
import { Said } from '../Said';
import { Veil } from '../Veil';
/** The parts of the page, from top to bottom. The page scrolls like any other, and whenever a new part comes, the lights fly to its picture. */
export const SCENES: Record<string, Scene> = {
  start: { shape: (v) => molecule(v, 'start') },
  projects: { shape: clusters, fly: 7 },
  reveal: { shape: (v) => thirteen(v) },
  gate: { shape: rope, fly: 3, gate: true },
  reads: { shape: pilesOf('reads') },
  proof: { shape: pilesOf('proof') },
  clean: HOURS,
  give: { shape: (v) => tree(v, 'give') },
  yours: NAME,
};
/**
 * One part of the page: its words, and behind them the picture that the lights fly to.
 */
export function Part({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section id={id} className="stop">
      <div className={`scene scene-${id}`} data-lights="" data-sky="dark">
        {children}
      </div>
    </section>
  );
}
const n = (x: number) => x.toLocaleString('en-US');
export function Each() {
  const per = useCell(perCell);
  return per > 1 ? <>Each light is {per} real checks</> : <>Each light is one real check</>;
}
/** The opening picture says what it is. */
export const Molecule = () => (
  <Tags
    scene={SCENES.start!}
    names={[
      ['Oxygen', 'other checks'],
      ['Carbon', `${n(study.repeats)} repeats`],
      ['Oxygen', 'other checks'],
    ]}
  />
);
/** Where somebody was on the first page when they left it, for when they come back: the part, and how far into it. */
const PLACE = 'first-page';
/** When the Back or Forward button was last pressed. */
let popped = -1e9;
if (typeof window !== 'undefined') addEventListener('popstate', () => (popped = performance.now()));
const cameBack = () => {
  // This page was reloaded, or somebody came back to it from another site. That counts only for the first page this window shows.
  const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  return performance.now() - popped < 2000 || (!opened && (how === 'reload' || how === 'back_forward'));
};
let opened = false;
export function Story() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    refresh();
    readLast();
    const box = main.current!,
      parts = [...box.querySelectorAll<HTMLElement>('.stop')],
      scenes = parts.map((p) => SCENES[p.id]!),
      first = parts[0]!.firstElementChild as HTMLElement;
    let marks: { id: string; top: number; end: number }[] = [],
      vh = innerHeight,
      wide = document.documentElement.clientWidth,
      // The part somebody is looking at, and how far into it they are.
      kept = { part: parts[0]!, into: 0, top: 0 },
      // The section a link has just brought somebody to, and where that was. Its place is only right once its picture has a size.
      goal: { part: HTMLElement; at: number } | null = null;
    const arrive = (part: HTMLElement) => {
        part.scrollIntoView({ behavior: 'instant' });
        goal = { part, at: scrollY };
      },
      measure = () => {
        // Whoever has scrolled since stays where they are.
        const still = goal && Math.abs(scrollY - goal.at) < 2 ? goal.part : null;
        goal = null;
        vh = innerHeight;
        // Measured lying flat.
        first.style.transform = first.style.minHeight = '';
        // Longer words, in another language or with more room between the letters, make the opening taller instead of lying on each other.
        const low = first.querySelector('.start-in')!.getBoundingClientRect().bottom,
          key = first.querySelector('.start-key')!.getBoundingClientRect().top;
        if (low + 12 > key) first.style.minHeight = `${low + 150 + vh - key}px`;
        marks = parts.map((p) => ({ id: p.id, top: p.offsetTop, end: p.offsetTop + p.offsetHeight }));
        // Turning a phone makes every part another height. You stay with the one you were looking at.
        const now = document.documentElement.clientWidth;
        if (now !== wide) {
          wide = now;
          scrollTo({ top: kept.part.offsetTop + kept.into * kept.part.offsetHeight, behavior: 'instant' });
        } else if (kept.part.offsetTop !== kept.top) {
          // Something above you grew.
          scrollTo({ top: scrollY + kept.part.offsetTop - kept.top, behavior: 'instant' });
        }
        // The places for their lights have moved.
        for (const id of ['start', 'projects', 'reveal', 'reads', 'proof', 'give']) stage.forget?.(SCENES[id]!);
        if (still) arrive(still);
        look();
      },
      look = () => {
        const i = marks.findLastIndex((m) => m.top <= scrollY + vh * 0.5);
        if (i < 0) return;
        const part = parts[Math.min(i, parts.length - 1)]!;
        stopCell.set(part.id);
        kept = { part, into: (scrollY - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
      };
    stage.soon = scenes;
    // The part somebody reads lies flat. What they have scrolled past tilts back a little around its lower edge, and the lights do the same.
    // Where the Tab key has put somebody lies flat too, or the browser would show them the wrong place.
    let held = -1;
    const angle = (i: number, y: number) => (i === held ? 0 : past(vh - (marks[i]!.end - y), vh));
    stage.past = (top, y) => {
      const i = marks.findIndex((m) => Math.abs(m.top - top) < 2),
        m = marks[i];
      return m ? [angle(i, y), vh / 2 - (m.end - y)] : [0, 0];
    };
    stage.tip = (y) =>
      marks.forEach((m, i) => {
        const up = m.end - y,
          turn = up > 0 ? angle(i, y) : 0,
          to = turn > 0.001 ? `perspective(${eyeAt(vh).toFixed(1)}px) rotateX(${turn.toFixed(4)}rad)` : '',
          is = (parts[i]!.firstElementChild as HTMLElement).style;
        if (is.transform !== to) is.transform = to;
      });
    // With the Tab key: the browser scrolled to where the tilted words were, so it looks again with that part lying flat.
    const flat = (e: FocusEvent) => {
      const el = e.target as HTMLElement,
        up = el.closest<HTMLElement>('.stop > *');
      held = up && el.matches(':focus-visible') ? parts.indexOf(up.parentElement!) : -1;
      if (held < 0 || !up!.style.transform) return;
      up!.style.transform = '';
      el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    };
    const free = () => (held = -1);
    box.addEventListener('focusin', flat);
    box.addEventListener('focusout', free);
    // Which part the lights belong to.
    let here = 0,
      was = scrollY,
      way = 0;
    stage.story = () => {
      const y = scrollY,
        d = y - was;
      was = y;
      // Which way somebody scrolls. A few pixels back don't count, so a trembling finger changes nothing.
      way = d * way < 0 ? d : clamp(way + d, -400, 400);
      const top = (i: number) => (marks[i]!.top - y) / vh;
      // The next picture's turn comes while the old one is still in the window. Turning round takes a real move, so stopping or trembling halfway changes nothing.
      if (marks.length) {
        const down = way > 110 ? 0.68 : 0.5,
          up = way < -110 ? 0.32 : 0.76;
        while (here < marks.length - 1 && top(here + 1) < down) here++;
        while (here > 0 && top(here) > up) here--;
      }
      const m = marks[here];
      return { scene: SCENES[m?.id ?? 'start']!, top: m?.top ?? 0 };
    };
    const go = (part: HTMLElement, into: number) => {
        if (part === parts[0] && !into && scrollY < 2) return;
        scrollTo({ top: part.offsetTop + into * part.offsetHeight, behavior: 'instant' });
        look();
      },
      /** Which part begins above the upper edge of the window. */
      lies = () => {
        const part = parts.findLast((p) => p.offsetTop <= scrollY + 1) ?? parts[0]!;
        return { part, into: (scrollY - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
      },
      leave = () => {
        try {
          sessionStorage.setItem(PLACE, JSON.stringify([kept.part.id, kept.into]));
        } catch {
          // A browser that keeps nothing starts at the top.
        }
      };
    // The browser would move the page too, and not every browser does.
    box.style.overflowAnchor = 'none';
    const size = new ResizeObserver(() => measure());
    // The browser went to the section in the address before its picture had a size.
    const asks = location.hash && document.getElementById(location.hash.slice(1)),
      there =
        asks && Math.abs(scrollY - Math.min(asks.offsetTop, document.documentElement.scrollHeight - innerHeight)) < 4;
    kept = lies();
    measure();
    if (cameBack()) {
      let was: [string?, number?] = [];
      try {
        was = JSON.parse(sessionStorage.getItem(PLACE) ?? '[]');
      } catch {
        // Then it starts where the browser puts it.
      }
      const part = parts.find((p) => p.id === was[0]);
      if (part) go(part, was[1] ?? 0);
    } else if (asks && there) arrive(asks);
    opened = true;
    // One press on Back counts for one arrival.
    popped = -1e9;
    size.observe(box);
    for (const p of parts) size.observe(p.firstElementChild!);
    size.observe(first.querySelector('.start-in')!);
    addEventListener('scroll', look, { passive: true });
    addEventListener('resize', measure);
    addEventListener('pagehide', leave);
    return () => {
      leave();
      removeEventListener('pagehide', leave);
      size.disconnect();
      removeEventListener('scroll', look);
      removeEventListener('resize', measure);
      box.removeEventListener('focusin', flat);
      box.removeEventListener('focusout', free);
      stage.story = stage.past = stage.tip = null;
      stopCell.set('start');
    };
  }, []);
  return (
    <main ref={main} id="main" className="story">
      <Part id="start">
        <div className="start-in">
          <h1 data-calm="">
            Stop testing the <br />
            same code twice.
          </h1>
          <p className="big" data-calm="">
            Computers check code after each change. Repeats waste power. CarbonSense finds them on GitHub and helps you
            stop them.
          </p>
          <ProjectBox />
        </div>
        <Molecule />
        <p className="start-key" data-calm="14">
          CO₂, made of {n(study.checks)} real checks. <b>The orange ones</b> had already passed.
        </p>
        <Explore />
      </Part>
      <Part id="projects">
        <Names scene={SCENES.projects!} />
        <h2 data-calm="">
          <Said>{`We read ${n(study.checks)} checks at ${study.projects} projects. Orange means repeat.`}</Said>
        </h2>
      </Part>
      <Part id="reveal">
        <div className="reveal-in">
          <h2 data-calm="">
            <span className="reveal-n">1 in {ONE_IN}</span> had already passed on the same files.
          </h2>
          <p data-calm="">
            Only {study.other} of the {n(study.repeats)} repeats ended differently. {SMALL.checking} small projects had
            1 in {SMALL.oneIn} too.{' '}
            <span className="of-lights">
              Every ball holds as many checks as the orange one. <Each />.
            </span>{' '}
            <a href="/how-we-know#count" style={{ whiteSpace: 'nowrap' }}>
              How we counted
            </a>
          </p>
        </div>
      </Part>
      <Part id="gate">
        <Gate />
      </Part>
      <Part id="reads">
        <AiReads />
      </Part>
      <Part id="proof">
        <Race />
      </Part>
      <Part id="clean">
        <Ring />
      </Part>
      <Part id="give">
        <Picks />
      </Part>
      <Part id="yours">
        <Yours />
      </Part>
      <div className="ending">
        <div>
          <Foot />
        </div>
      </div>
      <Veil />
    </main>
  );
}
