'use client';
import { useEffect, useState } from 'react';
import { gridCell } from '@/lib/grid';
import { clock } from '@cs/grid';
import { useCell } from '@/lib/use';
import { factsCell, made, rideDo, viewCell } from '@/ride/state';
import { Lay } from './Lay';
import { Magnet } from './Magnet';
/** Real lines from this site's own code, shortened only where three dots say so. */
const PIECES = [
  {
    name: 'The bend',
    says: 'The road is one long flat page. Near you it stays flat, and further away it rolls up like the end of a scroll. Your graphics chip runs this for every corner of every column, rail and house, 60 times a second.',
    code: `float over = max(0., s - uFlat);
float a = min(over / R, uArc);
vec2 q = vec2(min(s, uFlat) + R * sin(a) + …,
              R * (1. - cos(a)) + …);`,
    from: 'ride/shape.ts',
  },
  {
    name: 'The holes',
    says: 'These cards aren’t pictures of text. They’re the page’s own words, tilted by the browser under the 3D drawing. The drawing has a hole cut in it exactly where each card stands. So you can select this sentence, and a screen reader can read it.',
    code: `const M = camera × card;
el.style.transform =
  \`matrix3d(\${x[0]}, \${x[1]}, 0, \${x[2]}, …)\`;`,
    from: 'ride/engine.ts',
  },
  {
    name: 'The letters',
    says: 'The big words are real solids. We take the outline of each letter from the font, and push it into a thick block. The faces stay plain so you can read them from far away. The sides glow, and at “Repeats” they flicker until you turn the gate on.',
    code: `new TextGeometry(l.ch, {
  font, size, depth: 1,
  bevelEnabled: true, …
}).translate(l.x - cx, base - l.y, -1)`,
    from: 'ride/build.ts',
  },
  {
    name: 'The track',
    says: 'The coaster’s height is the next 24 hours of Virginia’s grid. High track is dirtier power. The loops are only for fun. Nothing but your scrolling moves the trains: stop, and they stop.',
    code: `const high = (h) => {
  const i = Math.floor(h), f = h - i,
        s = f * f * (3 - 2 * f);
  return G * (0.09 + 0.3 * mix(v[i], v[i + 1], s));
};`,
    from: 'ride/coaster.ts',
  },
  {
    name: 'The land',
    says: 'Carbon atoms like to sit in six-sided rings. The road is one flat sheet of them, called graphene, and beside the road the same rings become columns. One column in twelve is lit, for the 1 in 12 checks that were repeats. Turn the gate on and they go out. The number of CO₂ molecules follows the power: one for every 4 grams per kilowatt-hour. On a wide screen, seven things made with carbon stand between the stops.',
    code: `const isLit = (i, j) => {
  const q = i - (j >> 1);
  return q % 2 === 0 && (j - q) % 6 === 0;
};`,
    from: 'lib/lit.ts',
  },
];
export function Made() {
  const [at, set] = useState(0),
    [bones, setBones] = useState(false),
    [hour, setHour] = useState(-1),
    { grid } = useCell(gridCell),
    f = useCell(factsCell),
    ride = useCell(viewCell) === 'ride';
  useEffect(
    () => () => {
      made.bones = false;
      made.hour = -1;
    },
    [],
  );
  return (
    <section id="made" className="stop" data-stop="" data-ground="paper">
      <h2 className="word" data-stand="word">
        How it works
      </h2>
      <div className="card" data-stand="card" data-row="1">
        <h3>Take this page apart</h3>
        <p>
          {ride
            ? 'Nothing here is a video. Your computer builds all of it from numbers, right now.'
            : 'These work in 3D. Press one and the page stands up first.'}
        </p>
        <div className="row" style={{ margin: '16px 0' }}>
          <Magnet
            small
            pressed={bones}
            onClick={() => {
              if (!ride) rideDo.toggle?.();
              made.bones = !bones;
              setBones(!bones);
            }}
          >
            {bones ? 'Put the skin back' : 'Show the skeleton'}
          </Magnet>
          <Magnet small kind="line" onClick={() => (ride ? rideDo.fold?.() : rideDo.toggle?.())}>
            Unroll the road
          </Magnet>
        </div>
        <label className="field">
          Move the sun: {hour < 0 ? 'it follows your ride' : clock(grid.next24[hour]!.at)}
          <input
            type="range"
            min={-1}
            max={23}
            value={hour}
            disabled={!ride}
            onChange={(e) => {
              const v = Number(e.target.value);
              made.hour = v;
              setHour(v);
            }}
          />
        </label>
        <p className="num" style={{ marginTop: 10, display: 'grid' }}>
          {/* Keeps the room for the longest answer. If the card grew when the counts arrive, the whole road would have to be built again. */}
          <span aria-hidden="true" style={{ gridArea: '1/1', visibility: 'hidden' }}>
            Counting by now 8,888,888 triangles in 888 drawings, and 88.8 ms of our code for each picture.
          </span>
          <span style={{ gridArea: '1/1' }}>
            {f
              ? `Counted just now: ${f.triangles.toLocaleString('en-US')} triangles in ${f.calls} drawings, and ${f.ms.toFixed(1)} ms of our code for each picture.`
              : 'The counts show up here once you are riding.'}
          </span>
        </p>
      </div>
      <div className="card" data-stand="card" data-row="1">
        <div className="tabs" role="group" aria-label="Pick a part">
          {PIECES.map((x, i) => (
            <button key={x.name} type="button" aria-pressed={i === at} onClick={() => set(i)}>
              {x.name}
            </button>
          ))}
        </div>
        {/* All five lie on top of each other, so the card has one size and the road never has to be built again for a tab. */}
        <div style={{ display: 'grid' }}>
          {PIECES.map((p, i) => (
            <div
              key={p.name}
              aria-hidden={i !== at}
              style={{ gridArea: '1/1', minWidth: 0, visibility: i === at ? undefined : 'hidden' }}
            >
              <p style={{ marginTop: 14 }}>{p.says}</p>
              <pre className="diff piece">
                <code>{p.code}</code>
              </pre>
              <p>
                <a
                  href={`https://github.com/APullela/Carbon_Sense/blob/main/apps/web/src/${p.from}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Read the whole file, {p.from.split('/')[1]}
                </a>
              </p>
            </div>
          ))}
        </div>
      </div>
      <Lay>{'Take it\nfurther\nthan your\ncode'}</Lay>
    </section>
  );
}
