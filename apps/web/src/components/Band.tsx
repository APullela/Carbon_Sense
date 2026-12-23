import type { CSSProperties, ReactNode } from 'react';
import { Fresh } from './Fresh';
import { Foot } from './Foot';
import { Track } from './Track';
/** App pages are flat and quiet: one color, one big word, then white paper. */
export function Page({
  word,
  color,
  lead,
  year = 1979,
  children,
  top,
}: {
  word: string;
  color: string;
  lead?: ReactNode;
  year?: number;
  children: ReactNode;
  top?: ReactNode;
}) {
  return (
    <>
      <Fresh />
      <header
        className="band"
        style={{ '--c': color, ...(color.includes('pink') && { '--cart': 'var(--color-sun)' }) } as CSSProperties}
      >
        <h1 className="word" style={{ '--year': year } as CSSProperties}>
          {word}
        </h1>
        {lead && <p className="lead">{lead}</p>}
        {top}
        <Track />
      </header>
      <main id="main" className="sheetpage" style={{ '--c': color } as CSSProperties}>
        {children}
      </main>
      <Foot />
    </>
  );
}
