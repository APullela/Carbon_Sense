import type { Metadata } from 'next';
import { ledHours, MILE_SOURCE } from '@cs/energy';
import { EPA_LB_PER_MWH, FACTOR_SOURCE, FACTORS, gramsFromMix, lbPerMwhToGrams } from '@cs/grid';
import proofs from '@data/sample-proofs.json';
import real from '@data/scan-real.json';
import score from '@data/scan-score.json';
import { Page } from '@/components/Band';
import { NextDay } from '@/components/GridWhy';
import { NowLine } from '@/components/NowLine';
import { Spread, Watts, Why } from '@/components/Studies';
import { REPO } from '@/content/helper';
import { WATTS } from '@/lib/watts';
import { change, ruleName, type Ticket } from '@/lib/ticket';
export const metadata: Metadata = { title: 'How we know' };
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
        <div className="stack">
          <h2>The grid</h2>
          <NowLine />
          <p>
            It comes from an API a teammate built at 804 Hacks. The API says itself that this isn’t a real reading. It’s
            a model’s guess, so we write Estimate beside it. We ask once in each hour, and refuse any answer under 150
            or over 700 grams.
          </p>
          <p>
            <b>What could be wrong:</b> nobody has compared its forecast with what really happened, so we can’t tell you
            its usual error. Its number for now and its forecast don’t always agree with each other.
          </p>
          <p>
            The mix of fuels is the same every time we ask, so it’s a typical day and not this hour. That’s why it
            doesn’t explain the number for now.
          </p>
          <p>When the API gets real readings, the labels here change by themselves.</p>
        </div>
        <NextDay />
      </section>
      <section className="stack night burn">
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
          <p style={{ fontSize: 24, fontWeight: 700 }}>
            It found {score.found} of {score.waste}, and was fooled by {score.fooled} of {score.traps}.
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
          <p>
            Then we ran it once on {real.fresh.projects} projects it had never seen: axios, Django, FastAPI, Mocha and
            Vite. It found {real.fresh.found} places. <b>{real.fresh.wrong} of them, one in four, were wrong.</b> We
            fixed what caused those, but expect about the same on yours. Claude read and sorted them, and no person has
            checked that yet. Nobody knows how much it missed.{' '}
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
      <section className="stack" id="meter">
        <h2>The meter on the first page</h2>
        <p>
          It times how long this page’s own code keeps a processor core busy, and counts {WATTS} joules for each busy
          second. {WATTS} watts is our pick, and here is what other people measured. So it’s an Estimate.
        </p>
        <p>
          <b>What could be wrong:</b> it can’t see the graphics chip, the screen, or the browser’s own work, and drawing
          in 3D uses all of those. The real number is higher. It’s good for comparing: pull the lever and see how much
          faster one bad loop makes it go.
        </p>
        <Spread />
        <Watts />
        <Why />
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
