'use client';
import study from '@data/repeats.json';
import { useEffect, useRef, useState } from 'react';
import { GATE } from '@/content/gate';
import { clamp } from '@/lib/env';
import { under } from '@/lib/lights/road';
import { boxIn } from '@/lib/lights/shapes';
import { stage } from '@/lib/lights/stage';
import { low, tick } from '@/lib/sound';
import { CopyButton } from '../Copy';
const START = 0.06,
  n = (x: number) => x.toLocaleString('en-US');
/** Pull the line of light across. Every repeat it passes goes out, and the counter runs down. */
export function Gate({ title }: { title?: string }) {
  const [at, set] = useState(START),
    box = useRef<HTMLDivElement>(null),
    drag = useRef(false),
    ends = useRef(false);
  const go = (v: number) => {
    const x = clamp(v, START, 0.97);
    stage.gate = x > 0.965 ? 1.02 : x;
    set(x);
    if (x > 0.965 !== ends.current) {
      ends.current = !ends.current;
      if (ends.current) low();
    }
  };
  useEffect(() => {
    stage.gate = START;
  }, []);
  const to = (e: React.PointerEvent) => {
      const lane = box.current!.querySelector<HTMLElement>('.gate-lane')!,
        r = stage.road?.road;
      if (r && lane.offsetWidth) {
        // On the road, the place under the finger isn't where the window says.
        const [x] = under(r, e.clientX - r.vw / 2, r.vh - e.clientY),
          [left, , right] = boxIn(lane, lane.closest('.scene')!);
        return go((r.vw / 2 + x - left) / (right - left));
      }
      const q = box.current!.getBoundingClientRect();
      go((e.clientX - q.left) / q.width);
    },
    share = clamp((at - START) / (0.965 - START)),
    left = Math.round(study.repeats * (1 - share)),
    out = left === 0;
  return (
    <div ref={box} className="gate" data-out={out || undefined}>
      <div className="gate-words">
        <h2 data-calm="">{title ?? 'Stop them with three lines.'}</h2>
        <p data-calm="">
          {out
            ? 'Done. Every check that was needed still runs.'
            : `${title ? 'Three lines in your check stop repeats. ' : ''}Drag the gate. Each orange repeat it passes never has to run.`}
        </p>
      </div>
      <div className="gate-lane board">
        <div
          className="gate-line"
          data-live=""
          role="slider"
          tabIndex={0}
          aria-label="The gate"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share * 100)}
          aria-valuetext={`${n(left)} repeats left`}
          style={{ left: `${at * 100}%`, '--at': `calc(${at * 100} * var(--pw))` } as React.CSSProperties}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = true;
            tick();
            stage.mouse.on = 0;
          }}
          onPointerMove={(e) => {
            e.stopPropagation();
            stage.mouse.on = 0;
            if (drag.current) to(e);
          }}
          onPointerUp={() => (drag.current = false)}
          onPointerCancel={() => (drag.current = false)}
          onKeyDown={(e) => {
            const d = {
              ArrowRight: 0.05,
              ArrowUp: 0.05,
              ArrowLeft: -0.05,
              ArrowDown: -0.05,
              PageUp: 0.2,
              PageDown: -0.2,
            }[e.key];
            if (!d && e.key !== 'Home' && e.key !== 'End') return;
            e.preventDefault();
            go(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : at + d!);
          }}
        >
          <i aria-hidden="true" />
          <span aria-hidden="true">
            <svg viewBox="0 0 34 20" width="34" height="20" fill="none" stroke="currentColor" strokeWidth="3.4">
              <path d="M11 2 3 10l8 8M23 2l8 8-8 8" />
            </svg>
          </span>
        </div>
      </div>
      <p className="gate-count" data-see="" aria-hidden="true" data-calm="4">
        <b className="num">{n(left)}</b> {left === 1 ? 'repeat' : 'repeats'} left
      </p>
      <div className="gate-code">
        <pre translate="no" aria-label="What you add to a check">
          {GATE.split('\n')
            .slice(1, 4)
            .map((l) => `${l}\n`)}
        </pre>
        <CopyButton text={GATE} />
      </div>
    </div>
  );
}
