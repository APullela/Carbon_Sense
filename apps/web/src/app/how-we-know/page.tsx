import type { Metadata } from 'next';
import { Fragment, type ReactNode } from 'react';
import { ledHours, MILE_SOURCE } from '@cs/energy';
import { EPA_LB_PER_MWH, FACTOR_SOURCE, FACTORS, gramsFromMix, lbPerMwhToGrams } from '@cs/grid';
import judged from '@data/ai-score.json';
import reads from '@data/reads.json';
import students from '@data/students.json';
import study from '@data/repeats.json';
import others from '@data/others.json';
import { Page, Sky } from '@/components/Band';
import { Fan } from '@/components/Fan';
import { GridTable } from '@/components/GridWhy';
import { Gauge } from '@/components/Gauge';
import { OpenHash } from '@/components/OpenHash';
import { Each, Pile, Piles } from '@/components/Pile';
import { OWN, REPO } from '@/content/gate';
import { NowLine } from '@/components/NowLine';
import { Spread, Watts, Why } from '@/components/Studies';
import { ALL, CAR } from '@/content/studies';
import { LOUDEST, ONE_IN, ONE_IN_WITHOUT, SMALL } from '@/content/repeats';
import { WATTS } from '@/lib/watts';
import { Said } from '@/components/Said';
export const metadata: Metadata = {
  title: 'How we know',
  description: 'Every number on CarbonSense, with its source and what could be wrong with it.',
};
type Tally = { right: number; checks: number; dangerous: number; careful: number };
const n = (x: number) => x.toLocaleString('en-US'),
  rules: Tally = judged.rules,
  // Null until the owner's key is there and `npm run ai` has scored it.
  ai = judged.ai as Tally | null;
/** Where the pieces we gave up can still be read, as they were on December 29, 2026. */
const OLD = `${REPO}/blob/bbb1c0a`;
const MIX = { gas: 42, nuclear: 33, coal: 12, solar: 6, wind: 3, hydro: 2, other: 2 },
  FUEL = {
    coal: 'Coal',
    gas: 'Gas',
    biomass: 'Biomass and waste',
    other: 'Other, counted as biomass',
    solar: 'Solar',
    hydro: 'Water',
    nuclear: 'Nuclear',
    wind: 'Wind',
  } as const;
const big = study.list.filter((x) => x.checks >= 50),
  pct = (x: { repeats: number; checks: number }) => (x.repeats / x.checks) * 100,
  top = Math.max(...big.map(pct)),
  some = big.filter((x) => x.repeats),
  none = big.filter((x) => !x.repeats),
  user = others.hits[0]!;
