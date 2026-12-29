'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, type ReactNode } from 'react';
import { ONE_IN, SMALL } from '@/content/repeats';
import { clamp } from '@/lib/env';
import { refresh } from '@/lib/grid';
import { readLast } from '@/lib/last';
import { clear, laid, lean, pave, type Board, type Road } from '@/lib/lights/road';
import { perCell, stage, type Scene } from '@/lib/lights/stage';
import { boxIn, clusters, molecule, pilesOf, rope, thirteen, tree } from '@/lib/lights/shapes';
import { stopCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Foot } from '../Foot';
import { ProjectBox } from '../ProjectBox';
import { AiReads } from './AiReads';
import { Explore } from './Explore';
import { Gate } from './Gate';
import { Land } from './Land';
import { Names } from './Names';
import { Picks } from './Picks';
import { Race } from './Race';
import { HOURS, Ring } from './Ring';
import { Tags } from './Tags';
import { NAME, Yours } from './Yours';
import { Veil } from '../Veil';
/** The parts of the page, from top to bottom. The page scrolls like any other, and a new part's picture is wiped in on its dark board. */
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
/** What lies on the road, piece by piece. Each has a transform of its own, and all of them together look like one ground. */
const PIECES = [
  'h1, h2, .eyebrow, .big, .askbox > label, .askbox > form, .askbox > p, .start-key, .note, .explore-btn',
  '.names, .names-say, .reveal-in > p, .gate-words > p, .gate-line, .gate-count, .gate-code',
  '.reads-two, .reads-words > a, .reads-words > button, .reads-piles > figure, .file',
  '.race li, .race > p, .hours-words > :not(h2), .hourring, .picks > :not(h2, ul, ol, i), .picks ol > li, .yours > p, .ending .wrap',
].join();
type Piece = {
  el: HTMLElement;
  x: number;
  slides: number | null;
  top: number;
  high: number;
  zoom: number;
  /** How far it stands up from its foot. */ up: number;
  at: string;
};
/** Nothing is read behind the menu: what has come that far up the road ends at its lower edge. */
const under = (r: Road, lies: string, mid: number, p: Piece, deep: number) => {
  const m = lies.slice(9).split(',').map(parseFloat),
    to = (mid - r.end) / p.zoom,
    high = p.high / p.zoom,
    cut = (to * m[15]! - m[13]!) / (m[5]! - (to * m[7]! * p.zoom) / deep) / high + 0.5;
  return cut > -0.3 ? `inset(${(Math.min(cut, 1.2) * 100).toFixed(1)}% -90px -90px)` : '';
};
const TITLE = (24 * Math.PI) / 180,
  /** Cards and short texts stand up from the road like signs, so they are easier to read. A tall one stands up less, or it would hide what is behind it. */
  CARD = (17 * Math.PI) / 180,
  /** These hold their lights, so they lie flat with them. */
  HOLDS = '.names, .gate-line, .hourring, .race li';
