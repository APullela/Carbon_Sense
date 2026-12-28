import type { ReactNode } from 'react';
import { Foot } from './Foot';
import { Fresh } from './Fresh';
import { Veil } from './Veil';
/** The dark top of a page. Its lights always show something real from that page. */
export function Sky({ name, children }: { name: string; children: ReactNode }) {
  return (
    <header className={`sky sky-${name}`} data-lights="" data-sky="dark">
      {children}
      <Veil />
    </header>
  );
}
/** Every page: its own dark top, and then plain paper. */
export function Page({ sky, children }: { sky?: ReactNode; children: ReactNode }) {
  return (
    <>
      <Fresh />
      <main id="main">
        {sky}
        <div className="sheetpage">
          {children}
          <Veil />
        </div>
      </main>
      <Foot />
    </>
  );
}
