'use client';
import { useEffect, useRef, useState } from 'react';
import { clamp } from '@/lib/env';
import { PROJECTS } from '@/lib/lights/data';
import { deepGroups, galaxy, view } from '@/lib/lights/shapes';
import { drawnCell, show, stage, type Scene } from '@/lib/lights/stage';
import { useCell } from '@/lib/use';
import { share } from '../RepeatFinder';
const DEEP: Scene = { shape: galaxy, fly: 5 };
/** The lights with the whole window to themselves. Drag to go round them, and wheel or pinch to fly in. */
export function Explore() {
  const [on, set] = useState(false),
    drawn = useCell(drawnCell),
    box = useRef<HTMLDialogElement>(null),
    names = useRef<HTMLUListElement>(null),
    from = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    const el = box.current!,
      root = document.documentElement,
      story = stage.story;
    el.showModal();
    root.dataset.explore = '';
    stage.story = null;
    const eye = (stage.eye = { yaw: 0.35, pitch: 0.12, far: 11.5, x: 0, y: 0 });
    show(DEEP, 1.7);
    // Names ride along with their clusters.
    const v = view(innerWidth, innerHeight),
      at = deepGroups(v),
      links = [...names.current!.querySelectorAll<HTMLAnchorElement>('a')];
    const hint = el.querySelector('p')!;
    let raf = 0,
      wide: number[] = [],
      high = 0;
    // Which names are in sight, and whether they stand above their cluster.
    const shown = new Map<number, boolean>(),
      gone = at.map(() => 0),
      born = performance.now();
    let yaw = eye.yaw,
      quick = 0;
    const follow = () => {
      quick = quick * 0.9 + Math.abs(eye.yaw - yaw) * 0.1;
      yaw = eye.yaw;
      if (!wide.length) {
        wide = links.map((a) => a.offsetWidth);
        high = links[0]!.offsetHeight;
      }
      const spots = at.map((g, i) => {
          const q = stage.place?.(g.x, g.y, g.z);
          if (!q?.near) return null;
          const px = (q.near * innerHeight) / v.h / 2;
          return {
            i,
            x: q.x,
            y: q.y,
            r: px * g.r,
            heart: px * g.heart,
            size: px * (g.r + g.heart * 2) * (shown.has(i) ? 3 : 1),
          };
        }),
        // The hint and the button keep their places. After that, near and large groups get their names first, and those with many repeats.
        taken = [
          [0, hint.offsetTop, hint.offsetLeft + hint.offsetWidth, innerHeight],
          [innerWidth - 150, 0, innerWidth, 84],
        ],
        top = (s: { y: number; r: number }, above: boolean) => (above ? s.y - s.r - high - 4 : s.y + s.r + 4),
        fits = (b: number[], own: { i: number; heart: number }, slack: number) =>
          // Half a name says nothing.
          b[0]! > 4 &&
          b[2]! < innerWidth - 4 &&
          b[1]! > 4 &&
          b[3]! < innerHeight - 4 &&
          !taken.some(
            (t) => b[0]! + slack < t[2]! && b[2]! - slack > t[0]! && b[1]! + slack < t[3]! && b[3]! - slack > t[1]!,
          ) &&
          // A name on somebody else's repeats would tell the wrong story.
          !spots.some(
            (h) =>
              h &&
              h.i !== own.i &&
              h.heart > Math.max(9, own.heart * 0.55) &&
              Math.hypot(h.x - clamp(h.x, b[0]!, b[2]!), h.y - clamp(h.y, b[1]!, b[3]!)) < h.heart - slack * 2,
          ),
        was = new Map(shown),
        now = performance.now();
      shown.clear();
      if (now - born > 1100)
        for (const s of spots.filter((s) => !!s).sort((a, b) => b.size - a.size)) {
          // Names keep calm while you turn: one in sight holds its side and gives way late, and one that left waits before it comes back.
          const w = wide[s.i]! / 2,
            old = was.get(s.i);
          // Its middle is behind larger repeats, so its name would seem to belong to those.
          if (spots.some((h) => h && h.heart > s.heart && Math.hypot(h.x - s.x, h.y - s.y) < h.heart)) {
            if (old !== undefined) gone[s.i] = now;
            continue;
          }
          if (old === undefined && (quick > 0.006 || now - gone[s.i]! < 600)) continue;
          for (const above of old === undefined ? [false, true] : [old]) {
            const y = top(s, above),
              b = [s.x - w, y, s.x + w, y + high];
            if (!fits(b, s, old === undefined ? 0 : 6)) continue;
            taken.push(b);
            shown.set(s.i, above);
            break;
          }
          if (old !== undefined && !shown.has(s.i)) gone[s.i] = now;
        }
      for (const [i, s] of spots.entries()) {
        const a = links[i]!;
        a.style.visibility = s ? '' : 'hidden';
        // A name that fades out does so where it was.
        const above = shown.get(i) ?? a.dataset.above === '';
        a.toggleAttribute('data-above', above);
        if (s) a.style.transform = `translate(${s.x.toFixed(1)}px,${top(s, above).toFixed(1)}px) translate(-50%)`;
        a.toggleAttribute('data-far', !shown.has(i));
      }
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    const held = new Map<number, { x: number; y: number }>();
    let gap = 0;
    const spread = () => {
        const [a, b] = [...held.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
      },
      down = (e: PointerEvent) => {
        if ((e.target as Element).closest('a,button')) return;
        held.set(e.pointerId, { x: e.clientX, y: e.clientY });
        el.setPointerCapture(e.pointerId);
        gap = spread();
      },
      move = (e: PointerEvent) => {
        const p = held.get(e.pointerId);
        if (!p) return;
        if (held.size === 1) {
          eye.yaw += (e.clientX - p.x) * 0.005;
          eye.pitch = clamp(eye.pitch + (e.clientY - p.y) * 0.005, -1.3, 1.3);
        }
        p.x = e.clientX;
        p.y = e.clientY;
        if (held.size === 2) {
          const s = spread();
          if (gap) eye.far = clamp((eye.far * gap) / s, 1.5, 20);
          gap = s;
        }
      },
      up = (e: PointerEvent) => {
        held.delete(e.pointerId);
        gap = spread();
      },
      wheel = (e: WheelEvent) => {
        e.preventDefault();
        eye.far = clamp(eye.far * Math.exp(e.deltaY * 0.0014), 1.5, 20);
      },
      key = (e: KeyboardEvent) => {
        const k = {
          ArrowLeft: ['yaw', -0.18],
          ArrowRight: ['yaw', 0.18],
          ArrowUp: ['pitch', -0.14],
          ArrowDown: ['pitch', 0.14],
          '+': ['far', -1.4],
          '=': ['far', -1.4],
          '-': ['far', 1.4],
        }[e.key] as ['yaw' | 'pitch' | 'far', number] | undefined;
        if (!k) return;
        e.preventDefault();
        eye[k[0]] = clamp(
          eye[k[0]] + k[1],
          ...((k[0] === 'far' ? [1.5, 20] : k[0] === 'pitch' ? [-1.3, 1.3] : [-99, 99]) as [number, number]),
        );
      };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(raf);
      delete root.dataset.explore;
      stage.eye = null;
      el.close();
      if (story && document.querySelector('.story')) {
        const w = story();
        show(w.scene, 1.3);
        setTimeout(() => {
          // Only if nobody went to another page in the meantime.
          if (!stage.story && document.querySelector('.story')) stage.story = story;
        }, 1150);
      }
      from.current?.focus();
    };
  }, [on]);
  if (drawn !== 'live') return null;
  return (
    <>
      <button ref={from} type="button" className="explore-btn" onClick={() => set(true)}>
        Explore the lights
      </button>
      {on && (
        <dialog
          ref={box}
          className="explore"
          aria-label="All the lights"
          onCancel={(e) => {
            e.preventDefault();
            set(false);
          }}
        >
          <ul ref={names}>
            {PROJECTS.map((p) => ({ p, r: p.checks }))
              .sort((a, b) => b.r - a.r)
              .map(({ p }) => (
                <li key={p.repo}>
                  <a href={`/repeats?of=${p.repo}`}>
                    <b>{p.repo.split('/')[1]}</b>
                    <span>{p.repeats ? `${share(p.repeats, p.checks)} repeats` : 'no repeats'}</span>
                  </a>
                </li>
              ))}
          </ul>
          <p>
            <span className="mouse">Drag to go round. Scroll to fly in. Press a name to open it.</span>
            <span className="finger">Drag to go round. Pinch to fly in. Tap a name to open it.</span>
          </p>
          <button type="button" className="btn" onClick={() => set(false)}>
            Leave
          </button>
        </dialog>
      )}
    </>
  );
}
