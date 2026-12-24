'use client';
import { HIGH, LOW, STUDIES, TIME } from '@/content/studies';
import { joulesCell } from '@/lib/meter';
import { useCell } from '@/lib/use';
import { WATTS } from '@/lib/watts';
import { HowWeKnow } from './HowWeKnow';
const TOP = 24,
  at = (w: number) => `${(w / TOP) * 100}%`,
  num = (w: number) => String(Math.round(w * 10) / 10);
/** Every study on one ruler, with our own number among them. */
export function Watts() {
  return (
    <figure className="watts">
      <figcaption>Watts, from 0 to {TOP}</figcaption>
      <ul>
        {STUDIES.map((s) => (
          <li key={s.id} data-ours={s.ours}>
            <p className="watts-what">
              <span>{s.what}</span>
              <b className="num">{s.from === s.to ? num(s.from) : `${num(s.from)} to ${num(s.to)}`} W</b>
            </p>
            <div className="watts-line" aria-hidden="true">
              <i style={{ left: at(s.from), width: s.from === s.to ? undefined : at(s.to - s.from) }} />
            </div>
            <p>
              {s.says} <a href={s.url}>{s.name}</a>
            </p>
            <p className="watts-not">
              <b>What it leaves out:</b> {s.leaves}
            </p>
          </li>
        ))}
      </ul>
    </figure>
  );
}
/** This page's joules, worked out again with the lowest and the highest number. */
export function Spread() {
  const j = useCell(joulesCell);
  const of = (w: number) => Math.round(((j < 10 ? 100 : j) * w) / WATTS).toLocaleString('en-US');
  return (
    <p>
      {j < 10
        ? `For every 100 joules on the meter, the lowest study would say ${of(LOW)} and the whole laptop ${of(HIGH)}.`
        : `The meter says ${j.toLocaleString('en-US')} joules. The lowest study would say ${of(LOW)}, and the whole laptop ${of(HIGH)}.`}{' '}
      <span className="tag">Estimate</span>
    </p>
  );
}
export const Why = () => (
  <p>
    Why count time at all? One study of programming languages found that “{TIME.says}”. So when a fix halves the busy
    time, it cuts the energy by about as much, whichever watts you believe. <a href={TIME.url}>{TIME.name}</a>
  </p>
);
/** Sits right beside the joules. */
export function Cite() {
  return (
    <HowWeKnow title={`Is ${WATTS} watts fair?`} label="What studies say">
      <Spread />
      <Watts />
      <Why />
    </HowWeKnow>
  );
}
