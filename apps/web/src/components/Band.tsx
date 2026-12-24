import type { ReactNode } from 'react';
import { Fresh } from './Fresh';
import { Foot } from './Foot';
import { Scene } from './Scene';
import { Track } from './Track';
/** App pages are flat and quiet: a blue top with one big word and one small island, then white paper. */
export function Page({
  word,
  lead,
  children,
  top,
}: {
  word: string;
  lead?: ReactNode;
  children: ReactNode;
  top?: ReactNode;
}) {
  return (
    <>
      <Fresh />
      <header className="band">
        <Scene of={word} />
        <h1 className="word">{word}</h1>
        {lead && <p className="lead">{lead}</p>}
        {top}
        <Track />
      </header>
      <main id="main" className="sheetpage">
        {children}
      </main>
      <Foot />
    </>
  );
}