/** Every one of them as a dot, and the ones the number is about in color. Two lines with round ends draw them all, so 568 dots are only a few letters each. */
function Dots({ some, of, wide, tone }: { some: number; of: number; wide: number; tone?: 'good' | 'plain' }) {
  const at = (to: number) =>
    Array.from({ length: to }, (_, i) => `M${(i % wide) + 0.5} ${Math.floor(i / wide) + 0.5}h0`).join('');
  return (
    <svg
      className="dots"
      data-tone={tone}
      viewBox={`0 0 ${wide} ${Math.ceil(of / wide)}`}
      style={{ maxWidth: wide * 18 }}
      aria-hidden="true"
    >
      <path d={at(of)} />
      <path d={at(some)} />
    </svg>
  );
}
/** One number, what it says, and, folded up, where it comes from and what could be wrong with it. */
function Fact({
  id,
  big,
  says,
  wide,
  dots,
  children,
}: {
  id?: string;
  big: ReactNode;
  says: ReactNode;
  wide?: boolean;
  dots?: ReactNode;
  children: ReactNode;
}) {
  return (
    <details className="fact" id={id} data-wide={wide ? '' : undefined}>
      <summary>
        <b className="num">{big}</b>
        {dots}
        <span>{says}</span>
        <i>How we know</i>
      </summary>
      <div className="fact-in">{children}</div>
    </details>
  );
}
export default function How() {
  return (
    <Page
      sky={
        <Sky name="wall">
          <Piles id="wall">
            <h1>
              <Said>{`All ${n(study.checks)} checks we read. The orange ones, ${n(study.repeats)}, were repeats.`}</Said>
            </h1>
            <div className="wall">
              <Pile n={study.checks} hot={study.repeats} top />
            </div>
            <p className="quiet">
              <Each what="real check" many="real checks" />. Every number below opens to its source and its weak spot.
            </p>
          </Piles>
        </Sky>
      }
    >
      <OpenHash />
      <div className="facts">
        <Fact
          id="count"
          wide
          big={`1 in ${ONE_IN}`}
          dots={<Dots some={1} of={ONE_IN} wide={ONE_IN} />}
          says="checks at well-known projects had already passed on the same files"
        >
          <p>
            A repeat is a check that starts after the same check already passed on the same files. Git gives every set
            of files a number of its own, so two runs with the same number had the same files, letter for letter.
          </p>
          <p>
            On December 23, 2026 we read the newest finished runs, up to 1,000 each, of {study.projects} public
            projects. We took the ones with the most stars on GitHub, in order, that had 200 runs or more.{' '}
            {n(study.checks)} of those runs checked code. In {n(study.merged)} of the {n(study.repeats)} repeats, a
            change had just passed and then went in, usually about {study.wait} minutes later. The repeats ran for{' '}
            {study.hours} hours.
          </p>
          <p>
            On December 25 a second program, which shares no code with this site, counted 12 of these projects again. It
            found the same repeats.
          </p>
          <h3>What could be wrong</h3>
          <ul>
            <li>
              One project, {LOUDEST.repo}, made {n(LOUDEST.repeats)} of the repeats. Without it, the count is 1 in{' '}
              {ONE_IN_WITHOUT}.
            </li>
            <li>These are famous projects. We counted small ones too, and that number stands below this one.</li>
            <li>
              Until December 24 we also counted repeats that started before the first check had ended, and said 1 in 12.
              We left those out and counted again.
            </li>
            <li>
              We leave out timers, releases and tests that try random things, going by their names. Names can be wrong.
            </li>
            <li>Runs for pull requests never count, because GitHub mixes them with the newest main branch.</li>
            <li>
              {study.other} of the repeats ended differently the second time. A test that only fails sometimes can still
              be caught by a second run.
            </li>
          </ul>
          <details>
            <summary>Project by project</summary>
            <p>
              Share of checks that were repeats, for the {big.length} projects with 50 checks or more. The one in the
              middle has {study.middle}%.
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
          </details>
          <p>
            <a href={`${REPO}/blob/main/tools/repeats.mjs`}>Count it yourself</a>
          </p>
        </Fact>
        <Fact
          id="small"
          big={`1 in ${SMALL.oneIn}`}
          dots={<Dots some={1} of={SMALL.oneIn} wide={SMALL.oneIn} />}
          says="checks were repeats in small projects too"
        >
          <p>
            On December 25, 2026 we counted the same way in {n(SMALL.projects)} projects with 1 to 20 stars, picked by
            the day they were made. {SMALL.checking} of them had checks to compare, and {n(SMALL.repeats)} of their{' '}
            {n(SMALL.checks)} checks were repeats. In {SMALL.none} we found none.
          </p>
          <h3>What could be wrong</h3>
          <ul>
            <li>
              A first count on the same day took 492 projects that had changed last, and said 1 in 7. Busy projects are
              in such a list more often, so we don’t use it.
            </li>
            <li>They’re all from 2026 and in Python, JavaScript or TypeScript. Others may be different.</li>
            <li>
              Five projects made {n(SMALL.five)} of the repeats. Without them it’s 1 in {SMALL.without}.
            </li>
            <li>
              School projects hardly repeat. Of {students.projects} school and hackathon projects, {students.checking}{' '}
              had checks to compare, and {students.repeats} of their {students.checks} checks were repeats.
            </li>
          </ul>
          <p>
            <a href={`${REPO}/blob/main/tools/small.mjs`}>Count it yourself</a>
          </p>
        </Fact>
        <Fact
          id="gate"
          big={`${OWN.full} to ${OWN.skipped}`}
          dots={<Dots some={OWN.skipped} of={OWN.full} wide={OWN.full} tone="good" />}
          says="seconds, for our own check with the gate in front"
        >
          <p>
            On December 24, 2026 our check took {OWN.full} seconds. We pushed again without changing a file, and it
            stopped after {OWN.skipped}. <a href={OWN.first}>The first run</a>, <a href={OWN.second}>the second run</a>
          </p>
          <p>
            <b>What could be wrong:</b> it’s one project and one try. Longer checks save more, and short ones save
            almost nothing.
          </p>
        </Fact>
        <Fact
          id="ai"
          wide
          big={`${reads.unsure} of ${reads.jobs}`}
          dots={<Dots some={reads.unsure} of={reads.jobs} wide={71} tone="plain" />}
          says="real jobs are too much for plain rules, so an AI reads them"
        >
          <p>
            It gets one question for each job: does it only look at the files, does it do more, or are you not sure?
            “Not sure” always means the job runs. The words it quotes must be in the file, and it can’t overrule our
            list of things that send or publish.
          </p>
          <p>
            We took the check files of {reads.projects} of the projects we counted, and let our rules read them. They
            were sure about {reads.jobs - reads.unsure}. We also wrote 24 checks to test this step. Without AI, our
            plain rules get {rules.right} of 24 right, skip {rules.dangerous} that should run, and run {rules.careful}{' '}
            that could be skipped.
          </p>
          <p>
            <b>What could be wrong:</b> we wrote those 24 ourselves, so real ones are harder.{' '}
            {ai
              ? `With AI it was ${ai.right} of 24, with ${ai.dangerous} skipped that should run.`
              : 'We haven’t scored the AI on them yet, so we can’t say it does better.'}{' '}
            <a href={`${REPO}/blob/main/tools/ai.mjs`}>See the test</a>
          </p>
        </Fact>
        <Fact id="github" wide big={ALL.tonnes} says="tonnes of CO₂ for the checks of all public projects in 2024">
          <p>
            Researchers estimate it, and it could be anything from {ALL.low} to {ALL.high}, because GitHub doesn’t say
            where its computers stand: <a href={ALL.url}>{ALL.name}</a>. That’s like{' '}
            {Math.round(ALL.tonnes / CAR.tonnes)} <a href={CAR.url}>typical cars</a> for a year. So it isn’t huge. It’s
            waste that nobody wants, and it’s easy to stop. We don’t know how much of it is repeats.
          </p>
        </Fact>
        <Fact
          id="scanner"
          big="61 of 357"
          dots={<Dots some={61} of={357} wide={51} />}
          says="finds were wrong in the code scanner we gave up"
        >
          <p>
            Until December 29, 2026 this site could also look for 13 kinds of waste in code. It was wrong too often, and
            the repeats matter more, so we took it out. This is what we counted from December 23 to 26. Claude read and
            sorted the finds, and no person has checked that.
          </p>
          <p>
            On our own test it found 30 of 30 wasteful pieces and was fooled by 0 of 30 harmless ones. On code it had
            never seen it did worse, and we fixed what went wrong after each round:
          </p>
          <table className="plain">
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Wrong finds</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Large, well-known projects, three rounds of 5', '12 of 48, 15 of 35, 9 of 49'],
                ['63 school and student projects', '52 of 117'],
                ['45 hackathon projects', '6 of 28'],
                ['300 small projects with 19,688 files', '61 of 357'],
                ['93 small Java projects, 6 of the 13 patterns', '2 of 32'],
                ['495,450 lines of Python’s own library and npm', '1 of 31'],
              ].map(([code, wrong]) => (
                <tr key={code}>
                  <td>{code}</td>
                  <td className="num">{wrong}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            The 300 small projects gave 1,031 finds, nearly half of them in four projects, so we picked up to five from
            each by chance. Of those 357, 93 were worth a look and 203 were real but too small to matter. In Python’s
            library and npm it was 8 and 22. In 77 of the Java projects it found nothing. We also looked for one kind of
            waste it had missed, and found 13 cases. <a href={`${OLD}/docs/scanner-on-real-code.md`}>See how we counted</a>
          </p>
          <p>
            We tried its fixes on 80 small programs that we wrote ourselves. 41 broke at first. We corrected all but one,
            which reads a list that can only be read once.{' '}
            <a href={`${OLD}/packages/scan/src/programs.ts`}>See the programs</a>
          </p>
        </Fact>
        <Fact
          id="sample"
          big="1 of 3"
          dots={<Dots some={1} of={3} wide={3} tone="good" />}
          says="fixes we measured made a real difference"
        >
          <p>
            We ran three of the old scanner’s fixes on Lemonade, our sample project then, 12 times each way on an Apple M5 on
            December 23, 2026.
          </p>
          <table className="plain">
            <thead>
              <tr>
                <th scope="col">Fix</th>
                <th scope="col">Range</th>
                <th scope="col">Answer</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Remember an answer', '2% to 4% less', 'No real difference'],
                ['Unpack data once, not in a loop', '75% to 76% less', 'Proved'],
                ['Build a text search once', '1% more to 1% less', 'No real difference'],
              ].map(([fix, change, answer]) => (
                <tr key={fix}>
                  <td>{fix}</td>
                  <td className="num">{change}</td>
                  <td>
                    <b>{answer}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <span className="tag">Measured</span> The command was <code translate="no">npm run busy</code>.
          </p>
          <h3>How we measured</h3>
          <p>
            We copied the project twice, once with the fix, and ran both 12 times in turns. We put the 12 savings in
            order and left off the two lowest and two highest. The true middle is inside what’s left about 96 times in
            100. We say <b>Proved</b> only when that whole range is a saving and the middle one is at least 5%. The tool
            that did this isn’t part of CarbonSense any more.
          </p>
          <p>
            <b>What could be wrong:</b> one computer isn’t every computer, and this is our own sample project.
          </p>
          <h3>Energy for one run</h3>
          <p>
            A Mac keeps count of the energy each of your programs used. We read that, and call it Measured. It covers
            the processor, not the screen, memory or disk.
          </p>
        </Fact>
        <Fact id="grid" wide big="1 number" says="an hour for the grid Virginia is on, and it’s a model’s guess">
          <NowLine />
          <p>
            It comes from an API by the 804 Hacks CarbonSense team. The API says itself that this isn’t a real reading,
            so we write Estimate beside it. We ask once in each hour, and refuse any answer under 150 or over 700 grams.
          </p>
          <p>
            <b>What could be wrong:</b> nobody has compared its forecast with what really happened, so we can’t tell you
            its usual error. It also has a second model for right now. At noon on December 24 the two were 74 grams
            apart. We only use the forecast, because every choice here compares one hour with another.
          </p>
          <p>
            <b>What a cleaner hour really changes:</b> moving a job lowers its share of the average. What it really
            changes depends on which power plant turns down, and nobody outside the grid operator can see that exactly.
          </p>
          <details>
            <summary>The next 24 hours as a table</summary>
            <GridTable />
          </details>
        </Fact>
        <Fact
          id="year"
          big={Math.round(lbPerMwhToGrams(EPA_LB_PER_MWH))}
          says="grams for each kWh, when we work out a whole year"
        >
          <p>Energy for one run × runs in a year × {Math.round(lbPerMwhToGrams(EPA_LB_PER_MWH))} grams.</p>
          <p>
            That last number is EPA’s yearly average for Virginia and the Carolinas: {EPA_LB_PER_MWH} pounds for each
            megawatt-hour, in its 2023 data. It counts only what leaves the smokestack.{' '}
            <a href="https://www.epa.gov/egrid/summary-data">EPA eGRID</a>
          </p>
          <h3>Miles and light bulbs</h3>
          <p>
            A typical car puts out about 400 grams a mile. <a href={MILE_SOURCE}>EPA</a>
          </p>
          <p>A 9-watt LED bulb runs about {Math.round(ledHours(1))} hours on one kWh, because 1,000 ÷ 9 is that.</p>

          <h3>From fuel to grams</h3>
          <p>
            If we ever get real fuel readings, we’ll use these. They’re middle values from the UN climate panel and
            count a plant’s whole life. <a href={FACTOR_SOURCE}>IPCC, 2014</a>
          </p>
          <table className="plain">
            <thead>
              <tr>
                <th scope="col">Fuel</th>
                <th scope="col">Grams for each kWh</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(FUEL) as (keyof typeof FUEL)[]).map((f) => (
                <tr key={f}>
                  <td>{FUEL[f]}</td>
                  <td className="num">{FACTORS[f]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Our check: a mix of 42% gas, 33% nuclear and 12% coal, with the rest mostly clean, comes to{' '}
            {Math.round(gramsFromMix(MIX))}. EPA’s {Math.round(lbPerMwhToGrams(EPA_LB_PER_MWH))} is lower because it
            leaves out building the plants and digging up the fuel. <span className="tag">Sample</span>
          </p>
        </Fact>
        <Fact
          id="meter"
          wide
          big={`${WATTS} watts`}
          says="is our pick for a busy processor, and you can waste some here"
        >
          <Gauge />
          <p>
            This times how long the page’s own code keeps a processor core busy, and counts {WATTS} joules for each busy
            second. Here is what other people measured.
          </p>
          <p>
            <b>What could be wrong:</b> it can’t see the graphics chip, the screen, or the browser’s own work. The real
            number is higher.
          </p>
          <p>
            <b>We had repeats of our own.</b> Until December 25, 2026 this site drew the same lights 60 times a second,
            also when nothing moved. Now it draws them again only when something changes. For the first page at rest,
            Chrome’s work went from about 16% of one processor core to about 2%, on an Apple M5. Its figures turn while
            you’re there, and rest when nothing has happened for 45 seconds. On December 26, when the page was still in
            3D, it was 17 to 20% while they turned, and about 1% at rest.
          </p>
          <Spread />
          <Why />
          <Watts />
        </Fact>
        <Fact
          id="others"
          big={`${others.hits.length} of ${others.projects}`}
          dots={<Dots some={others.hits.length} of={others.projects} wide={22} tone="good" />}
          says="projects has a tool that can skip repeats"
        >
          <p>
            Since 2020 there has been a free tool for this,{' '}
            <a href="https://github.com/fkirc/skip-duplicate-actions">skip-duplicate-actions</a>. We looked through all{' '}
            {n(others.files)} workflow files of the same {others.projects} projects.{' '}
            <a href={`https://github.com/${user.repo}/blob/HEAD/${user.path}`}>One</a> uses it, with this very part
            switched off.
          </p>
          <p>
            So we think skipping isn’t the hard part. People don’t see the repeats, and can’t tell which jobs are safe
            to skip. <a href={`${REPO}/blob/main/tools/others.mjs`}>Look yourself</a>
          </p>
        </Fact>
      </div>
      <Fan />
    </Page>
  );
}
