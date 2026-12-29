'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { ANIMALS, COLORS, stickerName, type Animal, type Color } from '@/content/stickers';
import { noLooks } from '@/lib/gone';
import { restCell } from '@/lib/page';
import { tick } from '@/lib/sound';
import { useCell } from '@/lib/use';
import { DepthField as Wall } from '@/spare/depth-field/depth-field';
import { Late } from './Late';
import { Face, Sticker } from './Sticker';
const Field = dynamic(() => import('@lab/depth-field/depth-field').then((m) => m.DepthField, noLooks), { ssr: false });
type Who = { color: Color; animal: Animal };
const animals = Object.keys(ANIMALS) as Animal[],
  colors = Object.keys(COLORS) as Color[],
  /** Every sticker once, and neighbors never share a color or an animal. */
  all: Who[] = Array.from({ length: animals.length * colors.length }, (_, i) => ({
    animal: animals[i % 8]!,
    color: colors[(i + Math.floor(i / 24)) % 6]!,
  }));

/** All the stickers a club can have, flying past. For somebody who can't choose, the page picks one. */
export function Crowd({ make }: { make: (who: Who) => void }) {
  const faces = useRef<HTMLDivElement>(null),
    [pics, setPics] = useState<string[]>([]),
    [who, setWho] = useState<Who | null>(null),
    still = useCell(restCell);
  useEffect(() => {
    const write = new XMLSerializer(),
      face = Object.fromEntries(animals.map((a, i) => [a, write.serializeToString(faces.current!.children[i]!)]));
    setPics(
      all.map(
        (w) =>
          `data:image/svg+xml,${encodeURIComponent(face[w.animal]!.replace('currentColor', COLORS[w.color].fill))}`,
      ),
    );
  }, []);
  const pick = () => {
    tick();
    setWho((old) => {
      const rest = all.filter((w) => w !== old);
      return rest[Math.floor(Math.random() * rest.length)]!;
    });
  };
  return (
    <section className="crowd" aria-labelledby="crowd-h">
      <div ref={faces} style={{ display: 'none' }}>
        {animals.map((a) => (
          <svg key={a} width="160" height="160" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
            <circle cx="60" cy="60" r="56" fill="currentColor" />
            <g transform="translate(16.800 16.800) scale(1.080)">
              <Face animal={a} />
            </g>
          </svg>
        ))}
      </div>
      {pics.length > 0 && (
        <div aria-hidden="true">
          <Late className="crowd-field" still={<Wall images={pics} />}>
            <Field
              images={pics}
              showText={false}
              paused={still}
              count={80}
              depth={60}
              speed={3.5}
              rotationSpeed={4}
              scrollBoost={20}
              entryBurst={60}
              spread={14}
              imageSize={2.8}
              height="100%"
              background="transparent"
              color="inherit"
            />
          </Late>
        </div>
      )}
      <div className="crowd-words">
        <h2 id="crowd-h">{all.length} stickers. Which one is your club?</h2>
        <div className="crowd-pick" aria-live="polite">
          {who ? (
            <>
              <span key={stickerName(who)} className="crowd-got">
                <Sticker color={who.color} animal={who.animal} size={150} />
              </span>
              <p className="big">{stickerName(who)}</p>
            </>
          ) : (
            <>
              <span className="crowd-ask" aria-hidden="true">
                ?
              </span>
              <p className="big">Can’t choose? We pick one for you.</p>
            </>
          )}
        </div>
        <p className="line">
          <button type="button" className="btn" onClick={pick}>
            {who ? 'Pick another' : 'Pick one for me'}
          </button>
          {who && (
            <button type="button" className="btn" data-kind="line" onClick={() => make(who)}>
              Take this one
            </button>
          )}
        </p>
      </div>
    </section>
  );
}
