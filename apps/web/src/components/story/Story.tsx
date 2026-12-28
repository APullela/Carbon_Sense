'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, type ReactNode } from 'react';
import { ONE_IN, SMALL } from '@/content/repeats';
import { clamp } from '@/lib/env';
import { refresh } from '@/lib/grid';
import { readLast } from '@/lib/last';
import { clear, fades, laid, onRoad, pave, seen, stood } from '@/lib/lights/road';
import { perCell, stage, type Scene } from '@/lib/lights/stage';
import { boxIn, clusters, molecule, pilesOf, rope, thirteen, tree } from '@/lib/lights/shapes';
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
  start: { shape: (v) => molecule(v, 'start'), stands: true },
  projects: { shape: clusters, fly: 7 },
  reveal: { shape: (v) => thirteen(v) },
  gate: { shape: rope, fly: 3, gate: true },
  reads: { shape: pilesOf('reads') },
  proof: { shape: pilesOf('proof') },
  clean: HOURS,
  give: { shape: (v) => tree(v, 'give'), stands: true },
  yours: { ...NAME, stands: true, bare: true },
};
/** What is on the road, piece by piece. Each hovers over it, parallel to the page, and gets smaller on its way up. */
const PIECES = [
  'h1, h2, .big, .askbox > label, .askbox > form, .askbox > p, .askbox-try, .start-key, .explore-btn',
  '.names a, .names-say > *, .reveal-in > p, .gate-words > p, .gate-line, .gate-count, .gate-code',
  '.reads-words > p, .reads-words > a, .reads-words > button, .reads-piles > figure, .file',
  '.race li, .race > p, .race > a, .hours-words > :not(h2), .picks > :not(h2, ul, ol), .picks li, .yours > p',
].join();
type Piece = {
  el: HTMLElement;
  x: number;
  top: number;
  high: number;
  /** Of a circle with its name: how far the middle of the circle is over the middle of both. */ disc: number | null;
  card: boolean;
  zoom: number;
  at: string;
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
      hinge = 0,
      paved = '',
      pieces: Piece[][] = [],
      wide = document.documentElement.clientWidth,
      // The part somebody is looking at, and how far into it they are.
      kept = { part: parts[0]!, into: 0, top: 0 },
      // The section a link has just brought somebody to, and where that was. Its place is only right once its picture has a size.
      goal: { part: HTMLElement; at: number } | null = null;
    const arrive = (part: HTMLElement) => {
        part.scrollIntoView({ behavior: 'instant' });
        goal = { part, at: scrollY };
      },
      /** Where every piece lies that the road takes along. */
      gather = () => {
        const old = new Map(pieces.flat().map((p) => [p.el, p.at]));
        pieces = parts.map((part) => {
          const scene = part.firstElementChild as HTMLElement;
          return [...scene.querySelectorAll<HTMLElement>(`${PIECES}, .hourring`)]
            .filter((el) => el.offsetWidth && !el.closest('.explore'))
            .map((el) => {
              const [l, t, r, b] = boxIn(el, scene);
              return {
                el,
                x: (l + r) / 2 - scene.offsetWidth / 2,
                top: t,
                high: Math.max(1, b - t),
                disc: el.matches('.names a')
                  ? (0.5 - parseFloat(el.style.getPropertyValue('--up')) / 100) * (b - t)
                  : null,
                card: el.matches('.file'),
                zoom: (el as { currentCSSZoom?: number }).currentCSSZoom ?? 1,
                at: old.get(el) ?? ' 1.00',
              };
            });
        });
      },
      measure = () => {
        // Whoever has scrolled since stays where they are.
        const still = goal && Math.abs(scrollY - goal.at) < 2 ? goal.part : null;
        goal = null;
        vh = innerHeight;
        first.style.minHeight = '';
        const css = getComputedStyle(box),
          on = !!css.getPropertyValue('--road').trim();
        // How much of the window is over the part somebody reads. Only the road has that.
        hinge = on ? parseFloat(css.paddingTop) : 0;
        // A whole stretch of road. The opening can be taller, so another part tells.
        const high = parseFloat(getComputedStyle(box.querySelector('.scene-clean')!).minHeight);
        // Longer words, in another language or with more room between the letters, make the opening taller instead of lying on each other.
        const low = boxIn(first.querySelector('.start-in')!, first)[3],
          key = boxIn(first.querySelector('.start-key')!, first)[1];
        if (low + 12 > key) first.style.minHeight = `${low + 150 + first.offsetHeight - key}px`;
        marks = parts.map((p) => ({ id: p.id, top: p.offsetTop, end: p.offsetTop + p.offsetHeight }));
        if (!on) {
          for (const [i] of parts.entries()) flat(i);
          stage.road = null;
        } else {
          const bar = document.querySelector('.nav')?.getBoundingClientRect().bottom ?? 0,
            tops = [...marks.map((m) => m.top), marks.at(-1)!.end],
            is = [innerWidth, vh, first.offsetWidth, high, hinge, Math.round(bar)] as const,
            now = [...is, ...tops].join();
          if (now !== paved) stage.road = { road: pave(...is), tops };
          paved = now;
        }
        gather();
        // Turning a phone makes every part another height. You stay with the one you were looking at.
        const now = document.documentElement.clientWidth;
        if (now !== wide) {
          wide = now;
          scrollTo({ top: kept.part.offsetTop - hinge + kept.into * kept.part.offsetHeight, behavior: 'instant' });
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
        const i = marks.findLastIndex((m) => m.top <= scrollY + hinge + (vh - hinge) * 0.5);
        if (i < 0) return;
        const part = parts[Math.min(i, parts.length - 1)]!;
        stopCell.set(part.id);
        kept = { part, into: (scrollY + hinge - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
      };
    stage.soon = scenes;
    // The part somebody reads lies flat, at the bottom of the window. What they have scrolled past goes away up the road, and the lights with it.
    const put = (p: Piece, transform: string, shows: number, mask = '') => {
      const to = `${transform} ${shows.toFixed(2)}${mask}`;
      if (p.at === to) return;
      p.at = to;
      const is = p.el.style;
      is.transform = transform;
      is.opacity = shows < 0.995 ? shows.toFixed(2) : '';
      if (p.card) is.maskImage = mask;
      // Too far away to press.
      is.pointerEvents = shows < 0.3 ? 'none' : '';
    };
    const flat = (i: number) => pieces[i]?.forEach((p) => put(p, '', 1));
    stage.tip = (y) => {
      const r = stage.road?.road;
      if (!r) return;
      marks.forEach((m, i) => {
        const start = r.top - (m.top - y),
          // Is it still under the road, or gone for good?
          far = start - (m.end - m.top) > r.top * 4;
        for (const p of pieces[i]!) {
          const u = start - p.top;
          if (u <= 0 || start <= 0) put(p, '', 1);
          else if (far) put(p, '', 0);
          else if (p.el.classList.contains('hourring')) {
            const [foot, high] = stage.foot?.(SCENES[m.id]!) ?? [p.top + p.high, p.high],
              mid = u - p.high / 2,
              [x, up, size, shows] = onRoad(r, { foot: start - foot, at: stood(r, start - foot, high) }, p.x, mid);
            put(p, `translate(${(x - p.x).toFixed(2)}px,${(mid - up).toFixed(2)}px) scale(${size.toFixed(4)})`, shows);
          } else if (p.card) {
            const [gone, whole] = fades(r, u - p.high / 2, p.high, p.zoom),
              seen = gone * p.zoom < p.high;
            put(
              p,
              seen ? laid(r, p.x, u - p.high / 2, p.high, p.zoom) : '',
              seen ? 1 : 0,
              seen && whole > 0 ? `linear-gradient(transparent ${gone.toFixed(1)}px, #000 ${whole.toFixed(1)}px)` : '',
            );
          } else {
            const shows = clear(r, seen(r, u)[0]);
            // What can't be seen lies where the page says, so that find in page and the Tab key go to the right place.
            const mid = u - p.high / 2;
            put(p, !shows ? '' : laid(r, p.x, mid, p.high, p.zoom, p.disc), shows);
          }
        }
      });
    };
    // With the Tab key, too: what lies on the road is seen somewhere else than the browser thinks. So its part lies flat while the browser looks again.
    const found = (e: FocusEvent) => {
      const el = e.target as HTMLElement,
        i = parts.indexOf(el.closest<HTMLElement>('.stop')!);
      if (i < 0 || !stage.road || !el.matches(':focus-visible')) return;
      flat(i);
      el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      // All of the piece it belongs to has to be under the bend, or it would tip back again.
      const piece = pieces[i]?.find((p) => p.el.contains(el))?.el ?? el,
        over = hinge + 2 - piece.getBoundingClientRect().top;
      if (over > 0 && el.getBoundingClientRect().bottom + over < innerHeight - 12)
        scrollBy({ top: -over, behavior: 'instant' });
    };
    box.addEventListener('focusin', found);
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
      const top = (i: number) => (marks[i]!.top - y - hinge) / (vh - hinge);
      // The next picture's turn comes while the old one is still in the window. Turning round takes a real move, so stopping or trembling halfway changes nothing.
      if (marks.length) {
        const down = way > 110 ? (hinge ? 0.5 : 0.68) : hinge ? 0.4 : 0.5,
          up = way < -110 ? 0.32 : 0.76;
        while (here < marks.length - 1 && top(here + 1) < down) here++;
        while (here > 0 && top(here) > up) here--;
      }
      const m = marks[here];
      return { scene: SCENES[m?.id ?? 'start']!, top: m?.top ?? 0 };
    };
    const go = (part: HTMLElement, into: number) => {
        if (part === parts[0] && !into && scrollY < 2) return;
        scrollTo({ top: part.offsetTop - hinge + into * part.offsetHeight, behavior: 'instant' });
        look();
      },
      /** Which part begins above the upper edge of the window. */
      lies = () => {
        const part = parts.findLast((p) => p.offsetTop <= scrollY + hinge + 1) ?? parts[0]!;
        return { part, into: (scrollY + hinge - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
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
    // Some pieces come later than the page, such as the button for Explore.
    const later = new MutationObserver(gather);
    later.observe(box, { childList: true, subtree: true });
    // The browser went to the section in the address before its picture had a size.
    const asks = location.hash && document.getElementById(location.hash.slice(1)),
      there =
        asks &&
        Math.abs(scrollY - Math.min(asks.offsetTop - hinge, document.documentElement.scrollHeight - innerHeight)) < 4;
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
      later.disconnect();
      removeEventListener('scroll', look);
      removeEventListener('resize', measure);
      box.removeEventListener('focusin', found);
      stage.story = stage.road = stage.tip = null;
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
