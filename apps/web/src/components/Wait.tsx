'use client';
import { useState, type CSSProperties } from 'react';
import study from '@data/repeats.json';
import { tick } from '@/lib/sound';
const SHARE = study.repeats / study.checks,
  DAYS = 365;
/** How many days of a year computers would only do repeats, if this project were like the 44 we counted. */
export const wasted = (checks: number, minutes: number) => (checks * minutes * SHARE * DAYS) / (24 * 60);
const about = (d: number) => {
  if (d < 1) {
    const h = Math.round(d * 24);
    return h < 2 ? ['1', 'hour'] : [String(h), 'hours'];
  }
  const n = Math.round(d);
  return [n.toLocaleString('en-US'), n === 1 ? 'day' : 'days'];
};
/** A year as a calendar of dots. The orange ones are computer time that went into repeats. */
export function Wait() {
  const [checks, setChecks] = useState(130),
    [minutes, setMinutes] = useState(5),
    days = wasted(checks, minutes),
    [n, unit] = about(days),
    hot = Math.min(DAYS, Math.max(1, Math.round(days)));
  return (
    <section className="wait" id="wait">
      <h2>How much of a year goes into repeats?</h2>
      <div className="wait-card">
        <div className="wait-ask">
          {(
            [
              ['Checks a day', checks, setChecks, 10, 1000, 10, `${checks} checks a day`],
              ['Minutes for one check', minutes, setMinutes, 1, 60, 1, `${minutes} minutes`],
            ] as const
          ).map(([label, value, set, min, max, step, says]) => (
            <label key={label} className="slide">
              <span>
                {label}: <b className="num">{value.toLocaleString('en-US')}</b>
              </span>
              <input
                type="range"
                className="slider"
                min={min}
                max={max}
                step={step}
                value={value}
                aria-valuetext={says}
                style={{ '--at': `${(100 * (value - min)) / (max - min)}%` } as CSSProperties}
                onChange={(e) => {
                  set(e.target.valueAsNumber);
                  tick();
                }}
              />
            </label>
          ))}
        </div>
        <p className="wait-n" aria-live="polite">
          <b className="num">{n}</b> {unit} of computer time a year <span className="tag">Estimate</span>
        </p>
        <svg viewBox="0 0 530 70" aria-hidden="true">
          {Array.from({ length: DAYS }, (_, i) => (
            <circle
              key={i}
              cx={5 + 10 * Math.floor(i / 7)}
              cy={5 + 10 * (i % 7)}
              r={i < hot ? 4 : 3.2}
              className={i < hot ? 'hot' : undefined}
              style={i < hot ? { transitionDelay: `${Math.min(i * 3, 500)}ms` } : undefined}
            />
          ))}
        </svg>
        <p>
          Every dot is one day.{' '}
          {days > DAYS
            ? 'It’s more than a whole year, because many computers work at once.'
            : 'The orange ones do work that had already passed.'}
        </p>
      </div>
      <p className="versus-when">
        This counts {Math.round(SHARE * 1000) / 10} of 100 checks as repeats, like in the {study.list.length} projects
        we read. Yours can be very different. <a href="#main">Look at your own project</a> to know.
      </p>
    </section>
  );
}
