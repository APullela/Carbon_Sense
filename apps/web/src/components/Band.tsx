import type { ReactNode } from 'react';
import { Foot } from './Foot';
import { Fresh } from './Fresh';
import { Thing } from './Thing';
/** Each page has its own color and its own object. */
const LOOK: Record<string, [tone: string, thing: string]> = {
  Repeats: ['brick', 'again'],
  Scan: ['green', 'lens'],
  'Clean hours': ['yellow', 'clock'],
  'At home': ['brick', 'washing-machine'],
  Learn: ['green', 'book'],
  'How we know': ['yellow', 'meter'],
  Demo: ['green', 'lemon'],
  Clubs: ['brick', 'flags'],
  About: ['yellow', 'front'],
  Privacy: ['green', 'lock'],
};
/** App pages: a flat colored top with one big word and one object, then plain paper. */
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
  const [tone, thing] = LOOK[word] ?? ['green', 'lock'];
  return (
    <>
      <Fresh />
      <header className="band" data-tone={tone}>
        <div className="wrap">
          <div>
            <h1 className="word">{word}</h1>
            {lead && <p className="lead">{lead}</p>}
            {top}
          </div>
          <Thing name={thing} />
        </div>
      </header>
      <main id="main" className="sheetpage">
        {children}
      </main>
      <Foot />
    </>
  );
}
