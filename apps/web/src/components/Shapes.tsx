'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { restCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { Late } from './Late';
const Physics = dynamic(() => import('@lab/shape-physics/shape-physics').then((m) => m.ShapePhysics, noLooks), {
  ssr: false,
});
/** Something to play with where there is nothing to see: balls that fall, pile up, and can be thrown. */
export function Shapes({ count = 46, ground = '#0d1418' }: { count?: number; ground?: string }) {
  const still = useCell(restCell);
  return (
    <Late className="shapes">
      <Physics
        shape="circle"
        count={count}
        size={44}
        sizeVariation={0.35}
        faceColor="#12181b"
        colors={['#ff6b2b', '#b7c5cb', '#5f7681', '#dbe3e6', '#f3f5f5']}
        background={ground}
        height="100%"
        paused={still}
        aria-label="Balls that fall and pile up. Drag one, or press an empty place to add another."
      />
    </Late>
  );
}