/** `#c2400f` or `rgb(194 64 15)` as three numbers from 0 to 1. */
const rgb = (css: string): [number, number, number] => {
  const hex = css.trim().match(/^#(..)(..)(..)$/);
  return hex ? [parseInt(hex[1]!, 16) / 255, parseInt(hex[2]!, 16) / 255, parseInt(hex[3]!, 16) / 255] : [0, 0, 0];
};
/**
 * One part of the page: its words, and behind them the picture that the lights make.
 */
export function Part({ id, light, children }: { id: string; light?: boolean; children: ReactNode }) {
  return (
    <section id={id} className="stop">
      <div className={`scene scene-${id}`} data-lights="" data-sky={light ? 'light' : 'dark'}>
        {children}
      </div>
    </section>
  );
}
const n = (x: number) => x.toLocaleString('en-US');
/** On a big screen some words are drawn larger with `zoom`. Chrome and Safari then enlarge the depth of a transform, too. Firefox doesn't, so this looks which one it is. */
const deepens = () => {
  const e = document.createElement('i');
  e.style.cssText =
    'position:fixed;left:0;top:0;width:100px;height:100px;visibility:hidden;zoom:2;transform:matrix3d(1,0,0,0,0,1,0,0.002,0,0,1,0,0,0,0,1)';
  document.body.append(e);
  const wide = e.getBoundingClientRect().width;
  e.remove();
  return wide < 236;
};
export function Each() {
  const per = useCell(perCell);
  return per > 1 ? <>Each light is {per} real checks</> : <>Each light is one real check</>;
}
/** The opening picture says what it is. On the first page each atom is also a link to a part further down. */
export const Molecule = ({ links }: { links?: boolean }) => (
  <Tags
    scene={SCENES.start!}
    names={[
      ['Oxygen', 'other checks'],
      ['Carbon', `${n(study.repeats)} repeats`],
      ['Oxygen', 'other checks'],
    ]}
    links={links ? ATOMS : undefined}
  />
);
/** Where each atom leads, in the order of the page: everything we read, what we found, and how to stop it. */
const ATOMS: [part: string, says: string][] = [
  ['projects', 'Projects'],
  ['reveal', 'Repeats'],
  ['gate', 'The fix'],
];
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
      first = parts[0]!.firstElementChild as HTMLElement,
      zooms = deepens();
    let marks: { id: string; top: number; end: number }[] = [],
      vh = innerHeight,
      on = false,
      steps = '',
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
        pieces = [...parts, box.querySelector<HTMLElement>('.ending')!].map((part) =>
          [...part.querySelectorAll<HTMLElement>(PIECES)]
            .filter((el) => el.offsetWidth && !el.closest('.explore') && !el.parentElement!.closest(PIECES))
            .map((el) => {
              const [l, t, r, b] = boxIn(el, part);
              return {
                el,
                x: (l + r) / 2 - wide / 2,
                // The gate is pulled sideways, and then its own place says where it is.
                slides: el.matches('.gate-line') ? el.offsetLeft : null,
                top: t,
                high: Math.max(1, b - t),
                zoom: (el as { currentCSSZoom?: number }).currentCSSZoom ?? 1,
                up: el.matches('h1, h2') ? TITLE : el.matches(HOLDS) ? 0 : Math.min(CARD, 58 / Math.max(1, b - t)),
                at: old.get(el) ?? '  1.00',
              };
            }),
        );
      },
      measure = () => {
        // Whoever has scrolled since stays where they are.
        const still = goal && Math.abs(scrollY - goal.at) < 2 ? goal.part : null;
        goal = null;
        vh = innerHeight;
        on = !!getComputedStyle(box).getPropertyValue('--road').trim();
        marks = parts.map((p) => ({ id: p.id, top: p.offsetTop, end: p.offsetTop + p.offsetHeight }));
        stage.all = marks.map((m) => ({ scene: SCENES[m.id]!, top: m.top, end: m.end }));
        const bar = Math.round(document.querySelector('.nav')?.getBoundingClientRect().bottom ?? 0),
          tops = [...marks.map((m) => m.top), marks.at(-1)!.end],
          paint = parts.map((p) => rgb(getComputedStyle(p).getPropertyValue('--band'))),
          boards = [...box.querySelectorAll<HTMLElement>('.board')]
            .filter((el) => el.offsetWidth)
            .map((el) => {
              const [l, t, r, b] = boxIn(el, box);
              return [l, t, r - l, b - t, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0] as Board;
            }),
          is = [innerWidth, vh, innerWidth, vh, bar, !on] as const,
          next = [...is, ...tops, ...boards.flat(), ...paint.flat()].join();
        if (next !== paved) {
          const road = pave(...is);
          lean(road, scrollY);
          stage.road = { road, tops, paint, boards };
        }
        paved = next;
        gather();
        // Turning a phone makes every part another height. You stay with the one you were looking at.
        const now = document.documentElement.clientWidth;
        if (now !== wide) {
          wide = now;
          scrollTo({ top: kept.part.offsetTop + kept.into * kept.part.offsetHeight, behavior: 'instant' });
        } else if (kept.part.offsetTop !== kept.top) {
          // Something above you grew.
          scrollTo({ top: scrollY + kept.part.offsetTop - kept.top, behavior: 'instant' });
        }
        kept.top = kept.part.offsetTop;
        // The places for their lights have moved.
        for (const id of ['start', 'projects', 'reveal', 'reads', 'proof', 'give']) stage.forget?.(SCENES[id]!);
        if (still) arrive(still);
        look();
      },
      look = () => {
        // Something above you grew, and a scroll came before the news of it. Remembering this place now would lose the one you were at.
        if (kept.part.offsetTop !== kept.top) return measure();
        const i = marks.findLastIndex((m) => m.top <= scrollY + vh * (on ? 0.25 : 0.5));
        if (i < 0) return;
        const part = parts[Math.min(i, parts.length - 1)]!;
        stopCell.set(part.id);
        // The menu takes the color of the part somebody reads.
        const root = document.documentElement;
        root.style.setProperty('--here', getComputedStyle(part).getPropertyValue('--band'));
        root.dataset.here = (part.firstElementChild as HTMLElement).dataset.sky;
        kept = { part, into: (scrollY - part.offsetTop) / part.offsetHeight, top: part.offsetTop };
      };
    stage.soon = scenes;
    const put = (p: Piece, transform: string, shows: number, clip = '') => {
      const to = `${transform} ${clip} ${shows.toFixed(2)}`;
      if (p.at === to) return;
      p.at = to;
      const is = p.el.style;
      is.transform = transform;
      is.clipPath = clip;
      is.opacity = shows < 0.995 ? shows.toFixed(2) : '';
      // Too far away to press.
      is.pointerEvents = shows < 0.3 ? 'none' : '';
    };
    const flat = (i: number) => pieces[i]?.forEach((p) => put(p, '', 1));
    // The words and cards lie on the road with everything else. The engine calls this with every picture it draws, so they never come apart.
    stage.tip = (y) => {
      const r = stage.road?.road;
      if (!r) return;
      // The sides of the first title grow while the camera leans back.
      const step = r.tilt.toFixed(1);
      if (step !== steps) box.style.setProperty('--tilt', (steps = step));
      pieces.forEach((list, i) => {
        const m = marks[i],
          top = vh - ((m ? m.top : marks.at(-1)!.end) - y);
        for (const p of list) {
          const u = top - p.top;
          // Still below the window, or as flat as the page says.
          if (!r.C || u < -40) put(p, '', 1);
          else {
            const mid = u - p.high / 2,
              shows = clear(r, mid),
              // What can't be seen lies where the page says, so that find in page and the Tab key go to the right place.
              // Far up the road a card lies down again, or it would cover the words behind it.
              up = p.up > CARD ? p.up : p.up * Math.min(1, Math.max(0, (1.7 - mid / vh) / 0.9)),
              x = p.slides === null ? p.x : p.x + p.el.offsetLeft - p.slides,
              lies = shows ? laid(r, x, mid, p.high, p.zoom, up, zooms ? p.zoom : 1) : '';
            put(p, lies, shows, lies && under(r, lies, mid, p, zooms ? p.zoom : 1));
          }
        }
      });
      stage.land?.(y);
    };
    // With the Tab key, too: what lies on the road is seen somewhere else than the browser thinks. So its part lies flat while the browser looks again.
    const found = (e: FocusEvent) => {
      const el = e.target as HTMLElement,
        i = parts.indexOf(el.closest<HTMLElement>('.stop')!);
      if (i < 0 || !stage.road || !el.matches(':focus-visible')) return;
      flat(i);
      el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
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
      const top = (i: number) => (marks[i]!.top - y) / vh;
      // The next picture's turn comes while the old one is still in the window. Turning round takes a real move, so stopping or trembling halfway changes nothing.
      if (marks.length) {
        const down = on ? (way > 110 ? 0.45 : 0.3) : way > 110 ? 0.68 : 0.5,
          up = on ? (way < -110 ? 0.1 : 0.5) : way < -110 ? 0.32 : 0.76;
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
    // Some pieces come later than the page, such as the button for Explore.
    const later = new MutationObserver(gather);
    later.observe(box, { childList: true, subtree: true });
    // The browser went to the section in the address before its picture had a size.
    const asks = location.hash && document.getElementById(location.hash.slice(1)),
      there =
        asks &&
        Math.abs(
          scrollY -
            Math.min(
              asks.offsetTop + parseFloat(getComputedStyle(asks).scrollMarginTop) * -1,
              document.documentElement.scrollHeight - innerHeight,
            ),
        ) < 4;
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
      stage.all = [];
      stopCell.set('start');
      delete document.documentElement.dataset.here;
    };
  }, []);
  return (
    <main ref={main} id="main" className="story">
      <Part id="start">
        <div className="start-in">
          <p className="eyebrow" data-calm="">
            For projects on GitHub
          </p>
          <h1 data-calm="">
            Stop testing <br />
            twice.
          </h1>
          <p className="big" data-calm="">
            Computers check code after each change. Often they check the same code again, and that wastes power.
            CarbonSense finds the repeats and helps you stop them.
          </p>
          <ProjectBox />
        </div>
        <i className="board" aria-hidden="true" />
        <Molecule links />
        <p className="start-key" data-calm="14">
          CO₂, made of {n(study.checks)} real checks. <b>The orange ones</b> had already passed.
        </p>
        <div className="note" data-calm="">
          <div className="slip">
            <p>
              <b>What we counted</b>
            </p>
            <p>
              Checks <span>{n(study.checks)}</span>
            </p>
            <p>
              Repeats <span>{n(study.repeats)}</span>
            </p>
            <p>
              <strong>1 in {ONE_IN}</strong> <em>Repeat</em>
            </p>
          </div>
        </div>
        <Explore />
      </Part>
      <Part id="projects">
        <h2 data-calm="">{study.projects} projects.</h2>
        <Names
          scene={SCENES.projects!}
          lead={
            <p className="names-lead" data-calm="">
              <b>We read {n(study.checks)} checks.</b> Every light is one of them, and orange means repeat.
            </p>
          }
        />
        <i className="board" aria-hidden="true" />
      </Part>
      <Part id="reveal" light>
        <div className="reveal-in">
          <h2 data-calm="">1 in {ONE_IN}.</h2>
          <p data-calm="">
            <b>1 in {ONE_IN} checks had already passed on the same files.</b> Only {study.other} of the{' '}
            {n(study.repeats)} repeats ended differently. {SMALL.checking} small projects had 1 in {SMALL.oneIn} too.{' '}
            <span className="of-lights">
              Every ball holds as many checks as the orange one. <Each />.
            </span>{' '}
            <a href="/how-we-know#count" style={{ whiteSpace: 'nowrap' }}>
              How we counted
            </a>
          </p>
          <i className="board" aria-hidden="true" />
        </div>
      </Part>
      <Part id="gate">
        <Gate title="Three lines." />
      </Part>
      <Part id="reads" light>
        <AiReads title="Safe to skip?" />
      </Part>
      <Part id="proof">
        <Race />
      </Part>
      <Part id="clean" light>
        <Ring title="Clean hours." />
      </Part>
      <Part id="give">
        <Picks />
      </Part>
      <Part id="yours">
        <Yours title="Your turn." />
      </Part>
      <Land />
      <div className="ending">
        <div>
          <Foot />
        </div>
      </div>
      <Veil />
    </main>
  );
}
