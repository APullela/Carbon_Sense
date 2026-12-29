'use client';
import { miles, twoDigits } from '@cs/energy';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { clamp, stillPlease } from '@/lib/env';
import { tick } from '@/lib/sound';
import { gramWords } from '@/lib/ticket';
import { CROWD, homeAt, MOST, reach, STEPS } from '@/lib/town';
const far = (g: number) => {
  const m = miles(g);
  return m < 0.1 ? 'less than a tenth of a mile' : `${twoDigits(m).toLocaleString('en-US')} miles`;
};
/** A town from above, one dot for each home. You choose how many join in, and the picture moves away until they all fit. */
export function Town({ save, what, label }: { save: number; what: string; label: string }) {
  const [step, setStep] = useState(STEPS.indexOf(40)),
    n = STEPS[step]!,
    canvas = useRef<HTMLCanvasElement>(null),
    go = useRef<(n: number) => void>(() => {});
  useEffect(() => {
    const c = canvas.current!,
      g = c.getContext('2d');
    if (!g) return;
    const ink = getComputedStyle(c),
      on = ink.getPropertyValue('--on').trim(),
      off = ink.getPropertyValue('--off').trim();
    let now = 40,
      to = 40,
      frame = 0,
      last = 0,
      seen = false;
    const draw = () => {
        const w = c.width,
          h = c.height,
          k = Math.min(w, h) / 2 / (Math.max(1, reach(now)) * (1.4 - 0.26 * (Math.log(now) / Math.log(MOST)))),
          r = Math.max(0.55, k * 0.33),
          // One home alone stands in the middle.
          mid = w / 2 - (homeAt(0)[0] * k) / now;
        g.clearRect(0, 0, w, h);
        for (const lit of [false, true]) {
          g.fillStyle = lit ? on : off;
          g.beginPath();
          for (let i = lit ? 0 : Math.round(now); i < (lit ? Math.round(now) : MOST); i++) {
            const [a, b] = homeAt(i),
              x = mid + a * k,
              y = h / 2 + b * k;
            if (x < -r || y < -r || x > w + r || y > h + r) {
              // Everything after a home this far out is further still.
              if (Math.hypot(a, b) * k > Math.hypot(w, h) / 2 + r + k) break;
              continue;
            }
            // Nobody sees the corners of a dot this small, and a square draws much faster.
            if (r < 1.7) g.rect(x - r, y - r, r * 2, r * 2);
            else {
              g.moveTo(x + r, y);
              g.arc(x, y, r, 0, 7);
            }
          }
          g.fill();
        }
      },
      turn = (t: number) => {
        const dt = clamp((t - last) / 1000, 0.001, 0.05);
        last = t;
        // Equal steps outwards, whether it goes from 1 to 10 homes or from 1,000 to 10,000.
        const left = Math.log(to / now);
        now = Math.abs(left) < 0.004 || stillPlease() ? to : now * Math.exp(left * (1 - Math.exp(-dt * 5)));
        draw();
        frame = now === to || !seen ? 0 : requestAnimationFrame(turn);
      },
      start = () => {
        if (frame || !seen) return;
        last = performance.now();
        frame = requestAnimationFrame(turn);
      },
      size = new ResizeObserver(() => {
        const d = Math.min(2, devicePixelRatio || 1);
        c.width = Math.round(c.clientWidth * d);
        c.height = Math.round(c.clientHeight * d);
        draw();
      }),
      view = new IntersectionObserver(([e]) => {
        seen = !!e?.isIntersecting;
        if (now !== to) start();
      });
    go.current = (x) => {
      to = x;
      start();
    };
    size.observe(c);
    view.observe(c);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
    };
  }, []);
  useEffect(() => go.current(n), [n]);
  const saved = gramWords(save * n, save * n),
    homes = `${n.toLocaleString('en-US')} ${n === 1 ? 'home' : 'homes'}`,
    set = (i: number) => {
      setStep(i);
      tick();
    };
  return (
    <section className="stack town" id="town">
      <h2>If everyone did</h2>
      <p>The same change for the {what}, once each, on the same day. One dot is one home, and green ones join in.</p>
      <div className="town-in">
        <div className="town-say">
          <p className="town-big" aria-live="polite">
            <b className="num">{saved}</b>{' '}
            <span>
              less CO₂ with {homes}. That’s like driving {far(save * n)}.
            </span>
          </p>
          <label>
            <span className="vh">How many homes join in</span>
            <input
              className="slider"
              type="range"
              min={0}
              max={STEPS.length - 1}
              value={step}
              style={{ '--at': `${(step / (STEPS.length - 1)) * 100}%` } as CSSProperties}
              aria-valuetext={homes}
              onChange={(e) => set(e.target.valueAsNumber)}
            />
          </label>
          <div className="town-picks">
            {CROWD.map(([name, x]) => (
              <button
                key={name}
                type="button"
                className="town-pick"
                aria-pressed={x === n}
                onClick={() => set(STEPS.indexOf(x))}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <p>
        <span className="tag">{label}</span> The numbers of homes are round examples, not counts of a real place.
      </p>
    </section>
  );
}
