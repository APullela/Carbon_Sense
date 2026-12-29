'use client';
import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { PLAN, STEPS, type Length } from '@/content/meeting';

const Line = ({ says, long }: { says: string; long?: boolean }) => (
  <p className="sheet-line" data-long={long}>
    <span>{says}</span>
    <i />
  </p>
);
/** What a team writes down in each step. */
const WRITE = [
  <Line key="0" says="What surprised us" />,
  <table key="1">
    <thead>
      <tr>
        <th>Project</th>
        <th>Our guess</th>
        <th>What the page says</th>
      </tr>
    </thead>
    <tbody>
      {[0, 1, 2].map((r) => (
        <tr key={r}>
          <td />
          <td>%</td>
          <td>%</td>
        </tr>
      ))}
    </tbody>
  </table>,
  <div key="2" className="sheet-two">
    <Line says="File" />
    <Line says="Line" />
    <Line says="What it wastes" long />
  </div>,
  <div key="3" className="sheet-two">
    <Line says="What we changed" long />
    <Line says="Seconds before" />
    <Line says="Seconds after" />
  </div>,
  <div key="4" className="sheet-code">
    <span>The six letters of our club</span>
    {[0, 1, 2, 3, 4, 5].map((k) => (
      <i key={k} />
    ))}
  </div>,
];
/** One page of paper for a meeting: the five steps, their minutes, and room to write. */
function Page({ length }: { length: Length }) {
  let from = 0;
  return (
    <>
      <div className="sheet-top">
        <h3>Our first meeting</h3>
        <p>CarbonSense, {length} minutes</p>
      </div>
      <div className="sheet-two">
        <Line says="Names" />
        <Line says="Date" />
      </div>
      <ol>
        {STEPS.map((s, i) => {
          const begins = from;
          from += PLAN[length][i]!;
          return (
            <li key={s.name}>
              <b className="sheet-min">
                {begins} to {from} min
              </b>
              <div>
                <h4>{s.name}</h4>
                <p>{s.what}</p>
                {WRITE[i]}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
/** The sheet lies on the page as a picture. Pressing the button prints it alone, without the page around it. */
export function Sheet({ length }: { length: Length }) {
  const [paper, setPaper] = useState(false);
  useEffect(() => {
    const end = () => setPaper(false);
    addEventListener('afterprint', end);
    return () => removeEventListener('afterprint', end);
  }, []);
  return (
    <div className="onpaper">
      <div>
        <h3>Take it along on paper</h3>
        <p>One page for each pair: the five steps, their minutes, and room for guesses and results.</p>
        <button
          type="button"
          className="how"
          onClick={() => {
            flushSync(() => setPaper(true));
            print();
          }}
        >
          Print the sheet
        </button>
      </div>
      <div className="onpaper-look" aria-hidden="true" inert>
        <div className="sheet">
          <Page length={length} />
        </div>
      </div>
      {paper &&
        createPortal(
          <div className="sheet" data-print>
            <Page length={length} />
          </div>,
          document.body,
        )}
    </div>
  );
}
