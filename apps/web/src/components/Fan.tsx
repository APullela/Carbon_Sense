'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { useEffect, useRef, useState } from 'react';
import { stillPlease } from '@/lib/env';
import { FanGallery as Row } from '../spare/fan-gallery/fan-gallery';
const Spread = dynamic(() => import('@lab/fan-gallery/fan-gallery').then((m) => m.FanGallery, noLooks), { ssr: false });
const WIDE = 480,
  HIGH = 600,
  STEP = 30;
type Dot = [col: number, row: number, color?: string];
const HEAT = '#ff6b2b',
  SAVED = '#f3f5f5';
/** Dots on a grid of 13 by 11, drawn from letters: `x` plain, `o` orange, `g` saved. */
const dots = (rows: string[]) =>
  rows.flatMap((r, row) =>
    [...r].flatMap((c, col): Dot[] =>
      c === 'x' ? [[col, row]] : c === 'o' ? [[col, row, HEAT]] : c === 'g' ? [[col, row, SAVED]] : [],
    ),
  );
/** What each part of the site is for, as a picture of dots. They are signs, not data. */
const CARDS = [
  {
    href: '/repeats',
    name: 'Repeats',
    says: 'Which checks ran twice?',
    ground: '#3b4d56',
    ink: '#f2f4f3',
    plain: '#dbe3e6',
    dots: dots([
      '....xxxxx',
      '..xxxxxxxoo',
      '.xxxx...oooo',
      '.xxx.....ooo',
      'xxx.......ooo',
      'xxx.......ooo',
      'xxx.......xxx',
      '.xxx.....xxx',
      '.xxxx...xxxx',
      '..xxxxxxxxx',
      '....xxxxx',
    ]),
  },
  {
    href: '/scan',
    name: 'Scan code',
    says: 'Drop a folder. Its waste lights up.',
    ground: '#dbe3e6',
    ink: '#12181b',
    plain: '#5f7681',
    dots: dots(['xxxxxxxx', '', '..ooooooo', '', '..xxxxxxxxx', '', '....oooooo', '', '..xxxxx', '', 'xxxxxxxxxx']),
  },
  {
    href: '/clean-hours',
    name: 'Clean hours',
    says: 'When is the power cleanest?',
    ground: '#1f2d34',
    ink: '#f2f4f3',
    plain: '#8ea2ab',
    dots: dots([
      'x...........x',
      'x.x.......x.x',
      'x.x.......x.x',
      'x.x.x.....x.x',
      'x.x.x...x.x.x',
      'x.x.x...x.x.x',
      'x.x.x.g.x.x.x',
      'x.x.x.g.x.x.x',
      'x.x.x.g.x.x.x',
      'x.x.x.g.x.x.x',
      'x.x.x.g.x.x.x',
    ]),
  },
  {
    href: '/home',
    name: 'At home',
    says: 'The best hour for the dishwasher',
    ground: '#bccad0',
    ink: '#12181b',
    plain: '#4d646f',
    dots: dots([
      '......x',
      '.....xxx',
      '....xxxxx',
      '...xxxxxxx',
      '..xxxxxxxxx',
      '.xxxxxxxxxxx',
      '..xxx...xxx',
      '..xxx.o.xxx',
      '..xxx.o.xxx',
      '..xxx.o.xxx',
      '..xxx.o.xxx',
    ]),
  },
  {
    href: '/learn',
    name: 'Learn',
    says: 'Four questions to try',
    ground: '#ff6b2b',
    ink: '#12181b',
    plain: '#12181b',
    dots: dots([
      '....xxxxx',
      '...xxxxxxx',
      '..xxx...xxx',
      '........xxx',
      '.......xxx',
      '......xxx',
      '.....xxx',
      '.....xxx',
      '',
      '.....xxx',
      '.....xxx',
    ]),
  },
];
const paint = (c: (typeof CARDS)[number], word: string) => {
  const el = document.createElement('canvas'),
    g = el.getContext('2d');
  el.width = WIDE;
  el.height = HIGH;
  if (!g) return '';
  g.fillStyle = c.ground;
  g.fillRect(0, 0, WIDE, HIGH);
  for (const [col, row, color] of c.dots) {
    g.fillStyle = color ?? c.plain;
    g.beginPath();
    g.arc(60 + col * STEP, 66 + row * STEP, 11, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = c.ink;
  g.font = `400 50px 'Special Gothic Expanded One'`;
  g.fillText(c.name, 44, 474, WIDE - 88);
  g.font = `500 32px ${word}`;
  let line = '',
    y = 520;
  for (const w of c.says.split(' ')) {
    const more = line ? `${line} ${w}` : w;
    if (line && g.measureText(more).width > WIDE - 92) {
      g.fillText(line, 46, y);
      y += 38;
      line = w;
    } else line = more;
  }
  g.fillText(line, 46, y);
  return el.toDataURL('image/webp', 0.9);
};
/** The parts of the site as a hand of cards. Point at one, and it comes up. */
export function Fan({ not }: { not?: string }) {
  const box = useRef<HTMLDivElement>(null),
    [cards, set] = useState<{ src: string; alt: string; href: string }[]>([]),
    [still, setStill] = useState(false),
    [wide, setWide] = useState(236);
  useEffect(() => {
    let gone = false;
    const eye = new IntersectionObserver(
      (list) => {
        if (!list.some((e) => e.isIntersecting)) return;
        eye.disconnect();
        // On a phone the cards would cover each other's words. There they lie in a row you can push.
        setStill(stillPlease() || innerWidth < 760);
        // Side by side, so that no card lies on another one's name.
        const n = CARDS.filter((c) => c.href !== not).length;
        setWide(Math.min(236, Math.floor(box.current!.clientWidth / (n * 1.04 + 0.25))));
        const word = getComputedStyle(document.body).fontFamily;
        void document.fonts.load(`400 50px 'Special Gothic Expanded One'`).then(() => {
          if (gone) return;
          set(
            CARDS.filter((c) => c.href !== not).map((c) => ({
              src: paint(c, word),
              alt: `${c.name}. ${c.says}`,
              href: c.href,
            })),
          );
        });
      },
      { rootMargin: '500px' },
    );
    eye.observe(box.current!);
    return () => {
      gone = true;
      eye.disconnect();
    };
  }, [not]);
  const Cards = still ? Row : Spread;
  return (
    <div className="fan" ref={box}>
      <h2>More to do here</h2>
      {cards.length > 0 && (
        <Cards
          items={cards}
          ariaLabel="More to do here"
          cardWidth={wide}
          spacing={1.02}
          tilt={9}
          curve={0.12}
          lift={36}
          radius={20}
          entrance="deal"
          viewportStart={88}
        />
      )}
    </div>
  );
}
