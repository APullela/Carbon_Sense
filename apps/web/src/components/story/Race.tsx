'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { OWN } from '@/content/gate';
import { stopCell } from '@/lib/page';
import { stage } from '@/lib/lights/stage';
import { Pile } from '../Pile';
/** Our own check on GitHub, with and without the gate. A button plays it at the speed it really ran. */
export function Race() {
  const [t, set] = useState(OWN.full),
    [real, setReal] = useState(false),
    raf = useRef(0);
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
        else {
          raf.current = 0;
          then?.();
        }
      };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => {
    // You see how it ended. The bars fill second by second as you scroll there, and empty again when you scroll back.
    stage.drip = OWN.full;
    // Whoever leaves in the middle sees the end, and no lights hanging in the air.
    const quiet = stopCell.on(() => {
      if (stopCell.get() === 'proof' || !raf.current) return;
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      stage.drip = OWN.full;
      set(OWN.full);
    });
    return () => {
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
    <div className="race">
      <h2 data-calm="">Proof.</h2>
      <p className="race-say" data-calm="">
        <b>
          We tried it on ourselves. {OWN.full} seconds became {OWN.skipped}.
        </b>
      </p>
      <ul className="board">
        {bar('Without the gate', OWN.full, 'heat', OWN.first)}
        {bar('With the gate', OWN.skipped, 'mint', OWN.second)}
      </ul>
      <p data-calm="">
        Each column is one second. {over ? 'Same files both times.' : 'This is the real speed.'}{' '}
        <button
          type="button"
          className="how"
          onClick={() => {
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
