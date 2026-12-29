'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { store } from '@/lib/env';
import { seen } from '@/lib/lights/road';
import { boxIn } from '@/lib/lights/shapes';
import { stage } from '@/lib/lights/stage';
import { stopCell } from '@/lib/page';
import { visit, wipe } from '@/lib/wipe';
import { useCell } from '@/lib/use';
/** Marks beside the road, one for every 5 % of the page. */
const TICKS = 19;
/** The parts of the page, as the list beside the road names them. */
const PARTS = [
  ['start', 'Top'],
  ['projects', '44 projects'],
  ['reveal', 'What we found'],
  ['gate', 'Stop repeats'],
  ['reads', 'How an AI helps'],
  ['proof', 'Our own test'],
  ['clean', 'Clean hours'],
  ['give', 'Give back'],
  ['yours', 'Your project'],
] as const;
/** Short names in the land beside the road, each with a thin line to its thing. They repeat what the page says, so a screen reader skips them. */
const SIGNS: { part: string; to: string; side: -1 | 1; says: string }[] = [
  { part: 'start', to: '.askbox-form', side: -1, says: 'Try your project' },
  { part: 'start', to: '.board', side: 1, says: 'Press any ball' },
  { part: 'projects', to: '.names', side: -1, says: 'Press any circle' },
  { part: 'projects', to: '.names-lead', side: 1, says: 'Real checks' },
  { part: 'reveal', to: '.board', side: 1, says: 'The orange one repeats' },
  { part: 'gate', to: '.gate-line', side: -1, says: 'Drag the gate' },
  { part: 'gate', to: '.gate-count', side: 1, says: 'What is left' },
  { part: 'reads', to: '.reads-piles', side: -1, says: 'Jobs we read' },
  { part: 'reads', to: '.file', side: 1, says: 'A sample file' },
  { part: 'proof', to: '.race li', side: -1, says: 'Before' },
  { part: 'proof', to: '.race li + li', side: 1, says: 'After' },
  { part: 'clean', to: '.hourring', side: 1, says: 'Turn the ring' },
  { part: 'give', to: '.picks ol > li', side: -1, says: 'Three ways to help' },
  { part: 'yours', to: '.board', side: 1, says: 'Written in lights' },
];
type P = [number, number, number];
/** Lines through space, as a drawing from a little above. */
const wire = (lines: P[][]) =>
  lines
    .map((l) =>
      l
        .map(([x, y, z], i) => {
          const X = x * 0.86 + z * 0.5,
            Z = z * 0.86 - x * 0.5;
          return `${i ? 'L' : 'M'}${(X * 60).toFixed(1)} ${(-(y * 0.87 + Z * 0.5) * 60).toFixed(1)}`;
        })
        .join(''),
    )
    .join('');
const box = (x: number, y: number, z: number, a: number): P[][] => {
    const c = (i: number, j: number, k: number): P => [x + i * a, y + j * a, z + k * a];
    return [
      [
        c(-1, -1, -1),
        c(1, -1, -1),
        c(1, -1, 1),
        c(-1, -1, 1),
        c(-1, -1, -1),
        c(-1, 1, -1),
        c(1, 1, -1),
        c(1, 1, 1),
        c(-1, 1, 1),
        c(-1, 1, -1),
      ],
      [c(1, -1, -1), c(1, 1, -1)],
      [c(1, -1, 1), c(1, 1, 1)],
      [c(-1, -1, 1), c(-1, 1, 1)],
    ];
  },
  turn = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2),
  globe = (x: number, r: number): P[][] => [
    ...[-0.6, 0, 0.6].map((h) =>
      turn.map((a): P => [x + Math.cos(a) * r * Math.cos(h), Math.sin(h) * r, Math.sin(a) * r * Math.cos(h)]),
    ),
    ...[0, 1, 2, 3].map((k) =>
      turn.map((a): P => [
        x + Math.cos(a) * r * Math.cos((k * Math.PI) / 4),
        Math.sin(a) * r,
        Math.cos(a) * r * Math.sin((k * Math.PI) / 4),
      ]),
    ),
  ];
