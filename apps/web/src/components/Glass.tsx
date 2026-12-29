'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { noLooks } from '@/lib/gone';
import { tick } from '@/lib/sound';
import { FractalGlass as Soft } from '@/spare/fractal-glass/fractal-glass';
import { Late } from './Late';
const Ribbed = dynamic(() => import('@lab/fractal-glass/fractal-glass').then((m) => m.FractalGlass, noLooks), {
  ssr: false,
});
const WIDE = 39,
  HIGH = 14,
  GAP = 40,
  ALL = WIDE * HIGH,
  /** 1,076 of 14,303 checks were repeats. That is 1 in 13. */
  HOT = ALL / 13;
/** Which dots are orange. They are spread by a fixed rule and stand for no real check. */
const hot = Array.from({ length: ALL }, (_, i) => [Math.imul(i + 11, 2654435761) >>> 7, i] as const)
  .map(([n, i]) => [Math.imul(n ^ (n >>> 9), 1597334677) >>> 0, i] as const)
  .sort((a, b) => a[0] - b[0])
  .slice(0, HOT)
  .map(([, i]) => i);
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE * GAP}" height="${HIGH * GAP}"><pattern id="p" width="${GAP}" height="${GAP}" patternUnits="userSpaceOnUse"><circle cx="${GAP / 2}" cy="${GAP / 2}" r="13" fill="#7f9098"/></pattern><rect width="100%" height="100%" fill="#12181b"/><rect width="100%" height="100%" fill="url(#p)"/><g fill="#ff6b2b">${hot
    .map((i) => `<circle cx="${((i % WIDE) + 0.5) * GAP}" cy="${(Math.floor(i / WIDE) + 0.5) * GAP}" r="13.5"/>`)
    .join('')}</g></svg>`,
)}`;
/** What the site is about, as something to try: behind ribbed glass all checks look alike. The mouse clears it, and a button takes it away. */
export function Glass() {
  const [on, setOn] = useState(true);
  return (
    <section id="glass" className="glass" aria-labelledby="glass-h">
      <div className="glass-words">
        <h2 id="glass-h">Can you count the repeats?</h2>
        <p>
          About 1 dot in 13 is orange, the share of repeats we found. Behind the glass nobody can count them. From
          outside, a project looks the same way.
        </p>
        <button
          type="button"
          className="how"
          onClick={() => {
            setOn(!on);
            tick();
          }}
        >
          {on ? 'Take the glass away' : 'Put it back'}
        </button>
      </div>
      <div className="glass-look" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PICTURE} alt="" />
        <div className="glass-pane" data-off={!on || undefined}>
          <Late className="glass-late" still={<Soft src={PICTURE} alt="" />}>
            <Ribbed
              src={PICTURE}
              alt=""
              height="100%"
              coverage={1}
              stripes={34}
              distortion={30}
              blur={5}
              tabIndex={-1}
            />
          </Late>
        </div>
      </div>
    </section>
  );
}
