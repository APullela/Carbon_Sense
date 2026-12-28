'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, type ReactNode } from 'react';
import { ONE_IN, SMALL } from '@/content/repeats';
import { clamp, stillPlease } from '@/lib/env';
import { refresh } from '@/lib/grid';
import { readLast } from '@/lib/last';
import * as real from '@/lib/lights/figures';
import { drawnCell, perCell, stage, type Scene } from '@/lib/lights/stage';
import { clusters, molecule, pilesOf, rope, thirteen, tree } from '@/lib/lights/shapes';
import { stopCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Foot } from '../Foot';
import { ProjectBox } from '../ProjectBox';
import { AiReads } from './AiReads';
import { Explore } from './Explore';
import { Gate } from './Gate';
import { layDown, SOFT } from './lay';
import { Names } from './Names';
import { Picks } from './Picks';
import { Race } from './Race';
import { HOURS, Ring } from './Ring';
import { Tags } from './Tags';
import { NAME, Yours } from './Yours';
import { Said } from '../Said';
/** The parts of the page, from top to bottom. The page scrolls like any other, and whenever a new part comes, the lights fly to its picture. */
export const SCENES: Record<string, Scene> = {
  start: { shape: (v) => molecule(v, 'start'), real: real.molecule },
  projects: { shape: clusters, real: real.discs, fly: 7 },
  reveal: { shape: (v) => thirteen(v), real: real.thirteen },
  gate: { shape: rope, real: real.rope, fly: 3, gate: true },
  reads: { shape: pilesOf('reads'), real: real.stacks },
  proof: { shape: pilesOf('proof'), real: real.stacks },
  clean: HOURS,
  give: { shape: (v) => tree(v, 'give'), real: real.tree },
  yours: NAME,
};
/**
 * One part of the page. In 3D its words lie on the long page and its picture stands over the box `fig`. For less motion it is a flat part of an
 * ordinary page, with a flat picture. `hold`: how long the picture stays when you scroll on, in windows.
 */
export function Part({ id, hold, children }: { id: string; hold?: number; children: ReactNode }) {
  return (
    <section id={id} className="stop" data-hold={hold}>
      <div className={`scene scene-${id}`} data-lights="" data-sky="dark">
        {children}
        <i className="fig" aria-hidden="true" />
      </div>
    </section>
  );
}
const n = (x: number) => x.toLocaleString('en-US');
export function Each() {
  const per = useCell(perCell);
  return per > 1 ? <>Each light is {per} real checks</> : <>Each light is one real check</>;
}
/** Somebody who zooms in to 400% has a window like this. There the page is plain text in one column. */
const TINY = '(max-width: 520px) and (max-height: 420px) and (pointer: fine)';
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
      ending = box.querySelector<HTMLElement>('.ending')!,
      scenes = parts.map((p) => SCENES[p.id]!),
      first = parts[0]!.firstElementChild as HTMLElement;
    let marks: { id: string; top: number }[] = [],
      vh = innerHeight,
      wide = document.documentElement.clientWidth,
      // The part somebody is looking at, and how far into it they are.
      kept = { part: parts[0]!, into: 0, top: 0 },
      // The page in 3D. Nothing: it is an ordinary flat page.
      ride: ReturnType<typeof layDown> | null = null,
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
        first.style.minHeight = '';
        if (ride) ride.measure();
        else {
          // Longer words, in another language or with more room between the letters, make the opening taller instead of lying on each other.
          const words = first.querySelector<HTMLElement>('.start-in')!,
            key = first.querySelector<HTMLElement>('.start-key')!;
          if (words.offsetTop + words.offsetHeight + 12 > key.offsetTop)
            first.style.minHeight = `${words.offsetTop + words.offsetHeight + 150 + vh - key.offsetTop}px`;
        }
        marks = parts.map((p) => ({ id: p.id, top: p.offsetTop }));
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
        if (!ride)
          for (const id of ['start', 'projects', 'reveal', 'reads', 'proof', 'give']) stage.forget?.(SCENES[id]!);
        if (still) arrive(still);
        look();
      },
      look = () => {
        const i = ride ? ride.reading() : marks.findLastIndex((m) => m.top <= scrollY + vh * 0.5);
        if (i < 0) return;
        const part = parts[Math.min(i, parts.length - 1)]!;
        stopCell.set(part.id);
        kept = { part, into: (scrollY - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
      };
    stage.soon = scenes;
    // Which part the lights belong to when the page is flat.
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
    // Without a graphics chip, and for whoever wants less motion, the page is flat.
    const drawn = () => {
      const calm = stillPlease() || drawnCell.get() === 'still' || matchMedia(TINY).matches;
      box.toggleAttribute('data-still', calm);
      // `ride.css` gives this box its height. If that file didn't arrive, the words would be nowhere.
      const flat = calm || box.querySelector<HTMLElement>('.svh')!.offsetHeight < innerHeight / 3;
      box.toggleAttribute('data-still', flat);
      if (flat === !ride) return;
      if (flat) {
        ride!.stop();
        ride = null;
      } else ride = layDown(box, [...parts, ending], scenes, box.querySelector('.svh')!);
      // The page has another length now, and you stay with what you were looking at.
      const { part, into } = kept;
      measure();
      go(part, into);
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
    const quiet = drawnCell.on(drawn),
      asked = ['(prefers-reduced-motion: reduce), (forced-colors: active)', TINY].map((q) => matchMedia(q)),
      size = new ResizeObserver(() => measure());
    // The browser went to the section in the address before the page lay in 3D.
    const asks = location.hash && document.getElementById(location.hash.slice(1)),
      there =
        asks && Math.abs(scrollY - Math.min(asks.offsetTop, document.documentElement.scrollHeight - innerHeight)) < 4;
    kept = lies();
    drawn();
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
    } else if (asks && there && ride) arrive(asks);
    opened = true;
    // One press on Back counts for one arrival.
    popped = -1e9;
    size.observe(box);
    for (const p of [...parts, ending]) size.observe(p.firstElementChild!);
    size.observe(first.querySelector('.start-in')!);
    for (const q of asked) q.addEventListener('change', drawn);
    addEventListener('scroll', look, { passive: true });
    addEventListener('resize', measure);
    addEventListener('pagehide', leave);
    return () => {
      leave();
      removeEventListener('pagehide', leave);
      size.disconnect();
      quiet();
      for (const q of asked) q.removeEventListener('change', drawn);
      removeEventListener('scroll', look);
      removeEventListener('resize', measure);
      ride?.stop();
      stage.story = null;
      stopCell.set('start');
    };
  }, []);
  return (
    <main ref={main} id="main" className="story">
      {/* For small words far up the page. They are softened only from top to bottom, the way the page squashes them. */}
      <svg className="soft" width="0" height="0" aria-hidden="true">
        {Array.from({ length: SOFT - 1 }, (_, i) => (
          <filter key={i} id={`far${i + 2}`} x="-5%" width="110%" y="-20%" height="150%">
            <feGaussianBlur stdDeviation={`0 ${(0.4 * (i + 2.5)).toFixed(1)}`} />
          </filter>
        ))}
      </svg>
      <i className="svh" aria-hidden="true" />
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
      <Part id="projects" hold={0.95}>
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
    </main>
  );
}
