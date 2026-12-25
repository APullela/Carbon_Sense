'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, type ReactNode } from 'react';
import { ONE_IN } from '@/content/repeats';
import { clamp } from '@/lib/env';
import { refresh } from '@/lib/grid';
import { readLast } from '@/lib/last';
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
/** One part of the page. Each is a window on the same lights. */
export function Part({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section id={id} className={`scene scene-${id}`} data-lights="" data-sky="dark">
      {children}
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
export function Story() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    refresh();
    readLast();
    const box = main.current!,
      parts = [...box.querySelectorAll<HTMLElement>('.scene')];
    let marks: { id: string; top: number }[] = [],
      stops: { scene: Scene; top: number; end: number }[] = [],
      vh = innerHeight,
      wide = document.documentElement.clientWidth,
      // The part somebody is looking at, and how far into it they are.
      kept = { part: parts[0]!, into: 0 };
    const measure = () => {
        vh = innerHeight;
        marks = parts.map((p) => ({ id: p.id, top: p.offsetTop }));
        // A part that is taller than the window is read to its end before the camera leaves.
        stops = parts.map((p) => ({
          scene: SCENES[p.id]!,
          top: p.offsetTop,
          end: p.offsetTop + Math.max(0, p.offsetHeight - vh),
        }));
        // Turning a phone makes every part another height. You stay with the one you were looking at.
        const now = document.documentElement.clientWidth;
        if (now !== wide) {
          wide = now;
          scrollTo({ top: kept.part.offsetTop + kept.into * kept.part.offsetHeight, behavior: 'instant' });
        }
        // The places for their lights have moved.
        for (const id of ['start', 'projects', 'reveal', 'reads', 'proof', 'give']) stage.forget?.(SCENES[id]!);
        look();
      },
      look = () => {
        const i = marks.findLastIndex((m) => m.top <= scrollY + vh * 0.5);
        if (i < 0) return;
        const part = parts[i]!;
        stopCell.set(part.id);
        kept = { part, into: (scrollY - part.offsetTop) / part.offsetHeight };
      };
    stage.soon = Object.values(SCENES);
    // Which part the lights belong to when the camera isn't flying: right after another page, or without a graphics chip.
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
    stage.flight = () => stops;
    const size = new ResizeObserver(measure);
    size.observe(box);
    addEventListener('scroll', look, { passive: true });
    addEventListener('resize', measure);
    measure();
    return () => {
      size.disconnect();
      removeEventListener('scroll', look);
      removeEventListener('resize', measure);
      stage.story = null;
      stage.flight = null;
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
        <div className="reveal-in" data-calm="">
          <h2>
            <span className="reveal-n">1 in {ONE_IN}</span> had already passed on the same files.
          </h2>
          <p>
            {n(study.repeats)} of {n(study.checks)} checks told nobody anything new.{' '}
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
      <Foot />
    </main>
  );
}
