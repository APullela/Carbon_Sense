import type { Metadata } from 'next';
import { RunField } from '@/components/RunField';
import Link from 'next/link';
import { ledHours, MILE_SOURCE } from '@cs/energy';
import { EPA_LB_PER_MWH, FACTOR_SOURCE, FACTORS, gramsFromMix, lbPerMwhToGrams } from '@cs/grid';
import judged from '@data/ai-score.json';
import reads from '@data/reads.json';
import study from '@data/repeats.json';
import proofs from '@data/sample-proofs.json';
import real from '@data/scan-real.json';
import score from '@data/scan-score.json';
import { Page } from '@/components/Band';
import { NextDay } from '@/components/GridWhy';
import { NowLine } from '@/components/NowLine';
import { Spread, Watts, Why } from '@/components/Studies';
import { ALL, CAR } from '@/content/studies';
import { LOUDEST, ONE_IN, ONE_IN_WITHOUT } from '@/content/repeats';
import { REPO } from '@/content/helper';
import { WATTS } from '@/lib/watts';
import { change, ruleName, type Ticket } from '@/lib/ticket';
export const metadata: Metadata = {
  title: 'How we know',
  description: 'Every number on CarbonSense, with its source and what could be wrong with it.',
};
type Tally = { right: number; checks: number; dangerous: number; careful: number };
const n = (x: number) => x.toLocaleString('en-US'),
  rules: Tally = judged.rules,
  // Null until the owner's key is there and `npm run ai` has scored it.
  ai = judged.ai as Tally | null;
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
  } as const,
  WORD = { proved: 'Proved', 'no-difference': 'No real difference', worse: 'Worse' } as const;
