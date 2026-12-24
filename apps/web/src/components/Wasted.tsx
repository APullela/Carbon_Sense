'use client';
import study from '@data/repeats.json';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { GATE } from '@/content/gate';
import { bell } from '@/lib/sound';
import { useCell, useScrollStop } from '@/lib/use';
import { gateCell, rideDo } from '@/ride/state';
import { Lay } from './Lay';
import { Magnet } from './Magnet';
import { RepeatFinder } from './RepeatFinder';
/** The one stop on burning ground. The word is hot while repeats run, and cools down when the gate stops them. */
export function Wasted() {
  const [of, setOf] = useState(''),
    gate = useCell(gateCell),
    word = useRef<HTMLHeadingElement>(null),
    code = useScrollStop<HTMLPreElement>();
  const flip = () => {
    const on = !gate;
    gateCell.set(on);
    word.current?.style.setProperty('--heat', on ? '0' : '1');
    rideDo.heat?.(on ? 0 : 1);
    if (on) bell();
  };
  return (
    <section id="wasted" className="stop" data-stop="" data-ground="ember">
      <h2 ref={word} className="word" data-stand="word" style={{ '--heat': gate ? 0 : 1 } as React.CSSProperties}>
        Repeats
      </h2>
      <div className="card result" data-stand="card" data-row="1">
        <h3>Find them in a real project</h3>
        <RepeatFinder pages={3} gate={gate} onAnswer={(a) => setOf(a?.repo ?? '')} />
      </div>
      <div className="card code" data-stand="card" data-row="1">
        <h3>Stop them with a gate</h3>
        <p>
          The gate stands in front of a check. If every file is the same as when it last passed, the check is skipped.
        </p>
        {/* Both answers lie on the same spot, so the card keeps its size and the road never has to be built again. */}
        <div className="either" aria-live="polite">
          <p aria-hidden={gate}>One cell in twelve around you is lit. Those are the repeats. Put them out.</p>
          <p aria-hidden={!gate}>
            They’re out. In the projects we read, that’s {study.repeats.toLocaleString('en-US')} checks and{' '}
            {study.hours} hours of running.
          </p>
        </div>
        <pre ref={code} className="diff" aria-label="What you add to a check">
          <ins>{GATE}</ins>
        </pre>
        <div className="row">
          <Magnet onClick={flip} pressed={gate}>
            {gate ? 'Gate is on' : 'Try the gate'}
          </Magnet>
          {/* Whoever just looked at a project goes on with that one. */}
          <Link href={of ? `/repeats?of=${of}` : '/repeats'}>See every repeat</Link>
        </div>
      </div>
      {/* The flat twin of the two arms in 3D (ride/boom.ts). */}
      <div className="boom" data-on={gate || undefined} aria-hidden="true">
        <i />
        <i />
      </div>
      <Lay>{'Skip what’s\ndone, time\nthe rest'}</Lay>
    </section>
  );
}
