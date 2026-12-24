'use client';
import { useEffect, useRef } from 'react';
import { busy, joulesCell, leverCell, LONGEST, meter, pull, read, TURN } from '@/lib/meter';
import { useCell } from '@/lib/use';
import { Magnet } from './Magnet';
import { Cite } from './Studies';
/** An electric meter like the one outside a house. It counts the work this page gives your computer. */
export function Gauge() {
  const box = useRef<HTMLDivElement>(null),
    disc = useRef<HTMLSpanElement>(null),
    lever = useCell(leverCell),
    j = useCell(joulesCell);
  useEffect(() => {
    let raf = 0,
      wait = 0,
      seen = false;
    const next = () => {
      cancelAnimationFrame(raf);
      clearTimeout(wait);
      // Only the lever makes it turn fast enough to need every picture.
      if (leverCell.get() === 'on' && seen) raf = requestAnimationFrame(step);
      else wait = window.setTimeout(step, seen ? 200 : 900);
    };
    const step = () => {
      next();
      const t = performance.now();
      read();
      if (disc.current) disc.current.style.transform = `rotate(${((meter.j / TURN) * 360).toFixed(1)}deg)`;
      busy(performance.now() - t);
    };
    next();
    const off = leverCell.on(next),
      eye = new IntersectionObserver((e) => {
        seen = e.at(-1)!.isIntersecting;
        next();
      });
    eye.observe(box.current!);
    return () => {
      off();
      eye.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(wait);
    };
  }, []);
  const on = lever === 'on';
  return (
    <div ref={box} className="gauge">
      <div className="gauge-in">
        <span className="gauge-arm" data-on={on || undefined} aria-hidden="true">
          <img src="/things/lever-dark.webp" alt="" />
          <img src="/things/lever.webp" alt="" />
        </span>
        <img className="gauge-body obj-shadow" src="/things/meter-shadow.webp" alt="" />
        <img className="gauge-body" src="/things/meter.webp" alt="" />
        <span ref={disc} className="gauge-disc" aria-hidden="true">
          <img src="/things/disc.webp" alt="" />
        </span>
        <span className="gauge-count num">
          {String(Math.min(99999, j)).padStart(5, '0')}
          <span className="vh"> joules</span>
          <i aria-hidden="true">J</i>
        </span>
        <button
          type="button"
          className="gauge-lever"
          aria-pressed={on}
          aria-label={`Lever: run a wasteful loop for up to ${LONGEST} seconds`}
          onClick={() => pull()}
        />
      </div>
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
          ? 'A loop is asking “ready yet?” as fast as your computer can. Watch the gray wheel.'
          : lever === 'done'
            ? `That loop asked ${meter.checks.toLocaleString('en-US')} times. The fixed one asks once.`
            : 'This meter counts the work this page gives your computer. Pull the lever to waste some on purpose.'}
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
        // On a phone the meter can be off the screen, so go and look at it.
        if (!on && innerWidth < 940) document.querySelector('.gauge')?.scrollIntoView({ block: 'center' });
      }}
      pressed={on}
    >
      {on ? 'Let it rest' : 'Pull the lever'}
    </Magnet>
  );
}
