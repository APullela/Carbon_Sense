import type { ReactNode } from 'react';
/** A sentence that lies flat on the road, between two things that stand. In 3D it's made of atoms (ride/atoms.ts). */
export function Lay({ children, at = 'after' }: { children: ReactNode; at?: 'after' | 'mid' | 'beside' }) {
  return (
    <p className="lay" data-lay={at}>
      <span>{children}</span>
    </p>
  );
}