/** What stands in the land: a molecule, a stack of computers, a wind wheel, a tree and a sun, all of thin lines. */
const WIRES = [
  wire([...globe(-1.7, 0.8), ...globe(0, 0.62), ...globe(1.7, 0.8)]),
  wire([
    ...box(0, -0.9, 0, 0.55),
    ...box(1.15, -0.9, 0, 0.55),
    ...box(0.55, 0.22, 0, 0.55),
    ...box(-1.2, -0.9, 0.5, 0.55),
  ]),
  wire([
    [
      [0, -1.8, 0],
      [0, 1, 0],
    ],
    [
      [-0.12, -1.8, 0.1],
      [0, 1, 0],
      [0.12, -1.8, -0.1],
    ],
    ...[0.3, 2.394, 4.488].map((a): P[] => [
      [0, 1, 0.1],
      [Math.cos(a) * 0.5 - Math.sin(a) * 0.13, 1 + Math.sin(a) * 0.5 + Math.cos(a) * 0.13, 0.1],
      [Math.cos(a) * 1.5, 1 + Math.sin(a) * 1.5, 0.1],
      [0, 1, 0.1],
    ]),
  ]),
  wire([
    ...[0, 1, 2].flatMap((k) => {
      const at = turn.filter((_, i) => i % 4 === 0),
        r = 1 - k * 0.26,
        y = -0.9 + k * 0.75;
      return [
        at.map((a): P => [Math.cos(a) * r, y, Math.sin(a) * r]),
        ...at.slice(1).map((a): P[] => [
          [Math.cos(a) * r, y, Math.sin(a) * r],
          [0, y + 1.1, 0],
        ]),
      ];
    }),
    ...box(0, -1.3, 0, 0.16),
  ]),
];
/** Everything beside the road: the list of parts, the names with their lines, the drawings, and the button for a flat page. */
export function Land() {
  const all = useRef<HTMLDivElement>(null),
    here = useCell(stopCell);
  useEffect(() => {
    const root = all.current!,
      main = root.closest('main')!,
      signs = [...root.querySelectorAll<SVGGElement>('.sign')],
      ticks = [...root.querySelectorAll<SVGGElement>('.tick')],
      wires = [...root.querySelectorAll<SVGPathElement>('.wire')],
      cord = root.querySelector<SVGPathElement>('.cord')!;
    let spots: { x: number; y: number }[] = [],
      wide: number[] = [],
      rows: number[] = [],
      tall = 0;
    const measure = () => {
      spots = SIGNS.map((s) => {
        const el = main.querySelector<HTMLElement>(`#${s.part} ${s.to}`);
        if (!el?.offsetWidth) return { x: 0, y: -1 };
        const [l, t, r, b] = boxIn(el, main);
        return { x: (s.side < 0 ? l : r) - innerWidth / 2, y: t + Math.min((b - t) / 2, innerHeight * 0.2) };
      });
      wide = signs.map((s) => s.querySelector('text')!.getComputedTextLength());
      rows = [...root.querySelectorAll('.way-list i')].map((i) => {
        const q = i.getBoundingClientRect();
        return q.top + q.height / 2;
      });
      tall = main.offsetHeight;
    };
    const see = new ResizeObserver(measure);
    see.observe(main);
    void document.fonts.ready.then(measure);
    /** Called with every picture of the road, so nothing here ever lags behind it. */
    stage.land = (y) => {
      const r = stage.road?.road;
      if (!r) return;
      const on = r.tilt > 0.98 && r.vw > 1080,
        list = root.querySelector<HTMLElement>('.way-list')!,
        end = list.getBoundingClientRect().right;
      root.toggleAttribute('data-on', on);
      root.toggleAttribute('data-lean', r.tilt > 0.5);
      if (!on) return;
      // Where the list ends, with the button below it.
      const foot = rows.at(-1)! + 96;
      let tied: [number, number, number] | null = null;
      signs.forEach((g, i) => {
        const s = SIGNS[i]!,
          p = spots[i],
          u = p && p.y >= 0 ? r.vh - p.y + y : -1,
          [up, size] = seen(r, u),
          // In the land, with some space to the edge of the road.
          edge = r.vw / 2 - r.half * size - 34,
          w = wide[i]! + 4,
          from = s.side < 0 ? 24 : 24,
          room = edge - from,
          top = r.vh - up - 26,
          // The list has this place already.
          free = s.side > 0 || top > foot || edge - w - 20 > end + 16,
          shows = u > r.vh * 0.62 && u < r.far * 0.98 && room > w && free ? 1 : 0;
        g.style.opacity = String(shows);
        if (!shows) return;
        const line = Math.min(room, w + 60, s.side < 0 && top <= foot ? edge - end - 16 : Infinity) - w,
          x = s.side < 0 ? edge - line - w : r.vw - edge + line,
          text = g.querySelector('text')!,
          path = g.querySelector('path')!;
        text.setAttribute('x', x.toFixed(1));
        text.setAttribute('y', (top - 7).toFixed(1));
        const a = x - 2,
          b = x + w,
          X = r.vw / 2 + p!.x * size,
          Y = r.vh - up;
        path.setAttribute(
          'd',
          s.side < 0
            ? `M${a.toFixed(1)} ${top.toFixed(1)}H${b.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}`
            : `M${b.toFixed(1)} ${top.toFixed(1)}H${a.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}`,
        );
        if (s.side < 0 && s.part === stopCell.get() && !tied) tied = [a, b, top];
      });
      // An orange cord from the part you are in to the first name of it.
      const row = rows[PARTS.findIndex((p) => p[0] === stopCell.get())];
      cord.style.opacity = tied && row ? '1' : '0';
      if (tied && row) {
        const [a, b, Y] = tied as [number, number, number],
          x = end + 3,
          // Never through the list: to the front of a name beside it, or around to the end of one below it.
          out = Math.max(b, end) + 58;
        cord.setAttribute(
          'd',
          (a > end
            ? [`M${x} ${row}C${x + 34} ${row}`, `${a - 46} ${Y}`, `${a} ${Y}`]
            : [`M${x} ${row}C${out} ${row}`, `${out} ${Y - 12}`, `${b + 5} ${Y - 12}`]
          ).join(' '),
        );
      }
      // How much of the page lies behind you, on small marks beside the road.
      ticks.forEach((g, i) => {
        const at = (tall * (i + 1)) / (TICKS + 1),
          u = r.vh - at + y,
          [up, size] = seen(r, u),
          shows = u > 0 && u < r.far;
        g.style.opacity = shows ? '' : '0';
        if (shows)
          g.setAttribute(
            'transform',
            `translate(${(r.vw / 2 + r.half * size + 7 * size).toFixed(1)} ${(r.vh - up).toFixed(1)}) scale(${size.toFixed(3)})`,
          );
      });
      wires.forEach((w, i) => {
        // One after another along the road, on both sides.
        const u = r.vh - (0.55 + i * 0.95) * r.vh + y,
          [up, size] = seen(r, u),
          side = i % 2 ? -1 : 1,
          shows = u > r.vh * 0.3 && u < r.far + r.bend * 0.4 && (0.55 + i * 0.95) * r.vh < tall;
        w.style.opacity = shows ? '' : '0';
        if (shows)
          w.setAttribute(
            'transform',
            `translate(${(r.vw / 2 + side * (r.half + r.vw * 0.27) * size).toFixed(1)} ${(r.vh - up).toFixed(1)}) scale(${(size * 1.9).toFixed(3)})`,
          );
      });
    };
    return () => {
      see.disconnect();
      stage.land = null;
    };
  }, []);
  return (
    <div ref={all} className="land">
      <svg className="land-lines" aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} className="wire" d={WIRES[i % WIRES.length]} />
        ))}
        {Array.from({ length: TICKS }, (_, i) => (
          <g key={i} className="tick">
            <path d={i % 2 ? 'M8 0H44' : 'M8 0H26'} />
            {i % 2 === 1 && (
              <text x="52" y="5">
                {((i + 1) * 100) / (TICKS + 1)}%
              </text>
            )}
          </g>
        ))}
        <path className="cord" />
        {SIGNS.map((s) => (
          <g key={s.part + s.to} className="sign">
            <path />
            <text>{s.says}</text>
          </g>
        ))}
      </svg>
      <nav className="way-list" aria-label="Parts of this page">
        <ol>
          {PARTS.map(([id, name], i) => (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={here === id ? 'true' : undefined}
                onClick={(e) => {
                  // With the keyboard the browser goes there itself, and the Tab key goes on from that part.
                  if (e.detail && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && visit(id, name))
                    e.preventDefault();
                }}
              >
                <span>{name}</span>
                <i aria-hidden="true">{i || '•'}</i>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <FlatButton />
    </div>
  );
}
/** Whoever doesn't like the leaning road gets the same page flat, and it stays so. */
function FlatButton() {
  const root = () => document.documentElement,
    set = (flat: boolean) => {
      if (flat) root().dataset.flat = 'mine';
      else delete root().dataset.flat;
      store.set('cs-flat', flat ? '1' : '');
      dispatchEvent(new Event('resize'));
    },
    /** The road and the flat page change places behind a wipe. */
    turn = (change: () => void) => void wipe(getComputedStyle(root()).getPropertyValue('--here') || '#33444c', change);
  useEffect(() => {
    if (store.get('cs-flat') && root().dataset.flat === undefined) set(true);
    return () => {
      if (root().dataset.flat === 'mine') delete root().dataset.flat;
    };
  }, []);
  return (
    <div className="flat-btns" style={{ '--n': 0 } as CSSProperties}>
      <button
        type="button"
        className="flat-btn fly"
        onClick={() =>
          turn(() => {
            set(false);
            if (scrollY < innerHeight * 0.6) scrollTo({ top: innerHeight * 0.7, behavior: 'instant' });
          })
        }
      >
        <svg
          viewBox="0 0 20 20"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M7 3h6l5 14H2zM10 6v2M10 11v3" />
        </svg>
        Fly through it
      </button>
      <button type="button" className="flat-btn lie" onClick={() => turn(() => set(true))}>
        <svg
          viewBox="0 0 20 20"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M4 3h12v14H4zM4 8h12" />
        </svg>
        Flat view
      </button>
    </div>
  );
}
