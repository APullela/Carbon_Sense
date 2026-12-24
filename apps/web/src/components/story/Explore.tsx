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
    let raf = 0,
      wide: number[] = [];
    const shown = new Set<number>(),
      born = performance.now();
    const follow = () => {
      if (!wide.length) wide = links.map((a) => a.offsetWidth);
      const spots = at.map((g, i) => {
          const q = stage.place?.(g.x, g.y - g.r - 0.05, g.z);
          return q?.near ? { i, x: q.x, y: q.y, size: q.near * g.r * (shown.has(i) ? 1.25 : 1) } : null;
        }),
        // The hint and the button keep their places. After that, the nearest and largest groups get their names first.
        taken = [
          [0, innerHeight - 60, 620, innerHeight],
          [innerWidth - 150, 0, innerWidth, 84],
        ];
      shown.clear();
      if (performance.now() - born > 1100)
        for (const s of spots.filter((s) => !!s).sort((a, b) => b.size - a.size)) {
          const w = wide[s.i]! / 2,
            box = [s.x - w, s.y + 2, s.x + w, s.y + 52];
          if (taken.some((t) => box[0]! < t[2]! && box[2]! > t[0]! && box[1]! < t[3]! && box[3]! > t[1]!)) continue;
          taken.push(box);
          shown.add(s.i);
        }
      for (const [i, s] of spots.entries()) {
        const a = links[i]!;
        a.style.visibility = s ? '' : 'hidden';
        if (s) a.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,2px)`;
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
