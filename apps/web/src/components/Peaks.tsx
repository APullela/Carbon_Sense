'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { usePathname } from 'next/navigation';
import { restCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Late } from './Late';
const Terrain = dynamic(
  () => import('@lab/topographic-terrain/topographic-terrain').then((m) => m.TopographicTerrain, noLooks),
  {
    ssr: false,
  },
);
/** Dark hills in steps at the very end of a page, like the land beside the road. They show no data. */
export function Peaks() {
  const still = useCell(restCell),
    path = usePathname();
  // The first page ends with its road.
  if (path === '/') return null;
  return (
    <div className="peaks" aria-hidden="true">
      <Late className="peaks-in">
        <Terrain
          preset="slate"
          backgroundColor="#12181b"
          surfaceColor="#12181b"
          shadowColor="#3a4e58"
          scale={620}
          speed={0.9}
          grain={0.12}
          paused={still}
        />
      </Late>
    </div>
  );
}
