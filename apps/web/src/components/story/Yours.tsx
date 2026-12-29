'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { lastCell } from '@/lib/last';
import { N } from '@/lib/lights/data';
import { cloth, inkOf, word } from '@/lib/lights/shapes';
import { perCell, stage, type Scene } from '@/lib/lights/stage';
import { useCell } from '@/lib/use';
import { ProjectBox } from '../ProjectBox';
const nameNow = () => lastCell.get().split('/')[1]?.slice(0, 24) || 'CarbonSense';
export const NAME: Scene = {
  shape: (v) => {
    const ink = inkOf(nameNow(), v.tall, Math.floor(N / perCell.get()));
    return ink.dots.length ? word(v, ink, undefined, undefined, undefined, 'yours') : cloth(v);
  },
};
/** The end: the lights write the name of the project you looked up. */
export function Yours({ title }: { title?: string }) {
  const last = useCell(lastCell);
  useEffect(() => {
    // The letters have to be the real font, so wait for it.
    void document.fonts.load('600 100px "Geist Variable"', nameNow()).then(() => stage.forget?.(NAME));
  }, [last]);
  return (
    <div className="yours">
      <h2 data-calm="">{title ?? 'What does your project run twice?'}</h2>
      {title && (
        <p className="yours-ask" data-calm="">
          <b>What does your project run twice?</b> Type its name, and the lights write it.
        </p>
      )}
      <ProjectBox />
      <i className="board" aria-hidden="true" />
      {last && (
        <p data-calm="">
          <Link href={`/repeats?of=${last}`}>Open {last.split('/')[1]} again</Link>, with its picture to share.
        </p>
      )}
    </div>
  );
}
