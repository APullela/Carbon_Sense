'use client';
import { useEffect, useState } from 'react';
import study from '@data/repeats.json';
import { CopyButton } from './Copy';
type One = (typeof study.list)[number];
const LIST = study.list
    .filter((p) => p.checks >= 100)
    .sort((a, b) => a.repo.split('/')[1]!.localeCompare(b.repo.split('/')[1]!, 'en', { sensitivity: 'base' })),
  of = (repo: string) => LIST.find((p) => p.repo === repo) ?? LIST[0]!,
  part = (p: One) => (100 * p.repeats) / p.checks,
  short = (p: One) => p.repo.split('/')[1]!,
  percent = (n: number) => `${n > 0 && n < 1 ? n.toFixed(1) : Math.round(n)}%`;
/** The page's address with the two in it, so that whoever opens it sees the same two. */
const link = (a: string, b: string) => {
  const url = new URL(location.href);
  url.search = '';
  url.hash = 'versus';
  return url.href.replace('#', `?two=${a},${b}#`);
};
/** What the two have to do with each other, in one sentence. */
export const says = (a: One, b: One) => {
  if (a.repo === b.repo) return 'That’s the same project twice. A repeat of our own.';
  const [much, little] = part(a) >= part(b) ? [a, b] : [b, a];
  if (!much.repeats) return 'Neither ran a check twice while we looked.';
  if (!little.repeats) return `${short(little)} ran nothing twice. ${short(much)} did.`;
  const times = part(much) / part(little);
  if (times < 1.15) return 'Both repeat about equally often.';
  return `A check at ${short(much)} was a repeat about ${times < 2 ? times.toFixed(1) : Math.round(times)} times as often as one at ${short(little)}.`;
};
/** Any two of the projects we read, next to each other. Everything comes from our saved count. */
export function Versus() {
  const [a, setA] = useState('twbs/bootstrap'),
    [b, setB] = useState('react/react');
  useEffect(() => {
    const two = new URLSearchParams(location.search).get('two')?.split(',') ?? [];
    // Somebody may have changed the address by hand.
    if (two.length !== 2 || !two.every((r) => LIST.some((p) => p.repo === r))) return;
    setA(two[0]!);
    setB(two[1]!);
  }, []);
  return (
    <section className="versus" id="versus">
      <h2>Two projects, side by side</h2>
      <div className="versus-two">
        {(
          [
            [a, setA, 'First project'],
            [b, setB, 'Second project'],
          ] as const
        ).map(([repo, set, label]) => {
          const p = of(repo);
          return (
            <div key={label}>
              <select aria-label={label} value={repo} translate="no" onChange={(e) => set(e.target.value)}>
                {LIST.map((x) => (
                  <option key={x.repo} value={x.repo}>
                    {short(x)}
                  </option>
                ))}
              </select>
              <b className="num">{percent(part(p))}</b>
              <i className="versus-bar" aria-hidden="true">
                <i style={{ transform: `scaleX(${part(p) / 100})` }} />
              </i>
              <span>
                {p.repeats.toLocaleString('en-US')} of {p.checks.toLocaleString('en-US')} checks were repeats
              </span>
            </div>
          );
        })}
      </div>
      <p aria-live="polite">{says(of(a), of(b))}</p>
      <CopyButton label="Copy a link to these two" text={typeof location === 'undefined' ? '' : link(a, b)} />
      <p className="versus-when">
        Read once, on December 23, 2026, at the projects where we could read at least 100 checks. It says nothing about
        how good a project is.
      </p>
    </section>
  );
}
