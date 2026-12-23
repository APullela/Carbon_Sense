'use client';
import { useEffect, useState } from 'react';
import { gridCell } from '@/lib/grid';
import { clock } from '@cs/grid';
import { useCell } from '@/lib/use';
import { factsCell, made, rideDo, viewCell } from '@/ride/state';
import { Magnet } from './Magnet';
/** Real lines from this site's own code, shortened only where three dots say so. */
const PIECES = [
  {
    name: 'The bend',
    says: 'The road is one long flat page. Near you it stays flat, and further away it rolls up like the end of a scroll. Your graphics chip runs this for every corner of every tree, rail and house, 60 times a second.',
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
    says: 'The big words are real solids. We take the outline of each letter from the font, push it into a thick block, and set a lamp every few steps along the middle of each stroke.',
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
    name: 'The water',
    says: 'The sea is about a thousand small triangles for each screen. Waves lift their corners, and every triangle is a tiny mirror. When one faces halfway between you and the sun, it flashes.',
    code: `p.y += … (6. * sin(p.x * .011 + uTime * .8)
       + 5. * sin(p.z * .016 - uTime * .95) + …);
float sp = pow(max(dot(N,
  normalize(sun + V)), 0.), 70.);`,
    from: 'ride/world.ts',
  },
];
export function Made() {
  const [at, set] = useState(0),
    [bones, setBones] = useState(false),
    [hour, setHour] = useState(-1),
    { grid } = useCell(gridCell),
    f = useCell(factsCell),
    ride = useCell(viewCell) === 'ride',
    p = PIECES[at]!;
  useEffect(
    () => () => {
      made.bones = false;
      made.hour = -1;
    },
    [],
  );
  return (
    <section id="made" className="stop" data-stop="">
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
        <p className="num" style={{ marginTop: 10 }}>
          {f
            ? `Counted just now: ${f.triangles.toLocaleString('en-US')} triangles in ${f.calls} drawings, and ${f.ms.toFixed(1)} ms of our code for each picture.`
            : 'The counts show up here once you are riding.'}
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
    </section>
  );
}
