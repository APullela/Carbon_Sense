import type { CSSProperties, ReactNode } from 'react';
import { Fresh } from './Fresh';
import { Foot } from './Foot';
import { Scene } from './Scene';
import { Track } from './Track';
/** Each page has one deep color for the top and one light color for the parts you press. */
const TONES = {
  teal: ['#0F5257', 'sun'],
  blue: ['#23539B', 'sky'],
  brick: ['#B5341F', 'coral'],
  forest: ['#24693F', 'lime'],
  rust: ['#A44C12', 'sun'],
  sea: ['#0D6070', 'mint'],
  berry: ['#A23260', 'pink'],
};
/** App pages are flat and quiet: one color, one big word, one small island, then white paper. */
export function Page({
  word,
  color,
  lead,
  children,
  top,
}: {
  word: string;
  color: keyof typeof TONES;
  lead?: ReactNode;
  children: ReactNode;
  top?: ReactNode;
}) {
  const [deep, soft] = TONES[color],
    c = `var(--color-${soft})`;
  return (
    <>
      <Fresh />
      <header className="band" style={{ '--deep': deep, '--c': c } as CSSProperties}>
        <Scene of={word} />
        <h1 className="word">{word}</h1>
        {lead && <p className="lead">{lead}</p>}
        {top}
        <Track />
      </header>
      <main id="main" className="sheetpage" style={{ '--c': c } as CSSProperties}>
        {children}
      </main>
      <Foot />
    </>
  );
}
