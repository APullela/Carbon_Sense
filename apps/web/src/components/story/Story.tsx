'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ONE_IN, SMALL } from '@/content/repeats';
import { clamp } from '@/lib/env';
import { refresh } from '@/lib/grid';
import { readLast } from '@/lib/last';
import { css, LOOK, thick, type Stop } from '@/lib/lights/floor';
import { awayCell, drawnCell, perCell, stage, type Scene } from '@/lib/lights/stage';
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
/**
 * One part of the page. Each is a window on the same lights. The section itself keeps its place in the page. What is in it lies on the floor
 * while the camera moves. `stay`: how long it keeps facing you when you scroll on, in windows.
 */
export function Part({ id, stay = 0.25, children }: { id: string; stay?: number; children: ReactNode }) {
  return (
    <section id={id} className="stop" data-stay={stay} style={{ '--stay': stay } as CSSProperties}>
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
export function Story() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    refresh();
    readLast();
    const box = main.current!,
      parts = [...box.querySelectorAll<HTMLElement>('.stop')],
      plates = parts.map((p) => p.firstElementChild as HTMLElement),
      cards = plates.map((p) => [...p.querySelectorAll<HTMLElement>('[data-up], [data-lean]')]),
      flown = new Set<number>();
    let marks: { id: string; top: number }[] = [],
      stops: Stop<Scene>[] = [],
      vh = innerHeight,
      wide = document.documentElement.clientWidth,
      // The part somebody is looking at, and how far into it they are.
      kept = { part: parts[0]!, into: 0, top: 0 },
      measuring = false,
      // How the floor lies right now.
      lies: Parameters<NonNullable<typeof stage.floor>> | null = null;
    /** Where a section stops to move with the page: a tall one when you have read it to its end. */
    const hangs = (el: HTMLElement) => `${Math.min(0, vh - el.offsetHeight)}px`,
      measure = () => {
        // Sections on the floor go back to the page first, or it would be measured as it was before.
        const lay = flown.size ? lies : null;
        measuring = true;
        if (lay) stage.floor!({ tilt: 0, high: 1 }, null);
        vh = innerHeight;
        // Longer words, in another language or with more room between the letters, make the opening taller instead of lying on each other.
        const words = plates[0]!.querySelector<HTMLElement>('.start-in')!,
          key = plates[0]!.querySelector<HTMLElement>('.start-key')!;
        plates[0]!.style.minHeight = '';
        if (words.offsetTop + words.offsetHeight + 12 > key.offsetTop)
          plates[0]!.style.minHeight = `${words.offsetTop + words.offsetHeight + 150 + vh - key.offsetTop}px`;
        plates.forEach((el) => {
          el.style.setProperty('--hang', hangs(el));
        });
        marks = parts.map((p) => ({ id: p.id, top: p.offsetTop }));
        // A part that is taller than the window is read to its end before the camera leaves.
        stops = parts.map((p) => ({
          scene: SCENES[p.id]!,
          top: p.offsetTop,
          end: p.offsetTop + Math.max(0, p.firstElementChild!.clientHeight - vh),
          stay: Number(p.dataset.stay) * vh,
        }));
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
        look();
        if (lay) stage.floor!(...lay);
        measuring = false;
      },
      look = () => {
        const i = marks.findLastIndex((m) => m.top <= scrollY + vh * 0.5);
        if (i < 0) return;
        const part = parts[i]!;
        stopCell.set(part.id);
        kept = { part, into: (scrollY - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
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
    /** The words of a section lie on the floor like its lights. In front of a section the page is an ordinary page again. */
    stage.floor = (pose, places) => {
      lies = places && [pose, places];
      if (!measuring) awayCell.set(!!places);
      const tan = Math.tan(pose.tilt) * thick(innerWidth, vh);
      plates.forEach((el, i) => {
        const at = places?.find((p) => p.i === i);
        // A section that isn't in the picture would still stand where the page has it. Out of sight, but the Tab key and a search in the page still find it.
        const gone = !!places && !at;
        el.style.pointerEvents = gone ? 'none' : '';
        if (gone || !at) el.style.opacity = gone ? '0' : '';
        if (!at) {
          if (!flown.delete(i)) return;
          for (const k of ['position', 'top', 'left', 'width', 'transform', 'transform-origin', 'will-change'])
            el.style.removeProperty(k);
          el.style.setProperty('--hang', hangs(el));
          parts[i]!.style.height = '';
          cards[i]!.forEach((c) => c.style.removeProperty('--tan'));
          return;
        }
        if (!flown.has(i)) {
          // It leaves its place in the page, and that place stays as large as it was.
          parts[i]!.style.height = `${parts[i]!.getBoundingClientRect().height}px`;
          Object.assign(el.style, {
            position: 'fixed',
            left: '0',
            top: '0',
            width: `${parts[i]!.clientWidth}px`,
            transformOrigin: `${innerWidth / 2}px ${vh / 2}px`,
            willChange: 'transform',
          });
          flown.add(i);
        }
        el.style.transform = css(pose, at.down, vh);
        el.style.opacity = at.clear.toFixed(3);
        cards[i]!.forEach((c) => c.style.setProperty('--tan', tan.toFixed(4)));
      });
    };
    box.style.setProperty('--card', `${LOOK.card}`);
    box.style.setProperty('--low', `${LOOK.low}`);
    box.style.setProperty('--top', `${LOOK.top}`);
    /** With the Tab key you can reach something in a section the camera isn't in front of. Then it goes there. */
    const tab = (e: FocusEvent) => {
      const i = plates.findIndex((p) => p.contains(e.target as Node));
      if (i < 0 || !(e.target as HTMLElement).matches(':focus-visible')) return;
      requestAnimationFrame(() => {
        const s = stops[i]!;
        if (scrollY < s.top - 0.5 || scrollY > s.end + s.stay)
          scrollTo({ top: clamp(scrollY / s.top) < 1 ? s.top : s.end, behavior: 'instant' });
      });
    };
    box.addEventListener('focusin', tab);
    // Without a graphics chip nothing glides, so there is no room for it either.
    const drawn = () => box.toggleAttribute('data-still', drawnCell.get() === 'still');
    drawn();
    const quiet = drawnCell.on(drawn);
    const size = new ResizeObserver(measure);
    size.observe(box);
    plates.forEach((p) => size.observe(p));
    size.observe(plates[0]!.querySelector('.start-in')!);
    addEventListener('scroll', look, { passive: true });
    addEventListener('resize', measure);
    // The browser would move the page too, and not every browser does.
    box.style.overflowAnchor = 'none';
    measure();
    return () => {
      stage.floor?.({ tilt: 0, high: 1 }, null);
      size.disconnect();
      quiet();
      box.removeEventListener('focusin', tab);
      removeEventListener('scroll', look);
      removeEventListener('resize', measure);
      stage.story = null;
      stage.flight = null;
      stage.floor = null;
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
      <Part id="projects" stay={1.2}>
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
            Only {study.other} of the {n(study.repeats)} repeats ended differently. {SMALL.checking} small projects had
            1 in {SMALL.oneIn} too.{' '}
            <span className="of-lights">
              Every disc holds as many checks as the orange one. <Each />.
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
