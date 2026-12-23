'use client';
import { useEffect, useRef } from 'react';
import { busy, joulesCell, leverCell, LONGEST, meter, pull, read, TURN } from '@/lib/meter';
import { useCell } from '@/lib/use';
import { hands, METER as M } from '@/ride/meter-shape';
import { rideDo, stopCell, viewCell } from '@/ride/state';
import { Magnet } from './Magnet';
const Y = (v: number) => M.h - v,
  INK = '#0E1B36';
/** The flat drawing of the electric meter, for the flat view. In 3D it's still here, unseen, so the lever works with the keyboard. */
export function Gauge() {
  const box = useRef<HTMLDivElement>(null),
    lever = useCell(leverCell),
    j = useCell(joulesCell);
  useEffect(() => {
    const el = box.current!,
      needles = [...el.querySelectorAll<SVGLineElement>('[data-hand]')],
      mark = el.querySelector<SVGRectElement>('[data-mark]')!;
    let raf = 0;
    // On the ride the 3D meter reads the numbers. Lying flat, this one does.
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (viewCell.get() === 'ride') return;
      const t = performance.now();
      read(now);
      hands(meter.j).forEach((h, i) => needles[i]!.setAttribute('transform', `rotate(${(h * 360).toFixed(1)})`));
      const a = ((meter.j / TURN) % 1) * Math.PI * 2;
      mark.setAttribute('x', (M.w / 2 + Math.sin(a) * (M.disc.r - 10) - 9).toFixed(1));
      mark.style.opacity = Math.cos(a) > -0.1 ? '1' : '0';
      busy(performance.now() - t);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  const on = lever === 'on';
  return (
    <div ref={box} className="gauge" data-stand="meter" data-row="1" data-grow="1.14">
      <svg viewBox={`0 0 ${M.w} ${M.h}`} aria-hidden="true">
        <rect x={(M.w - M.foot.w) / 2} y={Y(M.foot.h)} width={M.foot.w} height={M.foot.h} rx="9" fill="#1B2A4A" />
        <rect
          x={(M.w - M.body.w) / 2}
          y={Y(M.body.y + M.body.h)}
          width={M.body.w}
          height={M.body.h}
          rx="18"
          fill="#C8402A"
        />
        <circle cx={M.w / 2} cy={Y(M.head.y)} r={M.head.r + 8} fill="#E8B45A" />
        <circle cx={M.w / 2} cy={Y(M.head.y)} r={M.head.r - 16} fill="#FFF6E4" />
        {[-1.5, -0.5, 0.5, 1.5].map((k) => (
          <g key={k} transform={`translate(${M.w / 2 + k * M.dials.gap} ${Y(M.dials.y)})`}>
            <circle r={M.dials.r} fill="none" stroke={INK} strokeWidth="2.5" />
            <line data-hand="" y2={-(M.dials.r - 8)} stroke="#C8402A" strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
        <rect x={M.w / 2 - 134} y={Y(M.disc.y) - 20} width="268" height="40" rx="8" fill={INK} />
        <rect x={M.w / 2 - M.disc.r} y={Y(M.disc.y) - 6} width={M.disc.r * 2} height="12" fill="#DDE4EA" />
        <rect data-mark="" x={M.w / 2 - 9} y={Y(M.disc.y) - 6} width="18" height="12" fill="#C8402A" />
        <g textAnchor="middle" fill={INK} fontFamily="var(--font-body)">
          <text x={M.w / 2} y={Y(M.head.y) + 8} fontSize="19" fontWeight="800">
            joules
          </text>
          <text x={M.w / 2} y={Y(M.head.y) + 29} fontSize="15" fontWeight="650">
            One turn of the wheel is {TURN}
          </text>
        </g>
        <rect
          x={(M.w - M.count.w) / 2 - 8}
          y={Y(M.count.y) - M.count.h / 2 - 8}
          width={M.count.w + 16}
          height={M.count.h + 16}
          rx="6"
          fill="#FFF3DC"
        />
        <rect
          x={(M.w - M.count.w) / 2}
          y={Y(M.count.y) - M.count.h / 2}
          width={M.count.w}
          height={M.count.h}
          fill="#0B1222"
        />
        <g textAnchor="middle" fontSize="42" fill="#FFF6E4" fontFamily="var(--font-word)">
          {[...String(Math.min(999999, j)).padStart(6, '0')].map((c, i) => (
            <text key={i} x={(M.w - M.count.w) / 2 + ((i + 0.5) * M.count.w) / 6} y={Y(M.count.y) + 15}>
              {c}
            </text>
          ))}
        </g>
        <g textAnchor="middle" fill="#FFF3DC" fontFamily="var(--font-body)">
          <text x={M.w / 2} y={Y(112)} fontSize="19" fontWeight="800">
            Used by this page
          </text>
          <text x={M.w / 2} y={Y(86)} fontSize="16" fontWeight="650">
            Estimate
          </text>
        </g>
        <g
          transform={`translate(${M.w / 2 + M.lever.x + 14} ${Y(M.lever.y)}) rotate(${on ? 18 : 150})`}
          className="gauge-arm"
        >
          <rect x="-6" y={-M.lever.long} width="12" height={M.lever.long} fill="#C6D0D8" />
          <circle cy={-M.lever.long} r={M.lever.ball} fill={on ? '#FF5A2A' : '#FFC24A'} />
        </g>
      </svg>
      <button
        type="button"
        className="gauge-lever"
        aria-pressed={on}
        aria-label={`Lever: run a wasteful loop for up to ${LONGEST} seconds`}
        onClick={() => pull()}
      />
    </div>
  );
}
/** What the lever just did, in words. */
export function LeverLine() {
  const lever = useCell(leverCell),
    j = useCell(joulesCell);
  return (
    <p className="leverline">
      <span aria-live="polite">
        {lever === 'on'
          ? 'A loop is asking “ready yet?” as fast as your computer can. Watch the silver wheel.'
          : lever === 'done'
            ? `That loop asked ${meter.checks.toLocaleString('en-US')} times. The fixed one asks once.`
            : 'The meter counts the work this page gives your computer. Pull its lever to waste some on purpose.'}
      </span>{' '}
      <span className="num">{j.toLocaleString('en-US')} J so far</span> <span className="tag">Estimate</span>
    </p>
  );
}
export function LeverButton() {
  const on = useCell(leverCell) === 'on';
  return (
    <Magnet
      kind="line"
      onClick={() => {
        pull();
        // On a phone the meter stands a little further on, so go and look at it.
        const el = document.querySelector('[data-stand="meter"]');
        if (el && !on && innerWidth < 900 && !rideDo.see?.(el)) el.scrollIntoView({ block: 'center' });
      }}
      pressed={on}
    >
      {on ? 'Let it rest' : 'Pull the lever'}
    </Magnet>
  );
}
/** Once the big meter is behind you, a small one stays on the screen. */
export function SmallMeter() {
  const j = useCell(joulesCell),
    stop = useCell(stopCell),
    view = useCell(viewCell);
  if (stop === 'start' || view === 'wait') return null;
  return (
    <button
      type="button"
      data-flat=""
      className="smallmeter"
      onClick={() => (rideDo.go ? rideDo.go('start') : document.getElementById('start')?.scrollIntoView())}
    >
      <span className="num">This page: {j.toLocaleString('en-US')} J</span> <span className="tag">Estimate</span>
    </button>
  );
}
