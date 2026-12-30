'use client';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { noLooks } from '@/lib/gone';
import { sway } from '@/lib/sway';
import { Late } from './Late';
const Enamel = dynamic(() => import('@lab/enamel-badge/enamel-badge').then((m) => m.EnamelBadge, noLooks), {
  ssr: false,
});
/** The logo as an enamel badge, and the name beside it. The badge turns a little, and you can turn it yourself. Without its moving piece, or with less motion, a picture of the same badge stays. */
export function Wordmark() {
  const path = usePathname(),
    stop = useRef(() => {}),
    [live, setLive] = useState(false);
  const ready = useCallback((canvas: HTMLCanvasElement, _: unknown, turn: (degrees: number) => void) => {
    stop.current();
    stop.current = sway(canvas, turn);
    setLive(true);
  }, []);
  useEffect(() => () => stop.current(), []);
  // The first page already ends with the name, written in lights.
  if (path === '/') return null;
  return (
    <div className="wordmark">
      <div className="wordmark-in" translate="no">
        <span className="badge" data-live={live || undefined}>
          <img src="/logo-badge-big.webp" alt="" width={560} height={560} loading="lazy" />
          <Late className="badge-live">
            <Enamel logo="/logo.svg" rim={3} pinBack={false} onReady={ready} style={{ width: '100%' }} />
          </Late>
        </span>
        CarbonSense
      </div>
    </div>
  );
}
