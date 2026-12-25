'use client';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import proofs from '@data/sample-proofs.json';
import study from '@data/repeats.json';
import { CHECKED, FUELS, LESSONS, MIX, SEA, type Lesson } from '@/content/learn';
import { tick } from '@/lib/sound';
import { Pile, usePiles } from './Pile';
/** The same frame for every lesson: a question, a few words, something to play with, and right after it the picture that answers. Where things stand is different each time. */
function Card({ l, play, children }: { l: Lesson; play: ReactNode; children: ReactNode }) {
  return (
    <article id={l.id} className={`lesson lesson-${l.id}`}>
      <div className="lesson-words">
        <h2>{l.title}</h2>
        <p className="big">{l.words}</p>
        {play}
      </div>
      <div className="lesson-field">{children}</div>
      <div className="lesson-end">
        <p className="lesson-more">
          <Link href={l.try.href}>{l.try.label}</Link>
        </p>
        <p className="quiet lesson-src">
          Checked {l.checked ?? CHECKED}.{' '}
          {l.sources.map((s, k) => (
            <span key={s.url}>
              {k > 0 && ' and '}
              <a href={s.url}>{s.name}</a>
            </span>
          ))}
        </p>
      </div>
    </article>
  );
}
/** A few choices, one of them on. */
function Choose<T extends string>({
  name,
  label,
  list,
  at,
  onPick,
}: {
  name: string;
  label: string;
  list: readonly { id: T; name: string }[];
  at: T | '';
  onPick: (id: T) => void;
}) {
  return (
    <fieldset className="choose">
      <legend>{label}</legend>
      {list.map((x) => (
        <label key={x.id}>
          <input
            type="radio"
            name={name}
            checked={at === x.id}
            onChange={() => {
              onPick(x.id);
              tick();
            }}
          />
          <span>{x.name}</span>
        </label>
      ))}
    </fieldset>
  );
}
function Slide({
  label,
  value,
  max,
  min = 0,
  step = 1,
  says,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  min?: number;
  step?: number;
  says: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="slide">
      <span>{label}</span>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={says}
        onChange={(e) => {
          onChange(e.target.valueAsNumber);
          tick();
        }}
      />
    </label>
  );
}
const milli = (x: number) => Math.round(x * 1000),
  FIXES = [
    { id: 'uncached-recompute', name: 'Remember an answer' },
    { id: 'parse-in-loop', name: 'Unpack data once, not in a loop' },
    { id: 'regex-in-loop', name: 'Build a text search once' },
  ] as const,
  of = (id: string) => LESSONS.find((l) => l.id === id)!;
export function Lessons() {
  const [fuel, setFuel] = useState<(typeof FUELS)[number]['id']>('coal'),
    [guess, setGuess] = useState(30),
    [told, tell] = useState(false),
    [years, setYears] = useState(10),
    /** Lights in one row of the sea. Fewer on a phone. */
    [wide, setWide] = useState(64),
    [runs, setRuns] = useState(130),
    [fix, setFix] = useState<(typeof FIXES)[number]['id'] | ''>(''),
    f = FUELS.find((x) => x.id === fuel)!,
    inches = (years / 10) * SEA.inches,
    twice = Math.round((runs * study.repeats) / study.checks),
    proof = proofs.find((p) => p.rule === fix)?.proof,
    before = milli(proof?.before.middle ?? proofs[1]!.proof.before.middle),
    after = proof ? milli(proof.after.middle) : before;
  useEffect(() => setWide(innerWidth < 700 ? 30 : 64), []);
  usePiles([wide, fuel, guess, told, years, runs, fix].join(), 0.8);
  return (
    <div className="lessons">
      <Card
        l={of('carbon')}
        play={
          <Choose name="fuel" label="Run a microwave for about an hour on" list={FUELS} at={fuel} onPick={setFuel} />
        }
      >
        <p className="lesson-n" aria-live="polite">
          <b className="num">{f.grams}</b> grams of CO₂
        </p>
        <Pile n={f.grams} full={FUELS[0].grams} group="carbon" />
      </Card>
      <Card
        l={of('virginia')}
        play={
          <div className="guess">
            <Slide
              label="Guess: how many of these 100 lights did the sun make?"
              value={guess}
              max={100}
              says={`${guess} of 100`}
              onChange={(v) => {
                setGuess(v);
                tell(false);
              }}
            />
            <button type="button" className="btn small" onClick={() => tell(true)}>
              Show me
            </button>
          </div>
        }
      >
        <Pile n={100} mint={told ? MIX.solar : guess} cols={10} group="mix" />
        <p className="lesson-n" aria-live="polite">
          <b className="num">{told ? MIX.solar : guess}</b>{' '}
          {told
            ? `of 100. Gas made ${MIX.gas}, nuclear ${MIX.nuclear}, and ${MIX.bought} came from other states.`
            : 'of 100, you say'}
        </p>
      </Card>
      <Card
        l={of('why')}
        play={
          <Slide
            label={`After ${years} years at today’s fastest pace`}
            value={years}
            max={40}
            step={2}
            says={`${years} years, ${inches} inches`}
            onChange={setYears}
          />
        }
      >
        <p className="lesson-n">
          <b className="num">{inches}</b> {inches === 1 ? 'inch' : 'inches'} higher{' '}
          <span className="tag">Estimate</span>
        </p>
        <p className="quiet">Each row of lights is one inch. The real pace can change.</p>
        <div className="sea">
          {[20, 15, 10, 5].map((x) => (
            <span key={x} aria-hidden="true" style={{ bottom: `${x * 5}%` }}>
              {x} in
            </span>
          ))}
          <Pile n={Math.round(inches) * wide} cols={wide} group="sea" style={{ aspectRatio: `${wide} / 20` }} />
        </div>
      </Card>
      <Card
        l={of('code')}
        play={
          <Slide
            label={`Your project runs ${runs} checks a day`}
            value={runs}
            min={10}
            max={500}
            step={10}
            says={`${runs} checks, about ${twice} repeats`}
            onChange={setRuns}
          />
        }
      >
        <Pile n={runs} hot={twice} full={500} top={wide < 64} group="code" />
        <p className="lesson-n">
          About <b className="num">{twice}</b> {twice === 1 ? 'repeat, the orange one' : 'repeats, the orange ones'}{' '}
          <span className="tag">Estimate</span>
        </p>
      </Card>
      <Card
        l={of('helps')}
        play={<Choose name="fix" label="Guess which fix saved real energy" list={FIXES} at={fix} onPick={setFix} />}
      >
        <Pile n={before} mint={before - after > 100 ? before - after : 0} group="helps" />
        <p className="lesson-n" aria-live="polite">
          {!proof ? (
            <>
              <b className="num">{before.toLocaleString('en-US')}</b> thousandths of a joule for one run
            </>
          ) : proof.answer === 'proved' ? (
            <>
              <b className="num">{Math.round(proof.percent.middle)}%</b> less, the green ones. This one works.
            </>
          ) : (
            <>
              <b>No</b> real difference. We measured it 12 times each way.
            </>
          )}
        </p>
      </Card>
    </div>
  );
}
