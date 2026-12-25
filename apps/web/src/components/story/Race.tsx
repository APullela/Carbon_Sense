'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { OWN } from '@/content/gate';
import { stillPlease } from '@/lib/env';
import { stage } from '@/lib/lights/stage';
import { Pile } from '../Pile';
import { Said } from '../Said';
/** Our own check on GitHub, with and without the gate, at the speed it really ran. */
export function Race() {
  const [t, set] = useState(-1),
    raf = useRef(0),
    box = useRef<HTMLDivElement>(null);
  /** Moves the clock from `from` to `to`, `speed` times as fast as real time. Each light lands when its moment comes. */
  const run = (from: number, to: number, speed: number, then?: () => void) => {
    cancelAnimationFrame(raf.current);
    const t0 = performance.now(),
      way = Math.sign(to - from),
      step = (n: number) => {
        const s = from + (way * Math.max(0, n - t0) * speed) / 1000,
          over = way * (s - to) >= 0;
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
    stage.drip = -1;
    const see = new IntersectionObserver(
      (e) => {
        if (!e.at(-1)!.isIntersecting) return;
        see.disconnect();
        run(-2, OWN.full, 1);
      },
      { threshold: 0.6 },
    );
    see.observe(box.current!);
    return () => {
      see.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, []);
  const s = Math.max(0, t),
    over = t >= OWN.full,
    bar = (name: string, secs: number, tone: string, url: string) => (
      <li data-tone={tone}>
        <span className="race-name" data-calm="8">
          {name} <a href={url}>See the run</a>
        </span>
        <b className="num" data-calm="6">
          {Math.floor(Math.min(s, secs))} <small>seconds</small>
        </b>
        <span className="race-bar" style={{ '--long': secs / OWN.full } as CSSProperties}>
          <Pile
            n={secs * 10}
            hot={tone === 'heat' ? (secs - OWN.skipped) * 10 : 0}
            mint={tone === 'mint' ? secs * 10 : 0}
            rows={5}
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
        Each light is a tenth of a second. {over ? 'Same files both times.' : 'This is the real speed.'}{' '}
        <button
          type="button"
          className="how"
          onClick={() => {
            // Again: they all fly off first. Skip: the rest comes in one go.
            if (over) run(OWN.full, -1, 34, () => run(-1, OWN.full, 1));
            else run(stage.drip, OWN.full, 24);
          }}
        >
          {over ? 'Watch it again' : 'Skip to the end'}
        </button>
      </p>
    </div>
  );
}
