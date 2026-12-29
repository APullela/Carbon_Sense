'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { usePathname } from 'next/navigation';
import { restCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Late } from './Late';
const Glass = dynamic(() => import('@lab/refracted-text/refracted-text').then((m) => m.RefractedText, noLooks), {
  ssr: false,
});
/** The name in glass, with orange and white light going through it. It bends where the mouse is. */
export function Wordmark() {
  const still = useCell(restCell),
    path = usePathname();
  // The first page already ends with the name, written in lights.
  if (path === '/') return null;
  return (
    <Late className="wordmark" still={<span className="wordmark-still">CarbonSense</span>}>
      <Glass
        text="CarbonSense"
        aria-label="CarbonSense"
        fontSize="7.2cqw"
        fontFamily="'Special Gothic Expanded One', sans-serif"
        fontWeight={400}
        extraBold={0}
        topColor="#33444c"
        bottomColor="#12181b"
        beamColor="#ffd9c7"
        spectrumWarmColor="#ff6b2b"
        spectrumMiddleColor="#ff8f5c"
        spectrumCoolColor="#dbe3e6"
        paused={still}
      />
    </Late>
  );
}