export default function How() {
  return (
    <Page word="How we know" lead="Every number here has a source, a time and a weak spot. These are all of them.">
      <section className="two">
        <div className="stack" id="repeats">
          <h2>The repeats</h2>
          <p>
            A repeat is a check that runs after the same check already passed on the same files. Git gives every set of
            files a number of its own, so two runs with the same number had the same files, letter for letter.
          </p>
          <p className="bigfact">
            <b>1 in {ONE_IN}</b> {n(study.repeats)} of {n(study.checks)} checks were repeats.
          </p>
          <RunField
            cells={Array.from({ length: ONE_IN }, (_, i) => i === 8)}
            say={`One cell in ${ONE_IN} is lit, for the repeats`}
          />
          <p>
            <b>What could be wrong:</b> we read {study.projects} famous projects, and yours may differ. One of them made{' '}
            {LOUDEST.repeats} of the repeats, and without it the count is 1 in {ONE_IN_WITHOUT}. In 83 of 1,177 the
            first check hadn’t ended yet, and leaving those out makes it 1 in 13. We tell checks from other work by
            their names. And {study.other} of the repeats did end differently the second time.{' '}
            <Link href="/repeats#study">How we counted</Link>
          </p>
          <h3>All of GitHub</h3>
          <p>
            Researchers estimate {ALL.tonnes} tonnes of CO₂ for the checks of all public projects in 2024. It could be
            anything from {ALL.low} to {ALL.high}, because GitHub doesn’t say where its computers stand:{' '}
            <a href={ALL.url}>{ALL.name}</a>. That’s like {Math.round(ALL.tonnes / CAR.tonnes)}{' '}
            <a href={CAR.url}>typical cars</a> for a year. So it isn’t huge. It’s waste that nobody wants, and it’s easy
            to stop. We don’t know how much of it is repeats.
          </p>
        </div>
        <div className="stack" id="ai">
          <h2>The AI that reads checks</h2>
          <p>
            It gets one question for each job: does it only look at the files, does it do more, or are you not sure?
            “Not sure” always means the job runs. The words it quotes must be in the file, and it can’t overrule our
            list of things that send or publish.
          </p>
          <p className="bigfact">
            <b>
              {reads.unsure} of {reads.jobs}
            </b>{' '}
            real jobs are too much for plain rules. Each cell is one job, and the lit ones need more than a rule.
          </p>
          <RunField
            cells={Array.from({ length: reads.jobs }, (_, i) => i >= reads.jobs - reads.unsure)}
            say={`${reads.jobs} jobs, and ${reads.unsure} of them are lit because our rules can’t decide`}
          />
          <p>
            That’s why there is an AI step. We took the check files of {reads.projects} of the projects we counted, and
            let our rules read them. They were sure about {reads.jobs - reads.unsure}.
          </p>
          <p>
            We also wrote 24 checks to test this step. Without AI, our plain rules get {rules.right} of 24 right, skip{' '}
            {rules.dangerous} that should run, and run {rules.careful} that could be skipped.
          </p>
          <p>
            <b>What could be wrong:</b> we wrote those 24 ourselves, so real ones are harder.{' '}
            {ai
              ? `With AI it was ${ai.right} of 24, with ${ai.dangerous} skipped that should run.`
              : 'We haven’t scored the AI on them yet, so we can’t say it does better.'}{' '}
            <a href={`${REPO}/blob/main/tools/ai.mjs`}>See the test</a>
          </p>
        </div>
      </section>
      <section className="two">
        <div className="stack">
          <h2>The grid</h2>
          <NowLine />
          <p>
            It comes from an API by the 804 Hacks CarbonSense team. The API says itself that this isn’t a real reading.
            It’s a model’s guess, so we write Estimate beside it. We ask once in each hour, and refuse any answer under
            150 or over 700 grams.
          </p>
          <p>
            <b>What could be wrong:</b> nobody has compared its forecast with what really happened, so we can’t tell you
            its usual error. It also has a second model for right now. At noon on December 24 the two were 74 grams
            apart. We only use the forecast, because every choice here compares one hour with another.
          </p>
          <p>
            The mix of fuels is the same every time we ask, so it’s a typical day and not this hour. That’s why it
            doesn’t explain the number for now.
          </p>
          <p>When the API gets real readings, the labels here change by themselves.</p>
        </div>
        <NextDay />
      </section>
      <section className="two night burn">
        <h2>What a cleaner hour really changes</h2>
        <p>
          Moving a job to a cleaner hour lowers its share of the average. What it really changes depends on which power
          plant turns down, and nobody outside the grid operator can see that exactly.
        </p>
      </section>
      <section className="two">
        <div className="stack">
          <h2>The scanner</h2>
          <p>
            We wrote {score.waste + score.traps} short pieces of code to test it. {score.waste} waste work.{' '}
            {score.traps} only look like they do, such as a loop over three items.
          </p>
          <p className="bigfact">
            <b>
              {score.found} of {score.waste}
            </b>{' '}
            found, and it was fooled by {score.fooled} of {score.traps}.
          </p>
          <p>
            <b>What could be wrong:</b> we wrote the scanner and the test together, so it does better here than it will
            on your code. It reads the shape of code. It can’t know how long your lists are.
          </p>
          <h3>On code we didn’t write</h3>
          <p>
            So we also ran it on {real.lines.toLocaleString('en-US')} lines of well-known code: Python’s own library and
            npm. It found {real.found} places. {real.worth} are worth a look, {real.small} are really there but too
            small to matter, and {real.wrong} are wrong.
          </p>
          <RunField
            cells={Array.from({ length: real.fresh.found }, (_, i) => i >= real.fresh.found - real.fresh.wrong)}
            say={`${real.fresh.found} places it found in new projects, with the ${real.fresh.wrong} wrong ones lit`}
          />
          <p>
            Then we ran it once on {real.fresh.projects} projects it had never seen: axios, Django, FastAPI, Mocha and
            Vite. It found {real.fresh.found} places. <b>{real.fresh.wrong} of them, one in four, were wrong.</b>{' '}
            They’re the lit cells. We fixed what caused those, but expect about the same on yours. Claude read and
            sorted them, and no person has checked that yet. Nobody knows how much it missed.{' '}
            <a href={`${REPO}/blob/main/docs/scanner-on-real-code.md`}>See every one</a>
          </p>
        </div>
        <div className="stack" id="sample">
          <h2>Our sample, measured</h2>
          <p>
            We ran three of the scanner’s fixes on Lemonade, our sample project, 12 times each way on an{' '}
            {proofs[0]!.proof.machine} on December 23, 2026. Only one made a real difference.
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
              {(proofs as unknown as (Ticket & { id: string })[]).map((p) => (
                <tr key={p.id}>
                  <td>{ruleName(p.rule)}</td>
                  <td className="num">{change(p.proof.percent)}</td>
                  <td>
                    <b>{WORD[p.proof.answer]}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <span className="tag">Measured</span> The command was <code>npm run busy</code>.
          </p>
          <h3>Do the scanner’s fixes break anything?</h3>
          <p>
            We wrote {real.programs.tried} small programs with awkward code, and ran each one before and after its fix.{' '}
            <b>The first time, {real.programs.broke} of them broke or said something else.</b> They’re the lit cells.
          </p>
          <RunField
            cells={Array.from(
              { length: real.programs.tried },
              (_, i) => i >= real.programs.tried - real.programs.broke,
            )}
            say={`${real.programs.tried} programs, with the ${real.programs.broke} that broke the first time lit`}
          />
          <p>
            We corrected that. Now {real.programs.tried - real.programs.left} of them give the same answers. One still
            doesn’t: it reads a list that can only be read once, and code doesn’t show that. We thought of all of them
            ourselves, so run your own tests too.{' '}
            <a href={`${REPO}/blob/main/packages/scan/src/programs.ts`}>See the programs</a>
          </p>
        </div>
      </section>
      <section className="two night">
        <div className="stack">
          <h2>A proof</h2>
          <p>
            We copy your project twice, once with the fix, and run both 12 times in turns, so heat and other apps touch
            both the same. We put the 12 savings in order and leave off the two lowest and two highest. The true middle
            is inside what’s left about 96 times in 100.
          </p>
          <p>
            It says <b>Proved</b> only when that whole range is a saving and the middle one is at least 5%.
          </p>
          <p>
            <b>What could be wrong:</b> one computer isn’t every computer, and your command might not use the code you
            fixed.
          </p>
        </div>
        <div className="stack">
          <h2>Energy for one run</h2>
          <p>
            A Mac keeps count of the energy each of your programs used. We read that count, and call it Measured. It
            covers the processor, not the screen, memory or disk.
          </p>
          <p>
            On other computers we count processor seconds, and guess 2 to 10 watts for a busy core. We call that
            Estimated, and show the whole range.
          </p>
        </div>
      </section>
      <section className="two" id="meter">
        <div className="stack">
          <h2>The meter on the first page</h2>
          <p>
            It times how long this page’s own code keeps a processor core busy, and counts {WATTS} joules for each busy
            second. {WATTS} watts is our pick, and here is what other people measured. So it’s an Estimate.
          </p>
          <p>
            <b>What could be wrong:</b> it can’t see the graphics chip, the screen, or the browser’s own work, and
            drawing in 3D uses all of those. The real number is higher. It’s good for comparing: pull the lever and see
            how much faster one bad loop makes it go.
          </p>
          <Spread />
          <Why />
        </div>
        <Watts />
      </section>
      <section className="two night">
        <div className="stack">
          <h2>Grams in a year</h2>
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
        </div>
        <div className="stack">
          <h2>From fuel to grams</h2>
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
        </div>
      </section>
    </Page>
  );
}
