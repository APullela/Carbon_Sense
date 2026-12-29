'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { restCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Late } from './Late';
const Water = dynamic(() => import('@lab/fluid-ripples/fluid-ripples').then((m) => m.FluidRipples, noLooks), {
  ssr: false,
});
/** Dark water in the empty box of the privacy page. It moves where the mouse is, and a moment later nothing of that is left. */
export function Ripples() {
  const still = useCell(restCell);
  return (
    <Late className="ripples">
      <Water
        theme="dark"
        backgroundColor="#0d1418"
        blueColor="#4a6470"
        lavenderColor="#1b2a31"
        highlightColor="#ff6b2b"
        centerX={0.5}
        speed={0.16}
        height="100%"
        borderRadius={14}
        paused={still}
      />
    </Late>
  );
}
