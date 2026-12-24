'use client';
import read from '@data/ai-read.json';
import jobs from '@data/reads.json';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LEMONADE } from '@/content/gate';
import { Pile } from '../Pile';
const STAMP: Record<string, string> = {
  'only-checks': 'Safe to skip',
  'does-more': 'Must run',
  'not-sure': 'Not sure',
};
const LINES = LEMONADE.trimEnd().split('\n');
/** The line of the file that holds the words the AI quoted. */
const ROWS = read.jobs.map((j) => {
  const from = LINES.findIndex((l) => l.trim().startsWith(`${j.job}:`));
  return LINES.findIndex((l, i) => i > from && l.replace(/\s+/g, ' ').includes(j.quote));
});
/** A real answer of the AI about a made-up check, saved once. The words it quoted light up in the file, one job after another. */
export function AiReads() {
  const [n, set] = useState(0),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>[] = [];
    const see = new IntersectionObserver(
      (e) => {
        if (!e.at(-1)!.isIntersecting) return;
        see.disconnect();
        t = [1, 2, 3, 4].map((k) => setTimeout(() => set(k), k * 480));
      },
      { threshold: 0.45 },
    );
    see.observe(box.current!);
    return () => {
      see.disconnect();
      t.forEach(clearTimeout);
    };
  }, []);
  return (
    <div ref={box} className="reads" data-n={n}>
      <div className="reads-words">
        <h2 data-calm="">Is it safe to skip? An AI reads the job.</h2>
        <p className="reads-two" data-calm="">
          Then our code looks for every word it quoted. If the words aren’t there, the job runs.
        </p>
        <Link href="/repeats#gate" className="btn">
          Try it on a real check
        </Link>
        <div className="reads-pile">
          <Pile n={jobs.jobs} mint={jobs.jobs - jobs.unsure} />
        </div>
        <p className="reads-key" data-calm="">
          Each light is one of {jobs.jobs} real jobs. Plain rules were sure about the {jobs.jobs - jobs.unsure} green
          ones. An AI has to read the rest.
        </p>
      </div>
      <figure className="file" data-calm="">
        <figcaption>
          <b>lemonade.yml</b> Sample file. The answer is real, from {read.date.replace('2026-12-', 'December ')}.
        </figcaption>
        <ol>
          {LINES.map((l, i) => {
            const j = ROWS.indexOf(i),
              job = j < 0 ? null : read.jobs[j]!,
              cut = job ? l.indexOf(job.quote) : -1;
            return (
              <li key={i} data-j={j < 0 ? undefined : j} data-lit={j >= 0 && n > j ? '' : undefined}>
                <code>
                  {job && cut >= 0 ? (
                    <>
                      {l.slice(0, cut)}
                      <mark>{job.quote}</mark>
                      {l.slice(cut + job.quote.length)}
                    </>
                  ) : (
                    l || ' '
                  )}
                </code>
                {job && (
                  <b className="stamp" data-v={job.verdict}>
                    {STAMP[job.verdict]}
                  </b>
                )}
              </li>
            );
          })}
        </ol>
        <p className="file-foot" data-on={n > 3 ? '' : undefined}>
          Our code checked: all {read.jobs.length} quotes are real.
        </p>
      </figure>
    </div>
  );
}
