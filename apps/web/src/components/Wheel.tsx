'use client';
import { useEffect, useMemo, useRef } from 'react';
import { stillPlease } from '@/lib/env';
import { giveCell, gridCell, pickedCabin, pickedCell } from '@/lib/grid';
import { busy } from '@/lib/meter';
import { click } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { restCell, spin, viewCell } from '@/ride/state';
import { cabAt, cabPath, cabsOf, WHEELS, type WheelKind } from '@/ride/wheel-shape';
let users = 0,
  raf = 0,
  nap = 0;
/** What moves each flat wheel, and which of them are in the window. */
const steps = new Map<Element, () => void>(),
  shown = new Set<Element>();
/** One clock turns every wheel: once a minute, and it stops while you point at it. */
function turn() {
  let last = performance.now(),
    notch = Math.floor(spin.a / (Math.PI / 4));
  const f = (now: number) => {
    // Lying flat, a wheel nobody can see doesn't turn.
    if (viewCell.get() !== 'ride' && !shown.size) {
      nap = window.setTimeout(() => {
        raf = requestAnimationFrame(f);
      }, 250);
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!spin.held && !stillPlease()) spin.a += (dt * spin.calm * Math.PI * 2) / 60;
    const n = Math.floor(spin.a / (Math.PI / 4));
    if (n !== notch) {
      notch = n;
      click();
    }
    if (viewCell.get() !== 'ride') {
      const t = performance.now();
      for (const e of shown) steps.get(e)?.();
      busy(performance.now() - t);
    }
    if (!restCell.get()) {
      raf = requestAnimationFrame(f);
      return;
    }
    // The ride rests, so this clock rests with it.
    const off = restCell.on(() => {
      off();
      if (users) turn();
    });
  };
  raf = requestAnimationFrame(f);
}
/** The paper bulbs round the ring, in the same places as in 3D. */
const BULBS = Array.from({ length: 32 }, (_, i) => {
  const a = ((i + 0.5) / 32) * Math.PI * 2;
  return [+Math.sin(a).toFixed(4), +(-Math.cos(a)).toFixed(4)] as const;
});
export function Wheel({ kind }: { kind: WheelKind }) {
  const { grid } = useCell(gridCell),
    p = useCell(pickedCell),
    g = useCell(giveCell),
    Q = WHEELS[kind],
    cabs = useMemo(() => cabsOf(kind, grid), [kind, grid]),
    on = kind === 'give' ? g : pickedCabin(grid, p).i,
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!,
      spokes = el.querySelectorAll<SVGLineElement>('[data-spoke]'),
      gs = el.querySelectorAll<SVGGElement>('[data-cab]'),
      bs = el.querySelectorAll<HTMLButtonElement>('.cab'),
      bulbs = el.querySelector<SVGGElement>('[data-bulbs]')!;
    const step = () => {
      bulbs.setAttribute('transform', `translate(${Q.cx} ${Q.cy}) rotate(${((spin.a * 180) / Math.PI).toFixed(2)})`);
      gs.forEach((c, i) => {
        const [x, y] = cabAt(kind, i, spin.a),
          X = Q.cx + x,
          Y = Q.cy + y;
        c.setAttribute('transform', `translate(${X.toFixed(2)} ${Y.toFixed(2)})`);
        spokes[i]!.setAttribute('x2', X.toFixed(2));
        spokes[i]!.setAttribute('y2', Y.toFixed(2));
        bs[i]!.style.left = `${((X - Q.cabW / 2) / Q.box) * 100}%`;
        bs[i]!.style.top = `${((Y - 14) / Q.h) * 100}%`;
      });
    };
    step();
    steps.set(el, step);
    const eye = new IntersectionObserver((all) => {
      for (const x of all)
        if (x.isIntersecting) {
          shown.add(el);
          step();
        } else shown.delete(el);
    });
    eye.observe(el);
    // In 3D nobody moves this flat wheel. Coming back, it takes its place at once, or you'd see it jump a moment later.
    const back = viewCell.on(() => {
      if (viewCell.get() !== 'ride') step();
    });
    if (users++ === 0) turn();
    return () => {
      eye.disconnect();
      back();
      steps.delete(el);
      shown.delete(el);
      if (--users === 0) {
        cancelAnimationFrame(raf);
        clearTimeout(nap);
      }
    };
  }, [kind, Q, cabs]);
  const pick = (i: number) => (kind === 'give' ? giveCell : pickedCell).set(i),
    key = (e: React.KeyboardEvent, i: number) => {
      const d =
        e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 7 : 0;
      if (!d) return;
      e.preventDefault();
      root.current!.querySelectorAll<HTMLButtonElement>('.cab')[(i + d) % 8]!.focus();
    };
  return (
    <div
      ref={root}
      className="wheel"
      data-stand="wheel"
      data-wheel={kind}
      data-row={1}
      data-grow="1.03"
      role="group"
      aria-label={kind === 'hours' ? 'The next 24 hours, eight cabins of three hours' : 'Eight ways to help'}
      onPointerEnter={() => {
        spin.held = true;
      }}
      onPointerLeave={() => {
        spin.held = false;
      }}
    >
      <svg viewBox={`0 0 ${Q.box} ${Q.h}`} aria-hidden="true">
        <g stroke="#F2F8FF" strokeWidth="14" strokeLinecap="round">
          <path
            d={`M${Q.cx} ${Q.cy}L${Q.cx - Q.foot} ${Q.base}M${Q.cx} ${Q.cy}L${Q.cx + Q.foot} ${Q.base}M${Q.cx - Q.foot - 50} ${Q.base}H${Q.cx + Q.foot + 50}`}
          />
        </g>
        <circle cx={Q.cx} cy={Q.cy} r={Q.ring} fill="none" stroke="#F2F8FF" strokeWidth="10" />
        <circle cx={Q.cx} cy={Q.cy} r={Q.inner} fill="none" stroke="#F2F8FF" strokeWidth="10" />
        <g data-bulbs="" transform={`translate(${Q.cx} ${Q.cy})`}>
          {BULBS.map(([x, y], i) => (
            <circle key={i} cx={x * Q.ring} cy={y * Q.ring} r="4.6" fill={i % 2 ? '#EBFF49' : '#EEFF00'} />
          ))}
        </g>
        {cabs.map((c) => (
          <line key={c.i} data-spoke="" x1={Q.cx} y1={Q.cy} x2={Q.cx} y2={Q.cy} stroke="#F2F8FF" strokeWidth="7" />
        ))}
        {cabs.map((c) => (
          <g key={c.i} data-cab={c.i}>
            <path
              d={cabPath(Q.cabW, Q.cabH)}
              fill={c.i === on && kind === 'give' ? '#EEFF00' : c.fill}
              stroke="#070B2B"
              strokeWidth={c.i === on ? 9 : c.best ? 7 : 4}
              strokeLinejoin="round"
            />
            <text textAnchor="middle" y={Q.cabH * 0.46} fontSize={Q.top} fontWeight="800" fill="#070B2B">
              {c.top}
            </text>
            <text
              textAnchor="middle"
              y={Q.cabH * 0.46 + Q.sub + 6}
              fontSize={Q.sub}
              fontWeight={c.tall ? 800 : 650}
              fill="#070B2B"
            >
              {c.sub}
            </text>
            {c.best && (
              <>
                <path d="M0 -8V-52" stroke="#F2F8FF" strokeWidth="4" />
                <path d="M2 -52L36 -42L2 -32Z" fill="#BFD300" />
              </>
            )}
          </g>
        ))}
        <circle cx={Q.cx} cy={Q.cy} r={Q.hub} fill="#EEFF00" stroke="#F2F8FF" strokeWidth="10" />
        <text x={Q.cx} y={Q.cy - 3} textAnchor="middle" fontSize="23" fontWeight="800" fill="#070B2B">
          {Q.hubText[0]}
        </text>
        <text x={Q.cx} y={Q.cy + 22} textAnchor="middle" fontSize="23" fontWeight="800" fill="#070B2B">
          {Q.hubText[1]}
        </text>
      </svg>
      {cabs.map((c) => (
        <button
          key={c.i}
          type="button"
          className="cab"
          style={{ width: `${(Q.cabW / Q.box) * 100}%`, height: `${((Q.cabH + 16) / Q.h) * 100}%` }}
          aria-pressed={c.i === on}
          aria-label={`${c.say}, button ${c.i + 1} of 8`}
          onClick={() => pick(c.i)}
          onKeyDown={(e) => key(e, c.i)}
          onFocus={(e) => {
            spin.focus[kind] = c.i;
            spin.ring = e.currentTarget.matches(':focus-visible');
            spin.held = true;
          }}
          onBlur={() => {
            spin.focus[kind] = -1;
            spin.held = false;
          }}
        />
      ))}
    </div>
  );
}
