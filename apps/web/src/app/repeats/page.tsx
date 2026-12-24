import type { Metadata } from 'next';
import { Fragment } from 'react';
import study from '@data/repeats.json';
import { Page } from '@/components/Band';
import { LOUDEST, ONE_IN, ONE_IN_WITHOUT } from '@/content/repeats';
import { Repeats } from '@/components/Repeats';
import { REPO } from '@/content/helper';
export const metadata: Metadata = {
  title: 'Repeats',
  description: 'Find the checks a project runs again for nothing, and stop them.',
};
const n = (x: number) => x.toLocaleString('en-US'),
  big = study.list.filter((x) => x.checks >= 50),
  pct = (x: { repeats: number; checks: number }) => (x.repeats / x.checks) * 100,
  top = Math.max(...big.map(pct)),
  some = big.filter((x) => x.repeats),
  none = big.filter((x) => !x.repeats);
export default function RepeatsPage() {
  return (
    <Page word="Repeats" lead="Type a project. See which checks ran again on files that had already passed.">
      <Repeats />
      <section className="two night burn" id="study">
        <div className="stack">
          <h2>1 in {ONE_IN}: passed, merged, checked again</h2>
          <p>
            On December 23, 2026 we read the newest finished runs, up to 1,000 each, of {study.projects} public
            projects. We took the ones with the most stars on GitHub, in order, that had 200 runs or more.
          </p>
          <p>
            {n(study.checks)} of those runs checked code. <b>{n(study.repeats)} of them</b> ran again after the same
            check had passed on the same files. In {n(study.merged)} cases it was a change that had just passed and then
            went in, usually about {study.wait} minutes later. The repeats ran for {study.hours} hours. Only{' '}
            {study.other} of them ended differently.
          </p>
          <p>
            <b>One project weighs a lot.</b> {LOUDEST.repo} made {n(LOUDEST.repeats)} of the {n(study.repeats)} repeats.
            Without it, the count is 1 in {ONE_IN_WITHOUT}.
          </p>
          <p>
            Our first count was higher, 1 in 11. We then left out timers, security checks and tests that try random
            things, because doing those again has a point.
          </p>
        </div>
        <dl className="numbers">
          <div>
            <dt>code checks read</dt>
            <dd>{n(study.checks)}</dd>
          </div>
          <div>
            <dt>were repeats</dt>
            <dd>{n(study.repeats)}</dd>
          </div>
          <div>
            <dt>hours of running</dt>
            <dd>{study.hours}</dd>
          </div>
          <div>
            <dt>ended differently</dt>
            <dd>{study.other}</dd>
          </div>
        </dl>
      </section>
      <section className="stack">
        <h2>Project by project</h2>
        <p>
          Share of checks that were repeats, for the {big.length} projects with 50 checks or more. The one in the middle
          has {study.middle}%. Press a name to read its newest checks yourself.
        </p>
        <ol className="shares">
          {some.map((x) => (
            <li key={x.repo}>
              <a href={`/repeats?of=${x.repo}`}>{x.repo}</a>
              <span className="shares-bar" aria-hidden="true">
                <i style={{ width: `${(pct(x) / top) * 100}%` }} />
              </span>
              <b className="num">{pct(x).toFixed(pct(x) < 10 ? 1 : 0)}%</b>
              <span className="vh">
                {x.repeats} of {x.checks}
              </span>
            </li>
          ))}
        </ol>
        <p>
          <b>No repeats in what we read:</b>{' '}
          {none.map((x, i) => (
            <Fragment key={x.repo}>
              {i > 0 && (i === none.length - 1 ? ' and ' : ', ')}
              <a href={`/repeats?of=${x.repo}`}>{x.repo}</a>
            </Fragment>
          ))}
          .
        </p>
      </section>
      <section className="stack night">
        <h2>What this can’t tell you</h2>
        <ul>
          <li>These are famous projects. Small ones may repeat more or less.</li>
          <li>
            Runs for pull requests never count here. GitHub mixes them with the newest main branch, and doesn’t say
            which.
          </li>
          <li>
            Our rule compares the files, not the clock. In 83 of 1,177 repeats we looked at again, the first check was
            still running when the second one started. Without those it’s 1 in 13.
          </li>
          <li>We leave out runs that publish or label something, going by their names. Names can be wrong.</li>
          <li>
            A test that only fails sometimes can still be caught by a second run. That happened {study.other} times.
          </li>
          <li>
            We count runs. We don’t know how much electricity each one used, or where, because GitHub doesn’t say where
            its computers stand.
          </li>
        </ul>
        <p>
          <a href={`${REPO}/blob/main/tools/repeats.mjs`}>Count it yourself</a>
        </p>
      </section>
    </Page>
  );
}
