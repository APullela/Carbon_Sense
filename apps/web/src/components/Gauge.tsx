'use client';
import { useEffect, useRef } from 'react';
import { busy, joulesCell, leverCell, LONGEST, meter, pull, read, TURN } from '@/lib/meter';
import { useCell } from '@/lib/use';
import { hands, LEVER_FLAT, METER as M } from '@/ride/meter-shape';
import { rideDo, stopCell, viewCell } from '@/ride/state';
import { Magnet } from './Magnet';
import { Cite } from './Studies';
const Y = (v: number) => M.h - v,
  X = M.w / 2,
  INK = '#0B1B33',
  NAVY = '#132C4B',
  BRASS = '#FFA37A';
/** The flat drawing of the electric meter, for the flat view. In 3D it's still here, unseen, so the lever works with the keyboard. */
export function Gauge() {
  const box = useRef<HTMLDivElement>(null),
    lever = useCell(leverCell),
    j = useCell(joulesCell);
  useEffect(() => {
    const el = box.current!,
      needles = [...el.querySelectorAll<SVGElement>('[data-hand]')],
      mark = el.querySelector<SVGRectElement>('[data-mark]')!;
    let raf = 0;
    // On the ride the 3D meter reads the numbers. Lying flat, this one does.
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (viewCell.get() === 'ride') return;
      const t = performance.now();
      read(now);
      hands(meter.j).forEach((h, i) => needles[i]!.setAttribute('transform', `rotate(${(h * 360).toFixed(1)})`));
      const a = ((meter.j / TURN) % 1) * Math.PI * 2 + 0.19;
      mark.setAttribute('x', (M.w / 2 + Math.sin(a) * (M.disc.r - 10) - 9).toFixed(1));
      mark.style.opacity = Math.cos(a) > 0 ? '1' : '0';
      busy(performance.now() - t);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  const on = lever === 'on';
  return (
    <div ref={box} className="gauge" data-stand="meter" data-row="1" data-grow="1.14">
      <svg viewBox={`0 0 ${M.w} ${M.h}`} aria-hidden="true">
        <defs>
          {[
            ['#08101C', '#1C3B62'],
            ['#1F3F67', '#2C62A8'],
          ].map(([a, b], i) => (
            <linearGradient key={a} id={`gauge-${i}`} x2="0" y2="1">
              <stop stopColor={a} />
              <stop offset=".5" stopColor={b} />
              <stop offset="1" stopColor={a} />
            </linearGradient>
          ))}
        </defs>
        <rect x={X - 15} y={Y(M.head.y + M.head.r + 34)} width="30" height="40" fill="#A3B6D0" />
        <circle cx={X} cy={Y(M.head.y)} r={M.head.r - 14} fill="#F6FAFF" />
        <circle cx={X} cy={Y(M.head.y)} r="158" fill="none" stroke={INK} strokeWidth="2" />
        <circle cx={X} cy={Y(M.head.y)} r={M.head.r - 4} fill="none" stroke={BRASS} strokeWidth="26" />
        <g textAnchor="middle" fill={INK} fontFamily="var(--font-body)">
          <text x={X} y={Y(M.head.y) - 124} fontSize="21" fontFamily="var(--font-word)">
            CarbonSense
          </text>
          <text x={X} y={Y(M.head.y) + 8} fontSize="19" fontWeight="800">
            joules
          </text>
          <text x={X} y={Y(M.head.y) + 28} fontSize="14.5" fontWeight="650">
            One turn of the wheel is {TURN}
          </text>
          {['1,000s', '100s', '10s', '1s'].map((name, i) => (
            <g key={name} transform={`translate(${X + (i - 1.5) * M.dials.gap} ${Y(M.dials.y)})`}>
              <circle r={M.dials.r} fill="none" stroke={INK} strokeWidth="2.2" />
              {Array.from({ length: 10 }, (_, n) => {
                const a = n * 36 * (i % 2 ? 1 : -1),
                  t = (a * Math.PI) / 180,
                  r = M.dials.r - 11;
                return (
                  <g key={n}>
                    <path d={`M0 ${-M.dials.r}v5`} stroke={INK} strokeWidth="2.2" transform={`rotate(${a})`} />
                    <text
                      x={(Math.sin(t) * r).toFixed(2)}
                      y={(3.4 - Math.cos(t) * r).toFixed(2)}
                      fontSize="10"
                      fontWeight="700"
                    >
                      {n}
                    </text>
                  </g>
                );
              })}
              <text y={M.dials.r + 15} fontSize="12.5" fontWeight="750">
                {name}
              </text>
              <path data-hand="" d={`M0 3V${11 - M.dials.r}`} stroke="#2C62A8" strokeWidth="3.6" />
              <circle r="5" fill={BRASS} />
            </g>
          ))}
        </g>
        <rect x={X - 134} y={Y(M.disc.y) - 20} width="268" height="40" rx="8" fill={INK} />
        <rect x={X - M.disc.r} y={Y(M.disc.y) - 3.5} width={M.disc.r * 2} height="7" fill="#D9E4F2" />
        <path
          d={Array.from({ length: 49 }, (_, i) => {
            const x = Math.sin(((i - 24) / 50) * Math.PI) * M.disc.r;
            return `M${(X + x).toFixed(1)} ${Y(M.disc.y) - 3.5}v${(i + 1) % 5 ? 3.5 : 7}`;
          }).join('')}
          stroke="#365275"
          strokeWidth="1.2"
        />
        <rect data-mark="" x={X - 9} y={Y(M.disc.y) - 3.5} width="18" height="7" fill="#2C62A8" />
        <rect x={X - 4} y={Y(M.disc.y) - 29} width="8" height="58" fill={BRASS} />
        {[-131, 131].map((x) => (
          <rect key={x} x={X + x - 13} y={Y(M.disc.y) - 17} width="26" height="34" rx="4" fill={NAVY} />
        ))}
        <rect
          x={X - M.body.w / 2}
          y={Y(M.body.y + M.body.h)}
          width={M.body.w}
          height={M.body.h}
          rx="18"
          fill="#2C62A8"
        />
        <rect x={X - 128} y={Y(164)} width="256" height="122" rx="4" fill="#F4F8FE" />
        {[-114, 114].map((x) =>
          [58, 158].map((y) => <circle key={`${x} ${y}`} cx={X + x} cy={Y(y)} r="5" fill={BRASS} />),
        )}
        <rect x={X - M.foot.w / 2 + 13} y={Y(M.foot.h + 6.5)} width={M.foot.w - 26} height="9" rx="4" fill={BRASS} />
        <rect x={X - M.foot.w / 2} y={Y(M.foot.h)} width={M.foot.w} height={M.foot.h} rx="9" fill={NAVY} />
        <rect
          x={X - M.count.w / 2 - 9}
          y={Y(M.count.y) - M.count.h / 2 - 9}
          width={M.count.w + 18}
          height={M.count.h + 18}
          rx="5"
          fill={BRASS}
        />
        <rect
          x={X - M.count.w / 2}
          y={Y(M.count.y) - M.count.h / 2}
          width={M.count.w}
          height={M.count.h}
          fill="#0A131F"
        />
        <g textAnchor="middle" fontSize="38" fill="#F6FAFF" fontFamily="var(--font-word)">
          {[...String(Math.min(999999, j)).padStart(6, '0')].map((c, i) => {
            const w = M.count.w / 6,
              x = X - M.count.w / 2 + i * w;
            return (
              <g key={i}>
                <rect
                  x={x + 2}
                  y={Y(M.count.y) - M.count.h / 2 + 3}
                  width={w - 4}
                  height={M.count.h - 6}
                  fill={`url(#gauge-${i > 4 ? 1 : 0})`}
                />
                <text x={x + w / 2} y={Y(M.count.y) + 14}>
                  {c}
                </text>
              </g>
            );
          })}
        </g>
        <g textAnchor="middle" fill={INK} fontFamily="var(--font-body)">
          <text x={X} y={Y(122)} fontSize="19" fontWeight="800">
            Used by this page
          </text>
          <text x={X} y={Y(102)} fontSize="15" fontWeight="650">
            since you opened it
          </text>
          <rect x={X - 42} y={Y(88)} width="84" height="25" fill="none" stroke={INK} strokeWidth="2" />
          <text x={X} y={Y(70)} fontSize="15" fontWeight="700">
            Estimate
          </text>
        </g>
        <g transform={`translate(${X + M.lever.x} ${Y(M.lever.y)})`}>
          <rect x="-13" y="-74" width="18" height="148" rx="7" fill={NAVY} />
          <rect x="5" y="-23" width="13" height="46" fill={BRASS} />
          <g transform="translate(18 0)">
            <g className="gauge-arm" style={{ rotate: `${LEVER_FLAT(on ? 1 : 0)}deg` }}>
              <path d={`M-8.5 0L-6.5 ${-M.lever.long}H6.5L8.5 0z`} fill="#C9D8EA" />
              <circle cy={-M.lever.long} r={M.lever.ball} fill={on ? '#EE6F2B' : '#FF5C1A'} />
            </g>
          </g>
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
/** A phone gets the short one, so the meter itself fits on the first screen. */
const IDLE = (
  <>
    <span className="wideonly">
      The meter counts the work this page gives your computer. Pull its lever to waste some on purpose.
    </span>
    <span className="phoneonly">This page has used</span>
  </>
);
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
            : IDLE}
      </span>{' '}
      <span className="num">{j.toLocaleString('en-US')} J so far</span> <span className="tag">Estimate</span> <Cite />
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
