'use client';
import { useEffect, useRef, useState } from 'react';
import { stillPlease } from '@/lib/env';
import { busy } from '@/lib/meter';
/** Dots a second, and dots from one check to the next, for a lane 190 dots tall. */
const SPEED = 92,
  GAP = 236,
  /** Which of the checks on their way is one that already passed. It is a picture, not a count. */
  AGAIN = (n: number) => n % 4 === 2;
/** What the product does, in one picture: checks go by, and the gate takes out the one that already passed. */
export function Lane() {
  const box = useRef<HTMLDivElement>(null),
    [on, set] = useState(true),
    [still, hold] = useState(false),
    gate = useRef(true),
    held = useRef(false),
    go = useRef(() => {});
  useEffect(() => {
    gate.current = on;
    held.current = still;
    go.current();
  }, [on, still]);
  useEffect(() => {
    const el = box.current!,
      all = [...el.querySelectorAll<HTMLElement>('.lane-one')],
      arm = el.querySelector<HTMLElement>('.lane-arm')!;
    let raf = 0,
      last = 0,
      t = 0,
      down = false,
      seen = false;
    /** How long each check has been waiting at the gate. */
    const wait = new Map<number, number>();
    const draw = (dt: number) => {
      const k = el.clientHeight / 190,
        w = el.clientWidth / k,
        at = w * (w < 560 ? 0.7 : 0.66) - 74,
        n = all.length;
      t += dt;
      let close = false;
      all.forEach((one, i) => {
        // The same picture comes round again as the next check in line.
        const far = t * SPEED - i * GAP + w * 0.52,
          round = Math.floor(far / (n * GAP)),
          nth = i + round * n,
          again = AGAIN(((nth % 4) + 4) % 4);
        let x = far - round * n * GAP - 90,
          y = 0,
          show = 1;
        if (one.dataset.again !== String(again)) one.dataset.again = String(again);
        if (again && gate.current && x > at - 110 && x < at + 330) {
          const late = Math.max(0, (x - at) / SPEED);
          if (late < 1.35) close = true;
          if (x >= at) {
            if (!wait.has(i)) wait.set(i, x);
            x = at;
            const out = Math.min(1, Math.max(0, (late - 0.75) / 0.6));
            y = out * out * 60;
            show = 1 - out;
          }
        } else if (again && gate.current && wait.has(i)) {
          show = 0;
          if (x < at) wait.delete(i);
        }
        one.style.transform = `translate(${(x * k).toFixed(1)}px,${(y * k).toFixed(1)}px) scale(${(1 - (1 - show) * 0.35).toFixed(3)})`;
        one.style.opacity = show.toFixed(2);
      });
      if (close !== down) {
        down = close;
        arm.toggleAttribute('data-down', down);
      }
    };
    const run = (now: number) => {
      const s = performance.now();
      draw(Math.min(0.05, (now - last) / 1000 || 0));
      last = now;
      busy(performance.now() - s);
      raf = seen && !held.current ? requestAnimationFrame(run) : 0;
    };
    draw(0);
    go.current = () => {
      if (!seen || raf || held.current) return;
      last = performance.now();
      raf = requestAnimationFrame(run);
    };
    const eye = new IntersectionObserver((e) => {
      seen = e.at(-1)!.isIntersecting && !stillPlease();
      go.current();
    });
    eye.observe(el);
    const wide = new ResizeObserver(() => draw(0));
    wide.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      eye.disconnect();
      wide.disconnect();
    };
  }, []);
  return (
    <div className="lane-box">
      <div ref={box} className="lane">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="lane-one" data-again="false" aria-hidden="true">
            <img src="/things/token-shadow.webp" alt="" className="obj-shadow" />
            <img src="/things/token.webp" alt="" className="lane-ok" />
            <img src="/things/again.webp" alt="" className="lane-again" />
          </div>
        ))}
        <button type="button" className="lane-gate" aria-pressed={on} onClick={() => set(!on)}>
          <span className="vh">The gate in this picture</span>
          <span className="lane-post obj" aria-hidden="true">
            <img className="obj-shadow" src="/things/gate-shadow.webp" alt="" />
            <img className="obj-top" src="/things/gate.webp" alt="" />
          </span>
          <span className="lane-arm" aria-hidden="true">
            <img src="/things/arm-dark.webp" alt="" />
            <img src="/things/arm.webp" alt="" />
          </span>
        </button>
      </div>
      <p className="lane-say" aria-live="polite">
        {on ? 'The gate takes out checks that already passed.' : 'No gate. Every check runs again.'}{' '}
        <button type="button" className="how" onClick={() => set(!on)}>
          {on ? 'Take it away' : 'Put it back'}
        </button>{' '}
        <button type="button" className="how" aria-pressed={still} onClick={() => hold(!still)}>
          Pause
        </button>
      </p>
    </div>
  );
}
