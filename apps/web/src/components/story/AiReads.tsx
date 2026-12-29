'use client';
import read from '@data/ai-read.json';
import jobs from '@data/reads.json';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LEMONADE } from '@/content/gate';
import { FileRead, useSteps } from '../FileRead';
import { Pile } from '../Pile';
import { Said } from '../Said';
const sure = jobs.jobs - jobs.unsure;
/** A real answer of the AI about a made-up check, saved once. The words it quoted light up in the file, one job after another. */
export function AiReads({ title }: { title?: string }) {
  const [seen, setSeen] = useState(false),
    n = useSteps(read.jobs.length + 1, seen),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const see = new IntersectionObserver(
      (e) => {
        if (!e.at(-1)!.isIntersecting) return;
        see.disconnect();
        setSeen(true);
      },
      { threshold: 0.45 },
    );
    see.observe(box.current!.querySelector('.file')!);
    return () => see.disconnect();
  }, []);
  return (
    <div ref={box} className="reads" data-n={n}>
      <div className="reads-words">
        <h2 data-calm="">{title ?? <Said>Is it safe to skip? An AI reads the job.</Said>}</h2>
        <p className="reads-two" data-calm="">
          {title && <b>An AI reads every job first. </b>}A check is a list of jobs. The AI quotes the words that decide
          each one. If our code can’t find them, the job runs.
        </p>
        <Link href="/repeats#gate" className="btn">
          Try it on a real check
        </Link>
        <div className="reads-piles board">
          <figure>
            <Pile n={sure} mint={sure} group="reads" />
            <figcaption data-calm="">
              <b className="num">{sure}</b> jobs for plain rules
            </figcaption>
          </figure>
          <figure>
            <Pile n={jobs.unsure} group="reads" />
            <figcaption data-calm="">
              <b className="num">{jobs.unsure}</b> real jobs for an AI to read
            </figcaption>
          </figure>
        </div>
      </div>
      <FileRead
        text={LEMONADE}
        jobs={read.jobs}
        n={n}
        foot={`Our code checked: all ${read.jobs.length} quotes are real.`}
      >
        <b>lemonade.yml</b> Sample file. The answer is real, from {read.date.replace('2026-12-', 'December ')}.
      </FileRead>
    </div>
  );
}
