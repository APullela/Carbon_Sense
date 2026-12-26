'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { OWN } from '@/content/gate';
import { stillPlease } from '@/lib/env';
import { landedCell, stage } from '@/lib/lights/stage';
import { Pile } from '../Pile';
import { Said } from '../Said';
const FAST = 10;
/** Our own check on GitHub, with and without the gate. First quickly, and at the speed it really ran for whoever wants to feel it. */
export function Race() {
  const [t, set] = useState(OWN.full),
    [real, setReal] = useState(false),
    raf = useRef(0),
    // It starts by itself only once, and not when somebody was quicker.
    ran = useRef(false),
    box = useRef<HTMLDivElement>(null);
  /** Moves the clock from `from` to `to`, `speed` times as fast as real time. Each light lands when its moment comes. */
  const run = (from: number, to: number, speed: number, then?: () => void) => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now(),
      way = Math.sign(to - from),
      step = (n: number) => {
        const s = from + (way * Math.max(0, n - t0) * speed) / 1000,
          over = way * (s - to) >= 0;
        stage.pace = speed;
        stage.drip = over ? to : s;
        set(stage.drip);
        if (!over) raf.current = requestAnimationFrame(step);
        else then?.();
      };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => {
    if (stillPlease()) {
      stage.drip = OWN.full;
      return set(OWN.full);
    }
    // From far away you see how it ended.
    stage.drip = OWN.full;
    let near = false,
      here = false;
    const go = () => {
        const at = landedCell.get();
        if (at !== null && at !== 'proof') {
          // Whoever leaves in the middle sees the end, and no lights hanging in the air.
          if (here) {
            here = false;
            cancelAnimationFrame(raf.current);
            stage.drip = OWN.full;
            set(OWN.full);
          }
          return;
        }
        here = near || at !== null;
        if (!here || ran.current) return;
        ran.current = true;
        // Ten times as fast as it was, so nobody has to wait for the point. Who wants to feel the 39 seconds can.
        // Everything goes back to the start first.
        run(OWN.full, -1, 60, () => run(-1, OWN.full, FAST));
      },
      // Only once you have landed there. Before, half of it was over while you were still flying.
      quiet = landedCell.on(go),
      see = new IntersectionObserver(
        (e) => {
          near = e.at(-1)!.isIntersecting;
          go();
        },
        { rootMargin: '0px 0px -72% 0px' },
      );
    see.observe(box.current!.closest('.stop') ?? box.current!);
    return () => {
      see.disconnect();
      quiet();
      cancelAnimationFrame(raf.current);
    };
  }, []);
  const s = Math.max(0, t),
    over = t >= OWN.full,
    bar = (name: string, secs: number, tone: string, url: string, count = Math.floor(Math.min(s, secs))) => (
      <li data-tone={tone}>
        <span className="race-name" data-calm="8">
          {name} <a href={url}>See the run</a>
        </span>
        <b className="num" data-calm="6">
          {count} <small>{count === 1 ? 'second' : 'seconds'}</small>
        </b>
        <span className="race-bar" style={{ '--long': secs / OWN.full } as CSSProperties}>
          <Pile
            n={secs * 10}
            hot={tone === 'heat' ? (secs - OWN.skipped) * 10 : 0}
            mint={tone === 'mint' ? secs * 10 : 0}
            rows={10}
            drip={0.1}
            group="race"
          />
        </span>
      </li>
    );
  return (
    <div ref={box} className="race">
      <h2 data-calm="">
        <Said>{`We tried it on ourselves. ${OWN.full} seconds became ${OWN.skipped}.`}</Said>
      </h2>
      <ul>
        {bar('Without the gate', OWN.full, 'heat', OWN.first)}
        {bar('With the gate', OWN.skipped, 'mint', OWN.second)}
      </ul>
      <p data-calm="">
        Each column is one second.{' '}
        {over ? 'Same files both times.' : real ? 'This is the real speed.' : 'This is ten times the real speed.'}{' '}
        <button
          type="button"
          className="how"
          onClick={() => {
            ran.current = true;
            // For the real speed they all fly off first. To skip, the rest comes in one go.
            if (real && !over) return run(stage.drip, OWN.full, 24);
            setReal(true);
            run(stage.drip, -1, 34, () => run(-1, OWN.full, 1));
          }}
        >
          {real && !over ? 'Skip to the end' : 'Watch it at the real speed'}
        </button>
      </p>
    </div>
  );
}
