'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { useCallback, useEffect, useRef, useState } from 'react';
import { colorOf, type Animal, type Color } from '@/content/stickers';
import { sway } from '@/lib/sway';
import { Late } from './Late';
import { Face } from './Sticker';
const Badge = dynamic(() => import('@lab/enamel-badge/enamel-badge').then((m) => m.EnamelBadge, noLooks), {
  ssr: false,
});
/** The club's sticker as an enamel pin. It turns a little by itself, and you can turn it all the way around. The page says the same in words. */
export function Pin({ color, animal }: { color: Color; animal: Animal }) {
  const draw = useRef<SVGSVGElement>(null),
    stop = useRef(() => {}),
    [logo, set] = useState('');
  useEffect(() => {
    set(`data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(draw.current!))}`);
  }, [color, animal]);
  const ready = useCallback((canvas: HTMLCanvasElement, _: unknown, turn: (degrees: number) => void) => {
    stop.current();
    stop.current = sway(canvas, turn);
  }, []);
  useEffect(() => () => stop.current(), []);
  return (
    <>
      <svg
        ref={draw}
        width="640"
        height="640"
        viewBox="0 0 120 120"
        style={{ display: 'none' }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="60" cy="60" r="56" fill={colorOf(color).fill} />
        <g transform="translate(16.800 16.800) scale(1.080)">
          <Face animal={animal} />
        </g>
      </svg>
      <Late className="pin">
        {logo && (
          <Badge
            logo={logo}
            finish="silver"
            background="keep"
            tilt={12}
            yaw={-14}
            rim={2.4}
            depth={10}
            onReady={ready}
            style={{ width: '100%' }}
          />
        )}
      </Late>
    </>
  );
}
