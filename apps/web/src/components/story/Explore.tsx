'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { clamp } from '@/lib/env';
import { PROJECTS } from '@/lib/lights/data';
import { eyeAt, sight, under } from '@/lib/lights/floor';
import { map, mapped, ORDER, view } from '@/lib/lights/shapes';
import { drawnCell, show, stage, type Eye, type Scene } from '@/lib/lights/stage';
import { useCell } from '@/lib/use';
import { share } from '../RepeatFinder';
const MAP: Scene = { shape: map };
/** How far the floor tilts when you see all of it, and how far in front of one circle, which you then see from the side a little. */
const TILT = (40 * Math.PI) / 180,
  CLOSE = (30 * Math.PI) / 180;
/** How near you can come. */
const NEAR = 0.2;
/** How much smaller than the others the names furthest away may be. */
const SMALL = 0.88;
/** The map in pixels, and the place of the camera from which you see it. */
function plan() {
  const v = view(innerWidth, innerHeight),
    m = mapped(v),
    px = innerHeight / 2 / v.h,
    wide = -m.grid[0] * px,
    tall = -m.grid[1] * px,
    home: Eye = { x: 0, y: 0, high: 1, tilt: TILT },
    edge = (y: number) => sight(home, 0, y - home.y, 0, innerHeight).y;
  // All of it between the top of the window and the line at the bottom, and the front row as wide as the window.
  for (let k = 0; k < 40 && home.high < 1.7; k++) {
    const top = edge(tall),
      end = edge(-tall),
      front = home.high - ((tall + home.y) * Math.sin(TILT)) / eyeAt(innerHeight);
    // On a tall map the front row can be behind the camera at first. Then its place in the window means nothing, and the camera only goes up.
    const ahead = front > 0.2;
    if (ahead && top - end < innerHeight - 90 && wide / front < innerWidth / 2) break;
    home.high += 0.02;
    for (let j = 0; ahead && j < 4; j++) home.y += ((edge(tall) + edge(-tall)) / 2 - 28) * home.high;
  }
  // On a phone the map is longer than the window, and you drag it.
  const long = home.high >= 1.7;
  if (long) Object.assign(home, { high: 1.1, y: tall - innerHeight * 0.46 });
  return {
    at: m.at.map((g) => ({ project: g.project, x: g.x * px, y: g.y * px, r: g.r * px })),
    wide,
    tall,
    long,
    high: home.high,
    home,
  };
}
/** All the projects on one floor, with the whole window to themselves. Drag to move over it, wheel or pinch to come nearer, or press a circle. */
export function Explore() {
  const [on, set] = useState(false),
    drawn = useCell(drawnCell),
    /** The project you stand in front of. */
    [here, stand] = useState(-1),
    box = useRef<HTMLDialogElement>(null),
    names = useRef<HTMLUListElement>(null),
    from = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    const el = box.current!,
      root = document.documentElement,
      story = stage.story;
    el.showModal();
    // The window itself first, and the first Tab goes to the first project.
    el.focus();
    root.dataset.explore = '';
    stage.story = null;
    let m = plan();
    const eye: Eye = (stage.eye = { ...m.home });
    show(MAP, 1.3);
    // Names ride along with their circles.
    const links = [...names.current!.querySelectorAll<HTMLAnchorElement>('a')],
      hint = el.querySelector('p')!;
    let raf = 0,
      wide: number[] = [],
      high: number[] = [],
      shown = new Set<number>();
    const follow = () => {
      raf = requestAnimationFrame(follow);
      if (!wide.length) {
        // A name of two lines is narrower than its box, so the words themselves are measured.
        const words = document.createRange();
        wide = links.map(
          (a) =>
            Math.max(
              ...[...a.children].flatMap((e) => {
                words.selectNodeContents(e);
                return [...words.getClientRects()].map((q) => q.width);
              }),
            ) + 7,
        );
        high = links.map((a) => a.offsetHeight);
      }
      const pose = stage.pose,
        was = shown,
        // The hint and the button keep their places.
        taken = [
          [0, hint.offsetTop, hint.offsetLeft + hint.offsetWidth, innerHeight],
          [innerWidth - 150, 0, innerWidth, 84],
        ];
      shown = new Set();
      const spots = m.at.map((g, i) => {
        if (!pose) return null;
        const q = sight(pose, g.x - pose.x, g.y - g.r - 5 - pose.y, 0, innerHeight);
        if (q.far < 0.13) return null;
        // Names in the rows behind are a little smaller, and so they find room beside each other.
        const k = clamp((pose.high * 1.02) / q.far, SMALL, 1);
        return { i, x: innerWidth / 2 + q.x, y: innerHeight / 2 - q.y + 3, far: q.far, k };
      });
      // A name in sight stays, and gives way late. Then the nearest come first.
      for (const s of spots
        .filter((s) => !!s)
        .sort((a, b) => +was.has(b.i) - +was.has(a.i) || Math.round((a.far - b.far) * 50) || a.i - b.i)) {
        const w = (wide[s.i]! * s.k) / 2,
          slack = was.has(s.i) ? 1.5 : 0,
          b = [s.x - w, s.y, s.x + w, s.y + high[s.i]! * s.k];
        // Half a name says nothing.
        if (b[0]! < 4 || b[2]! > innerWidth - 4 || b[1]! < 4 || b[3]! > innerHeight - 4) continue;
        if (
          taken.some(
            (t) => b[0]! + slack < t[2]! && b[2]! - slack > t[0]! && b[1]! + slack < t[3]! && b[3]! - slack > t[1]!,
          )
        )
          continue;
        taken.push(b);
        shown.add(s.i);
      }
      spots.forEach((s, i) => {
        const a = links[i]!;
        // While the lights are still on their way nobody sees the names, but the Tab key can go to them already.
        a.style.visibility = s || !pose ? '' : 'hidden';
        if (s)
          a.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%) scale(${s.k.toFixed(3)})`;
        a.toggleAttribute('data-far', !shown.has(i));
      });
    };
    raf = requestAnimationFrame(follow);
    /** The place on the floor under this spot of the window. */
    const place = (x: number, y: number) => {
        const q = under(eye, x - innerWidth / 2, innerHeight / 2 - y, innerHeight);
        return { x: q.x + eye.x, y: q.y + eye.y };
      },
      /** The circle there. With `reach` a small one is easier to press. */
      hit = (q: { x: number; y: number }, reach = 0) => {
        let best = -1,
          least = Infinity;
        m.at.forEach((g, i) => {
          const d = Math.hypot(g.x - q.x, g.y - q.y) - g.r;
          if (d < 5 + reach * eye.high && d < least) {
            best = i;
            least = d;
          }
        });
        return best;
      },
      settle = () => {
        eye.x = clamp(eye.x, -m.wide, m.wide);
        eye.y = clamp(eye.y, -m.tall, m.tall);
        // The one nearest to the middle, also when you came with the wheel and it isn't quite there.
        const i = eye.high < 0.62 ? hit(eye, innerHeight * 0.2) : -1;
        stand(i < 0 ? -1 : m.at[i]!.project);
        return i;
      },
      /** Moves the floor until `q` lies under this spot of the window. */
      drag = (q: { x: number; y: number }, x: number, y: number) => {
        const p = place(x, y);
        eye.x += q.x - p.x;
        eye.y += q.y - p.y;
        settle();
      },
      /** Nearer or farther. What you point at stays under the pointer, and the nearer you come, the more level the floor. */
      zoom = (far: number, x = innerWidth / 2, y = innerHeight / 2) => {
        const q = place(x, y);
        eye.high = clamp(far, NEAR, m.high * 1.15);
        const k = clamp((eye.high - 0.35) / (m.high - 0.35));
        eye.tilt = CLOSE + (TILT - CLOSE) * k * k * (3 - 2 * k);
        drag(q, x, y);
      },
      visit = (i: number) => {
        const g = m.at[i]!;
        eye.high = clamp((g.r * 2) / (Math.min(innerWidth, innerHeight - 160) * 0.66), NEAR, 0.6);
        eye.tilt = CLOSE;
        eye.x = g.x;
        eye.y = g.y - 14 * eye.high;
        settle();
      },
      leave = () => {
        // On a long map you come out where you were.
        const y = eye.y;
        Object.assign(eye, m.home);
        if (m.long) eye.y = clamp(y, -m.home.y, m.home.y);
        settle();
      };
    const held = new Map<number, { x: number; y: number }>();
    let gap = 0,
      moved = 0,
      grip = { x: 0, y: 0 },
      /** The press began on a name. Without moving it opens that project, and with moving it drags the map like anywhere else. */
      onName = false,
      tabbed = false;
    const spread = () => {
        const [a, b] = [...held.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
      },
      down = (e: PointerEvent) => {
        if (e.button || (e.target as Element).closest('button')) return;
        if (!held.size) onName = !!(e.target as Element).closest('a');
        held.set(e.pointerId, { x: e.clientX, y: e.clientY });
        // Caught at once, the press would never reach the name.
        if (!onName) el.setPointerCapture(e.pointerId);
        moved = held.size > 1 ? 99 : 0;
        grip = place(e.clientX, e.clientY);
        gap = spread();
      },
      move = (e: PointerEvent) => {
        const p = held.get(e.pointerId);
        if (!p) {
          el.toggleAttribute('data-on', hit(place(e.clientX, e.clientY)) >= 0);
          return;
        }
        moved += Math.hypot(e.clientX - p.x, e.clientY - p.y);
        if (moved >= 8 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
        p.x = e.clientX;
        p.y = e.clientY;
        if (held.size === 1 && moved >= 8) drag(grip, p.x, p.y);
        if (held.size === 2) {
          const s = spread(),
            [a, b] = [...held.values()];
          if (gap && s) zoom((eye.high * gap) / s, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
          gap = s;
        }
      },
      up = (e: PointerEvent) => {
        if (held.delete(e.pointerId) && !held.size && moved < 8 && !onName && e.type === 'pointerup') {
          const i = hit(place(e.clientX, e.clientY), 12);
          // Near a circle, a press on it or beside it goes back.
          const g = m.at[i];
          if (g && (i !== settle() || Math.hypot(g.x - eye.x, g.y - eye.y) > g.r * 0.4)) visit(i);
          else if (eye.high < 0.62) leave();
        }
        // One finger of two is gone: the other one goes on from where it is.
        const [last] = held.values();
        if (last) grip = place(last.x, last.y);
        gap = spread();
      },
      /** Letting go over a name after a drag doesn't open it. The Enter key, which has no `detail`, always does. */
      click = (e: MouseEvent) => {
        if (e.detail && onName && moved >= 8) {
          e.preventDefault();
          e.stopPropagation();
        }
        onName = false;
      },
      wheel = (e: WheelEvent) => {
        e.preventDefault();
        zoom(eye.high * Math.exp(e.deltaY * 0.0014), e.clientX, e.clientY);
      },
      /** With the Tab key you go from circle to circle. */
      focus = (e: FocusEvent) => {
        el.scrollTo(0, 0);
        const i = links.indexOf(e.target as HTMLAnchorElement);
        if (tabbed && i >= 0) visit(i);
      },
      key = (e: KeyboardEvent) => {
        tabbed = e.key === 'Tab';
        const k = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, 1],
          ArrowDown: [0, -1],
          '+': 0.8,
          '=': 0.8,
          '-': 1.25,
        }[e.key];
        if (!k) return;
        e.preventDefault();
        if (typeof k === 'number') return zoom(eye.high * k);
        eye.x += k[0]! * 120 * eye.high;
        eye.y += k[1]! * 120 * eye.high;
        settle();
      },
      size = () => {
        m = plan();
        wide = [];
        leave();
      };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    el.addEventListener('wheel', wheel, { passive: false });
    addEventListener('keydown', key);
    el.addEventListener('focusin', focus);
    addEventListener('resize', size);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      removeEventListener('keydown', key);
      delete root.dataset.explore;
      stage.eye = null;
      stand(-1);
      el.close();
      if (story && document.querySelector('.story')) {
        stage.story = story;
        show(story().scene, 1.3);
      }
      from.current?.focus();
    };
  }, [on]);
  if (drawn !== 'live') return null;
  return (
    <>
      <button ref={from} type="button" className="explore-btn" data-lift="" onClick={() => set(true)}>
        Explore the lights
      </button>
      {on && (
        <dialog
          ref={box}
          className="explore"
          tabIndex={-1}
          aria-label="All the lights"
          onCancel={(e) => {
            e.preventDefault();
            set(false);
          }}
        >
          <ul ref={names}>
            {ORDER.map((i) => PROJECTS[i]!).map((p) => (
              <li key={p.repo}>
                <Link href={`/repeats?of=${p.repo}`} prefetch={false} draggable={false}>
                  <b translate="no">
                    {/* freeCodeCamp may break where a new word begins, or it finds no room beside the others. */}
                    {p.repo
                      .split('/')[1]!
                      .split(/(?<=[a-z])(?=[A-Z][a-z])/)
                      .flatMap((x, i) => (i ? [<wbr key={i} />, x] : [x]))}
                  </b>
                  <span>
                    {!p.repeats
                      ? 'no repeats'
                      : p.repeats / p.checks < 0.01
                        ? 'almost none'
                        : `${share(p.repeats, p.checks)} repeats`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p role="status">
            {PROJECTS[here] ? (
              <>
                {PROJECTS[here].repeats} of {PROJECTS[here].checks} checks at{' '}
                <span className="whole" translate="no">
                  {PROJECTS[here].repo.split('/')[1]}
                </span>{' '}
                were repeats. <span className="mouse">Press</span>
                <span className="finger">Tap</span> beside the circle to go back.
              </>
            ) : (
              <>
                <span className="mouse">Drag to move. Press a circle to fly to it. Press a name to open it.</span>
                <span className="finger">Drag to move. Tap a circle to fly to it. Tap a name to open it.</span>
              </>
            )}
          </p>
          <button type="button" className="btn" onClick={() => set(false)}>
            Leave
          </button>
        </dialog>
      )}
    </>
  );
}
